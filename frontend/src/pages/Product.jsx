import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api, { emoji, inr, errMsg } from '../api'
import { useApp } from '../store'
import ProductCard from './ProductCard'
export default function Product() {
  const { id } = useParams(); const nav = useNavigate(); const { user, setQty, cart } = useApp()
  const [p, setP] = useState(null); const [qty, setQ] = useState(1)
  useEffect(() => { setP(null); setQ(1); api.get('/products/' + id).then(r => setP(r.data)).catch(() => nav('/')) }, [id])
  if (!p) return <p className="py-20 text-center text-stone-400">Loading…</p>
  const add = async (go) => {
    if (!user) return nav('/login')
    try { const cur = cart.find(i => i.product.id === p.id)?.quantity || 0; await setQty(p.id, cur + qty); nav(go ? '/checkout' : '/cart') } catch (e) { alert(errMsg(e)) }
  }
  return <>
    <div className="card grid gap-8 md:grid-cols-2">
      <div className="flex h-72 items-center justify-center rounded-3xl bg-leaf-50 text-9xl">{p.image_url ? <img src={p.image_url} alt={p.name} className="h-full w-full rounded-3xl object-cover" /> : emoji(p.name)}</div>
      <div><h1 className="text-3xl font-bold">{p.name}</h1><p className="mt-1 text-sm text-stone-500">per {p.unit} · ⭐ {p.rating}</p>
        <p className="mt-4 text-3xl font-bold text-leaf-700">{inr(p.discount_price || p.price)} {p.discount_price && <s className="text-base font-normal text-stone-400">{inr(p.price)}</s>}</p>
        <p className="mt-4 text-stone-600">{p.description}</p>
        <p className={`mt-3 text-sm font-medium ${p.available ? 'text-leaf-600' : 'text-red-500'}`}>{p.available ? `${p.stock} in stock` : 'Out of stock'}</p>
        <div className="mt-5 flex items-center gap-3">
          <button className="btn-o !px-4" onClick={() => setQ(Math.max(1, qty - 1))}>−</button><b className="w-8 text-center">{qty}</b>
          <button className="btn-o !px-4" onClick={() => setQ(Math.min(p.stock, qty + 1))}>+</button></div>
        <div className="mt-6 flex gap-3"><button disabled={!p.available} className="btn-o" onClick={() => add(false)}>Add to cart</button><button disabled={!p.available} className="btn" onClick={() => add(true)}>Buy now</button></div></div></div>
    {p.related.length > 0 && <><h2 className="mb-4 mt-10 text-xl font-bold">Related products</h2><div className="grid grid-cols-2 gap-4 md:grid-cols-4">{p.related.map(r => <ProductCard key={r.id} p={r} />)}</div></>}
  </>
}
