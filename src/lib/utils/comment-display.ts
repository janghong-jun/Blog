import type { CommentStatus } from "@/types/database";

/** 공개 화면에 보이는 작성자 이름 (관리자 이메일·display_name 노출 방지) */
export function commentAuthorLabel(comment: {
  nickname: string;
  is_admin: boolean;
}): string {
  return comment.is_admin ? "관리자" : comment.nickname;
}

const COMMENT_STATUS_LABEL: Record<CommentStatus, string> = {
  pending: "승인 대기",
  approved: "공개",
  hidden: "숨김",
  rejected: "반려",
  deleted: "삭제됨",
};

export function commentStatusLabel(status: CommentStatus): string {
  return COMMENT_STATUS_LABEL[status];
}