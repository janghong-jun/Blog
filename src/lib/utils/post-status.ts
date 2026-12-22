import type { PostStatus } from "@/types/database";

const POST_STATUS_LABEL: Record<PostStatus, string> = {
  draft: "미게시",
  published: "게시",
  private: "비공개",
};

export function postStatusLabel(status: PostStatus): string {
  return POST_STATUS_LABEL[status] ?? status;
}
