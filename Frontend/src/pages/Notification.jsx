import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck, RefreshCw, AlertTriangle, Package, Clock, ClipboardList } from 'lucide-react'
import api, { getErrorMessage } from '../services/api'

const TYPE_META = {
  low_stock: { label: 'Low Stock', icon: AlertTriangle, cls: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300' },
  out_of_stock: { label: 'Out of Stock', icon: Package, cls: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300' },
  expired: { label: 'Expired', icon: AlertTriangle, cls: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300' },
  expiring_soon: { label: 'Expiring Soon', icon: Clock, cls: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300' },
  inventory_request: { label: 'Update Request', icon: ClipboardList, cls: 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300' }
}

const FILTERS = [
  ['all', 'All'],
  ['unread', 'Unread'],
  ['stock', 'Stock Alerts'],
  ['expiry', 'Expiry Alerts'],
  ['inventory_request', 'Update Requests']
]

const formatDateTime = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function Notification() {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')

  const reload = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const { data } = await api.get('/notifications')
      setItems(data.notifications || [])
      window.dispatchEvent(new Event('notifications:updated'))
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load notifications.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    api.get('/notifications')
      .then(({ data }) => {
        if (!active) return
        setItems(data.notifications || [])
        setError('')
        window.dispatchEvent(new Event('notifications:updated'))
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Failed to load notifications.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`)
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)))
      window.dispatchEvent(new Event('notifications:updated'))
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update notification.'))
    }
  }

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all')
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })))
      window.dispatchEvent(new Event('notifications:updated'))
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to mark notifications as read.'))
    }
  }

  const unreadCount = items.filter((n) => !n.isRead).length

  const filtered = items.filter((n) => {
    if (filter === 'unread') return !n.isRead
    if (filter === 'stock') return n.type === 'low_stock' || n.type === 'out_of_stock'
    if (filter === 'expiry') return n.type === 'expired' || n.type === 'expiring_soon'
    if (filter === 'inventory_request') return n.type === 'inventory_request'
    return true
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-800">
            <Bell size={24} className="text-emerald-600" />
            Notifications
            {unreadCount > 0 && (
              <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-bold text-white">
                {unreadCount} unread
              </span>
            )}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Low stock, out of stock, expiry alerts, and staff inventory update requests
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={reload}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw size={14} /> Refresh
          </button>
          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={markAllRead}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
          >
            <CheckCheck size={14} /> Mark All Read
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
          <span>{error}</span>
          <button type="button" onClick={reload} className="font-semibold underline">Retry</button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
        {FILTERS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              filter === key
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading notifications...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No notifications here.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => {
            const meta = TYPE_META[n.type] || { label: n.type, icon: Bell, cls: 'bg-slate-100 text-slate-700' }
            const Icon = meta.icon
            return (
              <div
                key={n.id}
                className={`rounded-xl border bg-white p-4 transition ${
                  n.isRead
                    ? 'border-slate-200 opacity-80'
                    : 'border-emerald-300 shadow-sm dark:border-emerald-500/60'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.cls}`}>
                        <Icon size={12} /> {meta.label}
                      </span>
                      {!n.isRead && (
                        <span className="h-2 w-2 rounded-full bg-emerald-500" title="Unread" />
                      )}
                      <span className="text-xs text-slate-500">{formatDateTime(n.createdAt)}</span>
                    </div>
                    <h3 className="mt-2 font-semibold text-slate-800">{n.title}</h3>
                    <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {n.type === 'inventory_request' && (
                      <button
                        type="button"
                        onClick={() => navigate('/inventory')}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        Review in Inventory
                      </button>
                    )}
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markRead(n.id)}
                        className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200"
                      >
                        Mark Read
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default Notification
