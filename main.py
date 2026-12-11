"""FastAPI backend for Computer Shop practical work #3."""
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
import hashlib, json, os, secrets, sqlite3

from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr, Field
from passlib.context import CryptContext

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
# В контейнере база лежит в отдельной папке (томе), чтобы не пропадать при пересборке.
DB_PATH = Path(os.environ.get("DB_PATH", BASE_DIR / "computer_shop.db"))
PWD = CryptContext(schemes=["bcrypt"], deprecated="auto")
MAX_COMPARED = 4


def connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def init_db():
    with connect() as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS products (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            price REAL NOT NULL CHECK(price >= 0),
            image TEXT NOT NULL,
            description TEXT NOT NULL,
            brand TEXT NOT NULL,
            in_stock INTEGER NOT NULL DEFAULT 1,
            on_sale INTEGER NOT NULL DEFAULT 0,
            ram INTEGER,
            specs_json TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS comparisons (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, product_id)
        );
        CREATE TABLE IF NOT EXISTS contact_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            message TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS sessions (
            token_hash TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            expires_at TEXT NOT NULL
        );
        """)
        count = db.execute("SELECT COUNT(*) FROM products").fetchone()[0]
        if count == 0:
            seed_products(db)


def seed_products(db):
    products = json.loads((BASE_DIR / "products_seed.json").read_text(encoding="utf-8"))
    for p in products:
        db.execute("""INSERT INTO products
            (id,name,category,price,image,description,brand,in_stock,on_sale,ram,specs_json)
            VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
            (p["id"],p["name"],p["category"],p["price"],p["image"],p["description"],p["brand"],
             int(p["in_stock"]),int(p["on_sale"]),p["ram"],json.dumps(p["specs"],ensure_ascii=False)))


class RegisterData(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)

class LoginData(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)

class ContactData(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    message: str = Field(min_length=10, max_length=1000)


def product_public(row):
    return {**dict(row), "in_stock": bool(row["in_stock"]), "on_sale": bool(row["on_sale"]),
            "specs": json.loads(row["specs_json"])}


def user_public(row):
    return {"id": row["id"], "name": row["name"], "email": row["email"]}


def hash_token(token):
    return hashlib.sha256(token.encode()).hexdigest()


def current_user(authorization: str | None = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Для этого действия нужно войти в аккаунт")
    token_hash = hash_token(authorization[7:])
    with connect() as db:
        row = db.execute("""SELECT users.* FROM sessions JOIN users ON users.id=sessions.user_id
            WHERE sessions.token_hash=? AND sessions.expires_at>?""",
            (token_hash, datetime.now(timezone.utc).isoformat())).fetchone()
    if row is None:
        raise HTTPException(401, "Сессия истекла. Войдите ещё раз")
    return user_public(row)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield

app = FastAPI(title="Computer Shop API", version="1.0.0", lifespan=lifespan)

@app.get("/api/health")
def health():
    return {"status": "ok", "service": "Computer Shop"}

@app.get("/api/products")
def list_products(q: str | None = None, category: str | None = None):
    sql = "SELECT * FROM products WHERE 1=1"
    params = []
    if q:
        sql += " AND name LIKE ?"; params.append(f"%{q}%")
    if category:
        sql += " AND category=?"; params.append(category)
    sql += " ORDER BY name"
    with connect() as db:
        rows = db.execute(sql, params).fetchall()
    return [product_public(r) for r in rows]

@app.get("/api/products/{product_id}")
def get_product(product_id: str):
    with connect() as db:
        row = db.execute("SELECT * FROM products WHERE id=?", (product_id,)).fetchone()
    if row is None: raise HTTPException(404, "Товар не найден")
    return product_public(row)

@app.post("/api/register", status_code=201)
def register(data: RegisterData):
    with connect() as db:
        if db.execute("SELECT id FROM users WHERE email=?", (data.email.lower(),)).fetchone():
            raise HTTPException(409, "Пользователь с такой почтой уже зарегистрирован")
        try:
            cur = db.execute("INSERT INTO users(name,email,password_hash) VALUES(?,?,?)",
                             (data.name.strip(), data.email.lower(), PWD.hash(data.password)))
            user_id = cur.lastrowid
        except sqlite3.IntegrityError:
            raise HTTPException(409, "Не удалось создать аккаунт")
    return {"message": "Регистрация успешна", "user_id": user_id}

@app.post("/api/login")
def login(data: LoginData):
    with connect() as db:
        row = db.execute("SELECT * FROM users WHERE email=?", (data.email.lower(),)).fetchone()
        if row is None or not PWD.verify(data.password, row["password_hash"]):
            raise HTTPException(401, "Неверная почта или пароль")
        now = datetime.now(timezone.utc)
        db.execute("DELETE FROM sessions WHERE expires_at<=?", (now.isoformat(),))
        token = secrets.token_urlsafe(32)
        db.execute("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)",
                   (hash_token(token), row["id"], (now + timedelta(days=7)).isoformat()))
    return {"access_token": token, "token_type": "bearer", "user": user_public(row)}

@app.post("/api/logout")
def logout(authorization: str = Header(), user=Depends(current_user)):
    with connect() as db:
        db.execute("DELETE FROM sessions WHERE token_hash=?", (hash_token(authorization[7:]),))
    return {"message": "Вы вышли из аккаунта"}

@app.get("/api/me")
def me(user=Depends(current_user)):
    return user

@app.post("/api/compare/{product_id}", status_code=201)
def add_comparison(product_id: str, user=Depends(current_user)):
    with connect() as db:
        product = db.execute("SELECT id, category FROM products WHERE id=?", (product_id,)).fetchone()
        if product is None:
            raise HTTPException(404, "Товар не найден")
        saved = db.execute("""SELECT p.id, p.category FROM comparisons c JOIN products p ON p.id=c.product_id
            WHERE c.user_id=? ORDER BY c.id""", (user["id"],)).fetchall()
        if any(row["id"] == product_id for row in saved):
            return {"message": "Товар уже в вашем списке сравнения"}
        if len(saved) >= MAX_COMPARED:
            raise HTTPException(409, f"В сравнении не больше {MAX_COMPARED} товаров. Уберите один из них")
        if saved and saved[0]["category"] != product["category"]:
            raise HTTPException(409, f"Сравнивать можно только товары одной категории: «{saved[0]['category']}»")
        db.execute("INSERT INTO comparisons(user_id,product_id) VALUES(?,?)", (user["id"], product_id))
    return {"message": "Товар добавлен в ваш список сравнения"}

@app.get("/api/compare")
def my_comparisons(user=Depends(current_user)):
    with connect() as db:
        rows = db.execute("""SELECT p.* FROM comparisons c JOIN products p ON p.id=c.product_id
            WHERE c.user_id=? ORDER BY c.id DESC""", (user["id"],)).fetchall()
    return [product_public(r) for r in rows]

@app.delete("/api/compare/{product_id}")
def remove_comparison(product_id: str, user=Depends(current_user)):
    with connect() as db:
        db.execute("DELETE FROM comparisons WHERE user_id=? AND product_id=?", (user["id"], product_id))
    return {"message": "Товар удалён из сравнения"}

@app.post("/api/contacts", status_code=201)
def save_contact(data: ContactData, user=Depends(current_user)):
    with connect() as db:
        db.execute("INSERT INTO contact_messages(user_id,name,email,message) VALUES(?,?,?,?)",
                   (user["id"], data.name.strip(), data.email.lower(), data.message.strip()))
    return {"message": "Сообщение сохранено"}

app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="site")
