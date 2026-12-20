import { useEffect, useState } from 'react'
import { Search, ShoppingBag, Plus, Trash2, CheckCircle2, UserCheck, AlertCircle } from 'lucide-react'
import api, { getErrorMessage } from '../services/api'

const EMPTY_LINE = { inventoryItemId: '', quantity: '1', amount: '', notes: '' }

function SellProducts() {
  const [studentIdInput, setStudentIdInput] = useState('')
  const [sampleStudents, setSampleStudents] = useState([])
  const [student, setStudent] = useState(null)
  const [studentError, setStudentError] = useState('')
  const [lookingUp, setLookingUp] = useState(false)

  const [inventory, setInventory] = useState([])
  const [lines, setLines] = useState([{ ...EMPTY_LINE }])
  const [submitting, setSubmitting] = useState(false)
  const [saleError, setSaleError] = useState('')
  const [saleSuccess, setSaleSuccess] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/staff-auth/inventory'),
      api.get('/staff-auth/students')
    ])
      .then(([invRes, stuRes]) => {
        if (!active) return
        setInventory(invRes.data.items || [])
        setSampleStudents(stuRes.data.students || [])
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const lookupStudent = async (idToFetch = studentIdInput) => {
    const cleanId = idToFetch.trim().toUpperCase()
    setStudentError('')
    setSaleSuccess('')
    if (!cleanId) {
      setStudent(null)
      return setStudentError('Please enter a Student ID.')
    }
    try {
      setLookingUp(true)
      const { data } = await api.get(`/staff-auth/students/${encodeURIComponent(cleanId)}`)
      setStudent(data.student)
      setStudentIdInput(data.student.studentId)
    } catch (err) {
      setStudent(null)
      setStudentError(getErrorMessage(err, 'Student not found.'))
    } finally {
      setLookingUp(false)
    }
  }

  const updateLine = (index, field, value) => {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, [field]: value } : line)))
  }

  const addLine = () => setLines((prev) => [...prev, { ...EMPTY_LINE }])
  const removeLine = (index) => setLines((prev) => prev.filter((_, i) => i !== index))

  const handleCompleteSale = async (e) => {
    e.preventDefault()
    setSaleError('')
    setSaleSuccess('')

    if (!student) {
      return setSaleError('Look up and verify a Student ID first.')
    }

    const prepared = lines.map((line) => ({
      inventoryItemId: Number(line.inventoryItemId),
      quantity: Number(line.quantity),
      amount: line.amount !== '' ? Number(line.amount) : null,
      notes: line.notes.trim()
    }))

    if (prepared.some((p) => !p.inventoryItemId || !Number.isFinite(p.quantity) || p.quantity <= 0)) {
      return setSaleError('Select a product and enter a valid positive quantity for every row.')
    }

    try {
      setSubmitting(true)
      const { data } = await api.post('/staff-auth/sales', {
        studentId: student.studentId,
        items: prepared
      })
      setSaleSuccess(data.message)
      setLines([{ ...EMPTY_LINE }])
      // Reload shared inventory and trigger notification badge refresh
      const invRes = await api.get('/staff-auth/inventory')
      setInventory(invRes.data.items || [])
      window.dispatchEvent(new Event('staff:notifications-updated'))
    } catch (err) {
      setSaleError(getErrorMessage(err, 'Failed to record sale.'))
    } finally {
      setSubmitting(false)
    }
  }

  const availableInventory = inventory.filter((item) => item.qty > 0)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-800 dark:text-slate-100">
          <ShoppingBag size={24} className="text-emerald-600" />
          Record Student Sale
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Enter a Student ID to view their photo &amp; name, then record products sold. Inventory updates automatically.
        </p>
      </div>

      {/* Step 1: Student ID Lookup */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Step 1 — Enter Student ID
        </h2>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            lookupStudent()
          }}
          className="mt-3 flex flex-wrap items-center gap-3"
        >
          <div className="relative min-w-60 flex-1">
            <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              value={studentIdInput}
              onChange={(e) => setStudentIdInput(e.target.value.toUpperCase())}
              placeholder="e.g. CDAC-2026-001"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm font-mono uppercase text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={lookingUp}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {lookingUp ? 'Checking...' : 'Find Student'}
          </button>
        </form>

        {sampleStudents.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Quick select:</span>
            {sampleStudents.map((s) => (
              <button
                key={s.studentId}
                type="button"
                onClick={() => lookupStudent(s.studentId)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 hover:border-emerald-400 hover:bg-emerald-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-emerald-500/15"
              >
                {s.studentId}
              </button>
            ))}
          </div>
        )}

        {studentError && (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-rose-600 dark:text-rose-300">
            <AlertCircle size={15} /> {studentError}
          </p>
        )}

        {student && (
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/40 dark:bg-emerald-500/10">
            <img
              src={student.photoUrl}
              alt={student.name}
              className="h-20 w-20 rounded-xl border-2 border-white object-cover shadow-sm dark:border-slate-700"
            />
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase text-emerald-700 dark:text-emerald-300">
                <UserCheck size={14} /> Verified Student
              </p>
              <h3 className="mt-0.5 text-xl font-bold text-slate-800 dark:text-slate-100">{student.name}</h3>
              <p className="mt-0.5 font-mono text-sm text-slate-600 dark:text-slate-300">
                {student.studentId}{student.department ? ` · ${student.department}` : ''}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Step 2: Select Products Sold */}
      <form
        onSubmit={handleCompleteSale}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Step 2 — Products Sold
          </h2>
          <button
            type="button"
            onClick={addLine}
            className="flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200"
          >
            <Plus size={14} /> Add Product
          </button>
        </div>

        <div className="space-y-3">
          {lines.map((line, index) => {
            const selected = inventory.find((i) => String(i.id) === String(line.inventoryItemId))
            return (
              <div
                key={index}
                className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 md:grid-cols-12 dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="md:col-span-5">
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Product
                    <select
                      required
                      value={line.inventoryItemId}
                      onChange={(e) => updateLine(index, 'inventoryItemId', e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value="">Select product...</option>
                      {availableInventory.map((item) => (
                        <option key={item.id} value={String(item.id)}>
                          {item.name} ({item.sku}) — {item.qty} {item.unit} left
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Qty {selected ? `(${selected.unit})` : ''}
                    <input
                      type="number"
                      required
                      min="0.01"
                      max={selected ? selected.qty : undefined}
                      step="any"
                      value={line.quantity}
                      onChange={(e) => updateLine(index, 'quantity', e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </label>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Amount (₹)
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="Optional"
                      value={line.amount}
                      onChange={(e) => updateLine(index, 'amount', e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </label>
                </div>

                <div className="flex items-end gap-2 md:col-span-3">
                  <label className="block flex-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Notes
                    <input
                      value={line.notes}
                      onChange={(e) => updateLine(index, 'notes', e.target.value)}
                      placeholder="Optional"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </label>
                  {lines.length > 1 && (
                    <button
                      type="button"
                      aria-label="Remove product row"
                      onClick={() => removeLine(index)}
                      className="rounded-lg bg-rose-50 p-2 text-rose-600 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {saleError && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
            {saleError}
          </p>
        )}

        {saleSuccess && (
          <p className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            <CheckCircle2 size={16} /> {saleSuccess}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!student || submitting}
            className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-45"
          >
            {submitting ? 'Recording Sale...' : 'Complete Sale & Update Inventory'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default SellProducts
