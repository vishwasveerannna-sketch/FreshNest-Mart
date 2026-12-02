import os
from dotenv import load_dotenv; load_dotenv("../.env")
from werkzeug.security import generate_password_hash
from app import create_app, db
from app.models import *

# (name, price, discount or None, unit, stock, rating)
VEG = [("Potato",32,28,"kg",120,4.3),("Tomato",40,34,"kg",100,4.4),("Onion",38,None,"kg",150,4.2),("Carrot",55,48,"kg",80,4.5),
 ("Spinach",25,None,"bunch",60,4.6),("Cauliflower",45,None,"piece",50,4.1),("Broccoli",90,79,"500g",40,4.4),("Cabbage",30,None,"piece",55,4.0),
 ("Cucumber",35,None,"kg",70,4.3),("Eggplant (Brinjal)",48,None,"kg",65,4.1),("Bell Pepper (Capsicum)",110,95,"500g",35,4.5),
 ("Green Peas",120,105,"500g",45,4.6),("Pumpkin",28,None,"kg",60,4.0),("Radish",30,None,"kg",50,4.0),("Okra (Lady's Finger)",60,52,"500g",55,4.4)]
FRU = [("Apple",180,159,"kg",90,4.6),("Banana",50,None,"dozen",140,4.5),("Mango",150,129,"kg",70,4.8),("Orange",90,79,"kg",85,4.4),
 ("Grapes",110,None,"500g",60,4.5),("Watermelon",35,29,"kg",50,4.3),("Papaya",45,None,"piece",45,4.2),("Pineapple",65,None,"piece",40,4.3),
 ("Strawberry",120,99,"250g",30,4.7),("Pear",160,None,"kg",50,4.2),("Kiwi",40,35,"piece",100,4.5),("Guava",70,None,"kg",65,4.3),
 ("Pomegranate",190,169,"kg",55,4.6),("Cherry",350,299,"250g",25,4.7),("Lemon",8,None,"piece",300,4.4)]

app = create_app()
with app.app_context():
    db.create_all()  # use `flask db upgrade` in production
    if not Product.query.first():
        for name, rows in (("Vegetables", VEG), ("Fruits", FRU)):
            c = Category(name=name, slug=name.lower()); db.session.add(c); db.session.flush()
            for n, pr, dp, u, st, r in rows:
                db.session.add(Product(category_id=c.id, name=n, price=pr, discount_price=dp, unit=u, stock=st, rating=r,
                    description=f"Farm-fresh {n.split(' (')[0].lower()}, hand-picked and delivered fresh from our shop."))
        db.session.add_all([Coupon(code="FRESH10", kind="percent", value=10, min_order=300),
                            Coupon(code="WELCOME50", kind="flat", value=50, min_order=400)])
    email = os.getenv("ADMIN_EMAIL", "admin@freshnest.local")
    if not User.query.filter_by(email=email).first():
        db.session.add(User(name="Admin", email=email, role="admin",
                            password_hash=generate_password_hash(os.environ["ADMIN_PASSWORD"])))
    db.session.commit()
    print("Seeded:", Product.query.count(), "products")
