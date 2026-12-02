/**
 * Memory App — Supabase Session Bridge (Kept Separate from App/Backend Logic)
 * ───────────────────────────────────────────────────────────────────────────
 * Thin client-only adapter loaded by index.html so app.js delegates all
 * authentication decisions directly to Supabase without hardcoded credentials.
 */

'use strict';

(function () {
  let _client = null;

  function getClient() {
    if (_client) return _client;
    const cfg = window.SUPABASE_CONFIG;
    if (!cfg || !cfg.url || !cfg.anonKey) return null;
    if (!window.supabase || typeof window.supabase.createClient !== 'function') return null;

    _client = window.supabase.createClient(cfg.url, cfg.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    return _client;
  }

  window.SupabaseAuthBridge = {
    isAvailable() {
      return Boolean(getClient());
    },

    async getSession() {
      const client = getClient();
      if (!client) return null;
      const { data, error } = await client.auth.getSession();
      if (error) return null;
      return data?.session || null;
    },

    async signInWithPassword(email, password) {
      const client = getClient();
      if (!client) {
        return { session: null, error: 'Authentication service is not configured.' };
      }
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) return { session: null, error: error.message };
      return { session: data?.session || null, error: null };
    },

    async signOut() {
      const client = getClient();
      if (!client) return;
      await client.auth.signOut();
    },

    onAuthStateChange(handler) {
      const client = getClient();
      if (!client || typeof handler !== 'function') return null;
      return client.auth.onAuthStateChange((event, session) => {
        handler(event, session);
      });
    },
  };
})();
