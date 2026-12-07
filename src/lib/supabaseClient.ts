import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  PUBLIC_SUPABASE_URL,
} from '../config/publicRuntimeConfig';
import type { Database } from '../types/database';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL ?? PUBLIC_SUPABASE_URL).trim();
const rawAnonKey = (
  import.meta.env.VITE_SUPABASE_ANON_KEY ?? PUBLIC_SUPABASE_PUBLISHABLE_KEY
).trim();

function isValidSupabaseUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const isSupabaseConfigured =
  isValidSupabaseUrl(rawUrl) && rawAnonKey.length > 0;

let cachedClient: SupabaseClient<Database> | null = null;

export function getSupabaseClient(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured) return null;
  if (!cachedClient) {
    cachedClient = createClient<Database>(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return cachedClient;
}

export function getSupabaseConfigStatus(): {
  configured: boolean;
  missingVars: string[];
} {
  const missingVars: string[] = [];
  if (!isValidSupabaseUrl(rawUrl)) missingVars.push('VITE_SUPABASE_URL');
  if (!rawAnonKey) missingVars.push('VITE_SUPABASE_ANON_KEY');
  return {
    configured: missingVars.length === 0,
    missingVars,
  };
}
