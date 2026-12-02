import { useEffect, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { Check } from 'lucide-react'
import api, { inr, errMsg } from '../api'
import { useApp } from '../store'
const STEPS = ['Order Placed', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered']
export const Tracker = ({ status }) => status === 'Cancelled' ? <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-600">This order was cancelled.</p> :
  <div className="flex items-start">{STEPS.map((s, i) => { const on = i <= STEPS.indexOf(status); return <div key={s} className="flex flex-1 flex-col items-center text-center">
    <div className="flex w-full items-center"><div className={`h-1 flex-1 ${i && on ? 'bg-leaf-500' : i ? 'bg-stone-200' : ''}`} />
      <span className={`flex h-7 w-7 items-center justify-center rounded-full ${on ? 'bg-leaf-600 text-white' : 'bg-stone-200'}`}>{on && <Check size={14} />}</span>
      <div className={`h-1 flex-1 ${i < STEPS.length - 1 && i < STEPS.indexOf(status) ? 'bg-leaf-500' : i < STEPS.length - 1 ? 'bg-stone-200' : ''}`} /></div>
    <span className="mt-1 text-[11px]">{s}</span></div> })}</div>
export default function Orders() {
  const { id } = useParams(); const nav = useNavigate(); const { refresh } = useApp(); const [data, setData] = useState(null)
  const load = () => api.get(id ? '/orders/' + id : '/orders').then(r => setData(r.data))
  useEffect(() => { setData(null); load() }, [id])
  if (!data) return <p className="py-20 text-center text-stone-400">Loading…</p>
  const cancel = async o => { if (confirm('Cancel this order?')) try { await api.post(`/orders/${o.id}/cancel`); load() } catch (e) { alert(errMsg(e)) } }
  const reorder = async o => { await api.post(`/orders/${o.id}/reorder`); await refresh(); nav('/cart') }
  if (!id) return data.length === 0 ? <p className="py-20 text-center text-stone-500">No orders yet.</p> : <><h1 className="mb-4 text-2xl font-bold">My orders</h1><div className="space-y-3">
    {data.map(o => <Link key={o.id} to={'/orders/' + o.id} className="card flex items-center justify-between !p-4"><div><b>#{o.number}</b><p className="text-xs text-stone-500">{new Date(o.created_at).toLocaleString()}</p></div>
      <div className="text-right"><b>{inr(o.total)}</b><p className="text-xs text-leaf-600">{o.status}</p></div></Link>)}</div></>
  const o = data
  return <div className="space-y-4"><Link to="/orders" className="text-sm text-leaf-600">← All orders</Link>
    <div className="card"><div className="mb-5 flex justify-between"><h1 className="text-xl font-bold">Order #{o.number}</h1><span className="text-sm">Payment: <b>{o.payment_method} · {o.payment_status}</b></span></div><Tracker status={o.status} /></div>
    <div className="card text-sm">{o.items.map(i => <p key={i.product_id} className="flex justify-between py-1"><span>{i.name} × {i.quantity} ({i.unit})</span>{inr(i.price * i.quantity)}</p>)}
      <div className="mt-2 border-t pt-2"><p className="flex justify-between"><span>Subtotal</span>{inr(o.subtotal)}</p>{o.discount > 0 && <p className="flex justify-between"><span>Discount</span>−{inr(o.discount)}</p>}
        <p className="flex justify-between"><span>Delivery</span>{inr(o.delivery_fee)}</p><p className="flex justify-between font-bold"><span>Total</span>{inr(o.total)}</p></div>
      <p className="mt-3 text-stone-500">Deliver to: {o.address.full_name}, {o.address.house}, {o.address.street}, {o.address.city} {o.address.pincode}</p></div>
    <div className="flex gap-3">{['Order Placed', 'Confirmed'].includes(o.status) && <button className="btn-o" onClick={() => cancel(o)}>Cancel order</button>}<button className="btn" onClick={() => reorder(o)}>Reorder</button></div></div>
}
