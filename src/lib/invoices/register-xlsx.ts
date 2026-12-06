import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import type { InvoiceDoc } from '@/types/invoice';

export const REGISTER_COLUMNS = ['Invoice No', 'Date', 'Insurer', 'Bill-to GSTIN', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total', 'Status', 'Cancel reason'];

/** YYYY-MM-DD -> DD/MM/YYYY */
export const ddmmyyyy = (d: string): string => d.split('-').reverse().join('/');

export function registerRows(list: InvoiceDoc[]): (string | number)[][] {
  return list.map((i) => [
    i.number, ddmmyyyy(i.date), i.insurer, i.billTo.gstin,
    i.taxable, i.cgst, i.sgst, i.igst, i.total, i.status, i.cancelReason ?? '',
  ]);
}

/** Browser only. Downloads `Invoices_FY{fyLabel}.xlsx`. */
export async function downloadInvoiceRegister(list: InvoiceDoc[], fyLabel: string): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Invoices');
  ws.addRow(REGISTER_COLUMNS).font = { bold: true };
  for (const r of registerRows(list)) ws.addRow(r);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  saveAs(blob, `Invoices_FY${fyLabel}.xlsx`);
}
