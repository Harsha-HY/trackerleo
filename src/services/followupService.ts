import { Database, FollowUpRow } from '../types/database';
import {
  fail,
  normalizeSupabaseError,
  ok,
  requireSupabaseClient,
  ServiceResult,
} from './serviceResult';

export type CreateFollowUpInput = Omit<
  Database['public']['Tables']['followups']['Insert'],
  'id'
>;

export const followupService = {
  async listByWorkspace(workspaceId: string): Promise<ServiceResult<FollowUpRow[]>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!workspaceId) return fail('VALIDATION_ERROR', 'Workspace ID is required.');

    try {
      const { data, error } = await client
        .from('followups')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('followup_date', { ascending: true });

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data ?? []);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to load follow-ups.');
      return fail(normalized.code, normalized.message);
    }
  },

  async create(input: CreateFollowUpInput): Promise<ServiceResult<FollowUpRow>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!input.workspace_id || !input.business_id || !input.followup_date) {
      return fail('VALIDATION_ERROR', 'Workspace, business, and follow-up date are required.');
    }

    try {
      const { data, error } = await client
        .from('followups')
        .insert(input)
        .select('*')
        .single();

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to schedule follow-up.');
      return fail(normalized.code, normalized.message);
    }
  },

  async reschedule(followUpId: string, newDate: string): Promise<ServiceResult<FollowUpRow>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!followUpId || !newDate) {
      return fail('VALIDATION_ERROR', 'Follow-up ID and date are required.');
    }

    try {
      const { data, error } = await client
        .from('followups')
        .update({ followup_date: newDate, status: 'Scheduled', completed_at: null })
        .eq('id', followUpId)
        .select('*')
        .single();

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to reschedule follow-up.');
      return fail(normalized.code, normalized.message);
    }
  },

  async complete(followUpId: string): Promise<ServiceResult<FollowUpRow>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!followUpId) return fail('VALIDATION_ERROR', 'Follow-up ID is required.');

    try {
      const { data, error } = await client
        .from('followups')
        .update({
          status: 'Completed',
          completed_at: new Date().toISOString(),
        })
        .eq('id', followUpId)
        .select('*')
        .single();

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to complete follow-up.');
      return fail(normalized.code, normalized.message);
    }
  },

  async cancel(followUpId: string): Promise<ServiceResult<FollowUpRow>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!followUpId) return fail('VALIDATION_ERROR', 'Follow-up ID is required.');

    try {
      const { data, error } = await client
        .from('followups')
        .update({ status: 'Cancelled' })
        .eq('id', followUpId)
        .select('*')
        .single();

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to cancel follow-up.');
      return fail(normalized.code, normalized.message);
    }
  },
};
