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
  async getSessionUser(): Promise<ServiceResult<{ id: string; email: string | null } | null>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');

    try {
      const { data, error } = await client.auth.getSession();
      if (error) return fail('DATABASE_ERROR', error.message);
      const user = data.session?.user;
      return ok(user ? { id: user.id, email: user.email ?? null } : null);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to verify auth session.');
      return fail(normalized.code, normalized.message);
    }
  },

  async getSessionUserId(): Promise<ServiceResult<string | null>> {
    const res = await this.getSessionUser();
    if (!res.ok) return res;
    return ok(res.data?.id ?? null);
  },

  async signInWithPassword(
    email: string,
    password: string
  ): Promise<ServiceResult<{ userId: string; email: string | null }>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!email.trim() || !password) {
      return fail('VALIDATION_ERROR', 'Email and password are required.');
    }

    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) return fail('AUTH_REQUIRED', error.message);
      if (!data.user) return fail('AUTH_REQUIRED', 'Sign-in did not return a user session.');
      return ok({ userId: data.user.id, email: data.user.email ?? email.trim() });
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to sign in to Supabase.');
      return fail(normalized.code, normalized.message);
    }
  },

  async signUpWithPassword(
    email: string,
    password: string,
    fullName?: string
  ): Promise<ServiceResult<{ userId: string | null; emailConfirmationRequired: boolean }>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!email.trim() || password.length < 6) {
      return fail('VALIDATION_ERROR', 'Valid email and a password of at least 6 characters are required.');
    }

    try {
      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
        options: fullName?.trim()
          ? { data: { full_name: fullName.trim() } }
          : undefined,
      });
      if (error) return fail('DATABASE_ERROR', error.message);
      const needsConfirm = !data.session;
      return ok({
        userId: data.user?.id ?? null,
        emailConfirmationRequired: needsConfirm,
      });
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to create Supabase account.');
      return fail(normalized.code, normalized.message);
    }
  },

  async signOut(): Promise<ServiceResult<null>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');

    try {
      const { error } = await client.auth.signOut();
      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(null);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to sign out.');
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

  async ensureDefaultWorkspace(
    userId: string,
    email: string | null
  ): Promise<ServiceResult<WorkspaceRow>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!userId) return fail('AUTH_REQUIRED', 'Authenticated user ID is required.');

    const existing = await this.getAuthorizedWorkspace(userId);
    if (!existing.ok) return existing;

    try {
      if (existing.data) {
        // Ensure owner also appears in workspace_members for RLS membership checks
        await client
          .from('workspace_members')
          .upsert(
            { workspace_id: existing.data.id, user_id: userId, role: 'owner' },
            { onConflict: 'workspace_id,user_id' }
          );
        return ok(existing.data);
      }

      const profileRes = await this.upsertOwnProfile({
        id: userId,
        email,
        full_name: null,
        phone: null,
        avatar_url: null,
        job_title: null,
      });
      if (!profileRes.ok) return profileRes;

      const { data: createdWs, error: wsCreateErr } = await client
        .from('workspaces')
        .insert({
          name: 'LeoAxis Workspace',
          description: 'Smart Lead Generation Workspace',
          owner_id: userId,
        })
        .select('*')
        .single();

      if (wsCreateErr) return fail('DATABASE_ERROR', wsCreateErr.message);

      const { error: memErr } = await client.from('workspace_members').insert({
        workspace_id: createdWs.id,
        user_id: userId,
        role: 'owner',
      });

      if (memErr) return fail('DATABASE_ERROR', memErr.message);
      return ok(createdWs);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to initialize default workspace.');
      return fail(normalized.code, normalized.message);
    }
  },
};
