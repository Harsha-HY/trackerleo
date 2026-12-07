import { Database, SearchExecutionStatus, SearchRow } from '../types/database';
import {
  fail,
  normalizeSupabaseError,
  ok,
  requireSupabaseClient,
  ServiceResult,
} from './serviceResult';

export type CreateSearchInput = Omit<
  Database['public']['Tables']['searches']['Insert'],
  'id'
>;

export const searchService = {
  async listByWorkspace(workspaceId: string): Promise<ServiceResult<SearchRow[]>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!workspaceId) return fail('VALIDATION_ERROR', 'Workspace ID is required.');

    try {
      const { data, error } = await client
        .from('searches')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false });

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data ?? []);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to fetch search history.');
      return fail(normalized.code, normalized.message);
    }
  },

  async create(input: CreateSearchInput): Promise<ServiceResult<SearchRow>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!input.workspace_id || !input.user_id || !input.search_query.trim()) {
      return fail('VALIDATION_ERROR', 'Workspace ID, user ID, and search query are required.');
    }

    try {
      const { data, error } = await client
        .from('searches')
        .insert(input)
        .select('*')
        .single();

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to create search record.');
      return fail(normalized.code, normalized.message);
    }
  },

  async updateStatus(
    searchId: string,
    status: SearchExecutionStatus,
    actualCount?: number
  ): Promise<ServiceResult<SearchRow>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!searchId) return fail('VALIDATION_ERROR', 'Search ID is required.');

    try {
      const patch: Database['public']['Tables']['searches']['Update'] = {
        search_status: status,
      };
      if (typeof actualCount === 'number') {
        patch.actual_count = actualCount;
      }

      const { data, error } = await client
        .from('searches')
        .update(patch)
        .eq('id', searchId)
        .select('*')
        .single();

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to update search status.');
      return fail(normalized.code, normalized.message);
    }
  },
};
