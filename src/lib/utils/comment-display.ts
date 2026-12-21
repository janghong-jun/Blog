/** 공개 화면에 보이는 작성자 이름 (관리자 이메일·display_name 노출 방지) */
export function commentAuthorLabel(comment: {
  nickname: string;
  is_admin: boolean;
}): string {
  return comment.is_admin ? "관리자" : comment.nickname;
}