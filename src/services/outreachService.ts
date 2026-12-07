import { Database, OutreachActivityRow } from '../types/database';
import {
  fail,
  normalizeSupabaseError,
  ok,
  requireSupabaseClient,
  ServiceResult,
} from './serviceResult';

export type CreateOutreachActivityInput = Omit<
  Database['public']['Tables']['outreach_activities']['Insert'],
  'id'
>;

export const outreachService = {
  async listByWorkspace(workspaceId: string): Promise<ServiceResult<OutreachActivityRow[]>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!workspaceId) return fail('VALIDATION_ERROR', 'Workspace ID is required.');

    try {
      const { data, error } = await client
        .from('outreach_activities')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('contact_date', { ascending: false });

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data ?? []);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to load outreach activities.');
      return fail(normalized.code, normalized.message);
    }
  },

  async listByBusiness(businessId: string): Promise<ServiceResult<OutreachActivityRow[]>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!businessId) return fail('VALIDATION_ERROR', 'Business ID is required.');

    try {
      const { data, error } = await client
        .from('outreach_activities')
        .select('*')
        .eq('business_id', businessId)
        .order('contact_date', { ascending: false });

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data ?? []);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to load business outreach history.');
      return fail(normalized.code, normalized.message);
    }
  },

  async create(
    input: CreateOutreachActivityInput
  ): Promise<ServiceResult<OutreachActivityRow>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!input.workspace_id || !input.business_id || !input.user_id || !input.contact_date) {
      return fail(
        'VALIDATION_ERROR',
        'Workspace, business, user, and contact date are required.'
      );
    }

    try {
      const { data, error } = await client
        .from('outreach_activities')
        .insert(input)
        .select('*')
        .single();

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to record outreach activity.');
      return fail(normalized.code, normalized.message);
    }
  },
};
