import { useEffect, useState } from 'react';
import { Info, Plus, Upload, UserPlus, Users, X } from 'lucide-react';
import leoaxisLogo from '../../../assets/leoaxis-logo.webp';
import { usePlatformSettings } from '../../../context/SettingsContext';
import {
  GeneralSettings,
  ProfileSettings,
  WorkspaceSettings,
} from '../../../types/settings';
import { isValidHttpUrl } from '../../../utils/leadUtils';
import { SettingsFormFooter } from './SettingsFormFooter';

export function GeneralSettingsSection() {
  const { settings, updateSettingsSection } = usePlatformSettings();
  const [form, setForm] = useState<GeneralSettings>(settings.general);
  const [error, setError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');

  useEffect(() => {
    setForm(settings.general);
  }, [settings.general]);

  const isDirty = JSON.stringify(form) !== JSON.stringify(settings.general);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.platformName.trim() || !form.workspaceName.trim() || !form.companyName.trim()) {
      setError('Platform name, workspace name, and company name are required.');
      setSavedMessage('');
      return;
    }
    if (form.companyWebsite.trim() && !isValidHttpUrl(form.companyWebsite)) {
      setError('Please enter a valid http:// or https:// company website URL.');
      setSavedMessage('');
      return;
    }
    setError('');
    updateSettingsSection('general', {
      ...form,
      platformName: form.platformName.trim(),
      workspaceName: form.workspaceName.trim(),
      companyName: form.companyName.trim(),
      companyWebsite: form.companyWebsite.trim(),
    });
    setSavedMessage('General settings saved to local browser preferences.');
  };

  const handleCancel = () => {
    setForm(settings.general);
    setError('');
    setSavedMessage('');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h3 className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]">
          General Settings
        </h3>
        <p className="mt-1 text-[13px] text-[#575757]">
          Core platform identity and regional formatting preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Platform Name *
          </span>
          <input
            type="text"
            required
            value={form.platformName}
            onChange={(e) => setForm({ ...form, platformName: e.target.value })}
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Workspace Name *
          </span>
          <input
            type="text"
            required
            value={form.workspaceName}
            onChange={(e) => setForm({ ...form, workspaceName: e.target.value })}
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Company Name *
          </span>
          <input
            type="text"
            required
            value={form.companyName}
            onChange={(e) => setForm({ ...form, companyName: e.target.value })}
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Company Website
          </span>
          <input
            type="url"
            value={form.companyWebsite}
            onChange={(e) => setForm({ ...form, companyWebsite: e.target.value })}
            placeholder="https://www.leoaxis.com/"
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Default Country
          </span>
          <select
            value={form.defaultCountry}
            onChange={(e) => setForm({ ...form, defaultCountry: e.target.value })}
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
          >
            <option value="India">India</option>
            <option value="Ireland">Ireland</option>
            <option value="United Kingdom">United Kingdom</option>
            <option value="United States">United States</option>
          </select>
        </label>

        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Default Timezone
          </span>
          <select
            value={form.defaultTimezone}
            onChange={(e) => setForm({ ...form, defaultTimezone: e.target.value })}
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
          >
            <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
            <option value="Europe/Dublin">Europe/Dublin (GMT/IST)</option>
            <option value="UTC">UTC</option>
          </select>
        </label>

        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Default Date Format
          </span>
          <select
            value={form.defaultDateFormat}
            onChange={(e) =>
              setForm({
                ...form,
                defaultDateFormat: e.target.value as GeneralSettings['defaultDateFormat'],
              })
            }
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
          >
            <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            <option value="DD/MM/YYYY">DD/MM/YYYY</option>
            <option value="MM/DD/YYYY">MM/DD/YYYY</option>
          </select>
        </label>

        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Default Currency
          </span>
          <select
            value={form.defaultCurrency}
            onChange={(e) =>
              setForm({
                ...form,
                defaultCurrency: e.target.value as GeneralSettings['defaultCurrency'],
              })
            }
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
          >
            <option value="INR">INR (₹)</option>
            <option value="EUR">EUR (€)</option>
            <option value="USD">USD ($)</option>
          </select>
        </label>
      </div>

      <SettingsFormFooter
        isDirty={isDirty}
        error={error}
        savedMessage={savedMessage}
        onCancel={handleCancel}
      />
    </form>
  );
}

export function ProfileSettingsSection() {
  const { settings, updateSettingsSection } = usePlatformSettings();
  const [form, setForm] = useState<ProfileSettings>(settings.profile);
  const [error, setError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');

  useEffect(() => {
    setForm(settings.profile);
  }, [settings.profile]);

  const isDirty = JSON.stringify(form) !== JSON.stringify(settings.profile);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file for your profile photo.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, photoDataUrl: reader.result as string }));
        setError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      setError('Full name is required when saving profile details.');
      setSavedMessage('');
      return;
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('Please enter a valid email address.');
      setSavedMessage('');
      return;
    }
    if (form.phone.trim() && form.phone.replace(/\D/g, '').length < 7) {
      setError('Please enter a valid phone number (at least 7 digits).');
      setSavedMessage('');
      return;
    }
    setError('');
    updateSettingsSection('profile', {
      ...form,
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      jobTitle: form.jobTitle.trim(),
    });
    setSavedMessage('Profile details updated locally in this browser.');
  };

  const handleCancel = () => {
    setForm(settings.profile);
    setError('');
    setSavedMessage('');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h3 className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]">
          Profile Settings
        </h3>
        <p className="mt-1 text-[13px] text-[#575757]">
          Enter your personal profile details. No details are prefilled until you save them.
        </p>
      </div>

      {/* Photo Upload */}
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#ececec] bg-[#f9fafb] p-4">
        {form.photoDataUrl ? (
          <img
            src={form.photoDataUrl}
            alt="Profile preview"
            className="h-14 w-14 rounded-full object-cover border border-[#e3e3e3]"
          />
        ) : (
          <div className="grid place-items-center h-14 w-14 rounded-full bg-[#0d0d0d] text-white text-[15px] font-semibold">
            {form.fullName.trim()
              ? form.fullName.trim().slice(0, 2).toUpperCase()
              : 'LW'}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f1f5f9] px-3.5 py-1.5 text-[12.5px] font-medium text-[#0d0d0d] cursor-pointer">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload Photo</span>
            <input type="file" accept="image/*" onChange={handlePhotoUpload} className="sr-only" />
          </label>
          {form.photoDataUrl && (
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, photoDataUrl: null }))}
              className="rounded-full border border-[#e3e3e3] px-3 py-1.5 text-[12px] text-[#575757] hover:text-rose-600 cursor-pointer"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Full Name *
          </span>
          <input
            type="text"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            placeholder="Enter your full name"
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Email Address
          </span>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="Enter your email address"
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Phone Number
          </span>
          <input
            type="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="Enter phone number"
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Job Title
          </span>
          <input
            type="text"
            value={form.jobTitle}
            onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
            placeholder="e.g. Business Development"
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          />
        </label>
      </div>

      <SettingsFormFooter
        isDirty={isDirty}
        error={error}
        savedMessage={savedMessage}
        onCancel={handleCancel}
        localOnlyLabel="Stored locally in browser until user authentication is connected"
      />
    </form>
  );
}

export function WorkspaceSettingsSection() {
  const { settings, updateSettingsSection } = usePlatformSettings();
  const [form, setForm] = useState<WorkspaceSettings>(settings.workspace);
  const [newSector, setNewSector] = useState('');
  const [error, setError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');

  useEffect(() => {
    setForm(settings.workspace);
  }, [settings.workspace]);

  const isDirty = JSON.stringify(form) !== JSON.stringify(settings.workspace);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, logoDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const addSector = () => {
    const trimmed = newSector.trim();
    if (!trimmed) return;
    if (form.defaultBusinessSectors.includes(trimmed)) return;
    setForm((prev) => ({
      ...prev,
      defaultBusinessSectors: [...prev.defaultBusinessSectors, trimmed],
    }));
    setNewSector('');
  };

  const removeSector = (sector: string) => {
    setForm((prev) => ({
      ...prev,
      defaultBusinessSectors: prev.defaultBusinessSectors.filter((s) => s !== sector),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.workspaceName.trim()) {
      setError('Workspace name is required.');
      setSavedMessage('');
      return;
    }
    setError('');
    updateSettingsSection('workspace', {
      ...form,
      workspaceName: form.workspaceName.trim(),
      description: form.description.trim(),
      defaultLeadLocation: form.defaultLeadLocation.trim(),
    });
    setSavedMessage('Workspace settings saved locally.');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h3 className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]">
          Workspace Settings
        </h3>
        <p className="mt-1 text-[13px] text-[#575757]">
          Configure default discovery regions, target business sectors, and workspace preferences.
        </p>
      </div>

      {/* Workspace Logo */}
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#ececec] bg-[#f9fafb] p-4">
        <img
          src={form.logoDataUrl || leoaxisLogo}
          alt="Workspace logo"
          className="h-12 w-12 rounded-xl object-contain bg-white p-1 border border-[#e3e3e3]"
        />
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f1f5f9] px-3.5 py-1.5 text-[12.5px] font-medium text-[#0d0d0d] cursor-pointer">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Change Logo</span>
            <input type="file" accept="image/*" onChange={handleLogoUpload} className="sr-only" />
          </label>
          {form.logoDataUrl && (
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, logoDataUrl: null }))}
              className="rounded-full border border-[#e3e3e3] px-3 py-1.5 text-[12px] text-[#575757] cursor-pointer"
            >
              Reset to LeoAxis logo
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Workspace Name *
          </span>
          <input
            type="text"
            required
            value={form.workspaceName}
            onChange={(e) => setForm({ ...form, workspaceName: e.target.value })}
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
          />
        </label>

        <label className="block">
          <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
            Default Lead Location
          </span>
          <input
            type="text"
            value={form.defaultLeadLocation}
            onChange={(e) => setForm({ ...form, defaultLeadLocation: e.target.value })}
            placeholder="Optional default city or region"
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
          />
        </label>
      </div>

      <label className="block">
        <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
          Workspace Description
        </span>
        <textarea
          rows={3}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Optional description for your lead workspace"
          className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
        />
      </label>

      {/* Default Business Sectors */}
      <div>
        <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
          Default Business Sectors
        </span>
        <div className="flex gap-2">
          <input
            type="text"
            value={newSector}
            onChange={(e) => setNewSector(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addSector();
              }
            }}
            placeholder="Add a sector (e.g. Healthcare)"
            className="flex-1 rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
          />
          <button
            type="button"
            onClick={addSector}
            className="inline-flex items-center gap-1 rounded-xl bg-[#0d0d0d] hover:bg-[#0099ff] text-white px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          {form.defaultBusinessSectors.length === 0 ? (
            <span className="text-[12px] text-[#64748b]">No default sectors configured yet.</span>
          ) : (
            form.defaultBusinessSectors.map((sector) => (
              <span
                key={sector}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-[#f8fafc] px-3 py-1 text-[12px] font-medium text-[#0d0d0d]"
              >
                <span>{sector}</span>
                <button
                  type="button"
                  onClick={() => removeSector(sector)}
                  aria-label={`Remove ${sector}`}
                  className="text-[#64748b] hover:text-rose-600 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))
          )}
        </div>
      </div>

      {/* Workspace Preference Toggle */}
      <label className="flex items-center justify-between gap-4 rounded-2xl border border-[#ececec] bg-[#f9fafb] p-4 cursor-pointer">
        <div>
          <p className="text-[13px] font-semibold text-[#0d0d0d]">
            Open detail drawer on table row click
          </p>
          <p className="text-[12px] text-[#575757]">
            Quickly inspect business details when selecting rows in All Leads and Outreach.
          </p>
        </div>
        <input
          type="checkbox"
          checked={form.openDetailDrawerOnRowClick}
          onChange={(e) =>
            setForm({ ...form, openDetailDrawerOnRowClick: e.target.checked })
          }
          className="h-4 w-4 accent-[#0099ff]"
        />
      </label>

      <SettingsFormFooter
        isDirty={isDirty}
        error={error}
        savedMessage={savedMessage}
        onCancel={() => {
          setForm(settings.workspace);
          setError('');
          setSavedMessage('');
        }}
      />
    </form>
  );
}

export function TeamManagementSection() {
  const [showPlaceholderNotice, setShowPlaceholderNotice] = useState(false);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]">
            Team Management
          </h3>
          <p className="mt-1 text-[13px] text-[#575757]">
            Manage team roles, member invitations, and lead assignment permissions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPlaceholderNotice(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white text-[13px] font-semibold px-4 py-2 transition-colors cursor-pointer"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>Add Member</span>
        </button>
      </div>

      {showPlaceholderNotice && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-2xl border border-[#0099ff]/30 bg-[#0099ff]/[0.06] p-4 text-[13px] text-[#0d0d0d]"
        >
          <div className="flex items-start gap-2.5">
            <Info className="h-4 w-4 text-[#0099ff] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold">Team Invitations Placeholder</p>
              <p className="mt-0.5 text-[#575757]">
                Team member invitations and multi-user role management will be available after
                backend authentication is connected.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowPlaceholderNotice(false)}
            aria-label="Dismiss notice"
            className="text-[#575757] hover:text-[#0d0d0d] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Team Table Header + Empty State */}
      <div className="rounded-2xl border border-[#e3e3e3] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[#ececec] bg-[#fafbfc] text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
                <th className="py-3 px-4">Team Member</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Invitation Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={4} className="py-12 px-6 text-center">
                  <div className="mx-auto mb-3 grid place-items-center h-11 w-11 rounded-2xl bg-[#f1f5f9] text-[#64748b]">
                    <Users className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="font-display-leo text-[16px] font-semibold text-[#0d0d0d]">
                    No team members configured yet.
                  </p>
                  <p className="mt-1 text-[12.5px] text-[#575757] max-w-[400px] mx-auto">
                    Employee accounts and role invitations will appear here once backend
                    authentication is connected.
                  </p>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
