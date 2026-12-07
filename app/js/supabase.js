/* DIMMAP — Client Supabase (Phase 1) */

const SUPABASE_URL = 'https://VOTRE_PROJET.supabase.co';
const SUPABASE_ANON_KEY = 'VOTRE_CLE_ANON';

let _supabase = null;

function getSupabase() {
  if (!_supabase) {
    if (typeof window.supabase === 'undefined' || !window.supabase.createClient) {
      console.warn('[DIMMAP] SDK Supabase non charge');
      return null;
    }
    _supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        storage: window.localStorage
      }
    });
  }
  return _supabase;
}

function isSupabaseConfigured() {
  return SUPABASE_URL !== 'https://VOTRE_PROJET.supabase.co'
      && SUPABASE_ANON_KEY !== 'VOTRE_CLE_ANON';
}

function isOnline() {
  return navigator.onLine && isSupabaseConfigured();
}
