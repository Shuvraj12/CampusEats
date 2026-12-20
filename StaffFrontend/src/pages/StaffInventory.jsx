import { useCallback, useEffect, useState } from 'react'
import { Package, Search, CalendarClock, Send, X, RefreshCw, ClipboardList } from 'lucide-react'
import api, { getErrorMessage } from '../services/api'

const SECTION_LABELS = {
  vegetables: 'Vegetables',
  masalas: 'Masalas & Spices',
  biscuits: 'Biscuits & Snacks',
  liquid: 'Liquid Food',
  dairy_grains: 'Dairy & Grains'
}

const getStatus = (item) =>
  item.qty <= 0 ? 'out' : item.qty <= item.threshold ? 'low' : 'available'

const getExpiryState = (date) => {
  if (!date) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diffDays = Math.ceil((new Date(`${date}T00:00:00`) - today) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return 'expired'
  if (diffDays <= 3) return 'soon'
  return null
}

const formatDate = (date) =>
  date
    ? new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—'

function StaffInventory() {
  const [items, setItems] = useState([])
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')
  const [section, setSection] = useState('all')

  const [expiryModal, setExpiryModal] = useState(null)
  const [expiryDate, setExpiryDate] = useState('')
  const [expiryNote, setExpiryNote] = useState('')
  const [expirySaving, setExpirySaving] = useState(false)

  const [reqModal, setReqModal] = useState(null)
  const [reqForm, setReqForm] = useState({ requestType: 'restock', requestedQty: '', requestedThreshold: '', requestedUnit: '', requestedStorage: '', note: '' })
  const [reqSaving, setReqSaving] = useState(false)
  const [reqError, setReqError] = useState('')

  const reload = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const [invRes, reqRes] = await Promise.all([
        api.get('/staff-auth/inventory'),
        api.get('/staff-auth/inventory-requests')
      ])
      setItems(invRes.data.items || [])
      setRequests(reqRes.data.requests || [])
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load inventory.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/staff-auth/inventory'),
      api.get('/staff-auth/inventory-requests')
    ])
      .then(([invRes, reqRes]) => {
        if (!active) return
        setItems(invRes.data.items || [])
        setRequests(reqRes.data.requests || [])
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Failed to load inventory.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const openExpiry = (item) => {
    setError('')
    setSuccess('')
    setExpiryModal(item)
    setExpiryDate(item.expiry || '')
    setExpiryNote('')
  }

  const saveExpiry = async (e) => {
    e.preventDefault()
    if (!expiryModal) return
    try {
      setExpirySaving(true)
      const { data } = await api.patch(`/staff-auth/inventory/${expiryModal.id}/expiry`, {
        expiry: expiryDate || null,
        note: expiryNote.trim()
      })
      setItems((prev) => prev.map((i) => (i.id === expiryModal.id ? data.item : i)))
      setSuccess(`Expiry updated for "${data.item.name}" and synced to Admin inventory.`)
      setExpiryModal(null)
      window.dispatchEvent(new Event('staff:notifications-updated'))
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update expiry date.'))
    } finally {
      setExpirySaving(false)
    }
  }

  const openRequest = (item) => {
    setReqError('')
    setSuccess('')
    setReqModal(item)
    setReqForm({
      requestType: item.qty <= item.threshold ? 'restock' : 'edit',
      requestedQty: String(item.qty),
      requestedThreshold: String(item.threshold),
      requestedUnit: item.unit,
      requestedStorage: item.storage || '',
      note: ''
    })
  }

  const submitRequest = async (e) => {
    e.preventDefault()
    if (!reqModal) return
    setReqError('')
    try {
      setReqSaving(true)
      await api.post('/staff-auth/inventory-requests', {
        inventoryItemId: reqModal.id,
        requestType: reqForm.requestType,
        requestedQty: reqForm.requestedQty !== '' ? Number(reqForm.requestedQty) : null,
        requestedThreshold: reqForm.requestedThreshold !== '' ? Number(reqForm.requestedThreshold) : null,
        requestedUnit: reqForm.requestedUnit || null,
        requestedStorage: reqModal.section === 'liquid' && reqForm.requestedStorage ? reqForm.requestedStorage : null,
        note: reqForm.note.trim()
      })
      setSuccess(`Request for "${reqModal.name}" sent to Admin for approval.`)
      setReqModal(null)
      const reqRes = await api.get('/staff-auth/inventory-requests')
      setRequests(reqRes.data.requests || [])
    } catch (err) {
      setReqError(getErrorMessage(err, 'Failed to submit request.'))
    } finally {
      setReqSaving(false)
    }
  }

  const q = search.trim().toLowerCase()
  const filtered = items.filter((item) =>
    (section === 'all' || item.section === section) &&
    `${item.name} ${item.sku}`.toLowerCase().includes(q)
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-800 dark:text-slate-100">
            <Package size={24} className="text-emerald-600" />
            Canteen Inventory
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Update expiry dates directly. Quantity &amp; purchase changes are sent to Admin for approval.
          </p>
        </div>
        <button
          type="button"
          onClick={reload}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
          {error}
        </div>
      )}
      {success && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200">
          <span>{success}</span>
          <button type="button" onClick={() => setSuccess('')}><X size={16} /></button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="relative min-w-56 flex-1">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product name or SKU"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <select
          value={section}
          onChange={(e) => setSection(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
        >
          <option value="all">All Categories</option>
          {Object.entries(SECTION_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800">
          Loading inventory...
        </div>
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse whitespace-nowrap text-left text-sm">
              <thead>
                <tr className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Available</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Expiry</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const st = getStatus(item)
                  const exp = getExpiryState(item.expiry)
                  return (
                    <tr key={item.id} className="border-t border-slate-200 dark:border-slate-700">
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">{item.sku}</td>
                      <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-100">{item.name}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{SECTION_LABELS[item.section] || item.section}</td>
                      <td className="px-4 py-3 font-bold text-slate-800 dark:text-slate-100">
                        {item.qty} {item.unit}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          st === 'out'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'
                            : st === 'low'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                        }`}>
                          {st === 'out' ? 'Out of Stock' : st === 'low' ? 'Low Stock' : 'Available'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {formatDate(item.expiry)}
                        {exp === 'expired' && (
                          <span className="ml-2 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800 dark:bg-rose-500/20 dark:text-rose-300">
                            Expired
                          </span>
                        )}
                        {exp === 'soon' && (
                          <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                            Expiring Soon
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openExpiry(item)}
                            className="flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-300"
                          >
                            <CalendarClock size={13} /> Expiry
                          </button>
                          <button
                            type="button"
                            onClick={() => openRequest(item)}
                            className="flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-300"
                          >
                            <Send size={13} /> Request Update
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* My Submitted Requests */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <h2 className="flex items-center gap-2 border-b border-slate-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:bg-emerald-500/15 dark:text-slate-100">
          <ClipboardList size={16} className="text-emerald-600" /> My Update Requests ({requests.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse whitespace-nowrap text-left text-sm">
            <thead>
              <tr className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Requested Qty</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Admin Note</th>
              </tr>
            </thead>
            <tbody>
              {requests.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500 dark:text-slate-400">
                    No requests submitted yet.
                  </td>
                </tr>
              ) : (
                requests.map((r) => (
                  <tr key={r.id} className="border-t border-slate-200 dark:border-slate-700">
                    <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-100">
                      {r.itemName} <span className="font-mono text-xs text-slate-500">({r.sku})</span>
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-600 dark:text-slate-300">{r.requestType}</td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                      {r.requestedQty !== null ? `${r.requestedQty} ${r.requestedUnit || r.currentUnit}` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        r.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : r.status === 'rejected'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                      }`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{r.adminNote || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Update Expiry Modal */}
      {expiryModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !expirySaving) setExpiryModal(null)
          }}
        >
          <form onSubmit={saveExpiry} className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Update Expiry Date</h2>
              <button type="button" onClick={() => setExpiryModal(null)} className="text-slate-400"><X size={20} /></button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              <strong>{expiryModal.name}</strong> ({expiryModal.sku}) — updates immediately in Admin inventory.
            </p>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Expiry Date
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Note (e.g. "Batch expired", "New expiry on pack")
              <input
                value={expiryNote}
                onChange={(e) => setExpiryNote(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setExpiryModal(null)} className="rounded-lg bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">Cancel</button>
              <button type="submit" disabled={expirySaving} className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                {expirySaving ? 'Updating...' : 'Update Expiry'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Request Inventory Update Modal */}
      {reqModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !reqSaving) setReqModal(null)
          }}
        >
          <form onSubmit={submitRequest} className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Request Inventory Update</h2>
              <button type="button" onClick={() => setReqModal(null)} className="text-slate-400"><X size={20} /></button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              <strong>{reqModal.name}</strong> ({reqModal.sku}) — requires Admin approval.
            </p>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Request Type
              <select
                value={reqForm.requestType}
                onChange={(e) => setReqForm((p) => ({ ...p, requestType: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="restock">Restock / Purchase</option>
                <option value="edit">Edit Item Details</option>
              </select>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                New Qty
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={reqForm.requestedQty}
                  onChange={(e) => setReqForm((p) => ({ ...p, requestedQty: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Min Limit
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={reqForm.requestedThreshold}
                  onChange={(e) => setReqForm((p) => ({ ...p, requestedThreshold: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Unit
                <select
                  value={reqForm.requestedUnit}
                  onChange={(e) => setReqForm((p) => ({ ...p, requestedUnit: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                >
                  {['kg', 'g', 'packs', 'boxes', 'L', 'mL', 'bottles'].map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </label>
            </div>
            {reqModal.section === 'liquid' && (
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Storage
                <select
                  value={reqForm.requestedStorage}
                  onChange={(e) => setReqForm((p) => ({ ...p, requestedStorage: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="Chilled">Chilled</option>
                  <option value="Ambient">Ambient</option>
                </select>
              </label>
            )}
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Reason / Purchase Note
              <input
                value={reqForm.note}
                onChange={(e) => setReqForm((p) => ({ ...p, note: e.target.value }))}
                placeholder="e.g. Ordered 20 kg fresh stock"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            {reqError && <p className="text-sm text-rose-600 dark:text-rose-300">{reqError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReqModal(null)} className="rounded-lg bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">Cancel</button>
              <button type="submit" disabled={reqSaving} className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                {reqSaving ? 'Sending...' : 'Send Request to Admin'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default StaffInventory
