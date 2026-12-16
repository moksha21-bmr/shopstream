import getpass

from sqlalchemy import select

from app.database import SessionLocal
from app.models import User
from app.security import hash_password


def main():
    email = input("Admin email: ").strip().lower()
    full_name = input("Full name: ").strip()
    password = getpass.getpass("Password (min 8 characters, hidden as you type): ")

    if not email or not full_name or len(password) < 8:
        print("Email and name are required, and the password needs 8+ characters.")
        return

    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == email))
        if user:
            user.role = "admin"
            print(f"Existing user {email} is now an admin.")
        else:
            db.add(
                User(
                    email=email,
                    password_hash=hash_password(password),
                    full_name=full_name,
                    role="admin",
                    email_verified=True,
                )
            )
            print(f"Admin account created for {email}.")
        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    main()