import { Routes, Route, Link, Navigate, useNavigate, Outlet } from 'react-router-dom'
import { ShoppingCart, Search, MapPin, User, Leaf } from 'lucide-react'
import { useState } from 'react'
import { useApp } from './store'
import Home from './pages/Home'
import Shop from './pages/Shop'
import Product from './pages/Product'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import Orders from './pages/Orders'
import Profile from './pages/Profile'
import { Login, Register } from './pages/Auth'
import Admin from './pages/Admin'

function Layout() {
  const { user, count, logout } = useApp(); const nav = useNavigate(); const [q, setQ] = useState('')
  return <div className="min-h-screen flex flex-col">
    <header className="sticky top-0 z-20 bg-white/90 backdrop-blur shadow-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-base font-bold text-leaf-700 sm:text-lg"><Leaf className="fill-leaf-500" />SG Vegetables and Fruits</Link>
        <span className="hidden items-center gap-1 text-xs text-stone-500 md:flex"><MapPin size={14} />Deliver to your area</span>
        <form onSubmit={e => { e.preventDefault(); nav('/shop?q=' + encodeURIComponent(q)) }} className="relative order-last w-full flex-1 md:order-none md:w-auto">
          <Search size={16} className="absolute left-4 top-3 text-stone-400" />
          <input className="inp pl-10" placeholder="Search fruits & vegetables" value={q} onChange={e => setQ(e.target.value)} />
        </form>
        {user?.role === 'admin' && <Link to="/admin" className="text-sm font-semibold text-leaf-700">Admin</Link>}
        {user ? <><Link to="/profile" className="flex items-center gap-2 rounded-full bg-leaf-50 px-3 py-2 text-sm font-medium text-leaf-800"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-white"><User size={16} /></span><span className="max-w-24 truncate">{user.name}</span></Link><Link to="/orders" className="text-sm font-medium">Orders</Link><button onClick={() => { logout(); nav('/') }} className="text-sm text-stone-500">Logout</button></>
          : <Link to="/login" className="btn-o"><User size={16} />Login</Link>}
        <Link to="/cart" className="relative rounded-full bg-leaf-50 p-2.5 text-leaf-700"><ShoppingCart size={20} />
          {count > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-orange-500 px-1.5 text-xs font-bold text-white">{count}</span>}</Link>
      </div>
    </header>
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 fade"><Outlet /></main>
    <footer className="bg-leaf-700 px-4 py-8 text-sm text-leaf-100"><div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4">
      <div><b className="text-white">SG Vegetables and Fruits</b><br />Fresh fruits & vegetables from your local shop.</div>
      <div>Contact: sgvegetables@gmail.com · 9488205668</div><div>Shop · Orders · Terms · Privacy</div></div></footer>
  </div>
}
export const Private = ({ children, admin }) => {
  const { user } = useApp()
  if (!user) return <Navigate to="/login" replace />
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />
  return children
}
export default function App() {
  return <Routes><Route element={<Layout />}>
    <Route path="/" element={<Home />} /><Route path="/shop" element={<Shop />} />
    <Route path="/vegetables" element={<Shop category="vegetables" />} /><Route path="/fruits" element={<Shop category="fruits" />} />
    <Route path="/product/:id" element={<Product />} />
    <Route path="/login" element={<Login />} /><Route path="/register" element={<Register />} />
    <Route path="/profile" element={<Private><Profile /></Private>} />
    <Route path="/cart" element={<Private><Cart /></Private>} /><Route path="/checkout" element={<Private><Checkout /></Private>} />
    <Route path="/orders" element={<Private><Orders /></Private>} /><Route path="/orders/:id" element={<Private><Orders /></Private>} />
    <Route path="/admin" element={<Private admin><Admin /></Private>} />
  </Route></Routes>
}
