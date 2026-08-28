import hashlib
import hmac
import secrets
from datetime import datetime

from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from . import models
from .database import get_db

ITERATIONS = 120_000


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), ITERATIONS)
    return f"{salt}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt, digest = stored.split("$", 1)
    except ValueError:
        return False
    check = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), ITERATIONS)
    return hmac.compare_digest(check.hex(), digest)


def create_session(db: Session, user: models.User) -> models.AuthSession:
    row = models.AuthSession(token=secrets.token_urlsafe(32), user_id=user.id, created_at=datetime.utcnow())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def user_from_token(db: Session, token: str | None) -> models.User | None:
    if not token:
        return None
    raw = token.removeprefix("Bearer ").strip()
    if not raw:
        return None
    session = db.query(models.AuthSession).filter_by(token=raw).first()
    if not session:
        return None
    return db.get(models.User, session.user_id)


def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> models.User:
    user = user_from_token(db, authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Please sign in")
    return user


def get_optional_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> models.User | None:
    return user_from_token(db, authorization)
