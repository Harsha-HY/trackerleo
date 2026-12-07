import { useMemo, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  ExternalLink,
  Filter,
  Globe,
  Info,
  MapPin,
  MessageSquare,
  NotebookPen,
  Phone,
  Search,
  Star,
} from 'lucide-react';
import { SaveDiscoveredLeadInput, SaveDiscoveredLeadResult } from '../../context/LeadsContext';
import {
  DiscoveredPlaceBusiness,
  PlacesSearchResponse,
} from '../../services/businessSearchApi';
import { BusinessLead, LeadWebsiteStatus } from '../../types/lead';
import { derivePriorityFromWebsiteStatus, getValidWhatsAppDigits } from '../../utils/leadUtils';
import { WhatsAppComposerModal } from './WhatsAppComposerModal';

interface PlacesResultsListProps {
  results: PlacesSearchResponse;
  savedLeads: BusinessLead[];
  storageMode: 'local' | 'supabase';
  onSaveLead: (input: SaveDiscoveredLeadInput) => Promise<SaveDiscoveredLeadResult>;
  onUpdateLeadNotes: (leadId: string, notes: string) => void;
}

type SortKey = 'api-order' | 'rating-desc' | 'reviews-desc' | 'name-asc';

const WEBSITE_BADGE_STYLES: Record<LeadWebsiteStatus, string> = {
  'Has Website': 'border-emerald-200 bg-emerald-50 text-emerald-700',
  'No Website': 'border-rose-200 bg-rose-50 text-rose-700',
  Unknown: 'border-slate-200 bg-slate-100 text-slate-700',
};

function toLeadModalModel(
  biz: DiscoveredPlaceBusiness,
  savedLead?: BusinessLead
): BusinessLead {
  if (savedLead) return savedLead;
  return {
    id: `preview-${biz.place_id}`,
    placeId: biz.place_id,
    businessName: biz.business_name,
    category: biz.category,
    phone: biz.phone,
    email: null,
    location: biz.city ?? 'Not available',
    address: biz.formatted_address,
    website: biz.website_url,
    websiteStatus: biz.website_status,
    googleMapsUrl: biz.google_maps_url,
    rating: biz.rating,
    reviewCount: biz.review_count,
    searchSource: biz.search_source,
    priority: derivePriorityFromWebsiteStatus(biz.website_status),
    outreachStatus: 'Not Contacted',
    dateAdded: biz.retrieved_at.slice(0, 10),
    notes: '',
  };
}

export function PlacesResultsList({
  results,
  savedLeads,
  storageMode,
  onSaveLead,
  onUpdateLeadNotes,
}: PlacesResultsListProps) {
  const [searchFilter, setSearchFilter] = useState('');
  const [websiteFilter, setWebsiteFilter] = useState<'All' | LeadWebsiteStatus>('All');
  const [sortBy, setSortBy] = useState<SortKey>('api-order');
  const [savingPlaceId, setSavingPlaceId] = useState<string | null>(null);
  const [noteEditorPlaceId, setNoteEditorPlaceId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [whatsappLead, setWhatsappLead] = useState<BusinessLead | null>(null);

  const savedByPlaceId = useMemo(() => {
    const map = new Map<string, BusinessLead>();
    for (const lead of savedLeads) {
      if (lead.placeId) {
        map.set(lead.placeId, lead);
      }
    }
    return map;
  }, [savedLeads]);

  const displayedBusinesses = useMemo(() => {
    const term = searchFilter.trim().toLowerCase();
    const filtered = results.businesses.filter((biz) => {
      if (websiteFilter !== 'All' && biz.website_status !== websiteFilter) {
        return false;
      }
      if (!term) return true;
      return (
        biz.business_name.toLowerCase().includes(term) ||
        biz.category.toLowerCase().includes(term) ||
        (biz.formatted_address ?? '').toLowerCase().includes(term) ||
        (biz.phone ?? '').toLowerCase().includes(term) ||
        biz.place_id.toLowerCase().includes(term)
      );
    });

    if (sortBy === 'api-order') return filtered;
    const copy = [...filtered];
    if (sortBy === 'rating-desc') {
      copy.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
    } else if (sortBy === 'reviews-desc') {
      copy.sort((a, b) => (b.review_count ?? -1) - (a.review_count ?? -1));
    } else if (sortBy === 'name-asc') {
      copy.sort((a, b) => a.business_name.localeCompare(b.business_name));
    }
    return copy;
  }, [results.businesses, searchFilter, websiteFilter, sortBy]);

  const handleSave = async (biz: DiscoveredPlaceBusiness, initialNotes = '') => {
    setSavingPlaceId(biz.place_id);
    setActionFeedback(null);
    const res = await onSaveLead({
      placeId: biz.place_id,
      businessName: biz.business_name,
      category: biz.category,
      phone: biz.phone,
      location: biz.city ?? 'Not available',
      city: biz.city,
      address: biz.formatted_address,
      website: biz.website_url,
      websiteStatus: biz.website_status,
      googleMapsUrl: biz.google_maps_url,
      rating: biz.rating,
      reviewCount: biz.review_count,
      notes: initialNotes,
      searchSource: biz.search_source,
      retrievedAt: biz.retrieved_at,
      unverifiedReason:
        biz.website_status === 'Unknown' ? biz.website_verification_note : null,
    });
    setSavingPlaceId(null);

    if (!res.ok) {
      setActionFeedback(`Could not save ${biz.business_name}: ${res.error}`);
      return;
    }

    if (res.status === 'duplicate') {
      setActionFeedback(`${biz.business_name} is already saved (matched by Place ID).`);
    } else {
      setActionFeedback(
        `${biz.business_name} saved to ${storageMode === 'supabase' ? 'Supabase' : 'workspace leads'}.`
      );
    }
  };

  const openNoteEditor = (biz: DiscoveredPlaceBusiness, existing?: BusinessLead) => {
    setNoteEditorPlaceId(biz.place_id);
    setNoteDraft(existing?.notes ?? '');
  };

  const handleSaveNotes = async (biz: DiscoveredPlaceBusiness, existing?: BusinessLead) => {
    if (existing) {
      onUpdateLeadNotes(existing.id, noteDraft.trim());
      setNoteEditorPlaceId(null);
      setActionFeedback(`Updated notes for ${biz.business_name}.`);
      return;
    }
    await handleSave(biz, noteDraft.trim());
    setNoteEditorPlaceId(null);
  };

  const { counts } = results;

  return (
    <>
      <section className="rounded-3xl border border-[#e3e3e3] bg-white p-5 sm:p-7 shadow-[0_6px_28px_-14px_rgba(0,0,0,0.08)] space-y-6">
        {/* Header & Accurate Counts */}
        <div className="space-y-4 pb-4 border-b border-[#ececec]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                <MapPin className="h-3 w-3" aria-hidden="true" />
                <span>
                  {results.businesses[0]?.search_source ?? 'Business Directory API'} &bull; Query: “
                  {results.query_executed}”
                </span>
              </span>
              <h3 className="mt-2 font-display-leo text-[20px] font-semibold text-[#0d0d0d]">
                Discovered Business Results
              </h3>
            </div>
            <span className="text-[12px] font-medium text-[#575757]">
              Save destination:{' '}
              <strong className="text-[#0d0d0d]">
                {storageMode === 'supabase' ? 'Supabase PostgreSQL' : 'Local Workspace'}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="rounded-2xl border border-[#ececec] bg-[#fafbfc] p-3">
              <p className="text-[11px] font-medium text-[#64748b]">Target Requested</p>
              <p className="mt-1 font-display-leo text-[18px] font-bold text-[#0d0d0d] tabular-nums">
                {counts.requested_count ?? '—'}
              </p>
            </div>
            <div className="rounded-2xl border border-[#ececec] bg-[#fafbfc] p-3">
              <p className="text-[11px] font-medium text-[#64748b]">Showing Results</p>
              <p className="mt-1 font-display-leo text-[18px] font-bold text-[#0077ff] tabular-nums">
                {counts.returned_after_filter_count}
              </p>
            </div>
            <div className="rounded-2xl border border-[#ececec] bg-[#fafbfc] p-3">
              <p className="text-[11px] font-medium text-[#64748b]">Unique Fetched</p>
              <p className="mt-1 font-display-leo text-[18px] font-bold text-[#0d0d0d] tabular-nums">
                {counts.deduplicated_count}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
              <p className="text-[11px] font-medium text-emerald-700">Has Website</p>
              <p className="mt-1 font-display-leo text-[18px] font-bold text-emerald-800 tabular-nums">
                {counts.has_website_count}
              </p>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3">
              <p className="text-[11px] font-medium text-rose-700">No Website (Verified)</p>
              <p className="mt-1 font-display-leo text-[18px] font-bold text-rose-800 tabular-nums">
                {counts.no_website_count}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-medium text-slate-600">Unknown Website</p>
              <p className="mt-1 font-display-leo text-[18px] font-bold text-slate-800 tabular-nums">
                {counts.unknown_website_count}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl border border-[#e3e3e3] bg-[#f8fafc] px-4 py-3 text-[12.5px] text-[#334155]">
            <Info className="h-4 w-4 text-[#0099ff] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{results.summary_notice}</span>
          </div>
        </div>

        {/* Search, Filter & Sort Controls */}
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748b]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Filter returned businesses by name, address, phone, or Place ID..."
              aria-label="Filter returned businesses"
              className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] pl-10 pr-3.5 py-2.5 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2.5">
            <label className="inline-flex items-center gap-2 rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[12.5px] text-[#0d0d0d]">
              <Filter className="h-3.5 w-3.5 text-[#64748b]" aria-hidden="true" />
              <select
                value={websiteFilter}
                onChange={(e) => setWebsiteFilter(e.target.value as 'All' | LeadWebsiteStatus)}
                aria-label="Filter by website status"
                className="bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="All">All Statuses</option>
                <option value="Has Website">Has Website</option>
                <option value="No Website">No Website</option>
                <option value="Unknown">Unknown</option>
              </select>
            </label>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Sort business results"
              className="rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[12.5px] text-[#0d0d0d] focus:outline-none cursor-pointer"
            >
              <option value="api-order">Sort: API Relevance</option>
              <option value="rating-desc">Sort: Highest Rating</option>
              <option value="reviews-desc">Sort: Most Reviews</option>
              <option value="name-asc">Sort: Name (A–Z)</option>
            </select>
          </div>
        </div>

        {actionFeedback && (
          <div
            role="status"
            className="rounded-xl border border-[#0099ff]/30 bg-[#0099ff]/10 px-4 py-2.5 text-[12.5px] font-medium text-[#0055aa]"
          >
            {actionFeedback}
          </div>
        )}

        {/* Business Cards */}
        {displayedBusinesses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#d4d4d8] px-6 py-10 text-center text-[13px] text-[#575757]">
            No businesses match the current local filters.
          </div>
        ) : (
          <div className="space-y-4">
            {displayedBusinesses.map((biz) => {
              const savedLead = savedByPlaceId.get(biz.place_id);
              const whatsappDigits = getValidWhatsAppDigits(biz.phone);
              const isSaving = savingPlaceId === biz.place_id;
              const isEditingNotes = noteEditorPlaceId === biz.place_id;

              return (
                <article
                  key={biz.place_id}
                  className="rounded-2xl border border-[#e3e3e3] bg-[#fafbfc] p-4 sm:p-5 space-y-4 hover:border-[#0099ff]/40 transition-colors"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-display-leo text-[17px] font-semibold text-[#0d0d0d]">
                          {biz.business_name}
                        </h4>
                        <span className="rounded-full border border-[#e3e3e3] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#575757]">
                          {biz.category}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${WEBSITE_BADGE_STYLES[biz.website_status]}`}
                        >
                          {biz.website_status}
                        </span>
                      </div>

                      <p className="text-[11.5px] text-[#64748b] font-mono break-all">
                        Place ID: {biz.place_id} &bull; Source:{' '}
                        <span translate="no">{biz.search_source}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 text-[12.5px] shrink-0">
                      {biz.rating !== null ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-semibold text-amber-800 tabular-nums">
                          <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                          <span>{biz.rating.toFixed(1)}</span>
                          {biz.review_count !== null && (
                            <span className="font-normal text-amber-700">
                              ({biz.review_count})
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="rounded-full border border-[#e3e3e3] bg-white px-3 py-1 text-[11.5px] text-[#64748b]">
                          No rating returned
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[12.5px]">
                    <div className="rounded-xl border border-[#ececec] bg-white p-3">
                      <p className="text-[11px] font-medium text-[#64748b]">Address</p>
                      <p className="mt-1 text-[#0d0d0d]">
                        {biz.formatted_address ?? 'Not available'}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#ececec] bg-white p-3">
                      <p className="text-[11px] font-medium text-[#64748b]">Phone Number</p>
                      <p className="mt-1 text-[#0d0d0d] tabular-nums">
                        {biz.phone ?? 'Not available'}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#ececec] bg-white p-3">
                      <p className="text-[11px] font-medium text-[#64748b]">Website URL</p>
                      {biz.website_url ? (
                        <a
                          href={biz.website_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-[#0077ff] hover:underline break-all"
                        >
                          <span>{biz.website_url}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </a>
                      ) : (
                        <p className="mt-1 text-[#64748b]">
                          Not returned ({biz.website_status})
                        </p>
                      )}
                    </div>
                  </div>

                  <p className="text-[11.5px] text-[#64748b]">{biz.website_verification_note}</p>

                  {savedLead?.notes && !isEditingNotes && (
                    <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-3.5 py-2 text-[12px] text-indigo-900">
                      <strong>Saved Note:</strong> {savedLead.notes}
                    </div>
                  )}

                  {isEditingNotes && (
                    <div className="rounded-xl border border-[#e3e3e3] bg-white p-3 space-y-2.5">
                      <label className="block text-[12px] font-semibold text-[#0d0d0d]">
                        Notes for {biz.business_name}
                      </label>
                      <textarea
                        rows={2}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Add qualification or outreach notes..."
                        className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[12.5px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setNoteEditorPlaceId(null)}
                          className="rounded-full border border-[#e3e3e3] px-3.5 py-1.5 text-[12px] font-medium text-[#0d0d0d] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveNotes(biz, savedLead)}
                          className="rounded-full bg-[#0099ff] hover:bg-[#0077ff] text-white px-4 py-1.5 text-[12px] font-semibold cursor-pointer"
                        >
                          {savedLead ? 'Update Notes' : 'Save Lead & Notes'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {biz.phone ? (
                      <a
                        href={`tel:${biz.phone.replace(/[^\d+]/g, '')}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f1f5f9] px-3.5 py-1.5 text-[12px] font-semibold text-[#0d0d0d]"
                      >
                        <Phone className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                        <span>Call</span>
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-slate-100 px-3.5 py-1.5 text-[12px] font-medium text-slate-400 cursor-not-allowed">
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Call</span>
                      </span>
                    )}

                    <button
                      type="button"
                      disabled={!whatsappDigits}
                      onClick={() => setWhatsappLead(toLeadModalModel(biz, savedLead))}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                        whatsappDigits
                          ? 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer'
                          : 'border-[#e3e3e3] bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>WhatsApp</span>
                    </button>

                    {biz.website_url ? (
                      <a
                        href={biz.website_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f1f5f9] px-3.5 py-1.5 text-[12px] font-semibold text-[#0d0d0d]"
                      >
                        <Globe className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                        <span>Visit Website</span>
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-slate-100 px-3.5 py-1.5 text-[12px] font-medium text-slate-400 cursor-not-allowed">
                        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Visit Website</span>
                      </span>
                    )}

                    {biz.google_maps_url && (
                      <a
                        href={biz.google_maps_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f1f5f9] px-3.5 py-1.5 text-[12px] font-semibold text-[#0d0d0d]"
                      >
                        <MapPin className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
                        <span>
                          View on{' '}
                          <span translate="no" className="whitespace-nowrap">
                            Google Maps
                          </span>
                        </span>
                      </a>
                    )}

                    <button
                      type="button"
                      disabled={Boolean(savedLead) || isSaving}
                      onClick={() => void handleSave(biz)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12px] font-semibold transition-colors ${
                        savedLead
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 cursor-default'
                          : 'bg-[#0d0d0d] hover:bg-[#0099ff] text-white cursor-pointer'
                      }`}
                    >
                      {savedLead ? (
                        <>
                          <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Saved Lead</span>
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isSaving ? 'Saving...' : 'Save Lead'}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openNoteEditor(biz, savedLead)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f1f5f9] px-3.5 py-1.5 text-[12px] font-semibold text-[#0d0d0d] cursor-pointer"
                    >
                      <NotebookPen className="h-3.5 w-3.5 text-[#64748b]" aria-hidden="true" />
                      <span>{savedLead?.notes ? 'Edit Notes' : 'Add Notes'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <WhatsAppComposerModal lead={whatsappLead} onClose={() => setWhatsappLead(null)} />
    </>
  );
}
