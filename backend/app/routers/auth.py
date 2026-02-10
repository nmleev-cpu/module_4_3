from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.schemas import UserCreate, UserResponse
from app.core.security import hash_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=UserResponse)
def register(user: UserCreate, db: Session = Depends(get_db)):
    """
    회원가입 엔드포인트
    - 이메일 중복 체크
    - 비밀번호 해싱
    - User 생성 및 저장
    """
    # 이메일 중복 체크
    existing_user = db.query(User).filter(User.email == user.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="이미 등록된 이메일입니다")

    # 비밀번호 해싱 및 User 생성
    db_user = User(
        email=user.email,
        username=user.username,
        hashed_password=hash_password(user.password)
    )

    # DB 저장
    db.add(db_user)
    db.commit()
    db.refresh(db_user)

    return db_user
