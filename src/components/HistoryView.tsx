import { useMemo, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import type { InvoiceRecord, ValidationStatus } from '../../shared/types.ts';
import { downloadInvoiceCsv } from '../utils/csvExport.ts';
import { formatMoney, formatTimestamp } from '../utils/formatters.ts';
import { StatusIndicator } from './StatusIndicator.tsx';

interface HistoryViewProps {
  records: InvoiceRecord[];
  onOpenRecord: (record: InvoiceRecord) => void;
  onDeleteRecord: (id: string) => void;
  onClearAll: () => void;
  onStartExtract: () => void;
}

export function HistoryView({
  records,
  onOpenRecord,
  onDeleteRecord,
  onClearAll,
  onStartExtract,
}: HistoryViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ValidationStatus>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      if (statusFilter !== 'all' && rec.validation.validation_status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (rec.current_data.vendor_name ?? '').toLowerCase().includes(q) ||
        (rec.current_data.invoice_number ?? '').toLowerCase().includes(q) ||
        rec.filename.toLowerCase().includes(q)
      );
    });
  }, [records, search, statusFilter]);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by vendor, invoice #, or filename..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'valid', 'mismatch', 'needs_review'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === tab
                    ? 'bg-white text-[#0B1F3A] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'all'
                  ? 'All'
                  : tab === 'valid'
                  ? 'Validated'
                  : tab === 'mismatch'
                  ? 'Mismatch'
                  : 'Needs Review'}
              </button>
            ))}
          </div>

          {records.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="px-3 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 cursor-pointer whitespace-nowrap"
            >
              Clear History
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-3">
            <p className="text-sm font-medium text-slate-800">
              {records.length === 0
                ? 'No invoice history yet'
                : 'No invoices match your search or status filter'}
            </p>
            <p className="text-xs text-slate-500">
              {records.length === 0
                ? 'Extracted invoices are stored locally in your browser session for review and CSV export.'
                : 'Try clearing the search query or switching to All.'}
            </p>
            {records.length === 0 && (
              <button
                type="button"
                onClick={onStartExtract}
                className="px-4 py-2 rounded-lg bg-[#132B4F] text-white text-xs font-semibold hover:bg-[#0B1F3A] cursor-pointer"
              >
                Extract New Invoice
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Vendor / Document</th>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Grand Total</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Updated</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((rec) => (
                  <tr key={rec.id} className="hover:bg-blue-50/35 transition-colors">
                    <td
                      onClick={() => onOpenRecord(rec)}
                      className="py-3 px-5 cursor-pointer"
                    >
                      <div className="font-medium text-slate-900">
                        {rec.current_data.vendor_name ?? 'Unknown Vendor'}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {rec.filename}
                        {rec.is_edited ? ' · Edited' : ''}
                      </div>
                    </td>
                    <td
                      onClick={() => onOpenRecord(rec)}
                      className="py-3 px-4 font-mono text-xs text-slate-700 cursor-pointer"
                    >
                      {rec.current_data.invoice_number ?? '—'}
                    </td>
                    <td
                      onClick={() => onOpenRecord(rec)}
                      className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums cursor-pointer"
                    >
                      {rec.current_data.invoice_date ?? '—'}
                    </td>
                    <td
                      onClick={() => onOpenRecord(rec)}
                      className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums cursor-pointer"
                    >
                      {formatMoney(rec.current_data.grand_total, rec.current_data.currency)}
                    </td>
                    <td
                      onClick={() => onOpenRecord(rec)}
                      className="py-3 px-4 cursor-pointer"
                    >
                      <StatusIndicator status={rec.validation.validation_status} compact />
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {formatTimestamp(rec.updated_at)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenRecord(rec)}
                          className="text-xs font-semibold text-[#132B4F] hover:underline cursor-pointer"
                        >
                          Review
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadInvoiceCsv(rec)}
                          title="Export CSV"
                          aria-label={`Export CSV for ${rec.filename}`}
                          className="p-1.5 text-slate-600 hover:text-[#132B4F] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRecord(rec.id)}
                          title="Delete record"
                          aria-label={`Delete ${rec.filename}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
