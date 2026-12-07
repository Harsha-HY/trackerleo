import { useEffect, useState } from 'react';
import { Info, Loader2, Plug, Plus, RefreshCw, Settings2, X } from 'lucide-react';
import { useLeadsWorkspace } from '../../../context/LeadsContext';
import { usePlatformSettings } from '../../../context/SettingsContext';
import { INTEGRATIONS_CATALOG } from '../../../data/settingsData';
import { getSupabaseClient, getSupabaseConfigStatus } from '../../../lib/supabaseClient';
import {
  BackendHealthStatus,
  checkBackendHealth,
} from '../../../services/businessSearchApi';
import {
  IntegrationMetadata,
  LeadManagementSettings,
  NotificationSettings,
} from '../../../types/settings';
import { SettingsFormFooter } from './SettingsFormFooter';

export function LeadManagementSettingsSection() {
  const { settings, updateSettingsSection } = usePlatformSettings();
  const [form, setForm] = useState<LeadManagementSettings>(settings.leadManagement);
  const [newCategory, setNewCategory] = useState('');
  const [error, setError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');

  useEffect(() => {
    setForm(settings.leadManagement);
  }, [settings.leadManagement]);

  const isDirty = JSON.stringify(form) !== JSON.stringify(settings.leadManagement);

  const addCategory = () => {
    const trimmed = newCategory.trim();
    if (!trimmed || form.businessCategories.includes(trimmed)) return;
    setForm((prev) => ({
      ...prev,
      businessCategories: [...prev.businessCategories, trimmed],
    }));
    setNewCategory('');
  };

  const removeCategory = (cat: string) => {
    setForm((prev) => ({
      ...prev,
      businessCategories: prev.businessCategories.filter((c) => c !== cat),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.businessCategories.length === 0) {
      setError('Keep at least one business category configured.');
      setSavedMessage('');
      return;
    }
    setError('');
    updateSettingsSection('leadManagement', form);
    setSavedMessage(
      'Lead management preferences saved locally. Existing business records were not altered.'
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h3 className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]">
          Lead Management Preferences
        </h3>
        <p className="mt-1 text-[13px] text-[#575757]">
          Configure classification, duplicate checks, and table display defaults. Changing these
          preferences does not alter existing records.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Default Lead Priority
          </span>
          <select
            value={form.defaultLeadPriority}
            onChange={(e) =>
              setForm({
                ...form,
                defaultLeadPriority: e.target.value as LeadManagementSettings['defaultLeadPriority'],
              })
            }
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
          >
            <option value="Unverified">Unverified (until website checked)</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
          </select>
        </label>

        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Website Status Classification
          </span>
          <select
            value={form.websiteClassificationRule}
            onChange={(e) =>
              setForm({
                ...form,
                websiteClassificationRule: e.target
                  .value as LeadManagementSettings['websiteClassificationRule'],
              })
            }
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
          >
            <option value="strict-verification">
              Require explicit verification (never infer No Website)
            </option>
            <option value="mark-unknown-until-checked">
              Mark unverified links as Unknown until checked
            </option>
          </select>
        </label>

        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Duplicate Detection Preference
          </span>
          <select
            value={form.duplicateDetectionMode}
            onChange={(e) =>
              setForm({
                ...form,
                duplicateDetectionMode: e.target
                  .value as LeadManagementSettings['duplicateDetectionMode'],
              })
            }
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
          >
            <option value="name-and-location">Match by Business Name + Location</option>
            <option value="phone-number">Match by Phone Number</option>
            <option value="disabled">Disabled</option>
          </select>
        </label>

        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Default Lead Sorting
          </span>
          <select
            value={form.defaultLeadSorting}
            onChange={(e) =>
              setForm({
                ...form,
                defaultLeadSorting: e.target.value as LeadManagementSettings['defaultLeadSorting'],
              })
            }
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
          >
            <option value="newest">Newest Discovered First</option>
            <option value="oldest">Oldest Discovered First</option>
            <option value="name-asc">Business Name (A–Z)</option>
            <option value="priority-high">Highest Priority First</option>
          </select>
        </label>

        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Default Page Size
          </span>
          <select
            value={form.defaultPageSize}
            onChange={(e) =>
              setForm({
                ...form,
                defaultPageSize: Number(e.target.value) as LeadManagementSettings['defaultPageSize'],
              })
            }
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
          >
            <option value={10}>10 rows per page</option>
            <option value={25}>25 rows per page</option>
            <option value={50}>50 rows per page</option>
          </select>
        </label>
      </div>

      {/* Business Categories */}
      <div>
        <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
          Business Categories
        </span>
        <div className="flex gap-2">
          <input
            type="text"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCategory();
              }
            }}
            placeholder="Add business category..."
            className="flex-1 rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
          />
          <button
            type="button"
            onClick={addCategory}
            className="inline-flex items-center gap-1 rounded-xl bg-[#0d0d0d] hover:bg-[#0099ff] text-white px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {form.businessCategories.map((cat) => (
            <span
              key={cat}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-[#f8fafc] px-3 py-1 text-[12px] font-medium text-[#0d0d0d]"
            >
              <span>{cat}</span>
              <button
                type="button"
                onClick={() => removeCategory(cat)}
                aria-label={`Remove ${cat}`}
                className="text-[#64748b] hover:text-rose-600 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      </div>

      {/* Default Outreach Message & PDF Import Preferences */}
      <div className="space-y-4 border-t border-[#ececec] pt-4">
        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Default Outreach / WhatsApp Template
          </span>
          <textarea
            rows={3}
            value={form.defaultOutreachMessage}
            onChange={(e) =>
              setForm({ ...form, defaultOutreachMessage: e.target.value })
            }
            placeholder="Use {{businessName}} to dynamically insert the business name."
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
          />
          <span className="mt-1 block text-[11px] text-[#64748b]">
            Used as the editable starter draft when launching WhatsApp outreach.
          </span>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex items-start gap-2.5 rounded-xl border border-[#e3e3e3] bg-[#f8fafc] p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.autoSelectValidPdfRecords}
              onChange={(e) =>
                setForm({ ...form, autoSelectValidPdfRecords: e.target.checked })
              }
              className="mt-0.5 h-4 w-4 rounded border-[#cbd5e1] text-[#0099ff]"
            />
            <span className="text-[12.5px] text-[#0d0d0d]">
              <strong>Auto-select valid PDF rows</strong>
              <span className="block text-[11px] text-[#575757]">
                Pre-select non-duplicate, valid extracted rows in Review Table.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 rounded-xl border border-[#e3e3e3] bg-[#f8fafc] p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.storeOriginalPdfInSupabase}
              onChange={(e) =>
                setForm({ ...form, storeOriginalPdfInSupabase: e.target.checked })
              }
              className="mt-0.5 h-4 w-4 rounded border-[#cbd5e1] text-[#0099ff]"
            />
            <span className="text-[12.5px] text-[#0d0d0d]">
              <strong>Store PDF binaries in Supabase</strong>
              <span className="block text-[11px] text-[#575757]">
                Upload original PDFs to Supabase Storage when authenticated.
              </span>
            </span>
          </label>
        </div>
      </div>

      <SettingsFormFooter
        isDirty={isDirty}
        error={error}
        savedMessage={savedMessage}
        onCancel={() => {
          setForm(settings.leadManagement);
          setError('');
          setSavedMessage('');
        }}
      />
    </form>
  );
}

export function NotificationsSettingsSection() {
  const { settings, updateSettingsSection } = usePlatformSettings();
  const [form, setForm] = useState<NotificationSettings>(settings.notifications);
  const [savedMessage, setSavedMessage] = useState('');

  useEffect(() => {
    setForm(settings.notifications);
  }, [settings.notifications]);

  const isDirty = JSON.stringify(form) !== JSON.stringify(settings.notifications);

  const items: {
    key: keyof NotificationSettings;
    title: string;
    description: string;
  }[] = [
    {
      key: 'followUpReminders',
      title: 'Follow-up reminders',
      description: 'Show reminders for scheduled follow-ups that are due today or overdue.',
    },
    {
      key: 'newLeadNotifications',
      title: 'New lead notifications',
      description: 'Notify in workspace when new business records are discovered.',
    },
    {
      key: 'outreachResponseNotifications',
      title: 'Outreach response notifications',
      description: 'Highlight status updates when prospects are marked Interested or Converted.',
    },
    {
      key: 'weeklyAnalyticsSummary',
      title: 'Weekly analytics summary',
      description: 'Preference for receiving weekly discovery and outreach summaries.',
    },
    {
      key: 'emailNotifications',
      title: 'Email notification preference',
      description: 'Enable email delivery preference once backend email transport is configured.',
    },
    {
      key: 'inAppNotifications',
      title: 'In-app notification preference',
      description: 'Display alerts inside the workspace notification bell menu.',
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettingsSection('notifications', form);
    setSavedMessage('Notification preferences saved locally.');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h3 className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]">
          Notification Preferences
        </h3>
        <p className="mt-1 text-[13px] text-[#575757]">
          Configure your frontend notification preferences.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-[#e3e3e3] bg-[#f8fafc] p-4 text-[12.5px] text-[#575757]">
        <Info className="h-4 w-4 text-[#0099ff] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          These are frontend preferences only. Automated emails and push notifications are not
          currently being sent until backend messaging services are connected.
        </span>
      </div>

      <div className="space-y-2.5">
        {items.map((item) => (
          <label
            key={item.key}
            className="flex items-center justify-between gap-4 rounded-2xl border border-[#ececec] bg-[#f9fafb] px-4 py-3.5 cursor-pointer hover:border-[#0099ff]/35 transition-colors"
          >
            <div>
              <p className="text-[13.5px] font-semibold text-[#0d0d0d]">{item.title}</p>
              <p className="text-[12px] text-[#575757]">{item.description}</p>
            </div>
            <input
              type="checkbox"
              checked={form[item.key]}
              onChange={(e) => setForm({ ...form, [item.key]: e.target.checked })}
              className="h-4 w-4 accent-[#0099ff] shrink-0"
            />
          </label>
        ))}
      </div>

      <SettingsFormFooter
        isDirty={isDirty}
        error=""
        savedMessage={savedMessage}
        onCancel={() => {
          setForm(settings.notifications);
          setSavedMessage('');
        }}
      />
    </form>
  );
}

export function IntegrationsSettingsSection() {
  const [selectedIntegration, setSelectedIntegration] = useState<IntegrationMetadata | null>(
    null
  );
  const [backendHealth, setBackendHealth] = useState<BackendHealthStatus | null>(null);
  const [supabaseLiveOk, setSupabaseLiveOk] = useState<boolean | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [lastTestedAt, setLastTestedAt] = useState<string | null>(null);
  const { supabaseStatus } = useLeadsWorkspace();
  const supabaseConfig = getSupabaseConfigStatus();

  const runLiveTests = async () => {
    setIsTesting(true);
    const health = await checkBackendHealth();
    setBackendHealth(health);

    const client = getSupabaseClient();
    if (client) {
      try {
        const { error } = await client
          .from('businesses')
          .select('id', { count: 'exact', head: true });
        setSupabaseLiveOk(!error);
      } catch {
        setSupabaseLiveOk(false);
      }
    } else {
      setSupabaseLiveOk(false);
    }

    setLastTestedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    setIsTesting(false);
  };

  useEffect(() => {
    void runLiveTests();
  }, []);

  const resolveStatusLabel = (item: IntegrationMetadata) => {
    if (item.id === 'gemini-api') {
      return backendHealth?.gemini_configured
        ? `Connected (${backendHealth.model})`
        : 'Not connected';
    }
    if (item.id === 'google-places-api') {
      if (!backendHealth?.places_configured) return 'Not connected';
      return backendHealth.places_provider === 'google_places'
        ? 'Connected (Backend)'
        : `Connected (${backendHealth.places_provider} fallback)`;
    }
    if (item.id !== 'supabase') return item.status;
    if (supabaseStatus === 'connected' && supabaseLiveOk) return 'Connected (Verified)';
    if (supabaseStatus === 'connected') return 'Connected';
    if (supabaseLiveOk) return 'Reachable (Sign-in required)';
    if (supabaseStatus === 'auth-required') return 'Configured (Sign-in required)';
    return 'Not connected';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]">
            Integrations
          </h3>
          <p className="mt-1 text-[13px] text-[#575757]">
            External AI, mapping, database, and messaging integrations. No API keys are stored or
            exposed in the browser.
          </p>
        </div>
        <button
          type="button"
          disabled={isTesting}
          onClick={() => void runLiveTests()}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white px-4 py-2 text-[12px] font-semibold text-[#0d0d0d] hover:bg-[#f4f6f8] disabled:opacity-60 cursor-pointer"
        >
          {isTesting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>
            {isTesting
              ? 'Testing...'
              : lastTestedAt
                ? `Re-test Connections (${lastTestedAt})`
                : 'Test Connections'}
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {INTEGRATIONS_CATALOG.map((item) => {
          const statusLabel = resolveStatusLabel(item);
          const isConnected = statusLabel === 'Connected';
          return (
            <div
              key={item.id}
              className="rounded-2xl border border-[#e3e3e3] bg-[#fafbfc] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="grid place-items-center h-9 w-9 rounded-xl bg-white border border-[#e3e3e3] text-[#0099ff]">
                      <Plug className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h4 className="font-display-leo text-[15px] font-semibold text-[#0d0d0d]">
                      {item.name}
                    </h4>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      isConnected || statusLabel.startsWith('Connected')
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-100 text-slate-700'
                    }`}
                  >
                    {statusLabel}
                  </span>
                </div>

                <p className="text-[12.5px] font-medium text-[#0d0d0d]">{item.purpose}</p>
                <p className="text-[12px] text-[#575757] leading-relaxed">{item.explanation}</p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedIntegration(item)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#0d0d0d] hover:text-white px-4 py-2 text-[12.5px] font-semibold text-[#0d0d0d] transition-colors cursor-pointer"
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Configure</span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Configure Placeholder Modal */}
      {selectedIntegration && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="integration-modal-title"
        >
          <div
            onClick={() => setSelectedIntegration(null)}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-[480px] rounded-3xl border border-[#e3e3e3] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  {resolveStatusLabel(selectedIntegration)}
                </span>
                <h4
                  id="integration-modal-title"
                  className="mt-2 font-display-leo text-[18px] font-semibold text-[#0d0d0d]"
                >
                  {selectedIntegration.name} Setup
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedIntegration(null)}
                aria-label="Close integration setup guide"
                className="grid place-items-center h-8 w-8 rounded-full bg-[#f1f5f9] text-[#0d0d0d] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedIntegration.id === 'supabase' && !supabaseConfig.configured && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12.5px] text-amber-900">
                Missing environment variables:{' '}
                <strong>{supabaseConfig.missingVars.join(', ')}</strong>. See{' '}
                <code>supabase/README.md</code> and <code>.env.example</code>.
              </div>
            )}

            <p className="text-[13px] text-[#575757] leading-relaxed">
              {resolveStatusLabel(selectedIntegration).startsWith('Connected')
                ? 'This integration is tested and active on the backend. Credentials remain isolated server-side and are never stored in browser storage.'
                : 'This integration is not verified yet. For security, credentials are never entered or stored in browser local storage. Setup requires:'}
            </p>

            <ul className="space-y-2 text-[12.5px] text-[#0d0d0d]">
              {selectedIntegration.setupRequirements.map((req) => (
                <li
                  key={req}
                  className="flex items-start gap-2 rounded-xl border border-[#ececec] bg-[#f9fafb] p-3"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#0099ff] shrink-0" />
                  <span>{req}</span>
                </li>
              ))}
            </ul>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedIntegration(null)}
                className="rounded-full bg-[#0d0d0d] text-white px-5 py-2 text-[13px] font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
