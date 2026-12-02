import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import api from './api'
const Ctx = createContext()
export const useApp = () => useContext(Ctx)
export function AppProvider({ children }) {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'))
  const [cart, setCart] = useState([])
  const refresh = useCallback(async () => {
    if (!localStorage.getItem('token')) return setCart([])
    try { setCart((await api.get('/cart')).data.items) } catch { }
  }, [])
  useEffect(() => { refresh() }, [user, refresh])
  const login = d => { localStorage.setItem('token', d.token); localStorage.setItem('user', JSON.stringify(d.user)); setUser(d.user) }
  const logout = () => { localStorage.clear(); setUser(null); setCart([]) }
  const setQty = async (pid, q) => setCart((await api.put('/cart/' + pid, { quantity: q })).data.items)
  const count = cart.reduce((s, i) => s + i.quantity, 0)
  return <Ctx.Provider value={{ user, cart, count, login, logout, setQty, refresh }}>{children}</Ctx.Provider>
}
