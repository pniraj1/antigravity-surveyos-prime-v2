export interface BillTo { office: string; address: string; gstin: string }

export type InvoiceAmounts = { taxable: number; cgst: number; sgst: number; igst: number; total: number };

export interface InvoiceHistoryEntry { by: string; at: string; what: string }

export interface InvoiceDoc {
  id: string;
  number: string;
  date: string; // IST YYYY-MM-DD
  claimId: string;
  claimKind: 'motor' | 'nonMotor';
  claimLabel: string;
  insurer: string;
  billTo: BillTo;
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  status: 'issued' | 'cancelled';
  cancelReason?: string;
  issuedBy: string;
  history: InvoiceHistoryEntry[];
}

export type InvoiceDraft = Omit<InvoiceDoc, 'id' | 'number' | 'status' | 'history' | 'cancelReason'>;
