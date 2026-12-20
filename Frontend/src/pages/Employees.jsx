import { useCallback, useEffect, useState } from 'react'
import {
  Users,
  Plus,
  Search,
  X,
  KeyRound,
  Trash2,
  Activity,
  Clock,
  RefreshCw,
  Copy,
  Check,
  ShieldAlert,
  Pencil,
  Ban,
  CheckCircle2
} from 'lucide-react'
import api, { getErrorMessage } from '../services/api'
import './Employees.css'

const ROLES = [
  ['manager', 'Manager'],
  ['cashier', 'Cashier'],
  ['chef', 'Chef'],
  ['helper', 'Helper'],
  ['cleaner', 'Cleaner']
]

const SHIFTS = [
  ['morning', 'Morning'],
  ['evening', 'Evening'],
  ['full_day', 'Full Day']
]

const ACTIVITY_ACTIONS = [
  ['all', 'All Activity'],
  ['login', 'Logins'],
  ['logout', 'Logouts'],
  ['sale', 'Products Sold'],
  ['expiry_update', 'Expiry Updates'],
  ['inventory_request', 'Update Requests'],
  ['password_changed', 'Password Changes'],
  ['password_reset', 'Password Resets'],
  ['status_change', 'Status Changes']
]

const ROLE_LABELS = Object.fromEntries(ROLES)
const SHIFT_LABELS = Object.fromEntries(SHIFTS)
const ACTION_LABELS = {
  login: 'Login',
  logout: 'Logout',
  sale: 'Sale',
  expiry_update: 'Expiry Update',
  inventory_request: 'Update Request',
  password_changed: 'Password Changed',
  password_reset: 'Temp Password Issued',
  status_change: 'Status Change'
}

const USERNAME_REGEX = /^[a-z0-9._-]{3,32}$/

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

const formatDuration = (loginAt, logoutAt) => {
  if (!loginAt || !logoutAt) return 'Active session'
  const diffMs = new Date(logoutAt) - new Date(loginAt)
  if (!Number.isFinite(diffMs) || diffMs < 0) return '—'
  const totalMins = Math.floor(diffMs / 60000)
  const hours = Math.floor(totalMins / 60)
  const mins = totalMins % 60
  if (hours === 0) return `${mins}m`
  return `${hours}h ${mins}m`
}

const formatAmount = (amount) =>
  amount !== null && amount !== undefined
    ? `₹${Number(amount).toFixed(2)}`
    : '—'

const btn = (active) => (active ? 'stf-btn active' : 'stf-btn')

function Employees() {
  const [tab, setTab] = useState('directory') // 'directory' | 'activity'
  const [staffList, setStaffList] = useState([])
  const [activities, setActivities] = useState([])
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [activityLoading, setActivityLoading] = useState(false)
  const [pageError, setPageError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  // Directory filters
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  // Activity filters
  const [selectedStaffId, setSelectedStaffId] = useState('')
  const [actionFilter, setActionFilter] = useState('all')
  const [activitySearch, setActivitySearch] = useState('')

  // Modals
  const [form, setForm] = useState(null)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [credentialModal, setCredentialModal] = useState(null) // { name, username, tempPassword, isReset }
  const [copiedField, setCopiedField] = useState('')
  const [resetTarget, setResetTarget] = useState(null)
  const [resetting, setResetting] = useState(false)
  const [resetError, setResetError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [suspendingId, setSuspendingId] = useState(null)

  const loadStaff = useCallback(async () => {
    try {
      setLoading(true)
      setPageError('')
      const { data } = await api.get('/staff')
      setStaffList(data.staff || [])
    } catch (err) {
      setPageError(getErrorMessage(err, 'Failed to load staff list.'))
    } finally {
      setLoading(false)
    }
  }, [])

  const loadActivity = useCallback(async (staffId = selectedStaffId, action = actionFilter) => {
    try {
      setActivityLoading(true)
      const params = { limit: 200 }
      if (staffId) params.staffId = staffId
      if (action && action !== 'all') params.action = action

      const sessionParams = { limit: 100 }
      if (staffId) sessionParams.staffId = staffId

      const [actRes, sessRes] = await Promise.all([
        api.get('/staff/activity', { params }),
        api.get('/staff/sessions', { params: sessionParams })
      ])
      setActivities(actRes.data.activities || [])
      setSessions(sessRes.data.sessions || [])
    } catch (err) {
      setPageError(getErrorMessage(err, 'Failed to load staff activity.'))
    } finally {
      setActivityLoading(false)
    }
  }, [selectedStaffId, actionFilter])

  useEffect(() => {
    let active = true
    api.get('/staff')
      .then(({ data }) => {
        if (!active) return
        setStaffList(data.staff || [])
        setPageError('')
      })
      .catch((err) => {
        if (!active) return
        setPageError(getErrorMessage(err, 'Failed to load staff list.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (tab !== 'activity') return
    let active = true
    const params = { limit: 200 }
    if (selectedStaffId) params.staffId = selectedStaffId
    if (actionFilter && actionFilter !== 'all') params.action = actionFilter

    const sessionParams = { limit: 100 }
    if (selectedStaffId) sessionParams.staffId = selectedStaffId

    Promise.all([
      api.get('/staff/activity', { params }),
      api.get('/staff/sessions', { params: sessionParams })
    ])
      .then(([actRes, sessRes]) => {
        if (!active) return
        setActivities(actRes.data.activities || [])
        setSessions(sessRes.data.sessions || [])
      })
      .catch((err) => {
        if (!active) return
        setPageError(getErrorMessage(err, 'Failed to load staff activity.'))
      })
      .finally(() => {
        if (active) setActivityLoading(false)
      })

    return () => {
      active = false
    }
  }, [tab, selectedStaffId, actionFilter])

  useEffect(() => {
    if (!form && !credentialModal && !resetTarget && !deleteTarget) return
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return
      if (credentialModal) {
        setCredentialModal(null)
        setCopiedField('')
      } else if (deleteTarget && !deleting) {
        setDeleteTarget(null)
        setDeleteError('')
      } else if (resetTarget && !resetting) {
        setResetTarget(null)
        setResetError('')
      } else if (form && !saving) {
        setForm(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [form, saving, credentialModal, resetTarget, resetting, deleteTarget, deleting])

  const refreshAll = () => {
    setPageError('')
    loadStaff()
    if (tab === 'activity') {
      loadActivity(selectedStaffId, actionFilter)
    }
  }

  // Summary metrics
  const activeCount = staffList.filter((s) => s.status === 'active').length
  const onlineCount = staffList.filter((s) => s.isOnline).length
  const pendingPwCount = staffList.filter((s) => s.mustChangePassword).length
  const totalUnitsSold = staffList.reduce((sum, s) => sum + Number(s.totalUnitsSold || 0), 0)
  const totalSalesAmount = staffList.reduce((sum, s) => sum + Number(s.totalSalesAmount || 0), 0)

  // Filtered directory
  const dirQuery = search.trim().toLowerCase()
  const filteredStaff = staffList.filter((member) => {
    const matchesQuery = `${member.name} ${member.username} ${member.phone}`.toLowerCase().includes(dirQuery)
    const matchesRole = roleFilter === 'all' || member.role === roleFilter
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'pending_pw' ? member.mustChangePassword : member.status === statusFilter)
    return matchesQuery && matchesRole && matchesStatus
  })

  // Filtered activity feed
  const actQuery = activitySearch.trim().toLowerCase()
  const filteredActivities = activities.filter((log) =>
    `${log.staffName} ${log.username} ${log.productName || ''} ${log.notes || ''} ${ACTION_LABELS[log.action] || log.action}`
      .toLowerCase()
      .includes(actQuery)
  )

  const openAddModal = () => {
    setFormError('')
    setForm({
      name: '',
      username: '',
      role: 'cashier',
      phone: '',
      shift: 'full_day',
      status: 'active'
    })
  }

  const openEditModal = (member) => {
    setFormError('')
    setForm({
      id: member.id,
      name: member.name,
      username: member.username,
      role: member.role,
      phone: member.phone || '',
      shift: member.shift,
      status: member.status
    })
  }

  const viewStaffActivity = (member) => {
    setSelectedStaffId(String(member.id))
    setActionFilter('all')
    setActivitySearch('')
    setTab('activity')
  }

  const handleFormChange = (e) => {
    const { name, value } = e.target
    const nextValue = name === 'username'
      ? value.toLowerCase().replace(/[^a-z0-9._-]/g, '')
      : value
    setForm((prev) => ({ ...prev, [name]: nextValue }))
  }

  const handleSaveStaff = async (e) => {
    e.preventDefault()
    setFormError('')
    setSuccessMessage('')

    const name = form.name.trim()
    const username = form.username.trim().toLowerCase()

    if (!name) return setFormError('Enter the staff member name.')
    if (!form.id) {
      if (!USERNAME_REGEX.test(username)) {
        return setFormError('Username must be 3–32 characters using lowercase letters, numbers, dots, underscores, or hyphens.')
      }
      if (staffList.some((member) => member.username.toLowerCase() === username)) {
        return setFormError(`Username "${username}" is already taken. Choose a unique username.`)
      }
    }

    const payload = {
      name,
      role: form.role,
      phone: form.phone.trim(),
      shift: form.shift,
      status: form.status,
      ...(!form.id && { username })
    }

    try {
      setSaving(true)
      if (form.id) {
        const { data } = await api.put(`/staff/${form.id}`, payload)
        setStaffList((current) => current.map((m) => (m.id === form.id ? data.staff : m)))
        setSuccessMessage(`Updated "${data.staff.name}".`)
        setForm(null)
      } else {
        const { data } = await api.post('/staff', payload)
        setStaffList((current) => [data.staff, ...current])
        setForm(null)
        setCopiedField('')
        setCredentialModal({
          name: data.staff.name,
          username: data.staff.username,
          tempPassword: data.tempPassword,
          isReset: false
        })
      }
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to save staff member.'))
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmReset = async () => {
    if (!resetTarget) return
    try {
      setResetting(true)
      setResetError('')
      setSuccessMessage('')
      const { data } = await api.post(`/staff/${resetTarget.id}/reset-password`)
      setStaffList((current) => current.map((m) => (m.id === resetTarget.id ? data.staff : m)))
      setResetTarget(null)
      setCopiedField('')
      setCredentialModal({
        name: data.staff.name,
        username: data.staff.username,
        tempPassword: data.tempPassword,
        isReset: true
      })
      if (tab === 'activity') {
        loadActivity(selectedStaffId, actionFilter)
      }
    } catch (err) {
      setResetError(getErrorMessage(err, 'Failed to generate new single-use password.'))
    } finally {
      setResetting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    if (deleteConfirmText.trim().toLowerCase() !== deleteTarget.username.toLowerCase()) {
      return setDeleteError(`Type "${deleteTarget.username}" to confirm deletion.`)
    }
    try {
      setDeleting(true)
      setDeleteError('')
      setSuccessMessage('')
      await api.delete(`/staff/${deleteTarget.id}`)
      setStaffList((current) => current.filter((m) => m.id !== deleteTarget.id))
      if (String(deleteTarget.id) === selectedStaffId) {
        setSelectedStaffId('')
      }
      setSuccessMessage(`Deleted "${deleteTarget.name}".`)
      setDeleteTarget(null)
      setDeleteConfirmText('')
      if (tab === 'activity') {
        loadActivity(String(deleteTarget.id) === selectedStaffId ? '' : selectedStaffId, actionFilter)
      }
    } catch (err) {
      setDeleteError(getErrorMessage(err, 'Failed to delete staff member.'))
    } finally {
      setDeleting(false)
    }
  }

  const handleToggleSuspend = async (member) => {
    const nextStatus = member.status === 'suspended' ? 'active' : 'suspended'
    try {
      setSuspendingId(member.id)
      setPageError('')
      setSuccessMessage('')
      const { data } = await api.put(`/staff/${member.id}`, {
        name: member.name,
        role: member.role,
        phone: member.phone || '',
        shift: member.shift,
        status: nextStatus
      })
      setStaffList((current) => current.map((m) => (m.id === member.id ? data.staff : m)))
      setSuccessMessage(
        nextStatus === 'suspended'
          ? `Suspended "${member.name}". Their active session has been ended.`
          : `Reactivated "${member.name}".`
      )
    } catch (err) {
      setPageError(getErrorMessage(err, 'Failed to update staff status.'))
    } finally {
      setSuspendingId(null)
    }
  }

  const copyText = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedField(label)
      setTimeout(() => setCopiedField(''), 2000)
    } catch {
      setCopiedField('error')
    }
  }

  return (
    <div className="stf-page">
      <div className="stf-header">
        <div>
          <h1 className="stf-title">
            <Users size={24} /> Staff Management
          </h1>
          <p className="stf-subtitle">
            Manage staff accounts, single-use passwords, login/logout sessions, and sales activity
          </p>
        </div>
        <div className="stf-header-actions">
          <button type="button" onClick={refreshAll} className="stf-btn">
            <RefreshCw size={15} /> Refresh
          </button>
          <button type="button" onClick={openAddModal} className={btn(true)}>
            <Plus size={16} /> Add Staff
          </button>
        </div>
      </div>

      {pageError && (
        <div className="stf-banner" role="alert">
          <span>{pageError}</span>
          <button type="button" onClick={refreshAll} className="stf-btn danger">Retry</button>
        </div>
      )}

      {successMessage && (
        <div className="stf-success-banner" role="status">
          <span>{successMessage}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => setSuccessMessage('')} className="stf-close">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="stf-stats">
        {[
          ['Total Staff', staffList.length, ''],
          ['Active', activeCount, 'active'],
          ['Online Now', onlineCount, 'online'],
          ['Password Pending', pendingPwCount, 'pending'],
          ['Items Sold', totalUnitsSold, 'sales'],
          ['Total Sales', `₹${totalSalesAmount.toFixed(2)}`, 'sales']
        ].map(([label, value, color]) => (
          <div key={label} className="stf-card stf-stat">
            <p className={`stf-stat-label ${color}`}>{label}</p>
            <p className="stf-stat-value">{value}</p>
          </div>
        ))}
      </div>

      <div className="stf-card stf-filters">
        <div className="stf-tabs">
          <button type="button" onClick={() => setTab('directory')} className={btn(tab === 'directory')}>
            <Users size={15} /> Manage Staff ({staffList.length})
          </button>
          <button type="button" onClick={() => setTab('activity')} className={btn(tab === 'activity')}>
            <Activity size={15} /> Staff Activity &amp; Sessions
          </button>
        </div>

        {tab === 'directory' ? (
          <div className="stf-row">
            <div className="stf-search">
              <Search size={16} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, username, or phone"
                className="stf-input"
              />
            </div>
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="stf-input stf-select-filter">
              <option value="all">All Roles</option>
              {ROLES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            {[
              ['all', 'All Statuses'],
              ['active', 'Active'],
              ['suspended', 'Suspended'],
              ['inactive', 'Inactive'],
              ['pending_pw', 'Temp Password']
            ].map(([key, label]) => (
              <button key={key} type="button" onClick={() => setStatusFilter(key)} className={btn(statusFilter === key)}>
                {label}
              </button>
            ))}
          </div>
        ) : (
          <div className="stf-row">
            <div className="stf-search">
              <Search size={16} />
              <input
                value={activitySearch}
                onChange={(e) => setActivitySearch(e.target.value)}
                placeholder="Search product, username, or notes"
                className="stf-input"
              />
            </div>
            <select
              value={selectedStaffId}
              onChange={(e) => setSelectedStaffId(e.target.value)}
              className="stf-input stf-select-filter"
            >
              <option value="">All Staff Members</option>
              {staffList.map((member) => (
                <option key={member.id} value={String(member.id)}>
                  {member.name} (@{member.username})
                </option>
              ))}
            </select>
            {ACTIVITY_ACTIONS.map(([key, label]) => (
              <button key={key} type="button" onClick={() => setActionFilter(key)} className={btn(actionFilter === key)}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === 'directory' ? (
        loading ? (
          <div className="stf-card stf-center-card">Loading staff...</div>
        ) : (
          <section className="stf-card stf-section">
            <h2 className="stf-section-title">
              <span className="stf-section-title-left">
                <Users size={18} /> Staff Directory
              </span>
              <span className="stf-muted">{filteredStaff.length} shown</span>
            </h2>
            <div className="stf-table-wrap">
              <table className="stf-table">
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Name</th>
                    <th>Role</th>
                    <th>Phone</th>
                    <th>Shift</th>
                    <th>Status</th>
                    <th>Password</th>
                    <th>Last Login</th>
                    <th>Last Logout</th>
                    <th>Items Sold</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStaff.length === 0 && (
                    <tr>
                      <td colSpan={11} className="stf-empty">
                        {staffList.length === 0
                          ? 'No staff accounts yet. Click "Add Staff" to create one with a unique username and single-use password.'
                          : 'No matching staff members.'}
                      </td>
                    </tr>
                  )}
                  {filteredStaff.map((member) => (
                    <tr key={member.id} className={member.status === 'inactive' ? 'inactive' : ''}>
                      <td className="stf-username">
                        {member.isOnline && <span className="stf-online-dot" title="Currently logged in" />}
                        @{member.username}
                      </td>
                      <td className="stf-name">{member.name}</td>
                      <td>{ROLE_LABELS[member.role] || member.role}</td>
                      <td className="stf-muted">{member.phone || '—'}</td>
                      <td>{SHIFT_LABELS[member.shift] || member.shift}</td>
                      <td>
                        <span className={`stf-badge ${member.status}`}>
                          {member.status === 'active'
                            ? 'Active'
                            : member.status === 'suspended'
                              ? 'Suspended'
                              : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <span className={`stf-badge ${member.mustChangePassword ? 'pending' : 'changed'}`}>
                          {member.mustChangePassword ? 'Must Change' : 'Changed'}
                        </span>
                      </td>
                      <td className="stf-muted">{formatDateTime(member.lastLoginAt)}</td>
                      <td className="stf-muted">
                        {member.isOnline
                          ? <span className="stf-badge online">Online Now</span>
                          : formatDateTime(member.lastLogoutAt)}
                      </td>
                      <td>
                        <strong>{member.totalUnitsSold}</strong>
                        <span className="stf-muted"> ({formatAmount(member.totalSalesAmount)})</span>
                      </td>
                      <td>
                        <div className="stf-actions">
                          <button type="button" onClick={() => viewStaffActivity(member)} className="stf-btn">
                            <Activity size={14} /> Activity
                          </button>
                          <button type="button" onClick={() => openEditModal(member)} className="stf-btn">
                            <Pencil size={14} /> Edit
                          </button>
                          <button
                            type="button"
                            disabled={suspendingId === member.id}
                            onClick={() => handleToggleSuspend(member)}
                            className={`stf-btn ${member.status === 'suspended' ? 'active' : 'warn'}`}
                          >
                            {member.status === 'suspended'
                              ? <><CheckCircle2 size={14} /> Reactivate</>
                              : <><Ban size={14} /> Suspend</>}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetError('')
                              setResetTarget(member)
                            }}
                            className="stf-btn warn"
                          >
                            <KeyRound size={14} /> Reset Password
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${member.name}`}
                            onClick={() => {
                              setDeleteError('')
                              setDeleteConfirmText('')
                              setDeleteTarget(member)
                            }}
                            className="stf-btn danger"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )
      ) : activityLoading ? (
        <div className="stf-card stf-center-card">Loading staff activity...</div>
      ) : (
        <>
          <section className="stf-card stf-section">
            <h2 className="stf-section-title">
              <span className="stf-section-title-left">
                <Activity size={18} /> Activity Log (Logins, Logouts &amp; Sales)
              </span>
              <span className="stf-muted">{filteredActivities.length} events</span>
            </h2>
            <div className="stf-table-wrap">
              <table className="stf-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Staff</th>
                    <th>Action</th>
                    <th>Student</th>
                    <th>Product Sold</th>
                    <th>Quantity</th>
                    <th>Amount</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredActivities.length === 0 && (
                    <tr>
                      <td colSpan={8} className="stf-empty">
                        No activity recorded yet. Login, logout, password changes, expiry updates, requests, and product sales from the Staff Login window will appear here.
                      </td>
                    </tr>
                  )}
                  {filteredActivities.map((log) => (
                    <tr key={log.id}>
                      <td className="stf-muted">{formatDateTime(log.createdAt)}</td>
                      <td>
                        <span className="stf-name">{log.staffName}</span>{' '}
                        <span className="stf-username">@{log.username}</span>
                      </td>
                      <td>
                        <span className={`stf-badge ${log.action}`}>
                          {ACTION_LABELS[log.action] || log.action}
                        </span>
                      </td>
                      <td>
                        {log.studentId
                          ? <><span className="stf-name">{log.studentName}</span> <span className="stf-username">({log.studentId})</span></>
                          : '—'}
                      </td>
                      <td>{log.productName || '—'}</td>
                      <td>
                        {log.quantity !== null
                          ? `${log.quantity} ${log.unit || ''}`.trim()
                          : '—'}
                      </td>
                      <td>{formatAmount(log.amount)}</td>
                      <td className="stf-muted">{log.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="stf-card stf-section">
            <h2 className="stf-section-title">
              <span className="stf-section-title-left">
                <Clock size={18} /> Login / Logout Sessions
              </span>
              <span className="stf-muted">{sessions.length} sessions</span>
            </h2>
            <div className="stf-table-wrap">
              <table className="stf-table">
                <thead>
                  <tr>
                    <th>Staff</th>
                    <th>Role</th>
                    <th>Logged In</th>
                    <th>Logged Out</th>
                    <th>Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.length === 0 && (
                    <tr>
                      <td colSpan={5} className="stf-empty">
                        No login sessions recorded yet.
                      </td>
                    </tr>
                  )}
                  {sessions.map((session) => (
                    <tr key={session.id}>
                      <td>
                        <span className="stf-name">{session.staffName}</span>{' '}
                        <span className="stf-username">@{session.username}</span>
                      </td>
                      <td>{ROLE_LABELS[session.role] || session.role}</td>
                      <td className="stf-muted">{formatDateTime(session.loginAt)}</td>
                      <td className="stf-muted">
                        {session.logoutAt
                          ? formatDateTime(session.logoutAt)
                          : <span className="stf-badge online">Still Logged In</span>}
                      </td>
                      <td className="stf-muted">{formatDuration(session.loginAt, session.logoutAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Add / Edit Staff Modal */}
      {form && (
        <div
          className="stf-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setForm(null)
          }}
        >
          <form
            onSubmit={handleSaveStaff}
            className="stf-card stf-form"
            role="dialog"
            aria-modal="true"
            aria-labelledby="stf-form-title"
          >
            <div className="stf-modal-head">
              <h3 id="stf-form-title" className="stf-confirm-title">
                {form.id ? 'Edit Staff Member' : 'Add Staff Member'}
              </h3>
              <button type="button" aria-label="Close" disabled={saving} onClick={() => setForm(null)} className="stf-close">
                <X size={20} />
              </button>
            </div>

            {form.id ? (
              <div className="stf-label">
                <span>Username (Unique, cannot be changed)</span>
                <div className="stf-readonly" aria-readonly="true">@{form.username}</div>
              </div>
            ) : (
              <label className="stf-label">
                Username (Unique)
                <input
                  className="stf-input"
                  name="username"
                  value={form.username}
                  onChange={handleFormChange}
                  placeholder="e.g. rahul.cashier"
                  autoComplete="off"
                  required
                />
                <span className="stf-hint">
                  3–32 characters: lowercase letters, numbers, dots, underscores, or hyphens.
                </span>
              </label>
            )}

            <label className="stf-label">
              Full Name
              <input
                className="stf-input"
                name="name"
                value={form.name}
                onChange={handleFormChange}
                placeholder="Enter full name"
                required
              />
            </label>

            <div className="stf-grid-2">
              <label className="stf-label">
                Role
                <select className="stf-input" name="role" value={form.role} onChange={handleFormChange}>
                  {ROLES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="stf-label">
                Shift
                <select className="stf-input" name="shift" value={form.shift} onChange={handleFormChange}>
                  {SHIFTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>

            <div className="stf-grid-2">
              <label className="stf-label">
                Phone (Optional)
                <input
                  className="stf-input"
                  name="phone"
                  value={form.phone}
                  onChange={handleFormChange}
                  placeholder="10-digit mobile"
                />
              </label>
              <label className="stf-label">
                Status
                <select className="stf-input" name="status" value={form.status} onChange={handleFormChange}>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                  <option value="inactive">Inactive</option>
                </select>
              </label>
            </div>

            {!form.id && (
              <div className="stf-info-note">
                A <strong>single-use password</strong> will be generated automatically when you create this account.
                The staff member will be forced to change it after their first login.
              </div>
            )}

            {formError && <p className="stf-error">{formError}</p>}

            <div className="stf-modal-actions">
              <button type="button" disabled={saving} onClick={() => setForm(null)} className="stf-btn">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="stf-btn active">
                {saving ? 'Saving...' : form.id ? 'Save Changes' : 'Create Staff & Generate Password'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Single-Use Password Modal */}
      {credentialModal && (
        <div
          className="stf-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setCredentialModal(null)
              setCopiedField('')
            }
          }}
        >
          <div className="stf-card stf-confirm" role="dialog" aria-modal="true" aria-labelledby="stf-cred-title">
            <div className="stf-modal-head">
              <h3 id="stf-cred-title" className="stf-confirm-title success">
                <KeyRound size={18} /> {credentialModal.isReset ? 'New Single-Use Password' : 'Staff Account Created'}
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => {
                  setCredentialModal(null)
                  setCopiedField('')
                }}
                className="stf-close"
              >
                <X size={20} />
              </button>
            </div>

            <p className="stf-confirm-text">
              Share these login details with <strong>{credentialModal.name}</strong>. They must change this temporary password after logging in for the first time.
            </p>

            <div className="stf-cred-box">
              <div className="stf-cred-row">
                <div>
                  <div className="stf-cred-label">Username</div>
                  <div className="stf-cred-value">{credentialModal.username}</div>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(credentialModal.username, 'username')}
                  className="stf-btn"
                >
                  {copiedField === 'username' ? <Check size={14} /> : <Copy size={14} />}
                  {copiedField === 'username' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="stf-cred-row">
                <div>
                  <div className="stf-cred-label">Single-Use Password</div>
                  <div className="stf-cred-value">{credentialModal.tempPassword}</div>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(credentialModal.tempPassword, 'password')}
                  className={btn(copiedField === 'password')}
                >
                  {copiedField === 'password' ? <Check size={14} /> : <Copy size={14} />}
                  {copiedField === 'password' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="stf-info-note">
              <ShieldAlert size={14} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
              For security, this password is stored encrypted and <strong>will not be shown again</strong>. If lost, click <strong>Reset Password</strong> to generate a new one.
            </div>

            {copiedField === 'error' && (
              <p className="stf-error">Could not access clipboard — please copy manually.</p>
            )}

            <div className="stf-modal-actions">
              <button
                type="button"
                onClick={() => copyText(`Username: ${credentialModal.username}\nTemporary Password: ${credentialModal.tempPassword}\n(Change required on first login)`, 'both')}
                className="stf-btn"
              >
                {copiedField === 'both' ? <Check size={14} /> : <Copy size={14} />}
                {copiedField === 'both' ? 'Copied Both' : 'Copy Both'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCredentialModal(null)
                  setCopiedField('')
                }}
                className="stf-btn active"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Password Confirmation Modal */}
      {resetTarget && (
        <div
          className="stf-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !resetting) setResetTarget(null)
          }}
        >
          <div className="stf-card stf-confirm" role="dialog" aria-modal="true" aria-labelledby="stf-reset-title">
            <div className="stf-modal-head">
              <h3 id="stf-reset-title" className="stf-confirm-title warn">
                <KeyRound size={18} /> Reset Single-Use Password
              </h3>
              <button type="button" aria-label="Close" disabled={resetting} onClick={() => setResetTarget(null)} className="stf-close">
                <X size={20} />
              </button>
            </div>
            <p className="stf-confirm-text">
              Generate a new single-use password for <strong>{resetTarget.name}</strong> (<code>@{resetTarget.username}</code>)?
              Their current password will stop working immediately and they must change the new password on their next login.
            </p>
            {resetError && <p className="stf-error">{resetError}</p>}
            <div className="stf-modal-actions">
              <button type="button" disabled={resetting} onClick={() => setResetTarget(null)} className="stf-btn">
                Cancel
              </button>
              <button type="button" disabled={resetting} onClick={handleConfirmReset} className="stf-btn active">
                {resetting ? 'Generating...' : 'Generate New Password'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Staff Confirmation Modal */}
      {deleteTarget && (
        <div
          className="stf-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null)
          }}
        >
          <div className="stf-card stf-confirm" role="dialog" aria-modal="true" aria-labelledby="stf-delete-title">
            <div className="stf-modal-head">
              <h3 id="stf-delete-title" className="stf-confirm-title danger">
                <Trash2 size={18} /> Delete Staff Account
              </h3>
              <button type="button" aria-label="Close" disabled={deleting} onClick={() => setDeleteTarget(null)} className="stf-close">
                <X size={20} />
              </button>
            </div>
            <p className="stf-confirm-text">
              Are you sure you want to permanently delete <strong>{deleteTarget.name}</strong> (<code>@{deleteTarget.username}</code>)?
              Their login sessions and activity logs will also be permanently deleted.
            </p>
            <label className="stf-label">
              Type <code>{deleteTarget.username}</code> to verify permanent deletion
              <input
                className="stf-input"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder={deleteTarget.username}
                autoComplete="off"
              />
            </label>
            {deleteError && <p className="stf-error">{deleteError}</p>}
            <div className="stf-modal-actions">
              <button type="button" disabled={deleting} onClick={() => setDeleteTarget(null)} className="stf-btn">
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting || deleteConfirmText.trim().toLowerCase() !== deleteTarget.username.toLowerCase()}
                onClick={handleConfirmDelete}
                className="stf-btn danger-solid"
              >
                {deleting ? 'Deleting...' : 'Permanently Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Employees
