import { Link, useNavigate } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { useApp } from '../store'
import { emoji, inr, errMsg } from '../api'
export default function Cart() {
  const { cart, setQty } = useApp(); const nav = useNavigate()
  const change = async (id, q) => { try { await setQty(id, q) } catch (e) { alert(errMsg(e)) } }
  if (!cart.length) return <div className="py-20 text-center"><p className="text-5xl">🧺</p><p className="mt-3 text-stone-500">Your cart is empty.</p><Link to="/shop" className="btn mt-5">Start shopping</Link></div>
  const total = cart.reduce((s, i) => s + i.line_total, 0), qty = cart.reduce((s, i) => s + i.quantity, 0)
  return <div className="grid gap-6 md:grid-cols-3"><div className="space-y-3 md:col-span-2">
    <h1 className="text-2xl font-bold">Your cart</h1>
    {cart.map(({ product: p, quantity, line_total }) => <div key={p.id} className="card flex items-center gap-4 !p-4">
      <span className="text-4xl">{emoji(p.name)}</span><div className="flex-1"><b>{p.name}</b><p className="text-xs text-stone-500">{inr(p.discount_price || p.price)} / {p.unit}</p></div>
      <div className="flex items-center gap-2"><button className="btn-o !px-3 !py-1" onClick={() => change(p.id, quantity - 1)}>−</button><b>{quantity}</b><button className="btn-o !px-3 !py-1" onClick={() => change(p.id, quantity + 1)}>+</button></div>
      <b className="w-20 text-right">{inr(line_total)}</b><button onClick={() => change(p.id, 0)} className="text-red-500"><Trash2 size={18} /></button></div>)}
    <Link to="/shop" className="text-sm font-semibold text-leaf-600">← Continue shopping</Link></div>
    <div className="card h-fit"><h2 className="font-bold">Summary</h2><p className="mt-3 flex justify-between text-sm"><span>Items</span>{qty}</p>
      <p className="mt-1 flex justify-between"><span>Subtotal</span><b>{inr(total)}</b></p><p className="mt-1 text-xs text-stone-500">Coupons and delivery fee are applied at checkout.</p>
      <button className="btn mt-4 w-full" onClick={() => nav('/checkout')}>Proceed to checkout</button></div></div>
}
