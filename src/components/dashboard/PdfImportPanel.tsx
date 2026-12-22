import { ChangeEvent, DragEvent, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  FileText,
  FileUp,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useLeadsWorkspace } from '../../context/LeadsContext';
import { usePlatformSettings } from '../../context/SettingsContext';
import { extractPdfLeads, ExtractedPdfBusiness } from '../../services/businessSearchApi';
import { DashboardNavId } from '../../types/dashboard';
import { LeadWebsiteStatus, PdfExtractedBusinessCandidate } from '../../types/lead';
import {
  buildCandidateDuplicateStatus,
  findDuplicateLead,
} from '../../utils/duplicateDetection';
import { PageHeader } from './PageHeader';

interface QueuedPdfFile {
  id: string;
  file: File;
  status: 'queued' | 'uploading' | 'extracting' | 'ready' | 'imported' | 'failed';
  progressPct: number;
  progressLabel: string;
  errorMessage: string | null;
  totalPages: number;
  modelUsed: string | null;
  totalDetected: number;
  inPdfDuplicates: number;
  warnings: string[];
  candidates: PdfExtractedBusinessCandidate[];
}

interface PdfImportPanelProps {
  onNavigate?: (nav: DashboardNavId) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function mapApiBusinessToCandidate(
  item: ExtractedPdfBusiness,
  autoSelectValid: boolean
): PdfExtractedBusinessCandidate {
  const hasSeriousInvalid = item.flags.some((f) => f.toLowerCase().includes('invalid'));
  return {
    tempId: item.temp_id,
    businessName: item.business_name ?? '',
    contactPerson: item.contact_person,
    phone: item.phone,
    alternatePhone: item.alternate_phone,
    email: item.email,
    category: item.category,
    sector: item.sector,
    address: item.address,
    city: item.city,
    state: item.state,
    country: item.country,
    website: item.website,
    websiteStatus: item.website_status,
    sourceFilename: item.source_filename,
    sourcePage: item.source_page,
    additionalInfo: item.additional_info,
    rawExtractedText: item.raw_extracted_text,
    flags: item.flags ?? [],
    placeId: null,
    selected: autoSelectValid ? !hasSeriousInvalid : false,
    duplicateOfLeadId: null,
    duplicateReason: null,
    duplicateAction: 'import',
  };
}

export function PdfImportPanel({ onNavigate }: PdfImportPanelProps) {
  const {
    leads,
    employees,
    importPdfLeads,
    recordFailedPdfImport,
  } = useLeadsWorkspace();
  const { settings } = usePlatformSettings();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [queue, setQueue] = useState<QueuedPdfFile[]>([]);
  const [activeQueueId, setActiveQueueId] = useState<string | null>(null);
  const [assignEmployeeId, setAssignEmployeeId] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessingAll, setIsProcessingAll] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [expandedRawId, setExpandedRawId] = useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const enqueueFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const accepted: QueuedPdfFile[] = [];
    const rejectedNames: string[] = [];

    for (const file of incoming) {
      const isPdf =
        file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (!isPdf) {
        rejectedNames.push(file.name);
        continue;
      }
      accepted.push({
        id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        status: 'queued',
        progressPct: 0,
        progressLabel: 'Waiting to extract',
        errorMessage: null,
        totalPages: 0,
        modelUsed: null,
        totalDetected: 0,
        inPdfDuplicates: 0,
        warnings: [],
        candidates: [],
      });
    }

    if (accepted.length > 0) {
      setQueue((prev) => [...prev, ...accepted]);
      setActiveQueueId((prev) => prev ?? accepted[0].id);
      void (async () => {
        setIsProcessingAll(true);
        for (const item of accepted) {
          await runExtractionForItem(item);
        }
        setIsProcessingAll(false);
      })();
    }

    if (rejectedNames.length > 0) {
      setBannerMessage({
        type: 'error',
        text: `Skipped non-PDF files: ${rejectedNames.join(', ')}. Only PDF documents are supported.`,
      });
    } else if (accepted.length > 0) {
      setBannerMessage({
        type: 'info',
        text: `Uploading ${accepted.length} PDF ${accepted.length === 1 ? 'file' : 'files'} and extracting business listings with Gemini AI...`,
      });
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files) {
      enqueueFiles(event.dataTransfer.files);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      enqueueFiles(event.target.files);
      event.target.value = '';
    }
  };

  const removeQueuedFile = (queueId: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== queueId));
    if (activeQueueId === queueId) {
      setActiveQueueId(null);
    }
  };

  const runExtractionForItem = async (target: QueuedPdfFile) => {
    const queueId = target.id;

    setQueue((prev) =>
      prev.map((q) =>
        q.id === queueId
          ? {
              ...q,
              status: 'uploading',
              progressPct: 25,
              progressLabel: 'Uploading PDF to LeoAxis API...',
              errorMessage: null,
            }
          : q
      )
    );

    const progressTimer = window.setTimeout(() => {
      setQueue((prev) =>
        prev.map((q) =>
          q.id === queueId && q.status === 'uploading'
            ? {
                ...q,
                status: 'extracting',
                progressPct: 68,
                progressLabel: 'Gemini AI reading PDF layout & tables...',
              }
            : q
        )
      );
    }, 550);

    const result = await extractPdfLeads(target.file);
    window.clearTimeout(progressTimer);

    if (!result.ok) {
      setQueue((prev) =>
        prev.map((q) =>
          q.id === queueId
            ? {
                ...q,
                status: 'failed',
                progressPct: 100,
                progressLabel: 'Extraction failed',
                errorMessage: result.error,
              }
            : q
        )
      );
      await recordFailedPdfImport({
        filename: target.file.name,
        fileSize: target.file.size,
        errorMessage: result.error,
      });
      setBannerMessage({ type: 'error', text: `${target.file.name}: ${result.error}` });
      return;
    }

    const data = result.data;
    const rawCandidates = data.businesses.map((b) =>
      mapApiBusinessToCandidate(b, settings.leadManagement.autoSelectValidPdfRecords)
    );
    const evaluated = rawCandidates.map((cand) => {
      const checked = buildCandidateDuplicateStatus(cand, leads);
      if (checked.duplicateOfLeadId) {
        return { ...checked, selected: false };
      }
      return checked;
    });

    setQueue((prev) =>
      prev.map((q) =>
        q.id === queueId
          ? {
              ...q,
              status: 'ready',
              progressPct: 100,
              progressLabel: `Extracted ${evaluated.length} unique businesses (${data.total_pages} pages)`,
              totalPages: data.total_pages,
              modelUsed: data.model_used,
              totalDetected: data.total_detected,
              inPdfDuplicates: data.in_pdf_duplicate_count,
              warnings: data.warnings,
              candidates: evaluated,
            }
          : q
      )
    );
    setActiveQueueId(queueId);
    setBannerMessage(
      evaluated.length > 0
        ? {
            type: 'success',
            text: `Extracted ${evaluated.length} businesses from ${target.file.name}. Review every row below before confirming import.`,
          }
        : {
            type: 'info',
            text: `Gemini AI inspected ${data.total_pages} page(s) of ${target.file.name} (${data.model_used}) and found 0 business listings.`,
          }
    );
  };

  const handleExtractAll = async () => {
    const pending = queue.filter((q) => q.status === 'queued' || q.status === 'failed');
    if (pending.length === 0) return;

    setIsProcessingAll(true);
    for (const item of pending) {
      await runExtractionForItem(item);
    }
    setIsProcessingAll(false);
  };

  const activeItem = useMemo(
    () =>
      queue.find((q) => q.id === activeQueueId) ??
      queue.find((q) => q.status === 'ready') ??
      queue[0] ??
      null,
    [queue, activeQueueId]
  );

  // Live duplicate re-check against workspace leads whenever user edits phone/name/address/email
  const updateCandidate = (
    tempId: string,
    patch: Partial<PdfExtractedBusinessCandidate>,
    recheckDuplicates = false
  ) => {
    if (!activeItem) return;
    setQueue((prev) =>
      prev.map((q) => {
        if (q.id !== activeItem.id) return q;
        return {
          ...q,
          candidates: q.candidates.map((cand) => {
            if (cand.tempId !== tempId) return cand;
            const merged = { ...cand, ...patch };
            return recheckDuplicates ? buildCandidateDuplicateStatus(merged, leads) : merged;
          }),
        };
      })
    );
  };

  const removeCandidate = (tempId: string) => {
    if (!activeItem) return;
    setQueue((prev) =>
      prev.map((q) =>
        q.id === activeItem.id
          ? { ...q, candidates: q.candidates.filter((c) => c.tempId !== tempId) }
          : q
      )
    );
  };

  const reviewStats = useMemo(() => {
    if (!activeItem) {
      return {
        detected: 0,
        extracted: 0,
        missingInfo: 0,
        duplicates: 0,
        suspicious: 0,
        errors: 0,
        selectedCount: 0,
      };
    }

    const cands = activeItem.candidates;
    const duplicates = cands.filter((c) => Boolean(c.duplicateOfLeadId)).length + activeItem.inPdfDuplicates;
    const missingInfo = cands.filter(
      (c) =>
        c.flags.some((f) => f.toLowerCase().includes('missing')) ||
        (!c.phone && !c.email) ||
        !c.address
    ).length;
    const suspicious = cands.filter(
      (c) =>
        c.flags.some(
          (f) => f.toLowerCase().includes('invalid') || f.toLowerCase().includes('suspicious')
        )
    ).length;
    const errors = activeItem.status === 'failed' ? 1 : activeItem.warnings.length;
    const selectedCount = cands.filter((c) => c.selected).length;

    return {
      detected: activeItem.totalDetected || cands.length,
      extracted: cands.length,
      missingInfo,
      duplicates,
      suspicious,
      errors,
      selectedCount,
    };
  }, [activeItem]);

  const handleSelectAllValid = () => {
    if (!activeItem) return;
    setQueue((prev) =>
      prev.map((q) =>
        q.id === activeItem.id
          ? {
              ...q,
              candidates: q.candidates.map((c) => {
                const isInvalid =
                  !c.businessName.trim() ||
                  c.flags.some((f) => f.toLowerCase().includes('invalid'));
                const isSkippedDup = Boolean(c.duplicateOfLeadId) && c.duplicateAction === 'skip';
                return {
                  ...c,
                  selected: !isInvalid && !isSkippedDup,
                };
              }),
            }
          : q
      )
    );
  };

  const handleDeselectAll = () => {
    if (!activeItem) return;
    setQueue((prev) =>
      prev.map((q) =>
        q.id === activeItem.id
          ? { ...q, candidates: q.candidates.map((c) => ({ ...c, selected: false })) }
          : q
      )
    );
  };

  const handleConfirmImport = async () => {
    if (!activeItem || reviewStats.selectedCount === 0 || isImporting) return;

    setIsImporting(true);
    const res = await importPdfLeads({
      filename: activeItem.file.name,
      fileSize: activeItem.file.size,
      totalPages: activeItem.totalPages,
      modelUsed: activeItem.modelUsed,
      warnings: activeItem.warnings,
      candidates: activeItem.candidates,
      file: activeItem.file,
      storePdfInStorage: settings.leadManagement.storeOriginalPdfInSupabase,
      assignEmployeeId: assignEmployeeId || null,
    });
    setIsImporting(false);

    if (!res.ok) {
      setBannerMessage({
        type: 'error',
        text: res.error ?? 'Failed to import confirmed leads.',
      });
      return;
    }

    setQueue((prev) =>
      prev.map((q) =>
        q.id === activeItem.id
          ? { ...q, status: 'imported', progressLabel: `Imported ${res.importedCount} new leads` }
          : q
      )
    );
    setBannerMessage({
      type: 'success',
      text: `Import complete: ${res.importedCount} new leads added${
        res.updatedDuplicateCount > 0
          ? `, ${res.updatedDuplicateCount} existing records updated`
          : ''
      }${res.skippedCount > 0 ? `, ${res.skippedCount} skipped` : ''}.`,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI PDF Lead Import"
        subtitle="Upload business directory PDFs, inspect Gemini AI extraction, resolve duplicates, and import verified leads."
        actions={
          onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('import-history')}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white px-4 py-2 text-[12px] font-semibold text-[#0d0d0d] hover:bg-[#f4f6f8] cursor-pointer"
            >
              <span>View Import History</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )
        }
      />

      {bannerMessage && (
        <div
          className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-[13px] ${
            bannerMessage.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : bannerMessage.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : 'border-[#0099ff]/25 bg-[#0099ff]/5 text-[#0d0d0d]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {bannerMessage.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" aria-hidden="true" />
            ) : bannerMessage.type === 'error' ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4 shrink-0 text-[#0099ff] mt-0.5" aria-hidden="true" />
            )}
            <p>{bannerMessage.text}</p>
          </div>
          {bannerMessage.type === 'success' && onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('all-leads')}
              className="shrink-0 rounded-full bg-[#0d0d0d] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#262626] cursor-pointer"
            >
              Open All Leads
            </button>
          )}
        </div>
      )}

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 transition-all bg-white text-center ${
          isDragging
            ? 'border-[#0099ff] bg-[#0099ff]/5'
            : 'border-[#d6dbe3] hover:border-[#0099ff]/60'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          onChange={handleFileChange}
          className="hidden"
          aria-label="Upload PDF business directories"
        />

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0099ff]/10 text-[#0099ff] mb-3">
          <FileUp className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-[16px] font-semibold text-[#0d0d0d]">
          Drop business directory PDFs here, or browse files
        </h2>
        <p className="mt-1 text-[13px] text-[#575757] max-w-xl mx-auto">
          Supports text PDFs, scanned documents via Gemini multimodal vision, multi-page tables, and multiple PDFs in one queue. Nothing is saved until you review and confirm.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-full bg-[#0d0d0d] px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-[#262626] cursor-pointer"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Select PDF Files</span>
          </button>
          {queue.some((q) => q.status === 'queued' || q.status === 'failed') && (
            <button
              type="button"
              disabled={isProcessingAll}
              onClick={() => void handleExtractAll()}
              className="inline-flex items-center gap-2 rounded-full bg-[#0099ff] px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-[#0082d9] disabled:opacity-60 cursor-pointer"
            >
              {isProcessingAll ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Extract with Gemini AI</span>
            </button>
          )}
        </div>
      </div>

      {/* File Queue List */}
      {queue.length > 0 && (
        <div className="rounded-2xl border border-[#e3e3e3] bg-white p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[14px] font-semibold text-[#0d0d0d]">
              PDF Queue ({queue.length})
            </h3>
            <span className="text-[12px] text-[#575757]">
              Click a processed file to open its review table
            </span>
          </div>

          <div className="space-y-2.5">
            {queue.map((item) => {
              const isSelected = activeItem?.id === item.id;
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    isSelected
                      ? 'border-[#0099ff] bg-[#0099ff]/[0.03]'
                      : 'border-[#e3e3e3] bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveQueueId(item.id)}
                      className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f4f6f8] text-[#0d0d0d]">
                        <FileText className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[#0d0d0d] truncate">
                          {item.file.name}
                        </p>
                        <p className="text-[12px] text-[#575757]">
                          {formatFileSize(item.file.size)} • {item.progressLabel}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.status === 'queued' || item.status === 'failed' ? (
                        <button
                          type="button"
                          onClick={() => void runExtractionForItem(item)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#0099ff]/30 bg-[#0099ff]/10 px-3 py-1.5 text-[12px] font-semibold text-[#0077cc] hover:bg-[#0099ff]/15 cursor-pointer"
                        >
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{item.status === 'failed' ? 'Retry' : 'Extract'}</span>
                        </button>
                      ) : item.status === 'uploading' || item.status === 'extracting' ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0099ff]/10 px-3 py-1 text-[11px] font-semibold text-[#0077cc]">
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                          <span>Processing</span>
                        </span>
                      ) : item.status === 'imported' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          <span>Imported</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-blue-700 border border-blue-200">
                          <span>Ready for Review</span>
                        </span>
                      )}

                      {item.status !== 'uploading' && item.status !== 'extracting' && (
                        <button
                          type="button"
                          onClick={() => removeQueuedFile(item.id)}
                          title="Remove file from queue"
                          className="rounded-lg p-1.5 text-[#737373] hover:bg-[#f4f6f8] hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {(item.status === 'uploading' || item.status === 'extracting') && (
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#eef2f6]">
                      <div
                        className="h-full rounded-full bg-[#0099ff] transition-all duration-300"
                        style={{ width: `${item.progressPct}%` }}
                      />
                    </div>
                  )}

                  {item.errorMessage && (
                    <p className="mt-2 text-[12px] text-rose-700 bg-rose-50 rounded-lg px-2.5 py-1.5 border border-rose-200">
                      {item.errorMessage}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Mandatory Extraction Review Section */}
      {activeItem && (activeItem.status === 'ready' || activeItem.status === 'imported') && (
        <div className="rounded-2xl border border-[#e3e3e3] bg-white p-4 sm:p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e3e3e3] pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[16px] font-semibold text-[#0d0d0d]">
                  Mandatory Review Before Import — {activeItem.file.name}
                </h2>
                {activeItem.modelUsed && (
                  <span className="rounded-full bg-[#f4f6f8] px-2.5 py-0.5 text-[11px] font-medium text-[#575757]">
                    {activeItem.modelUsed}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[12px] text-[#575757]">
                Edit fields directly, verify website status, resolve duplicate conflicts, and confirm only verified businesses.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {employees.length > 0 && activeItem.status !== 'imported' && (
                <select
                  aria-label="Assign imported leads to employee"
                  value={assignEmployeeId}
                  onChange={(e) => setAssignEmployeeId(e.target.value)}
                  className="rounded-full border border-[#e3e3e3] bg-[#fafafa] px-3.5 py-1.5 text-[12px] font-medium text-[#0d0d0d] focus:border-[#0099ff] focus:outline-none"
                >
                  <option value="">Assign on import: Admin Pool</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      Assign to {emp.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={handleSelectAllValid}
                className="rounded-full border border-[#e3e3e3] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#0d0d0d] hover:bg-[#f4f6f8] cursor-pointer"
              >
                Select All Valid
              </button>
              <button
                type="button"
                onClick={handleDeselectAll}
                className="rounded-full border border-[#e3e3e3] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#575757] hover:bg-[#f4f6f8] cursor-pointer"
              >
                Deselect All
              </button>
              <button
                type="button"
                disabled={reviewStats.selectedCount === 0 || isImporting || activeItem.status === 'imported'}
                onClick={() => void handleConfirmImport()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] px-4 py-1.5 text-[12px] font-semibold text-white hover:bg-[#262626] disabled:opacity-50 cursor-pointer"
              >
                {isImporting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {activeItem.status === 'imported'
                    ? 'Imported to Leads'
                    : `Confirm Import (${reviewStats.selectedCount})`}
                </span>
              </button>
            </div>
          </div>

          {/* 6 Extraction Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total Detected', value: reviewStats.detected, tone: 'text-[#0d0d0d]' },
              { label: 'Unique Extracted', value: reviewStats.extracted, tone: 'text-[#0099ff]' },
              { label: 'Missing Info', value: reviewStats.missingInfo, tone: 'text-amber-700' },
              { label: 'Duplicates Found', value: reviewStats.duplicates, tone: 'text-violet-700' },
              { label: 'Suspicious / Flagged', value: reviewStats.suspicious, tone: 'text-orange-700' },
              { label: 'Warnings / Errors', value: reviewStats.errors, tone: 'text-rose-700' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-[#e3e3e3] bg-[#fafafa] px-3.5 py-2.5"
              >
                <p className="text-[11px] font-medium text-[#575757]">{stat.label}</p>
                <p className={`mt-1 text-[20px] font-bold tabular-nums ${stat.tone}`}>
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          {activeItem.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] text-amber-900 space-y-1">
              {activeItem.warnings.map((w, idx) => (
                <p key={idx}>• {w}</p>
              ))}
            </div>
          )}

          {activeItem.candidates.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#e3e3e3] py-10 text-center text-[13px] text-[#575757]">
              No extractable business records remained in this batch.
            </div>
          ) : (
            <div className="space-y-3">
              {activeItem.candidates.map((cand) => {
                const duplicateMatch = cand.duplicateOfLeadId
                  ? findDuplicateLead(cand, leads)
                  : null;

                return (
                  <div
                    key={cand.tempId}
                    className={`rounded-xl border p-3.5 space-y-3 ${
                      cand.duplicateOfLeadId
                        ? 'border-violet-200 bg-violet-50/40'
                        : cand.flags.length > 0
                          ? 'border-amber-200 bg-amber-50/30'
                          : 'border-[#e3e3e3] bg-white'
                    }`}
                  >
                    {/* Row Header Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#0d0d0d] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cand.selected}
                          disabled={
                            activeItem.status === 'imported' ||
                            (Boolean(cand.duplicateOfLeadId) && cand.duplicateAction === 'skip')
                          }
                          onChange={(e) =>
                            updateCandidate(cand.tempId, { selected: e.target.checked })
                          }
                          className="h-4 w-4 rounded border-[#cbd5e1] text-[#0099ff]"
                        />
                        <span>{cand.businessName || 'Untitled Business'}</span>
                        <span className="rounded-full bg-[#f4f6f8] px-2 py-0.5 text-[11px] font-medium text-[#575757]">
                          Page {cand.sourcePage ?? '—'}
                        </span>
                      </label>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {cand.flags.map((flag) => (
                          <span
                            key={flag}
                            className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-medium text-amber-800"
                          >
                            <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                            <span>{flag}</span>
                          </span>
                        ))}

                        {cand.rawExtractedText && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedRawId((prev) =>
                                prev === cand.tempId ? null : cand.tempId
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-[#e3e3e3] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#575757] hover:bg-[#f4f6f8] cursor-pointer"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            <span>Raw Text</span>
                          </button>
                        )}

                        {activeItem.status !== 'imported' && (
                          <button
                            type="button"
                            onClick={() => removeCandidate(cand.tempId)}
                            title="Remove record"
                            className="rounded-lg p-1 text-[#737373] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Editable Fields Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-[#575757] mb-1">
                          Business Name
                        </label>
                        <input
                          type="text"
                          value={cand.businessName}
                          disabled={activeItem.status === 'imported'}
                          onChange={(e) =>
                            updateCandidate(
                              cand.tempId,
                              { businessName: e.target.value },
                              true
                            )
                          }
                          className="w-full rounded-lg border border-[#e3e3e3] bg-white px-2.5 py-1.5 text-[12px] text-[#0d0d0d]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#575757] mb-1">
                          Contact Person
                        </label>
                        <input
                          type="text"
                          value={cand.contactPerson ?? ''}
                          placeholder="Not Available"
                          disabled={activeItem.status === 'imported'}
                          onChange={(e) =>
                            updateCandidate(cand.tempId, {
                              contactPerson: e.target.value.trim() ? e.target.value : null,
                            })
                          }
                          className="w-full rounded-lg border border-[#e3e3e3] bg-white px-2.5 py-1.5 text-[12px] text-[#0d0d0d]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#575757] mb-1">
                          Phone (String)
                        </label>
                        <input
                          type="text"
                          value={cand.phone ?? ''}
                          placeholder="Not Available"
                          disabled={activeItem.status === 'imported'}
                          onChange={(e) =>
                            updateCandidate(
                              cand.tempId,
                              { phone: e.target.value || null },
                              true
                            )
                          }
                          className="w-full rounded-lg border border-[#e3e3e3] bg-white px-2.5 py-1.5 text-[12px] font-mono text-[#0d0d0d]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#575757] mb-1">
                          Alternate Phone
                        </label>
                        <input
                          type="text"
                          value={cand.alternatePhone ?? ''}
                          placeholder="Not Available"
                          disabled={activeItem.status === 'imported'}
                          onChange={(e) =>
                            updateCandidate(
                              cand.tempId,
                              { alternatePhone: e.target.value || null },
                              true
                            )
                          }
                          className="w-full rounded-lg border border-[#e3e3e3] bg-white px-2.5 py-1.5 text-[12px] font-mono text-[#0d0d0d]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#575757] mb-1">
                          Email
                        </label>
                        <input
                          type="text"
                          value={cand.email ?? ''}
                          placeholder="Not Available"
                          disabled={activeItem.status === 'imported'}
                          onChange={(e) =>
                            updateCandidate(
                              cand.tempId,
                              { email: e.target.value.trim() ? e.target.value.trim() : null },
                              true
                            )
                          }
                          className="w-full rounded-lg border border-[#e3e3e3] bg-white px-2.5 py-1.5 text-[12px] text-[#0d0d0d]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#575757] mb-1">
                          Category / Sector
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={cand.category ?? ''}
                            placeholder="Category"
                            disabled={activeItem.status === 'imported'}
                            onChange={(e) =>
                              updateCandidate(cand.tempId, {
                                category: e.target.value || null,
                              })
                            }
                            className="w-1/2 rounded-lg border border-[#e3e3e3] bg-white px-2 py-1.5 text-[12px] text-[#0d0d0d]"
                          />
                          <input
                            type="text"
                            value={cand.sector ?? ''}
                            placeholder="Sector"
                            disabled={activeItem.status === 'imported'}
                            onChange={(e) =>
                              updateCandidate(cand.tempId, {
                                sector: e.target.value || null,
                              })
                            }
                            className="w-1/2 rounded-lg border border-[#e3e3e3] bg-white px-2 py-1.5 text-[12px] text-[#0d0d0d]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#575757] mb-1">
                          Website URL & Status
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={cand.website ?? ''}
                            placeholder="https://..."
                            disabled={activeItem.status === 'imported'}
                            onChange={(e) => {
                              const nextUrl = e.target.value.trim() || null;
                              updateCandidate(cand.tempId, {
                                website: nextUrl,
                                websiteStatus: nextUrl
                                  ? 'Has Website'
                                  : cand.websiteStatus === 'Has Website'
                                    ? 'Unknown'
                                    : cand.websiteStatus,
                              });
                            }}
                            className="w-3/5 rounded-lg border border-[#e3e3e3] bg-white px-2 py-1.5 text-[12px] text-[#0d0d0d]"
                          />
                          <select
                            value={cand.websiteStatus}
                            disabled={activeItem.status === 'imported'}
                            onChange={(e) =>
                              updateCandidate(cand.tempId, {
                                websiteStatus: e.target.value as LeadWebsiteStatus,
                              })
                            }
                            className="w-2/5 rounded-lg border border-[#e3e3e3] bg-white px-1.5 py-1.5 text-[11px] text-[#0d0d0d]"
                          >
                            <option value="Unknown">Unknown</option>
                            <option value="Has Website">Has Website</option>
                            <option value="No Website">No Website</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#575757] mb-1">
                          City / State / Country
                        </label>
                        <div className="flex gap-1">
                          <input
                            type="text"
                            value={cand.city ?? ''}
                            placeholder="City"
                            disabled={activeItem.status === 'imported'}
                            onChange={(e) =>
                              updateCandidate(cand.tempId, { city: e.target.value || null })
                            }
                            className="w-1/3 rounded-lg border border-[#e3e3e3] bg-white px-2 py-1.5 text-[12px]"
                          />
                          <input
                            type="text"
                            value={cand.state ?? ''}
                            placeholder="State"
                            disabled={activeItem.status === 'imported'}
                            onChange={(e) =>
                              updateCandidate(cand.tempId, { state: e.target.value || null })
                            }
                            className="w-1/3 rounded-lg border border-[#e3e3e3] bg-white px-2 py-1.5 text-[12px]"
                          />
                          <input
                            type="text"
                            value={cand.country ?? ''}
                            placeholder="Country"
                            disabled={activeItem.status === 'imported'}
                            onChange={(e) =>
                              updateCandidate(cand.tempId, { country: e.target.value || null })
                            }
                            className="w-1/3 rounded-lg border border-[#e3e3e3] bg-white px-2 py-1.5 text-[12px]"
                          />
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-medium text-[#575757] mb-1">
                          Full Address
                        </label>
                        <input
                          type="text"
                          value={cand.address ?? ''}
                          placeholder="Not Available"
                          disabled={activeItem.status === 'imported'}
                          onChange={(e) =>
                            updateCandidate(
                              cand.tempId,
                              { address: e.target.value || null },
                              true
                            )
                          }
                          className="w-full rounded-lg border border-[#e3e3e3] bg-white px-2.5 py-1.5 text-[12px] text-[#0d0d0d]"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-medium text-[#575757] mb-1">
                          Additional Information / Notes
                        </label>
                        <input
                          type="text"
                          value={cand.additionalInfo ?? ''}
                          placeholder="Optional PDF notes..."
                          disabled={activeItem.status === 'imported'}
                          onChange={(e) =>
                            updateCandidate(cand.tempId, {
                              additionalInfo: e.target.value || null,
                            })
                          }
                          className="w-full rounded-lg border border-[#e3e3e3] bg-white px-2.5 py-1.5 text-[12px] text-[#0d0d0d]"
                        />
                      </div>
                    </div>

                    {/* Raw Extracted Text Preview */}
                    {expandedRawId === cand.tempId && cand.rawExtractedText && (
                      <div className="rounded-lg border border-[#e3e3e3] bg-[#f8fafc] p-2.5 text-[11px] font-mono text-[#334155] whitespace-pre-wrap">
                        {cand.rawExtractedText}
                      </div>
                    )}

                    {/* Duplicate Conflict Resolution Card */}
                    {cand.duplicateOfLeadId && (
                      <div className="rounded-xl border border-violet-300 bg-white p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-[12px]">
                            <span className="font-semibold text-violet-800">
                              Duplicate Detected ({cand.duplicateReason})
                            </span>
                            {duplicateMatch && (
                              <span className="text-[#575757] ml-2">
                                Matches existing lead:{' '}
                                <strong className="text-[#0d0d0d]">
                                  {duplicateMatch.matchedLead.businessName}
                                </strong>
                              </span>
                            )}
                          </div>

                          {activeItem.status !== 'imported' && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  updateCandidate(cand.tempId, {
                                    duplicateAction: 'skip',
                                    selected: false,
                                  })
                                }
                                className={`rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                                  cand.duplicateAction === 'skip'
                                    ? 'bg-[#0d0d0d] text-white'
                                    : 'border border-[#e3e3e3] text-[#575757] hover:bg-[#f4f6f8]'
                                }`}
                              >
                                Skip Duplicate
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateCandidate(cand.tempId, {
                                    duplicateAction: 'update_existing',
                                    selected: true,
                                  })
                                }
                                className={`rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                                  cand.duplicateAction === 'update_existing'
                                    ? 'bg-violet-700 text-white'
                                    : 'border border-violet-300 text-violet-700 hover:bg-violet-50'
                                }`}
                              >
                                Update Existing Lead
                              </button>
                            </div>
                          )}
                        </div>

                        {duplicateMatch && duplicateMatch.conflictingFields.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                            {duplicateMatch.conflictingFields.map((diff) => (
                              <div
                                key={diff.field}
                                className="rounded-lg bg-violet-50/70 px-2.5 py-1 text-[#334155]"
                              >
                                <strong>{diff.field}:</strong> Existing &ldquo;{diff.existingValue}
                                &rdquo; → Incoming &ldquo;{diff.incomingValue}&rdquo;
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
