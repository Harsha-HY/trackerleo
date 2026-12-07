import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

interface SettingsFormFooterProps {
  isDirty: boolean;
  error: string;
  savedMessage: string;
  onCancel: () => void;
  localOnlyLabel?: string;
}

export function SettingsFormFooter({
  isDirty,
  error,
  savedMessage,
  onCancel,
  localOnlyLabel = 'Local-only preference (no backend connected yet)',
}: SettingsFormFooterProps) {
  return (
    <div className="pt-5 mt-6 border-t border-[#ececec] space-y-3">
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {savedMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12.5px] text-emerald-700"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{savedMessage}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#64748b]">
          <Info className="h-3.5 w-3.5 text-[#0099ff] shrink-0" aria-hidden="true" />
          <span>{localOnlyLabel}</span>
        </span>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={!isDirty}
            onClick={onCancel}
            className={`rounded-full border border-[#e3e3e3] px-4 py-2 text-[13px] font-medium transition-colors ${
              isDirty
                ? 'text-[#0d0d0d] hover:bg-[#f1f5f9] cursor-pointer'
                : 'text-[#a3a3a3] cursor-not-allowed'
            }`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!isDirty}
            className={`rounded-full px-5 py-2 text-[13px] font-semibold transition-colors ${
              isDirty
                ? 'bg-[#0d0d0d] hover:bg-[#0099ff] text-white cursor-pointer'
                : 'bg-[#e5e7eb] text-[#6b7280] cursor-not-allowed'
            }`}
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}
