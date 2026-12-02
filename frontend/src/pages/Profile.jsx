import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Mail, Package, Phone, User } from 'lucide-react'
import api, { errMsg, inr } from '../api'
import { Tracker } from './Orders'

export default function Profile() {
  const [profile, setProfile] = useState(null)
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api.get('/auth/me'), api.get('/orders')])
      .then(([userResponse, ordersResponse]) => {
        setProfile(userResponse.data)
        setOrders(ordersResponse.data)
      })
      .catch(e => setError(errMsg(e)))
  }, [])

  if (error) return <p className="py-12 text-center text-red-600">{error}</p>
  if (!profile || !orders) return <p className="py-20 text-center text-stone-400">Loading your profile…</p>

  const activeOrders = orders.filter(o => !['Delivered', 'Cancelled'].includes(o.status))
  return <div className="space-y-6">
    <div>
      <h1 className="text-2xl font-bold">My profile</h1>
      <p className="mt-1 text-sm text-stone-500">Your account details and order updates.</p>
    </div>
    <section className="card">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-leaf-50 text-leaf-700"><User size={24} /></span>
        <div><h2 className="text-lg font-bold">{profile.name}</h2><p className="text-sm text-stone-500">{profile.role === 'admin' ? 'Administrator' : 'Customer'}</p></div>
      </div>
      <div className="grid gap-3 text-sm sm:grid-cols-2">
        <p className="flex items-center gap-2"><Mail size={16} className="text-leaf-600" />{profile.email}</p>
        <p className="flex items-center gap-2"><Phone size={16} className="text-leaf-600" />{profile.phone || 'No phone number added'}</p>
      </div>
    </section>

    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="text-xl font-bold">Your orders</h2><p className="text-sm text-stone-500">{activeOrders.length} in progress · {orders.length} total</p></div>
        <Link to="/orders" className="text-sm font-semibold text-leaf-700">View all orders <ArrowRight size={15} className="inline" /></Link>
      </div>
      {orders.length === 0 ? <div className="card text-center"><Package className="mx-auto mb-2 text-stone-400" /><p className="text-stone-500">You haven’t placed an order yet.</p><Link to="/shop" className="btn mt-4">Start shopping</Link></div> :
        <div className="space-y-4">{orders.map(o => <article key={o.id} className="card space-y-4 !p-4 sm:!p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h3 className="font-bold">Order #{o.number}</h3><p className="text-xs text-stone-500">{new Date(o.created_at).toLocaleString()}</p></div>
            <div className="text-right"><b>{inr(o.total)}</b><p className="text-xs text-leaf-700">{o.status}</p></div>
          </div>
          <Tracker status={o.status} />
          <div className="flex justify-end"><Link to={`/orders/${o.id}`} className="btn-o !px-4 !py-2">Track order <ArrowRight size={15} /></Link></div>
        </article>)}</div>}
    </section>
  </div>
}
