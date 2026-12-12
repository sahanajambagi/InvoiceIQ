import { ArrowRight, CheckCircle2, FilePlus2, FileSpreadsheet, AlertOctagon, AlertTriangle } from 'lucide-react';
import type { InvoiceRecord } from '../../shared/types.ts';
import { formatMoney, formatTimestamp } from '../utils/formatters.ts';
import { StatusIndicator } from './StatusIndicator.tsx';

interface DashboardViewProps {
  records: InvoiceRecord[];
  onStartExtract: () => void;
  onOpenRecord: (record: InvoiceRecord) => void;
  onNavigateHistory: () => void;
  onNavigateSamples: () => void;
}

export function DashboardView({
  records,
  onStartExtract,
  onOpenRecord,
  onNavigateHistory,
  onNavigateSamples,
}: DashboardViewProps) {
  const totalProcessed = records.length;
  const validatedCount = records.filter((r) => r.validation.validation_status === 'valid').length;
  const mismatchCount = records.filter((r) => r.validation.validation_status === 'mismatch').length;
  const manualReviewCount = records.filter((r) => r.validation.validation_status === 'needs_review').length;

  const recentRecords = records.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Header summary strip */}
      <div className="bg-[#0B1F3A] text-white rounded-xl p-6 md:p-7 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="text-xl md:text-2xl font-semibold tracking-tight text-balance">
            Invoice & Receipt Intelligence Overview
          </h2>
          <p className="text-sm text-blue-100/90 leading-relaxed">
            Upload PDFs, scanned receipts, or raw invoice text to extract structured JSON, verify line-item arithmetic, catch total discrepancies, and export verified CSV ledgers.
          </p>
        </div>
        <div className="shrink-0">
          <button
            type="button"
            onClick={onStartExtract}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white text-[#0B1F3A] font-semibold text-sm hover:bg-blue-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>Extract New Invoice</span>
          </button>
        </div>
      </div>

      {/* 4-column real KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Invoices Processed</span>
            <FileSpreadsheet className="w-4 h-4 text-[#132B4F]" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-[#0B1F3A] tabular-nums font-display">
            {totalProcessed}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {totalProcessed === 0 ? 'No invoices processed yet' : 'Based on actual extracted records'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Successfully Validated</span>
            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-[#16A34A] tabular-nums font-display">
            {validatedCount}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            All math & required fields passed
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Invoices with Mismatches</span>
            <AlertOctagon className="w-4 h-4 text-[#DC2626]" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-[#DC2626] tabular-nums font-display">
            {mismatchCount}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Arithmetic or date format errors detected
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Requiring Manual Review</span>
            <AlertTriangle className="w-4 h-4 text-[#D97706]" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-[#D97706] tabular-nums font-display">
            {manualReviewCount}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Missing fields or low confidence flags
          </p>
        </div>
      </div>

      {/* Recent Invoice Activity */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#0B1F3A]">Recent Invoice Activity</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Select any record to review side-by-side, edit fields, revalidate, or export CSV.
            </p>
          </div>
          {records.length > 0 && (
            <button
              type="button"
              onClick={onNavigateHistory}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#132B4F] hover:text-blue-700 whitespace-nowrap cursor-pointer"
            >
              <span>View All History</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {recentRecords.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm font-medium text-slate-800">
              No invoices have been extracted in this workspace yet.
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Upload a PDF or image invoice, paste raw invoice text, or run extraction on one of the 15 sample test invoices to see real analytics here.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onStartExtract}
                className="px-4 py-2 rounded-lg bg-[#132B4F] text-white text-xs font-semibold hover:bg-[#0B1F3A] transition-colors cursor-pointer"
              >
                Extract New Invoice
              </button>
              <button
                type="button"
                onClick={onNavigateSamples}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Browse 15 Sample Invoices
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Vendor</th>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Invoice Date</th>
                  <th className="py-3 px-4 text-right">Grand Total</th>
                  <th className="py-3 px-4">Validation Status</th>
                  <th className="py-3 px-6 text-right">Processed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {recentRecords.map((rec) => (
                  <tr
                    key={rec.id}
                    onClick={() => onOpenRecord(rec)}
                    className="hover:bg-blue-50/40 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-6 font-medium text-slate-900">
                      <div>{rec.current_data.vendor_name ?? 'Unknown Vendor'}</div>
                      <div className="text-xs text-slate-500 font-normal flex items-center gap-1.5 mt-0.5">
                        <span>{rec.filename}</span>
                        {rec.is_edited && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-blue-700">Edited</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums">
                      {rec.current_data.invoice_number ?? '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums">
                      {rec.current_data.invoice_date ?? '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {formatMoney(rec.current_data.grand_total, rec.current_data.currency)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator status={rec.validation.validation_status} compact />
                    </td>
                    <td className="py-3 px-6 text-right text-xs text-slate-500 whitespace-nowrap">
                      {formatTimestamp(rec.updated_at)}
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
