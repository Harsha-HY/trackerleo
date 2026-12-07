import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Download,
  KeyRound,
  Lock,
  Monitor,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import { useLeadsWorkspace } from '../../../context/LeadsContext';
import { usePlatformSettings } from '../../../context/SettingsContext';
import {
  AppearanceSettings,
  DensityPreference,
  ThemePreference,
} from '../../../types/settings';
import {
  computeAnalyticsReport,
  downloadAnalyticsReportCsv,
} from '../../../utils/analyticsUtils';
import { exportLeadsToCsv } from '../../../utils/leadUtils';
import { SettingsFormFooter } from './SettingsFormFooter';

export function AppearanceSettingsSection() {
  const { settings, resolvedTheme, updateSettingsSection } = usePlatformSettings();
  const [form, setForm] = useState<AppearanceSettings>(settings.appearance);
  const [savedMessage, setSavedMessage] = useState('');

  useEffect(() => {
    setForm(settings.appearance);
  }, [settings.appearance]);

  const isDirty = JSON.stringify(form) !== JSON.stringify(settings.appearance);

  const themes: { id: ThemePreference; label: string; icon: typeof Sun; hint: string }[] = [
    { id: 'light', label: 'Light theme', icon: Sun, hint: 'Crisp light SaaS surfaces' },
    { id: 'dark', label: 'Dark theme', icon: Moon, hint: 'Low-glare dark workspace' },
    { id: 'system', label: 'System theme', icon: Monitor, hint: 'Matches OS appearance' },
  ];

  const densities: { id: DensityPreference; label: string; hint: string }[] = [
    { id: 'comfortable', label: 'Comfortable', hint: 'Standard spacious card & table padding' },
    { id: 'compact', label: 'Compact', hint: 'Tighter spacing to fit more rows onscreen' },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettingsSection('appearance', form);
    setSavedMessage('Appearance preferences applied and saved locally.');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <h3 className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]">
          Appearance
        </h3>
        <p className="mt-1 text-[13px] text-[#575757]">
          Choose theme mode and spacing density for the dashboard workspace. Currently active:{' '}
          <strong className="text-[#0d0d0d] capitalize">{resolvedTheme}</strong>.
        </p>
      </div>

      {/* Theme Selection */}
      <div className="space-y-2.5">
        <span className="block text-[12.5px] font-semibold text-[#0d0d0d]">Color Theme</span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {themes.map((t) => {
            const Icon = t.icon;
            const active = form.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setForm({ ...form, theme: t.id })}
                aria-pressed={active}
                className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                  active
                    ? 'border-[#0099ff] bg-[#0099ff]/[0.07] ring-2 ring-[#0099ff]/15'
                    : 'border-[#e3e3e3] bg-[#fafbfc] hover:border-[#0099ff]/40'
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${active ? 'text-[#0099ff]' : 'text-[#575757]'}`}
                  aria-hidden="true"
                />
                <p className="mt-2.5 text-[13.5px] font-semibold text-[#0d0d0d]">{t.label}</p>
                <p className="mt-0.5 text-[11.5px] text-[#575757]">{t.hint}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Density Selection */}
      <div className="space-y-2.5">
        <span className="block text-[12.5px] font-semibold text-[#0d0d0d]">
          Interface Density
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {densities.map((d) => {
            const active = form.density === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setForm({ ...form, density: d.id })}
                aria-pressed={active}
                className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                  active
                    ? 'border-[#0099ff] bg-[#0099ff]/[0.07] ring-2 ring-[#0099ff]/15'
                    : 'border-[#e3e3e3] bg-[#fafbfc] hover:border-[#0099ff]/40'
                }`}
              >
                <p className="text-[13.5px] font-semibold text-[#0d0d0d]">{d.label}</p>
                <p className="mt-0.5 text-[12px] text-[#575757]">{d.hint}</p>
              </button>
            );
          })}
        </div>
      </div>

      <SettingsFormFooter
        isDirty={isDirty}
        error=""
        savedMessage={savedMessage}
        onCancel={() => {
          setForm(settings.appearance);
          setSavedMessage('');
        }}
      />
    </form>
  );
}

export function DataManagementSettingsSection() {
  const { leads, outreachActivities, followUps, clearAllWorkspaceData, storageMode, supabaseStatus } =
    useLeadsWorkspace();
  const { resetAllSettings } = usePlatformSettings();

  const [confirmAction, setConfirmAction] = useState<'clear-data' | 'reset-settings' | null>(
    null
  );
  const [actionMessage, setActionMessage] = useState('');

  const analyticsBundle = useMemo(
    () =>
      computeAnalyticsReport({
        leads,
        outreachActivities,
        followUps,
        rangeKey: 'last-30-days',
      }),
    [leads, outreachActivities, followUps]
  );

  const hasRecords =
    leads.length > 0 || outreachActivities.length > 0 || followUps.length > 0;

  const handleConfirm = () => {
    if (confirmAction === 'clear-data') {
      clearAllWorkspaceData();
      setActionMessage('All local business, outreach, and follow-up records have been cleared.');
    } else if (confirmAction === 'reset-settings') {
      resetAllSettings();
      setActionMessage('Platform settings have been reset to defaults.');
    }
    setConfirmAction(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]">
          Data Management
        </h3>
        <p className="mt-1 text-[13px] text-[#575757]">
          {storageMode === 'supabase'
            ? 'Connected to Supabase PostgreSQL for persistent workspace storage.'
            : `Storage mode: Local Browser Storage (Supabase status: ${
                supabaseStatus === 'not-configured'
                  ? 'Not connected — missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY'
                  : 'Configured — waiting for authenticated workspace session'
              }).`}
        </p>
      </div>

      {actionMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800"
        >
          {actionMessage}
        </div>
      )}

      {/* Actual Record Counts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-2xl border border-[#e3e3e3] bg-[#fafbfc] p-4">
          <div className="flex items-center justify-between text-[#575757]">
            <span className="text-[12px] font-medium">Total Business Records</span>
            <Database className="h-4 w-4 text-[#0099ff]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display-leo text-[26px] font-bold text-[#0d0d0d] tabular-nums">
            {leads.length}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e3e3e3] bg-[#fafbfc] p-4">
          <div className="flex items-center justify-between text-[#575757]">
            <span className="text-[12px] font-medium">Total Outreach Records</span>
            <Database className="h-4 w-4 text-[#0099ff]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display-leo text-[26px] font-bold text-[#0d0d0d] tabular-nums">
            {outreachActivities.length}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e3e3e3] bg-[#fafbfc] p-4">
          <div className="flex items-center justify-between text-[#575757]">
            <span className="text-[12px] font-medium">Scheduled Follow-ups</span>
            <Database className="h-4 w-4 text-[#0099ff]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display-leo text-[26px] font-bold text-[#0d0d0d] tabular-nums">
            {followUps.length}
          </p>
        </div>
      </div>

      {/* Export Controls */}
      <div className="rounded-2xl border border-[#e3e3e3] bg-[#fafbfc] p-5 space-y-3">
        <h4 className="text-[14px] font-semibold text-[#0d0d0d]">Data Export</h4>
        <p className="text-[12.5px] text-[#575757]">
          Export actual local business leads or analytics totals as CSV. Exports are disabled when
          no records exist.
        </p>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            disabled={leads.length === 0}
            onClick={() => exportLeadsToCsv(leads)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] font-semibold ${
              leads.length > 0
                ? 'bg-[#0d0d0d] hover:bg-[#0099ff] text-white cursor-pointer'
                : 'bg-[#e5e7eb] text-[#6b7280] cursor-not-allowed'
            }`}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export Leads CSV</span>
          </button>

          <button
            type="button"
            disabled={!analyticsBundle.hasAnyData}
            onClick={() => downloadAnalyticsReportCsv(analyticsBundle)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] font-semibold ${
              analyticsBundle.hasAnyData
                ? 'bg-[#0099ff] hover:bg-[#0077ff] text-white cursor-pointer'
                : 'bg-[#e5e7eb] text-[#6b7280] cursor-not-allowed'
            }`}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export Analytics CSV</span>
          </button>
        </div>
      </div>

      {/* Destructive Actions (Confirmation Required) */}
      <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5 space-y-3">
        <div className="flex items-center gap-2 text-rose-700">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <h4 className="text-[14px] font-semibold">Reset &amp; Clear Local Data</h4>
        </div>
        <p className="text-[12.5px] text-[#575757]">
          Destructive actions require explicit confirmation and only affect your current browser
          storage.
        </p>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            disabled={!hasRecords}
            onClick={() => setConfirmAction('clear-data')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] font-semibold ${
              hasRecords
                ? 'bg-rose-600 hover:bg-rose-700 text-white cursor-pointer'
                : 'bg-[#e5e7eb] text-[#6b7280] cursor-not-allowed'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear Local Records</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmAction('reset-settings')}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f1f5f9] text-[#0d0d0d] px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Settings to Defaults</span>
          </button>
        </div>
      </div>

      {/* Confirmation Dialog */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="data-confirm-title"
        >
          <div
            onClick={() => setConfirmAction(null)}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-[420px] rounded-2xl border border-[#e3e3e3] bg-white p-6 shadow-2xl">
            <h4
              id="data-confirm-title"
              className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]"
            >
              {confirmAction === 'clear-data'
                ? 'Confirm Clear Local Records'
                : 'Confirm Settings Reset'}
            </h4>
            <p className="mt-2 text-[13px] text-[#575757] leading-relaxed">
              {confirmAction === 'clear-data'
                ? `This will permanently remove ${leads.length} business record(s), ${outreachActivities.length} outreach record(s), and ${followUps.length} follow-up(s) from browser storage.`
                : 'This will reset all local platform preferences (including theme, profile, and workspace defaults) back to their initial values.'}
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="rounded-full border border-[#e3e3e3] px-4 py-2 text-[13px] font-medium text-[#0d0d0d] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="rounded-full bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-[13px] font-semibold cursor-pointer"
              >
                Confirm Action
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function SecuritySettingsSection() {
  const securityTopics = [
    {
      icon: Lock,
      title: 'Password Management (Placeholder)',
      status: 'Auth not connected',
      detail:
        'Password updates, reset flows, and credential verification will be enabled once backend authentication (Supabase Auth) is connected in a later stage.',
    },
    {
      icon: ShieldCheck,
      title: 'Session Management (Placeholder)',
      status: 'Local session only',
      detail:
        'Active device sessions, token rotation, and sign-out across devices require server-side session management.',
    },
    {
      icon: ShieldCheck,
      title: 'Role-Based Access Control (Placeholder)',
      status: 'Pending team auth',
      detail:
        'Admin, Manager, and Outreach Executive permissions will be enforced via server-side Row-Level Security (RLS) policies.',
    },
    {
      icon: KeyRound,
      title: 'API Key Security Guidance',
      status: 'Best practice',
      detail:
        'Never store Gemini, Google Maps, Places, or WhatsApp Cloud API keys in frontend React code or browser localStorage. All secrets must stay on the server or edge functions.',
    },
    {
      icon: Database,
      title: 'Data Privacy Information',
      status: 'Local workspace',
      detail:
        'Currently, non-sensitive preferences and any manually managed records remain solely inside your local browser storage. No external servers or third-party trackers receive workspace records.',
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]">
          Security &amp; Privacy
        </h3>
        <p className="mt-1 text-[13px] text-[#575757]">
          Authentication and server-side security controls will be configured in a later stage.
        </p>
      </div>

      <div className="space-y-3">
        {securityTopics.map((topic) => {
          const Icon = topic.icon;
          return (
            <div
              key={topic.title}
              className="rounded-2xl border border-[#e3e3e3] bg-[#fafbfc] p-4 sm:p-5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="grid place-items-center h-8 w-8 rounded-xl bg-white border border-[#e3e3e3] text-[#0099ff]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h4 className="font-display-leo text-[14.5px] font-semibold text-[#0d0d0d]">
                    {topic.title}
                  </h4>
                </div>
                <span className="rounded-full border border-[#e3e3e3] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#575757]">
                  {topic.status}
                </span>
              </div>
              <p className="text-[12.5px] text-[#575757] leading-relaxed">{topic.detail}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
