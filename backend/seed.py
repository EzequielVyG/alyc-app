import asyncio
import sqlite3
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

from app.core.config import settings
from app.services.auth import hash_password

USER = {
    "email": "admin@alyc.app",
    "username": "admin",
    "password": "admin123",
}

def seed():
    db = sqlite3.connect(settings.db_path)
    db.row_factory = sqlite3.Row
    try:
        existing = db.execute("SELECT id FROM users WHERE username=?", (USER["username"],)).fetchone()
        if existing:
            print(f"Usuario '{USER['username']}' ya existe (id={existing['id']}), se omite.")
            return

        hashed = hash_password(USER["password"])
        cursor = db.execute(
            "INSERT INTO users (email, username, hashed_password) VALUES (?, ?, ?)",
            (USER["email"], USER["username"], hashed),
        )
        db.commit()
        print(f"Usuario creado:")
        print(f"  ID:       {cursor.lastrowid}")
        print(f"  Email:    {USER['email']}")
        print(f"  Usuario:  {USER['username']}")
        print(f"  Password: {USER['password']}")
    finally:
        db.close()

if __name__ == "__main__":
    seed()
