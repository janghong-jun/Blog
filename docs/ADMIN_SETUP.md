# 관리자 초기 설정

## 0. 처음부터 다시 깔기 (스키마 전부 초기화)

개발 중 꼬였을 때만 사용하세요. **글·댓글·카테고리 데이터는 복구되지 않습니다.** 로그인 계정(`auth.users`)은 그대로입니다.

1. Supabase SQL Editor에서 **`000_reset_blog_schema.sql`** 실행
2. 아래 **1번** 순서대로 `001` → `002` → `003` → `004` 실행
   방문자 통계가 필요하면 그 다음 `005_site_visitor_stats.sql`을 실행합니다.
3. 기존 관리자 계정에 프로필 다시 연결:

```sql
INSERT INTO public.profiles (id, display_name)
SELECT id, COALESCE(email, id::text)
FROM auth.users
ON CONFLICT (id) DO NOTHING;

UPDATE public.profiles
SET is_admin = true
WHERE id = '3ca428a2-b224-4a2a-aaee-7fa8a30ba94e';
```

Storage 이미지까지 비우려면 `000_reset_blog_schema.sql` 안의 `DELETE FROM storage.objects …` 주석을 해제한 뒤 reset을 실행합니다.

## 1. Supabase SQL 적용

`supabase/migrations/` 폴더의 SQL을 **순서대로** Supabase SQL Editor에서 실행합니다.

| 순서 | 파일 | 비고 |
|------|------|------|
| 0 | `000_reset_blog_schema.sql` | 선택 — 전부 초기화할 때만 |
| 1 | `001_initial_schema.sql` | **빈 DB에서만** (테이블 있으면 건너뜀) |
| 2 | `002_rls_and_rpc.sql` | |
| 3 | `003_storage.sql` | |
| 4 | `004_security_search_comments.sql` | 재실행 가능. 댓글·검색·신고 포함 |
| 5 | `005_site_visitor_stats.sql` | 방문자 통계 공개 화면과 관리자 화면에 필요 |

`005` 실행 후에도 같은 함수 없음 오류가 나면 Supabase SQL Editor에서 아래를 실행해
PostgREST 스키마 캐시를 다시 불러옵니다.

```sql
NOTIFY pgrst, 'reload schema';
```

그 다음 Supabase Dashboard의 API 설정/Project Restart 또는 잠시 기다린 뒤 앱을 새로고침하세요.

**댓글이 안 될 때만** — 위를 전부 다시 돌리지 말고, 아래 **둘 중 하나**만 하세요.

- **`supabase/scripts/fix_guest_comments_once.sql`** 한 파일만 실행, 또는  
- 이미 `004`를 썼다면 **`004_security_search_comments.sql`만 다시 실행** (게스트 댓글 RPC 부분이 최신이면 충분)

**댓글을 승인 없이 바로 공개**하도록 바꾼 뒤 DB가 예전(`pending`)이면, 추가로 **`supabase/scripts/comments_auto_approve.sql`** 을 SQL Editor에서 한 번 실행하세요.

그다음 브라우저에서 글 페이지 새로고침.

### `relation "profiles" already exists` 등이 뜰 때

`001`을 **이미 실행한 상태**에서 같은 파일을 다시 돌리면 나는 정상적인 오류입니다. **001은 다시 실행하지 마세요.**

아래로 어디까지 적용됐는지 확인한 뒤, **아직 안 한 파일부터** 이어서 실행합니다.

```sql
SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;

SELECT relname, relrowsecurity
FROM pg_class
JOIN pg_namespace ON pg_namespace.oid = pg_class.relnamespace
WHERE nspname = 'public' AND relkind = 'r'
ORDER BY relname;

SELECT column_name
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'posts' AND column_name = 'is_featured';
```

`is_featured`가 없으면 `004`를 실행하거나:

```sql
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE;
```

## 2. Auth · 관리자

Supabase Dashboard → **Authentication**에서 관리자용 이메일 계정을 만듭니다.

SQL Editor:

```sql
INSERT INTO public.profiles (id, display_name)
SELECT id, COALESCE(email, id::text)
FROM auth.users
ON CONFLICT (id) DO NOTHING;

UPDATE public.profiles
SET is_admin = true
WHERE id = (
  SELECT id FROM auth.users WHERE email = 'your-admin@example.com' LIMIT 1
);
```

로컬: `pnpm dev` 후 `http://localhost:3000/Blog/admin/login/` (basePath는 `.env.local` 기준)

## 3. 환경 변수

`.env.local` (파일명에 공백 없음):

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_BASE_PATH=/Blog
```

`.env local` 같은 이름은 Next가 읽지 않습니다.

## 4. GitHub Pages

Repository **Settings → Pages → Build and deployment → GitHub Actions**를 선택합니다.

### 접속 URL (프로젝트 Pages)

- ✅ `https://janghong-jun.github.io/Blog/`
- ❌ `https://janghong-jun.github.io/` 만 열면 404

해시 라우팅은 사용하지 않습니다.

### JS·CSS 404

1. Variables: `NEXT_PUBLIC_BASE_PATH` = `/Blog`
2. `public/.nojekyll` 포함된 상태로 재배포
3. 실패 URL이 `/Blog/_next/` 인지 `/_next/` 인지 확인 (후자면 basePath 미설정 빌드)

Variables 예시:

- `NEXT_PUBLIC_BASE_PATH`: `/Blog`
- `NEXT_PUBLIC_SITE_URL`: `https://<user>.github.io`

Secrets:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## 5. 댓글 오류 빠른 참고

| 증상 | 할 일 |
|------|--------|
| `gen_salt` / `post not found` / RPC 400 | `fix_guest_comments_once.sql` **1번** 또는 `004` 재실행 |
| `post not published` | CMS에서 글 **발행** |
| 댓글은 달리는데 안 보임 | 관리자 → 댓글에서 **승인** |

```sql
SELECT id, slug, status FROM public.posts ORDER BY updated_at DESC LIMIT 5;
```