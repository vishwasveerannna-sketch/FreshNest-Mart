import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api'
import ProductCard from './ProductCard'
const Section = ({ title, items, to }) => items.length > 0 && <section className="mt-10">
  <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-bold">{title}</h2>{to && <Link to={to} className="text-sm font-semibold text-leaf-600">See all</Link>}</div>
  <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{items.slice(0, 4).map(p => <ProductCard key={p.id} p={p} />)}</div></section>
export default function Home() {
  const [all, setAll] = useState(null)
  useEffect(() => { api.get('/products').then(r => setAll(r.data)) }, [])
  if (!all) return <p className="py-20 text-center text-stone-400">Loading fresh produce…</p>
  const by = c => all.filter(p => p.category === c)
  return <>
    <div className="overflow-hidden rounded-[2rem] bg-gradient-to-br from-leaf-600 to-leaf-500 p-8 text-white shadow-soft md:p-12">
      <p className="text-sm font-medium text-leaf-100">Farm fresh · Same-day delivery</p>
      <h1 className="mt-2 max-w-md text-3xl font-bold leading-tight md:text-5xl">Fresh from the shop to your kitchen</h1>
      <p className="mt-3 text-leaf-100">Use code <b>FRESH10</b> for 10% off orders above ₹300.</p>
      <Link to="/shop" className="mt-6 inline-block rounded-full bg-white px-6 py-3 font-semibold text-leaf-700">Shop now</Link></div>
    <div className="mt-8 grid grid-cols-2 gap-4">{[['Vegetables', '/vegetables', '🥕'], ['Fruits', '/fruits', '🍎']].map(([n, t, e]) =>
      <Link key={n} to={t} className="card flex items-center gap-4 transition hover:-translate-y-1"><span className="text-5xl">{e}</span><b className="text-lg">{n}</b></Link>)}</div>
    <Section title="Fresh vegetables" items={by('vegetables')} to="/vegetables" />
    <Section title="Fresh fruits" items={by('fruits')} to="/fruits" />
    <Section title="Special offers" items={all.filter(p => p.discount_price)} to="/shop" />
    <Section title="Best sellers" items={[...all].sort((a, b) => b.rating - a.rating)} to="/shop?sort=rating" />
    <Section title="Recently added" items={[...all].reverse()} to="/shop" />
  </>
}
