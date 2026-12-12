import { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  FilePlus2,
  Files,
  History,
  LayoutDashboard,
  Menu,
  X,
} from 'lucide-react';
import type { EvaluationSummary, InvoiceRecord } from '../shared/types.ts';
import { AboutView } from './components/AboutView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { EvaluationView } from './components/EvaluationView.tsx';
import { ExtractAndReviewView } from './components/ExtractAndReviewView.tsx';
import { HistoryView } from './components/HistoryView.tsx';
import { SamplesView } from './components/SamplesView.tsx';
import {
  loadEvaluationSummary,
  loadInvoiceHistory,
  saveEvaluationSummary,
  saveInvoiceHistory,
} from './utils/storage.ts';

type NavTab = 'dashboard' | 'extract' | 'history' | 'samples' | 'evaluation' | 'about';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'extract', label: 'Extract Invoice', icon: FilePlus2 },
  { id: 'history', label: 'Invoice History', icon: History },
  { id: 'samples', label: 'Sample Invoices', icon: Files },
  { id: 'evaluation', label: 'Accuracy & Evaluation', icon: BarChart3 },
  { id: 'about', label: 'About Project', icon: BookOpen },
];

const PAGE_TITLES: Record<NavTab, string> = {
  dashboard: 'Dashboard',
  extract: 'Extract & Review Invoice',
  history: 'Invoice History',
  samples: 'Sample Invoices (Test Data)',
  evaluation: 'Accuracy & Evaluation',
  about: 'About InvoiceIQ',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [records, setRecords] = useState<InvoiceRecord[]>(() => loadInvoiceHistory());
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [evalSummary, setEvalSummary] = useState<EvaluationSummary | null>(() =>
    loadEvaluationSummary()
  );

  useEffect(() => {
    saveInvoiceHistory(records);
  }, [records]);

  useEffect(() => {
    saveEvaluationSummary(evalSummary);
  }, [evalSummary]);

  const activeRecord = records.find((r) => r.id === activeRecordId) ?? null;

  const handleRecordCreated = (record: InvoiceRecord) => {
    setRecords((prev) => [record, ...prev]);
    setActiveRecordId(record.id);
    setActiveTab('extract');
  };

  const handleRecordUpdated = (updated: InvoiceRecord) => {
    setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  };

  const handleOpenRecord = (record: InvoiceRecord) => {
    setActiveRecordId(record.id);
    setActiveTab('extract');
  };

  const handleDeleteRecord = (id: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== id));
    if (activeRecordId === id) {
      setActiveRecordId(null);
    }
  };

  const handleClearHistory = () => {
    setRecords([]);
    setActiveRecordId(null);
  };

  const navigateTo = (tab: NavTab) => {
    if (tab === 'extract' && activeTab !== 'extract') {
      // Preserve activeRecord if user clicked Extract Invoice while reviewing, or start fresh via CTA
    }
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const startFreshExtraction = () => {
    setActiveRecordId(null);
    setActiveTab('extract');
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#F4F7FB] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#0B1F3A] text-white border-r border-[#132B4F]">
        <div className="px-6 py-5 border-b border-white/10">
          <div className="text-lg font-bold tracking-tight font-display">InvoiceIQ</div>
          <div className="text-xs text-blue-200/80 mt-0.5">
            Smart Invoice & Receipt Data Extraction
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white/15 text-white'
                    : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-6 py-4 border-t border-white/10 text-xs text-blue-200/70">
          Processed Invoices: <span className="font-mono text-white tabular-nums">{records.length}</span>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#0B1F3A] text-white flex flex-col z-10">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div>
                <div className="text-lg font-bold font-display">InvoiceIQ</div>
                <div className="text-xs text-blue-200/80">Smart Invoice Extraction</div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-blue-100 hover:text-white cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-white/15 text-white'
                        : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">InvoiceIQ</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <h1 className="text-base font-semibold text-[#0B1F3A] truncate">
                {PAGE_TITLES[activeTab]}
              </h1>
            </div>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={startFreshExtraction}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#132B4F] text-white text-xs font-semibold hover:bg-[#0B1F3A] transition-colors cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Extract New Invoice</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              records={records}
              onStartExtract={startFreshExtraction}
              onOpenRecord={handleOpenRecord}
              onNavigateHistory={() => navigateTo('history')}
              onNavigateSamples={() => navigateTo('samples')}
            />
          )}

          {activeTab === 'extract' && (
            <ExtractAndReviewView
              activeRecord={activeRecord}
              onRecordCreated={handleRecordCreated}
              onRecordUpdated={handleRecordUpdated}
              onClearActiveRecord={() => setActiveRecordId(null)}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              records={records}
              onOpenRecord={handleOpenRecord}
              onDeleteRecord={handleDeleteRecord}
              onClearAll={handleClearHistory}
              onStartExtract={startFreshExtraction}
            />
          )}

          {activeTab === 'samples' && (
            <SamplesView onSampleExtracted={handleRecordCreated} />
          )}

          {activeTab === 'evaluation' && (
            <EvaluationView summary={evalSummary} onSummaryChange={setEvalSummary} />
          )}

          {activeTab === 'about' && <AboutView />}
        </main>
      </div>
    </div>
  );
}
