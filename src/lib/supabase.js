import { createClient } from '@supabase/supabase-js';

// Same Supabase project used by the desktop POS app.
// Reuses the exact schema already defined in pos-system/sql/*.sql —
// no new tables or duplicate logic are introduced here.
const SUPABASE_URL = 'https://hsokpvmrnejuhtymgxyg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_qvI7Xi2d49gblT2m7K3wvg_UGf8gCT8';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    storageKey: 'pos-admin-auth-session'
  }
});
