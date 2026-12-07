import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  loadStoredActivities,
  loadStoredFollowUps,
  loadStoredLeads,
  loadStoredOutreachActivities,
  saveStoredActivities,
  saveStoredFollowUps,
  saveStoredLeads,
  saveStoredOutreachActivities,
} from '../data/leadsRepository';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabaseClient';
import {
  activityService,
  businessService,
  followupService,
  outreachService,
  profileService,
} from '../services';
import {
  mapActivityRowToWorkspaceActivity,
  mapBusinessRowToLead,
  mapFollowUpRowToItem,
  mapOutreachRowToRecord,
} from '../services/serviceResult';
import {
  BusinessLead,
  FollowUpItem,
  LeadOutreachStatus,
  LeadPriorityLevel,
  LeadWebsiteStatus,
  OutreachActivityRecord,
  OutreachContactMethod,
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

export type SaveDiscoveredLeadResult =
  | { ok: true; status: 'saved' | 'duplicate'; lead: BusinessLead }
  | { ok: false; error: string };

export type SupabaseConnectionState =
  | 'not-configured'
  | 'auth-required'
  | 'connected';

interface LeadsContextValue {
  leads: BusinessLead[];
  activities: WorkspaceActivity[];
  outreachActivities: OutreachActivityRecord[];
  followUps: FollowUpItem[];
  notifications: WorkspaceNotification[];
  isLoading: boolean;
  syncError: string | null;
  storageMode: 'local' | 'supabase';
  supabaseStatus: SupabaseConnectionState;
  userEmail: string | null;
  refreshWorkspaceData: () => Promise<void>;
  signOutSupabase: () => Promise<void>;
  saveDiscoveredLead: (input: SaveDiscoveredLeadInput) => Promise<SaveDiscoveredLeadResult>;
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

export function LeadsProvider({ children }: { children: ReactNode }) {
  const [leads, setLeads] = useState<BusinessLead[]>(() =>
    isSupabaseConfigured ? [] : loadStoredLeads()
  );
  const [activities, setActivities] = useState<WorkspaceActivity[]>(() =>
    isSupabaseConfigured ? [] : loadStoredActivities()
  );
  const [outreachActivities, setOutreachActivities] = useState<OutreachActivityRecord[]>(() =>
    isSupabaseConfigured ? [] : loadStoredOutreachActivities()
  );
  const [followUps, setFollowUps] = useState<FollowUpItem[]>(() =>
    isSupabaseConfigured ? [] : loadStoredFollowUps()
  );
  const [notifications, setNotifications] = useState<WorkspaceNotification[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseConnectionState>(
    isSupabaseConfigured ? 'auth-required' : 'not-configured'
  );

  const storageMode: 'local' | 'supabase' =
    supabaseStatus === 'connected' && workspaceId ? 'supabase' : 'local';

  const refreshWorkspaceData = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setSupabaseStatus('not-configured');
      setUserEmail(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setSyncError(null);

    const sessionRes = await profileService.getSessionUser();
    if (!sessionRes.ok) {
      setSyncError(sessionRes.error.message);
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

    const [bizRes, outRes, fuRes, actRes] = await Promise.all([
      businessService.listByWorkspace(activeWsId),
      outreachService.listByWorkspace(activeWsId),
      followupService.listByWorkspace(activeWsId),
      activityService.listByWorkspace(activeWsId),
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
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    void refreshWorkspaceData();
    const client = getSupabaseClient();
    if (!client) return;
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange(() => {
      void refreshWorkspaceData();
    });
    return () => {
      subscription.unsubscribe();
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
    if (storageMode === 'local') {
      saveStoredLeads(leads);
    }
  }, [leads, storageMode]);

  useEffect(() => {
    if (storageMode === 'local') {
      saveStoredActivities(activities);
    }
  }, [activities, storageMode]);

  useEffect(() => {
    if (storageMode === 'local') {
      saveStoredOutreachActivities(outreachActivities);
    }
  }, [outreachActivities, storageMode]);

  useEffect(() => {
    if (storageMode === 'local') {
      saveStoredFollowUps(followUps);
    }
  }, [followUps, storageMode]);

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

    // Respect Google Maps Platform Policies Section 3.2.3: store place_id for deduplication
    // and track source_retrieved_at freshness without hoarding restricted data.
    if (storageMode === 'supabase' && workspaceId) {
      const createRes = await businessService.create({
        workspace_id: workspaceId,
        place_id: cleanPlaceId || null,
        business_name: input.businessName.trim(),
        business_category: input.category.trim(),
        phone: input.phone,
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

    if (storageMode === 'supabase') {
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

    if (storageMode === 'supabase') {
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

    if (storageMode === 'supabase') {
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

    if (storageMode === 'supabase') {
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

    if (storageMode === 'supabase') {
      void businessService.remove(id).then((res) => {
        if (!res.ok) setSyncError(res.error.message);
      });
    }
  };

  const clearAllWorkspaceData = () => {
    setLeads([]);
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

    if (storageMode === 'supabase' && workspaceId && userId) {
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

    if (storageMode === 'supabase' && workspaceId) {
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

    if (storageMode === 'supabase') {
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

    if (storageMode === 'supabase') {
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

    if (storageMode === 'supabase') {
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

  const value = useMemo<LeadsContextValue>(
    () => ({
      leads,
      activities,
      outreachActivities,
      followUps,
      notifications,
      isLoading,
      syncError,
      storageMode,
      supabaseStatus,
      userEmail,
      refreshWorkspaceData,
      signOutSupabase,
      saveDiscoveredLead,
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
      markAllNotificationsRead,
      markNotificationRead,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      leads,
      activities,
      outreachActivities,
      followUps,
      notifications,
      isLoading,
      syncError,
      storageMode,
      supabaseStatus,
      userEmail,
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
