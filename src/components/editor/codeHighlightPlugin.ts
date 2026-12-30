import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { isHighlightWhitespace, splitHighlightText } from "@/lib/content/highlight";

type HighlightNode = {
  value?: string;
  children?: HighlightNode[];
  properties?: { className?: string[] };
};

type LowlightLike = {
  highlight: (language: string, value: string) => { value?: HighlightNode[]; children?: HighlightNode[] };
  highlightAuto: (value: string) => { value?: HighlightNode[]; children?: HighlightNode[] };
  listLanguages: () => string[];
  registered?: (aliasOrLanguage: string) => boolean;
};

export const codeHighlightPluginKey = new PluginKey("codeHighlight");

function findChildren(doc: ProseMirrorNode, predicate: (node: ProseMirrorNode) => boolean) {
  const matches: { node: ProseMirrorNode; pos: number }[] = [];
  doc.descendants((node, pos) => {
    if (predicate(node)) matches.push({ node, pos });
  });
  return matches;
}

function parseNodes(nodes: HighlightNode[], className: string[] = []): { text: string; classes: string[] }[] {
  return nodes
    .map((node) => {
      const classes = [...className, ...(node.properties?.className ?? [])];
      if (node.children) return parseNodes(node.children, classes);
      return { text: node.value ?? "", classes };
    })
    .flat();
}

function getHighlightNodes(result: { value?: HighlightNode[]; children?: HighlightNode[] }) {
  return result.value || result.children || [];
}

function getDecorations({
  doc,
  name,
  lowlight,
  defaultLanguage,
}: {
  doc: ProseMirrorNode;
  name: string;
  lowlight: LowlightLike;
  defaultLanguage: string | null | undefined;
}) {
  const decorations: Decoration[] = [];
  findChildren(doc, (node) => node.type.name === name).forEach((block) => {
    let from = block.pos + 1;
    const language = (block.node.attrs.language as string | null) || defaultLanguage;
    const languages = lowlight.listLanguages();
    const canHighlight = Boolean(
      language && (languages.includes(language) || lowlight.registered?.(language)),
    );
    const nodes = canHighlight && language
      ? getHighlightNodes(lowlight.highlight(language, block.node.textContent))
      : getHighlightNodes(lowlight.highlightAuto(block.node.textContent));

    parseNodes(nodes).forEach((node) => {
      splitHighlightText(node.text).forEach((part) => {
        const to = from + part.length;
        if (node.classes.length && !isHighlightWhitespace(part)) {
          decorations.push(
            Decoration.inline(from, to, {
              class: node.classes.join(" "),
            }),
          );
        }
        from = to;
      });
    });
  });
  return DecorationSet.create(doc, decorations);
}

export function createCodeHighlightPlugin({
  name,
  lowlight,
  defaultLanguage,
}: {
  name: string;
  lowlight: LowlightLike;
  defaultLanguage: string | null | undefined;
}) {
  return new Plugin({
    key: codeHighlightPluginKey,
    state: {
      init: (_, { doc }) => getDecorations({ doc, name, lowlight, defaultLanguage }),
      apply: (transaction, decorationSet, oldState, newState) => {
        const oldNodeName = oldState.selection.$head.parent.type.name;
        const newNodeName = newState.selection.$head.parent.type.name;
        const oldNodes = findChildren(oldState.doc, (node) => node.type.name === name);
        const newNodes = findChildren(newState.doc, (node) => node.type.name === name);
        if (
          transaction.docChanged &&
          ([oldNodeName, newNodeName].includes(name) ||
            newNodes.length !== oldNodes.length ||
            transaction.steps.some((step) => {
              const from = "from" in step ? Number(step.from) : undefined;
              const to = "to" in step ? Number(step.to) : undefined;
              return (
                from !== undefined &&
                to !== undefined &&
                oldNodes.some((node) => node.pos >= from && node.pos + node.node.nodeSize <= to)
              );
            }))
        ) {
          return getDecorations({
            doc: transaction.doc,
            name,
            lowlight,
            defaultLanguage,
          });
        }
        return decorationSet.map(transaction.mapping, transaction.doc);
      },
    },
    props: {
      decorations(state) {
        return codeHighlightPluginKey.getState(state);
      },
    },
  });
}
