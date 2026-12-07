import { ActivityLogRow, Database } from '../types/database';
import {
  fail,
  normalizeSupabaseError,
  ok,
  requireSupabaseClient,
  ServiceResult,
} from './serviceResult';

export type CreateActivityLogInput = Omit<
  Database['public']['Tables']['activity_logs']['Insert'],
  'id'
>;

export const activityService = {
  async listByWorkspace(
    workspaceId: string,
    limit = 25
  ): Promise<ServiceResult<ActivityLogRow[]>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!workspaceId) return fail('VALIDATION_ERROR', 'Workspace ID is required.');

    try {
      const { data, error } = await client
        .from('activity_logs')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data ?? []);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to load activity logs.');
      return fail(normalized.code, normalized.message);
    }
  },

  async log(input: CreateActivityLogInput): Promise<ServiceResult<ActivityLogRow>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!input.workspace_id || !input.user_id || !input.action.trim()) {
      return fail('VALIDATION_ERROR', 'Workspace ID, user ID, and action are required.');
    }

    try {
      const { data, error } = await client
        .from('activity_logs')
        .insert(input)
        .select('*')
        .single();

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to write activity log.');
      return fail(normalized.code, normalized.message);
    }
  },
};
