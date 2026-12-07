import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileUp,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useLeadsWorkspace } from '../../context/LeadsContext';
import { pdfImportService } from '../../services';
import { DashboardNavId } from '../../types/dashboard';
import { PdfImportRecord } from '../../types/lead';
import { PageHeader } from './PageHeader';

interface PdfImportHistoryPanelProps {
  onNavigate?: (nav: DashboardNavId) => void;
}

function formatBytes(bytes: number): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function PdfImportHistoryPanel({ onNavigate }: PdfImportHistoryPanelProps) {
  const { pdfImports, leads, deletePdfImport } = useLeadsWorkspace();
  const [selectedImport, setSelectedImport] = useState<PdfImportRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const relatedLeads = useMemo(() => {
    if (!selectedImport) return [];
    return leads.filter(
      (lead) =>
        lead.sourcePdfId === selectedImport.id ||
        lead.sourcePdfName === selectedImport.filename
    );
  }, [selectedImport, leads]);

  const handleDownloadPdf = async (record: PdfImportRecord) => {
    setActionNotice(null);
    if (!record.fileStoragePath) {
      setActionNotice(
        `Original PDF binary for "${record.filename}" was not stored in Supabase Storage (configure a private "pdf-imports" bucket to archive originals).`
      );
      return;
    }

    const signedUrl = await pdfImportService.getSignedDownloadUrl(record.fileStoragePath);
    if (!signedUrl) {
      setActionNotice(
        `Could not generate signed download link for "${record.filename}". Check storage bucket permissions.`
      );
      return;
    }

    window.open(signedUrl, '_blank', 'noopener,noreferrer');
  };

  const handleDeleteConfirmed = async (id: string) => {
    await deletePdfImport(id);
    if (selectedImport?.id === id) setSelectedImport(null);
    setConfirmDeleteId(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="PDF Import History"
        subtitle="Audit uploaded PDF batches, view extracted records, retry failed files, and safely manage history."
        actions={
          onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('pdf-import')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#262626] cursor-pointer"
            >
              <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Upload New PDF</span>
            </button>
          )
        }
      />

      {actionNotice && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-amber-800 hover:text-amber-950 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {pdfImports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#e3e3e3] bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f4f6f8] text-[#575757] mb-3">
            <FileSpreadsheet className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-[15px] font-semibold text-[#0d0d0d]">
            No PDF imports recorded yet
          </h2>
          <p className="mt-1 text-[13px] text-[#575757] max-w-md mx-auto">
            Upload a business directory PDF in PDF Import and confirm your reviewed leads to track batch history here.
          </p>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('pdf-import')}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#0d0d0d] px-5 py-2 text-[12px] font-semibold text-white hover:bg-[#262626] cursor-pointer"
            >
              <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Go to PDF Import</span>
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#e3e3e3] bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#e3e3e3] text-left">
              <thead className="bg-[#fafafa]">
                <tr className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#575757]">
                  <th className="px-4 py-3">PDF Filename</th>
                  <th className="px-4 py-3">Upload Date</th>
                  <th className="px-4 py-3">Extracted</th>
                  <th className="px-4 py-3">Imported</th>
                  <th className="px-4 py-3">Duplicates</th>
                  <th className="px-4 py-3">Failed</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
                {pdfImports.map((record) => {
                  const statusTone =
                    record.importStatus === 'completed'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : record.importStatus === 'failed'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200';

                  return (
                    <tr key={record.id} className="hover:bg-[#fafafa] transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#0d0d0d]">{record.filename}</div>
                        <div className="text-[11px] text-[#737373]">
                          {formatBytes(record.fileSize)} • {record.totalPages || '—'} pages
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-[#575757] whitespace-nowrap">
                        {new Date(record.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums font-medium text-[#0d0d0d]">
                        {record.extractedCount}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums font-semibold text-[#0099ff]">
                        {record.importedCount}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums text-[#575757]">
                        {record.duplicateCount}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums text-[#575757]">
                        {record.failedCount}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${statusTone}`}
                        >
                          {record.importStatus === 'completed' ? (
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>{record.importStatus}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedImport(record)}
                            title="View import details & extracted records"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#e3e3e3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0d0d0d] hover:bg-[#f4f6f8] cursor-pointer"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            <span>Details</span>
                          </button>

                          {record.fileStoragePath && (
                            <button
                              type="button"
                              onClick={() => void handleDownloadPdf(record)}
                              title="Download original PDF"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#e3e3e3] bg-white px-2 py-1 text-[11px] font-medium text-[#575757] hover:bg-[#f4f6f8] cursor-pointer"
                            >
                              <Download className="h-3 w-3" aria-hidden="true" />
                            </button>
                          )}

                          {record.importStatus === 'failed' && onNavigate && (
                            <button
                              type="button"
                              onClick={() => onNavigate('pdf-import')}
                              title="Retry PDF extraction"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#0099ff]/30 bg-[#0099ff]/10 px-2.5 py-1 text-[11px] font-semibold text-[#0077cc] hover:bg-[#0099ff]/15 cursor-pointer"
                            >
                              <RefreshCw className="h-3 w-3" aria-hidden="true" />
                              <span>Retry</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(record.id)}
                            title="Delete import record"
                            className="rounded-lg p-1.5 text-[#737373] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {selectedImport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-2xl border border-[#e3e3e3] bg-white p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#e3e3e3] pb-3">
              <div>
                <h3 className="text-[16px] font-semibold text-[#0d0d0d]">
                  {selectedImport.filename}
                </h3>
                <p className="text-[12px] text-[#575757]">
                  Uploaded {new Date(selectedImport.createdAt).toLocaleString()} • Model:{' '}
                  {selectedImport.modelUsed ?? 'N/A'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedImport(null)}
                className="rounded-lg p-1.5 text-[#737373] hover:bg-[#f4f6f8] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
              <div className="rounded-xl border border-[#e3e3e3] bg-[#fafafa] p-3">
                <p className="text-[#575757]">Extracted</p>
                <p className="mt-1 text-[18px] font-bold text-[#0d0d0d]">
                  {selectedImport.extractedCount}
                </p>
              </div>
              <div className="rounded-xl border border-[#e3e3e3] bg-[#fafafa] p-3">
                <p className="text-[#575757]">Imported</p>
                <p className="mt-1 text-[18px] font-bold text-[#0099ff]">
                  {selectedImport.importedCount}
                </p>
              </div>
              <div className="rounded-xl border border-[#e3e3e3] bg-[#fafafa] p-3">
                <p className="text-[#575757]">Duplicates</p>
                <p className="mt-1 text-[18px] font-bold text-[#0d0d0d]">
                  {selectedImport.duplicateCount}
                </p>
              </div>
              <div className="rounded-xl border border-[#e3e3e3] bg-[#fafafa] p-3">
                <p className="text-[#575757]">Failed</p>
                <p className="mt-1 text-[18px] font-bold text-rose-700">
                  {selectedImport.failedCount}
                </p>
              </div>
            </div>

            {selectedImport.errorMessage && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12px] text-rose-800">
                <strong>Error:</strong> {selectedImport.errorMessage}
              </div>
            )}

            <div>
              <h4 className="text-[13px] font-semibold text-[#0d0d0d] mb-2">
                Leads Linked to This Import ({relatedLeads.length})
              </h4>
              {relatedLeads.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#e3e3e3] p-4 text-[12px] text-[#575757]">
                  No active leads currently reference this import batch.
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {relatedLeads.map((lead) => (
                    <div
                      key={lead.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e3e3e3] px-3 py-2 text-[12px]"
                    >
                      <div>
                        <p className="font-semibold text-[#0d0d0d]">{lead.businessName}</p>
                        <p className="text-[#575757]">
                          {lead.category} • {lead.phone ?? 'No phone'} • Page{' '}
                          {lead.sourcePage ?? '—'}
                        </p>
                      </div>
                      <span className="rounded-full bg-[#f4f6f8] px-2.5 py-0.5 text-[11px] font-medium text-[#0d0d0d]">
                        {lead.websiteStatus}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Safe Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#e3e3e3] bg-white p-5 shadow-xl space-y-4">
            <h3 className="text-[15px] font-semibold text-[#0d0d0d]">
              Delete PDF Import Record?
            </h3>
            <p className="text-[13px] text-[#575757]">
              Removing this entry deletes only the import log from Import History. All business leads imported from this PDF will remain preserved in All Leads.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="rounded-full border border-[#e3e3e3] px-4 py-1.5 text-[12px] font-medium text-[#575757] hover:bg-[#f4f6f8] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteConfirmed(confirmDeleteId)}
                className="rounded-full bg-rose-600 px-4 py-1.5 text-[12px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                Delete Log Only
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
