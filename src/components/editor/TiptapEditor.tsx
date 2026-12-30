"use client";

import { useEffect, useRef, useState } from "react";
import { BubbleMenu, EditorContent, useEditor, type Editor } from "@tiptap/react";
import { createEditorExtensions } from "@/components/editor/extensions";
import { looksLikeMarkdown, markdownToHtml } from "@/lib/utils/markdown";
import { uploadMedia } from "@/features/posts/admin";
import proseStyles from "@/components/editor/TiptapRenderer.module.scss";
import styles from "./TiptapEditor.module.scss";

interface TiptapEditorProps {
  html: string;
  onChangeHtml: (html: string) => void;
  onUploadError?: (message: string) => void;
}

const DEFAULT_TEXT_COLOR = "#222222";
const DEFAULT_HIGHLIGHT_COLOR = "#fde68a";

export function TiptapEditor({ html, onChangeHtml, onUploadError }: TiptapEditorProps) {
  const editorRef = useRef<Editor | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: createEditorExtensions({
      placeholder: "본문을 작성하세요. 마크다운을 붙여 넣을 수도 있습니다.",
      nodeViews: true,
    }),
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
      <Toolbar editor={editor} onPickImage={() => fileRef.current?.click()} />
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

function normalizeHex(value: string): string | null {
  const raw = value.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw
      .split("")
      .map((char) => `${char}${char}`)
      .join("")
      .toLowerCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(raw)) return `#${raw.toLowerCase()}`;
  return null;
}

function Toolbar({
  editor,
  onPickImage,
}: {
  editor: Editor;
  onPickImage: () => void;
}) {
  const textColor =
    (editor.getAttributes("textStyle").color as string | undefined) ?? DEFAULT_TEXT_COLOR;
  const highlightColor =
    (editor.getAttributes("highlight").color as string | undefined) ?? DEFAULT_HIGHLIGHT_COLOR;

  return (
    <div
      className={styles.toolbar}
      role="toolbar"
      aria-label="서식"
      onMouseDown={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest("input, select, textarea")) return;
        event.preventDefault();
      }}
    >
      <div className={styles.toolbarRow}>
        <div className={styles.group}>
          <ToolbarButton
            label="제목1"
            active={editor.isActive("heading", { level: 1 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          />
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
        <ToolbarButton label="취소선" active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()} />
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
        <TableInsert editor={editor} />
      </div>
      <div className={styles.toolbarRow}>
        <ColorField
          label="글자색"
          value={textColor}
          active={Boolean(editor.getAttributes("textStyle").color)}
          onApply={(color) => editor.chain().focus().setColor(color).run()}
          onClear={() => editor.chain().focus().unsetColor().run()}
        />
        <ColorField
          label="배경색"
          value={highlightColor}
          active={editor.isActive("highlight")}
          onApply={(color) => editor.chain().focus().setHighlight({ color }).run()}
          onClear={() => editor.chain().focus().unsetHighlight().run()}
        />
        <span className={styles.sep} aria-hidden />
        <ToolbarButton label="왼쪽" active={editor.isActive({ textAlign: "left" })} onClick={() => editor.chain().focus().setTextAlign("left").run()} />
        <ToolbarButton label="가운데" active={editor.isActive({ textAlign: "center" })} onClick={() => editor.chain().focus().setTextAlign("center").run()} />
        <ToolbarButton label="오른쪽" active={editor.isActive({ textAlign: "right" })} onClick={() => editor.chain().focus().setTextAlign("right").run()} />
        <span className={styles.sep} aria-hidden />
        <ToolbarButton label="실행 취소" onClick={() => editor.chain().focus().undo().run()} />
        <ToolbarButton label="다시 실행" onClick={() => editor.chain().focus().redo().run()} />
      </div>
    </div>
  );
}

function ColorField({
  label,
  value,
  active,
  onApply,
  onClear,
}: {
  label: string;
  value: string;
  active: boolean;
  onApply: (color: string) => void;
  onClear: () => void;
}) {
  const normalized = normalizeHex(value) ?? value;
  const [draft, setDraft] = useState(normalized);

  useEffect(() => {
    setDraft(normalized);
  }, [normalized]);

  function applyDraft(next: string) {
    const hex = normalizeHex(next);
    if (!hex) {
      setDraft(normalized);
      return;
    }
    setDraft(hex);
    onApply(hex);
  }

  return (
    <div className={active ? `${styles.colorField} ${styles.colorFieldActive}` : styles.colorField}>
      <span className={styles.colorLabel}>{label}</span>
      <input
        className={styles.colorSwatch}
        type="color"
        aria-label={`${label} 선택`}
        value={normalizeHex(draft) ?? normalized}
        onChange={(event) => {
          setDraft(event.target.value);
          onApply(event.target.value);
        }}
      />
      <input
        className={styles.colorHex}
        type="text"
        inputMode="text"
        spellCheck={false}
        aria-label={`${label} 코드`}
        placeholder="#000000"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => applyDraft(draft)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            applyDraft(draft);
          }
        }}
      />
      <button type="button" className={styles.colorClear} onClick={onClear} disabled={!active}>
        해제
      </button>
    </div>
  );
}

const TABLE_GRID_SIZE = 8;
const TABLE_MAX_SIZE = 20;

function clampTableSize(value: number) {
  if (!Number.isFinite(value)) return 1;
  return Math.min(TABLE_MAX_SIZE, Math.max(1, Math.round(value)));
}

function TableInsert({ editor }: { editor: Editor }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [hoverRows, setHoverRows] = useState(3);
  const [hoverCols, setHoverCols] = useState(3);
  const [rows, setRows] = useState("3");
  const [cols, setCols] = useState("3");

  useEffect(() => {
    if (!open) return;
    function handlePointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  function insertTable(nextRows: number, nextCols: number) {
    editor
      .chain()
      .focus()
      .insertTable({
        rows: clampTableSize(nextRows),
        cols: clampTableSize(nextCols),
        withHeaderRow: true,
      })
      .run();
    setOpen(false);
  }

  return (
    <div className={styles.tableInsert} ref={rootRef}>
      <ToolbarButton
        label="표"
        title="표 삽입"
        active={open || editor.isActive("table")}
        onClick={() => setOpen((value) => !value)}
      />
      {open ? (
        <div className={styles.tablePopover} role="dialog" aria-label="표 크기 선택">
          <p className={styles.tableSizeLabel}>
            {hoverRows}행 × {hoverCols}열
          </p>
          <div
            className={styles.tableGrid}
            onMouseLeave={() => {
              setHoverRows(3);
              setHoverCols(3);
            }}
          >
            {Array.from({ length: TABLE_GRID_SIZE * TABLE_GRID_SIZE }, (_, index) => {
              const row = Math.floor(index / TABLE_GRID_SIZE) + 1;
              const col = (index % TABLE_GRID_SIZE) + 1;
              const active = row <= hoverRows && col <= hoverCols;
              return (
                <button
                  key={`${row}-${col}`}
                  type="button"
                  className={active ? `${styles.tableCell} ${styles.tableCellActive}` : styles.tableCell}
                  aria-label={`${row}행 ${col}열`}
                  onMouseEnter={() => {
                    setHoverRows(row);
                    setHoverCols(col);
                    setRows(String(row));
                    setCols(String(col));
                  }}
                  onClick={() => insertTable(row, col)}
                />
              );
            })}
          </div>
          <div className={styles.tableCustom}>
            <label>
              행
              <input
                type="number"
                min={1}
                max={TABLE_MAX_SIZE}
                value={rows}
                aria-label="표 행 수"
                onChange={(event) => setRows(event.target.value)}
              />
            </label>
            <label>
              열
              <input
                type="number"
                min={1}
                max={TABLE_MAX_SIZE}
                value={cols}
                aria-label="표 열 수"
                onChange={(event) => setCols(event.target.value)}
              />
            </label>
            <button
              type="button"
              className={styles.toolBtn}
              onClick={() => insertTable(Number(rows), Number(cols))}
            >
              삽입
            </button>
          </div>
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
