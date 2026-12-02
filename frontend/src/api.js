import axios from 'axios'
const api = axios.create({ baseURL: '/api' })
api.interceptors.request.use(c => { const t = localStorage.getItem('token'); if (t) c.headers.Authorization = `Bearer ${t}`; return c })
export const errMsg = e => e?.response?.data?.error || e?.message || 'Something went wrong'
export const inr = n => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })
const E = { Potato: '🥔', Tomato: '🍅', Onion: '🧅', Carrot: '🥕', Spinach: '🥬', Cauliflower: '🥦', Broccoli: '🥦', Cabbage: '🥬', Cucumber: '🥒', Eggplant: '🍆', Bell: '🫑', Green: '🫛', Pumpkin: '🎃', Radish: '🌱', Okra: '🌿', Apple: '🍎', Banana: '🍌', Mango: '🥭', Orange: '🍊', Grapes: '🍇', Watermelon: '🍉', Papaya: '🍈', Pineapple: '🍍', Strawberry: '🍓', Pear: '🍐', Kiwi: '🥝', Guava: '🍏', Pomegranate: '🍎', Cherry: '🍒', Lemon: '🍋' }
export const emoji = n => E[n.split(' ')[0]] || '🛒'
export default api
