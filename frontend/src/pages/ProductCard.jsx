import { Link, useNavigate } from 'react-router-dom'
import { Plus, Star } from 'lucide-react'
import { useApp } from '../store'
import { emoji, inr, errMsg } from '../api'
export default function ProductCard({ p }) {
  const { user, setQty, cart } = useApp(); const nav = useNavigate()
  const inCart = cart.find(i => i.product.id === p.id)?.quantity || 0
  const add = async () => { if (!user) return nav('/login'); try { await setQty(p.id, inCart + 1) } catch (e) { alert(errMsg(e)) } }
  return <div className="card fade flex flex-col transition hover:-translate-y-1">
    <Link to={`/product/${p.id}`} className="mb-3 flex h-32 items-center justify-center rounded-2xl bg-leaf-50 text-6xl">
      {p.image_url ? <img src={p.image_url} alt={p.name} className="h-full w-full rounded-2xl object-cover" /> : emoji(p.name)}</Link>
    <div className="flex items-center justify-between"><h3 className="font-semibold">{p.name}</h3><span className="flex items-center gap-0.5 text-xs text-amber-600"><Star size={12} className="fill-amber-400" />{p.rating}</span></div>
    <p className="text-xs text-stone-500">per {p.unit}</p>
    <div className="mt-auto flex items-end justify-between pt-3">
      <div><b className="text-leaf-700">{inr(p.discount_price || p.price)}</b>{p.discount_price && <s className="ml-1 text-xs text-stone-400">{inr(p.price)}</s>}</div>
      <button disabled={!p.available} onClick={add} className="btn !px-3 !py-2">{p.available ? <><Plus size={16} />{inCart || 'Add'}</> : 'Out'}</button></div>
  </div>
}
