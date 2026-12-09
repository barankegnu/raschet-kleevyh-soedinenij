// Markdown (подмножество: # ## ###, абзацы, - списки, | таблицы |, **жирный**) → .docx
// Вёрстка под русский текстовый документ: A4, Times New Roman 14, интервал 1,5, поля 3/1,5/2/2 см.
const fs = require("fs");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, BorderStyle,
  ShadingType, AlignmentType, LineRuleType, PageNumber, Footer, HeadingLevel, LevelFormat, VerticalAlign,
} = require("docx");

const SRC = process.argv[2] || "Доклад.md";
const OUT = process.argv[3] || "Доклад.docx";
const BODY = 28;              // полупункты (14 pt)
const CONTENT = 11906 - 1701 - 850; // ширина текста в DXA (A4 минус поля)
const SP = { line: 360, lineRule: LineRuleType.AUTO }; // 1,5 интервала

const runs = (text, extra = {}) =>
  text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part) =>
    part.startsWith("**") && part.length > 4
      ? new TextRun({ text: part.slice(2, -2), bold: true, ...extra })
      : new TextRun({ text: part.replace(/\*\*/g, ""), ...extra }));

const para = (text, opt = {}) => new Paragraph({
  children: runs(text), alignment: AlignmentType.JUSTIFIED,
  spacing: { ...SP, after: 120 }, indent: { firstLine: 794 }, ...opt,
});

const heading = (text, lvl) => new Paragraph({
  children: runs(text, { bold: true, size: lvl === 1 ? 34 : lvl === 2 ? 30 : 28 }),
  heading: lvl === 1 ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2,
  alignment: lvl === 1 ? AlignmentType.CENTER : AlignmentType.LEFT,
  spacing: { before: lvl === 1 ? 0 : 240, after: 120, ...SP }, keepNext: true,
});

const bullet = (text) => new Paragraph({
  children: runs(text), numbering: { reference: "bullets", level: 0 },
  alignment: AlignmentType.JUSTIFIED, spacing: { ...SP, after: 60 },
});

const rule = () => new Paragraph({
  children: [new TextRun({ text: "" })],
  border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "999999", space: 6 } },
  spacing: { before: 120, after: 240 },
});

// колонки: ширина пропорциональна максимальной длине ячейки (в пределах 12–45 %)
function table(rowsRaw) {
  const rows = rowsRaw.map((r) => r.replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
  const head = rows[0];
  const sep = rows[1] && rows[1].length > 1 && rows[1].every((c) => /^:?-{2,}:?$/.test(c));
  const body = rows.slice(sep ? 2 : 1);
  const w = head.map((_, i) => Math.max(...rows.map((r) => (r[i] || "").length), 6));
  const sum = w.reduce((a, b) => a + b, 0);
  const colW = w.map((x) => Math.max(0.12, Math.min(0.45, x / sum)));
  const norm = colW.reduce((a, b) => a + b, 0);
  const widths = colW.map((x) => Math.round((x / norm) * CONTENT));
  widths[widths.length - 1] += CONTENT - widths.reduce((a, b) => a + b, 0);

  const bd = { style: BorderStyle.SINGLE, size: 4, color: "BFBFBF" };
  const borders = { top: bd, bottom: bd, left: bd, right: bd, insideHorizontal: bd, insideVertical: bd };
  const mk = (txt, i, isHead) => new TableCell({
    width: { size: widths[i], type: WidthType.DXA },
    margins: { top: 60, bottom: 60, left: 90, right: 90 },
    verticalAlign: VerticalAlign.CENTER,
    shading: isHead ? { fill: "F2F2F2", type: ShadingType.CLEAR } : undefined,
    children: [new Paragraph({ children: runs(txt, { size: 24, bold: isHead }), spacing: { after: 0 } })],
  });
  const trs = [new TableRow({ children: head.map((c, i) => mk(c, i, true)), tableHeader: true })]
    .concat(body.map((r) => new TableRow({ children: head.map((_, i) => mk(r[i] || "", i, false)) })));
  return new Table({ rows: trs, columnWidths: widths, width: { size: CONTENT, type: WidthType.DXA },
                    layout: "fixed", borders });
}

const kids = [];
let buf = [], tbuf = [];
const flushP = () => { if (buf.length) { kids.push(para(buf.join(" "))); buf = []; } };
const flushT = () => { if (tbuf.length) { kids.push(table(tbuf)); kids.push(new Paragraph({ children: [new TextRun({ text: "" })], spacing: { after: 60 } })); tbuf = []; } };

for (const raw of fs.readFileSync(SRC, "utf8").split("\n")) {
  const line = raw.trimEnd();
  const t = line.trim();
  if (t.startsWith("|")) { flushP(); tbuf.push(t); continue; }
  flushT();
  if (!t) { flushP(); continue; }
  if (/^-{3,}$/.test(t)) { flushP(); kids.push(rule()); continue; }
  if (t.startsWith("### ")) { flushP(); kids.push(heading(t.slice(4), 3)); continue; }
  if (t.startsWith("## ")) { flushP(); kids.push(heading(t.slice(3), 2)); continue; }
  if (t.startsWith("# ")) { flushP(); kids.push(heading(t.slice(2), 1)); continue; }
  if (t.startsWith("- ")) { flushP(); kids.push(bullet(t.slice(2))); continue; }
  buf.push(t);
}
flushP(); flushT();

const doc = new Document({
  creator: "barankegnu",
  title: "Расчёт клеевых соединений — текст доклада",
  numbering: { config: [{ reference: "bullets", levels: [
    { level: 0, format: LevelFormat.BULLET, text: "—", alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 794, hanging: 354 } } } }] }] },
  styles: {
    default: {
      document: { run: { font: "Times New Roman", size: BODY } },
      heading1: { run: { font: "Times New Roman", size: 34, bold: true, color: "000000" },
                  paragraph: { spacing: { before: 0, after: 120 }, keepNext: true } },
      heading2: { run: { font: "Times New Roman", size: 30, bold: true, color: "000000" },
                  paragraph: { spacing: { before: 240, after: 120 }, keepNext: true } },
      heading3: { run: { font: "Times New Roman", size: 28, bold: true, italics: true, color: "000000" },
                  paragraph: { spacing: { before: 200, after: 100 }, keepNext: true } },
    },
  },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 },
                           margin: { top: 1134, bottom: 1134, left: 1701, right: 850 } } },
    footers: { default: new Footer({ children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: [PageNumber.CURRENT], size: 24 })] })] }) },
    children: kids,
  }],
});

Packer.toBuffer(doc).then((b) => { fs.writeFileSync(OUT, b);
  console.log(OUT + ": " + b.length + " байт, объектов верхнего уровня: " + kids.length); });
