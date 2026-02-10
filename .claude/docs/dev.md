# Feature 1: User 모델 및 DB 설정

## 목표
로그인 기능의 기반 인프라 구축 — User 테이블, 비밀번호 해싱, JWT 설정

## 변경 파일

| 파일 | 작업 | 담당 |
|------|------|------|
| `backend/requirements.txt` | `passlib[bcrypt]`, `python-jose[cryptography]` 추가 | Kernel |
| `backend/app/core/__init__.py` | 신규 — export 정의 | Kernel |
| `backend/app/core/config.py` | 신규 — SECRET_KEY, ALGORITHM, 만료시간 상수 | Kernel |
| `backend/app/core/security.py` | 신규 — `hash_password()`, `verify_password()` | Kernel |
| `backend/app/models/user.py` | 신규 — User ORM 모델 | Kernel |
| `backend/app/models/__init__.py` | User import 추가 | Kernel |
| `backend/app/schemas/user.py` | 신규 — UserCreate, UserResponse | BE |
| `backend/app/schemas/__init__.py` | User 스키마 import 추가 | BE |

## User 모델 필드

| 필드 | 타입 | 제약 |
|------|------|------|
| id | Integer | PK, index |
| email | String(255) | unique, index, not null |
| username | String(100) | not null |
| hashed_password | String(255) | not null |
| is_active | Boolean | default=True |
| created_at | DateTime | server_default=now() |

## 설계 결정

- `core/` 디렉토리 신설 (FastAPI 표준 컨벤션)
- email에 unique + index 제약 (로그인 식별자)
- config는 plain constants (pydantic_settings 미사용)
- python-jose 선행 설치 (Feature 3 대비)
- UserResponse에서 hashed_password 제외 (보안)

## 검증

```bash
cd backend && .venv\Scripts\activate
uv pip install -r requirements.txt
uvicorn app.main:app --reload
```

- 서버 정상 기동 확인
- http://localhost:8000/docs Swagger 정상 표시
- SQLite DB에 `users` 테이블 생성 확인
