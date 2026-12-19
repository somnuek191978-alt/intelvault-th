import { useCallback, useEffect, useState } from 'react';
import { Menu, RefreshCw, ShieldAlert } from 'lucide-react';
import { CasesView } from './components/CasesView';
import { DriveVaultView } from './components/DriveVaultView';
import { LineDispatchModal } from './components/LineDispatchModal';
import type { LineDispatchPayload } from './components/LineDispatchModal';
import { MapAndDiagramsView } from './components/MapAndDiagramsView';
import { MapsQuotaBanner } from './components/MapsQuotaBanner';
import { NetworkGraphView } from './components/NetworkGraphView';
import { OverviewView } from './components/OverviewView';
import { ReportsView } from './components/ReportsView';
import { Sidebar } from './components/Sidebar';
import type { NavTab } from './components/Sidebar';
import { TipOffView } from './components/TipOffView';
import { buildCaseLineMessage } from './lib/lineUtils';
import type {
  CaseRecord,
  ExtractedEntity,
  InvestigationReport,
  LineDispatchLog,
  VaultData,
} from './types';

const TAB_TITLES: Record<NavTab, string> = {
  overview: 'ภาพรวมข่าวกรอง',
  tipoff: 'แจ้งเบาะแสลับ',
  cases: 'คลังคดีและวิเคราะห์ AI',
  map: 'แผนที่และแผนผังจริง',
  network: 'ผังเครือข่ายสืบสวน',
  reports: 'รายงานสืบสวน',
  drive: 'ฐานข้อมูล Google Drive',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [vault, setVault] = useState<VaultData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [reportInitialCaseId, setReportInitialCaseId] = useState<string | null>(null);
  const [linePayload, setLinePayload] = useState<LineDispatchPayload | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const fetchVault = useCallback(async () => {
    try {
      setLoadError(null);
      const res = await fetch('/api/vault');
      if (!res.ok) throw new Error('ไม่สามารถโหลดฐานข้อมูลได้');
      const data = (await res.json()) as VaultData;
      setVault(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการโหลดข้อมูล');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchVault();
  }, [fetchVault]);

  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const handleTipCreated = (record: CaseRecord) => {
    setVault((prev) =>
      prev ? { ...prev, cases: [record, ...prev.cases] } : prev
    );
  };

  const handleCaseUpdated = (updated: CaseRecord) => {
    setVault((prev) =>
      prev
        ? { ...prev, cases: prev.cases.map((c) => (c.id === updated.id ? updated : c)) }
        : prev
    );
  };

  const handleCaseDeleted = (id: string) => {
    setVault((prev) =>
      prev ? { ...prev, cases: prev.cases.filter((c) => c.id !== id) } : prev
    );
    if (selectedCaseId === id) setSelectedCaseId(null);
  };

  const handleReportSaved = (report: InvestigationReport) => {
    setVault((prev) => {
      if (!prev) return prev;
      const exists = prev.reports.some((r) => r.id === report.id);
      return {
        ...prev,
        reports: exists
          ? prev.reports.map((r) => (r.id === report.id ? report : r))
          : [report, ...prev.reports],
      };
    });
  };

  const handleLineDispatched = (log: LineDispatchLog) => {
    setVault((prev) =>
      prev ? { ...prev, lineLogs: [log, ...prev.lineLogs] } : prev
    );
  };

  const handleShareCaseLine = (record: CaseRecord) => {
    setLinePayload({
      caseCode: record.caseCode,
      title: record.title,
      message: buildCaseLineMessage(record),
      location: record.location,
    });
  };

  const handleAddEntityToNetwork = async (entity: ExtractedEntity, caseId: string) => {
    try {
      const res = await fetch('/api/network/nodes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: entity.name,
          type: entity.type,
          detail: entity.detail,
          x: 260 + Math.floor(Math.random() * 500),
          y: 120 + Math.floor(Math.random() * 320),
          linkedCaseIds: [caseId],
        }),
      });
      if (res.ok) {
        await fetchVault();
        showToast(`เพิ่ม “${entity.name}” เข้าสู่ผังเครือข่ายสืบสวนแล้ว`);
      }
    } catch {
      showToast('ไม่สามารถเพิ่มโหนดเข้าผังเครือข่ายได้');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <MapsQuotaBanner
        visible={mapsQuotaExceeded}
        onDismiss={() => setMapsQuotaExceeded(false)}
      />

      <div className="flex min-h-screen">
        <Sidebar
          activeTab={activeTab}
          onSelect={setActiveTab}
          caseCount={vault?.cases.length ?? 0}
          reportCount={vault?.reports.length ?? 0}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Single-row top header bar */}
          <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-4 md:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg p-2 text-[#475569] hover:bg-slate-100 lg:hidden"
                aria-label="เปิดเมนู"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 text-sm truncate">
                <span className="hidden text-[#64748B] sm:inline">IntelVault TH</span>
                <span className="hidden text-[#CBD5E1] sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="font-semibold text-[#0F172A] truncate">
                  {TAB_TITLES[activeTab]}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void fetchVault()}
                className="rounded-lg border border-[#E2E8F0] p-2 text-[#475569] hover:bg-slate-50"
                title="รีเฟรชฐานข้อมูล"
                aria-label="รีเฟรชข้อมูล"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('tipoff')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172554] whitespace-nowrap shrink-0"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                แจ้งเบาะแสลับ
              </button>
            </div>
          </header>

          {/* Main Workspace Canvas */}
          <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 md:px-8 md:py-8">
            {loading ? (
              <div className="space-y-6">
                <div className="h-12 w-72 animate-pulse rounded-lg bg-slate-200/70" />
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200/70" />
                  ))}
                </div>
                <div className="h-72 animate-pulse rounded-xl bg-slate-200/70" />
              </div>
            ) : loadError || !vault ? (
              <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
                <p className="text-sm font-semibold text-[#B91C1C]">
                  {loadError || 'ไม่สามารถโหลดข้อมูลได้'}
                </p>
                <button
                  type="button"
                  onClick={() => void fetchVault()}
                  className="mt-4 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-medium text-white hover:bg-[#172554]"
                >
                  ลองใหม่อีกครั้ง
                </button>
              </div>
            ) : (
              <>
                {activeTab === 'overview' && (
                  <OverviewView
                    cases={vault.cases}
                    nodes={vault.nodes}
                    reportCount={vault.reports.length}
                    lineLogs={vault.lineLogs}
                    onNavigate={setActiveTab}
                    onSelectCase={(id) => setSelectedCaseId(id)}
                    onShareLine={handleShareCaseLine}
                  />
                )}

                {activeTab === 'tipoff' && (
                  <TipOffView
                    onTipCreated={handleTipCreated}
                    onShareLine={handleShareCaseLine}
                  />
                )}

                {activeTab === 'cases' && (
                  <CasesView
                    cases={vault.cases}
                    selectedCaseId={selectedCaseId}
                    onSelectCase={setSelectedCaseId}
                    onCaseUpdated={handleCaseUpdated}
                    onCaseDeleted={handleCaseDeleted}
                    onShareLine={handleShareCaseLine}
                    onAddEntityToNetwork={handleAddEntityToNetwork}
                    onOpenReportForCase={(id) => {
                      setReportInitialCaseId(id);
                      setActiveTab('reports');
                    }}
                  />
                )}

                {activeTab === 'map' && (
                  <MapAndDiagramsView
                    cases={vault.cases}
                    onShareLine={handleShareCaseLine}
                    onSelectCaseForDetail={(id) => {
                      setSelectedCaseId(id);
                      setActiveTab('cases');
                    }}
                  />
                )}

                {activeTab === 'network' && (
                  <NetworkGraphView
                    nodes={vault.nodes}
                    edges={vault.edges}
                    onRefreshVault={fetchVault}
                  />
                )}

                {activeTab === 'reports' && (
                  <ReportsView
                    cases={vault.cases}
                    nodes={vault.nodes}
                    edges={vault.edges}
                    reports={vault.reports}
                    initialCaseId={reportInitialCaseId}
                    onReportSaved={handleReportSaved}
                    onShareLineText={(title, message, caseCode) =>
                      setLinePayload({ caseCode, title, message, location: null })
                    }
                  />
                )}

                {activeTab === 'drive' && (
                  <DriveVaultView
                    vault={vault}
                    onVaultImported={(next) => setVault(next)}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {/* Keyed modal ensures editable message resets cleanly per payload */}
      {linePayload && (
        <LineDispatchModal
          key={`${linePayload.caseCode}-${linePayload.title}`}
          payload={linePayload}
          lineConfigured={Boolean(vault?.config?.lineConfigured)}
          onClose={() => setLinePayload(null)}
          onDispatched={handleLineDispatched}
        />
      )}

      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-50 rounded-lg bg-[#0F172A] px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
