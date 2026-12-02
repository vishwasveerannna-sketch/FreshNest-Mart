import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api, { errMsg } from '../api'
import { useApp } from '../store'
const Form = ({ reg }) => {
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' }); const [err, setErr] = useState(''); const { login } = useApp(); const nav = useNavigate()
  const submit = async e => { e.preventDefault(); setErr(''); try { const { data } = await api.post(reg ? '/auth/register' : '/auth/login', f); login(data); nav(data.user.role === 'admin' ? '/admin' : '/') } catch (x) { setErr(errMsg(x)) } }
  const on = k => ({ value: f[k], onChange: e => setF({ ...f, [k]: e.target.value }) })
  return <form onSubmit={submit} className="card mx-auto max-w-sm space-y-3"><h1 className="text-2xl font-bold">{reg ? 'Create account' : 'Welcome back'}</h1>
    {reg && <input className="inp" placeholder="Full name" required {...on('name')} />}
    <input className="inp" type="email" placeholder="Email" required {...on('email')} />
    {reg && <input className="inp" placeholder="Mobile (optional)" {...on('phone')} />}
    <input className="inp" type="password" placeholder="Password (min 8 chars)" required minLength={8} {...on('password')} />
    {err && <p className="text-sm text-red-500">{err}</p>}<button className="btn w-full">{reg ? 'Register' : 'Login'}</button>
    <p className="text-center text-sm">{reg ? <Link to="/login">Have an account? Login</Link> : <Link to="/register">New here? Register</Link>}</p></form>
}
export const Login = () => <Form />
export const Register = () => <Form reg />
