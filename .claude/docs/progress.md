# Progress

## [2026-02-10 10:42] 세션 작업 내역

### 변경된 파일

**Feature 1: User 모델 및 DB 설정**
- `backend/requirements.txt`: passlib[bcrypt], bcrypt==4.0.1, python-jose[cryptography] 의존성 추가
- `backend/app/core/__init__.py`: 신규 — core 패키지 export 정의
- `backend/app/core/config.py`: 신규 — JWT 설정 상수 (SECRET_KEY, ALGORITHM, 만료시간)
- `backend/app/core/security.py`: 신규 — hash_password(), verify_password() 유틸리티
- `backend/app/models/user.py`: 신규 — User SQLAlchemy 모델
- `backend/app/models/__init__.py`: User import 추가
- `backend/app/schemas/user.py`: 신규 — UserCreate, UserResponse 스키마

**Feature 2: 회원가입 API**
- `backend/app/schemas/user.py`: 이메일 형식, 비밀번호 최소 6자 검증 추가
- `backend/app/schemas/__init__.py`: UserCreate, UserResponse export 추가
- `backend/app/routers/auth.py`: 신규 — POST /api/auth/register 엔드포인트
- `backend/app/main.py`: auth 라우터 import 및 등록

**문서**
- `.claude/docs/login_todo.md`: 로그인 기능 개발 TODO 작성
- `.claude/docs/dev.md`: Feature 1 구현 계획 요약
- `.claude/docs/test.md`: Feature 1, 2 테스트 결과 기록

### 작업 요약
- 로그인 기능 개발 계획 수립 (10개 Feature)
- Feature 1 완료: User 모델, 비밀번호 해싱, JWT 설정 인프라 구축
- Feature 2 완료: 회원가입 API (이메일 중복 체크, 입력 검증, bcrypt 해싱)
- passlib + bcrypt 호환성 이슈 해결 (bcrypt==4.0.1 고정)

## 다음 스텝
- [ ] Feature 3: 로그인 API (JWT 발급)
- [ ] Feature 4: 인증 미들웨어 (토큰 검증)
- [ ] Feature 5: 회원가입 페이지 (FE)
- [ ] Feature 6: 로그인 페이지 (FE)
- [ ] Feature 7~10: 인증 상태 관리, 네비게이션, 접근 제어, 통합 테스트
