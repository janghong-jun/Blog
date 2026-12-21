"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CommentPublic } from "@/types/database";
import {
  createGuestComment,
  fetchApprovedComments,
  reportComment,
  resolvePublishedPostId,
  updateGuestComment,
} from "@/features/comments/queries";
import { formatDateTime } from "@/lib/utils/slug";
import styles from "./CommentSection.module.scss";

interface CommentSectionProps {
  postId: string;
  postSlug: string;
}

interface CommentNode extends CommentPublic {
  children: CommentNode[];
}

function buildTree(comments: CommentPublic[]): CommentNode[] {
  const map = new Map<string, CommentNode>();
  const roots: CommentNode[] = [];
  for (const c of comments) {
    map.set(c.id, { ...c, children: [] });
  }
  for (const c of comments) {
    const node = map.get(c.id)!;
    if (c.parent_id && map.has(c.parent_id)) {
      map.get(c.parent_id)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

const RATE_KEY = "blog-comment-last";

function commentErrorMessage(message: string): string {
  if (message.includes("rate limited")) return "댓글을 너무 자주 작성했습니다. 잠시 후 다시 시도해 주세요.";
  if (message.includes("duplicate")) return "같은 내용의 댓글이 이미 있습니다.";
  if (message.includes("invalid nickname")) return "닉네임은 2자 이상 30자 이하로 입력해 주세요.";
  if (message.includes("invalid password")) return "비밀번호는 4자 이상이어야 합니다.";
  if (message.includes("invalid parent")) return "답글을 달 수 없는 댓글입니다.";
  if (message.includes("post not published")) {
    return "발행된 글에만 댓글을 달 수 있습니다. 관리자에서 글 상태를「발행」으로 저장해 주세요.";
  }
  if (message.includes("post not found")) {
    return "글이 DB에서 찾아지지 않습니다. 페이지를 새로고침하거나 같은 Supabase 프로젝트(.env)를 쓰는지 확인해 주세요.";
  }
  return message;
}

function canSubmitComment(): boolean {
  const raw = sessionStorage.getItem(RATE_KEY);
  if (!raw) return true;
  const last = Number(raw);
  return Date.now() - last > 30_000;
}

export function CommentSection({ postId, postSlug }: CommentSectionProps) {
  const [comments, setComments] = useState<CommentPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [content, setContent] = useState("");
  const [parentId, setParentId] = useState<string | null>(null);
  const [isPrivate, setIsPrivate] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const id = (await resolvePublishedPostId(postSlug)) ?? postId;
    const data = await fetchApprovedComments(id);
    setComments(data);
    setLoading(false);
  }, [postId, postSlug]);

  useEffect(() => {
    load();
  }, [load]);

  const tree = useMemo(() => buildTree(comments), [comments]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!canSubmitComment()) {
      setError("잠시 후 다시 시도해 주세요. (30초 제한)");
      return;
    }
    const result = await createGuestComment({
      postId,
      postSlug,
      parentId,
      nickname,
      password,
      content,
      isPrivate,
    });
    if (!result.ok) {
      setError(commentErrorMessage(result.message));
      return;
    }
    sessionStorage.setItem(RATE_KEY, String(Date.now()));
    setContent("");
    setPassword("");
    setParentId(null);
    setMessage("댓글이 등록되었습니다.");
    await load();
  }

  return (
    <section className={styles.section} aria-labelledby="comments-heading">
      <h2 id="comments-heading">
        댓글 {comments.length > 0 ? `(${comments.length})` : ""}
      </h2>

      <form className={styles.form} onSubmit={handleSubmit}>
        {parentId ? (
          <p className={styles.replyHint}>
            답글 작성 중{" "}
            <button type="button" onClick={() => setParentId(null)}>
              취소
            </button>
          </p>
        ) : null}
        <div className={styles.row}>
          <label className={styles.field}>
            <span>닉네임</span>
            <input
              className={styles.input}
              required
              minLength={2}
              maxLength={30}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              autoComplete="nickname"
            />
          </label>
          <label className={styles.field}>
            <span>비밀번호</span>
            <input
              className={styles.input}
              type="password"
              required
              minLength={4}
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </label>
        </div>
        <label className={`${styles.field} ${styles.private}`}>
          <input
            type="checkbox"
            checked={isPrivate}
            onChange={(event) => setIsPrivate(event.target.checked)}
          />
          <span>비공개 댓글 (관리자에게만 보입니다)</span>
        </label>
        <label className={styles.field}>
          <span>내용</span>
          <textarea
            className={styles.textarea}
            required
            maxLength={5000}
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </label>
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className={styles.success} role="status">
            {message}
          </p>
        ) : null}
        <button type="submit" className={styles.submitBtn}>
          등록
        </button>
      </form>

      {loading ? (
        <p className={styles.muted}>불러오는 중…</p>
      ) : tree.length === 0 ? (
        <p className={styles.muted}>아직 공개된 댓글이 없습니다.</p>
      ) : (
        <ul className={styles.list}>
          {tree.map((node) => (
            <CommentItem
              key={node.id}
              node={node}
              onReply={(id) => setParentId(id)}
              onChanged={load}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function CommentItem({
  node,
  onReply,
  onChanged,
  depth = 0,
}: {
  node: CommentNode;
  onReply: (id: string) => void;
  onChanged: () => void;
  depth?: number;
}) {
  const [editing, setEditing] = useState(false);
  const [pw, setPw] = useState("");
  const [editContent, setEditContent] = useState(node.content);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function saveEdit() {
    const res = await updateGuestComment(node.id, pw, editContent);
    if (!res.ok) {
      setFeedback(res.message ?? "수정에 실패했습니다.");
      return;
    }
    setEditing(false);
    setPw("");
    setFeedback("수정되었습니다.");
    onChanged();
  }

  async function report() {
    const reason = window.prompt("신고 사유를 입력해 주세요.");
    if (!reason?.trim()) return;
    await reportComment(node.id, reason);
    setFeedback("신고가 접수되었습니다.");
  }

  return (
    <li className={styles.item}>
      <article className={styles.commentCard}>
        <header className={styles.commentMeta}>
          <strong>
            {node.nickname}
            {node.is_admin ? <span className={styles.badge}> 관리자</span> : null}
          </strong>
          <time dateTime={node.created_at}>{formatDateTime(node.created_at)}</time>
        </header>
        {editing ? (
          <div className={styles.editBox}>
            <label className={styles.field}>
              <span>수정 내용</span>
              <textarea
                className={styles.textarea}
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                rows={4}
              />
            </label>
            <label className={styles.field}>
              <span>비밀번호 확인</span>
              <input
                className={styles.input}
                type="password"
                autoComplete="current-password"
                value={pw}
                onChange={(e) => setPw(e.target.value)}
              />
            </label>
            <div className={styles.editActions}>
              <button type="button" className={styles.smallBtnPrimary} onClick={() => void saveEdit()}>
                저장
              </button>
              <button
                type="button"
                className={styles.smallBtn}
                onClick={() => {
                  setEditing(false);
                  setPw("");
                  setEditContent(node.content);
                }}
              >
                취소
              </button>
            </div>
          </div>
        ) : (
          <p className={styles.commentBody}>{node.content}</p>
        )}
        {!editing ? (
          <div className={styles.actions}>
            <button type="button" className={styles.actionBtn} onClick={() => onReply(node.id)}>
              답글
            </button>
            {!node.is_admin ? (
              <button type="button" className={styles.actionBtn} onClick={() => setEditing(true)}>
                수정
              </button>
            ) : null}
            <button type="button" className={styles.actionBtn} onClick={() => void report()}>
              신고
            </button>
          </div>
        ) : null}
        {feedback ? <p className={styles.feedback}>{feedback}</p> : null}
      </article>
      {node.children.length > 0 ? (
        <ul className={`${styles.childList} ${styles.nested}`}>
          {node.children.map((child) => (
            <CommentItem
              key={child.id}
              node={child}
              onReply={onReply}
              onChanged={onChanged}
              depth={depth + 1}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}