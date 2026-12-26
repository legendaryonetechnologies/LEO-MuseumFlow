import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ExportColumn<T> {
  header: string;
  accessor: (row: T) => string | number;
}

export function exportToCsv<T>(filename: string, rows: T[], columns: ExportColumn<T>[]): void {
  const header = columns.map((c) => `"${c.header.replace(/"/g, '""')}"`).join(',');
  const body = rows.map((row) =>
    columns
      .map((c) => {
        const val = c.accessor(row);
        const str = val === null || val === undefined ? '' : String(val);
        return `"${str.replace(/"/g, '""')}"`;
      })
      .join(',')
  );
  const csv = [header, ...body].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportToExcel<T>(
  filename: string,
  sheetName: string,
  rows: T[],
  columns: ExportColumn<T>[]
): void {
  const data = rows.map((row) => {
    const obj: Record<string, string | number> = {};
    for (const c of columns) {
      obj[c.header] = c.accessor(row);
    }
    return obj;
  });
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportToPdf<T>(
  filename: string,
  title: string,
  subtitle: string,
  orgName: string,
  rows: T[],
  columns: ExportColumn<T>[]
): void {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });
  doc.setFillColor(23, 21, 18);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 24, 'F');
  doc.setTextColor(244, 240, 232);
  doc.setFontSize(14);
  doc.text(`LEO MuseumFlow — ${title}`, 14, 11);
  doc.setFontSize(8.5);
  doc.setTextColor(216, 169, 106);
  doc.text(`DEMO EXPORT · ${orgName} · Powered by Legendary One`, 14, 18);

  doc.setTextColor(83, 76, 67);
  doc.setFontSize(9);
  doc.text(subtitle, 14, 32);

  autoTable(doc, {
    startY: 37,
    head: [columns.map((c) => c.header)],
    body: rows.map((row) => columns.map((c) => String(c.accessor(row) ?? ''))),
    styles: { fontSize: 8, cellPadding: 2.5, textColor: [23, 21, 18] },
    headStyles: { fillColor: [140, 88, 37], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [251, 249, 245] },
    didDrawPage: (data) => {
      const h = doc.internal.pageSize.getHeight();
      doc.setFontSize(7.5);
      doc.setTextColor(138, 129, 116);
      doc.text(
        `DEMO RECORD — Not an official certification or financial statement | Page ${data.pageNumber}`,
        14,
        h - 8
      );
    },
  });

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.json') ? filename : `${filename}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
