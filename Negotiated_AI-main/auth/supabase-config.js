/**
 * Supabase Client Auth Configuration (Frontend-Only / No Backend)
 * ───────────────────────────────────────────────────────────────
 * Kept strictly separate from application & backend logic.
 * Replace the placeholders below with your Supabase Project details.
 */

'use strict';

window.SUPABASE_CONFIG = {
  url: 'https://dakumnvbfnetieslhsle.supabase.co',
  anonKey: 'sb_publishable_yvjfj6xQ9dqFbY7M3u9aYQ_2nYmzT7X', // Supabase public publishable key (safe with RLS)
  redirectTo: new URL('./index.html', window.location.href).href,
};
