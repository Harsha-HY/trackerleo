import { BusinessRow, Database } from '../types/database';
import {
  LeadOutreachStatus,
  LeadPriorityLevel,
  LeadWebsiteStatus,
} from '../types/lead';
import {
  fail,
  normalizeSupabaseError,
  ok,
  requireSupabaseClient,
  ServiceResult,
} from './serviceResult';

export type CreateBusinessInput = Omit<
  Database['public']['Tables']['businesses']['Insert'],
  'id'
>;
export type UpdateBusinessInput = Database['public']['Tables']['businesses']['Update'];

export const businessService = {
  async listByWorkspace(workspaceId: string): Promise<ServiceResult<BusinessRow[]>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!workspaceId) return fail('VALIDATION_ERROR', 'Workspace ID is required.');

    try {
      const { data, error } = await client
        .from('businesses')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false });

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data ?? []);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to fetch businesses.');
      return fail(normalized.code, normalized.message);
    }
  },

  async getById(businessId: string): Promise<ServiceResult<BusinessRow | null>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!businessId) return fail('VALIDATION_ERROR', 'Business ID is required.');

    try {
      const { data, error } = await client
        .from('businesses')
        .select('*')
        .eq('id', businessId)
        .maybeSingle();

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to fetch business.');
      return fail(normalized.code, normalized.message);
    }
  },

  async create(input: CreateBusinessInput): Promise<ServiceResult<BusinessRow>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!input.workspace_id || !input.business_name.trim() || !input.business_category.trim()) {
      return fail(
        'VALIDATION_ERROR',
        'Workspace ID, business name, and business category are required.'
      );
    }

    try {
      // Deduplicate strictly using Google Maps place_id when available (never by name alone)
      if (input.place_id) {
        const { data: existing, error: lookupError } = await client
          .from('businesses')
          .select('*')
          .eq('workspace_id', input.workspace_id)
          .eq('place_id', input.place_id)
          .maybeSingle();

        if (lookupError) return fail('DATABASE_ERROR', lookupError.message);
        if (existing) return ok(existing);
      }

      const { data, error } = await client
        .from('businesses')
        .insert(input)
        .select('*')
        .single();

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to create business record.');
      return fail(normalized.code, normalized.message);
    }
  },

  async update(
    businessId: string,
    patch: UpdateBusinessInput
  ): Promise<ServiceResult<BusinessRow>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!businessId) return fail('VALIDATION_ERROR', 'Business ID is required.');

    try {
      const { data, error } = await client
        .from('businesses')
        .update(patch)
        .eq('id', businessId)
        .select('*')
        .single();

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to update business record.');
      return fail(normalized.code, normalized.message);
    }
  },

  async updatePriority(
    businessId: string,
    priority: LeadPriorityLevel
  ): Promise<ServiceResult<BusinessRow>> {
    return this.update(businessId, { lead_priority: priority });
  },

  async updateWebsiteVerification(
    businessId: string,
    websiteStatus: LeadWebsiteStatus,
    priority: LeadPriorityLevel
  ): Promise<ServiceResult<BusinessRow>> {
    return this.update(businessId, {
      website_status: websiteStatus,
      website_verification_status: websiteStatus === 'Unknown' ? 'Not verified' : 'Verified',
      lead_priority: priority,
    });
  },

  async updateOutreachStatus(
    businessId: string,
    outreachStatus: LeadOutreachStatus
  ): Promise<ServiceResult<BusinessRow>> {
    return this.update(businessId, { outreach_status: outreachStatus });
  },

  async updateNotes(businessId: string, notes: string): Promise<ServiceResult<BusinessRow>> {
    return this.update(businessId, { notes });
  },

  async bulkCreate(inputs: CreateBusinessInput[]): Promise<ServiceResult<BusinessRow[]>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (inputs.length === 0) return ok([]);

    try {
      const { data, error } = await client
        .from('businesses')
        .insert(inputs)
        .select('*');

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data ?? []);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to bulk import businesses.');
      return fail(normalized.code, normalized.message);
    }
  },

  async remove(businessId: string): Promise<ServiceResult<null>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!businessId) return fail('VALIDATION_ERROR', 'Business ID is required.');

    try {
      const { error } = await client.from('businesses').delete().eq('id', businessId);
      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(null);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to delete business record.');
      return fail(normalized.code, normalized.message);
    }
  },
};
