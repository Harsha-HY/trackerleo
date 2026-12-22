import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  loadStoredActivities,
  loadStoredFollowUps,
  loadStoredLeads,
  loadStoredOutreachActivities,
  loadStoredPdfImports,
  saveStoredActivities,
  saveStoredFollowUps,
  saveStoredLeads,
  saveStoredOutreachActivities,
  saveStoredPdfImports,
} from '../data/leadsRepository';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabaseClient';
import {
  activityService,
  businessService,
  followupService,
  outreachService,
  pdfImportService,
  profileService,
} from '../services';
import {
  mapActivityRowToWorkspaceActivity,
  mapBusinessRowToLead,
  mapFollowUpRowToItem,
  mapOutreachRowToRecord,
  mapPdfImportRowToRecord,
} from '../services/serviceResult';
import {
  DASHBOARD_LOGIN_EVENT,
  DASHBOARD_LOGOUT_EVENT,
  getStoredDashboardSession,
  getStoredDashboardToken,
  workspaceApi,
} from '../services/workspaceApi';
import { ApiCallResult } from '../services/businessSearchApi';
import {
  BusinessLead,
  EmployeeDetailsBundle,
  EmployeeProfile,
  FollowUpItem,
  LeadOutreachStatus,
  LeadPriorityLevel,
  LeadWebsiteStatus,
  OutreachActivityRecord,
  OutreachContactMethod,
  PdfExtractedBusinessCandidate,
  PdfImportRecord,
  WorkspaceActivity,
  WorkspaceNotification,
} from '../types/lead';
import { derivePriorityFromWebsiteStatus, getTodayIsoDate } from '../utils/leadUtils';

export interface NewOutreachActivityInput {
  leadId: string;
  contactMethod: OutreachContactMethod;
  contactDate: string;
  outreachStatus: LeadOutreachStatus;
  responseReceived: string;
  notes: string;
  nextFollowUpDate: string | null;
}

export interface NewFollowUpInput {
  leadId: string;
  followUpDate: string;
  notes: string;
}

export interface SaveDiscoveredLeadInput {
  placeId: string;
  businessName: string;
  category: string;
  phone: string | null;
  location: string;
  city?: string | null;
  address: string | null;
  website: string | null;
  websiteStatus: LeadWebsiteStatus;
  googleMapsUrl: string | null;
  rating?: number | null;
  reviewCount?: number | null;
  notes?: string;
  searchSource?: string | null;
  retrievedAt?: string | null;
  unverifiedReason?: string | null;
}

export interface UpdateLeadDetailsInput {
  businessName: string;
  contactPerson: string | null;
  phone: string | null;
  alternatePhone: string | null;
  email: string | null;
  category: string;
  sector: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  website: string | null;
  websiteStatus: LeadWebsiteStatus;
  priority: LeadPriorityLevel;
  notes: string;
}

export interface ImportPdfLeadsBatchInput {
  filename: string;
  fileSize: number;
  totalPages: number;
  modelUsed: string | null;
  warnings: string[];
  candidates: PdfExtractedBusinessCandidate[];
  file?: File | null;
  storePdfInStorage?: boolean;
  assignEmployeeId?: string | null;
}

export interface ImportPdfLeadsBatchResult {
  ok: boolean;
  importRecord: PdfImportRecord | null;
  importedCount: number;
  updatedDuplicateCount: number;
  skippedCount: number;
  error?: string;
}

export type SaveDiscoveredLeadResult =
  | { ok: true; status: 'saved' | 'duplicate'; lead: BusinessLead }
  | { ok: false; error: string };

export type SupabaseConnectionState =
  | 'not-configured'
  | 'auth-required'
  | 'connected';

interface LeadsContextValue {
  leads: BusinessLead[];
  pdfImports: PdfImportRecord[];
  activities: WorkspaceActivity[];
  outreachActivities: OutreachActivityRecord[];
  followUps: FollowUpItem[];
  employees: EmployeeProfile[];
  notifications: WorkspaceNotification[];
  isLoading: boolean;
  syncError: string | null;
  storageMode: 'local' | 'supabase';
  supabaseStatus: SupabaseConnectionState;
  userEmail: string | null;
  currentUserRole: 'admin' | 'employee';
  currentUserName: string;
  currentEmployeeId: string | null;
  isAdmin: boolean;
  refreshWorkspaceData: () => Promise<void>;
  signOutSupabase: () => Promise<void>;
  saveDiscoveredLead: (input: SaveDiscoveredLeadInput) => Promise<SaveDiscoveredLeadResult>;
  importPdfLeads: (input: ImportPdfLeadsBatchInput) => Promise<ImportPdfLeadsBatchResult>;
  recordFailedPdfImport: (input: {
    filename: string;
    fileSize: number;
    errorMessage: string;
  }) => Promise<void>;
  deletePdfImport: (importId: string) => Promise<void>;
  updateLeadDetails: (id: string, patch: UpdateLeadDetailsInput) => void;
  updateLeadAssignee: (leadId: string, employeeId: string | null) => Promise<{ ok: boolean; error?: string }>;
  assignLeadsToEmployee: (
    leadIds: string[],
    employeeId: string | null
  ) => Promise<{ ok: boolean; error?: string }>;
  updateLeadPriority: (id: string, priority: LeadPriorityLevel) => void;
  updateLeadWebsiteVerification: (
    id: string,
    websiteStatus: LeadWebsiteStatus,
    syncPriority?: boolean
  ) => void;
  updateLeadOutreachStatus: (id: string, status: LeadOutreachStatus) => void;
  updateLeadNotes: (id: string, notes: string) => void;
  deleteLead: (id: string) => void;
  clearAllWorkspaceData: () => void;
  addOutreachActivity: (input: NewOutreachActivityInput) => boolean;
  scheduleFollowUp: (input: NewFollowUpInput) => boolean;
  rescheduleFollowUp: (followUpId: string, newDate: string) => void;
  completeFollowUp: (followUpId: string) => void;
  cancelFollowUp: (followUpId: string) => void;
  createEmployeeProfile: (input: {
    name: string;
    email: string;
    password: string;
    roleTitle?: string;
    phone?: string | null;
    notes?: string;
  }) => Promise<{ ok: boolean; employee?: EmployeeProfile; error?: string }>;
  updateEmployeeProfile: (
    employeeId: string,
    patch: {
      name?: string;
      email?: string;
      password?: string;
      roleTitle?: string;
      phone?: string | null;
      notes?: string;
      isActive?: boolean;
    }
  ) => Promise<{ ok: boolean; employee?: EmployeeProfile; error?: string }>;
  deleteEmployeeProfile: (employeeId: string) => Promise<{ ok: boolean; error?: string }>;
  fetchEmployeeDetails: (employeeId: string) => Promise<ApiCallResult<EmployeeDetailsBundle>>;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
}

const LeadsContext = createContext<LeadsContextValue | null>(null);

function computeNextFollowUpDateForLead(
  leadId: string,
  followUpsList: FollowUpItem[]
): string | null {
  const activeDates = followUpsList
    .filter((f) => f.leadId === leadId && f.status === 'Scheduled')
    .map((f) => f.followUpDate)
    .sort();
  return activeDates[0] ?? null;
}

function hydrateLeadsWithOutreachDates(
  leadsList: BusinessLead[],
  outreachList: OutreachActivityRecord[],
  followUpsList: FollowUpItem[]
): BusinessLead[] {
  return leadsList.map((lead) => {
    const latestContact = outreachList
      .filter((a) => a.leadId === lead.id)
      .map((a) => a.contactDate)
      .sort()
      .reverse()[0];

    const nextFollowUp = computeNextFollowUpDateForLead(lead.id, followUpsList);

    return {
      ...lead,
      lastContactedDate: lead.lastContactedDate ?? latestContact ?? null,
      nextFollowUpDate: nextFollowUp ?? lead.nextFollowUpDate ?? null,
    };
  });
}

const LEGACY_SHARED_MIGRATED_KEY = 'leoaxis_shared_migrated_v1';

export function LeadsProvider({ children }: { children: ReactNode }) {
  const [leads, setLeads] = useState<BusinessLead[]>(() => loadStoredLeads());
  const [pdfImports, setPdfImports] = useState<PdfImportRecord[]>(() => loadStoredPdfImports());
  const [activities, setActivities] = useState<WorkspaceActivity[]>(() => loadStoredActivities());
  const [outreachActivities, setOutreachActivities] = useState<OutreachActivityRecord[]>(() =>
    loadStoredOutreachActivities()
  );
  const [followUps, setFollowUps] = useState<FollowUpItem[]>(() => loadStoredFollowUps());
  const [employees, setEmployees] = useState<EmployeeProfile[]>([]);
  const [notifications, setNotifications] = useState<WorkspaceNotification[]>([]);

  const initialSession = getStoredDashboardSession();
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(initialSession));
  const migratingLegacyRef = useRef(false);
  const hasLoadedSharedStateRef = useRef(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(initialSession?.email ?? null);
  const [currentUserRole, setCurrentUserRole] = useState<'admin' | 'employee'>(
    initialSession?.role ?? 'admin'
  );
  const [currentUserName, setCurrentUserName] = useState<string>(
    initialSession?.name ?? 'LeoAxis Workspace'
  );
  const [currentEmployeeId, setCurrentEmployeeId] = useState<string | null>(
    initialSession?.employeeId ?? null
  );
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseConnectionState>(
    isSupabaseConfigured ? 'auth-required' : 'not-configured'
  );

  const storageMode: 'local' | 'supabase' =
    supabaseStatus === 'connected' && workspaceId ? 'supabase' : 'local';

  const refreshWorkspaceData = useCallback(async () => {
    const sharedSession = getStoredDashboardSession();
    if (sharedSession) {
      setUserEmail(sharedSession.email);
      setCurrentUserRole(sharedSession.role);
      setCurrentUserName(sharedSession.name);
      setCurrentEmployeeId(sharedSession.employeeId);

      if (!hasLoadedSharedStateRef.current) {
        setIsLoading(true);
      }
      setSyncError(null);
      let stateRes = await workspaceApi.getState();

      if (
        sharedSession.role === 'admin' &&
        stateRes.ok &&
        (stateRes.data.leads?.length ?? 0) === 0 &&
        (stateRes.data.pdfImports?.length ?? 0) === 0 &&
        !migratingLegacyRef.current
      ) {
        let alreadyMigrated = false;
        try {
          alreadyMigrated = window.localStorage.getItem(LEGACY_SHARED_MIGRATED_KEY) === '1';
        } catch {
          alreadyMigrated = false;
        }
        const legacyLeads = loadStoredLeads();
        if (!alreadyMigrated && legacyLeads.length > 0) {
          migratingLegacyRef.current = true;
          try {
            for (const legacyLead of legacyLeads) {
              const created = await workspaceApi.createLead({
                placeId: legacyLead.placeId ?? null,
                businessName: legacyLead.businessName,
                contactPerson: legacyLead.contactPerson ?? null,
                category: legacyLead.category,
                sector: legacyLead.sector ?? null,
                phone: legacyLead.phone ?? null,
                alternatePhone: legacyLead.alternatePhone ?? null,
                email: legacyLead.email ?? null,
                location: legacyLead.location,
                city: legacyLead.city ?? null,
                state: legacyLead.state ?? null,
                country: legacyLead.country ?? null,
                address: legacyLead.address ?? null,
                website: legacyLead.website ?? null,
                websiteStatus: legacyLead.websiteStatus,
                googleMapsUrl: legacyLead.googleMapsUrl ?? null,
                rating: legacyLead.rating ?? null,
                reviewCount: legacyLead.reviewCount ?? null,
                searchSource: legacyLead.searchSource ?? 'Migrated Local Lead',
                sourcePdfName: legacyLead.sourcePdfName ?? null,
                sourcePage: legacyLead.sourcePage ?? null,
                rawExtractedText: legacyLead.rawExtractedText ?? null,
                priority: legacyLead.priority,
                notes: legacyLead.notes ?? '',
                unverifiedReason: legacyLead.unverifiedReason ?? null,
              });
              if (
                created.ok &&
                legacyLead.outreachStatus &&
                legacyLead.outreachStatus !== 'Not Contacted'
              ) {
                await workspaceApi.updateLead(created.data.lead.id, {
                  outreachStatus: legacyLead.outreachStatus,
                });
              }
            }
            try {
              window.localStorage.setItem(LEGACY_SHARED_MIGRATED_KEY, '1');
            } catch {
              // Ignore storage quota errors
            }
            const refreshed = await workspaceApi.getState();
            if (refreshed.ok) {
              stateRes = refreshed;
            }
          } finally {
            migratingLegacyRef.current = false;
          }
        }
      }

      if (stateRes.ok) {
        hasLoadedSharedStateRef.current = true;
        const mappedOutreach = stateRes.data.outreachActivities ?? [];
        const mappedFollowUps = stateRes.data.followUps ?? [];
        const mappedLeads = hydrateLeadsWithOutreachDates(
          stateRes.data.leads ?? [],
          mappedOutreach,
          mappedFollowUps
        );
        setLeads(mappedLeads);
        setPdfImports(stateRes.data.pdfImports ?? []);
        setOutreachActivities(mappedOutreach);
        setFollowUps(mappedFollowUps);
        setActivities(stateRes.data.activities ?? []);
        setEmployees(stateRes.data.employees ?? []);
      } else if (stateRes.statusCode !== 401) {
        setSyncError(stateRes.error);
      }
      setIsLoading(false);
      return;
    }

    if (!isSupabaseConfigured) {
      setSupabaseStatus('not-configured');
      setUserEmail(null);
      setIsLoading(false);
      return;
    }

    setSyncError(null);

    const sessionRes = await profileService.getSessionUser();
    if (!sessionRes.ok) {
      setSupabaseStatus('auth-required');
      setUserEmail(null);
      setIsLoading(false);
      return;
    }

    const sessionUser = sessionRes.data;
    if (!sessionUser) {
      setUserId(null);
      setUserEmail(null);
      setWorkspaceId(null);
      setSupabaseStatus('auth-required');
      // Fall back cleanly to local storage when auth session is not present yet
      setLeads(loadStoredLeads());
      setPdfImports(loadStoredPdfImports());
      setActivities(loadStoredActivities());
      setOutreachActivities(loadStoredOutreachActivities());
      setFollowUps(loadStoredFollowUps());
      setIsLoading(false);
      return;
    }

    setUserId(sessionUser.id);
    setUserEmail(sessionUser.email);

    const wsRes = await profileService.ensureDefaultWorkspace(
      sessionUser.id,
      sessionUser.email
    );
    if (!wsRes.ok) {
      setSyncError(wsRes.error.message);
      setSupabaseStatus('auth-required');
      setIsLoading(false);
      return;
    }

    const activeWsId = wsRes.data.id;
    setWorkspaceId(activeWsId);
    setSupabaseStatus('connected');

    const [bizRes, outRes, fuRes, actRes, pdfRes] = await Promise.all([
      businessService.listByWorkspace(activeWsId),
      outreachService.listByWorkspace(activeWsId),
      followupService.listByWorkspace(activeWsId),
      activityService.listByWorkspace(activeWsId),
      pdfImportService.listByWorkspace(activeWsId),
    ]);

    if (!bizRes.ok) {
      setSyncError(bizRes.error.message);
    } else {
      const mappedOutreach = outRes.ok ? outRes.data.map(mapOutreachRowToRecord) : [];
      const mappedFollowUps = fuRes.ok ? fuRes.data.map(mapFollowUpRowToItem) : [];
      const mappedLeads = hydrateLeadsWithOutreachDates(
        bizRes.data.map(mapBusinessRowToLead),
        mappedOutreach,
        mappedFollowUps
      );
      setLeads(mappedLeads);
      setOutreachActivities(mappedOutreach);
      setFollowUps(mappedFollowUps);
      setActivities(actRes.ok ? actRes.data.map(mapActivityRowToWorkspaceActivity) : []);
      if (pdfRes.ok) {
        setPdfImports(pdfRes.data.map(mapPdfImportRowToRecord));
      } else {
        setPdfImports(loadStoredPdfImports());
      }
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    void refreshWorkspaceData();

    const onLogin = () => {
      hasLoadedSharedStateRef.current = false;
      const latestSession = getStoredDashboardSession();
      if (latestSession) {
        setUserEmail(latestSession.email);
        setCurrentUserRole(latestSession.role);
        setCurrentUserName(latestSession.name);
        setCurrentEmployeeId(latestSession.employeeId);
      }
      void refreshWorkspaceData();
    };
    const onLogout = () => {
      hasLoadedSharedStateRef.current = false;
      setLeads([]);
      setPdfImports([]);
      setOutreachActivities([]);
      setFollowUps([]);
      setActivities([]);
      setEmployees([]);
      setCurrentUserRole('admin');
      setCurrentUserName('LeoAxis Workspace');
      setCurrentEmployeeId(null);
      setUserEmail(null);
    };
    const onFocusSync = () => {
      if (getStoredDashboardToken() && document.visibilityState === 'visible') {
        void refreshWorkspaceData();
      }
    };

    window.addEventListener(DASHBOARD_LOGIN_EVENT, onLogin);
    window.addEventListener(DASHBOARD_LOGOUT_EVENT, onLogout);
    window.addEventListener('focus', onFocusSync);
    document.addEventListener('visibilitychange', onFocusSync);

    const pollTimer = window.setInterval(() => {
      if (getStoredDashboardToken() && document.visibilityState === 'visible') {
        void refreshWorkspaceData();
      }
    }, 15000);

    const client = getSupabaseClient();
    const authSub = client?.auth.onAuthStateChange(() => {
      if (!getStoredDashboardToken()) {
        void refreshWorkspaceData();
      }
    });

    return () => {
      window.removeEventListener(DASHBOARD_LOGIN_EVENT, onLogin);
      window.removeEventListener(DASHBOARD_LOGOUT_EVENT, onLogout);
      window.removeEventListener('focus', onFocusSync);
      document.removeEventListener('visibilitychange', onFocusSync);
      window.clearInterval(pollTimer);
      authSub?.data.subscription.unsubscribe();
    };
  }, [refreshWorkspaceData]);

  const signOutSupabase = async () => {
    const res = await profileService.signOut();
    if (!res.ok) {
      setSyncError(res.error.message);
      return;
    }
    await refreshWorkspaceData();
  };

  useEffect(() => {
    if (storageMode === 'local' && !isLoading && !getStoredDashboardToken()) {
      saveStoredLeads(leads);
    }
  }, [leads, storageMode, isLoading]);

  useEffect(() => {
    if (storageMode === 'local' && !isLoading && !getStoredDashboardToken()) {
      saveStoredPdfImports(pdfImports);
    }
  }, [pdfImports, storageMode, isLoading]);

  useEffect(() => {
    if (storageMode === 'local' && !isLoading && !getStoredDashboardToken()) {
      saveStoredActivities(activities);
    }
  }, [activities, storageMode, isLoading]);

  useEffect(() => {
    if (storageMode === 'local' && !isLoading && !getStoredDashboardToken()) {
      saveStoredOutreachActivities(outreachActivities);
    }
  }, [outreachActivities, storageMode, isLoading]);

  useEffect(() => {
    if (storageMode === 'local' && !isLoading && !getStoredDashboardToken()) {
      saveStoredFollowUps(followUps);
    }
  }, [followUps, storageMode, isLoading]);

  const appendActivity = (
    entry: Omit<WorkspaceActivity, 'id' | 'timestamp'>,
    businessId: string | null = null
  ) => {
    const newItem: WorkspaceActivity = {
      ...entry,
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setActivities((prev) => [newItem, ...prev].slice(0, 25));

    if (storageMode === 'supabase' && workspaceId && userId) {
      void activityService.log({
        workspace_id: workspaceId,
        user_id: userId,
        business_id: businessId,
        action: entry.type,
        description: entry.description,
        metadata: { meta: entry.meta },
      });
    }
  };

  const saveDiscoveredLead = async (
    input: SaveDiscoveredLeadInput
  ): Promise<SaveDiscoveredLeadResult> => {
    const cleanPlaceId = input.placeId.trim();
    const existing = cleanPlaceId
      ? leads.find((l) => l.placeId && l.placeId === cleanPlaceId)
      : undefined;

    if (existing) {
      return { ok: true, status: 'duplicate', lead: existing };
    }

    const derivedPriority = derivePriorityFromWebsiteStatus(input.websiteStatus);
    const trimmedNotes = (input.notes ?? '').trim();
    const retrievedIso = input.retrievedAt ?? new Date().toISOString();
    const sourceLabel = input.searchSource ?? 'Google Places API (New)';

    if (getStoredDashboardToken()) {
      const apiRes = await workspaceApi.createLead({
        placeId: cleanPlaceId || null,
        businessName: input.businessName.trim(),
        category: input.category.trim(),
        phone: input.phone,
        location: input.location,
        city: input.city ?? (input.location || null),
        address: input.address,
        website: input.website,
        websiteStatus: input.websiteStatus,
        googleMapsUrl: input.googleMapsUrl,
        rating: input.rating ?? null,
        reviewCount: input.reviewCount ?? null,
        notes: trimmedNotes,
        searchSource: sourceLabel,
        unverifiedReason: input.unverifiedReason ?? null,
        priority: derivedPriority,
      });

      if (!apiRes.ok) {
        setSyncError(apiRes.error);
        return { ok: false, error: apiRes.error };
      }

      if (apiRes.data.status === 'duplicate') {
        return { ok: true, status: 'duplicate', lead: apiRes.data.lead };
      }

      setLeads((prev) => [apiRes.data.lead, ...prev]);
      appendActivity(
        {
          type: 'discovered',
          title: 'Discovered lead saved',
          description: `${apiRes.data.lead.businessName} saved from ${sourceLabel}.`,
          meta: 'Places API',
        },
        apiRes.data.lead.id
      );
      return { ok: true, status: 'saved', lead: apiRes.data.lead };
    }

    // Respect Google Maps Platform Policies Section 3.2.3: store place_id for deduplication
    // and track source_retrieved_at freshness without hoarding restricted data.
    if (storageMode === 'supabase' && workspaceId) {
      const createRes = await businessService.create({
        workspace_id: workspaceId,
        place_id: cleanPlaceId || null,
        business_name: input.businessName.trim(),
        business_category: input.category.trim(),
        sector: null,
        contact_person: null,
        phone: input.phone,
        alternate_phone: null,
        email: null,
        address: input.address,
        city: input.city ?? (input.location || null),
        state: null,
        country: null,
        website_url: input.website,
        website_status: input.websiteStatus,
        website_verification_status:
          input.websiteStatus === 'Unknown' ? 'Not verified' : 'Verified',
        google_maps_url: input.googleMapsUrl,
        rating: input.rating ?? null,
        review_count: input.reviewCount ?? null,
        lead_priority: derivedPriority,
        outreach_status: 'Not Contacted',
        notes: trimmedNotes,
        source: sourceLabel,
        source_retrieved_at: retrievedIso,
        source_pdf_id: null,
        source_pdf_name: null,
        source_page: null,
        raw_extracted_text: null,
        assigned_to: userId,
      });

      if (!createRes.ok) {
        setSyncError(createRes.error.message);
        return { ok: false, error: createRes.error.message };
      }

      const mapped = mapBusinessRowToLead(createRes.data);
      const alreadyInState = leads.find((l) => l.id === mapped.id);
      if (alreadyInState) {
        return { ok: true, status: 'duplicate', lead: alreadyInState };
      }

      setLeads((prev) => [mapped, ...prev]);
      appendActivity(
        {
          type: 'discovered',
          title: 'Discovered lead saved',
          description: `${mapped.businessName} saved from ${sourceLabel}.`,
          meta: 'Places API',
        },
        mapped.id
      );
      return { ok: true, status: 'saved', lead: mapped };
    }

    const localLead: BusinessLead = {
      id: `lead-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      placeId: cleanPlaceId || null,
      businessName: input.businessName.trim(),
      category: input.category.trim(),
      phone: input.phone,
      email: null,
      location: input.location.trim() || 'Not available',
      address: input.address,
      website: input.website,
      websiteStatus: input.websiteStatus,
      googleMapsUrl: input.googleMapsUrl,
      rating: input.rating ?? null,
      reviewCount: input.reviewCount ?? null,
      searchSource: sourceLabel,
      priority: derivedPriority,
      outreachStatus: 'Not Contacted',
      dateAdded: getTodayIsoDate(),
      notes: trimmedNotes,
      unverifiedReason: input.unverifiedReason ?? null,
    };

    setLeads((prev) => [localLead, ...prev]);
    appendActivity(
      {
        type: 'discovered',
        title: 'Discovered lead saved',
        description: `${localLead.businessName} saved from ${sourceLabel}.`,
        meta: 'Places API',
      },
      localLead.id
    );
    return { ok: true, status: 'saved', lead: localLead };
  };

  const updateLeadDetails = (id: string, patch: UpdateLeadDetailsInput) => {
    const target = leads.find((l) => l.id === id);
    if (!target) return;

    const locationParts = [patch.city, patch.state, patch.country]
      .map((item) => (item ?? '').trim())
      .filter(Boolean);
    const nextLocation =
      locationParts.length > 0
        ? locationParts.join(', ')
        : target.location;

    setLeads((prev) =>
      prev.map((l) =>
        l.id === id
          ? {
              ...l,
              businessName: patch.businessName.trim() || l.businessName,
              contactPerson: patch.contactPerson,
              phone: patch.phone,
              alternatePhone: patch.alternatePhone,
              email: patch.email,
              category: patch.category.trim() || l.category,
              sector: patch.sector,
              address: patch.address,
              city: patch.city,
              state: patch.state,
              country: patch.country,
              location: nextLocation,
              website: patch.website,
              websiteStatus: patch.websiteStatus,
              priority: patch.priority,
              notes: patch.notes,
            }
          : l
      )
    );

    appendActivity(
      {
        type: 'priority',
        title: 'Lead details updated',
        description: `Updated business profile for ${patch.businessName.trim() || target.businessName}.`,
        meta: 'Edit Lead',
      },
      id
    );

    if (getStoredDashboardToken()) {
      void workspaceApi.updateLead(id, patch).then((res) => {
        if (!res.ok) setSyncError(res.error);
      });
    } else if (storageMode === 'supabase') {
      void businessService
        .update(id, {
          business_name: patch.businessName.trim() || target.businessName,
          contact_person: patch.contactPerson,
          phone: patch.phone,
          alternate_phone: patch.alternatePhone,
          email: patch.email,
          business_category: patch.category.trim() || target.category,
          sector: patch.sector,
          address: patch.address,
          city: patch.city,
          state: patch.state,
          country: patch.country,
          website_url: patch.website,
          website_status: patch.websiteStatus,
          website_verification_status:
            patch.websiteStatus === 'Unknown' ? 'Not verified' : 'Verified',
          lead_priority: patch.priority,
          notes: patch.notes,
        })
        .then((res) => {
          if (!res.ok) setSyncError(res.error.message);
        });
    }
  };

  const importPdfLeads = async (
    input: ImportPdfLeadsBatchInput
  ): Promise<ImportPdfLeadsBatchResult> => {
    const confirmedNew = input.candidates.filter(
      (c) => c.selected && c.duplicateAction === 'import' && !c.duplicateOfLeadId
    );
    const duplicateUpdates = input.candidates.filter(
      (c) => c.selected && c.duplicateAction === 'update_existing' && Boolean(c.duplicateOfLeadId)
    );
    const skippedCount = input.candidates.length - confirmedNew.length - duplicateUpdates.length;

    const extractedCount = input.candidates.length;
    const importedCount = confirmedNew.length;
    const duplicateCount = input.candidates.filter((c) => Boolean(c.duplicateOfLeadId)).length;
    const failedCount = input.candidates.filter((c) => c.flags.includes('Invalid Record')).length;
    const nowIso = new Date().toISOString();

    let storagePath: string | null = null;
    if (
      storageMode === 'supabase' &&
      workspaceId &&
      input.file &&
      input.storePdfInStorage !== false
    ) {
      storagePath = await pdfImportService.uploadPdfBinary(workspaceId, input.file);
    }

    let createdImportRecord: PdfImportRecord = {
      id: `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      filename: input.filename,
      fileSize: input.fileSize,
      fileStoragePath: storagePath,
      totalPages: input.totalPages,
      extractedCount,
      importedCount,
      duplicateCount,
      failedCount,
      importStatus:
        importedCount > 0 || duplicateUpdates.length > 0 ? 'completed' : 'extracted',
      modelUsed: input.modelUsed,
      warnings: input.warnings,
      errorMessage: null,
      extractedRecords: input.candidates,
      createdAt: nowIso,
    };

    if (getStoredDashboardToken()) {
      const apiRes = await workspaceApi.importPdfBatch({
        filename: input.filename,
        fileSize: input.fileSize,
        totalPages: input.totalPages,
        modelUsed: input.modelUsed,
        warnings: input.warnings,
        candidates: input.candidates,
        importStatus:
          importedCount > 0 || duplicateUpdates.length > 0 ? 'completed' : 'extracted',
        assignEmployeeId: input.assignEmployeeId ?? null,
      });

      if (!apiRes.ok) {
        setSyncError(apiRes.error);
        return {
          ok: false,
          importRecord: null,
          importedCount: 0,
          updatedDuplicateCount: 0,
          skippedCount,
          error: apiRes.error,
        };
      }

      await refreshWorkspaceData();
      return {
        ok: true,
        importRecord: apiRes.data.importRecord,
        importedCount: apiRes.data.importedCount,
        updatedDuplicateCount: apiRes.data.updatedDuplicateCount,
        skippedCount: apiRes.data.skippedCount,
      };
    }

    if (storageMode === 'supabase' && workspaceId) {
      const importRes = await pdfImportService.create({
        workspace_id: workspaceId,
        user_id: userId,
        filename: input.filename,
        file_size: input.fileSize,
        file_storage_path: storagePath,
        total_pages: input.totalPages,
        extracted_count: extractedCount,
        imported_count: importedCount,
        duplicate_count: duplicateCount,
        failed_count: failedCount,
        import_status: createdImportRecord.importStatus,
        error_message: null,
        extracted_records: input.candidates,
      });

      if (importRes.ok) {
        createdImportRecord = {
          ...mapPdfImportRowToRecord(importRes.data),
          modelUsed: input.modelUsed,
          warnings: input.warnings,
        };
      } else {
        setSyncError(importRes.error.message);
      }

      if (confirmedNew.length > 0) {
        const bulkPayload = confirmedNew.map((cand) => {
          const derivedPriority = derivePriorityFromWebsiteStatus(cand.websiteStatus);
          const locParts = [cand.city, cand.state, cand.country]
            .map((v) => (v ?? '').trim())
            .filter(Boolean);
          return {
            workspace_id: workspaceId,
            place_id: cand.placeId,
            business_name: cand.businessName.trim(),
            business_category: (cand.category ?? cand.sector ?? 'General Business').trim(),
            sector: cand.sector,
            contact_person: cand.contactPerson,
            phone: cand.phone,
            alternate_phone: cand.alternatePhone,
            email: cand.email,
            address: cand.address,
            city: cand.city ?? (locParts.join(', ') || null),
            state: cand.state,
            country: cand.country,
            website_url: cand.website,
            website_status: cand.websiteStatus,
            website_verification_status:
              cand.websiteStatus === 'Unknown' ? ('Not verified' as const) : ('Verified' as const),
            google_maps_url: null,
            rating: null,
            review_count: null,
            lead_priority: derivedPriority,
            outreach_status: 'Not Contacted' as const,
            notes: cand.additionalInfo ?? '',
            source: `PDF Import (${input.filename})`,
            source_retrieved_at: nowIso,
            source_pdf_id: importRes.ok ? createdImportRecord.id : null,
            source_pdf_name: input.filename,
            source_page: cand.sourcePage,
            raw_extracted_text: cand.rawExtractedText,
            assigned_to: userId,
          };
        });

        const bulkRes = await businessService.bulkCreate(bulkPayload);
        if (!bulkRes.ok) {
          setSyncError(bulkRes.error.message);
          return {
            ok: false,
            importRecord: createdImportRecord,
            importedCount: 0,
            updatedDuplicateCount: 0,
            skippedCount,
            error: bulkRes.error.message,
          };
        }

        const insertedLeads = bulkRes.data.map(mapBusinessRowToLead);
        setLeads((prev) => [...insertedLeads, ...prev]);
      }

      for (const dup of duplicateUpdates) {
        if (!dup.duplicateOfLeadId) continue;
        const target = leads.find((l) => l.id === dup.duplicateOfLeadId);
        if (!target) continue;
        updateLeadDetails(target.id, {
          businessName: dup.businessName || target.businessName,
          contactPerson: dup.contactPerson ?? target.contactPerson ?? null,
          phone: dup.phone ?? target.phone,
          alternatePhone: dup.alternatePhone ?? target.alternatePhone ?? null,
          email: dup.email ?? target.email,
          category: dup.category ?? target.category,
          sector: dup.sector ?? target.sector ?? null,
          address: dup.address ?? target.address,
          city: dup.city ?? target.city ?? null,
          state: dup.state ?? target.state ?? null,
          country: dup.country ?? target.country ?? null,
          website: dup.website ?? target.website,
          websiteStatus:
            dup.websiteStatus !== 'Unknown' ? dup.websiteStatus : target.websiteStatus,
          priority:
            dup.websiteStatus !== 'Unknown'
              ? derivePriorityFromWebsiteStatus(dup.websiteStatus)
              : target.priority,
          notes: dup.additionalInfo
            ? [target.notes, `PDF Update (${input.filename}): ${dup.additionalInfo}`]
                .filter(Boolean)
                .join('\n')
            : target.notes,
        });
      }
    } else {
      const localNewLeads: BusinessLead[] = confirmedNew.map((cand, index) => {
        const derivedPriority = derivePriorityFromWebsiteStatus(cand.websiteStatus);
        const locationLabel =
          [cand.city, cand.state, cand.country]
            .map((v) => (v ?? '').trim())
            .filter(Boolean)
            .join(', ') ||
          cand.address ||
          'Not available';
        return {
          id: `lead-pdf-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 5)}`,
          placeId: cand.placeId,
          businessName: cand.businessName.trim(),
          contactPerson: cand.contactPerson,
          category: (cand.category ?? cand.sector ?? 'General Business').trim(),
          sector: cand.sector,
          phone: cand.phone,
          alternatePhone: cand.alternatePhone,
          email: cand.email,
          location: locationLabel,
          city: cand.city,
          state: cand.state,
          country: cand.country,
          address: cand.address,
          website: cand.website,
          websiteStatus: cand.websiteStatus,
          googleMapsUrl: null,
          rating: null,
          reviewCount: null,
          searchSource: `PDF Import (${input.filename})`,
          sourcePdfId: createdImportRecord.id,
          sourcePdfName: input.filename,
          sourcePage: cand.sourcePage,
          rawExtractedText: cand.rawExtractedText,
          priority: derivedPriority,
          outreachStatus: 'Not Contacted',
          dateAdded: getTodayIsoDate(),
          notes: cand.additionalInfo ?? '',
        };
      });

      setLeads((prev) => [...localNewLeads, ...prev]);

      for (const dup of duplicateUpdates) {
        if (!dup.duplicateOfLeadId) continue;
        const target = leads.find((l) => l.id === dup.duplicateOfLeadId);
        if (!target) continue;
        updateLeadDetails(target.id, {
          businessName: dup.businessName || target.businessName,
          contactPerson: dup.contactPerson ?? target.contactPerson ?? null,
          phone: dup.phone ?? target.phone,
          alternatePhone: dup.alternatePhone ?? target.alternatePhone ?? null,
          email: dup.email ?? target.email,
          category: dup.category ?? target.category,
          sector: dup.sector ?? target.sector ?? null,
          address: dup.address ?? target.address,
          city: dup.city ?? target.city ?? null,
          state: dup.state ?? target.state ?? null,
          country: dup.country ?? target.country ?? null,
          website: dup.website ?? target.website,
          websiteStatus:
            dup.websiteStatus !== 'Unknown' ? dup.websiteStatus : target.websiteStatus,
          priority:
            dup.websiteStatus !== 'Unknown'
              ? derivePriorityFromWebsiteStatus(dup.websiteStatus)
              : target.priority,
          notes: dup.additionalInfo
            ? [target.notes, `PDF Update (${input.filename}): ${dup.additionalInfo}`]
                .filter(Boolean)
                .join('\n')
            : target.notes,
        });
      }
    }

    setPdfImports((prev) => [createdImportRecord, ...prev]);

    appendActivity({
      type: 'discovered',
      title: 'PDF leads imported',
      description: `Imported ${importedCount} new leads${
        duplicateUpdates.length > 0 ? ` and updated ${duplicateUpdates.length} duplicates` : ''
      } from ${input.filename}.`,
      meta: 'PDF Import',
    });

    return {
      ok: true,
      importRecord: createdImportRecord,
      importedCount,
      updatedDuplicateCount: duplicateUpdates.length,
      skippedCount,
    };
  };

  const recordFailedPdfImport = async (input: {
    filename: string;
    fileSize: number;
    errorMessage: string;
  }) => {
    const nowIso = new Date().toISOString();
    let failedRecord: PdfImportRecord = {
      id: `pdf-fail-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      filename: input.filename,
      fileSize: input.fileSize,
      fileStoragePath: null,
      totalPages: 0,
      extractedCount: 0,
      importedCount: 0,
      duplicateCount: 0,
      failedCount: 1,
      importStatus: 'failed',
      modelUsed: null,
      warnings: [],
      errorMessage: input.errorMessage,
      extractedRecords: [],
      createdAt: nowIso,
    };

    if (getStoredDashboardToken()) {
      const apiRes = await workspaceApi.importPdfBatch({
        filename: input.filename,
        fileSize: input.fileSize,
        totalPages: 0,
        modelUsed: null,
        warnings: [],
        candidates: [],
        importStatus: 'failed',
        errorMessage: input.errorMessage,
      });
      if (apiRes.ok) {
        setPdfImports((prev) => [apiRes.data.importRecord, ...prev]);
        return;
      }
    }

    if (storageMode === 'supabase' && workspaceId) {
      const res = await pdfImportService.create({
        workspace_id: workspaceId,
        user_id: userId,
        filename: input.filename,
        file_size: input.fileSize,
        file_storage_path: null,
        total_pages: 0,
        extracted_count: 0,
        imported_count: 0,
        duplicate_count: 0,
        failed_count: 1,
        import_status: 'failed',
        error_message: input.errorMessage,
        extracted_records: [],
      });
      if (res.ok) {
        failedRecord = mapPdfImportRowToRecord(res.data);
      }
    }

    setPdfImports((prev) => [failedRecord, ...prev]);
  };

  const deletePdfImport = async (importId: string) => {
    const target = pdfImports.find((item) => item.id === importId);
    if (!target) return;

    // Deleting an import record must preserve already-imported leads
    setPdfImports((prev) => prev.filter((item) => item.id !== importId));
    setLeads((prev) =>
      prev.map((lead) =>
        lead.sourcePdfId === importId ? { ...lead, sourcePdfId: null } : lead
      )
    );

    appendActivity({
      type: 'discovered',
      title: 'PDF import history removed',
      description: `Removed import record for ${target.filename} (imported leads preserved).`,
      meta: 'Import History',
    });

    if (getStoredDashboardToken()) {
      const res = await workspaceApi.deletePdfImport(importId);
      if (!res.ok) setSyncError(res.error);
    } else if (storageMode === 'supabase') {
      const res = await pdfImportService.remove(importId);
      if (!res.ok) setSyncError(res.error.message);
    }
  };

  const updateLeadPriority = (id: string, priority: LeadPriorityLevel) => {
    const target = leads.find((l) => l.id === id);
    if (!target) return;
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, priority } : l)));
    appendActivity(
      {
        type: 'priority',
        title: 'Lead priority updated',
        description: `${target.businessName} priority set to ${priority}.`,
        meta: 'Priority',
      },
      id
    );

    if (getStoredDashboardToken()) {
      void workspaceApi.updateLead(id, { priority }).then((res) => {
        if (!res.ok) setSyncError(res.error);
      });
    } else if (storageMode === 'supabase') {
      void businessService.updatePriority(id, priority).then((res) => {
        if (!res.ok) setSyncError(res.error.message);
      });
    }
  };

  const updateLeadWebsiteVerification = (
    id: string,
    websiteStatus: LeadWebsiteStatus,
    syncPriority = true
  ) => {
    const target = leads.find((l) => l.id === id);
    if (!target) return;
    const nextPriority = syncPriority
      ? derivePriorityFromWebsiteStatus(websiteStatus)
      : target.priority;
    setLeads((prev) =>
      prev.map((l) =>
        l.id === id ? { ...l, websiteStatus, priority: nextPriority } : l
      )
    );
    appendActivity(
      {
        type: 'priority',
        title: 'Website verification updated',
        description: `${target.businessName} marked as ${websiteStatus}${
          syncPriority ? ` (${nextPriority} priority)` : ''
        }.`,
        meta: 'Verification',
      },
      id
    );

    if (getStoredDashboardToken()) {
      void workspaceApi
        .updateLead(id, { websiteStatus, priority: nextPriority })
        .then((res) => {
          if (!res.ok) setSyncError(res.error);
        });
    } else if (storageMode === 'supabase') {
      void businessService
        .updateWebsiteVerification(id, websiteStatus, nextPriority)
        .then((res) => {
          if (!res.ok) setSyncError(res.error.message);
        });
    }
  };

  const updateLeadOutreachStatus = (id: string, outreachStatus: LeadOutreachStatus) => {
    const target = leads.find((l) => l.id === id);
    if (!target) return;
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, outreachStatus } : l)));
    appendActivity(
      {
        type: 'outreach',
        title: 'Outreach status updated',
        description: `${target.businessName} marked as ${outreachStatus}.`,
        meta: 'Outreach',
      },
      id
    );

    if (getStoredDashboardToken()) {
      void workspaceApi.updateLead(id, { outreachStatus }).then((res) => {
        if (!res.ok) setSyncError(res.error);
      });
    } else if (storageMode === 'supabase') {
      void businessService.updateOutreachStatus(id, outreachStatus).then((res) => {
        if (!res.ok) setSyncError(res.error.message);
      });
    }
  };

  const updateLeadNotes = (id: string, notes: string) => {
    const target = leads.find((l) => l.id === id);
    if (!target) return;
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, notes } : l)));
    appendActivity(
      {
        type: 'notes',
        title: 'Lead notes saved',
        description: `Updated notes for ${target.businessName}.`,
        meta: 'Notes',
      },
      id
    );

    if (getStoredDashboardToken()) {
      void workspaceApi.updateLead(id, { notes }).then((res) => {
        if (!res.ok) setSyncError(res.error);
      });
    } else if (storageMode === 'supabase') {
      void businessService.updateNotes(id, notes).then((res) => {
        if (!res.ok) setSyncError(res.error.message);
      });
    }
  };

  const deleteLead = (id: string) => {
    const target = leads.find((l) => l.id === id);
    if (!target) return;
    setLeads((prev) => prev.filter((l) => l.id !== id));
    setOutreachActivities((prev) => prev.filter((a) => a.leadId !== id));
    setFollowUps((prev) => prev.filter((f) => f.leadId !== id));
    appendActivity({
      type: 'deleted',
      title: 'Lead removed',
      description: `${target.businessName} removed from workspace.`,
      meta: 'Removed',
    });

    if (getStoredDashboardToken()) {
      void workspaceApi.deleteLead(id).then((res) => {
        if (!res.ok) setSyncError(res.error);
      });
    } else if (storageMode === 'supabase') {
      void businessService.remove(id).then((res) => {
        if (!res.ok) setSyncError(res.error.message);
      });
    }
  };

  const clearAllWorkspaceData = () => {
    setLeads([]);
    setPdfImports([]);
    setOutreachActivities([]);
    setFollowUps([]);
    setActivities([]);
    setNotifications([]);
  };

  const addOutreachActivity = (input: NewOutreachActivityInput): boolean => {
    const target = leads.find((l) => l.id === input.leadId);
    if (!target) return false;

    const record: OutreachActivityRecord = {
      id: `out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      leadId: input.leadId,
      contactMethod: input.contactMethod,
      contactDate: input.contactDate,
      outreachStatus: input.outreachStatus,
      responseReceived: input.responseReceived.trim(),
      notes: input.notes.trim(),
      nextFollowUpDate: input.nextFollowUpDate || null,
      createdAt: new Date().toISOString(),
    };

    setOutreachActivities((prev) => [record, ...prev]);

    let updatedFollowUps = followUps;
    if (input.nextFollowUpDate) {
      const followUp: FollowUpItem = {
        id: `fu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        leadId: input.leadId,
        followUpDate: input.nextFollowUpDate,
        contactPerson: target.contactPerson ?? null,
        assignedEmployee: target.assignedEmployee ?? null,
        notes: input.notes.trim() || `Follow-up after ${input.contactMethod}`,
        status: 'Scheduled',
        createdAt: new Date().toISOString(),
      };
      updatedFollowUps = [followUp, ...followUps];
      setFollowUps(updatedFollowUps);
    }

    const nextFollowUp = computeNextFollowUpDateForLead(input.leadId, updatedFollowUps);

    setLeads((prev) =>
      prev.map((l) => {
        if (l.id !== input.leadId) return l;
        const latestContact =
          !l.lastContactedDate || input.contactDate >= l.lastContactedDate
            ? input.contactDate
            : l.lastContactedDate;
        return {
          ...l,
          outreachStatus: input.outreachStatus,
          lastContactedDate: latestContact,
          nextFollowUpDate: nextFollowUp,
        };
      })
    );

    appendActivity(
      {
        type: 'outreach',
        title: `${input.contactMethod} outreach recorded`,
        description: `${target.businessName} updated to ${input.outreachStatus}.`,
        meta: input.contactMethod,
      },
      input.leadId
    );

    if (getStoredDashboardToken()) {
      void workspaceApi
        .createOutreach({
          leadId: input.leadId,
          contactMethod: input.contactMethod,
          contactDate: input.contactDate,
          outreachStatus: input.outreachStatus,
          responseReceived: input.responseReceived.trim(),
          notes: input.notes.trim(),
          nextFollowUpDate: input.nextFollowUpDate || null,
        })
        .then((res) => {
          if (res.ok) {
            void refreshWorkspaceData();
          } else {
            setSyncError(res.error);
          }
        });
    } else if (storageMode === 'supabase' && workspaceId && userId) {
      void outreachService
        .create({
          workspace_id: workspaceId,
          business_id: input.leadId,
          user_id: userId,
          contact_method: input.contactMethod,
          contact_date: input.contactDate,
          outreach_status: input.outreachStatus,
          response_received: input.responseReceived.trim(),
          notes: input.notes.trim(),
        })
        .then((res) => {
          if (!res.ok) setSyncError(res.error.message);
        });

      void businessService.updateOutreachStatus(input.leadId, input.outreachStatus);

      if (input.nextFollowUpDate) {
        void followupService.create({
          workspace_id: workspaceId,
          business_id: input.leadId,
          assigned_to: userId,
          followup_date: input.nextFollowUpDate,
          status: 'Scheduled',
          notes: input.notes.trim() || `Follow-up after ${input.contactMethod}`,
          completed_at: null,
        });
      }
    }

    return true;
  };

  const scheduleFollowUp = (input: NewFollowUpInput): boolean => {
    const target = leads.find((l) => l.id === input.leadId);
    if (!target || !input.followUpDate) return false;

    const newItem: FollowUpItem = {
      id: `fu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      leadId: input.leadId,
      followUpDate: input.followUpDate,
      contactPerson: target.contactPerson ?? null,
      assignedEmployee: target.assignedEmployee ?? null,
      notes: input.notes.trim(),
      status: 'Scheduled',
      createdAt: new Date().toISOString(),
    };

    const nextList = [newItem, ...followUps];
    setFollowUps(nextList);

    const nextDate = computeNextFollowUpDateForLead(input.leadId, nextList);
    setLeads((prev) =>
      prev.map((l) => (l.id === input.leadId ? { ...l, nextFollowUpDate: nextDate } : l))
    );

    appendActivity(
      {
        type: 'followup',
        title: 'Follow-up scheduled',
        description: `${target.businessName} scheduled for ${input.followUpDate}.`,
        meta: 'Follow-up',
      },
      input.leadId
    );

    if (getStoredDashboardToken()) {
      void workspaceApi
        .createFollowUp({
          leadId: input.leadId,
          followUpDate: input.followUpDate,
          notes: input.notes.trim(),
        })
        .then((res) => {
          if (res.ok) {
            void refreshWorkspaceData();
          } else {
            setSyncError(res.error);
          }
        });
    } else if (storageMode === 'supabase' && workspaceId) {
      void followupService
        .create({
          workspace_id: workspaceId,
          business_id: input.leadId,
          assigned_to: userId,
          followup_date: input.followUpDate,
          status: 'Scheduled',
          notes: input.notes.trim(),
          completed_at: null,
        })
        .then((res) => {
          if (!res.ok) setSyncError(res.error.message);
        });
    }

    return true;
  };

  const rescheduleFollowUp = (followUpId: string, newDate: string) => {
    const targetItem = followUps.find((f) => f.id === followUpId);
    if (!targetItem || !newDate) return;
    const nextList = followUps.map((f) =>
      f.id === followUpId ? { ...f, followUpDate: newDate, status: 'Scheduled' as const } : f
    );
    setFollowUps(nextList);
    const nextDate = computeNextFollowUpDateForLead(targetItem.leadId, nextList);
    setLeads((prev) =>
      prev.map((l) => (l.id === targetItem.leadId ? { ...l, nextFollowUpDate: nextDate } : l))
    );
    const lead = leads.find((l) => l.id === targetItem.leadId);
    appendActivity(
      {
        type: 'followup',
        title: 'Follow-up rescheduled',
        description: `${lead?.businessName ?? 'Business'} moved to ${newDate}.`,
        meta: 'Follow-up',
      },
      targetItem.leadId
    );

    if (getStoredDashboardToken()) {
      void workspaceApi.updateFollowUp(followUpId, { followUpDate: newDate, status: 'Scheduled' }).then((res) => {
        if (!res.ok) setSyncError(res.error);
      });
    } else if (storageMode === 'supabase') {
      void followupService.reschedule(followUpId, newDate).then((res) => {
        if (!res.ok) setSyncError(res.error.message);
      });
    }
  };

  const completeFollowUp = (followUpId: string) => {
    const targetItem = followUps.find((f) => f.id === followUpId);
    if (!targetItem) return;
    const nextList = followUps.map((f) =>
      f.id === followUpId ? { ...f, status: 'Completed' as const } : f
    );
    setFollowUps(nextList);
    const nextDate = computeNextFollowUpDateForLead(targetItem.leadId, nextList);
    setLeads((prev) =>
      prev.map((l) => (l.id === targetItem.leadId ? { ...l, nextFollowUpDate: nextDate } : l))
    );
    const lead = leads.find((l) => l.id === targetItem.leadId);
    appendActivity(
      {
        type: 'followup',
        title: 'Follow-up completed',
        description: `Completed follow-up for ${lead?.businessName ?? 'Business'}.`,
        meta: 'Completed',
      },
      targetItem.leadId
    );

    if (getStoredDashboardToken()) {
      void workspaceApi.updateFollowUp(followUpId, { status: 'Completed' }).then((res) => {
        if (!res.ok) setSyncError(res.error);
      });
    } else if (storageMode === 'supabase') {
      void followupService.complete(followUpId).then((res) => {
        if (!res.ok) setSyncError(res.error.message);
      });
    }
  };

  const cancelFollowUp = (followUpId: string) => {
    const targetItem = followUps.find((f) => f.id === followUpId);
    if (!targetItem) return;
    const nextList = followUps.map((f) =>
      f.id === followUpId ? { ...f, status: 'Cancelled' as const } : f
    );
    setFollowUps(nextList);
    const nextDate = computeNextFollowUpDateForLead(targetItem.leadId, nextList);
    setLeads((prev) =>
      prev.map((l) => (l.id === targetItem.leadId ? { ...l, nextFollowUpDate: nextDate } : l))
    );
    const lead = leads.find((l) => l.id === targetItem.leadId);
    appendActivity(
      {
        type: 'followup',
        title: 'Follow-up cancelled',
        description: `Cancelled scheduled follow-up for ${lead?.businessName ?? 'Business'}.`,
        meta: 'Cancelled',
      },
      targetItem.leadId
    );

    if (getStoredDashboardToken()) {
      void workspaceApi.updateFollowUp(followUpId, { status: 'Cancelled' }).then((res) => {
        if (!res.ok) setSyncError(res.error);
      });
    } else if (storageMode === 'supabase') {
      void followupService.cancel(followUpId).then((res) => {
        if (!res.ok) setSyncError(res.error.message);
      });
    }
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)));
  };

  const assignLeadsToEmployee = async (
    leadIds: string[],
    employeeId: string | null
  ): Promise<{ ok: boolean; error?: string }> => {
    const cleanIds = leadIds.filter(Boolean);
    if (cleanIds.length === 0) {
      return { ok: false, error: 'Select at least one business lead.' };
    }
    const targetEmp = employeeId ? employees.find((e) => e.id === employeeId) ?? null : null;
    const empName = targetEmp ? targetEmp.name : null;

    setLeads((prev) =>
      prev.map((l) =>
        cleanIds.includes(l.id)
          ? { ...l, assignedEmployeeId: employeeId, assignedEmployee: empName }
          : l
      )
    );
    setFollowUps((prev) =>
      prev.map((f) =>
        cleanIds.includes(f.leadId) && f.status === 'Scheduled'
          ? { ...f, assignedEmployee: empName }
          : f
      )
    );

    if (getStoredDashboardToken()) {
      const res = await workspaceApi.assignLeads(cleanIds, employeeId);
      if (!res.ok) {
        setSyncError(res.error);
        void refreshWorkspaceData();
        return { ok: false, error: res.error };
      }
      await refreshWorkspaceData();
    }
    return { ok: true };
  };

  const updateLeadAssignee = async (
    leadId: string,
    employeeId: string | null
  ): Promise<{ ok: boolean; error?: string }> => assignLeadsToEmployee([leadId], employeeId);

  const createEmployeeProfile = async (input: {
    name: string;
    email: string;
    password: string;
    roleTitle?: string;
    phone?: string | null;
    notes?: string;
  }): Promise<{ ok: boolean; employee?: EmployeeProfile; error?: string }> => {
    const res = await workspaceApi.createEmployee(input);
    if (!res.ok) {
      return { ok: false, error: res.error };
    }
    await refreshWorkspaceData();
    return { ok: true, employee: res.data.employee };
  };

  const updateEmployeeProfile = async (
    employeeId: string,
    patch: {
      name?: string;
      email?: string;
      password?: string;
      roleTitle?: string;
      phone?: string | null;
      notes?: string;
      isActive?: boolean;
    }
  ): Promise<{ ok: boolean; employee?: EmployeeProfile; error?: string }> => {
    const res = await workspaceApi.updateEmployee(employeeId, patch);
    if (!res.ok) {
      return { ok: false, error: res.error };
    }
    await refreshWorkspaceData();
    return { ok: true, employee: res.data.employee };
  };

  const deleteEmployeeProfile = async (
    employeeId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const res = await workspaceApi.deleteEmployee(employeeId);
    if (!res.ok) {
      return { ok: false, error: res.error };
    }
    await refreshWorkspaceData();
    return { ok: true };
  };

  const fetchEmployeeDetails = async (
    employeeId: string
  ): Promise<ApiCallResult<EmployeeDetailsBundle>> => workspaceApi.getEmployeeDetails(employeeId);

  const value = useMemo<LeadsContextValue>(
    () => ({
      leads,
      pdfImports,
      activities,
      outreachActivities,
      followUps,
      employees,
      notifications,
      isLoading,
      syncError,
      storageMode,
      supabaseStatus,
      userEmail,
      currentUserRole,
      currentUserName,
      currentEmployeeId,
      isAdmin: currentUserRole === 'admin',
      refreshWorkspaceData,
      signOutSupabase,
      saveDiscoveredLead,
      importPdfLeads,
      recordFailedPdfImport,
      deletePdfImport,
      updateLeadDetails,
      updateLeadAssignee,
      assignLeadsToEmployee,
      updateLeadPriority,
      updateLeadWebsiteVerification,
      updateLeadOutreachStatus,
      updateLeadNotes,
      deleteLead,
      clearAllWorkspaceData,
      addOutreachActivity,
      scheduleFollowUp,
      rescheduleFollowUp,
      completeFollowUp,
      cancelFollowUp,
      createEmployeeProfile,
      updateEmployeeProfile,
      deleteEmployeeProfile,
      fetchEmployeeDetails,
      markAllNotificationsRead,
      markNotificationRead,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      leads,
      pdfImports,
      activities,
      outreachActivities,
      followUps,
      employees,
      notifications,
      isLoading,
      syncError,
      storageMode,
      supabaseStatus,
      userEmail,
      currentUserRole,
      currentUserName,
      currentEmployeeId,
    ]
  );

  return <LeadsContext.Provider value={value}>{children}</LeadsContext.Provider>;
}

export function useLeadsWorkspace() {
  const ctx = useContext(LeadsContext);
  if (!ctx) {
    throw new Error('useLeadsWorkspace must be used inside a LeadsProvider');
  }
  return ctx;
}
