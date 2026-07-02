import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import type { Response } from "express";

export interface Column {
  header: string;
  key: string;
  width?: number;
}

export function toCsv(columns: Column[], rows: Record<string, unknown>[]): string {
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = columns.map((c) => esc(c.header)).join(",");
  const body = rows.map((r) => columns.map((c) => esc(r[c.key])).join(",")).join("\n");
  return `${head}\n${body}`;
}

export interface Sheet {
  name: string;
  columns: Column[];
  rows: Record<string, unknown>[];
}

function addSheet(wb: ExcelJS.Workbook, sheet: Sheet) {
  const ws = wb.addWorksheet(sheet.name.slice(0, 31)); // Excel sheet name max 31 chars
  ws.columns = sheet.columns.map((c) => ({ header: c.header, key: c.key, width: c.width ?? 18 }));
  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF6366F1" } };
  header.alignment = { vertical: "middle" };
  sheet.rows.forEach((r) => ws.addRow(r));
  if (sheet.columns.length) ws.autoFilter = { from: "A1", to: { row: 1, column: sheet.columns.length } };
  ws.views = [{ state: "frozen", ySplit: 1 }];
}

/** Builds a workbook from one or more sheets. */
export function buildWorkbook(sheets: Sheet[]): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Coaching CRM";
  wb.created = new Date();
  sheets.forEach((s) => addSheet(wb, s));
  return wb;
}

export async function streamWorkbook(res: Response, filename: string, wb: ExcelJS.Workbook) {
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}.xlsx"`);
  await wb.xlsx.write(res);
  res.end();
}

export async function streamExcel(
  res: Response,
  filename: string,
  columns: Column[],
  rows: Record<string, unknown>[],
  sheetName = "Data"
) {
  const wb = buildWorkbook([{ name: sheetName, columns, rows }]);
  await streamWorkbook(res, filename, wb);
}

export function streamPdf(
  res: Response,
  filename: string,
  title: string,
  columns: Column[],
  rows: Record<string, unknown>[],
  meta?: { institute?: string; subtitle?: string }
) {
  const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 36 });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}.pdf"`);
  doc.pipe(res);

  doc.fontSize(18).fillColor("#111827").text(meta?.institute ?? "Coaching CRM", { continued: false });
  doc.moveDown(0.2);
  doc.fontSize(14).fillColor("#374151").text(title);
  if (meta?.subtitle) doc.fontSize(9).fillColor("#6b7280").text(meta.subtitle);
  doc.fontSize(8).fillColor("#9ca3af").text(`Generated: ${new Date().toLocaleString("en-IN")}`);
  doc.moveDown(0.6);

  const pageWidth = doc.page.width - 72;
  const colWidth = pageWidth / columns.length;
  const startX = doc.page.margins.left;
  let y = doc.y;

  const drawRow = (cells: string[], opts: { bold?: boolean; fill?: string } = {}) => {
    if (y > doc.page.height - 50) {
      doc.addPage();
      y = doc.page.margins.top;
    }
    if (opts.fill) doc.rect(startX, y - 2, pageWidth, 16).fill(opts.fill);
    doc.fillColor(opts.bold ? "#ffffff" : "#111827").fontSize(8);
    if (opts.bold) doc.font("Helvetica-Bold");
    else doc.font("Helvetica");
    cells.forEach((c, i) => {
      doc.text(c, startX + i * colWidth + 3, y, { width: colWidth - 6, ellipsis: true, lineBreak: false });
    });
    y += 16;
  };

  drawRow(columns.map((c) => c.header), { bold: true, fill: "#6366f1" });
  rows.forEach((r, idx) => {
    drawRow(
      columns.map((c) => {
        const v = r[c.key];
        return v === null || v === undefined ? "" : String(v);
      }),
      { fill: idx % 2 === 0 ? "#f3f4f6" : undefined }
    );
  });

  doc.end();
}
