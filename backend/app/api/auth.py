from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import Principal, current_principal
from app.core.database import get_db
from app.core.security import create_token, hash_password, verify_password
from app.models import Organization, User

router = APIRouter(prefix="/auth", tags=["auth"])


class RegisterIn(BaseModel):
    organization_name: str = Field(min_length=1, max_length=200)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=8, max_length=200)


class LoginIn(BaseModel):
    email: str
    password: str


@router.post("/register")
def register(body: RegisterIn, db: Session = Depends(get_db)):
    if db.scalar(select(User).where(User.email == body.email.lower())):
        raise HTTPException(409, "Email already registered")
    org = Organization(name=body.organization_name)
    db.add(org)
    db.flush()
    user = User(organization_id=org.id, email=body.email.lower(),
                password_hash=hash_password(body.password), role="owner")
    db.add(user)
    db.commit()
    return {"access_token": create_token(user.id, org.id, user.role), "token_type": "bearer"}


@router.post("/login")
def login(body: LoginIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "Invalid credentials")
    return {"access_token": create_token(user.id, user.organization_id, user.role),
            "token_type": "bearer"}


@router.post("/verify")
def verify_auth(p: Principal = Depends(current_principal)):
    """Auth service verification endpoint for gateway and downstream microservices."""
    return {"authenticated": True, "user_id": p.user_id, "org_id": p.org_id, "role": p.role}
