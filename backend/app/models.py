from datetime import datetime
from . import db

def now(): return datetime.utcnow()

class User(db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    phone = db.Column(db.String(15))
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(10), nullable=False, default="customer")  # customer | admin
    created_at = db.Column(db.DateTime, default=now)

class Category(db.Model):
    __tablename__ = "categories"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), unique=True, nullable=False)
    slug = db.Column(db.String(80), unique=True, nullable=False)

class Product(db.Model):
    __tablename__ = "products"
    id = db.Column(db.Integer, primary_key=True)
    category_id = db.Column(db.Integer, db.ForeignKey("categories.id"), nullable=False, index=True)
    category = db.relationship("Category")
    name = db.Column(db.String(120), nullable=False, index=True)
    description = db.Column(db.Text, default="")
    image_url = db.Column(db.String(500))
    price = db.Column(db.Numeric(10, 2), nullable=False)
    discount_price = db.Column(db.Numeric(10, 2))
    unit = db.Column(db.String(30), nullable=False)
    stock = db.Column(db.Integer, nullable=False, default=0)
    is_active = db.Column(db.Boolean, default=True)
    rating = db.Column(db.Numeric(2, 1), default=4.0)
    created_at = db.Column(db.DateTime, default=now)
    __table_args__ = (db.CheckConstraint("stock >= 0", name="ck_stock_nonneg"),
                      db.CheckConstraint("price > 0", name="ck_price_pos"))
    @property
    def effective_price(self): return self.discount_price or self.price
    def to_dict(self):
        return dict(id=self.id, name=self.name, description=self.description, image_url=self.image_url,
                    category=self.category.slug, price=float(self.price),
                    discount_price=float(self.discount_price) if self.discount_price else None,
                    unit=self.unit, stock=self.stock, is_active=self.is_active,
                    available=self.is_active and self.stock > 0, rating=float(self.rating or 0))

class CartItem(db.Model):  # a user's cart is the set of their CartItem rows
    __tablename__ = "cart_items"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False)
    product = db.relationship("Product")
    quantity = db.Column(db.Integer, nullable=False)
    __table_args__ = (db.UniqueConstraint("user_id", "product_id"), db.CheckConstraint("quantity > 0"))

class Address(db.Model):
    __tablename__ = "addresses"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    full_name = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(15), nullable=False)
    email = db.Column(db.String(255))
    house = db.Column(db.String(120), nullable=False)
    street = db.Column(db.String(255), nullable=False)
    city = db.Column(db.String(80), nullable=False)
    state = db.Column(db.String(80), nullable=False)
    pincode = db.Column(db.String(6), nullable=False)
    instructions = db.Column(db.String(255))
    def to_dict(self): return {c.name: getattr(self, c.name) for c in self.__table__.columns}

class Coupon(db.Model):
    __tablename__ = "coupons"
    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(30), unique=True, nullable=False)
    kind = db.Column(db.String(10), nullable=False)  # percent | flat
    value = db.Column(db.Numeric(10, 2), nullable=False)
    min_order = db.Column(db.Numeric(10, 2), default=0)
    is_active = db.Column(db.Boolean, default=True)

class Order(db.Model):
    __tablename__ = "orders"
    id = db.Column(db.Integer, primary_key=True)
    number = db.Column(db.String(20), unique=True, nullable=False)
    idempotency_key = db.Column(db.String(64), unique=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    user = db.relationship("User")
    address_snapshot = db.Column(db.JSON, nullable=False)
    subtotal = db.Column(db.Numeric(10, 2), nullable=False)
    discount = db.Column(db.Numeric(10, 2), default=0)
    delivery_fee = db.Column(db.Numeric(10, 2), default=0)
    total = db.Column(db.Numeric(10, 2), nullable=False)
    coupon_code = db.Column(db.String(30))
    payment_method = db.Column(db.String(10), nullable=False)  # COD | RAZORPAY
    payment_status = db.Column(db.String(10), default="pending")  # pending|paid|failed|refund_due
    status = db.Column(db.String(20), default="Order Placed", index=True)
    created_at = db.Column(db.DateTime, default=now)
    items = db.relationship("OrderItem", backref="order", cascade="all")
    def to_dict(self):
        return dict(id=self.id, number=self.number, status=self.status, payment_method=self.payment_method,
                    payment_status=self.payment_status, subtotal=float(self.subtotal), discount=float(self.discount),
                    delivery_fee=float(self.delivery_fee), total=float(self.total), coupon_code=self.coupon_code,
                    address=self.address_snapshot, created_at=self.created_at.isoformat(),
                    items=[dict(product_id=i.product_id, name=i.name, unit=i.unit, price=float(i.price), quantity=i.quantity) for i in self.items])

class OrderItem(db.Model):
    __tablename__ = "order_items"
    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id"), nullable=False, index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"))
    name = db.Column(db.String(120), nullable=False)
    unit = db.Column(db.String(30))
    price = db.Column(db.Numeric(10, 2), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)

class Payment(db.Model):
    __tablename__ = "payments"
    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id"), nullable=False, index=True)
    razorpay_order_id = db.Column(db.String(64), unique=True, index=True)
    razorpay_payment_id = db.Column(db.String(64), unique=True)
    amount = db.Column(db.Numeric(10, 2), nullable=False)
    status = db.Column(db.String(10), default="created")  # created | paid | failed
    failure_reason = db.Column(db.String(255))
    created_at = db.Column(db.DateTime, default=now)

class Review(db.Model):
    __tablename__ = "reviews"
    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    rating = db.Column(db.Integer, nullable=False)
    comment = db.Column(db.Text)
    __table_args__ = (db.UniqueConstraint("product_id", "user_id"), db.CheckConstraint("rating BETWEEN 1 AND 5"))
