import { Database, ProfileRow, WorkspaceRow } from '../types/database';
import {
  fail,
  normalizeSupabaseError,
  ok,
  requireSupabaseClient,
  ServiceResult,
} from './serviceResult';

export type UpsertProfileInput = Database['public']['Tables']['profiles']['Insert'];

export const profileService = {
  async getSessionUserId(): Promise<ServiceResult<string | null>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');

    try {
      const { data, error } = await client.auth.getSession();
      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data.session?.user?.id ?? null);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to verify auth session.');
      return fail(normalized.code, normalized.message);
    }
  },

  async getOwnProfile(userId: string): Promise<ServiceResult<ProfileRow | null>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!userId) return fail('AUTH_REQUIRED', 'Authenticated user ID is required.');

    try {
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to fetch user profile.');
      return fail(normalized.code, normalized.message);
    }
  },

  async upsertOwnProfile(input: UpsertProfileInput): Promise<ServiceResult<ProfileRow>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!input.id) return fail('AUTH_REQUIRED', 'Authenticated user ID is required.');

    try {
      const { data, error } = await client
        .from('profiles')
        .upsert(input, { onConflict: 'id' })
        .select('*')
        .single();

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to update profile.');
      return fail(normalized.code, normalized.message);
    }
  },

  async getAuthorizedWorkspace(userId: string): Promise<ServiceResult<WorkspaceRow | null>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!userId) return fail('AUTH_REQUIRED', 'Authenticated user ID is required.');

    try {
      const { data: memberships, error: memError } = await client
        .from('workspace_members')
        .select('workspace_id')
        .eq('user_id', userId)
        .limit(1);

      if (memError) return fail('DATABASE_ERROR', memError.message);

      if (memberships && memberships.length > 0) {
        const { data: ws, error: wsErr } = await client
          .from('workspaces')
          .select('*')
          .eq('id', memberships[0].workspace_id)
          .maybeSingle();
        if (wsErr) return fail('DATABASE_ERROR', wsErr.message);
        if (ws) return ok(ws);
      }

      const { data: owned, error: ownError } = await client
        .from('workspaces')
        .select('*')
        .eq('owner_id', userId)
        .limit(1)
        .maybeSingle();

      if (ownError) return fail('DATABASE_ERROR', ownError.message);
      return ok(owned);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to resolve authorized workspace.');
      return fail(normalized.code, normalized.message);
    }
  },
};
