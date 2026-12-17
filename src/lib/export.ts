import "server-only";

export type Cell = string | number | null | undefined;

/** CSV « ; » + BOM UTF-8 : s'ouvre directement dans Excel en français. */
export function toCsv(rows: Cell[][]) {
  const esc = (v: Cell) => {
    const s = v == null ? "" : String(v);
    return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + rows.map((r) => r.map(esc).join(";")).join("\r\n");
}

/** Classeur Excel (SpreadsheetML 2003) : plusieurs feuilles, nombres typés, en-têtes en gras. */
export function toXls(sheets: { name: string; rows: Cell[][] }[]) {
  const x = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const cell = (v: Cell, head: boolean) => {
    const style = head ? ' ss:StyleID="h"' : "";
    if (typeof v === "number" && Number.isFinite(v)) return `<Cell${style}><Data ss:Type="Number">${v}</Data></Cell>`;
    return `<Cell${style}><Data ss:Type="String">${x(v == null ? "" : String(v))}</Data></Cell>`;
  };
  const body = sheets
    .map(
      (s) =>
        `<Worksheet ss:Name="${x(s.name.slice(0, 31))}"><Table>${s.rows.map((r, i) => `<Row>${r.map((v) => cell(v, i === 0)).join("")}</Row>`).join("")}</Table></Worksheet>`
    )
    .join("");
  return (
    '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>' +
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">' +
    '<Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#E8F1FB" ss:Pattern="Solid"/></Style></Styles>' +
    body +
    "</Workbook>"
  );
}

export function fileResponse(format: "csv" | "xls", name: string, sheets: { name: string; rows: Cell[][] }[]) {
  const isXls = format === "xls";
  const content = isXls ? toXls(sheets) : toCsv(sheets.flatMap((s, i) => (i === 0 ? s.rows : [[], [s.name], ...s.rows])));
  return new Response(content, {
    headers: {
      "Content-Type": isXls ? "application/vnd.ms-excel; charset=utf-8" : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}.${isXls ? "xls" : "csv"}"`,
      "Cache-Control": "no-store",
    },
  });
}
