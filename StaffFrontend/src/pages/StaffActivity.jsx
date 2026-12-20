import { useEffect, useState } from 'react'
import { Activity, Clock } from 'lucide-react'
import api, { getErrorMessage } from '../services/api'

const formatDateTime = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const formatDuration = (loginAt, logoutAt) => {
  if (!loginAt || !logoutAt) return 'Active session'
  const mins = Math.floor((new Date(logoutAt) - new Date(loginAt)) / 60000)
  if (!Number.isFinite(mins) || mins < 0) return '—'
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h === 0 ? `${m}m` : `${h}h ${m}m`
}

function StaffActivity() {
  const [activities, setActivities] = useState([])
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/staff-auth/activity')
      .then(({ data }) => {
        if (!active) return
        setActivities(data.activities || [])
        setSessions(data.sessions || [])
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Failed to load activity.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-800 dark:text-slate-100">
          <Activity size={24} className="text-emerald-600" />
          My Activity &amp; Shifts
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Your login/logout history, student sales, expiry updates, and inventory requests
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800">
          Loading activity...
        </div>
      ) : (
        <>
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <h2 className="flex items-center gap-2 border-b border-slate-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:bg-emerald-500/15 dark:text-slate-100">
              <Activity size={16} className="text-emerald-600" /> Activity Feed
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse whitespace-nowrap text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Qty</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {activities.length === 0 ? (
                    <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-500">No activity yet.</td></tr>
                  ) : (
                    activities.map((log) => (
                      <tr key={log.id} className="border-t border-slate-200 dark:border-slate-700">
                        <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">{formatDateTime(log.createdAt)}</td>
                        <td className="px-4 py-3 font-semibold capitalize text-slate-800 dark:text-slate-100">{log.action.replace(/_/g, ' ')}</td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                          {log.studentId ? `${log.studentName} (${log.studentId})` : '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{log.productName || '—'}</td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                          {log.quantity !== null ? `${log.quantity} ${log.unit || ''}`.trim() : '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                          {log.amount !== null ? `₹${log.amount.toFixed(2)}` : '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">{log.notes || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <h2 className="flex items-center gap-2 border-b border-slate-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:bg-emerald-500/15 dark:text-slate-100">
              <Clock size={16} className="text-emerald-600" /> Shift Sessions
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse whitespace-nowrap text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                    <th className="px-4 py-3">Logged In</th>
                    <th className="px-4 py-3">Logged Out</th>
                    <th className="px-4 py-3">Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.length === 0 ? (
                    <tr><td colSpan={3} className="px-4 py-6 text-center text-slate-500">No sessions recorded.</td></tr>
                  ) : (
                    sessions.map((s) => (
                      <tr key={s.id} className="border-t border-slate-200 dark:border-slate-700">
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{formatDateTime(s.loginAt)}</td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                          {s.logoutAt ? formatDateTime(s.logoutAt) : <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">Active</span>}
                        </td>
                        <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{formatDuration(s.loginAt, s.logoutAt)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  )
}

export default StaffActivity
