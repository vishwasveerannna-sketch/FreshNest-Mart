import os, hmac, hashlib, secrets, re
from decimal import Decimal
from functools import wraps
from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity, get_jwt
from werkzeug.security import generate_password_hash, check_password_hash
from sqlalchemy import func
from . import db, ApiError
from .models import *

bp = Blueprint("api", __name__)
STATUSES = ["Order Placed", "Confirmed", "Preparing", "Out for Delivery", "Delivered", "Cancelled"]
D = Decimal
def uid(): return int(get_jwt_identity())
def body(*req):
    d = request.get_json(silent=True) or {}
    for k in req:
        if not str(d.get(k, "")).strip(): raise ApiError(f"{k} is required")
    return d
def admin_only(f):
    @wraps(f)
    @jwt_required()
    def w(*a, **k):
        if get_jwt().get("role") != "admin": raise ApiError("Admin access required", 403)
        return f(*a, **k)
    return w
def token(u): return create_access_token(identity=str(u.id), additional_claims={"role": u.role})

# ---------- auth ----------
@bp.post("/auth/register")
def register():
    d = body("name", "email", "password")
    email = d["email"].strip().lower()
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email): raise ApiError("Invalid email")
    if len(d["password"]) < 8: raise ApiError("Password must be at least 8 characters")
    if User.query.filter_by(email=email).first(): raise ApiError("Email already registered", 409)
    u = User(name=d["name"].strip(), email=email, phone=d.get("phone"), password_hash=generate_password_hash(d["password"]))
    db.session.add(u); db.session.commit()
    return jsonify(token=token(u), user=dict(id=u.id, name=u.name, email=u.email, role=u.role)), 201

@bp.post("/auth/login")
def login():
    d = body("email", "password")
    u = User.query.filter_by(email=d["email"].strip().lower()).first()
    if not u or not check_password_hash(u.password_hash, d["password"]): raise ApiError("Invalid credentials", 401)
    return jsonify(token=token(u), user=dict(id=u.id, name=u.name, email=u.email, role=u.role))

@bp.get("/auth/me")
@jwt_required()
def me():
    u = db.get_or_404(User, uid())
    return jsonify(id=u.id, name=u.name, email=u.email, phone=u.phone, role=u.role)

# ---------- catalogue ----------
@bp.get("/products")
def products():
    q = Product.query.join(Category).filter(Product.is_active.is_(True))
    a = request.args
    if a.get("category"): q = q.filter(Category.slug == a["category"])
    if a.get("q"): q = q.filter(Product.name.ilike(f"%{a['q'].strip()}%"))
    if a.get("in_stock") == "1": q = q.filter(Product.stock > 0)
    q = q.order_by({"price_asc": Product.price.asc(), "price_desc": Product.price.desc(),
                    "rating": Product.rating.desc()}.get(a.get("sort"), Product.id))
    return jsonify([p.to_dict() for p in q.all()])

@bp.get("/products/<int:pid>")
def product(pid):
    p = db.get_or_404(Product, pid)
    related = Product.query.filter(Product.category_id == p.category_id, Product.id != p.id).limit(4).all()
    return jsonify(**p.to_dict(), related=[r.to_dict() for r in related])

@bp.get("/categories")
def categories(): return jsonify([dict(id=c.id, name=c.name, slug=c.slug) for c in Category.query.all()])

# ---------- cart (server-side, persists across sessions) ----------
def cart_view(user_id):
    items = CartItem.query.filter_by(user_id=user_id).all()
    return [dict(product=i.product.to_dict(), quantity=i.quantity,
                 line_total=float(i.product.effective_price * i.quantity)) for i in items]

@bp.get("/cart")
@jwt_required()
def get_cart(): return jsonify(items=cart_view(uid()))

@bp.put("/cart/<int:pid>")
@jwt_required()
def set_cart(pid):
    qty = int((request.get_json(silent=True) or {}).get("quantity", 0))
    p = db.get_or_404(Product, pid)
    item = CartItem.query.filter_by(user_id=uid(), product_id=pid).first()
    if qty <= 0:
        if item: db.session.delete(item)
    else:
        if not p.is_active or qty > p.stock: raise ApiError(f"Only {p.stock} available for {p.name}")
        if item: item.quantity = qty
        else: db.session.add(CartItem(user_id=uid(), product_id=pid, quantity=qty))
    db.session.commit()
    return jsonify(items=cart_view(uid()))

# ---------- addresses ----------
@bp.get("/addresses")
@jwt_required()
def addresses(): return jsonify([a.to_dict() for a in Address.query.filter_by(user_id=uid())])

@bp.post("/addresses")
@jwt_required()
def add_address():
    d = body("full_name", "phone", "house", "street", "city", "state", "pincode")
    if not re.fullmatch(r"[6-9]\d{9}", d["phone"]): raise ApiError("Invalid mobile number")
    if not re.fullmatch(r"\d{6}", d["pincode"]): raise ApiError("Invalid PIN code")
    a = Address(user_id=uid(), **{k: d.get(k) for k in ("full_name", "phone", "email", "house", "street", "city", "state", "pincode", "instructions")})
    db.session.add(a); db.session.commit()
    return jsonify(a.to_dict()), 201

# ---------- pricing & orders ----------
def price_cart(items, code):
    subtotal = sum(i.product.effective_price * i.quantity for i in items)
    discount, coupon = D(0), None
    if code:
        coupon = Coupon.query.filter(func.lower(Coupon.code) == code.lower(), Coupon.is_active.is_(True)).first()
        if not coupon: raise ApiError("Invalid coupon")
        if subtotal < coupon.min_order: raise ApiError(f"Minimum order ₹{coupon.min_order} for this coupon")
        discount = min(subtotal, subtotal * coupon.value / 100 if coupon.kind == "percent" else coupon.value)
    discount = D(discount).quantize(D("0.01"))
    free_above = D(os.getenv("FREE_DELIVERY_ABOVE", "499"))
    fee = D(0) if subtotal - discount >= free_above else D(os.getenv("DELIVERY_FEE", "40"))
    return subtotal, discount, fee, subtotal - discount + fee, coupon

@bp.post("/cart/quote")
@jwt_required()
def quote():
    items = CartItem.query.filter_by(user_id=uid()).all()
    s, d, f, t, _ = price_cart(items, (request.get_json(silent=True) or {}).get("coupon"))
    return jsonify(subtotal=float(s), discount=float(d), delivery_fee=float(f), total=float(t))

@bp.post("/orders")
@jwt_required()
def place_order():
    d = body("address_id", "payment_method", "idempotency_key")
    if d["payment_method"] not in ("COD", "RAZORPAY"): raise ApiError("Invalid payment method")
    existing = Order.query.filter_by(idempotency_key=d["idempotency_key"], user_id=uid()).first()
    if existing: return jsonify(existing.to_dict())  # duplicate submit -> same order
    addr = Address.query.filter_by(id=d["address_id"], user_id=uid()).first()
    if not addr: raise ApiError("Address not found", 404)
    try:
        items = CartItem.query.filter_by(user_id=uid()).all()
        if not items: raise ApiError("Cart is empty")
        locked = {p.id: p for p in Product.query.filter(Product.id.in_([i.product_id for i in items])).with_for_update().all()}
        for i in items:
            p = locked[i.product_id]
            if not p.is_active or p.stock < i.quantity: raise ApiError(f"{p.name}: only {p.stock} left")
        s, disc, fee, total, coupon = price_cart(items, d.get("coupon"))
        o = Order(number="FN" + secrets.token_hex(4).upper(), idempotency_key=d["idempotency_key"], user_id=uid(),
                  address_snapshot=addr.to_dict(), subtotal=s, discount=disc, delivery_fee=fee, total=total,
                  coupon_code=coupon.code if coupon else None, payment_method=d["payment_method"])
        db.session.add(o)
        for i in items:
            p = locked[i.product_id]; p.stock -= i.quantity
            o.items.append(OrderItem(product_id=p.id, name=p.name, unit=p.unit, price=p.effective_price, quantity=i.quantity))
            db.session.delete(i)
        db.session.commit()
    except Exception:
        db.session.rollback(); raise
    return jsonify(o.to_dict()), 201

@bp.get("/orders")
@jwt_required()
def my_orders(): return jsonify([o.to_dict() for o in Order.query.filter_by(user_id=uid()).order_by(Order.id.desc())])

def own_order(oid):
    o = Order.query.filter_by(id=oid, user_id=uid()).first()
    if not o: raise ApiError("Order not found", 404)
    return o

@bp.get("/orders/<int:oid>")
@jwt_required()
def order_detail(oid): return jsonify(own_order(oid).to_dict())

def restock(o):
    for i in o.items:
        p = db.session.get(Product, i.product_id)
        if p: p.stock += i.quantity

@bp.post("/orders/<int:oid>/cancel")
@jwt_required()
def cancel(oid):
    o = own_order(oid)
    if o.status not in ("Order Placed", "Confirmed"): raise ApiError("Order can no longer be cancelled")
    o.status = "Cancelled"; restock(o)
    if o.payment_status == "paid": o.payment_status = "refund_due"
    db.session.commit()
    return jsonify(o.to_dict())

@bp.post("/orders/<int:oid>/reorder")
@jwt_required()
def reorder(oid):
    for i in own_order(oid).items:
        p = db.session.get(Product, i.product_id)
        if p and p.is_active and p.stock > 0:
            c = CartItem.query.filter_by(user_id=uid(), product_id=p.id).first() or CartItem(user_id=uid(), product_id=p.id, quantity=0)
            c.quantity = min(i.quantity, p.stock); db.session.add(c)
    db.session.commit()
    return jsonify(items=cart_view(uid()))

# ---------- Razorpay ----------
def rzp():
    import razorpay
    kid, sec = os.getenv("RAZORPAY_KEY_ID"), os.getenv("RAZORPAY_KEY_SECRET")
    if not kid or not sec: raise ApiError("Razorpay is not configured", 503)
    return razorpay.Client(auth=(kid, sec))

@bp.post("/orders/<int:oid>/razorpay")
@jwt_required()
def rzp_create(oid):
    o = own_order(oid)
    if o.payment_method != "RAZORPAY" or o.status == "Cancelled": raise ApiError("Order is not payable online")
    if o.payment_status == "paid": raise ApiError("Order already paid", 409)
    pay = Payment.query.filter_by(order_id=o.id, status="created").first()
    if not pay:
        r = rzp().order.create(dict(amount=int(o.total * 100), currency="INR", receipt=o.number))
        pay = Payment(order_id=o.id, razorpay_order_id=r["id"], amount=o.total)
        db.session.add(pay); db.session.commit()
    return jsonify(key_id=os.getenv("RAZORPAY_KEY_ID"), razorpay_order_id=pay.razorpay_order_id,
                   amount=int(o.total * 100), currency="INR", order_number=o.number)

@bp.post("/payments/verify")
@jwt_required()
def rzp_verify():
    d = body("razorpay_order_id", "razorpay_payment_id", "razorpay_signature")
    pay = Payment.query.filter_by(razorpay_order_id=d["razorpay_order_id"]).first()
    if not pay: raise ApiError("Payment not found", 404)
    o = own_order(pay.order_id)
    if pay.status == "paid": return jsonify(o.to_dict())  # idempotent
    expected = hmac.new(os.environ["RAZORPAY_KEY_SECRET"].encode(),
                        f"{d['razorpay_order_id']}|{d['razorpay_payment_id']}".encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, d["razorpay_signature"]):
        pay.status, pay.failure_reason = "failed", "Signature mismatch"; db.session.commit()
        raise ApiError("Payment verification failed", 400)
    pay.status, pay.razorpay_payment_id = "paid", d["razorpay_payment_id"]
    o.payment_status = "paid"
    if o.status == "Order Placed": o.status = "Confirmed"
    db.session.commit()
    return jsonify(o.to_dict())

@bp.post("/payments/failed")
@jwt_required()
def rzp_failed():  # failure or user-dismissed checkout; order stays retryable
    d = body("razorpay_order_id")
    pay = Payment.query.filter_by(razorpay_order_id=d["razorpay_order_id"]).first()
    if pay and pay.status == "created":
        own_order(pay.order_id)
        pay.failure_reason = d.get("reason", "Cancelled or failed")[:255]; db.session.commit()
    return jsonify(ok=True)

# ---------- admin ----------
@bp.get("/admin/stats")
@admin_only
def stats():
    paid = db.session.query(func.coalesce(func.sum(Order.total), 0)).filter(Order.status != "Cancelled",
            (Order.payment_status == "paid") | (Order.payment_method == "COD") & (Order.status == "Delivered")).scalar()
    return jsonify(revenue=float(paid), orders=Order.query.count(), customers=User.query.filter_by(role="customer").count(),
                   products=Product.query.count(), pending=Order.query.filter(Order.status.in_(STATUSES[:3])).count(),
                   completed=Order.query.filter_by(status="Delivered").count(),
                   low_stock=[p.to_dict() for p in Product.query.filter(Product.stock < 10)])

@bp.get("/admin/orders")
@admin_only
def admin_orders():
    return jsonify([dict(o.to_dict(), customer=o.user.name, customer_email=o.user.email) for o in Order.query.order_by(Order.id.desc())])

@bp.put("/admin/orders/<int:oid>/status")
@admin_only
def admin_status(oid):
    o, s = db.get_or_404(Order, oid), body("status")["status"]
    if s not in STATUSES: raise ApiError("Invalid status")
    if s == "Cancelled" and o.status != "Cancelled":
        restock(o)
        if o.payment_status == "paid": o.payment_status = "refund_due"
    o.status = s
    if s == "Delivered" and o.payment_method == "COD": o.payment_status = "paid"
    db.session.commit()
    return jsonify(o.to_dict())

@bp.get("/admin/customers")
@admin_only
def admin_customers():
    return jsonify([dict(id=u.id, name=u.name, email=u.email, phone=u.phone,
                         orders=Order.query.filter_by(user_id=u.id).count()) for u in User.query.filter_by(role="customer")])

PRODUCT_FIELDS = ("category_id", "name", "description", "image_url", "price", "discount_price", "unit", "stock", "is_active")
@bp.post("/admin/products")
@admin_only
def admin_add_product():
    d = body("category_id", "name", "price", "unit")
    p = Product(**{k: d[k] for k in PRODUCT_FIELDS if k in d}); db.session.add(p); db.session.commit()
    return jsonify(p.to_dict()), 201

@bp.put("/admin/products/<int:pid>")
@admin_only
def admin_edit_product(pid):
    p, d = db.get_or_404(Product, pid), request.get_json(silent=True) or {}
    for k in PRODUCT_FIELDS:
        if k in d: setattr(p, k, d[k])
    db.session.commit()
    return jsonify(p.to_dict())

@bp.delete("/admin/products/<int:pid>")
@admin_only
def admin_del_product(pid):
    p = db.get_or_404(Product, pid)
    p.is_active = False  # soft delete keeps order history intact
    db.session.commit()
    return jsonify(ok=True)

@bp.get("/admin/products")
@admin_only
def admin_products(): return jsonify([p.to_dict() for p in Product.query.order_by(Product.id)])
