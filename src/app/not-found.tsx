import Link from "next/link";
import styles from "./not-found.module.scss";

export default function NotFound() {
  return (
    <div className={styles.wrap}>
      <div className={styles.inner}>
        <h1 className={styles.title}>페이지를 찾을 수 없습니다</h1>
        <p className={styles.desc}>요청하신 주소가 없거나 삭제되었을 수 있습니다.</p>
        <Link className={styles.home} href="/">
          홈으로
        </Link>
      </div>
    </div>
  );
}