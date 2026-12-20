import { useCallback, useEffect, useState } from 'react'
import { MessageSquare, Plus, Search, Star, Trash2, X, RefreshCw } from 'lucide-react'
import api, { getErrorMessage } from '../services/api'

const CATEGORIES = [
  ['food_quality', 'Food Quality'],
  ['hygiene', 'Hygiene'],
  ['service', 'Service'],
  ['pricing', 'Pricing'],
  ['other', 'Other']
]

const STATUSES = [
  ['open', 'Open'],
  ['reviewed', 'Reviewed'],
  ['resolved', 'Resolved']
]

const CATEGORY_LABELS = Object.fromEntries(CATEGORIES)

const STATUS_BADGE_CLASSES = {
  open: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  reviewed: 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300',
  resolved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
}

const TYPE_BADGE_CLASSES = {
  feedback: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  complaint: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'
}

const formatDateTime = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

const INITIAL_FORM = {
  submittedBy: '',
  type: 'feedback',
  category: 'food_quality',
  rating: '5',
  message: ''
}

function Feedback() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState(INITIAL_FORM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [busyId, setBusyId] = useState(null)
  const [noteDrafts, setNoteDrafts] = useState({})
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const reload = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const { data } = await api.get('/feedback')
      setItems(data.items || [])
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load feedback.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    api.get('/feedback')
      .then(({ data }) => {
        if (!active) return
        setItems(data.items || [])
        setError('')
      })
      .catch((err) => {
        if (!active) return
        setError(getErrorMessage(err, 'Failed to load feedback.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!showAdd && !deleteTarget) return
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return
      if (deleteTarget && !deleting) setDeleteTarget(null)
      else if (showAdd && !saving) setShowAdd(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showAdd, saving, deleteTarget, deleting])

  // Summary metrics
  const openCount = items.filter((i) => i.status === 'open').length
  const resolvedCount = items.filter((i) => i.status === 'resolved').length
  const rated = items.filter((i) => i.rating !== null)
  const avgRating = rated.length > 0
    ? (rated.reduce((sum, i) => sum + i.rating, 0) / rated.length).toFixed(1)
    : '—'

  const query = search.trim().toLowerCase()
  const filtered = items.filter((item) => {
    const matchesQuery = `${item.submittedBy} ${item.message} ${item.adminNote} ${CATEGORY_LABELS[item.category] || ''}`
      .toLowerCase()
      .includes(query)
    const matchesType = typeFilter === 'all' || item.type === typeFilter
    const matchesStatus = statusFilter === 'all' || item.status === statusFilter
    return matchesQuery && matchesType && matchesStatus
  })

  const handleAddSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    try {
      setSaving(true)
      const { data } = await api.post('/feedback', {
        submittedBy: form.submittedBy.trim(),
        type: form.type,
        category: form.category,
        rating: form.rating ? Number(form.rating) : null,
        message: form.message.trim()
      })
      setItems((prev) => [data.item, ...prev])
      setForm(INITIAL_FORM)
      setShowAdd(false)
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to save feedback.'))
    } finally {
      setSaving(false)
    }
  }

  const updateStatus = async (item, status) => {
    try {
      setBusyId(item.id)
      setError('')
      const { data } = await api.patch(`/feedback/${item.id}`, { status })
      setItems((prev) => prev.map((i) => (i.id === item.id ? data.item : i)))
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update status.'))
    } finally {
      setBusyId(null)
    }
  }

  const saveNote = async (item) => {
    const adminNote = noteDrafts[item.id] ?? item.adminNote ?? ''
    try {
      setBusyId(item.id)
      setError('')
      const { data } = await api.patch(`/feedback/${item.id}`, { adminNote })
      setItems((prev) => prev.map((i) => (i.id === item.id ? data.item : i)))
      setNoteDrafts((prev) => {
        const next = { ...prev }
        delete next[item.id]
        return next
      })
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save note.'))
    } finally {
      setBusyId(null)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      setDeleting(true)
      await api.delete(`/feedback/${deleteTarget.id}`)
      setItems((prev) => prev.filter((i) => i.id !== deleteTarget.id))
      setDeleteTarget(null)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete feedback.'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-800">
            <MessageSquare size={24} className="text-emerald-600" />
            Feedback &amp; Complaints
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review student feedback, ratings, and canteen complaints
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={reload}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw size={15} /> Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError('')
              setForm(INITIAL_FORM)
              setShowAdd(true)
            }}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus size={15} /> Add Feedback
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
          <span>{error}</span>
          <button type="button" onClick={reload} className="font-semibold underline">Retry</button>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Total Entries', value: items.length, color: 'text-slate-500' },
          { label: 'Open', value: openCount, color: 'text-amber-600 dark:text-amber-300' },
          { label: 'Resolved', value: resolvedCount, color: 'text-emerald-600 dark:text-emerald-300' },
          { label: 'Avg Rating', value: avgRating === '—' ? '—' : `${avgRating} / 5`, color: 'text-blue-600 dark:text-blue-300' }
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-slate-200 bg-white p-5">
            <p className={`text-xs font-semibold uppercase ${stat.color}`}>{stat.label}</p>
            <p className="mt-2 text-3xl font-bold text-slate-800">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-56 flex-1">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, message, or category"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <option value="all">All Types</option>
          <option value="feedback">Feedback</option>
          <option value="complaint">Complaint</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <option value="all">All Statuses</option>
          {STATUSES.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
        </select>
      </div>

      {/* List */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading feedback...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {items.length === 0
            ? 'No feedback entries yet. Click "Add Feedback" to log one.'
            : 'No matching feedback entries.'}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const draftNote = noteDrafts[item.id] ?? item.adminNote ?? ''
            const noteChanged = noteDrafts[item.id] !== undefined && noteDrafts[item.id] !== (item.adminNote || '')
            const isBusy = busyId === item.id

            return (
              <div key={item.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-800">{item.submittedBy}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${TYPE_BADGE_CLASSES[item.type]}`}>
                        {item.type}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                        {CATEGORY_LABELS[item.category] || item.category}
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_BADGE_CLASSES[item.status]}`}>
                        {item.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{formatDateTime(item.createdAt)}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    {item.rating !== null && (
                      <div className="flex items-center gap-0.5 text-amber-500" aria-label={`Rated ${item.rating} out of 5`}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            size={14}
                            fill={star <= item.rating ? 'currentColor' : 'none'}
                            className={star <= item.rating ? 'text-amber-500' : 'text-slate-300 dark:text-slate-600'}
                          />
                        ))}
                      </div>
                    )}
                    <select
                      value={item.status}
                      disabled={isBusy}
                      onChange={(e) => updateStatus(item, e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      {STATUSES.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
                    </select>
                    <button
                      type="button"
                      disabled={isBusy}
                      aria-label={`Delete feedback from ${item.submittedBy}`}
                      onClick={() => setDeleteTarget(item)}
                      className="rounded-lg bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-slate-700">{item.message}</p>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                  <input
                    value={draftNote}
                    onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    placeholder="Add admin note or action taken..."
                    className="min-w-48 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 outline-none focus:ring-2 focus:ring-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  />
                  {noteChanged && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => saveNote(item)}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Save Note
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Add Feedback Modal */}
      {showAdd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setShowAdd(false)
          }}
        >
          <form
            onSubmit={handleAddSubmit}
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-800">Add Feedback / Complaint</h2>
              <button type="button" disabled={saving} onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>

            <label className="block text-xs font-semibold text-slate-600">
              Submitted By
              <input
                required
                value={form.submittedBy}
                onChange={(e) => setForm((p) => ({ ...p, submittedBy: e.target.value }))}
                placeholder="Student or staff name"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>

            <div className="grid grid-cols-3 gap-3">
              <label className="block text-xs font-semibold text-slate-600">
                Type
                <select
                  value={form.type}
                  onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="feedback">Feedback</option>
                  <option value="complaint">Complaint</option>
                </select>
              </label>

              <label className="block text-xs font-semibold text-slate-600">
                Category
                <select
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {CATEGORIES.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
                </select>
              </label>

              <label className="block text-xs font-semibold text-slate-600">
                Rating
                <select
                  value={form.rating}
                  onChange={(e) => setForm((p) => ({ ...p, rating: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">None</option>
                  <option value="5">5 ★</option>
                  <option value="4">4 ★</option>
                  <option value="3">3 ★</option>
                  <option value="2">2 ★</option>
                  <option value="1">1 ★</option>
                </select>
              </label>
            </div>

            <label className="block text-xs font-semibold text-slate-600">
              Message
              <textarea
                required
                rows={3}
                value={form.message}
                onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                placeholder="Write feedback or complaint details..."
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>

            {formError && <p className="text-sm text-rose-600 dark:text-rose-300">{formError}</p>}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowAdd(false)}
                className="rounded-lg bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Feedback'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null)
          }}
        >
          <div role="dialog" aria-modal="true" className="w-full max-w-sm space-y-4 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-rose-600 dark:text-rose-300">
              <Trash2 size={18} /> Delete Feedback
            </h2>
            <p className="text-sm text-slate-600">
              Delete this {deleteTarget.type} from <strong>{deleteTarget.submittedBy}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Feedback
