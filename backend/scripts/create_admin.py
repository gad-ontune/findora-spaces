"""Create or promote the first administrator in a fresh deployment.

Production does not seed demo accounts. Run this once from the API shell (or a
one-off Render job) after the migrations:

    python -m scripts.create_admin --phone +254700000001 --name "Platform admin"

You are prompted for the password (or pass --password for automation). Running
it again with an existing phone number promotes that account instead of
creating a duplicate.
"""

from __future__ import annotations

import argparse
import getpass
import sys
from datetime import UTC, datetime

from sqlalchemy import select

from app.bootstrap import bootstrap
from app.core.database import SessionLocal
from app.core.security import hash_password, normalize_phone
from app.models import Role, User, UserProfile


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--phone", required=True, help="Admin phone number, e.g. +254700000001")
    parser.add_argument("--name", default="Platform administrator")
    parser.add_argument("--email", default=None)
    parser.add_argument("--password", default=None, help="Omit to be prompted securely.")
    parser.add_argument("--role", default="super_admin")
    args = parser.parse_args()

    phone = normalize_phone(args.phone)
    password = args.password or getpass.getpass("Admin password: ")
    if len(password) < 10:
        print("Password must be at least 10 characters.", file=sys.stderr)
        return 2

    with SessionLocal() as db:
        bootstrap(db)
        role = db.execute(select(Role).where(Role.code == args.role)).scalar_one_or_none()
        if role is None:
            print(f"Role {args.role!r} does not exist.", file=sys.stderr)
            return 2

        user = db.execute(select(User).where(User.phone == phone)).scalar_one_or_none()
        if user is None:
            user = User(
                name=args.name,
                phone=phone,
                email=args.email,
                password_hash=hash_password(password),
                status="active",
                phone_verified_at=datetime.now(UTC),
                is_email_verified=bool(args.email),
            )
            db.add(user)
            db.flush()
            print(f"Created user {user.id} ({phone}).")
        else:
            user.password_hash = hash_password(password)
            user.status = "active"
            user.phone_verified_at = user.phone_verified_at or datetime.now(UTC)
            if args.email:
                user.email = args.email
            print(f"Updated existing user {user.id} ({phone}).")

        if user.profile is None:
            db.add(UserProfile(user_id=user.id, preferred_contact="phone", locale="en"))
        if role not in user.roles:
            user.roles = [*user.roles, role]
        db.commit()
        print(f"{phone} now has the {args.role} role and can sign in at /login.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
