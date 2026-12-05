/** מפרק markdown פשוט (מה שהמודל מחזיר): כותרות ##, רשימות -, הדגשה ** */
export type Inline = { text: string; bold: boolean };
export type Block = { kind: "h"; level: number; text: Inline[] } | { kind: "p"; text: Inline[] } | { kind: "li"; text: Inline[] };

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  const parts = s.split(/(\*\*[^*]+\*\*)/g);
  for (const p of parts) {
    if (!p) continue;
    if (/^\*\*[^*]+\*\*$/.test(p)) out.push({ text: p.slice(2, -2), bold: true });
    else out.push({ text: p.replace(/(^|\s)\*([^*\s][^*]*)\*/g, "$1$2"), bold: false });
  }
  return out;
}

export function parseMarkdown(md: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: "p", text: parseInline(para.join(" ")) });
    para = [];
  };
  for (const raw of md.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      flush();
      blocks.push({ kind: "h", level: h[1].length, text: parseInline(h[2].replace(/\*\*/g, "")) });
      continue;
    }
    const li = /^(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line);
    if (li) {
      flush();
      blocks.push({ kind: "li", text: parseInline(li[1]) });
      continue;
    }
    para.push(line);
  }
  flush();
  return blocks;
}
