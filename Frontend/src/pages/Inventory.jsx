import { useCallback, useEffect, useState } from 'react'
import { Plus, Minus, Search, X, Trash2, Save, RotateCcw, ClipboardList, Check, LayoutGrid, Carrot, Flame, Cookie, Droplets, Wheat } from 'lucide-react'
import api, { getErrorMessage } from '../services/api'
import './Inventory.css'

const sections = [
  { key: 'vegetables', label: 'Vegetables', icon: Carrot, unit: 'kg' },
  { key: 'masalas', label: 'Masalas & Spices', icon: Flame, unit: 'kg' },
  { key: 'biscuits', label: 'Biscuits & Snacks', icon: Cookie, unit: 'packs' },
  { key: 'liquid', label: 'Liquid Food', icon: Droplets, unit: 'L' },
  { key: 'dairy_grains', label: 'Dairy & Grains', icon: Wheat, unit: 'kg' }
]

const statuses = {
  available: 'Available',
  low: 'Low Stock',
  out: 'Out of Stock'
}

const statusFilters = [
  ['all', 'All Statuses'],
  ['available', 'Available'],
  ['low', 'Low Stock'],
  ['out', 'Out of Stock'],
  ['expired', 'Expired'],
  ['soon', 'Expiring Soon']
]

const getStatus = (item) =>
  item.qty <= 0 ? 'out' : item.qty <= item.threshold ? 'low' : 'available'

const formatQty = (value, unit) =>
  ['kg', 'L'].includes(unit) ? Number(value).toFixed(2) : String(value)

const formatDate = (date) =>
  date
    ? new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—'

const getExpiryState = (date) => {
  if (!date) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const expiryDate = new Date(`${date}T00:00:00`)
  const diffDays = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return 'expired'
  if (diffDays <= 3) return 'soon'
  return null
}

const matchesStatusFilter = (item, filter) => {
  if (filter === 'all') return true
  if (filter === 'expired') return getExpiryState(item.expiry) === 'expired'
  if (filter === 'soon') return getExpiryState(item.expiry) === 'soon'
  if (filter === 'available') {
    return getStatus(item) === 'available' && getExpiryState(item.expiry) !== 'expired'
  }
  return getStatus(item) === filter
}

const getStep = (item) => {
  if (['g', 'mL'].includes(item.unit)) return 100
  if (['kg', 'L'].includes(item.unit)) return item.threshold < 1 ? 0.25 : 0.5
  return 1
}

const isItemDirty = (original, edited) => {
  if (!original || !edited) return false
  return (
    original.section !== edited.section ||
    original.sku !== edited.sku ||
    original.name !== edited.name ||
    (original.storage || null) !== (edited.storage || null) ||
    Number(original.qty) !== Number(edited.qty) ||
    Number(original.threshold) !== Number(edited.threshold) ||
    original.unit !== edited.unit ||
    (original.expiry || null) !== (edited.expiry || null)
  )
}

const toPayload = (item) => ({
  section: item.section,
  sku: item.sku,
  name: item.name,
  qty: Number(item.qty),
  threshold: Number(item.threshold),
  unit: item.unit,
  storage: item.section === 'liquid' ? item.storage || 'Chilled' : undefined,
  expiry: item.expiry || null
})

const btn = (active) => (active ? 'inv-btn active' : 'inv-btn')

function Inventory() {
  const [items, setItems] = useState([])
  const [pendingEdits, setPendingEdits] = useState({})
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [section, setSection] = useState('all')
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(null) // null means the popup is closed
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [savingAll, setSavingAll] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [requests, setRequests] = useState([])
  const [showRequests, setShowRequests] = useState(false)
  const [reqBusyId, setReqBusyId] = useState(null)
  const [reqError, setReqError] = useState('')
  const [reqNoteById, setReqNoteById] = useState({})

  const pendingRequestCount = requests.filter((r) => r.status === 'pending').length

  const pendingIds = Object.keys(pendingEdits)
  const pendingCount = pendingIds.length

  const loadItems = useCallback(async () => {
    try {
      setLoading(true)
      setPageError('')
      setSuccessMessage('')
      const [invRes, reqRes] = await Promise.all([
        api.get('/inventory'),
        api.get('/inventory/requests')
      ])
      setItems(invRes.data.items || [])
      setRequests(reqRes.data.requests || [])
      setPendingEdits({})
    } catch (err) {
      setPageError(getErrorMessage(err, 'Failed to load inventory items.'))
    } finally {
      setLoading(false)
    }
  }, [])

  const loadRequests = useCallback(async () => {
    try {
      setReqError('')
      const { data } = await api.get('/inventory/requests')
      setRequests(data.requests || [])
    } catch (err) {
      setReqError(getErrorMessage(err, 'Failed to load update requests.'))
    }
  }, [])

  const handleApproveRequest = async (reqItem) => {
    try {
      setReqBusyId(reqItem.id)
      setReqError('')
      const adminNote = reqNoteById[reqItem.id] || ''
      const { data } = await api.post(`/inventory/requests/${reqItem.id}/approve`, { adminNote })
      setItems((current) => current.map((i) => (i.id === data.item.id ? data.item : i)))
      setRequests((current) => current.map((r) => (r.id === reqItem.id ? { ...r, status: 'approved', adminNote } : r)))
      setSuccessMessage(`Approved update for "${reqItem.itemName}".`)
      window.dispatchEvent(new Event('notifications:updated'))
    } catch (err) {
      setReqError(getErrorMessage(err, 'Failed to approve request.'))
    } finally {
      setReqBusyId(null)
    }
  }

  const handleRejectRequest = async (reqItem) => {
    try {
      setReqBusyId(reqItem.id)
      setReqError('')
      const adminNote = reqNoteById[reqItem.id] || ''
      await api.post(`/inventory/requests/${reqItem.id}/reject`, { adminNote })
      setRequests((current) => current.map((r) => (r.id === reqItem.id ? { ...r, status: 'rejected', adminNote } : r)))
      setSuccessMessage(`Rejected update request for "${reqItem.itemName}".`)
      window.dispatchEvent(new Event('notifications:updated'))
    } catch (err) {
      setReqError(getErrorMessage(err, 'Failed to reject request.'))
    } finally {
      setReqBusyId(null)
    }
  }

  useEffect(() => {
    loadItems()
  }, [loadItems])

  useEffect(() => {
    if (pendingCount === 0) return
    const handleBeforeUnload = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [pendingCount])

  useEffect(() => {
    if (!form && !deleteTarget) return
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return
      if (deleteTarget && !deleting) {
        setDeleteTarget(null)
        setDeleteError('')
      } else if (form && !saving) {
        setForm(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [form, saving, deleteTarget, deleting])

  // Merge staged edits over saved DB rows so UI and stats reflect pending changes
  const effectiveItems = items.map((item) => pendingEdits[item.id] || item)

  // Stats reflect the currently selected category
  const sectionItems = section === 'all'
    ? effectiveItems
    : effectiveItems.filter((item) => item.section === section)
  const count = (key) => sectionItems.filter((item) => matchesStatusFilter(item, key)).length

  const query = search.trim().toLowerCase()
  const matches = (item) =>
    `${item.name} ${item.sku} ${item.storage || ''}`.toLowerCase().includes(query) &&
    matchesStatusFilter(item, status)

  const filteredSections = sections
    .filter((s) => section === 'all' || section === s.key)
    .map((s) => ({
      ...s,
      rows: effectiveItems.filter((item) => item.section === s.key && matches(item))
    }))

  const isFiltered = query.length > 0 || status !== 'all'
  const visibleSections = isFiltered
    ? filteredSections.filter((s) => s.rows.length > 0)
    : filteredSections

  const stageItemEdit = (updatedItem) => {
    const original = items.find((item) => item.id === updatedItem.id)
    if (!original) return
    setSuccessMessage('')
    setPageError('')
    setPendingEdits((current) => {
      const next = { ...current }
      if (isItemDirty(original, updatedItem)) {
        next[updatedItem.id] = updatedItem
      } else {
        delete next[updatedItem.id]
      }
      return next
    })
  }

  const discardRow = (id) => {
    setPendingEdits((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })
  }

  const discardAll = () => {
    setPendingEdits({})
    setPageError('')
    setSuccessMessage('')
  }

  const openForm = (item) => {
    setError('')
    if (item) return setForm({ ...item, expiry: item.expiry || '' })
    const chosen = sections.find((s) => s.key === section) || sections[0]
    setForm({ section: chosen.key, sku: '', name: '', qty: '', threshold: '', unit: chosen.unit, storage: 'Chilled', expiry: '' })
  }

  const openDeleteModal = (item) => {
    setDeleteError('')
    setDeleteTarget(item)
  }

  const closeDeleteModal = () => {
    if (deleting) return
    setDeleteTarget(null)
    setDeleteError('')
  }

  const change = (e) => {
    const { name, value } = e.target
    const unit = name === 'section' ? sections.find((s) => s.key === value).unit : null
    setForm({ ...form, [name]: value, ...(unit && { unit }) })
  }

  const saveForm = async (e) => {
    e.preventDefault()
    setError('')
    const sku = form.sku.trim().toUpperCase()
    const name = form.name.trim()
    const qty = Number(form.qty)
    const threshold = Number(form.threshold)

    if (!sku || !name) return setError('Enter a SKU and product name.')
    if (!Number.isFinite(qty) || qty < 0) return setError('Quantity must be a non-negative number.')
    if (!Number.isFinite(threshold) || threshold < 0) return setError('Minimum must be a non-negative number.')
    if (items.some((item) => item.sku === sku && item.id !== form.id)) {
      return setError('This SKU is already used.')
    }

    const normalized = {
      ...(form.id && { id: form.id }),
      section: form.section,
      sku,
      name,
      qty: Math.round(qty * 100) / 100,
      threshold: Math.round(threshold * 100) / 100,
      unit: form.unit,
      storage: form.section === 'liquid' ? form.storage || 'Chilled' : undefined,
      expiry: form.expiry || null
    }

    // Existing items stage changes so they are committed via row Save or Save All
    if (form.id) {
      stageItemEdit(normalized)
      setForm(null)
      return
    }

    try {
      setSaving(true)
      const { data } = await api.post('/inventory', toPayload(normalized))
      setItems((current) => [data.item, ...current])
      setSuccessMessage(`Added "${data.item.name}".`)
      setForm(null)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save item.'))
    } finally {
      setSaving(false)
    }
  }

  const adjust = (item, direction) => {
    const qty = Math.max(0, Math.round((Number(item.qty) + direction * getStep(item)) * 100) / 100)
    stageItemEdit({ ...item, qty })
  }

  const commitRow = async (item) => {
    const pending = pendingEdits[item.id]
    if (!pending) return
    try {
      setBusyId(item.id)
      setPageError('')
      setSuccessMessage('')
      const { data } = await api.put(`/inventory/${item.id}`, toPayload(pending))
      setItems((current) => current.map((i) => (i.id === item.id ? data.item : i)))
      discardRow(item.id)
      setSuccessMessage(`Saved changes to "${data.item.name}".`)
    } catch (err) {
      setPageError(getErrorMessage(err, `Failed to save "${item.name}".`))
    } finally {
      setBusyId(null)
    }
  }

  const commitAll = async () => {
    if (pendingCount === 0) return
    const payload = Object.values(pendingEdits).map((item) => ({
      id: item.id,
      ...toPayload(item)
    }))

    try {
      setSavingAll(true)
      setPageError('')
      setSuccessMessage('')
      const { data } = await api.put('/inventory/bulk', { items: payload })
      const updatedById = new Map((data.items || []).map((item) => [item.id, item]))
      setItems((current) => current.map((item) => updatedById.get(item.id) || item))
      setPendingEdits({})
      setSuccessMessage(`Saved changes to ${payload.length} ${payload.length === 1 ? 'item' : 'items'}.`)
    } catch (err) {
      setPageError(getErrorMessage(err, 'Failed to save all changes.'))
    } finally {
      setSavingAll(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      setDeleting(true)
      setDeleteError('')
      setBusyId(deleteTarget.id)
      await api.delete(`/inventory/${deleteTarget.id}`)
      setItems((current) => current.filter((i) => i.id !== deleteTarget.id))
      discardRow(deleteTarget.id)
      setDeleteTarget(null)
    } catch (err) {
      setDeleteError(getErrorMessage(err, 'Failed to delete item.'))
    } finally {
      setDeleting(false)
      setBusyId(null)
    }
  }

  const field = (label, name, props) => (
    <label className="inv-label">
      {label}
      <input className="inv-input" name={name} value={form[name]} onChange={change} required {...props} />
    </label>
  )

  const readOnlyField = (label, value) => (
    <div className="inv-label">
      <span>{label}</span>
      <div className="inv-readonly" aria-readonly="true">{value}</div>
    </div>
  )

  const select = (label, name, options) => (
    <label className="inv-label">
      {label}
      <select className="inv-input" name={name} value={form[name]} onChange={change}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  )

  const activeSectionLabel =
    sections.find((s) => s.key === form?.section)?.label || form?.section || ''

  return (
    <div className="inv-page">
      <div className="inv-header">
        <div>
          <h1 className="inv-title">Inventory Management</h1>
          <p className="inv-subtitle">Pure veg raw stock and pantry control</p>
        </div>
        <div className="inv-header-actions">
          <button
            type="button"
            onClick={() => {
              setShowRequests(true)
              loadRequests()
            }}
            className={`inv-btn${pendingRequestCount > 0 ? ' req-highlight' : ''}`}
          >
            <ClipboardList size={15} />
            {pendingRequestCount > 0 ? `Update Requests (${pendingRequestCount})` : 'Update Requests'}
          </button>
          {pendingCount > 0 && (
            <button type="button" disabled={savingAll} onClick={discardAll} className="inv-btn">
              <RotateCcw size={15} /> Discard All
            </button>
          )}
          <button
            type="button"
            disabled={pendingCount === 0 || savingAll}
            onClick={commitAll}
            className={btn(pendingCount > 0)}
          >
            <Save size={15} />
            {savingAll ? 'Saving All...' : pendingCount > 0 ? `Save All (${pendingCount})` : 'Save All'}
          </button>
          <button type="button" onClick={() => openForm()} className={btn(true)}>
            <Plus size={16} /> Add Item
          </button>
        </div>
      </div>

      {pageError && (
        <div className="inv-banner" role="alert">
          <span>{pageError}</span>
          <button type="button" onClick={loadItems} className="inv-btn danger">Retry</button>
        </div>
      )}

      {successMessage && (
        <div className="inv-success-banner" role="status">
          <span>{successMessage}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => setSuccessMessage('')} className="inv-close">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="inv-stats">
        {[
          ['Total Items', sectionItems.length, ''],
          ['Available', count('available'), 'available'],
          ['Low Stock', count('low'), 'low'],
          ['Out of Stock', count('out'), 'out'],
          ['Expired', count('expired'), 'expired'],
          ['Expiring Soon', count('soon'), 'soon']
        ].map(([label, value, color]) => (
          <div key={label} className="inv-card inv-stat">
            <p className={`inv-stat-label ${color}`}>{label}</p>
            <p className="inv-stat-value">{value}</p>
          </div>
        ))}
      </div>

      <div className="inv-card inv-filters">
        <div className="inv-tabs">
          {[{ key: 'all', label: 'All Inventory', icon: LayoutGrid }, ...sections].map(({ key, label, icon: Icon }) => (
            <button key={key} onClick={() => setSection(key)} className={btn(section === key)}>
              <Icon size={14} /> {label}
              <span>({key === 'all' ? effectiveItems.length : effectiveItems.filter((i) => i.section === key).length})</span>
            </button>
          ))}
        </div>
        <div className="inv-row">
          <div className="inv-search">
            <Search size={16} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or SKU" className="inv-input" />
          </div>
          {statusFilters.map(([key, label]) => (
            <button key={key} onClick={() => setStatus(key)} className={btn(status === key)}>{label}</button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="inv-card inv-stat" style={{ textAlign: 'center', color: '#64748b' }}>
          Loading inventory...
        </div>
      ) : visibleSections.length === 0 ? (
        <div className="inv-card inv-stat" style={{ textAlign: 'center', color: '#64748b' }}>
          No matching items.
        </div>
      ) : (
        visibleSections.map(({ key, label, icon: Icon, rows }) => {
          const headings = ['SKU', 'Product', ...(key === 'liquid' ? ['Storage'] : []), 'Available', 'Minimum', 'Status', 'Expiry', 'Actions']
          return (
            <section key={key} className="inv-card inv-section">
              <h2 className="inv-section-title">
                <Icon size={18} /> {label}
              </h2>
              <div className="inv-table-wrap">
                <table className="inv-table">
                  <thead>
                    <tr>{headings.map((h) => <th key={h}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 && (
                      <tr><td colSpan={headings.length} className="inv-empty">No matching items.</td></tr>
                    )}
                    {rows.map((item) => {
                      const state = getStatus(item)
                      const expiryState = getExpiryState(item.expiry)
                      const isDirty = Boolean(pendingEdits[item.id])
                      const isBusy = savingAll || busyId === item.id
                      return (
                        <tr key={item.id} className={`${state}${isDirty ? ' dirty' : ''}`}>
                          <td className="inv-sku">{item.sku}</td>
                          <td className="inv-name">
                            {item.name}
                            {isDirty && <span className="inv-unsaved-tag">Unsaved</span>}
                          </td>
                          {key === 'liquid' && <td>{item.storage}</td>}
                          <td className="inv-qty">{formatQty(item.qty, item.unit)} {item.unit}</td>
                          <td className="inv-muted">{formatQty(item.threshold, item.unit)} {item.unit}</td>
                          <td>
                            <span className={`inv-badge ${state}`}>{statuses[state]}</span>
                          </td>
                          <td>
                            {formatDate(item.expiry)}
                            {expiryState === 'expired' && <span className="inv-expiry-note expired">Expired</span>}
                            {expiryState === 'soon' && <span className="inv-expiry-note soon">Expiring soon</span>}
                          </td>
                          <td>
                            <div className="inv-actions">
                              <button aria-label={`Decrease ${item.name}`} disabled={isBusy || item.qty <= 0} onClick={() => adjust(item, -1)} className="inv-btn"><Minus size={14} /></button>
                              <button aria-label={`Increase ${item.name}`} disabled={isBusy} onClick={() => adjust(item, 1)} className={btn(false)}><Plus size={14} /></button>
                              <button disabled={isBusy} onClick={() => openForm(item)} className={btn(state === 'out' && !isDirty)}>
                                {state === 'out' ? 'Restock' : 'Edit'}
                              </button>
                              <button
                                aria-label={`Save ${item.name}`}
                                disabled={!isDirty || isBusy}
                                onClick={() => commitRow(item)}
                                className={btn(isDirty)}
                              >
                                <Save size={14} />
                                {busyId === item.id ? 'Saving...' : 'Save'}
                              </button>
                              {isDirty && (
                                <button
                                  aria-label={`Undo changes for ${item.name}`}
                                  title="Undo changes"
                                  disabled={isBusy}
                                  onClick={() => discardRow(item.id)}
                                  className="inv-btn"
                                >
                                  <RotateCcw size={14} />
                                </button>
                              )}
                              <button aria-label={`Delete ${item.name}`} disabled={isBusy} onClick={() => openDeleteModal(item)} className="inv-btn danger">
                                <Trash2 size={14} />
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
          )
        })
      )}

      {form && (
        <div
          className="inv-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setForm(null)
          }}
        >
          <form
            onSubmit={saveForm}
            className="inv-card inv-form"
            role="dialog"
            aria-modal="true"
            aria-labelledby="inv-modal-title"
          >
            <div className="inv-modal-head">
              <h3 id="inv-modal-title">{form.id ? 'Edit Item' : 'Add Item'}</h3>
              <button type="button" aria-label="Close" disabled={saving} onClick={() => setForm(null)} className="inv-close"><X size={20} /></button>
            </div>
            {form.id ? (
              <>
                {readOnlyField('Section', activeSectionLabel)}
                {readOnlyField('SKU Code', form.sku)}
                {readOnlyField('Product Name', form.name)}
              </>
            ) : (
              <>
                {select('Section', 'section', sections.map((s) => [s.key, s.label]))}
                {field('SKU Code', 'sku')}
                {field('Product Name', 'name')}
              </>
            )}
            {form.section === 'liquid' && select('Storage', 'storage', [['Chilled', 'Chilled'], ['Ambient', 'Ambient']])}
            <div className="inv-grid-3">
              {field('Quantity', 'qty', { type: 'number', min: 0, step: 'any' })}
              {field('Minimum', 'threshold', { type: 'number', min: 0, step: 'any' })}
              {select('Unit', 'unit', ['kg', 'g', 'packs', 'boxes', 'L', 'mL', 'bottles'].map((u) => [u, u]))}
            </div>
            {field('Expiry Date', 'expiry', { type: 'date', required: false })}
            {error && <p className="inv-error">{error}</p>}
            <div className="inv-modal-actions">
              <button type="button" disabled={saving} onClick={() => setForm(null)} className="inv-btn">Cancel</button>
              <button type="submit" disabled={saving} className="inv-btn active">
                {saving ? 'Saving...' : form.id ? 'Apply Changes' : 'Save Item'}
              </button>
            </div>
          </form>
        </div>
      )}

      {showRequests && (
        <div
          className="inv-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !reqBusyId) setShowRequests(false)
          }}
        >
          <div
            className="inv-card inv-requests-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="inv-req-title"
          >
            <div className="inv-modal-head">
              <h3 id="inv-req-title" className="inv-req-heading">
                <ClipboardList size={18} /> Staff Inventory Update Requests
              </h3>
              <button type="button" aria-label="Close" onClick={() => setShowRequests(false)} className="inv-close">
                <X size={20} />
              </button>
            </div>
            {reqError && <p className="inv-error">{reqError}</p>}
            {requests.length === 0 ? (
              <p className="inv-muted" style={{ textAlign: 'center', padding: '1.5rem 0' }}>
                No staff update requests yet.
              </p>
            ) : (
              <div className="inv-req-list">
                {requests.map((r) => {
                  const isBusy = reqBusyId === r.id
                  return (
                    <div key={r.id} className={`inv-req-item ${r.status}`}>
                      <div className="inv-modal-head">
                        <div>
                          <strong>{r.itemName}</strong> <span className="inv-sku">({r.sku})</span>
                          <p className="inv-muted" style={{ fontSize: '0.75rem', marginTop: '0.15rem' }}>
                            By {r.staffName} (@{r.staffUsername}) · {new Date(r.createdAt).toLocaleString('en-IN')}
                          </p>
                        </div>
                        <span className={`inv-badge ${r.status === 'approved' ? 'available' : r.status === 'rejected' ? 'out' : 'low'}`}>
                          {r.status}
                        </span>
                      </div>
                      <div className="inv-req-diff">
                        {r.requestedQty !== null && (
                          <span>Qty: {r.currentQty} → <strong>{r.requestedQty} {r.requestedUnit || r.currentUnit}</strong></span>
                        )}
                        {r.requestedThreshold !== null && (
                          <span>Min: {r.currentThreshold} → <strong>{r.requestedThreshold}</strong></span>
                        )}
                        {r.requestedUnit && (
                          <span>Unit: {r.currentUnit} → <strong>{r.requestedUnit}</strong></span>
                        )}
                        {r.requestedStorage && (
                          <span>Storage: {r.currentStorage || '—'} → <strong>{r.requestedStorage}</strong></span>
                        )}
                        {r.requestedExpiry && (
                          <span>Expiry: {r.currentExpiry || '—'} → <strong>{r.requestedExpiry}</strong></span>
                        )}
                      </div>
                      {r.note && <p className="inv-muted" style={{ fontSize: '0.8rem' }}>Staff note: {r.note}</p>}
                      {r.status === 'pending' ? (
                        <div className="inv-req-actions">
                          <input
                            className="inv-input"
                            placeholder="Optional admin note..."
                            value={reqNoteById[r.id] || ''}
                            onChange={(e) => setReqNoteById((prev) => ({ ...prev, [r.id]: e.target.value }))}
                          />
                          <button type="button" disabled={isBusy} onClick={() => handleApproveRequest(r)} className="inv-btn active">
                            <Check size={14} /> {isBusy ? '...' : 'Approve'}
                          </button>
                          <button type="button" disabled={isBusy} onClick={() => handleRejectRequest(r)} className="inv-btn danger">
                            <X size={14} /> Reject
                          </button>
                        </div>
                      ) : r.adminNote ? (
                        <p className="inv-muted" style={{ fontSize: '0.78rem' }}>Admin note: {r.adminNote}</p>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="inv-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDeleteModal()
          }}
        >
          <div
            className="inv-card inv-confirm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="inv-delete-title"
          >
            <div className="inv-modal-head">
              <h3 id="inv-delete-title" className="inv-confirm-title">
                <Trash2 size={18} /> Delete Item
              </h3>
              <button type="button" aria-label="Close" disabled={deleting} onClick={closeDeleteModal} className="inv-close">
                <X size={20} />
              </button>
            </div>
            <p className="inv-confirm-text">
              Are you sure you want to delete <strong>{deleteTarget.name}</strong> ({deleteTarget.sku}) from inventory? This action cannot be undone.
            </p>
            {deleteError && <p className="inv-error">{deleteError}</p>}
            <div className="inv-modal-actions">
              <button type="button" disabled={deleting} onClick={closeDeleteModal} className="inv-btn">
                Cancel
              </button>
              <button type="button" disabled={deleting} onClick={confirmDelete} className="inv-btn danger-solid">
                {deleting ? 'Deleting...' : 'Delete Item'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Inventory
