'use client';
import { createClient as create } from '@supabase/supabase-js';

/** Browser client used only for signed file uploads. There is no applicant sign-in. */
let client: ReturnType<typeof create> | undefined;
export function createClient() {
  client ??= create(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  return client;
}
