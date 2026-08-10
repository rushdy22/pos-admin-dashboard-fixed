import { supabase } from './supabase.js';

// Subscribes to postgres_changes on the given tables and invokes
// onChange(table, payload) on any insert/update/delete.
// Returns an unsubscribe function.
export function subscribeRealtime(tables, onChange) {
  const channelName = `pos-admin-rt-${tables.join('-')}-${Math.random().toString(36).slice(2, 8)}`;
  const channel = supabase.channel(channelName);

  tables.forEach((table) => {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
      try {
        onChange(table, payload);
      } catch {
        /* ignore listener errors */
      }
    });
  });

  channel.subscribe();

  return () => supabase.removeChannel(channel);
}
