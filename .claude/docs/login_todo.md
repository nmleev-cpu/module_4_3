# Login 기능 개발 TODO

> 상태: `[ ]` 미완료 | `[x]` 완료 | `[-]` 스킵

---

## Feature 1. User 모델 및 DB 설정

사용자 테이블을 생성하고 비밀번호 해싱 유틸을 구성한다.

### Kernel (인프라/공통)
- [x] `backend/app/models/user.py` — User 모델 정의 (id, email, username, hashed_password, is_active, created_at)
- [x] 비밀번호 해싱 유틸리티 함수 작성 (`passlib` + `bcrypt`)
- [x] `requirements.txt`에 의존성 추가 (`passlib[bcrypt]`, `python-jose[cryptography]`)

### BE
- [x] `backend/app/schemas/user.py` — UserCreate, UserResponse Pydantic 스키마
- [x] DB 마이그레이션 / 테이블 자동 생성 확인

### FE
- [-] (해당 없음)

---

## Feature 2. 회원가입 API

신규 사용자를 등록하는 엔드포인트를 구현한다.

### Kernel
- [x] 이메일 중복 검증 로직

### BE
- [x] `POST /api/auth/register` 엔드포인트 구현
- [x] 입력 검증 (이메일 형식, 비밀번호 최소 길이)
- [x] 성공/실패 응답 스키마 정의

### FE
- [-] (해당 없음 — Feature 5에서 화면 구현)

---

## Feature 3. 로그인 API (JWT 발급)

이메일/비밀번호로 인증 후 JWT 토큰을 발급한다.

### Kernel
- [ ] JWT 토큰 생성/검증 유틸리티 (`python-jose`)
- [ ] 토큰 설정값 관리 (SECRET_KEY, ALGORITHM, 만료시간)

### BE
- [ ] `POST /api/auth/login` 엔드포인트 구현
- [ ] 이메일/비밀번호 검증 로직
- [ ] Access Token 응답 (JSON body 방식)
- [ ] 로그인 실패 시 401 에러 응답

### FE
- [ ] (해당 없음 — Feature 6에서 화면 구현)

---

## Feature 4. 인증 미들웨어 (토큰 검증)

JWT 토큰으로 현재 사용자를 식별하는 의존성을 만든다.

### Kernel
- [ ] `get_current_user` 의존성 함수 (Authorization 헤더에서 토큰 추출 및 검증)
- [ ] 토큰 만료/무효 시 401 응답 처리

### BE
- [ ] `GET /api/auth/me` — 현재 로그인된 사용자 정보 반환 엔드포인트
- [ ] 인증 필요 엔드포인트에 의존성 적용 예시

### FE
- [ ] (해당 없음)

---

## Feature 5. 회원가입 페이지 (FE)

사용자가 계정을 생성할 수 있는 화면을 구현한다.

### Kernel
- [ ] API 호출 공통 함수 설정 (`frontend/src/lib/api.ts`)

### BE
- [ ] (해당 없음 — Feature 2에서 완료)

### FE
- [ ] `frontend/src/app/register/page.tsx` — 회원가입 페이지
- [ ] 회원가입 폼 컴포넌트 (이메일, 사용자명, 비밀번호, 비밀번호 확인)
- [ ] 클라이언트 측 입력 검증 (이메일 형식, 비밀번호 일치 확인)
- [ ] API 연동 (`POST /api/auth/register`)
- [ ] 성공 시 로그인 페이지로 이동, 실패 시 에러 메시지 표시

---

## Feature 6. 로그인 페이지 (FE)

이메일/비밀번호로 로그인하는 화면을 구현한다.

### Kernel
- [ ] 토큰 저장 유틸리티 (`localStorage` 기반)

### BE
- [ ] (해당 없음 — Feature 3에서 완료)

### FE
- [ ] `frontend/src/app/login/page.tsx` — 로그인 페이지
- [ ] 로그인 폼 컴포넌트 (이메일, 비밀번호)
- [ ] API 연동 (`POST /api/auth/login`)
- [ ] 로그인 성공 시 토큰 저장 후 메인 페이지 이동
- [ ] 로그인 실패 시 에러 메시지 표시
- [ ] 회원가입 페이지 링크

---

## Feature 7. 인증 상태 관리 (FE Context)

앱 전역에서 로그인 상태를 관리하는 Context를 구현한다.

### Kernel
- [ ] `frontend/src/contexts/AuthContext.tsx` — AuthProvider, useAuth 훅 정의
- [ ] 토큰 유효성 검사 및 자동 로그아웃 로직

### BE
- [ ] (해당 없음)

### FE
- [ ] AuthProvider를 `layout.tsx`에 적용
- [ ] 앱 시작 시 저장된 토큰으로 `/api/auth/me` 호출하여 로그인 상태 복원
- [ ] `useAuth` 훅 제공 (user, isLoggedIn, login, logout, isLoading)

---

## Feature 8. 네비게이션 바 (로그인/로그아웃 UI)

로그인 상태에 따라 변경되는 공통 네비게이션을 구현한다.

### Kernel
- [ ] (해당 없음)

### BE
- [ ] (해당 없음)

### FE
- [ ] `frontend/src/components/Navbar.tsx` — 네비게이션 바 컴포넌트
- [ ] 비로그인 상태: 로그인 / 회원가입 버튼 표시
- [ ] 로그인 상태: 사용자명 + 로그아웃 버튼 표시
- [ ] `layout.tsx`에 Navbar 배치

---

## Feature 9. 페이지 접근 제어 (Protected Route)

인증되지 않은 사용자의 접근을 제한하는 가드를 구현한다.

### Kernel
- [ ] `frontend/src/components/ProtectedRoute.tsx` — 인증 가드 컴포넌트

### BE
- [ ] (해당 없음)

### FE
- [ ] 미인증 시 로그인 페이지로 리다이렉트
- [ ] 로딩 중 스피너 표시
- [ ] 보호된 페이지 예시 적용 (`/dashboard` 등)

---

## Feature 10. 통합 테스트 및 마무리

전체 로그인 플로우를 검증하고 마무리 작업을 수행한다.

### Kernel
- [ ] (해당 없음)

### BE
- [ ] 회원가입 API 테스트 (정상 등록, 이메일 중복)
- [ ] 로그인 API 테스트 (정상 로그인, 잘못된 비밀번호)
- [ ] 인증 API 테스트 (유효 토큰, 만료 토큰)

### FE
- [ ] 전체 플로우 수동 테스트 (회원가입 → 로그인 → 보호 페이지 접근 → 로그아웃)
- [ ] 에러 케이스 확인 (잘못된 입력, 네트워크 오류)

---

## 개발 순서 요약

```
Feature 1 (User 모델)
    ↓
Feature 2 (회원가입 API)  →  Feature 5 (회원가입 페이지)
    ↓
Feature 3 (로그인 API)    →  Feature 6 (로그인 페이지)
    ↓
Feature 4 (인증 미들웨어)  →  Feature 7 (인증 상태 관리)
                              ↓
                          Feature 8 (네비게이션 바)
                              ↓
                          Feature 9 (접근 제어)
                              ↓
                          Feature 10 (통합 테스트)
```
