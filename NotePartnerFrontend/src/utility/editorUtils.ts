import { JSONContent } from "@tiptap/core";
import * as Y from "yjs";

export function plainTextToTiptapJSON(text: string): JSONContent {
  const lines = text.split("\n");
  if (lines.length === 0 || (lines.length === 1 && lines[0] === "")) {
    return { type: "doc", content: [{ type: "paragraph" }] };
  }
  return {
    type: "doc",
    content: lines.map((line) => ({
      type: "paragraph",
      content: line ? [{ type: "text", text: line }] : [],
    })),
  };
}

export function tiptapJSONToPlainText(json: JSONContent): string {
  if (!json.content) return "";
  return json.content
    .map((node) => {
      if (node.type !== "paragraph") return "";
      return (node.content || [])
        .map((child) => (child.type === "text" ? child.text || "" : ""))
        .join("");
    })
    .join("\n");
}

export function editorToPlainText(editor: { getText?: (options?: { blockSeparator?: string }) => string } | null | undefined): string {
  return editor?.getText?.({ blockSeparator: "\n" }) ?? "";
}

const CURSOR_COLORS = [
  "#e91e63",
  "#9c27b0",
  "#673ab7",
  "#3f51b5",
  "#2196f3",
  "#03a9f4",
  "#00bcd4",
  "#009688",
  "#4caf50",
  "#ff9800",
  "#ff5722",
] as const;

export function getUserColor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return CURSOR_COLORS[Math.abs(hash) % CURSOR_COLORS.length] ?? CURSOR_COLORS[0];
}

/**
 * 将纯文本写入 Yjs XmlFragment，用于协作编辑器初始化。
 * 空文本会生成一个空段落，与 TipTap 默认行为一致。
 */
export function plainTextToYjsXmlFragment(text: string, fragment: Y.XmlFragment): void {
  if (fragment.length > 0) return;
  const lines = text.split("\n");
  if (lines.length === 0 || (lines.length === 1 && lines[0] === "")) {
    fragment.insert(0, [new Y.XmlElement("paragraph")]);
    return;
  }
  const paragraphs = lines.map((line) => {
    const paragraph = new Y.XmlElement("paragraph");
    if (line) {
      paragraph.insert(0, [new Y.XmlText(line)]);
    }
    return paragraph;
  });
  fragment.insert(0, paragraphs);
}
