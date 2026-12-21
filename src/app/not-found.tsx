import Link from "next/link";

export default function NotFound() {
  return (
    <div style={{ maxWidth: "var(--max-content)" }}>
      <h1>페이지를 찾을 수 없습니다</h1>
      <p>요청하신 주소가 없거나 삭제되었을 수 있습니다.</p>
      <Link href="/">홈으로</Link>
    </div>
  );
}