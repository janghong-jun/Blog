"use client";

import { useEffect, useRef } from "react";
import { useEditor, EditorContent, type Editor, type JSONContent } from "@tiptap/react";
import { CODE_LANGUAGES, createEditorExtensions } from "@/components/editor/extensions";
import { looksLikeMarkdown, markdownToHtml } from "@/lib/utils/markdown";
import { uploadMedia } from "@/features/posts/admin";
import styles from "./TiptapEditor.module.scss";

interface TiptapEditorProps {
  value: JSONContent;
  onChange: (json: JSONContent) => void;
  onUploadError?: (message: string) => void;
}

export function TiptapEditor({ value, onChange, onUploadError }: TiptapEditorProps) {
  const editorRef = useRef<Editor | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: createEditorExtensions({ placeholder: "본문을 작성하세요…" }),
    content: value,
    onUpdate: ({ editor: ed }) => onChange(ed.getJSON()),
    editorProps: {
      attributes: { class: styles.prose },
      handlePaste: (_view, event) => {
        const html = event.clipboardData?.getData("text/html");
        const text = event.clipboardData?.getData("text/plain") ?? "";
        if (html || !looksLikeMarkdown(text)) return false;
        editorRef.current?.commands.insertContent(markdownToHtml(text));
        return true;
      },
    },
    onCreate: ({ editor: ed }) => {
      editorRef.current = ed;
    },
  });

  useEffect(() => {
    if (!editor) return;
    const current = JSON.stringify(editor.getJSON());
    const next = JSON.stringify(value);
    if (current !== next && !editor.isFocused) {
      editor.commands.setContent(value, false);
    }
  }, [editor, value]);

  if (!editor) return <p className={styles.loading}>에디터를 불러오는 중…</p>;

  return (
    <div className={styles.wrap}>
      <Toolbar
        editor={editor}
        onPickImage={() => fileRef.current?.click()}
      />
      <input
        ref={fileRef}
        className={styles.hiddenFile}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          void uploadMedia(file).then((result) => {
            if (result.error || !result.url) {
              onUploadError?.(result.error ?? "이미지 업로드에 실패했습니다.");
              return;
            }
            const alt = window.prompt("대체 텍스트", file.name) ?? "";
            const caption = window.prompt("캡션 (선택)") ?? "";
            editor
              .chain()
              .focus()
              .setImage({ src: result.url, alt, caption, width: "100%", align: "center" } as {
                src: string;
                alt: string;
              })
              .run();
            editor.chain().focus().updateAttributes("image", { caption, width: "100%", align: "center" }).run();
          });
        }}
      />
      <EditorContent editor={editor} />
    </div>
  );
}

function Toolbar({
  editor,
  onPickImage,
}: {
  editor: Editor;
  onPickImage: () => void;
}) {
  function setLink() {
    const previous = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("링크 URL", previous ?? "https://");
    if (url === null) return;
    if (url.trim() === "") {
      editor.chain().focus().unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  }

  function setImageUrl() {
    const url = window.prompt("이미지 URL");
    if (!url?.trim()) return;
    const alt = window.prompt("대체 텍스트") ?? "";
    const caption = window.prompt("캡션 (선택)") ?? "";
    editor.chain().focus().setImage({ src: url.trim(), alt }).run();
    editor.chain().focus().updateAttributes("image", { caption, width: "100%", align: "center" }).run();
  }

  function editImage() {
    if (!editor.isActive("image")) return;
    const current = editor.getAttributes("image");
    const alt = window.prompt("대체 텍스트", String(current.alt ?? "")) ?? current.alt;
    const caption = window.prompt("캡션", String(current.caption ?? "")) ?? current.caption;
    const width = window.prompt("너비 (예: 100%, 480px)", String(current.width ?? "100%")) ?? current.width;
    const align = window.prompt("정렬 (left / center / right)", String(current.align ?? "center")) ?? current.align;
    editor.chain().focus().updateAttributes("image", { alt, caption, width, align }).run();
  }

  return (
    <div className={styles.toolbar} role="toolbar" aria-label="서식">
      <ToolbarButton label="H1" active={editor.isActive("heading", { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} />
      <ToolbarButton label="H2" active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} />
      <ToolbarButton label="H3" active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} />
      <ToolbarButton label="굵게" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()} />
      <ToolbarButton label="기울임" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()} />
      <ToolbarButton label="밑줄" active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()} />
      <ToolbarButton label="취소선" active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()} />
      <label className={styles.color}>
        글자색
        <input
          type="color"
          aria-label="글자 색상"
          onChange={(event) => editor.chain().focus().setColor(event.target.value).run()}
        />
      </label>
      <ToolbarButton label="형광펜" active={editor.isActive("highlight")} onClick={() => editor.chain().focus().toggleHighlight({ color: "#fde68a" }).run()} />
      <ToolbarButton label="왼쪽" active={editor.isActive({ textAlign: "left" })} onClick={() => editor.chain().focus().setTextAlign("left").run()} />
      <ToolbarButton label="가운데" active={editor.isActive({ textAlign: "center" })} onClick={() => editor.chain().focus().setTextAlign("center").run()} />
      <ToolbarButton label="오른쪽" active={editor.isActive({ textAlign: "right" })} onClick={() => editor.chain().focus().setTextAlign("right").run()} />
      <ToolbarButton label="인용" active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()} />
      <ToolbarButton label="목록" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()} />
      <ToolbarButton label="번호" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
      <ToolbarButton label="체크" active={editor.isActive("taskList")} onClick={() => editor.chain().focus().toggleTaskList().run()} />
      <ToolbarButton label="구분선" onClick={() => editor.chain().focus().setHorizontalRule().run()} />
      <ToolbarButton label="링크" active={editor.isActive("link")} onClick={setLink} />
      <ToolbarButton label="이미지" onClick={onPickImage} />
      <ToolbarButton label="이미지 URL" onClick={setImageUrl} />
      <ToolbarButton label="이미지 속성" onClick={editImage} />
      <ToolbarButton label="표" onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
      <ToolbarButton label="코드" active={editor.isActive("codeBlock")} onClick={() => editor.chain().focus().toggleCodeBlock().run()} />
      <label className={styles.lang}>
        언어
        <select
          aria-label="코드 언어"
          value={(editor.getAttributes("codeBlock").language as string | undefined) ?? "plaintext"}
          onChange={(event) =>
            editor.chain().focus().updateAttributes("codeBlock", { language: event.target.value }).run()
          }
        >
          {CODE_LANGUAGES.map((lang) => (
            <option key={lang} value={lang}>
              {lang}
            </option>
          ))}
        </select>
      </label>
      <ToolbarButton label="실행 취소" onClick={() => editor.chain().focus().undo().run()} />
      <ToolbarButton label="다시 실행" onClick={() => editor.chain().focus().redo().run()} />
    </div>
  );
}

function ToolbarButton({
  label,
  onClick,
  active,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      className={active ? styles.activeBtn : undefined}
      onClick={onClick}
      aria-pressed={active}
    >
      {label}
    </button>
  );
}
