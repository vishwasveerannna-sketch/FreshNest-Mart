import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api from '../api'
import ProductCard from './ProductCard'
export default function Shop({ category }) {
  const [sp, setSp] = useSearchParams(); const [items, setItems] = useState(null)
  const q = sp.get('q') || '', sort = sp.get('sort') || '', inStock = sp.get('in_stock') === '1', cat = category || sp.get('category') || ''
  useEffect(() => { setItems(null); api.get('/products', { params: { q, sort, category: cat, in_stock: inStock ? 1 : undefined } }).then(r => setItems(r.data)) }, [q, sort, cat, inStock])
  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n) }
  return <>
    <h1 className="mb-4 text-2xl font-bold capitalize">{cat || 'All products'}{q && ` · “${q}”`}</h1>
    <div className="mb-5 flex flex-wrap items-center gap-3">
      {!category && <select className="inp !w-auto" value={cat} onChange={e => set('category', e.target.value)}><option value="">All categories</option><option value="vegetables">Vegetables</option><option value="fruits">Fruits</option></select>}
      <select className="inp !w-auto" value={sort} onChange={e => set('sort', e.target.value)}><option value="">Sort: Featured</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="rating">Top rated</option></select>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={inStock} onChange={e => set('in_stock', e.target.checked ? '1' : '')} />In stock only</label></div>
    {!items ? <p className="py-16 text-center text-stone-400">Loading…</p> : items.length === 0 ? <p className="py-16 text-center text-stone-500">No products found.</p> :
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{items.map(p => <ProductCard key={p.id} p={p} />)}</div>}
  </>
}
