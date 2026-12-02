/**
 * Memory App — Standalone Supabase Auth Module (No Backend)
 * ─────────────────────────────────────────────────────────
 * Completely decoupled from app.js and any backend services.
 * Reads credentials from window.SUPABASE_CONFIG (auth/supabase-config.js)
 * and uses @supabase/supabase-js v2 loaded via CDN in auth.html.
 */

'use strict';

let supabaseClient = null;
let currentAuthMode = 'signin'; // 'signin' | 'signup' | 'magic' | 'reset'

function getSupabaseConfig() {
  return window.SUPABASE_CONFIG || { url: '', anonKey: '', redirectTo: './index.html' };
}

function isSupabaseConfigured() {
  const cfg = getSupabaseConfig();
  return (
    Boolean(cfg.url) &&
    Boolean(cfg.anonKey) &&
    !cfg.url.includes('YOUR_SUPABASE_URL') &&
    !cfg.anonKey.includes('YOUR_SUPABASE_ANON_KEY')
  );
}

function initSupabaseClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    showAuthFeedback('error', 'Supabase SDK failed to load. Check your internet connection.');
    return null;
  }
  const cfg = getSupabaseConfig();
  supabaseClient = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return supabaseClient;
}

/* ── UI HELPERS ─────────────────────────────────────────── */
function switchAuthMode(mode) {
  currentAuthMode = mode;
  clearAuthFeedback();

  document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.mode === mode);
  });

  const panels = {
    signin: document.getElementById('panel-signin'),
    signup: document.getElementById('panel-signup'),
    magic: document.getElementById('panel-magic'),
    reset: document.getElementById('panel-reset'),
  };
  Object.entries(panels).forEach(([key, el]) => {
    if (el) el.style.display = key === mode ? 'block' : 'none';
  });

  const tabsWrap = document.getElementById('auth-tabs-wrap');
  const oauthWrap = document.getElementById('oauth-section');
  if (tabsWrap) tabsWrap.style.display = mode === 'reset' ? 'none' : 'flex';
  if (oauthWrap) oauthWrap.style.display = mode === 'reset' ? 'none' : 'block';

  const titles = {
    signin: ['Welcome back', 'Sign in to your Memory account'],
    signup: ['Create account', 'Start keeping AI memory in the open'],
    magic: ['Passwordless sign in', 'We will email you a one-click login link'],
    reset: ['Reset password', 'Enter your email to receive a recovery link'],
  };
  const [heading, sub] = titles[mode] || titles.signin;
  setText('auth-heading', heading);
  setText('auth-subheading', sub);
}

function showAuthFeedback(type, message) {
  const box = document.getElementById('auth-feedback');
  const msgEl = document.getElementById('auth-feedback-msg');
  if (!box || !msgEl) return;

  box.className = `auth-feedback ${type}`;
  msgEl.textContent = message;
  box.style.display = 'flex';
}

function clearAuthFeedback() {
  const box = document.getElementById('auth-feedback');
  if (box) box.style.display = 'none';
}

function setLoading(btnId, isLoading, loadingText, defaultText) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  btn.disabled = isLoading;
  btn.textContent = isLoading ? loadingText : defaultText;
  btn.style.opacity = isLoading ? '0.72' : '1';
}

function toggleInputVisibility(inputId, eyeIconId) {
  const input = document.getElementById(inputId);
  const eye = document.getElementById(eyeIconId);
  if (!input || !eye) return;
  const useEl = eye.querySelector('use') || eye;

  if (input.type === 'password') {
    input.type = 'text';
    input.style.letterSpacing = '0';
    useEl.setAttribute('href', '#ic-eye-off');
  } else {
    input.type = 'password';
    input.style.letterSpacing = '2px';
    useEl.setAttribute('href', '#ic-eye');
  }
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function requireConfiguredClient() {
  if (!supabaseClient) {
    showAuthFeedback(
      'warn',
      'Supabase is not configured yet. Add your URL and Anon Key in auth/supabase-config.js.'
    );
    return null;
  }
  return supabaseClient;
}

/* ── SUPABASE AUTH ACTIONS ──────────────────────────────── */
async function handleSignIn(event) {
  event.preventDefault();
  clearAuthFeedback();

  const email = document.getElementById('signin-email')?.value.trim();
  const password = document.getElementById('signin-password')?.value || '';
  if (!email || !password) {
    showAuthFeedback('error', 'Please enter both your email and password.');
    return;
  }

  const client = requireConfiguredClient();
  if (!client) return;

  setLoading('signin-submit-btn', true, 'Signing in...', 'Sign in');
  try {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) {
      showAuthFeedback('error', error.message);
      return;
    }
    if (data?.session) renderAuthenticatedSession(data.session);
  } catch (err) {
    showAuthFeedback('error', err.message || 'Unable to sign in right now.');
  } finally {
    setLoading('signin-submit-btn', false, 'Signing in...', 'Sign in');
  }
}

async function handleSignUp(event) {
  event.preventDefault();
  clearAuthFeedback();

  const fullName = document.getElementById('signup-name')?.value.trim();
  const email = document.getElementById('signup-email')?.value.trim();
  const password = document.getElementById('signup-password')?.value || '';
  const confirm = document.getElementById('signup-confirm')?.value || '';

  if (!fullName || !email || !password) {
    showAuthFeedback('error', 'Please complete all required fields.');
    return;
  }
  if (password.length < 6) {
    showAuthFeedback('error', 'Password must be at least 6 characters.');
    return;
  }
  if (password !== confirm) {
    showAuthFeedback('error', 'Passwords do not match.');
    return;
  }

  const client = requireConfiguredClient();
  if (!client) return;

  const { redirectTo } = getSupabaseConfig();
  setLoading('signup-submit-btn', true, 'Creating account...', 'Create account');
  try {
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: redirectTo,
      },
    });
    if (error) {
      showAuthFeedback('error', error.message);
      return;
    }
    if (data?.session) {
      renderAuthenticatedSession(data.session);
    } else {
      showAuthFeedback(
        'success',
        'Account created! Check your inbox to confirm your email before signing in.'
      );
    }
  } catch (err) {
    showAuthFeedback('error', err.message || 'Unable to create account.');
  } finally {
    setLoading('signup-submit-btn', false, 'Creating account...', 'Create account');
  }
}

async function handleMagicLink(event) {
  event.preventDefault();
  clearAuthFeedback();

  const email = document.getElementById('magic-email')?.value.trim();
  if (!email) {
    showAuthFeedback('error', 'Please enter your email address.');
    return;
  }

  const client = requireConfiguredClient();
  if (!client) return;

  const { redirectTo } = getSupabaseConfig();
  setLoading('magic-submit-btn', true, 'Sending link...', 'Send magic link');
  try {
    const { error } = await client.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo },
    });
    if (error) {
      showAuthFeedback('error', error.message);
      return;
    }
    showAuthFeedback('success', `Magic link sent to ${email}. Check your inbox to sign in.`);
  } catch (err) {
    showAuthFeedback('error', err.message || 'Could not send magic link.');
  } finally {
    setLoading('magic-submit-btn', false, 'Sending link...', 'Send magic link');
  }
}

async function handleResetPassword(event) {
  event.preventDefault();
  clearAuthFeedback();

  const email = document.getElementById('reset-email')?.value.trim();
  if (!email) {
    showAuthFeedback('error', 'Enter the email associated with your account.');
    return;
  }

  const client = requireConfiguredClient();
  if (!client) return;

  setLoading('reset-submit-btn', true, 'Sending reset email...', 'Send reset link');
  try {
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.href.split('#')[0],
    });
    if (error) {
      showAuthFeedback('error', error.message);
      return;
    }
    showAuthFeedback('success', `Password reset instructions sent to ${email}.`);
  } catch (err) {
    showAuthFeedback('error', err.message || 'Could not send reset email.');
  } finally {
    setLoading('reset-submit-btn', false, 'Sending reset email...', 'Send reset link');
  }
}

async function handleOAuthLogin(provider) {
  clearAuthFeedback();
  const client = requireConfiguredClient();
  if (!client) return;

  const { redirectTo } = getSupabaseConfig();
  try {
    const { error } = await client.auth.signInWithOAuth({
      provider,
      options: { redirectTo },
    });
    if (error) showAuthFeedback('error', error.message);
  } catch (err) {
    showAuthFeedback('error', err.message || `Failed to start ${provider} sign in.`);
  }
}

async function handleSignOut() {
  if (!supabaseClient) return;
  await supabaseClient.auth.signOut();
  renderSignedOutView();
  showAuthFeedback('success', 'You have been signed out.');
}

/* ── SESSION VIEW ───────────────────────────────────────── */
function renderAuthenticatedSession(session) {
  const formView = document.getElementById('auth-forms-view');
  const sessionView = document.getElementById('auth-session-view');
  if (!formView || !sessionView) return;

  const user = session.user;
  const email = user?.email || 'Authenticated User';
  const fullName = user?.user_metadata?.full_name || email.split('@')[0];
  const initials =
    fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0].toUpperCase())
      .join('') || 'U';
  const provider = user?.app_metadata?.provider || 'email';

  setText('session-avatar', initials);
  setText('session-name', fullName);
  setText('session-email', email);
  setText('session-uid', user?.id || '—');
  setText('session-provider', provider);

  formView.style.display = 'none';
  sessionView.style.display = 'flex';
}

function renderSignedOutView() {
  const formView = document.getElementById('auth-forms-view');
  const sessionView = document.getElementById('auth-session-view');
  if (formView) formView.style.display = 'flex';
  if (sessionView) sessionView.style.display = 'none';
}

function initClock() {
  const tick = () => {
    const now = new Date();
    const h = now.getHours() % 12 || 12;
    const m = String(now.getMinutes()).padStart(2, '0');
    document.querySelectorAll('.time').forEach(el => {
      el.textContent = `${h}:${m}`;
    });
  };
  tick();
  setInterval(tick, 30000);
}

/* ── BOOT ───────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {
  initClock();
  const requestedMode = new URLSearchParams(window.location.search).get('mode');
  const validModes = ['signin', 'signup', 'magic', 'reset'];
  switchAuthMode(validModes.includes(requestedMode) ? requestedMode : 'signin');

  const client = initSupabaseClient();
  if (!client) return;

  client.auth.onAuthStateChange((_event, session) => {
    if (session) {
      renderAuthenticatedSession(session);
    } else {
      renderSignedOutView();
    }
  });

  const { data } = await client.auth.getSession();
  if (data?.session) {
    renderAuthenticatedSession(data.session);
  }
});
