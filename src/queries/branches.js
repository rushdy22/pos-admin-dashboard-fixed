import { supabase } from '../lib/supabase.js';

export async function listBranches({ onlyActive = false, branchId = null } = {}) {
  let query = supabase.from('branches').select('*').order('created_at', { ascending: true });
  if (onlyActive) query = query.eq('is_active', true);
  if (branchId) query = query.eq('id', branchId);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}
