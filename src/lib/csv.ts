function escapeCsv(value: string | number | null | undefined): string {
  const s = value == null ? "" : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function escapeXml(value: string): string {
  const map: Record<string, string> = {
    "&": "\u0026amp;",
    "<": "\u0026lt;",
    ">": "\u0026gt;",
    '"': "\u0026quot;",
  };
  return value.replace(/[&<>"]/g, (ch) => map[ch] ?? ch);
}

function triggerDownload(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadExcel(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
) {
  const cellXml = (value: string | number | null | undefined, header = false) => {
    const style = header ? ' ss:StyleID="hdr"' : "";
    if (value == null || value === "") return `<Cell${style}/>`;
    if (typeof value === "number" && Number.isFinite(value)) {
      return `<Cell${style}><Data ss:Type="Number">${value}</Data></Cell>`;
    }
    return `<Cell${style}><Data ss:Type="String">${escapeXml(String(value))}</Data></Cell>`;
  };
  const headerRow = `<Row>${headers.map((h) => cellXml(h, true)).join("")}</Row>`;
  const body = rows.map((row) => `<Row>${row.map((c) => cellXml(c)).join("")}</Row>`).join("");
  const name = escapeXml((sheetName || "Sheet1").slice(0, 31));
  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="hdr"><Font ss:Bold="1"/></Style>
 </Styles>
 <Worksheet ss:Name="${name}">
  <Table>
   ${headerRow}
   ${body}
  </Table>
 </Worksheet>
</Workbook>`;
  const blob = new Blob([xml], { type: "application/vnd.ms-excel" });
  const base = filename.replace(/\.(csv|xls|xlsx)$/i, "");
  triggerDownload(`${base}.xls`, blob);
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
) {
  const lines = [headers, ...rows].map((row) => row.map(escapeCsv).join(","));
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  triggerDownload(filename.endsWith(".csv") ? filename : `${filename}.csv`, blob);
}
