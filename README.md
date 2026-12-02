# FreshNest – Fresh Fruits & Vegetables

Online grocery app for a local fruits & vegetables shop. React + Vite + Tailwind frontend, Flask + SQLAlchemy + PostgreSQL backend, JWT auth, Razorpay payments.

## Easiest way to run (no npm, no PostgreSQL)
The built frontend is included in `frontend/dist` and is served by the backend. Do NOT open `index.html` by double-click – it is blank without a server.
```
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
export DATABASE_URL=sqlite:///freshnest.db JWT_SECRET_KEY=any-long-random-string ADMIN_PASSWORD=ChangeMe123!   # Windows: use `set`
python seed.py
python run.py
```
Open **http://localhost:5000**. (Add `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` env vars for online payments; COD works without them.) Admin: admin@freshnest.local / your ADMIN_PASSWORD, at `/admin`.
After changing frontend code, rebuild with `cd frontend && npm install && npm run build`.

## Quick start (PostgreSQL + dev server)
Requirements: Python 3.10+, Node 18+, PostgreSQL 14+.

1. **Config**: `cp .env.example .env`, then set `DATABASE_URL`, a long random `JWT_SECRET_KEY`, `ADMIN_PASSWORD`, and your Razorpay **test** keys
   (dashboard.razorpay.com → Settings → API Keys → Generate Test Key). Never commit `.env`.
2. **Database**: `createdb freshnest`
3. **Backend**
   ```
   cd backend
   python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
   pip install -r requirements.txt
   export $(grep -v '^#' ../.env | xargs)                 # or rely on run.py loading ../.env
   flask --app run.py db upgrade                          # applies migrations/
   python seed.py                                         # 30 products, 2 categories, coupons FRESH10 & WELCOME50, admin user
   python run.py                                          # http://localhost:5000/api
   ```
4. **Frontend**: `cd frontend && npm install && npm run dev` → http://localhost:5173 (dev server proxies /api to port 5000).
5. **Admin login**: `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`, then open `/admin`.

Test payments: use Razorpay test cards/UPI (`success@razorpay`) from https://razorpay.com/docs/payments/payments/test-card-details/

## Features
Customer: browse, search, category/price/stock filters, product details with related items, persistent server-side cart with stock limits, saved addresses, coupons, free-delivery threshold, COD or Razorpay checkout, order history, live-style status tracker, cancel, reorder.
Admin: dashboard stats + low-stock list, product add/edit/price/discount/stock/image URL/enable-disable, order status updates, customers with order counts.
Security: hashed passwords, JWT with roles, backend-computed prices, row-locked stock updates in one transaction, idempotent order creation, HMAC payment-signature verification, secrets only in env.

## Known gaps (not implemented)
Product images are empty by default (emoji tiles shown) – paste image URLs (e.g. Cloudinary) in Admin → Products; direct file upload is not built.
Category create/edit/delete UI+API, reviews, wishlist, forgot-password, invoices, email notifications, recently-viewed.
Not tested against real PostgreSQL or live Razorpay (backend verified on SQLite with simulated signature; frontend build verified, UI not browser-tested).

## Deployment
Backend: `pip install gunicorn`, run `gunicorn -w 3 "app:create_app()"` behind HTTPS (nginx/Render/Railway) with env vars set and `flask db upgrade`.
Frontend: `npm run build`, serve `dist/` (Netlify/Vercel/nginx) and route `/api` to the backend (or add a `VITE`-based base URL). Switch Razorpay to live keys only after testing. Set `CORS_ORIGIN` to your site URL.

## API (prefix /api, `Authorization: Bearer <token>`)
- Auth: POST /auth/register, /auth/login · GET /auth/me
- Catalogue: GET /products?q=&category=&sort=price_asc|price_desc|rating&in_stock=1 · GET /products/:id · GET /categories
- Cart: GET /cart · PUT /cart/:productId {quantity} · POST /cart/quote {coupon}
- Addresses: GET/POST /addresses
- Orders: POST /orders {address_id, payment_method: COD|RAZORPAY, idempotency_key, coupon} · GET /orders · GET /orders/:id · POST /orders/:id/cancel · POST /orders/:id/reorder
- Payments: POST /orders/:id/razorpay · POST /payments/verify {razorpay_order_id, razorpay_payment_id, razorpay_signature} · POST /payments/failed
- Admin: GET /admin/stats, /admin/orders, /admin/customers, /admin/products · PUT /admin/orders/:id/status · POST/PUT/DELETE /admin/products (DELETE disables the product)
