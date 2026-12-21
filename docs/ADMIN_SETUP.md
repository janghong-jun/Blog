# 관리자 초기 설정

## 1. Supabase SQL 적용

`supabase/migrations/` 폴더의 SQL을 **순서대로** Supabase SQL Editor에서 실행합니다.

1. `001_initial_schema.sql`
2. `002_rls_and_rpc.sql`
3. `003_storage.sql`
4. `004_security_search_comments.sql`

`001`~`003`만 적용한 경우, 아래만 실행해도 글 목록 오류(`is_featured`)가 해소됩니다.

```sql
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE;
```

주요 글·검색·댓글 보안까지 쓰려면 `004` 전체를 실행하는 것이 좋습니다.

## 2. Auth 사용자 생성

1. Supabase Dashboard → **Authentication** → **Users** → 사용자 추가
2. 이메일·비밀번호로 관리자 계정 생성

## 3. 관리자 권한 부여

`profiles.is_admin`을 `true`로 설정합니다 (사전 지정 계정만 CMS 접근).

```sql
UPDATE public.profiles
SET is_admin = true
WHERE id = 'YOUR_AUTH_USER_UUID';
```

UUID는 Authentication → Users에서 확인합니다.

## 4. 환경 변수

프로젝트 루트에 `.env.local` (로컬) 또는 GitHub Actions secrets/variables (배포)를 설정합니다.
`.env.example`을 참고하세요.

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL` (예: `https://username.github.io`)
- `NEXT_PUBLIC_BASE_PATH` (프로젝트 Pages면 `/Blog` 등)

**service_role 키는 프론트엔드·GitHub Actions 빌드에 넣지 마세요.**

## 5. GitHub Pages

Repository **Settings → Pages → Build and deployment → GitHub Actions**를 선택합니다.

Variables 예시:

- `NEXT_PUBLIC_BASE_PATH`: `/Blog`
- `NEXT_PUBLIC_SITE_URL`: `https://<user>.github.io`

Secrets:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`