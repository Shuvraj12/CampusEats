import { useCallback, useEffect, useState } from 'react'
import { ChartNoAxesCombined, Download, RefreshCw, Package, Users, ShoppingBag } from 'lucide-react'
import api, { getErrorMessage } from '../services/api'

const RANGES = [
  ['all', 'All Time'],
  ['today', 'Today'],
  ['7d', 'Last 7 Days'],
  ['30d', 'Last 30 Days']
]

const SECTION_LABELS = {
  vegetables: 'Vegetables',
  masalas: 'Masalas & Spices',
  biscuits: 'Biscuits & Snacks',
  liquid: 'Liquid Food',
  dairy_grains: 'Dairy & Grains'
}

const formatCurrency = (val) => `₹${Number(val || 0).toFixed(2)}`

function Reports() {
  const [range, setRange] = useState('all')
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async (selectedRange = range) => {
    try {
      setLoading(true)
      setError('')
      const { data } = await api.get('/reports/summary', { params: { range: selectedRange } })
      setReport(data)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load reports.'))
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => {
    let active = true
    api.get('/reports/summary', { params: { range } })
      .then(({ data }) => {
        if (!active) return
        setReport(data)
        setError('')
      })
      .catch((err) => {
        if (!active) return
        setError(getErrorMessage(err, 'Failed to load reports.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [range])

  const exportCsv = () => {
    if (!report) return
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`
    const lines = [
      ['Report Range', range],
      ['Total Sales Entries', report.sales.totalSales],
      ['Total Units Sold', report.sales.totalUnits],
      ['Total Revenue', report.sales.totalRevenue.toFixed(2)],
      ['Open Feedback', report.feedback.open],
      [],
      ['Inventory Health by Section'],
      ['Section', 'Total', 'Available', 'Low Stock', 'Out of Stock', 'Expired', 'Expiring Soon'],
      ...report.inventoryBySection.map((row) => [
        SECTION_LABELS[row.section] || row.section,
        row.totalItems,
        row.availableItems,
        row.lowStockItems,
        row.outOfStockItems,
        row.expiredItems,
        row.expiringSoonItems
      ]),
      [],
      ['Top Selling Products'],
      ['Product', 'Sales Count', 'Units Sold', 'Unit', 'Revenue'],
      ...report.topProducts.map((row) => [
        row.productName,
        row.saleCount,
        row.unitsSold,
        row.unit,
        row.revenue.toFixed(2)
      ]),
      [],
      ['Sales by Staff'],
      ['Name', 'Username', 'Role', 'Sales Count', 'Units Sold', 'Revenue'],
      ...report.staffSales.map((row) => [
        row.name,
        row.username,
        row.role,
        row.saleCount,
        row.unitsSold,
        row.revenue.toFixed(2)
      ])
    ]

    const csv = lines.map((row) => row.map(escapeCsv).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `campuseats-report-${range}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-800">
            <ChartNoAxesCombined size={24} className="text-emerald-600" />
            Sales &amp; Reports
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Live overview of sales, inventory health, staff performance, and feedback
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {RANGES.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                range === key
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => reload(range)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw size={14} /> Refresh
          </button>
          <button
            type="button"
            disabled={!report}
            onClick={exportCsv}
            className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-40 dark:bg-emerald-600 dark:hover:bg-emerald-700"
          >
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
          <span>{error}</span>
          <button type="button" onClick={() => reload(range)} className="font-semibold underline">Retry</button>
        </div>
      )}

      {loading || !report ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading reports...
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
            {[
              { label: 'Total Revenue', value: formatCurrency(report.sales.totalRevenue), color: 'text-emerald-600 dark:text-emerald-300' },
              { label: 'Units Sold', value: report.sales.totalUnits, color: 'text-blue-600 dark:text-blue-300' },
              { label: 'Sales Entries', value: report.sales.totalSales, color: 'text-indigo-600 dark:text-indigo-300' },
              { label: 'Low / Out Stock', value: `${report.inventoryTotals.lowStockItems} / ${report.inventoryTotals.outOfStockItems}`, color: 'text-amber-600 dark:text-amber-300' },
              { label: 'Expired / Soon', value: `${report.inventoryTotals.expiredItems} / ${report.inventoryTotals.expiringSoonItems}`, color: 'text-rose-600 dark:text-rose-300' },
              { label: 'Open Feedback', value: report.feedback.open, color: 'text-slate-500' }
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-slate-200 bg-white p-5">
                <p className={`text-xs font-semibold uppercase ${stat.color}`}>{stat.label}</p>
                <p className="mt-2 text-2xl font-bold text-slate-800">{stat.value}</p>
              </div>
            ))}
          </div>

          {/* Inventory Health */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <h2 className="flex items-center gap-2 border-b border-slate-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-slate-800">
              <Package size={17} className="text-emerald-600" /> Inventory Health by Category
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse whitespace-nowrap text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Available</th>
                    <th className="px-4 py-3">Low Stock</th>
                    <th className="px-4 py-3">Out of Stock</th>
                    <th className="px-4 py-3">Expired</th>
                    <th className="px-4 py-3">Expiring Soon</th>
                  </tr>
                </thead>
                <tbody>
                  {report.inventoryBySection.map((row) => (
                    <tr key={row.section} className="border-t border-slate-200">
                      <td className="px-4 py-3 font-semibold text-slate-800">{SECTION_LABELS[row.section] || row.section}</td>
                      <td className="px-4 py-3 text-slate-700">{row.totalItems}</td>
                      <td className="px-4 py-3 font-medium text-emerald-600 dark:text-emerald-300">{row.availableItems}</td>
                      <td className="px-4 py-3 font-medium text-amber-600 dark:text-amber-300">{row.lowStockItems}</td>
                      <td className="px-4 py-3 font-medium text-rose-600 dark:text-rose-300">{row.outOfStockItems}</td>
                      <td className="px-4 py-3 font-medium text-rose-600 dark:text-rose-300">{row.expiredItems}</td>
                      <td className="px-4 py-3 font-medium text-amber-600 dark:text-amber-300">{row.expiringSoonItems}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Top Selling Products */}
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <h2 className="flex items-center gap-2 border-b border-slate-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-slate-800">
                <ShoppingBag size={17} className="text-emerald-600" /> Top Selling Products
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse whitespace-nowrap text-left text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Sales</th>
                      <th className="px-4 py-3">Units</th>
                      <th className="px-4 py-3">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.topProducts.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                          No sales recorded in this period yet.
                        </td>
                      </tr>
                    ) : (
                      report.topProducts.map((row) => (
                        <tr key={row.productName} className="border-t border-slate-200">
                          <td className="px-4 py-3 font-semibold text-slate-800">{row.productName}</td>
                          <td className="px-4 py-3 text-slate-700">{row.saleCount}</td>
                          <td className="px-4 py-3 text-slate-700">{row.unitsSold} {row.unit}</td>
                          <td className="px-4 py-3 font-semibold text-emerald-600 dark:text-emerald-300">{formatCurrency(row.revenue)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Sales by Staff */}
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <h2 className="flex items-center gap-2 border-b border-slate-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-slate-800">
                <Users size={17} className="text-emerald-600" /> Sales by Staff
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse whitespace-nowrap text-left text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                      <th className="px-4 py-3">Staff</th>
                      <th className="px-4 py-3">Sales</th>
                      <th className="px-4 py-3">Units</th>
                      <th className="px-4 py-3">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.staffSales.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                          No staff accounts created yet.
                        </td>
                      </tr>
                    ) : (
                      report.staffSales.map((row) => (
                        <tr key={row.id} className="border-t border-slate-200">
                          <td className="px-4 py-3">
                            <span className="font-semibold text-slate-800">{row.name}</span>{' '}
                            <span className="font-mono text-xs text-slate-500">@{row.username}</span>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{row.saleCount}</td>
                          <td className="px-4 py-3 text-slate-700">{row.unitsSold}</td>
                          <td className="px-4 py-3 font-semibold text-emerald-600 dark:text-emerald-300">{formatCurrency(row.revenue)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  )
}

export default Reports
