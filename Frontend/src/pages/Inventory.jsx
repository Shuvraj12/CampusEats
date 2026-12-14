import { useState } from 'react'
import { Plus, Minus, Search, X, LayoutGrid, Carrot, Flame, Cookie, Droplets, Wheat } from 'lucide-react'
import initialInventory from '../data/inventoryData'
import './Inventory.css'

const sections = [
  { key: 'vegetables', label: 'Vegetables', icon: Carrot, unit: 'kg' },
  { key: 'masalas', label: 'Masalas & Spices', icon: Flame, unit: 'kg' },
  { key: 'biscuits', label: 'Biscuits & Snacks', icon: Cookie, unit: 'packs' },
  { key: 'liquid', label: 'Liquid Food', icon: Droplets, unit: 'L' },
  { key: 'dairy_grains', label: 'Dairy & Grains', icon: Wheat, unit: 'kg' }
]

const statuses = { available: 'Available', low: 'Low Stock', out: 'Out of Stock' }

const getStatus = (item) =>
  item.qty <= 0 ? 'out' : item.qty <= item.threshold ? 'low' : 'available'

const formatQty = (value, unit) =>
  ['kg', 'L'].includes(unit) ? value.toFixed(2) : String(value)

const formatDate = (date) =>
  date
    ? new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—'

const getStep = (item) => {
  if (['g', 'mL'].includes(item.unit)) return 100
  if (['kg', 'L'].includes(item.unit)) return item.threshold < 1 ? 0.25 : 0.5
  return 1
}

const btn = (active) => (active ? 'inv-btn active' : 'inv-btn')

function Inventory() {
  const [items, setItems] = useState(initialInventory)
  const [section, setSection] = useState('all')
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(null) // null means the popup is closed
  const [error, setError] = useState('')

  const count = (key) => items.filter((item) => getStatus(item) === key).length
  const query = search.trim().toLowerCase()
  const matches = (item) =>
    `${item.name} ${item.sku} ${item.storage || ''}`.toLowerCase().includes(query) &&
    (status === 'all' || getStatus(item) === status)

  const openForm = (item) => {
    setError('')
    if (item) return setForm({ ...item, expiry: item.expiry || '' })
    const chosen = sections.find((s) => s.key === section) || sections[0]
    setForm({ section: chosen.key, sku: '', name: '', qty: '', threshold: '', unit: chosen.unit, storage: 'Chilled', expiry: '' })
  }

  const change = (e) => {
    const { name, value } = e.target
    const unit = name === 'section' ? sections.find((s) => s.key === value).unit : null
    setForm({ ...form, [name]: value, ...(unit && { unit }) })
  }

  const save = (e) => {
    e.preventDefault()
    const sku = form.sku.trim().toUpperCase()
    const name = form.name.trim()
    if (!sku || !name) return setError('Enter a SKU and product name.')
    if (items.some((item) => item.sku === sku && item.id !== form.id)) {
      return setError('This SKU is already used.')
    }
    const saved = {
      ...form,
      id: form.id || String(Date.now()),
      sku,
      name,
      qty: Number(form.qty),
      threshold: Number(form.threshold),
      storage: form.section === 'liquid' ? form.storage || 'Chilled' : undefined,
      expiry: form.expiry || null
    }
    setItems(form.id ? items.map((item) => (item.id === form.id ? saved : item)) : [saved, ...items])
    setForm(null)
  }

  const adjust = (item, direction) => {
    const qty = Math.max(0, Math.round((item.qty + direction * getStep(item)) * 100) / 100)
    setItems((current) => current.map((i) => (i.id === item.id ? { ...i, qty } : i)))
  }

  const field = (label, name, props) => (
    <label className="inv-label">
      {label}
      <input className="inv-input" name={name} value={form[name]} onChange={change} required {...props} />
    </label>
  )

  const select = (label, name, options) => (
    <label className="inv-label">
      {label}
      <select className="inv-input" name={name} value={form[name]} onChange={change}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  )

  return (
    <div className="inv-page">
      <div className="inv-header">
        <div>
          <h1 className="inv-title">Inventory Management</h1>
          <p className="inv-subtitle">Pure veg raw stock and pantry control</p>
        </div>
        <button onClick={() => openForm()} className={btn(true)}>
          <Plus size={16} /> Add Item
        </button>
      </div>

      <div className="inv-stats">
        {[
          ['Total Items', items.length, ''],
          ['Available', count('available'), 'available'],
          ['Low Stock', count('low'), 'low'],
          ['Out of Stock', count('out'), 'out']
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
              <span>({key === 'all' ? items.length : items.filter((i) => i.section === key).length})</span>
            </button>
          ))}
        </div>
        <div className="inv-row">
          <div className="inv-search">
            <Search size={16} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or SKU" className="inv-input" />
          </div>
          {[['all', 'All Statuses'], ...Object.entries(statuses)].map(([key, label]) => (
            <button key={key} onClick={() => setStatus(key)} className={btn(status === key)}>{label}</button>
          ))}
        </div>
      </div>

      {sections.filter((s) => section === 'all' || section === s.key).map(({ key, label, icon: Icon }) => {
        const rows = items.filter((item) => item.section === key && matches(item))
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
                    return (
                      <tr key={item.id} className={state}>
                        <td className="inv-sku">{item.sku}</td>
                        <td className="inv-name">{item.name}</td>
                        {key === 'liquid' && <td>{item.storage}</td>}
                        <td className="inv-qty">{formatQty(item.qty, item.unit)} {item.unit}</td>
                        <td className="inv-muted">{formatQty(item.threshold, item.unit)} {item.unit}</td>
                        <td>
                          <span className={`inv-badge ${state}`}>{statuses[state]}</span>
                        </td>
                        <td>{formatDate(item.expiry)}</td>
                        <td>
                          <div className="inv-actions">
                            <button aria-label={`Decrease ${item.name}`} disabled={item.qty <= 0} onClick={() => adjust(item, -1)} className="inv-btn"><Minus size={14} /></button>
                            <button aria-label={`Increase ${item.name}`} onClick={() => adjust(item, 1)} className={btn(false)}><Plus size={14} /></button>
                            <button onClick={() => openForm(item)} className={btn(getStatus(item) === 'out')}>
                              {getStatus(item) === 'out' ? 'Restock' : 'Edit'}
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
      })}

      {form && (
        <div className="inv-overlay">
          <form onSubmit={save} className="inv-card inv-form">
            <div className="inv-modal-head">
              <h3>{form.id ? 'Edit Item' : 'Add Item'}</h3>
              <button type="button" aria-label="Close" onClick={() => setForm(null)} className="inv-close"><X size={20} /></button>
            </div>
            {select('Section', 'section', sections.map((s) => [s.key, s.label]))}
            {field('SKU Code', 'sku')}
            {field('Product Name', 'name')}
            {form.section === 'liquid' && select('Storage', 'storage', [['Chilled', 'Chilled'], ['Ambient', 'Ambient']])}
            <div className="inv-grid-3">
              {field('Quantity', 'qty', { type: 'number', min: 0, step: 'any' })}
              {field('Minimum', 'threshold', { type: 'number', min: 0, step: 'any' })}
              {select('Unit', 'unit', ['kg', 'g', 'packs', 'boxes', 'L', 'mL', 'bottles'].map((u) => [u, u]))}
            </div>
            {field('Expiry Date', 'expiry', { type: 'date', required: false })}
            {error && <p className="inv-error">{error}</p>}
            <button type="submit" className="inv-btn active inv-save">Save Item</button>
          </form>
        </div>
      )}
    </div>
  )
}

export default Inventory
