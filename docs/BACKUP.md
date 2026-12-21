# 데이터베이스 백업 및 복구

## 백업 (Supabase Dashboard)

1. **Database** → **Backups** (플랜에 따라 일일 백업 제공)
2. 수동 덤프: **Database** → **Backups** 또는 로컬 CLI

### pg_dump (로컬)

[Supabase 연결 문자열](https://supabase.com/docs/guides/database/connecting-to-postgres)을 사용합니다.

```bash
pg_dump "$DATABASE_URL" -Fc -f blog-backup.dump
```

## 복구

```bash
pg_restore -d "$DATABASE_URL" --clean --if-exists blog-backup.dump
```

Storage(`blog-media` 버킷)는 Dashboard → Storage에서 별도로 내보내기/동기화하세요.

## 정기 권장

- 월 1회 이상 SQL 덤프 보관
- major 마이그레이션 전 스냅샷
- `.env` 및 관리자 계정 목록은 비밀 저장소에 보관