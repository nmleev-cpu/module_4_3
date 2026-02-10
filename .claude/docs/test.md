# Test Results

## Feature 1. User 모델 및 DB 설정

| 항목 | 결과 |
|------|------|
| users 테이블 생성 | PASS — columns: id, email, username, hashed_password, is_active, created_at |
| examples 테이블 유지 | PASS |
| hash_password() | PASS — bcrypt 해시 정상 생성 |
| verify_password() 정상 | PASS — 올바른 비밀번호 True 반환 |
| verify_password() 오류 | PASS — 잘못된 비밀번호 False 반환 |
| UserCreate 스키마 필드 | PASS — email, username, password |
| UserResponse 스키마 필드 | PASS — id, email, username, is_active, created_at (hashed_password 제외) |

## Feature 2. 회원가입 API

| 항목 | 입력 | 기대 결과 | 실제 결과 |
|------|------|-----------|-----------|
| 정상 회원가입 | email: test@example.com, password: password123 | 유저 생성, UserResponse 반환 | PASS |
| 이메일 중복 | 동일 이메일로 재등록 | 400 에러 차단 | PASS |
| 잘못된 이메일 형식 | email: invalid-email | 422 검증 에러 | PASS |
| 짧은 비밀번호 | password: 123 (3자) | 422 검증 에러 | PASS |
