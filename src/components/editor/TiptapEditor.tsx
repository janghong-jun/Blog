"use client";

import { useEffect, useRef, useState } from "react";
import { BubbleMenu, EditorContent, useEditor, type Editor } from "@tiptap/react";
import { CODE_LANGUAGES, createEditorExtensions } from "@/components/editor/extensions";
import { looksLikeMarkdown, markdownToHtml } from "@/lib/utils/markdown";
import { uploadMedia } from "@/features/posts/admin";
import proseStyles from "@/components/editor/TiptapRenderer.module.scss";
import styles from "./TiptapEditor.module.scss";

interface TiptapEditorProps {
  html: string;
  onChangeHtml: (html: string) => void;
  onUploadError?: (message: string) => void;
}

export function TiptapEditor({ html, onChangeHtml, onUploadError }: TiptapEditorProps) {
  const editorRef = useRef<Editor | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: createEditorExtensions({ placeholder: "본문을 작성하세요. 마크다운을 붙여 넣을 수도 있습니다." }),
    content: html || "<p></p>",
    onUpdate: ({ editor: ed }) => onChangeHtml(ed.getHTML()),
    editorProps: {
      attributes: { class: `${proseStyles.prose} ${styles.prose}` },
      handlePaste: (_view, event) => {
        const clipHtml = event.clipboardData?.getData("text/html");
        const text = event.clipboardData?.getData("text/plain") ?? "";
        if (clipHtml || !looksLikeMarkdown(text)) return false;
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
    const current = editor.getHTML();
    const next = html || "<p></p>";
    if (current !== next && !editor.isFocused) {
      editor.commands.setContent(next, false);
    }
  }, [editor, html]);

  if (!editor) return <p className={styles.loading}>에디터를 불러오는 중…</p>;

  return (
    <div className={styles.wrap}>
      <Toolbar
        editor={editor}
        showAdvanced={showAdvanced}
        onToggleAdvanced={() => setShowAdvanced((v) => !v)}
        onPickImage={() => fileRef.current?.click()}
      />
      {editor && (
        <BubbleMenu editor={editor} tippyOptions={{ duration: 120 }} className={styles.bubble}>
          <ToolbarButton
            label="굵게"
            title="굵게 (Ctrl+B)"
            active={editor.isActive("bold")}
            onClick={() => editor.chain().focus().toggleBold().run()}
          />
          <ToolbarButton
            label="기울임"
            title="기울임 (Ctrl+I)"
            active={editor.isActive("italic")}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          />
          <ToolbarButton
            label="링크"
            title="링크"
            active={editor.isActive("link")}
            onClick={() => promptLink(editor)}
          />
        </BubbleMenu>
      )}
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
            const alt = window.prompt("대체 텍스트 (접근성)", file.name) ?? file.name;
            editor
              .chain()
              .focus()
              .setImage({ src: result.url, alt })
              .updateAttributes("image", { width: "100%", align: "center" })
              .run();
          });
        }}
      />
      <EditorContent editor={editor} className={styles.editorSurface} />
      <p className={styles.hint}>
        <kbd>Ctrl</kbd>+<kbd>B</kbd> 굵게 · <kbd>Ctrl</kbd>+<kbd>Z</kbd> 실행 취소 · 이미지는 툴바에서 추가
      </p>
    </div>
  );
}

function promptLink(editor: Editor) {
  const previous = editor.getAttributes("link").href as string | undefined;
  const url = window.prompt("링크 URL", previous ?? "https://");
  if (url === null) return;
  if (url.trim() === "") {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    return;
  }
  editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
}

function Toolbar({
  editor,
  showAdvanced,
  onToggleAdvanced,
  onPickImage,
}: {
  editor: Editor;
  showAdvanced: boolean;
  onToggleAdvanced: () => void;
  onPickImage: () => void;
}) {
  return (
    <div className={styles.toolbar} role="toolbar" aria-label="서식">
      <div className={styles.group}>
        <ToolbarButton
          label="제목2"
          active={editor.isActive("heading", { level: 2 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        />
        <ToolbarButton
          label="제목3"
          active={editor.isActive("heading", { level: 3 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        />
      </div>
      <span className={styles.sep} aria-hidden />
      <ToolbarButton label="굵게" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()} />
      <ToolbarButton label="기울임" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()} />
      <ToolbarButton label="밑줄" active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()} />
      <span className={styles.sep} aria-hidden />
      <ToolbarButton label="목록" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()} />
      <ToolbarButton label="번호" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
      <ToolbarButton label="체크" active={editor.isActive("taskList")} onClick={() => editor.chain().focus().toggleTaskList().run()} />
      <span className={styles.sep} aria-hidden />
      <ToolbarButton label="인용" active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()} />
      <ToolbarButton label="코드" active={editor.isActive("codeBlock")} onClick={() => editor.chain().focus().toggleCodeBlock().run()} />
      <ToolbarButton label="구분선" onClick={() => editor.chain().focus().setHorizontalRule().run()} />
      <span className={styles.sep} aria-hidden />
      <ToolbarButton label="링크" active={editor.isActive("link")} onClick={() => promptLink(editor)} />
      <ToolbarButton label="이미지" onClick={onPickImage} />
      <span className={styles.sep} aria-hidden />
      <ToolbarButton label="실행 취소" onClick={() => editor.chain().focus().undo().run()} />
      <ToolbarButton label="다시" onClick={() => editor.chain().focus().redo().run()} />
      <button type="button" className={styles.moreToggle} onClick={onToggleAdvanced} aria-expanded={showAdvanced}>
        {showAdvanced ? "간단히" : "더보기"}
      </button>
      {showAdvanced ? (
        <div className={styles.advancedRow}>
          <ToolbarButton label="제목1" active={editor.isActive("heading", { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} />
          <ToolbarButton label="취소선" active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()} />
          <ToolbarButton label="형광" active={editor.isActive("highlight")} onClick={() => editor.chain().focus().toggleHighlight({ color: "#fde68a" }).run()} />
          <label className={styles.color}>
            글자색
            <input
              type="color"
              aria-label="글자 색상"
              onChange={(event) => editor.chain().focus().setColor(event.target.value).run()}
            />
          </label>
          <ToolbarButton label="왼쪽" active={editor.isActive({ textAlign: "left" })} onClick={() => editor.chain().focus().setTextAlign("left").run()} />
          <ToolbarButton label="가운데" active={editor.isActive({ textAlign: "center" })} onClick={() => editor.chain().focus().setTextAlign("center").run()} />
          <ToolbarButton label="오른쪽" active={editor.isActive({ textAlign: "right" })} onClick={() => editor.chain().focus().setTextAlign("right").run()} />
          <ToolbarButton label="표" onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
          <label className={styles.lang}>
            코드 언어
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
        </div>
      ) : null}
    </div>
  );
}

function ToolbarButton({
  label,
  title,
  onClick,
  active,
}: {
  label: string;
  title?: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      className={active ? `${styles.toolBtn} ${styles.toolBtnActive}` : styles.toolBtn}
      onClick={onClick}
      aria-pressed={active}
      title={title ?? label}
    >
      {label}
    </button>
  );
}