import { generateHTML } from "@tiptap/html";
import type { JSONContent } from "@tiptap/react";
import { createEditorExtensions } from "@/components/editor/extensions";
import type { Json } from "@/types/database";

const extensions = createEditorExtensions();

export function tiptapDocToHtml(doc: Json | JSONContent): string {
  return generateHTML(doc as JSONContent, extensions);
}