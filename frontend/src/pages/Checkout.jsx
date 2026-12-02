import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { inr, errMsg } from '../api'
import { useApp } from '../store'
const blank = { full_name: '', phone: '', email: '', house: '', street: '', city: '', state: '', pincode: '', instructions: '' }
export default function Checkout() {
  const { cart, refresh, user } = useApp(); const nav = useNavigate()
  const [addrs, setAddrs] = useState([]); const [sel, setSel] = useState(null); const [form, setForm] = useState(blank); const [adding, setAdding] = useState(false)
  const [coupon, setCoupon] = useState(''); const [applied, setApplied] = useState(''); const [q, setQ] = useState(null); const [method, setMethod] = useState('RAZORPAY')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const key = useRef(crypto.randomUUID())
  const loadQuote = async c => { try { setQ((await api.post('/cart/quote', { coupon: c })).data); setApplied(c || ''); setErr('') } catch (e) { setErr(errMsg(e)) } }
  useEffect(() => { api.get('/addresses').then(r => { setAddrs(r.data); setSel(r.data[0]?.id || null); setAdding(!r.data.length) }); loadQuote('') }, [])
  const saveAddr = async e => { e.preventDefault(); try { const { data } = await api.post('/addresses', form); setAddrs([...addrs, data]); setSel(data.id); setAdding(false); setForm(blank); setErr('') } catch (x) { setErr(errMsg(x)) } }
  const done = id => { refresh(); nav('/orders/' + id) }
  const pay = async () => {
    if (!sel) return setErr('Select or add a delivery address'); setBusy(true); setErr('')
    try {
      const { data: o } = await api.post('/orders', { address_id: sel, payment_method: method, coupon: applied || undefined, idempotency_key: key.current })
      if (method === 'COD') return done(o.id)
      const { data: r } = await api.post(`/orders/${o.id}/razorpay`)
      const rz = new window.Razorpay({ key: r.key_id, amount: r.amount, currency: r.currency, order_id: r.razorpay_order_id, name: 'SG Vegetables and Fruits', description: 'Order ' + r.order_number,
        prefill: { name: user.name, email: user.email }, theme: { color: '#3d7f21' },
        handler: async resp => { try { await api.post('/payments/verify', resp); done(o.id) } catch (e) { setErr(errMsg(e)); setBusy(false) } },
        modal: { ondismiss: () => { api.post('/payments/failed', { razorpay_order_id: r.razorpay_order_id, reason: 'Checkout dismissed' }); setErr('Payment cancelled. Your order is saved — you can retry.'); setBusy(false) } } })
      rz.on('payment.failed', x => api.post('/payments/failed', { razorpay_order_id: r.razorpay_order_id, reason: x.error?.description }))
      rz.open()
    } catch (e) { setErr(errMsg(e)); setBusy(false); if (!e?.response?.data?.error?.includes('Razorpay')) key.current = crypto.randomUUID() }
  }
  if (!cart.length && !busy) return <p className="py-20 text-center text-stone-500">Your cart is empty.</p>
  const on = k => ({ value: form[k], onChange: e => setForm({ ...form, [k]: e.target.value }) })
  return <div className="grid gap-6 md:grid-cols-3"><div className="space-y-4 md:col-span-2">
    <h1 className="text-2xl font-bold">Checkout</h1>
    <div className="card"><h2 className="mb-3 font-bold">Delivery address</h2>
      {addrs.map(a => <label key={a.id} className={`mb-2 flex cursor-pointer gap-3 rounded-2xl border p-3 text-sm ${sel === a.id ? 'border-leaf-500 bg-leaf-50' : 'border-stone-200'}`}>
        <input type="radio" checked={sel === a.id} onChange={() => setSel(a.id)} /><span><b>{a.full_name}</b> · {a.phone}<br />{a.house}, {a.street}, {a.city}, {a.state} {a.pincode}</span></label>)}
      {!adding ? <button className="btn-o mt-2" onClick={() => setAdding(true)}>+ Add new address</button> :
        <form onSubmit={saveAddr} className="mt-2 grid gap-3 md:grid-cols-2">
          <input className="inp" placeholder="Full name" required {...on('full_name')} /><input className="inp" placeholder="Mobile number" required {...on('phone')} />
          <input className="inp md:col-span-2" type="email" placeholder="Email" {...on('email')} /><input className="inp" placeholder="House no." required {...on('house')} /><input className="inp" placeholder="Street" required {...on('street')} />
          <input className="inp" placeholder="City" required {...on('city')} /><input className="inp" placeholder="State" required {...on('state')} /><input className="inp" placeholder="PIN code" required {...on('pincode')} />
          <input className="inp" placeholder="Delivery instructions" {...on('instructions')} /><button className="btn md:col-span-2">Save address</button></form>}</div>
    <div className="card"><h2 className="mb-3 font-bold">Payment</h2>{[['RAZORPAY', 'Pay with Razorpay (UPI, cards, net banking)'], ['COD', 'Cash on delivery']].map(([v, l]) =>
      <label key={v} className="mb-2 flex gap-3 text-sm"><input type="radio" checked={method === v} onChange={() => setMethod(v)} />{l}</label>)}</div></div>
    <div className="card h-fit"><h2 className="font-bold">Order summary</h2>
      <div className="my-3 space-y-1 text-sm">{cart.map(i => <p key={i.product.id} className="flex justify-between"><span>{i.product.name} × {i.quantity}</span>{inr(i.line_total)}</p>)}</div>
      <div className="flex gap-2"><input className="inp" placeholder="Coupon code" value={coupon} onChange={e => setCoupon(e.target.value)} /><button className="btn-o" onClick={() => loadQuote(coupon.trim())}>Apply</button></div>
      {q && <div className="mt-3 space-y-1 text-sm"><p className="flex justify-between"><span>Subtotal</span>{inr(q.subtotal)}</p>{q.discount > 0 && <p className="flex justify-between text-leaf-600"><span>Discount ({applied})</span>−{inr(q.discount)}</p>}
        <p className="flex justify-between"><span>Delivery</span>{q.delivery_fee ? inr(q.delivery_fee) : 'Free'}</p><p className="flex justify-between border-t pt-2 text-base font-bold"><span>Total</span>{inr(q.total)}</p></div>}
      {err && <p className="mt-3 text-sm text-red-500">{err}</p>}
      <button disabled={busy} className="btn mt-4 w-full" onClick={pay}>{busy ? 'Processing…' : method === 'COD' ? 'Place order' : 'Pay with Razorpay'}</button></div></div>
}
