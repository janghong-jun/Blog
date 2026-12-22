"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type { CommentPublic } from "@/types/database";
import {
  createAdminComment,
  createGuestComment,
  fetchApprovedComments,
  resolvePublishedPostId,
  updateGuestComment,
} from "@/features/comments/queries";
import {
  buildCommentTree,
  canSubmitCommentNow,
  commentErrorMessage,
  credentialsReady,
  markCommentSubmitted,
  MAX_REPLY_DEPTH,
  type CommentNode,
} from "@/features/comments/comment-client-utils";
import { useAdminAuth } from "@/features/auth/useAdminAuth";
import { commentAuthorLabel } from "@/lib/utils/comment-display";
import { formatDateTime } from "@/lib/utils/slug";
import { EmptyState } from "@/components/ui/EmptyState";
import styles from "./CommentSection.module.scss";

interface CommentSectionProps {
  postId: string;
  postSlug: string;
}

interface ComposeShared {
  nickname: string;
  setNickname: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
}

type SubmitFields = { content: string; isPrivate: boolean };
type SubmitResult = Promise<{ ok: true } | { ok: false; message: string }>;

export function CommentSection({ postId, postSlug }: CommentSectionProps) {
  const [comments, setComments] = useState<CommentPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const { isAdmin, session, loading: authLoading } = useAdminAuth();
  const adminComposer = !authLoading && Boolean(session) && isAdmin;

  useEffect(() => {
    try {
      localStorage.removeItem("blog-comment-nickname");
    } catch {
      /* ignore */
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const id = (await resolvePublishedPostId(postSlug)) ?? postId;
    const data = await fetchApprovedComments(id);
    setComments(data);
    setLoading(false);
  }, [postId, postSlug]);

  useEffect(() => {
    void load();
  }, [load]);

  const tree = useMemo(() => buildCommentTree(comments), [comments]);
  const totalCount = comments.length;
  const shared: ComposeShared = {
    nickname,
    setNickname,
    password,
    setPassword,
  };

  function openReply(commentId: string) {
    setReplyOpenId((prev) => (prev === commentId ? null : commentId));
  }

  async function submitComment(
    parentId: string | null,
    fields: SubmitFields,
  ): Promise<{ ok: true } | { ok: false; message: string }> {
    if (!canSubmitCommentNow()) {
      return { ok: false, message: "잠시 후 다시 시도해 주세요. (30초 제한)" };
    }

    if (
      !adminComposer &&
      comments.some(
        (comment) =>
          comment.nickname.trim().toLocaleLowerCase() ===
          nickname.trim().toLocaleLowerCase(),
      )
    ) {
      return {
        ok: false,
        message: "이미 사용 중인 닉네임입니다. 다른 닉네임을 사용해 주세요.",
      };
    }

    const result = adminComposer
      ? await createAdminComment({
          postId,
          postSlug,
          parentId,
          content: fields.content,
        })
      : await createGuestComment({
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
    markCommentSubmitted();
    setReplyOpenId(null);
    await load();
    return { ok: true };
  }

  return (
    <section className={styles.section} aria-labelledby="comments-heading">
      <div className={styles.sectionHead}>
        <h2 id="comments-heading">댓글 {totalCount > 0 ? totalCount : ""}</h2>
      </div>

      <RootComposeForm
        adminMode={adminComposer}
        shared={shared}
        onSubmit={(fields) => submitComment(null, fields)}
      />

      <div className={styles.listWrap} aria-busy={loading || undefined}>
        {loading ? (
          <p className={styles.muted} role="status" aria-live="polite">
            댓글을 불러오는 중…
          </p>
        ) : tree.length === 0 ? (
          <EmptyState message="댓글이 없습니다." icon="comment" />
        ) : (
          <ul className={styles.list}>
            {tree.map((node) => (
              <CommentItem
                key={node.id}
                node={node}
                depth={0}
                adminMode={adminComposer}
                shared={shared}
                replyOpenId={replyOpenId}
                onOpenReply={openReply}
                onSubmitReply={(parentId, fields) =>
                  submitComment(parentId, fields)
                }
                onChanged={load}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function RootComposeForm({
  adminMode,
  shared,
  onSubmit,
}: {
  adminMode: boolean;
  shared: ComposeShared;
  onSubmit: (fields: SubmitFields) => SubmitResult;
}) {
  const [content, setContent] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const formTitleId = useId();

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
    <form
      className={styles.compose}
      onSubmit={handleSubmit}
      aria-labelledby={formTitleId}
    >
      <h3 id={formTitleId} className={styles.composeTitle}>
        {adminMode ? "관리자 댓글" : "댓글 작성"}
      </h3>
      <p className={styles.composeLead}>
        {adminMode
          ? "로그인된 관리자로 등록됩니다. 닉네임·비밀번호는 필요 없습니다."
          : "닉네임과 비밀번호는 댓글 수정·삭제 확인에 사용합니다. 비밀번호는 저장하지 않습니다."}
      </p>
      <ComposeFields
        adminMode={adminMode}
        shared={shared}
        content={content}
        setContent={setContent}
        isPrivate={isPrivate}
        setIsPrivate={setIsPrivate}
        contentPlaceholder={
          adminMode ? "관리자 답변을 입력하세요." : "의견을 남겨 주세요."
        }
        showCharCount
      />
      <button type="submit" className={styles.submitBtn} disabled={saving}>
        {saving ? "등록 중…" : "등록"}
      </button>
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
    </form>
  );
}

function InlineReplyForm({
  adminMode,
  targetLabel,
  shared,
  onSubmit,
  onCancel,
  formId,
}: {
  adminMode: boolean;
  targetLabel: string;
  shared: ComposeShared;
  onSubmit: (fields: SubmitFields) => SubmitResult;
  onCancel: () => void;
  formId: string;
}) {
  const [content, setContent] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    areaRef.current?.focus({ preventScroll: true });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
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
    <form
      ref={formRef}
      id={formId}
      className={styles.inlineForm}
      onSubmit={handleSubmit}
      aria-label={`${targetLabel}님에게 답글`}
    >
      <div className={styles.inlineFormHead}>
        <p className={styles.inlineFormTitle}>
          <strong>{targetLabel}</strong>님에게 답글
        </p>
        <button
          type="button"
          className={styles.inlineCancel}
          onClick={onCancel}
        >
          취소
        </button>
      </div>
      <ComposeFields
        adminMode={adminMode}
        shared={shared}
        content={content}
        setContent={setContent}
        isPrivate={isPrivate}
        setIsPrivate={setIsPrivate}
        contentPlaceholder={
          adminMode
            ? `${targetLabel}님 글에 관리자 답글`
            : `${targetLabel}님께 답글을 남겨 주세요.`
        }
        textareaRef={areaRef}
        compact
        showCharCount
      />
      <button type="submit" className={styles.submitBtn} disabled={saving}>
        {saving ? "등록 중…" : "답글 등록"}
      </button>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function ComposeFields({
  adminMode,
  shared,
  content,
  setContent,
  isPrivate,
  setIsPrivate,
  contentPlaceholder,
  textareaRef,
  compact = false,
  showCharCount = false,
}: {
  adminMode: boolean;
  shared: ComposeShared;
  content: string;
  setContent: (v: string) => void;
  isPrivate: boolean;
  setIsPrivate: (v: boolean) => void;
  contentPlaceholder: string;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
  compact?: boolean;
  showCharCount?: boolean;
}) {
  const fieldIds = useId();
  const nicknameId = `${fieldIds}-nickname`;
  const passwordId = `${fieldIds}-password`;
  const privateId = `${fieldIds}-private`;
  const contentId = `${fieldIds}-content`;

  const ready = credentialsReady(shared.nickname, shared.password);
  const [identityOpen, setIdentityOpen] = useState(!compact || !ready);

  const hideIdentity = !adminMode && compact && ready && !identityOpen;

  return (
    <>
      {adminMode ? null : hideIdentity ? (
        <div className={styles.identitySummary}>
          <span>
            <strong>{shared.nickname.trim()}</strong>으로 작성 중
          </span>
          <button
            type="button"
            className={styles.identityChange}
            onClick={() => setIdentityOpen(true)}
          >
            닉네임·비밀번호 변경
          </button>
        </div>
      ) : (
        <div className={styles.row}>
          <label className={styles.field} htmlFor={nicknameId}>
            닉네임
            <input
              id={nicknameId}
              className={styles.input}
              required
              minLength={2}
              maxLength={30}
              value={shared.nickname}
              onChange={(e) => shared.setNickname(e.target.value)}
              autoComplete="nickname"
            />
          </label>
          <label className={styles.field} htmlFor={passwordId}>
            비밀번호
            <input
              id={passwordId}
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
      )}

      {!adminMode && !compact ? (
        <div className={`${styles.field} ${styles.private}`}>
          <input
            id={privateId}
            type="checkbox"
            checked={isPrivate}
            onChange={(event) => setIsPrivate(event.target.checked)}
          />
          <label htmlFor={privateId}>비공개 (관리자만 볼 수 있음)</label>
        </div>
      ) : null}

      <label className={styles.field} htmlFor={contentId}>
        {compact ? null : "내용"}
        <textarea
          id={contentId}
          ref={textareaRef}
          className={styles.textarea}
          required
          maxLength={5000}
          rows={compact ? 3 : 4}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={contentPlaceholder}
        />
        {showCharCount ? (
          <span className={styles.charCount} aria-live="polite">
            {content.length} / 5000
          </span>
        ) : null}
      </label>
    </>
  );
}

function CommentItem({
  node,
  depth,
  parentLabel,
  adminMode,
  shared,
  replyOpenId,
  onOpenReply,
  onSubmitReply,
  onChanged,
}: {
  node: CommentNode;
  depth: number;
  parentLabel?: string;
  adminMode: boolean;
  shared: ComposeShared;
  replyOpenId: string | null;
  onOpenReply: (id: string) => void;
  onSubmitReply: (parentId: string, fields: SubmitFields) => SubmitResult;
  onChanged: () => void;
}) {
  const author = commentAuthorLabel(node);
  const showReplyForm = replyOpenId === node.id;
  const replyFormId = `reply-form-${node.id}`;
  const isRoot = depth === 0;

  return (
    <li className={isRoot ? styles.thread : styles.replyItem}>
      <CommentBody
        node={node}
        depth={depth}
        parentLabel={parentLabel}
        onChanged={onChanged}
        onReply={() => onOpenReply(node.id)}
        replyActive={showReplyForm}
        replyFormId={replyFormId}
      />
      {showReplyForm ? (
        <InlineReplyForm
          adminMode={adminMode}
          formId={replyFormId}
          targetLabel={author}
          shared={shared}
          onCancel={() => onOpenReply(node.id)}
          onSubmit={(fields) => onSubmitReply(node.id, fields)}
        />
      ) : null}
      {node.children.length > 0 ? (
        <ul
          className={styles.replyList}
          aria-label={`${author}님 댓글에 대한 답글`}
        >
          {node.children.map((child) => (
            <CommentItem
              key={child.id}
              node={child}
              depth={depth + 1}
              parentLabel={author}
              adminMode={adminMode}
              shared={shared}
              replyOpenId={replyOpenId}
              onOpenReply={onOpenReply}
              onSubmitReply={onSubmitReply}
              onChanged={onChanged}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function CommentBody({
  node,
  depth,
  parentLabel,
  onChanged,
  onReply,
  replyActive,
  replyFormId,
}: {
  node: CommentNode;
  depth: number;
  parentLabel?: string;
  onChanged: () => void;
  onReply: () => void;
  replyActive: boolean;
  replyFormId: string;
}) {
  const [editing, setEditing] = useState(false);
  const [pw, setPw] = useState("");
  const [editContent, setEditContent] = useState(node.content);
  const [feedback, setFeedback] = useState<string | null>(null);
  const author = commentAuthorLabel(node);
  const isReply = depth > 0;
  const canReply = depth < MAX_REPLY_DEPTH;

  useEffect(() => {
    if (!editing) setEditContent(node.content);
  }, [node.content, editing]);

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

  const authorId = `comment-author-${node.id}`;
  const editContentId = useId();
  const editPwId = useId();

  return (
    <article
      className={isReply ? styles.replyArticle : styles.rootArticle}
      aria-labelledby={authorId}
      data-depth={depth}
    >
      <header className={styles.commentMeta}>
        <div className={styles.commentAuthorRow}>
          {isReply && parentLabel ? (
            <span
              className={styles.mention}
              title={`${parentLabel}님에게 답글`}
            >
              @{parentLabel}
            </span>
          ) : null}
          <strong
            id={authorId}
            className={node.is_admin ? styles.authorAdmin : undefined}
          >
            {author}
          </strong>
        </div>
        <time dateTime={node.created_at}>
          {formatDateTime(node.created_at)}
        </time>
      </header>
      {editing ? (
        <div className={styles.editBox}>
          <label className={styles.field} htmlFor={editContentId}>
            수정 내용
            <textarea
              id={editContentId}
              className={styles.textarea}
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              rows={3}
              maxLength={5000}
            />
          </label>
          <label className={styles.field} htmlFor={editPwId}>
            비밀번호 확인
            <input
              id={editPwId}
              className={styles.input}
              type="password"
              autoComplete="current-password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
            />
          </label>
          <div className={styles.editActions}>
            <button
              type="button"
              className={styles.smallBtnPrimary}
              onClick={() => void saveEdit()}
            >
              저장
            </button>
            <button
              type="button"
              className={styles.smallBtn}
              onClick={() => {
                setEditing(false);
                setPw("");
                setEditContent(node.content);
                setFeedback(null);
              }}
            >
              취소
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.commentBody}>{node.content}</div>
      )}
      {!editing ? (
        <div className={styles.actions}>
          {canReply ? (
            <button
              type="button"
              className={
                replyActive
                  ? `${styles.actionBtn} ${styles.actionBtnActive}`
                  : styles.actionBtn
              }
              onClick={onReply}
              aria-expanded={replyActive}
              aria-controls={replyFormId}
            >
              {replyActive ? "답글 닫기" : "답글"}
            </button>
          ) : null}
          {!node.is_admin ? (
            <button
              type="button"
              className={styles.actionBtn}
              onClick={() => setEditing(true)}
            >
              수정
            </button>
          ) : null}
        </div>
      ) : null}
      {feedback ? (
        <p className={styles.feedback} role="status">
          {feedback}
        </p>
      ) : null}
    </article>
  );
}
