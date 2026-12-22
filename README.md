# Dev Log & CMS

Next.js(App Router) 정적 export + Supabase 기반 개인 블로그 및 CMS입니다.

- **공개 블로그**: 글 목록·상세, 카테고리, 검색, 댓글·답글, RSS
- **관리자 CMS**: Supabase Auth, 글·댓글·카테고리·미디어 관리, Tiptap 에디터
- **배포**: GitHub Actions → GitHub Pages (`output: 'export'`)

## 기술 스택

Next.js 15, React 19, TypeScript (strict), SCSS Modules, Tiptap, Supabase, pnpm

## 로컬 개발

```bash
pnpm install
cp .env.example .env.local
# .env.local 에 Supabase·사이트 URL 설정
pnpm dev
```

http://localhost:3000 — `NEXT_PUBLIC_BASE_PATH`가 비어 있으면 루트에서 실행됩니다.

## 스크립트

| 명령 | 설명 |
|------|------|
| `pnpm dev` | 개발 서버 |
| `pnpm build` | RSS 생성 + 정적 빌드 (`out/`) |
| `pnpm typecheck` | TypeScript |
| `pnpm lint` | ESLint |

## Supabase

1. [docs/ADMIN_SETUP.md](./docs/ADMIN_SETUP.md) — SQL, 관리자 계정, RLS
2. [docs/BACKUP.md](./docs/BACKUP.md) — 백업·복구
3. [docs/ARCHITECTURE_NOTES.md](./docs/ARCHITECTURE_NOTES.md) — 정적 배포 제약

마이그레이션: `supabase/migrations/` (`000` 초기화 선택 → `001` → `004` 순서, 방문자 통계는 `005`, [ADMIN_SETUP](./docs/ADMIN_SETUP.md) 참고)

공개 글의 상세 HTML은 빌드 시점에 생성됩니다. 글을 발행한 뒤 검색엔진용 페이지에 반영하려면 `main`을 푸시해 GitHub Actions를 다시 실행하세요.

## 배포 (GitHub Pages)

1. Repo **Settings → Pages → Source: GitHub Actions**
2. Variables / Secrets — `docs/ADMIN_SETUP.md` 참고
3. `main` 푸시 시 `.github/workflows/deploy.yml` 실행

프로젝트 사이트인 경우 `NEXT_PUBLIC_BASE_PATH`를 `/저장소이름`과 일치시킵니다.

배포 URL은 `https://<user>.github.io/<저장소이름>/` 입니다. 전역 루트(`github.io`만)가 아닙니다. 해시 라우터는 사용하지 않습니다. CSS/JS 404 시 [ADMIN_SETUP](./docs/ADMIN_SETUP.md) GitHub Pages 절을 보세요.

## 프로젝트 구조

```
src/
  app/(public)/     # 방문자 UI
  app/admin/        # 로그인 + (panel) CMS
  components/       # UI
  features/         # 데이터·인증 로직
  lib/              # Supabase, env, utils
  styles/           # 전역 SCSS 토큰
```

## 환경 변수

`.env.example` 참고. Supabase 미설정 시 UI는 동작하나 **데이터는 저장되지 않습니다** (가짜 연동 없음).

## 라이선스

Private / personal use.