"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CommentPublic } from "@/types/database";
import {
  createGuestComment,
  fetchApprovedComments,
  resolvePublishedPostId,
  updateGuestComment,
} from "@/features/comments/queries";
import { commentAuthorLabel } from "@/lib/utils/comment-display";
import { formatDateTime } from "@/lib/utils/slug";
import styles from "./CommentSection.module.scss";

interface CommentSectionProps {
  postId: string;
  postSlug: string;
}

interface CommentNode extends CommentPublic {
  children: CommentNode[];
}

const MAX_REPLY_DEPTH = 2;

interface ReplyEntry {
  node: CommentNode;
  parentLabel: string;
}

function flattenReplies(root: CommentNode): ReplyEntry[] {
  const entries: ReplyEntry[] = [];
  function walk(parent: CommentNode, child: CommentNode) {
    entries.push({
      node: child,
      parentLabel: commentAuthorLabel(parent),
    });
    for (const next of child.children) {
      walk(child, next);
    }
  }
  for (const child of root.children) {
    walk(root, child);
  }
  return entries;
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

interface ComposeShared {
  nickname: string;
  setNickname: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
}

export function CommentSection({ postId, postSlug }: CommentSectionProps) {
  const [comments, setComments] = useState<CommentPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);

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
  const totalCount = comments.length;
  const shared: ComposeShared = { nickname, setNickname, password, setPassword };

  function toggleReply(commentId: string) {
    setReplyOpenId((prev) => (prev === commentId ? null : commentId));
  }

  async function submitComment(
    parentId: string | null,
    fields: { content: string; isPrivate: boolean },
  ): Promise<{ ok: true } | { ok: false; message: string }> {
    if (!canSubmitComment()) {
      return { ok: false, message: "잠시 후 다시 시도해 주세요. (30초 제한)" };
    }
    const result = await createGuestComment({
      postId,
      postSlug,
      parentId,
      nickname,
      password,
      content: fields.content,
      isPrivate: fields.isPrivate,
    });
    if (!result.ok) {
      return { ok: false, message: commentErrorMessage(result.message) };
    }
    sessionStorage.setItem(RATE_KEY, String(Date.now()));
    setReplyOpenId(null);
    await load();
    return { ok: true };
  }

  return (
    <section className={styles.section} aria-labelledby="comments-heading">
      <h2 id="comments-heading">댓글 {totalCount > 0 ? `(${totalCount})` : ""}</h2>

      {loading ? (
        <p className={styles.muted}>불러오는 중…</p>
      ) : tree.length === 0 ? (
        <p className={styles.muted}>아직 댓글이 없습니다.</p>
      ) : (
        <ul className={styles.list}>
          {tree.map((node) => (
            <CommentThread
              key={node.id}
              node={node}
              shared={shared}
              replyOpenId={replyOpenId}
              onToggleReply={toggleReply}
              onSubmitReply={(parentId, fields) => submitComment(parentId, fields)}
              onChanged={load}
            />
          ))}
        </ul>
      )}

      <RootComposeForm shared={shared} onSubmit={(fields) => submitComment(null, fields)} />
    </section>
  );
}

function RootComposeForm({
  shared,
  onSubmit,
}: {
  shared: ComposeShared;
  onSubmit: (fields: { content: string; isPrivate: boolean }) => Promise<{ ok: true } | { ok: false; message: string }>;
}) {
  const [content, setContent] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSaving(true);
    const res = await onSubmit({ content, isPrivate });
    setSaving(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setContent("");
    setMessage("댓글이 등록되었습니다.");
  }

  return (
    <form className={styles.composeCard} onSubmit={handleSubmit}>
      <p className={styles.composeTitle}>댓글 작성</p>
      <ComposeFields
        shared={shared}
        content={content}
        setContent={setContent}
        isPrivate={isPrivate}
        setIsPrivate={setIsPrivate}
        contentLabel="내용"
        contentPlaceholder="댓글을 입력하세요."
      />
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
      <button type="submit" className={styles.submitBtn} disabled={saving}>
        {saving ? "등록 중…" : "댓글 등록"}
      </button>
    </form>
  );
}

function InlineReplyForm({
  targetLabel,
  shared,
  onSubmit,
  onCancel,
}: {
  targetLabel: string;
  shared: ComposeShared;
  onSubmit: (fields: { content: string; isPrivate: boolean }) => Promise<{ ok: true } | { ok: false; message: string }>;
  onCancel: () => void;
}) {
  const [content, setContent] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    areaRef.current?.focus();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const res = await onSubmit({ content, isPrivate });
    setSaving(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setContent("");
    onCancel();
  }

  return (
    <form className={styles.inlineForm} onSubmit={handleSubmit}>
      <p className={styles.inlineFormTitle}>
        <strong>{targetLabel}</strong>님에게 답글
        <button type="button" className={styles.inlineCancel} onClick={onCancel}>
          취소
        </button>
      </p>
      <ComposeFields
        shared={shared}
        content={content}
        setContent={setContent}
        isPrivate={isPrivate}
        setIsPrivate={setIsPrivate}
        contentLabel="답글"
        contentPlaceholder="답글을 입력하세요."
        textareaRef={areaRef}
        compact
      />
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className={styles.submitBtn} disabled={saving}>
        {saving ? "등록 중…" : "답글 등록"}
      </button>
    </form>
  );
}

function ComposeFields({
  shared,
  content,
  setContent,
  isPrivate,
  setIsPrivate,
  contentLabel,
  contentPlaceholder,
  textareaRef,
  compact = false,
}: {
  shared: ComposeShared;
  content: string;
  setContent: (v: string) => void;
  isPrivate: boolean;
  setIsPrivate: (v: boolean) => void;
  contentLabel: string;
  contentPlaceholder: string;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
  compact?: boolean;
}) {
  return (
    <>
      <div className={styles.row}>
        <label className={styles.field}>
          <span>닉네임</span>
          <input
            className={styles.input}
            required
            minLength={2}
            maxLength={30}
            value={shared.nickname}
            onChange={(e) => shared.setNickname(e.target.value)}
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
            value={shared.password}
            onChange={(e) => shared.setPassword(e.target.value)}
            autoComplete="new-password"
          />
        </label>
      </div>
      <label className={`${styles.field} ${styles.private}`}>
        <input type="checkbox" checked={isPrivate} onChange={(event) => setIsPrivate(event.target.checked)} />
        <span>비공개 (관리자만 볼 수 있음)</span>
      </label>
      <label className={styles.field}>
        <span>{contentLabel}</span>
        <textarea
          ref={textareaRef}
          className={styles.textarea}
          required
          maxLength={5000}
          rows={compact ? 3 : 4}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={contentPlaceholder}
        />
      </label>
    </>
  );
}

function CommentThread({
  node,
  shared,
  replyOpenId,
  onToggleReply,
  onSubmitReply,
  onChanged,
}: {
  node: CommentNode;
  shared: ComposeShared;
  replyOpenId: string | null;
  onToggleReply: (id: string) => void;
  onSubmitReply: (
    parentId: string,
    fields: { content: string; isPrivate: boolean },
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  onChanged: () => void;
}) {
  const author = commentAuthorLabel(node);
  const showReplyForm = replyOpenId === node.id;

  return (
    <li className={styles.thread}>
      <CommentBody
        node={node}
        depth={0}
        onChanged={onChanged}
        onReply={() => onToggleReply(node.id)}
        replyActive={showReplyForm}
      />
      {showReplyForm ? (
        <InlineReplyForm
          targetLabel={author}
          shared={shared}
          onCancel={() => onToggleReply(node.id)}
          onSubmit={(fields) => onSubmitReply(node.id, fields)}
        />
      ) : null}
      {node.children.length > 0 ? (
        <div className={styles.replies}>
          {flattenReplies(node).map(({ node: reply, parentLabel }) => (
            <ReplyBlock
              key={reply.id}
              node={reply}
              parentLabel={parentLabel}
              shared={shared}
              replyOpenId={replyOpenId}
              onToggleReply={onToggleReply}
              onSubmitReply={onSubmitReply}
              onChanged={onChanged}
            />
          ))}
        </div>
      ) : null}
    </li>
  );
}

function ReplyBlock({
  node,
  parentLabel,
  shared,
  replyOpenId,
  onToggleReply,
  onSubmitReply,
  onChanged,
}: {
  node: CommentNode;
  parentLabel: string;
  shared: ComposeShared;
  replyOpenId: string | null;
  onToggleReply: (id: string) => void;
  onSubmitReply: (
    parentId: string,
    fields: { content: string; isPrivate: boolean },
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  onChanged: () => void;
}) {
  const author = commentAuthorLabel(node);
  const showReplyForm = replyOpenId === node.id;

  return (
    <div className={styles.replyBlock}>
      <CommentBody
        node={node}
        depth={1}
        parentLabel={parentLabel}
        onChanged={onChanged}
        onReply={() => onToggleReply(node.id)}
        replyActive={showReplyForm}
      />
      {showReplyForm ? (
        <InlineReplyForm
          targetLabel={author}
          shared={shared}
          onCancel={() => onToggleReply(node.id)}
          onSubmit={(fields) => onSubmitReply(node.id, fields)}
        />
      ) : null}
    </div>
  );
}

function CommentBody({
  node,
  depth,
  parentLabel,
  onChanged,
  onReply,
  replyActive,
}: {
  node: CommentNode;
  depth: number;
  parentLabel?: string;
  onChanged: () => void;
  onReply: () => void;
  replyActive: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [pw, setPw] = useState("");
  const [editContent, setEditContent] = useState(node.content);
  const [feedback, setFeedback] = useState<string | null>(null);
  const author = commentAuthorLabel(node);
  const isReply = depth > 0;
  const canReply = depth < MAX_REPLY_DEPTH;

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

  return (
    <article className={isReply ? styles.replyArticle : styles.rootArticle}>
      <header className={styles.commentMeta}>
        {isReply && parentLabel ? <span className={styles.mention}>@{parentLabel}</span> : null}
        <strong>{author}</strong>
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
              rows={3}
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
          {canReply ? (
            <button
              type="button"
              className={replyActive ? `${styles.actionBtn} ${styles.actionBtnActive}` : styles.actionBtn}
              onClick={onReply}
              aria-expanded={replyActive}
            >
              {replyActive ? "답글 닫기" : "답글"}
            </button>
          ) : null}
          {!node.is_admin ? (
            <button type="button" className={styles.actionBtn} onClick={() => setEditing(true)}>
              수정
            </button>
          ) : null}
        </div>
      ) : null}
      {feedback ? <p className={styles.feedback}>{feedback}</p> : null}
    </article>
  );
}