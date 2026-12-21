# 관리자 초기 설정

## 0. 처음부터 다시 깔기 (스키마 전부 초기화)

개발 중 꼬였을 때만 사용하세요. **글·댓글·카테고리 데이터는 복구되지 않습니다.** 로그인 계정(`auth.users`)은 그대로입니다.

1. Supabase SQL Editor에서 **`000_reset_blog_schema.sql`** 실행
2. 아래 **1번** 순서대로 `001` → `002` → `003` → `004` → `005` → `006` 실행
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

0. (선택) `000_reset_blog_schema.sql` — 위 **0번** 참고  
1. `001_initial_schema.sql` — **빈 DB에서만** (테이블이 이미 있으면 건너뜀)
2. `002_rls_and_rpc.sql`
3. `003_storage.sql`
4. `004_security_search_comments.sql`
5. `005_pgcrypto_extensions_schema.sql` — 댓글 등록 시 `gen_salt does not exist` 나면 **필수**
6. `006_guest_comment_post_check_invoker.sql` — 공개 글인데 댓글 시 `post not found` 나면 **필수**
7. `007_rpc_guest_comment_fixup.sql` — Network에서 RPC **400 Bad Request** 나면 **필수** (005·006 적용 후에도 400일 때)
8. `008_guest_comment_post_resolve.sql` — Response에 **`P0001` / `post not found`** 나면 **필수**

### `function gen_salt(unknown) does not exist`

Supabase는 `pgcrypto`를 **`extensions` 스키마**에 둡니다. 댓글 RPC는 `search_path = public`이라 `gen_salt`를 못 찾습니다.

**해결:** SQL Editor에서 **`005_pgcrypto_extensions_schema.sql`** 전체 실행 (004 이후 1회).

### `post not found` / `P0001` (댓글 작성)

**해결:** **`008_guest_comment_post_resolve.sql`** 실행 (006·007 이후).

- 예전 RPC는 DEFINER 안에서 INVOKER를 호출해 **글 조회가 실패**할 수 있음 → 008에서 `row_security` 끄고 slug로 글 ID 재조회
- Response가 **`post not published`** 이면 CMS에서 글을 **발행**으로 저장

```sql
SELECT id, slug, status FROM public.posts ORDER BY updated_at DESC LIMIT 5;
```

브라우저가 붙는 Supabase URL과 `.env.local`의 `NEXT_PUBLIC_SUPABASE_URL`이 **같은 프로젝트**인지도 확인하세요.

### RPC `create_guest_comment` 400 (Bad Request)

Supabase는 DB 오류·함수 중복도 **HTTP 400**으로 내려보냅니다. 브라우저 Network → 해당 요청 → **Response** 본문의 `message` / `hint`를 확인하세요.

**한 번에 정리:** SQL Editor에서 **`007_rpc_guest_comment_fixup.sql`** 실행 (구 5인자 RPC 제거, `is_private` 컬럼 보강, 스키마 캐시 갱신).

자주 보이는 `message`:

| message | 의미 |
|--------|------|
| `Could not choose the best candidate function` | 002·004 RPC가 둘 다 남음 → **007** 실행 |
| `column "is_private" does not exist` | **004** 또는 **007** 실행 |
| `gen_salt does not exist` | **005** 또는 **007** 실행 |
| `post not found` | **006**·**007**, 글 **발행** 여부 확인 |

### `relation "profiles" already exists` 등이 뜰 때

`001`을 **이미 실행한 상태**에서 같은 파일을 다시 돌리면 나는 정상적인 오류입니다. **001은 다시 실행하지 마세요.**

아래로 어디까지 적용됐는지 확인한 뒤, **아직 안 한 파일부터** 이어서 실행합니다.

```sql
-- public 테이블 목록 (posts, categories 등이 보이면 001은 적용됨)
SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;

-- RLS 사용 여부 (true면 002가 어느 정도 적용된 것)
SELECT relname, relrowsecurity
FROM pg_class
JOIN pg_namespace ON pg_namespace.oid = pg_class.relnamespace
WHERE nspname = 'public' AND relkind = 'r'
ORDER BY relname;

-- is_featured 컬럼 (없으면 004 또는 아래 ALTER 필요)
SELECT column_name
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'posts' AND column_name = 'is_featured';
```

| 상황 | 할 일 |
|------|--------|
| `relation "profiles" already exists` | **001 완료** → 001 다시 실행하지 않음 |
| `policy "profiles_select_own" already exists` | **002 완료** → 002 다시 실행하지 않음 |
| `policy "blog_media_public_read" already exists` | **003 완료** → 003 다시 실행하지 않음 |
| 위 오류가 **여러 개** 동시에 보임 | **001~003은 이미 끝난 상태** → **`004_security_search_comments.sql`만** 실행 |

`002`·`003`은 최신 저장소 버전은 `DROP POLICY IF EXISTS` 후 재생성하므로 재실행해도 policy 오류는 나지 않습니다. 다만 **004 적용 후 `002` 전체를 다시 돌리면 RPC가 구버전으로 덮어써지므로** 004 이후에는 `002`를 재실행하지 마세요.

| `is_featured` 없음 | `004` 전체 또는 아래 `ALTER` 한 줄 |

`004`는 `IF NOT EXISTS` / `CREATE OR REPLACE` 위주라 **여러 번 실행해도 비교적 안전**합니다.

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

### 접속 URL (프로젝트 Pages)

반드시 **저장소 이름이 포함된 주소**로 엽니다.

- ✅ `https://janghong-jun.github.io/Blog/` (끝 슬래시 권장)
- ❌ `https://janghong-jun.github.io/` 만 열면 이 사이트는 404

**해시(`/#/posts`) 라우팅은 쓰지 않습니다.** Next 정적 export + `basePath`로 일반 경로(`/Blog/posts/`)를 사용합니다.

### JS·CSS가 전부 404일 때

1. **Repository Variables**에 `NEXT_PUBLIC_BASE_PATH` = `/Blog` (앞뒤 공백 없음)
2. 빌드 후 `out/.nojekyll` 존재 (프로젝트 `public/.nojekyll` — Jekyll이 `_next` 폴더를 무시하지 않게 함)
3. Actions를 다시 실행해 재배포

브라우저 개발자 도구 Network에서 실패 URL이 `…/Blog/_next/…` 인지 `…/_next/…` 인지 확인하세요. 후자면 **빌드 때 basePath가 비어 있는 것**입니다.

Variables 예시:

- `NEXT_PUBLIC_BASE_PATH`: `/Blog`
- `NEXT_PUBLIC_SITE_URL`: `https://<user>.github.io`

Secrets:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`