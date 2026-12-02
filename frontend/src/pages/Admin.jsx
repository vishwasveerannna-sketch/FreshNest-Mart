import { useEffect, useRef, useState } from 'react'
import api, { inr, errMsg } from '../api'
import { Tracker } from './Orders'
const STATUSES = ['Order Placed', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled']
export default function Admin() {
  const [tab, setTab] = useState('Dashboard'); const [stats, setStats] = useState(null); const [orders, setOrders] = useState([]); const [custs, setCusts] = useState([]); const [prods, setProds] = useState([]); const [cats, setCats] = useState([])
  const [np, setNp] = useState({ name: '', category_id: '', price: '', unit: '', stock: 0, description: '' })
  const loadVersion = useRef(0)
  const load = async () => {
    const version = ++loadVersion.current
    const [statsRes, ordersRes, customersRes, productsRes, categoriesRes] = await Promise.all([
      api.get('/admin/stats'), api.get('/admin/orders'), api.get('/admin/customers'), api.get('/admin/products'), api.get('/categories')
    ])
    if (version !== loadVersion.current) return
    setStats(statsRes.data); setOrders(ordersRes.data); setCusts(customersRes.data); setProds(productsRes.data); setCats(categoriesRes.data)
  }
  useEffect(() => { load().catch(e => alert(errMsg(e))) }, [])
  const act = async fn => { try { await fn(); await load() } catch (e) { alert(errMsg(e)) } }
  const upd = (p, k, v) => act(() => api.put('/admin/products/' + p.id, { [k]: v === '' ? null : v }))
  const Cell = ({ p, k }) => <input defaultValue={p[k] ?? ''} className="inp !w-20 !px-2 !py-1" onBlur={e => String(p[k] ?? '') !== e.target.value && upd(p, k, e.target.value)} />
  return <div><h1 className="mb-4 text-2xl font-bold">Admin dashboard</h1>
    <div className="mb-5 flex gap-2">{['Dashboard', 'Products', 'Orders', 'Customers'].map(t => <button key={t} onClick={() => setTab(t)} className={tab === t ? 'btn' : 'btn-o'}>{t}</button>)}</div>
    {tab === 'Dashboard' && stats && <><div className="grid grid-cols-2 gap-4 md:grid-cols-3">{[['Revenue', inr(stats.revenue)], ['Orders', stats.orders], ['Customers', stats.customers], ['Products', stats.products], ['Pending', stats.pending], ['Completed', stats.completed]].map(([l, v]) =>
      <div key={l} className="card"><p className="text-sm text-stone-500">{l}</p><b className="text-2xl text-leaf-700">{v}</b></div>)}</div>
      <div className="card mt-5"><h2 className="font-bold">Low stock (&lt; 10)</h2>{stats.low_stock.length ? stats.low_stock.map(p => <p key={p.id} className="text-sm">{p.name}: {p.stock}</p>) : <p className="text-sm text-stone-500">All good.</p>}</div>
      <div className="card mt-5"><h2 className="mb-2 font-bold">Recent orders</h2>{orders.slice(0, 5).map(o => <p key={o.id} className="flex justify-between text-sm"><span>#{o.number} · {o.customer}</span><span>{inr(o.total)} · {o.status}</span></p>)}</div></>}
    {tab === 'Products' && <><form className="card mb-5 grid gap-2 md:grid-cols-6" onSubmit={e => { e.preventDefault(); act(() => api.post('/admin/products', np)) }}>
      <input className="inp" placeholder="Name" required value={np.name} onChange={e => setNp({ ...np, name: e.target.value })} />
      <select className="inp" required value={np.category_id} onChange={e => setNp({ ...np, category_id: e.target.value })}><option value="">Category</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <input className="inp" placeholder="Price" required type="number" value={np.price} onChange={e => setNp({ ...np, price: e.target.value })} />
      <input className="inp" placeholder="Unit" required value={np.unit} onChange={e => setNp({ ...np, unit: e.target.value })} />
      <input className="inp" placeholder="Stock" type="number" value={np.stock} onChange={e => setNp({ ...np, stock: e.target.value })} /><button className="btn">Add product</button></form>
      <div className="card overflow-x-auto !p-3"><table className="w-full text-sm"><thead><tr className="text-left text-stone-500"><th>Name</th><th>Price</th><th>Discount</th><th>Stock</th><th>Image URL</th><th>Active</th></tr></thead><tbody>
        {prods.map(p => <tr key={p.id} className="border-t"><td className="py-1">{p.name}</td><td><Cell p={p} k="price" /></td><td><Cell p={p} k="discount_price" /></td><td><Cell p={p} k="stock" /></td>
          <td><input defaultValue={p.image_url || ''} className="inp !w-40 !px-2 !py-1" placeholder="https://…" onBlur={e => (p.image_url || '') !== e.target.value && upd(p, 'image_url', e.target.value)} /></td>
          <td><input type="checkbox" checked={p.is_active} onChange={e => upd(p, 'is_active', e.target.checked)} /></td></tr>)}</tbody></table></div></>}
    {tab === 'Orders' && <div className="space-y-3">{orders.map(o => <div key={o.id} className="card !p-4 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><b>#{o.number} · {o.customer} ({o.customer_email})</b>
      <select className="inp !w-auto" value={o.status} onChange={e => act(() => api.put(`/admin/orders/${o.id}/status`, { status: e.target.value }))}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></div>
      <p className="my-2 text-stone-500">{o.items.map(i => `${i.name}×${i.quantity}`).join(', ')} · {inr(o.total)} · {o.payment_method}/{o.payment_status}</p><Tracker status={o.status} /></div>)}</div>}
    {tab === 'Customers' && <div className="card !p-4 text-sm">{custs.map(c => <p key={c.id} className="flex justify-between border-b py-2 last:border-0"><span>{c.name} · {c.email} · {c.phone || '—'}</span><b>{c.orders} orders</b></p>)}</div>}
  </div>
}
