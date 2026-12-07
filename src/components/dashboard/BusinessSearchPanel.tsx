import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Edit3,
  Globe,
  HelpCircle,
  Info,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react';
import { useLeadsWorkspace } from '../../context/LeadsContext';
import { DASHBOARD_NAV_META } from '../../data/dashboardData';
import {
  BackendHealthStatus,
  checkBackendHealth,
  parseBusinessSearchQuery,
  ParsedSearchIntent,
  PlacesSearchResponse,
  searchBusinessesWithPlaces,
  WebsiteFilterType,
} from '../../services/businessSearchApi';
import { PageHeader } from './PageHeader';
import { PlacesResultsList } from './PlacesResultsList';

const EXAMPLE_QUERIES = [
  'Find 30 salons in Mysuru without websites.',
  'Find 50 restaurants in Bengaluru.',
  'Find 20 hospitals in Mandya.',
  'Find educational institutions in Mysuru.',
  'Find real estate agencies without websites near Mysuru.',
];

const WEBSITE_FILTER_LABELS: Record<WebsiteFilterType, string> = {
  no_website: 'No Website',
  has_website: 'Has Website',
  any: 'Any Website Status',
  unknown: 'Unknown / Not Specified',
};

export function BusinessSearchPanel() {
  const [queryInput, setQueryInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [parsedIntent, setParsedIntent] = useState<ParsedSearchIntent | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState<ParsedSearchIntent | null>(null);
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [discoveryError, setDiscoveryError] = useState<{
    message: string;
    statusCode?: number;
  } | null>(null);
  const [placesResults, setPlacesResults] = useState<PlacesSearchResponse | null>(null);
  const [backendHealth, setBackendHealth] = useState<BackendHealthStatus | null>(null);

  const { leads, saveDiscoveredLead, updateLeadNotes, storageMode } = useLeadsWorkspace();
  const meta = DASHBOARD_NAV_META['business-search'];

  useEffect(() => {
    let active = true;
    checkBackendHealth().then((status) => {
      if (active) setBackendHealth(status);
    });
    return () => {
      active = false;
    };
  }, []);

  const runSearchParse = async (textToParse: string) => {
    setErrorMessage('');
    setDiscoveryError(null);
    setPlacesResults(null);
    setIsEditing(false);
    setLoading(true);

    const result = await parseBusinessSearchQuery(textToParse);
    setLoading(false);

    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }

    setParsedIntent(result.data);
    setEditDraft(result.data);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearchParse(queryInput);
  };

  const handleSelectExample = (example: string) => {
    setQueryInput(example);
    setErrorMessage('');
  };

  const handleSaveEdits = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDraft) return;
    const cleanedCategory = editDraft.business_category?.trim() || null;
    const cleanedLocation = editDraft.location?.trim() || null;
    const stillNeedsClarification = !cleanedCategory || !cleanedLocation;

    const updated: ParsedSearchIntent = {
      ...editDraft,
      business_category: cleanedCategory,
      location: cleanedLocation,
      clarification_required: stillNeedsClarification,
      clarification_question: stillNeedsClarification
        ? 'Please specify both a business category and a target location before confirming.'
        : null,
    };

    setParsedIntent(updated);
    setEditDraft(updated);
    setIsEditing(false);
  };

  const handleConfirmSearch = async () => {
    if (!parsedIntent) return;
    if (!parsedIntent.business_category || !parsedIntent.location) {
      setErrorMessage(
        'Both Business Category and Location are required before running Google Places search.'
      );
      return;
    }
    setErrorMessage('');
    setDiscoveryError(null);
    setPlacesResults(null);
    setDiscoverLoading(true);

    const result = await searchBusinessesWithPlaces({
      business_category: parsedIntent.business_category,
      location: parsedIntent.location,
      website_filter: parsedIntent.website_filter,
      requested_count: parsedIntent.requested_count,
      additional_constraints: parsedIntent.additional_constraints,
      original_query: parsedIntent.original_query,
    });

    setDiscoverLoading(false);

    if (!result.ok) {
      setDiscoveryError({
        message: result.error,
        statusCode: result.statusCode,
      });
      return;
    }

    setPlacesResults(result.data);
  };

  const confidencePercent = parsedIntent
    ? Math.round(parsedIntent.confidence_score * 100)
    : 0;

  const headerBadge = backendHealth
    ? `Gemini ${backendHealth.gemini_configured ? 'Ready' : 'Unconfigured'} • Directory ${
        backendHealth.places_configured
          ? `Ready (${backendHealth.places_provider ?? 'configured'})`
          : 'Key Required'
      }`
    : 'Gemini AI & Business Directory Search';

  return (
    <div className="space-y-6">
      <PageHeader
        title={meta.title}
        subtitle={meta.description}
        badgeText={headerBadge}
      />

      {/* Natural-Language Search Box */}
      <section className="rounded-3xl border border-[#e3e3e3] bg-white p-5 sm:p-7 shadow-[0_6px_28px_-14px_rgba(0,0,0,0.08)] space-y-5">
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <label
            htmlFor="ai-business-search-input"
            className="block text-[13px] font-semibold text-[#0d0d0d]"
          >
            Describe the business prospects you want to find
          </label>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Sparkles
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0099ff]"
                aria-hidden="true"
              />
              <input
                id="ai-business-search-input"
                type="text"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="e.g. Find 100 salons in Mysuru without websites."
                className="w-full rounded-2xl border border-[#e3e3e3] bg-[#f8fafc] pl-11 pr-4 py-3.5 text-[14.5px] text-[#0d0d0d] placeholder:text-[#8a8a8a] focus:border-[#0099ff] focus:bg-white focus:outline-none transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading || queryInput.trim().length < 3}
              className={`inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-[14px] font-semibold transition-colors shrink-0 ${
                loading || queryInput.trim().length < 3
                  ? 'bg-[#e5e7eb] text-[#6b7280] cursor-not-allowed'
                  : 'bg-[#0d0d0d] hover:bg-[#0099ff] text-white cursor-pointer'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Interpreting...</span>
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>Analyze Query</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Example Query Suggestions */}
        <div className="space-y-2">
          <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#64748b]">
            Example Queries
          </p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_QUERIES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => handleSelectExample(example)}
                className="rounded-full border border-[#e3e3e3] bg-[#f8fafc] hover:bg-[#0099ff]/10 hover:border-[#0099ff]/40 px-3.5 py-1.5 text-[12px] font-medium text-[#0d0d0d] transition-colors cursor-pointer"
              >
                {example}
              </button>
            ))}
          </div>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}
      </section>

      {/* Loading State */}
      {loading && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-[#e3e3e3] bg-white p-10 text-center space-y-3"
        >
          <Loader2
            className="mx-auto h-8 w-8 animate-spin text-[#0099ff]"
            aria-hidden="true"
          />
          <p className="font-display-leo text-[17px] font-semibold text-[#0d0d0d]">
            Interpreting your search request with Gemini AI...
          </p>
          <p className="text-[13px] text-[#575757]">
            Extracting business category, target location, website filter, and constraints.
          </p>
        </motion.section>
      )}

      {/* Parsed Search Intent Preview */}
      {!loading && parsedIntent && (
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-[#e3e3e3] bg-white p-5 sm:p-7 shadow-[0_6px_28px_-14px_rgba(0,0,0,0.08)] space-y-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#ececec]">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0099ff]/10 px-3 py-1 text-[11px] font-semibold text-[#0077ff]">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>Parsed Search Intent Preview</span>
              </span>
              <h3 className="mt-2 font-display-leo text-[20px] font-semibold text-[#0d0d0d]">
                Review Structured Parameters
              </h3>
              <p className="mt-0.5 text-[13px] text-[#575757]">
                Original query: <strong className="text-[#0d0d0d]">“{parsedIntent.original_query}”</strong>
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-[11px] font-medium text-[#64748b]">Confidence Score</p>
                <p className="font-display-leo text-[18px] font-bold text-[#0d0d0d] tabular-nums">
                  {confidencePercent}%
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditDraft(parsedIntent);
                  setIsEditing((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-[#f8fafc] hover:bg-[#e9edf2] px-4 py-2 text-[12.5px] font-semibold text-[#0d0d0d] cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEditing ? 'Cancel Edit' : 'Edit Parsed Fields'}</span>
              </button>
            </div>
          </div>

          {/* Clarification Needed Banner */}
          {parsedIntent.clarification_required && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[13px] text-amber-900"
            >
              <HelpCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">Clarification Recommended</p>
                <p>
                  {parsedIntent.clarification_question ??
                    'Some search details are missing or ambiguous. Edit the fields below or refine your query.'}
                </p>
              </div>
            </div>
          )}

          {isEditing && editDraft ? (
            <form onSubmit={handleSaveEdits} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1.5">
                    Business Category
                  </span>
                  <input
                    type="text"
                    value={editDraft.business_category ?? ''}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, business_category: e.target.value })
                    }
                    placeholder="e.g. salons, restaurants, hospitals"
                    className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
                  />
                </label>

                <label className="block">
                  <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1.5">
                    Location
                  </span>
                  <input
                    type="text"
                    value={editDraft.location ?? ''}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, location: e.target.value })
                    }
                    placeholder="e.g. Mysuru, Bengaluru, Mandya"
                    className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
                  />
                </label>

                <label className="block">
                  <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1.5">
                    Requested Number of Businesses
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={editDraft.requested_count ?? ''}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        requested_count: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    placeholder="Optional (1–500)"
                    className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
                  />
                </label>

                <label className="block">
                  <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1.5">
                    Website Filter
                  </span>
                  <select
                    value={editDraft.website_filter}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        website_filter: e.target.value as WebsiteFilterType,
                      })
                    }
                    className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
                  >
                    <option value="no_website">No Website</option>
                    <option value="has_website">Has Website</option>
                    <option value="any">Any</option>
                    <option value="unknown">Unknown / Not Specified</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1.5">
                  Additional Constraints (comma-separated)
                </span>
                <input
                  type="text"
                  value={editDraft.additional_constraints.join(', ')}
                  onChange={(e) =>
                    setEditDraft({
                      ...editDraft,
                      additional_constraints: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="Optional constraints"
                  className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d]"
                />
              </label>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="rounded-full border border-[#e3e3e3] px-4 py-2 text-[13px] font-medium text-[#0d0d0d] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#0099ff] hover:bg-[#0077ff] text-white px-5 py-2 text-[13px] font-semibold cursor-pointer"
                >
                  Apply Edits
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* Structured Field Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-[#ececec] bg-[#fafbfc] p-4">
                  <div className="flex items-center gap-2 text-[11.5px] font-medium text-[#64748b]">
                    <Tag className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                    <span>Business Category</span>
                  </div>
                  <p className="mt-2 font-display-leo text-[16px] font-semibold text-[#0d0d0d]">
                    {parsedIntent.business_category ?? 'Not specified'}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#ececec] bg-[#fafbfc] p-4">
                  <div className="flex items-center gap-2 text-[11.5px] font-medium text-[#64748b]">
                    <MapPin className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                    <span>Target Location</span>
                  </div>
                  <p className="mt-2 font-display-leo text-[16px] font-semibold text-[#0d0d0d]">
                    {parsedIntent.location ?? 'Not specified'}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#ececec] bg-[#fafbfc] p-4">
                  <div className="flex items-center gap-2 text-[11.5px] font-medium text-[#64748b]">
                    <Search className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                    <span>Requested Count</span>
                  </div>
                  <p className="mt-2 font-display-leo text-[16px] font-semibold text-[#0d0d0d] tabular-nums">
                    {parsedIntent.requested_count ?? 'Not specified'}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#ececec] bg-[#fafbfc] p-4">
                  <div className="flex items-center gap-2 text-[11.5px] font-medium text-[#64748b]">
                    <Globe className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                    <span>Website Filter</span>
                  </div>
                  <p className="mt-2 font-display-leo text-[16px] font-semibold text-[#0d0d0d]">
                    {WEBSITE_FILTER_LABELS[parsedIntent.website_filter]}
                  </p>
                </div>
              </div>

              {/* Additional Constraints */}
              <div className="rounded-2xl border border-[#ececec] bg-[#fafbfc] px-4 py-3 flex flex-wrap items-center gap-2 text-[12.5px]">
                <span className="font-semibold text-[#0d0d0d]">Additional Constraints:</span>
                {parsedIntent.additional_constraints.length === 0 ? (
                  <span className="text-[#64748b]">None extracted</span>
                ) : (
                  parsedIntent.additional_constraints.map((c) => (
                    <span
                      key={c}
                      className="rounded-full bg-white border border-[#e3e3e3] px-2.5 py-0.5 text-[12px] font-medium text-[#0d0d0d]"
                    >
                      {c}
                    </span>
                  ))
                )}
              </div>

              {/* Action Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                <p className="flex items-center gap-1.5 text-[12px] text-[#575757]">
                  <Info className="h-3.5 w-3.5 text-[#0099ff] shrink-0" aria-hidden="true" />
                  <span>
                    Stage 1 interprets your query via Gemini API. Click Confirm &amp; Search Places
                    to discover real businesses via Google Places API (New).
                  </span>
                </p>

                <button
                  type="button"
                  onClick={() => void handleConfirmSearch()}
                  disabled={
                    discoverLoading || !parsedIntent.business_category || !parsedIntent.location
                  }
                  className={`inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-[13.5px] font-semibold transition-colors shrink-0 ${
                    !discoverLoading && parsedIntent.business_category && parsedIntent.location
                      ? 'bg-[#0099ff] hover:bg-[#0077ff] text-white cursor-pointer'
                      : 'bg-[#e5e7eb] text-[#6b7280] cursor-not-allowed'
                  }`}
                >
                  {discoverLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Searching Places...</span>
                    </>
                  ) : (
                    <>
                      <span>Confirm &amp; Search Places</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </motion.section>
      )}

      {/* Stage 2 Discovery Loading State */}
      {discoverLoading && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-[#e3e3e3] bg-white p-8 text-center space-y-2.5"
        >
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#0099ff]" aria-hidden="true" />
          <p className="font-display-leo text-[16px] font-semibold text-[#0d0d0d]">
            Searching Google Places API (New) via backend...
          </p>
          <p className="text-[12.5px] text-[#575757]">
            Fetching verified Place IDs, addresses, phone numbers, and website metadata.
          </p>
        </motion.section>
      )}

      {/* Stage 2 Places Configuration Notice (503) or API Error Alert */}
      {!discoverLoading && discoveryError && (
        <motion.section
          role="alert"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={`rounded-2xl border p-5 space-y-3 text-[13px] ${
            discoveryError.statusCode === 503
              ? 'border-amber-200 bg-amber-50 text-amber-950'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <div
            className={`flex items-center gap-2 font-semibold ${
              discoveryError.statusCode === 503 ? 'text-amber-900' : 'text-rose-800'
            }`}
          >
            {discoveryError.statusCode === 503 ? (
              <HelpCircle className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {discoveryError.statusCode === 503
                ? 'Business Directory API Key Needed to Fetch Live Results'
                : `Business Search Request Failed${
                    discoveryError.statusCode ? ` (HTTP ${discoveryError.statusCode})` : ''
                  }`}
            </span>
          </div>
          <p className="leading-relaxed">{discoveryError.message}</p>
          {discoveryError.statusCode === 503 && (
            <div className="rounded-xl border border-amber-200/80 bg-white/80 p-3.5 text-[12px] text-[#334155] space-y-1.5">
              <p className="font-semibold text-[#0d0d0d]">
                No credit card required options (add any ONE to backend/.env and restart backend):
              </p>
              <ul className="list-disc pl-4 space-y-1">
                <li>
                  <strong>GEOAPIFY_API_KEY</strong> — Free 3,000 requests/day at{' '}
                  <a
                    href="https://www.geoapify.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#0077ff] underline"
                  >
                    geoapify.com
                  </a>{' '}
                  (no credit card).
                </li>
                <li>
                  <strong>TOMTOM_API_KEY</strong> — Free POI search tier at{' '}
                  <a
                    href="https://developer.tomtom.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#0077ff] underline"
                  >
                    developer.tomtom.com
                  </a>{' '}
                  (no credit card).
                </li>
                <li>
                  <strong>GOOGLE_MAPS_API_KEY</strong> — Official Google Places API (New) if you
                  have a Google Cloud billing account.
                </li>
              </ul>
            </div>
          )}
        </motion.section>
      )}

      {/* Stage 2 Google Places API (New) Business Results */}
      {!discoverLoading && placesResults && (
        <PlacesResultsList
          results={placesResults}
          savedLeads={leads}
          storageMode={storageMode}
          onSaveLead={saveDiscoveredLead}
          onUpdateLeadNotes={updateLeadNotes}
        />
      )}

      {/* Empty State Before First Query */}
      {!loading && !parsedIntent && (
        <section className="rounded-3xl border border-dashed border-[#d4d4d8] bg-white px-6 py-12 text-center">
          <div className="mx-auto mb-3 grid place-items-center h-12 w-12 rounded-2xl bg-[#0099ff]/10 text-[#0099ff]">
            <Search className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]">
            Ready to interpret your search query
          </h3>
          <p className="mt-1.5 max-w-[460px] mx-auto text-[13px] text-[#575757]">
            Enter a natural-language search above or click an example query to preview how Gemini
            structures category, location, count, and website criteria.
          </p>
        </section>
      )}
    </div>
  );
}
