export type PostStatus = "draft" | "published" | "private";
export type CommentStatus = "pending" | "approved" | "hidden" | "deleted" | "rejected";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Profile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  is_admin: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  created_at: string;
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
  created_at: string;
}

export interface Post {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: Json;
  thumbnail_url: string | null;
  category_id: string | null;
  status: PostStatus;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  view_count: number;
  is_featured: boolean;
}

export interface CommentRow {
  id: string;
  post_id: string;
  parent_id: string | null;
  nickname: string;
  password_hash: string;
  content: string;
  is_admin: boolean;
  status: CommentStatus;
  is_private: boolean;
  created_at: string;
  updated_at: string;
}

export interface CommentPublic {
  id: string;
  post_id: string;
  parent_id: string | null;
  nickname: string;
  content: string;
  is_admin: boolean;
  status: CommentStatus;
  created_at: string;
  updated_at: string;
}

export interface PostWithRelations extends Post {
  category?: Category | null;
  tags?: Tag[];
}

type TableDef<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      profiles: TableDef<Profile>;
      categories: TableDef<Category>;
      tags: TableDef<Tag>;
      posts: TableDef<Post>;
      post_tags: TableDef<{ post_id: string; tag_id: string }>;
      comments: TableDef<CommentRow>;
      comment_reports: TableDef<
        { id: string; comment_id: string; reason: string; created_at: string },
        { comment_id: string; reason: string },
        never
      >;
    };
    Views: {
      comments_public: { Row: CommentPublic; Relationships: [] };
    };
    Functions: {
      create_guest_comment: {
        Args: {
          p_post_id: string;
          p_parent_id: string | null;
          p_nickname: string;
          p_password: string;
          p_content: string;
          p_is_private?: boolean;
          p_post_slug?: string | null;
        };
        Returns: string;
      };
      create_admin_comment: {
        Args: {
          p_post_id: string;
          p_parent_id: string | null;
          p_content: string;
        };
        Returns: string;
      };
      report_comment: {
        Args: { p_comment_id: string; p_reason: string };
        Returns: string;
      };
      update_guest_comment: {
        Args: { p_comment_id: string; p_password: string; p_content: string };
        Returns: boolean;
      };
      delete_guest_comment: {
        Args: { p_comment_id: string; p_password: string };
        Returns: boolean;
      };
      increment_post_view: { Args: { p_post_id: string }; Returns: undefined };
      search_posts: {
        Args: {
          p_query: string;
          p_category_slug?: string | null;
          p_tag_slug?: string | null;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: Post[];
      };
      is_admin: { Args: Record<string, never>; Returns: boolean };
    };
    Enums: {
      post_status: PostStatus;
      comment_status: CommentStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}