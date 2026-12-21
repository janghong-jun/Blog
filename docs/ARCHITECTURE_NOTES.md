# 아키텍처 제약 및 대안

## GitHub Pages + Static Export

| 항목 | 구현 방식 |
|------|-----------|
| 데이터 변경 | 브라우저 Supabase Client (anon key) + RLS |
| 관리자 인증 | Supabase Auth (세션은 클라이언트) |
| 게시글 HTML | `generateStaticParams`로 빌드 시 정적 생성 |
| 새 글 SEO | **main 푸시 후 GitHub Actions 재빌드** 시 정적 HTML 반영 |
| 글 목록·검색·카테고리 필터 | 클라이언트에서 Supabase 조회 |
| 페이지네이션 (`?page=`) | 정적 호스팅에서 불가 → **클라이언트 페이지 버튼** 사용 |

## 댓글 비밀번호

회원 비밀번호는 **PostgreSQL `pgcrypto` + SECURITY DEFINER RPC**로 해시·검증합니다.
`password_hash`는 RLS로 anon에게 직접 노출되지 않으며, 공개 조회는 `comments_public` 뷰만 사용합니다.

Edge Functions는 필수는 아니나, 추가 rate limit·CAPTCHA·로깅이 필요하면 도입할 수 있습니다.

## service_role

프론트엔드·정적 빌드 파이프라인에 **포함하지 않습니다**. 관리자 쓰기 권한은 Auth + `profiles.is_admin` + RLS로 제한합니다.

## 본문 검색

`004_security_search_comments.sql` 적용 후 `search_posts`는 제목, 요약, Tiptap 본문 텍스트, 태그 이름/slug를 함께 검색합니다. 카테고리 slug와 태그 slug 필터를 받습니다.

## 관리자 글 편집 URL

정적 export에서는 발행 후에 생긴 UUID 경로를 미리 만들 수 없습니다. 글 편집은 `/admin/posts/edit/?id=` 한 페이지에서 처리합니다. 새 글을 공개 HTML로 만들려면 `main`에 푸시해 GitHub Actions가 다시 빌드해야 합니다.

## 댓글 비밀번호

비공개 댓글은 `is_private`로 저장되며 공개 뷰에 포함되지 않습니다. 작성 빈도·중복 내용은 RPC에서 거절합니다. 신고는 `report_comment` RPC만 허용합니다.

`profiles.is_admin`은 본인이 바꿀 수 없습니다. 최초 관리자 지정은 SQL Editor에서 합니다.

## 환경 파일 이름

Next.js는 `.env.local`을 읽습니다. 파일 이름이 `.env local`이면 `next.config.ts`와 RSS 스크립트가 그 파일도 읽습니다. 가능하면 `.env.local`로 두는 편이 안전합니다. `.env local`은 git에 올리지 마세요.