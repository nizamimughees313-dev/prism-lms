/* Prism Universal LMS — Single Data-Service Layer (Supabase + Offline Mock Fallback)
 * All UI reads/writes MUST go through window.PrismDB.
 * Zero direct localStorage access is permitted inside app.js.
 */
(() => {
  const MOCK_STATE_KEY = 'prism_lms_state_v2';
  const CFG_STORAGE_KEY = 'prism_supabase_cfg_v1';

  let client = null;
  let activeConfig = resolveConfig();

  function safeParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function resolveConfig() {
    const fileCfg = window.PRISM_CONFIG || {};
    const saved = safeParse(localStorage.getItem(CFG_STORAGE_KEY), {});
    const supabaseUrl = String(saved.supabaseUrl || fileCfg.supabaseUrl || '').trim().replace(/\/+$/, '');
    const supabaseAnonKey = String(saved.supabaseAnonKey || fileCfg.supabaseAnonKey || '').trim();
    return { supabaseUrl, supabaseAnonKey };
  }

  function initClient() {
    client = null;
    if (
      activeConfig.supabaseUrl &&
      activeConfig.supabaseAnonKey &&
      /^https:\/\//i.test(activeConfig.supabaseUrl) &&
      window.supabase &&
      typeof window.supabase.createClient === 'function'
    ) {
      // Guard: refuse obvious service_role JWTs pasted by mistake
      if (isServiceRoleKey(activeConfig.supabaseAnonKey)) {
        console.error('PrismDB blocked a service_role key in frontend config. Use ONLY the public anon key.');
        activeConfig = { supabaseUrl: '', supabaseAnonKey: '' };
        return;
      }
      client = window.supabase.createClient(activeConfig.supabaseUrl, activeConfig.supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
        },
      });
    }
  }

  function isServiceRoleKey(jwt) {
    try {
      const parts = String(jwt).split('.');
      if (parts.length !== 3) return false;
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      return payload && payload.role === 'service_role';
    } catch (_) {
      return false;
    }
  }

  initClient();

  /* ---------------- Global-Ready Utilities ---------------- */

  const ZERO_DEC_CURRENCIES = new Set(['BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF']);
  const THREE_DEC_CURRENCIES = new Set(['BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND']);

  function minorUnitDigits(iso) {
    if (ZERO_DEC_CURRENCIES.has(iso)) return 0;
    if (THREE_DEC_CURRENCIES.has(iso)) return 3;
    return 2;
  }

  function normalizeCurrency(currency) {
    const iso = String(currency || '').trim().toUpperCase().slice(0, 3);
    return /^[A-Z]{3}$/.test(iso) ? iso : 'PKR';
  }

  /** Convert a user-entered major-unit amount (e.g. 4900 PKR, 49.50 USD) to integer minor units. */
  function majorToMinor(amountMajor, currency = 'PKR') {
    const iso = normalizeCurrency(currency);
    const major = Number(amountMajor);
    if (!Number.isFinite(major)) return 0;
    return Math.max(0, Math.round(major * Math.pow(10, minorUnitDigits(iso))));
  }

  function minorToMajor(amountMinor, currency = 'PKR') {
    const iso = normalizeCurrency(currency);
    const minor = Number(amountMinor);
    return Number.isFinite(minor) ? minor / Math.pow(10, minorUnitDigits(iso)) : 0;
  }

  /** Format integer minor units (e.g. 490000 + 'PKR' => 'PKR 4,900', 4900 + 'USD' => '$49.00') */
  function formatMoney(amountMinor, currency = 'PKR', locale = 'en') {
    const iso = normalizeCurrency(currency);
    const digits = minorUnitDigits(iso);
    const intMinor = Number.isFinite(Number(amountMinor)) ? Math.round(Number(amountMinor)) : 0;
    const major = intMinor / Math.pow(10, digits);
    try {
      return new Intl.NumberFormat(locale === 'ur' ? 'ur-PK' : locale, {
        style: 'currency',
        currency: iso,
        minimumFractionDigits: digits === 0 ? 0 : (major % 1 === 0 && iso === 'PKR' ? 0 : digits),
        maximumFractionDigits: digits,
      }).format(major);
    } catch (_) {
      return `${iso} ${major.toFixed(digits)}`;
    }
  }

  /** Display a UTC ISO timestamp in the organization/user IANA timezone */
  function formatUtcInTz(isoUtc, timezone = 'UTC', locale = 'en') {
    if (!isoUtc) return '';
    try {
      const d = new Date(isoUtc);
      return new Intl.DateTimeFormat(locale === 'ur' ? 'ur-PK' : locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: timezone || 'UTC',
      }).format(d);
    } catch (_) {
      return String(isoUtc);
    }
  }

  /** Calendar date (YYYY-MM-DD) for an instant in an IANA timezone — never the UTC date by accident. */
  function dateInTimezone(timezone, date = new Date()) {
    const tz = timezone || detectTimezone();
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      }).formatToParts(date);
      const get = (type) => (parts.find((p) => p.type === type) || {}).value || '';
      return `${get('year')}-${get('month')}-${get('day')}`;
    } catch (_) {
      return dateInTimezone('UTC', date);
    }
  }

  /** Day of week (0 = Sunday … 6 = Saturday) for an instant in an IANA timezone. */
  function weekdayInTimezone(timezone, date = new Date()) {
    const tz = timezone || detectTimezone();
    try {
      const name = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(date);
      const idx = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(name);
      return idx >= 0 ? idx : date.getDay();
    } catch (_) {
      return date.getDay();
    }
  }

  /** Format a wall-clock 'HH:MM[:SS]' time for display (timetable entries
      are local org-timezone times, so no timezone conversion applies). */
  function formatTimeOfDay(hhmm, locale = 'en') {
    const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || ''));
    if (!m) return String(hhmm || '');
    const d = new Date(Date.UTC(2000, 0, 3, Number(m[1]), Number(m[2])));
    try {
      return new Intl.DateTimeFormat(locale === 'ur' ? 'ur-PK' : locale, {
        hour: 'numeric', minute: '2-digit', timeZone: 'UTC',
      }).format(d);
    } catch (_) {
      return `${m[1].padStart(2, '0')}:${m[2]}`;
    }
  }

  /** UTC ISO instant for a wall-clock date+time in an IANA timezone (e.g. assignment due end-of-day). */
  function zonedDateTimeToUtcIso(dateStr, timeStr, timezone) {
    const tz = timezone || detectTimezone();
    const [y, mo, d] = String(dateStr).split('-').map(Number);
    const [h, mi, s] = String(timeStr || '23:59:59').split(':').map(Number);
    if (![y, mo, d].every(Number.isFinite)) return null;
    let utc = Date.UTC(y, mo - 1, d, h || 0, mi || 0, s || 0);
    try {
      for (let i = 0; i < 2; i += 1) {
        const parts = new Intl.DateTimeFormat('en-CA', {
          timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
        }).formatToParts(new Date(utc));
        const get = (type) => Number((parts.find((p) => p.type === type) || {}).value || 0);
        const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
        utc += Date.UTC(y, mo - 1, d, h || 0, mi || 0, s || 0) - asUtc;
      }
    } catch (_) { /* fall back to the naive UTC instant */ }
    return new Date(utc).toISOString();
  }

  /** Detect user browser IANA timezone safely */
  function detectTimezone() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch (_) {
      return 'UTC';
    }
  }

  /** Validate & convert YouTube/Vimeo links to safe HTTPS embed URLs (no uploads in Phase 2A) */
  function normalizeVideoEmbedUrl(rawUrl) {
    const raw = String(rawUrl || '').trim();
    if (!raw) return '';
    let u;
    try {
      u = new URL(raw);
    } catch (_) {
      throw new Error('INVALID_EMBED_URL');
    }
    if (u.protocol !== 'https:') throw new Error('INVALID_EMBED_URL');
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (u.pathname.startsWith('/embed/')) {
        const eid = u.pathname.slice('/embed/'.length).split('/')[0];
        if (eid && /^[\w-]{6,20}$/.test(eid)) return `https://www.youtube.com/embed/${eid}`;
        throw new Error('INVALID_EMBED_URL');
      }
      const v = u.searchParams.get('v');
      if (v && /^[\w-]{6,20}$/.test(v)) return `https://www.youtube.com/embed/${v}`;
    }
    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      if (id && /^[\w-]{6,20}$/.test(id)) return `https://www.youtube.com/embed/${id}`;
    }
    if (host === 'vimeo.com') {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
    }
    if (host === 'player.vimeo.com' && u.pathname.startsWith('/video/')) {
      const vid = u.pathname.slice('/video/'.length).split('/')[0];
      if (vid && /^\d+$/.test(vid)) return `https://player.vimeo.com/video/${vid}`;
      throw new Error('INVALID_EMBED_URL');
    }
    throw new Error('INVALID_EMBED_URL');
  }

  function formatDuration(seconds) {
    const s = Math.max(0, Math.round(Number(seconds) || 0));
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function parseDurationToSeconds(text) {
    const parts = String(text || '').trim().split(':').map(Number);
    if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      return Math.max(0, parts[0] * 60 + parts[1]);
    }
    return 600;
  }

  /* Optional note timestamp: '' -> null, 'mm:ss' or 'h:mm:ss' -> seconds,
     anything else -> NaN (caller rejects). Seconds part must be 0-59. */
  function parseTimestampToSeconds(text) {
    const raw = String(text ?? '').trim();
    if (!raw) return null;
    const parts = raw.split(':');
    if (parts.length < 2 || parts.length > 3) return NaN;
    if (!parts.every((p) => /^\d+$/.test(p))) return NaN;
    const nums = parts.map(Number);
    const secs = nums[nums.length - 1];
    const mins = nums[nums.length - 2];
    if (secs > 59 || (nums.length === 3 && mins > 59)) return NaN;
    return nums.length === 3 ? nums[0] * 3600 + mins * 60 + secs : mins * 60 + secs;
  }

  function formatTimestampSeconds(seconds) {
    if (seconds === null || seconds === undefined || !Number.isFinite(Number(seconds))) return '';
    const s = Math.max(0, Math.round(Number(seconds)));
    const h = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    const mm = String(mins).padStart(2, '0');
    const ss = String(rem).padStart(2, '0');
    return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  }

  /* ---------------- Runtime Connection Management ---------------- */

  function isSupabaseMode() {
    return client !== null;
  }

  function getConfigSummary() {
    return {
      mode: isSupabaseMode() ? 'supabase' : 'mock',
      supabaseUrl: activeConfig.supabaseUrl,
      hasAnonKey: Boolean(activeConfig.supabaseAnonKey),
    };
  }

  function saveRuntimeConfig({ supabaseUrl, supabaseAnonKey }) {
    const cleanUrl = String(supabaseUrl || '').trim().replace(/\/+$/, '');
    const cleanKey = String(supabaseAnonKey || '').trim();
    if (cleanKey && isServiceRoleKey(cleanKey)) {
      throw new Error('SERVICE_ROLE_FORBIDDEN');
    }
    if (cleanUrl && !/^https:\/\//i.test(cleanUrl)) {
      throw new Error('INVALID_SUPABASE_URL');
    }
    activeConfig = { supabaseUrl: cleanUrl, supabaseAnonKey: cleanKey };
    localStorage.setItem(CFG_STORAGE_KEY, JSON.stringify(activeConfig));
    initClient();
    return getConfigSummary();
  }

  function clearRuntimeConfig() {
    localStorage.removeItem(CFG_STORAGE_KEY);
    activeConfig = resolveConfig();
    initClient();
    return getConfigSummary();
  }

  /* ---------------- Mock Storage (sole localStorage gateway) ---------------- */

  const mock = {
    loadState() {
      return safeParse(localStorage.getItem(MOCK_STATE_KEY), null);
    },
    saveState(state) {
      try {
        localStorage.setItem(MOCK_STATE_KEY, JSON.stringify(state));
      } catch (_) {}
    },
    clearState() {
      localStorage.removeItem(MOCK_STATE_KEY);
    },
  };

  /* ---------------- Auth & Profile (Supabase Mode) ---------------- */

  async function getSession() {
    if (!client) return null;
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    return data.session;
  }

  function onAuthStateChange(callback) {
    if (!client) return { unsubscribe: () => {} };
    const { data } = client.auth.onAuthStateChange((event, session) => {
      callback(event, session);
    });
    return data.subscription;
  }

  async function signUp({ email, password, fullName, locale, timezone }) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { data, error } = await client.auth.signUp({
      email: String(email).trim().toLowerCase(),
      password,
      options: {
        data: {
          full_name: String(fullName || '').trim(),
          locale: locale || 'en',
          timezone: timezone || detectTimezone(),
        },
      },
    });
    if (error) throw error;
    if (data.session) {
      await acceptPendingInvites().catch(() => 0);
    }
    return data;
  }

  async function signIn({ email, password }) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { data, error } = await client.auth.signInWithPassword({
      email: String(email).trim().toLowerCase(),
      password,
    });
    if (error) throw error;
    await acceptPendingInvites().catch(() => 0);
    return data;
  }

  async function resetPassword(email) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const clean = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new Error('INVALID_EMAIL');
    const redirectTo = window.location.origin + window.location.pathname;
    const { data, error } = await client.auth.resetPasswordForEmail(clean, { redirectTo });
    if (error) throw error;
    return data;
  }

  // detectSessionInUrl is off, so a recovery link's hash tokens must be
  // exchanged for a session explicitly before updateUser can work.
  async function consumeRecoveryFromUrl() {
    if (!client) return false;
    const hash = String(window.location.hash || '').replace(/^#/, '');
    const params = new URLSearchParams(hash);
    if (params.get('type') !== 'recovery') return false;
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    if (!accessToken || !refreshToken) return false;
    const { error } = await client.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) throw error;
    return true;
  }

  async function updatePassword(newPassword) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    if (!newPassword || String(newPassword).length < 6) throw new Error('PASSWORD_TOO_SHORT');
    const { data, error } = await client.auth.updateUser({ password: String(newPassword) });
    if (error) throw error;
    return data;
  }

  async function signOut() {
    if (!client) return;
    const { error } = await client.auth.signOut();
    if (error) throw error;
  }

  async function getMyProfile() {
    if (!client) return null;
    const session = await getSession();
    if (!session) return null;
    const { data, error } = await client
      .from('profiles')
      .select('id, email, full_name, locale, timezone, deletion_requested_at')
      .eq('id', session.user.id)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  /* ---------------- Organizations & Memberships ---------------- */

  async function acceptPendingInvites() {
    if (!client) return 0;
    const { data, error } = await client.rpc('accept_my_invitations');
    if (error) throw error;
    return data || 0;
  }

  async function listMyOrganizations() {
    if (!client) return [];
    const session = await getSession();
    if (!session) return [];
    const { data, error } = await client
      .from('memberships')
      .select(`
        role,
        status,
        organization:organizations (
          id, name, mode, country, currency, timezone, default_locale, enabled_modules, created_at
        )
      `)
      .eq('user_id', session.user.id)
      .eq('status', 'active');
    if (error) throw error;
    return (data || [])
      .filter((row) => row.organization)
      .map((row) => ({ ...row.organization, role: row.role }));
  }

  async function createOrganization({ name, mode, country, currency, timezone, defaultLocale, enabledModules }) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { data, error } = await client.rpc('create_organization_with_owner', {
      p_name: name,
      p_mode: mode,
      p_country: String(country || 'PK').toUpperCase(),
      p_currency: normalizeCurrency(currency),
      p_timezone: timezone || detectTimezone(),
      p_default_locale: defaultLocale || 'en',
      p_enabled_modules: enabledModules || {},
    });
    if (error) throw error;
    return data;
  }

  async function updateOrganizationModules(orgId, enabledModules) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { data, error } = await client
      .from('organizations')
      .update({ enabled_modules: enabledModules })
      .eq('id', orgId)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function inviteMember({ orgId, email, role = 'student', containerId = null }) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { data, error } = await client.rpc('invite_org_member', {
      p_org_id: orgId,
      p_email: String(email).trim().toLowerCase(),
      p_role: role,
      p_container_id: containerId || null,
    });
    if (error) throw error;
    return data;
  }

  async function listMembers(orgId) {
    if (!client) return [];
    const { data, error } = await client
      .from('memberships')
      .select('id, user_id, role, status, created_at')
      .eq('organization_id', orgId);
    if (error) throw error;
    if (!data || !data.length) return [];
    const ids = data.map((m) => m.user_id);
    const { data: profiles } = await client
      .from('profiles')
      .select('id, email, full_name')
      .in('id', ids);
    const map = {};
    (profiles || []).forEach((p) => { map[p.id] = p; });
    return data.map((m) => ({
      ...m,
      membership_id: m.id,
      email: map[m.user_id]?.email || '',
      full_name: map[m.user_id]?.full_name || '',
    }));
  }

  /* Member management (owner/admin only; SECURITY DEFINER RPCs enforce
     owner protection + last-admin protection server-side). */
  async function listOrgMembers(orgId) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { data, error } = await client.rpc('list_org_members', { p_org_id: orgId });
    if (error) throw error;
    return (data || []).map((m) => ({ ...m, id: m.membership_id }));
  }

  async function listOrgInvitations(orgId) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { data, error } = await client.rpc('list_org_invitations', { p_org_id: orgId });
    if (error) throw error;
    return (data || []).map((i) => ({ ...i, id: i.invitation_id }));
  }

  async function changeMemberRole({ orgId, membershipId, role }) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    if (!['admin', 'teacher', 'student'].includes(role)) throw new Error('INVALID_MEMBER_ROLE');
    const { data, error } = await client.rpc('change_member_role', {
      p_org_id: orgId,
      p_membership_id: membershipId,
      p_role: role,
    });
    if (error) throw error;
    return data;
  }

  async function removeOrgMember({ orgId, membershipId }) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { data, error } = await client.rpc('remove_org_member', {
      p_org_id: orgId,
      p_membership_id: membershipId,
    });
    if (error) throw error;
    return data;
  }

  async function revokeOrgInvitation({ orgId, invitationId }) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { data, error } = await client.rpc('revoke_org_invitation', {
      p_org_id: orgId,
      p_invitation_id: invitationId,
    });
    if (error) throw error;
    return data;
  }

  /* ---------------- Vertical Slice: Containers, Modules, Lessons, Progress ---------------- */

  async function loadWorkspaceSlice(orgId) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const [
      containersRes, modulesRes, lessonsRes, progressRes, enrollRes,
      assignRes, subRes, attRes, feeRes, certRes, postRes, annRes,
    ] = await Promise.all([
      client.from('containers').select('*').eq('organization_id', orgId).order('created_at', { ascending: false }),
      client.from('modules').select('*').eq('organization_id', orgId).order('position', { ascending: true }),
      client.from('lessons').select('*').eq('organization_id', orgId).order('position', { ascending: true }),
      client.from('lesson_progress').select('*').eq('organization_id', orgId),
      client.from('enrollments').select('*').eq('organization_id', orgId),
      client.from('assignments').select('*').eq('organization_id', orgId).order('created_at', { ascending: false }),
      client.from('submissions').select('*').eq('organization_id', orgId).order('updated_at', { ascending: false }),
      client.from('attendance_records').select('*').eq('organization_id', orgId).order('session_date', { ascending: false }),
      client.from('fee_records').select('*').eq('organization_id', orgId).order('created_at', { ascending: false }),
      client.from('certificates').select('*').eq('organization_id', orgId).order('issued_at', { ascending: false }),
      client.from('community_posts').select('*').eq('organization_id', orgId).order('created_at', { ascending: false }),
      client.from('announcements').select('*').eq('organization_id', orgId).order('pinned', { ascending: false }).order('published_at', { ascending: false }),
    ]);
    for (const r of [containersRes, modulesRes, lessonsRes, progressRes, enrollRes, assignRes, subRes, attRes, feeRes, certRes, postRes, annRes]) {
      if (r.error) throw r.error;
    }
    return {
      containers: containersRes.data || [],
      modules: modulesRes.data || [],
      lessons: lessonsRes.data || [],
      progress: progressRes.data || [],
      enrollments: enrollRes.data || [],
      assignments: assignRes.data || [],
      submissions: subRes.data || [],
      attendance: attRes.data || [],
      fees: feeRes.data || [],
      certificates: certRes.data || [],
      community: postRes.data || [],
      announcements: annRes.data || [],
    };
  }

  async function createContainer(orgId, payload) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    const { data, error } = await client
      .from('containers')
      .insert({
        organization_id: orgId,
        code: payload.code || '',
        title: payload.title,
        description: payload.description || '',
        category: payload.category || 'General',
        cohort: payload.cohort || '',
        accent: payload.accent || 'teal',
        instructor_id: session ? session.user.id : null,
        published: true,
        price_minor: Number.isFinite(Number(payload.priceMinor)) ? Math.round(Number(payload.priceMinor)) : 0,
        currency: normalizeCurrency(payload.currency),
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function createModule(orgId, containerId, title, position = 0) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { data, error } = await client
      .from('modules')
      .insert({
        organization_id: orgId,
        container_id: containerId,
        title,
        position,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function createLesson(orgId, containerId, moduleId, payload) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const safeEmbed = payload.videoEmbedUrl ? normalizeVideoEmbedUrl(payload.videoEmbedUrl) : null;
    const { data, error } = await client
      .from('lessons')
      .insert({
        organization_id: orgId,
        container_id: containerId,
        module_id: moduleId,
        title: payload.title,
        summary: payload.summary || '',
        lesson_type: payload.lessonType || 'video',
        video_embed_url: safeEmbed || null,
        duration_seconds: parseDurationToSeconds(payload.duration),
        position: payload.position || 0,
        resources: payload.resources || [],
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function setLessonProgress({ orgId, containerId, lessonId, completed }) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const { data, error } = await client
      .from('lesson_progress')
      .upsert(
        {
          organization_id: orgId,
          container_id: containerId,
          lesson_id: lessonId,
          user_id: session.user.id,
          completed: Boolean(completed),
          progress_pct: completed ? 100 : 0,
          completed_at: completed ? new Date().toISOString() : null,
        },
        { onConflict: 'lesson_id,user_id' }
      )
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  /* ---------------- Phase 2B: Assignments & Submissions ---------------- */

  async function createAssignment(orgId, { containerId, title, instructions = '', dueAt = null, maxScore = 100 }) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    const { data, error } = await client
      .from('assignments')
      .insert({
        organization_id: orgId,
        container_id: containerId,
        title: String(title).trim(),
        instructions: String(instructions || '').trim(),
        due_at: dueAt || null,
        max_score: Math.max(1, Math.round(Number(maxScore) || 100)),
        created_by: session ? session.user.id : null,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function submitAssignment(orgId, { assignmentId, body }) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const { data, error } = await client
      .from('submissions')
      .upsert(
        {
          organization_id: orgId,
          assignment_id: assignmentId,
          user_id: session.user.id,
          body: String(body || '').trim(),
          status: 'submitted',
          submitted_at: new Date().toISOString(),
        },
        { onConflict: 'assignment_id,user_id' }
      )
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function gradeSubmission(submissionId, { score, feedback = '' }) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    const { data, error } = await client
      .from('submissions')
      .update({
        score: Math.max(0, Math.round(Number(score) || 0)),
        feedback: String(feedback || '').trim(),
        status: 'graded',
        graded_by: session ? session.user.id : null,
        graded_at: new Date().toISOString(),
      })
      .eq('id', submissionId)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  /* ---------------- Phase 2B: Attendance Register ---------------- */

  async function markAttendance(orgId, { containerId, userId, sessionDate, status, note = '' }) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    const { data, error } = await client
      .from('attendance_records')
      .upsert(
        {
          organization_id: orgId,
          container_id: containerId,
          user_id: userId,
          session_date: sessionDate,
          status,
          note: String(note || '').trim(),
          marked_by: session ? session.user.id : null,
        },
        { onConflict: 'container_id,user_id,session_date' }
      )
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  /* ---------------- Phase 2B: Fees Ledger (Minor Units + ISO Currency) ---------------- */

  async function createFeeRecord(orgId, { userId, containerId = null, itemLabel, amountMinor, currency, method = 'manual', dueAt = null }) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const minor = Math.max(0, Math.round(Number(amountMinor) || 0));
    const iso = normalizeCurrency(currency);
    const { data, error } = await client
      .from('fee_records')
      .insert({
        organization_id: orgId,
        container_id: containerId || null,
        user_id: userId,
        item_label: String(itemLabel || '').trim(),
        amount_minor: minor,
        currency: iso,
        method: String(method || 'manual').trim(),
        provider: 'manual',
        status: 'pending',
        due_at: dueAt || null,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function setFeeStatus(feeId, status) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    const isPaid = status === 'paid';
    const { data, error } = await client
      .from('fee_records')
      .update({
        status,
        verified_by: isPaid && session ? session.user.id : null,
        verified_at: isPaid ? new Date().toISOString() : null,
      })
      .eq('id', feeId)
      .select()
      .single();
    if (error) throw error;
    return data;
  }


  const FEE_RECEIPT_METHODS = ['jazzcash', 'easypaisa', 'raast', 'bank_transfer', 'cash', 'manual'];

  async function submitFeeReceipt(feeId, { method, receiptUrl = '', reference = '' } = {}) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const cleanMethod = String(method || '').trim().toLowerCase();
    if (!FEE_RECEIPT_METHODS.includes(cleanMethod)) throw new Error('INVALID_PAYMENT_METHOD');
    const cleanUrl = String(receiptUrl || '').trim();
    if (cleanUrl && !/^https:\/\//i.test(cleanUrl)) throw new Error('RECEIPT_URL_MUST_BE_HTTPS');
    const cleanRef = String(reference || '').trim();
    if (cleanRef.length > 120) throw new Error('RECEIPT_REFERENCE_TOO_LONG');
    if (!cleanRef && !cleanUrl) throw new Error('RECEIPT_REFERENCE_REQUIRED');
    const { data, error } = await client.rpc('submit_fee_receipt', {
      p_fee_id: feeId,
      p_method: cleanMethod,
      p_receipt_url: cleanUrl || null,
      p_reference: cleanRef || null,
    });
    if (error) throw error;
    return data;
  }

  /* ---------------- Phase 2B: Community Feed ---------------- */

  async function createCommunityPost(orgId, { title, body = '', tag = 'Discussion', containerId = null }) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const { data, error } = await client
      .from('community_posts')
      .insert({
        organization_id: orgId,
        container_id: containerId || null,
        author_id: session.user.id,
        tag: String(tag || 'Discussion').trim(),
        title: String(title || '').trim(),
        body: String(body || '').trim(),
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function deleteCommunityPost(postId) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { error } = await client
      .from('community_posts')
      .delete()
      .eq('id', postId);
    if (error) throw error;
  }

  /* ---------------- Community Likes, Replies & XP Leaderboard ---------------- */

  async function listCommunityLikes(orgId) {
    if (!client) return [];
    const session = await getSession();
    if (!session) return [];
    const { data, error } = await client
      .from('community_post_likes')
      .select('*')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  async function listCommunityReplies(orgId) {
    if (!client) return [];
    const session = await getSession();
    if (!session) return [];
    const { data, error } = await client
      .from('community_post_replies')
      .select('*')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  /* Likes + replies for the whole org feed in one round trip pair. */
  async function listCommunitySocial(orgId) {
    const [likes, replies] = await Promise.all([
      listCommunityLikes(orgId),
      listCommunityReplies(orgId),
    ]);
    return { likes, replies };
  }

  /* liked=true removes my like, liked=false adds it. Self-likes are
     blocked by a Postgres trigger (XP cannot be farmed). */
  async function toggleCommunityLike({ orgId, postId, liked } = {}) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    if (liked) {
      const { error } = await client
        .from('community_post_likes')
        .delete()
        .eq('post_id', postId)
        .eq('user_id', session.user.id);
      if (error) throw error;
      return { post_id: postId, user_id: session.user.id, organization_id: orgId, liked: false };
    }
    const { data, error } = await client
      .from('community_post_likes')
      .insert({
        organization_id: orgId,
        post_id: postId,
        user_id: session.user.id,
      })
      .select()
      .single();
    if (error) throw error;
    return Object.assign({}, data, { liked: true });
  }

  function cleanReplyBody(body) {
    const clean = String(body || '').trim();
    if (!clean || clean.length > 2000) throw new Error('INVALID_REPLY_BODY');
    return clean;
  }

  async function createCommunityReply({ orgId, postId, body } = {}) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const { data, error } = await client
      .from('community_post_replies')
      .insert({
        organization_id: orgId,
        post_id: postId,
        author_id: session.user.id,
        body: cleanReplyBody(body),
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function deleteCommunityReply(replyId) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const { error } = await client
      .from('community_post_replies')
      .delete()
      .eq('id', replyId);
    if (error) throw error;
  }

  /* XP from real activity, computed server-side (member-only RPC):
     posts x10 + replies x5 + likes received x2 + lessons x20 + submissions x15. */
  async function getOrgLeaderboard(orgId) {
    if (!client) return [];
    const session = await getSession();
    if (!session) return [];
    const { data, error } = await client.rpc('org_leaderboard', { p_org_id: orgId });
    if (error) throw error;
    return (data || []).map((row) => Object.assign({}, row, {
      xp: Number(row.xp) || 0,
      posts: Number(row.posts) || 0,
      replies: Number(row.replies) || 0,
      likes_received: Number(row.likes_received) || 0,
      lessons_completed: Number(row.lessons_completed) || 0,
      assignments_submitted: Number(row.assignments_submitted) || 0,
    }));
  }

  /* ---------------- Announcements (members read; owner/admin/teacher write) ---------------- */

  async function listAnnouncements(orgId) {
    if (!client) return [];
    const { data, error } = await client
      .from('announcements')
      .select('*')
      .eq('organization_id', orgId)
      .order('pinned', { ascending: false })
      .order('published_at', { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async function createAnnouncement({ orgId, containerId = null, title, body = '', pinned = false } = {}) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const cleanTitle = String(title || '').trim();
    if (!cleanTitle || cleanTitle.length > 180) throw new Error('INVALID_ANNOUNCEMENT_TITLE');
    const { data, error } = await client
      .from('announcements')
      .insert({
        organization_id: orgId,
        container_id: containerId || null,
        author_id: session.user.id,
        title: cleanTitle,
        body: String(body || '').trim(),
        pinned: Boolean(pinned),
        published_at: new Date().toISOString(),
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function deleteAnnouncement(announcementId) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { error } = await client
      .from('announcements')
      .delete()
      .eq('id', announcementId);
    if (error) throw error;
  }

  /* ---------------- Weekly Timetable (members read; staff write) ----------------
     start_time/end_time are wall-clock times in the organization timezone. */

  async function listTimetableEntries(orgId) {
    if (!client) return [];
    const { data, error } = await client
      .from('timetable_entries')
      .select('*')
      .eq('organization_id', orgId)
      .order('day_of_week', { ascending: true })
      .order('start_time', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  async function createTimetableEntry({ orgId, containerId = null, title = '', dayOfWeek, startTime, endTime, room = '', teacherName = '' } = {}) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const day = Number(dayOfWeek);
    if (!Number.isInteger(day) || day < 0 || day > 6) throw new Error('INVALID_TIMETABLE_DAY');
    const timeRe = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
    const start = String(startTime || '').trim();
    const end = String(endTime || '').trim();
    if (!timeRe.test(start) || !timeRe.test(end) || end <= start) {
      throw new Error('INVALID_TIMETABLE_TIME');
    }
    const cleanTitle = String(title || '').trim();
    const cleanRoom = String(room || '').trim();
    const cleanTeacher = String(teacherName || '').trim();
    if (cleanTitle.length > 180 || cleanRoom.length > 120 || cleanTeacher.length > 120) {
      throw new Error('INVALID_TIMETABLE_TEXT');
    }
    const { data, error } = await client
      .from('timetable_entries')
      .insert({
        organization_id: orgId,
        container_id: containerId || null,
        author_id: session.user.id,
        title: cleanTitle,
        day_of_week: day,
        start_time: start,
        end_time: end,
        room: cleanRoom,
        teacher_name: cleanTeacher,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function deleteTimetableEntry(entryId) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { error } = await client
      .from('timetable_entries')
      .delete()
      .eq('id', entryId);
    if (error) throw error;
  }

  /* ---------------- Lesson Notes (PRIVATE: own rows only, RLS-enforced) ---------------- */

  async function listLessonNotes(lessonId) {
    if (!client) return [];
    const session = await getSession();
    if (!session) return [];
    const { data, error } = await client
      .from('lesson_notes')
      .select('*')
      .eq('lesson_id', lessonId)
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async function createLessonNote({ orgId, lessonId, body, timestampSeconds = null } = {}) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const cleanBody = String(body || '').trim();
    if (!cleanBody || cleanBody.length > 4000) throw new Error('INVALID_NOTE_BODY');
    let ts = null;
    if (timestampSeconds !== null && timestampSeconds !== undefined && timestampSeconds !== '') {
      ts = Number(timestampSeconds);
      if (!Number.isInteger(ts) || ts < 0) throw new Error('INVALID_NOTE_TIMESTAMP');
    }
    const { data, error } = await client
      .from('lesson_notes')
      .insert({
        organization_id: orgId,
        lesson_id: lessonId,
        user_id: session.user.id,
        body: cleanBody,
        timestamp_seconds: ts,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function deleteLessonNote(noteId) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const { error } = await client
      .from('lesson_notes')
      .delete()
      .eq('id', noteId)
      .eq('user_id', session.user.id);
    if (error) throw error;
  }

  /* ---------------- Lesson Q&A (members read/post; author/staff moderate) ---------------- */

  function cleanQaBody(body) {
    const clean = String(body || '').trim();
    if (!clean || clean.length > 2000) throw new Error('INVALID_QA_BODY');
    return clean;
  }

  async function listLessonQuestions(lessonId) {
    if (!client) return [];
    const session = await getSession();
    if (!session) return [];
    const { data, error } = await client
      .from('lesson_questions')
      .select('*')
      .eq('lesson_id', lessonId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async function listLessonAnswers(questionIds) {
    if (!client) return [];
    const ids = (questionIds || []).filter(Boolean);
    if (!ids.length) return [];
    const session = await getSession();
    if (!session) return [];
    const { data, error } = await client
      .from('lesson_answers')
      .select('*')
      .in('question_id', ids)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  /* Questions (newest first) + their answers (oldest first) for one lesson. */
  async function listLessonQa(lessonId) {
    const questions = await listLessonQuestions(lessonId);
    const answers = await listLessonAnswers(questions.map((q) => q.id));
    return { questions, answers };
  }

  async function createLessonQuestion({ orgId, lessonId, body } = {}) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const { data, error } = await client
      .from('lesson_questions')
      .insert({
        organization_id: orgId,
        lesson_id: lessonId,
        author_id: session.user.id,
        body: cleanQaBody(body),
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function deleteLessonQuestion(questionId) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const { error } = await client
      .from('lesson_questions')
      .delete()
      .eq('id', questionId);
    if (error) throw error;
  }

  async function createLessonAnswer({ orgId, questionId, body } = {}) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const { data, error } = await client
      .from('lesson_answers')
      .insert({
        organization_id: orgId,
        question_id: questionId,
        author_id: session.user.id,
        body: cleanQaBody(body),
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function deleteLessonAnswer(answerId) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const { error } = await client
      .from('lesson_answers')
      .delete()
      .eq('id', answerId);
    if (error) throw error;
  }

  /* Question author or staff only (RPC-validated); toggles acceptance and
     clears any previously accepted answer on the same question. */
  async function acceptLessonAnswer(answerId) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const { data, error } = await client.rpc('accept_lesson_answer', { p_answer_id: answerId });
    if (error) throw error;
    return data;
  }

  /* ---------------- Lesson Resource Links (staff add; members open) ----------------
     Links plus uploaded files (Storage section below). Type is auto-detected
     from the URL here and re-derived by a Postgres trigger, so a client
     cannot mislabel a resource. */

  function detectResourceType(url) {
    const v = String(url || '').toLowerCase();
    if (/\.pdf($|[?#])/.test(v)) return 'pdf';
    if (/(youtube\.com|youtu\.be|vimeo\.com)/.test(v)
      || /\.(mp4|webm|mov|m4v)($|[?#])/.test(v)) return 'video';
    if (/docs\.google\.com/.test(v)
      || /\.(docx?|xlsx?|pptx?|txt|md|csv|rtf|odt)($|[?#])/.test(v)) return 'doc';
    return 'link';
  }

  function cleanResourceTitle(title) {
    const clean = String(title || '').trim();
    if (!clean || clean.length > 180) throw new Error('INVALID_RESOURCE_TITLE');
    return clean;
  }

  function cleanResourceUrl(url) {
    const clean = String(url || '').trim();
    if (!clean || clean.length > 2048 || /\s/.test(clean)) throw new Error('INVALID_RESOURCE_URL');
    let parsed;
    try { parsed = new URL(clean); } catch (e) { throw new Error('INVALID_RESOURCE_URL'); }
    if (parsed.protocol !== 'https:' || !parsed.hostname
      || (parsed.hostname !== 'localhost' && !parsed.hostname.includes('.'))) {
      throw new Error('INVALID_RESOURCE_URL');
    }
    return clean;
  }

  async function listLessonResources(lessonId) {
    if (!client) return [];
    const session = await getSession();
    if (!session) return [];
    const { data, error } = await client
      .from('lesson_resources')
      .select('*')
      .eq('lesson_id', lessonId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async function createLessonResource({ orgId, lessonId, title, url } = {}) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const cleanUrl = cleanResourceUrl(url);
    const { data, error } = await client
      .from('lesson_resources')
      .insert({
        organization_id: orgId,
        lesson_id: lessonId,
        author_id: session.user.id,
        title: cleanResourceTitle(title),
        url: cleanUrl,
        resource_type: detectResourceType(cleanUrl),
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function deleteLessonResource(resourceId, storagePath) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const { error } = await client
      .from('lesson_resources')
      .delete()
      .eq('id', resourceId);
    if (error) throw error;
    // Best-effort: remove the uploaded object too (row is already gone).
    if (storagePath && client.storage) {
      try { await client.storage.from(LESSON_FILES_BUCKET).remove([storagePath]); } catch (_) { /* orphan cleanup is best-effort */ }
    }
  }

  /* ---------------- Lesson File Uploads (Supabase Storage, private bucket) --
     Bucket "lesson-files" is private; objects live at orgId/lessonId/file.
     Storage RLS (supabase/storage_resources.sql): org members read, staff
     write. Members open files via short-lived signed URLs only. */

  const LESSON_FILES_BUCKET = 'lesson-files';
  const MAX_LESSON_FILE_BYTES = 10 * 1024 * 1024;
  const ALLOWED_FILE_EXTS = new Set([
    'pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg',
    'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'md', 'csv', 'rtf', 'odt',
    'zip', 'mp3', 'mp4', 'webm', 'mov', 'm4v',
  ]);

  function fileExtension(name) {
    const m = String(name || '').toLowerCase().match(/\.([a-z0-9]+)$/);
    return m ? m[1] : '';
  }

  function sanitizeFileName(name) {
    const base = String(name || 'file').split(/[\\/]/).pop()
      .replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120);
    return base || 'file';
  }

  function isStorageMissingError(err) {
    const msg = String((err && err.message) || err || '').toLowerCase();
    return msg.includes('bucket not found') || msg.includes('bucket does not exist')
      || (err && (err.statusCode === '404' || err.status === 404) && msg.includes('bucket'));
  }

  async function uploadLessonFile({ orgId, lessonId, file, title } = {}) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    if (!file || !file.name) throw new Error('NO_FILE');
    if (Number(file.size) > MAX_LESSON_FILE_BYTES) throw new Error('FILE_TOO_LARGE');
    if (!ALLOWED_FILE_EXTS.has(fileExtension(file.name))) throw new Error('FILE_TYPE_NOT_ALLOWED');
    const safeName = sanitizeFileName(file.name);
    const unique = (window.crypto && typeof window.crypto.randomUUID === 'function')
      ? window.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const storagePath = `${orgId}/${lessonId}/${unique}-${safeName}`;
    const up = await client.storage.from(LESSON_FILES_BUCKET)
      .upload(storagePath, file, { contentType: file.type || 'application/octet-stream', upsert: false });
    if (up.error) {
      if (isStorageMissingError(up.error)) throw new Error('STORAGE_BUCKET_MISSING');
      throw up.error;
    }
    const cleanTitle = String(title || '').trim().slice(0, 180) || safeName.slice(0, 180);
    const { data, error } = await client
      .from('lesson_resources')
      .insert({
        organization_id: orgId,
        lesson_id: lessonId,
        author_id: session.user.id,
        title: cleanTitle,
        url: null,
        storage_path: storagePath,
        file_name: safeName,
        file_size: Number(file.size) || null,
        mime_type: file.type || null,
        resource_type: detectResourceType(safeName),
      })
      .select()
      .single();
    if (error) {
      // Roll back the orphaned object so storage never fills with dead files.
      try { await client.storage.from(LESSON_FILES_BUCKET).remove([storagePath]); } catch (_) { /* best-effort */ }
      if (isStorageMissingError(error)) throw new Error('STORAGE_BUCKET_MISSING');
      throw error;
    }
    return data;
  }

  async function getLessonFileUrl(storagePath) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const { data, error } = await client.storage.from(LESSON_FILES_BUCKET)
      .createSignedUrl(storagePath, 3600);
    if (error) {
      if (isStorageMissingError(error)) throw new Error('STORAGE_BUCKET_MISSING');
      throw error;
    }
    return data && data.signedUrl;
  }

  /* ---------------- AI Tutor (bring-your-own Gemini API key) ---------------
     The user's Gemini key lives ONLY in this browser's localStorage and is
     sent ONLY to Google's generativelanguage API when they ask a question.
     It is never sent to Supabase, never stored server-side, and can be
     removed any time. Without a key the UI falls back to the local preview. */

  const GEMINI_KEY_STORAGE = 'prism_gemini_key_v1';
  const GEMINI_MODEL = 'gemini-2.0-flash';

  function getGeminiKey() {
    try { return String(localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim(); } catch (_) { return ''; }
  }

  function hasGeminiKey() { return Boolean(getGeminiKey()); }

  function setGeminiKey(key) {
    const clean = String(key || '').trim();
    if (!clean || clean.length < 20 || /\s/.test(clean)) throw new Error('INVALID_GEMINI_KEY');
    localStorage.setItem(GEMINI_KEY_STORAGE, clean);
    return clean;
  }

  function clearGeminiKey() {
    try { localStorage.removeItem(GEMINI_KEY_STORAGE); } catch (_) { /* ignore */ }
  }

  async function askGeminiTutor({ courseTitle, lessonTitle, lessonSummary, question, history, lang } = {}) {
    const key = getGeminiKey();
    if (!key) throw new Error('GEMINI_KEY_MISSING');
    const q = String(question || '').trim();
    if (!q) throw new Error('GEMINI_EMPTY_QUESTION');
    const systemText = [
      'You are a friendly tutor inside an LMS lesson. Answer the student\'s question about this lesson clearly and concisely (under 200 words unless asked for more).',
      'Use simple language, give a short example when helpful, and if the question is unrelated to the lesson, gently steer back.',
      lang === 'ur' ? 'Reply in Urdu (Roman Urdu is fine if the student wrote in Roman Urdu).' : 'Reply in the language the student used.',
      courseTitle ? `Course: ${courseTitle}` : '',
      lessonTitle ? `Lesson: ${lessonTitle}` : '',
      lessonSummary ? `Lesson summary: ${lessonSummary}` : '',
    ].filter(Boolean).join('\n');
    const contents = [];
    (Array.isArray(history) ? history.slice(-6) : []).forEach((m) => {
      if (m && m.text) contents.push({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: String(m.text).slice(0, 2000) }] });
    });
    contents.push({ role: 'user', parts: [{ text: q.slice(0, 2000) }] });
    let res;
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemText }] },
          contents,
          generationConfig: { temperature: 0.6, maxOutputTokens: 800 },
        }),
      });
    } catch (_) {
      throw new Error('GEMINI_NETWORK');
    }
    if (res.status === 429) throw new Error('GEMINI_RATE_LIMIT');
    if (res.status === 400 || res.status === 401 || res.status === 403) throw new Error('GEMINI_KEY_INVALID');
    if (!res.ok) throw new Error('GEMINI_ERROR');
    let data = null;
    try { data = await res.json(); } catch (_) { /* fall through */ }
    const parts = data && data.candidates && data.candidates[0]
      && data.candidates[0].content && data.candidates[0].content.parts;
    const text = Array.isArray(parts) ? parts.map((p) => p.text || '').join('').trim() : '';
    if (!text) throw new Error('GEMINI_ERROR');
    return text;
  }

  /* ---------------- Checkpoint Quizzes (correct answers server-only) ----------------
     quiz_questions (incl. correct_option) is staff-only under RLS. Students
     fetch questions via get_quiz_for_attempt (answers stripped) and submit
     via submit_quiz_attempt (server-graded; attempts cannot be forged). */

  function cleanQuizQuestions(questions) {
    if (!Array.isArray(questions) || questions.length < 1 || questions.length > 50) {
      throw new Error('INVALID_QUIZ');
    }
    return questions.map((q) => {
      const prompt = String((q && q.prompt) || '').trim();
      const options = ((q && q.options) || []).map((o) => String(o || '').trim()).filter(Boolean);
      const correct = Number(q && q.correct_option);
      if (!prompt || prompt.length > 1000 || options.length < 2 || options.length > 4
        || options.some((o) => o.length > 500)
        || !Number.isInteger(correct) || correct < 0 || correct >= options.length) {
        throw new Error('INVALID_QUIZ');
      }
      return { prompt, options, correct_option: correct };
    });
  }

  async function listLessonQuizzes(lessonId) {
    if (!client) return [];
    const session = await getSession();
    if (!session) return [];
    const { data, error } = await client
      .from('quizzes')
      .select('*')
      .eq('lesson_id', lessonId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  }

  /* Attempts readable under RLS: own rows, or all rows for org staff. */
  async function listQuizAttempts(quizIds) {
    if (!client) return [];
    const ids = (Array.isArray(quizIds) ? quizIds : [quizIds]).filter(Boolean);
    if (!ids.length) return [];
    const session = await getSession();
    if (!session) return [];
    const { data, error } = await client
      .from('quiz_attempts')
      .select('*')
      .in('quiz_id', ids)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  }

  /* All quiz attempts in an org (Reports). RLS: owner or org staff read,
     so students only ever receive their own attempts. */
  async function listOrgQuizAttempts(orgId) {
    if (!client || !orgId) return [];
    const session = await getSession();
    if (!session) return [];
    const { data, error } = await client
      .from('quiz_attempts')
      .select('id, organization_id, quiz_id, user_id, score_percent, correct_count, total_questions, passed, created_at')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async function listLessonQuizData(lessonId) {
    const quizzes = await listLessonQuizzes(lessonId);
    const attempts = await listQuizAttempts(quizzes.map((q) => q.id));
    return { quizzes, attempts };
  }

  async function createQuiz({ orgId, lessonId, title, passPercent = 50, questions } = {}) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const cleanTitle = String(title || '').trim();
    const pass = Number(passPercent);
    if (!cleanTitle || cleanTitle.length > 180
      || !Number.isInteger(pass) || pass < 1 || pass > 100) {
      throw new Error('INVALID_QUIZ');
    }
    const { data, error } = await client.rpc('create_quiz', {
      p_org_id: orgId,
      p_lesson_id: lessonId,
      p_title: cleanTitle,
      p_pass_percent: pass,
      p_questions: cleanQuizQuestions(questions),
    });
    if (error) throw error;
    return data;
  }

  async function deleteQuiz(quizId) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const { error } = await client
      .from('quizzes')
      .delete()
      .eq('id', quizId);
    if (error) throw error;
  }

  /* Questions WITHOUT correct answers (RPC strips them server-side). */
  async function getQuizForAttempt(quizId) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    const { data, error } = await client.rpc('get_quiz_for_attempt', { p_quiz_id: quizId });
    if (error) throw error;
    return data;
  }

  /* answers: { questionId: optionIndex } — graded server-side. */
  async function submitQuizAttempt(quizId, answers) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const session = await getSession();
    if (!session) throw new Error('AUTH_REQUIRED');
    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
      throw new Error('INVALID_QUIZ_ANSWERS');
    }
    const clean = {};
    Object.entries(answers).forEach(([qid, idx]) => {
      const n = Number(idx);
      if (qid && Number.isInteger(n) && n >= 0 && n <= 3) clean[qid] = n;
    });
    const { data, error } = await client.rpc('submit_quiz_attempt', {
      p_quiz_id: quizId,
      p_answers: clean,
    });
    if (error) throw error;
    return data;
  }

  /* ---------------- Phase 2B: Certificates & Public Verification ---------------- */

  function buildVerifyUrl(verifyId) {
    const id = encodeURIComponent(String(verifyId || '').trim());
    if (typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)) {
      return `${window.location.origin}${window.location.pathname}?verify=${id}`;
    }
    return `https://nizamimughees313-dev.github.io/prism-lms/?verify=${id}`;
  }

  async function issueCertificate(orgId, { userId, containerId = null, holderName, courseTitle, instructorName = '', verifyId = null, timezone = null }) {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const vid = verifyId || `PRM-${dateInTimezone(timezone || detectTimezone()).slice(0, 4)}-${Math.floor(100000 + Math.random() * 899999)}`;
    const { data, error } = await client
      .from('certificates')
      .insert({
        organization_id: orgId,
        container_id: containerId || null,
        user_id: userId,
        verify_id: vid,
        holder_name: String(holderName || '').trim(),
        course_title: String(courseTitle || '').trim(),
        instructor_name: String(instructorName || '').trim(),
        issued_at: new Date().toISOString(),
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function verifyCertificate(verifyId) {
    if (!client) return { mode: 'mock', found: false, record: null };
    const { data, error } = await client.rpc('verify_certificate', { p_verify_id: String(verifyId || '').trim() });
    if (error) throw error;
    return { mode: 'supabase', found: Boolean(data && data.length), record: data && data[0] ? data[0] : null };
  }

  /* ---------------- Privacy / Compliance Hooks ---------------- */

  async function exportMyData() {
    if (!client) return { mode: 'mock', data: mock.loadState() };
    const { data, error } = await client.rpc('export_my_data');
    if (error) throw error;
    return { mode: 'supabase', data };
  }

  async function requestDeleteMyData() {
    if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
    const { data, error } = await client.rpc('request_delete_my_data');
    if (error) throw error;
    return data;
  }

  window.PrismDB = {
    isSupabaseMode,
    getConfigSummary,
    saveRuntimeConfig,
    clearRuntimeConfig,
    mock,
    formatMoney,
    majorToMinor,
    minorToMajor,
    normalizeCurrency,
    dateInTimezone,
    weekdayInTimezone,
    formatTimeOfDay,
    zonedDateTimeToUtcIso,
    formatUtcInTz,
    detectTimezone,
    normalizeVideoEmbedUrl,
    formatDuration,
    parseDurationToSeconds,
    parseTimestampToSeconds,
    formatTimestampSeconds,
    getSession,
    onAuthStateChange,
    signUp,
    signIn,
    resetPassword,
    consumeRecoveryFromUrl,
    updatePassword,
    signOut,
    getMyProfile,
    acceptPendingInvites,
    listMyOrganizations,
    createOrganization,
    updateOrganizationModules,
    inviteMember,
    listMembers,
    listOrgMembers,
    listOrgInvitations,
    changeMemberRole,
    removeOrgMember,
    revokeOrgInvitation,
    loadWorkspaceSlice,
    createContainer,
    createModule,
    createLesson,
    setLessonProgress,
    createAssignment,
    submitAssignment,
    gradeSubmission,
    markAttendance,
    createFeeRecord,
    setFeeStatus,
    submitFeeReceipt,
    createCommunityPost,
    deleteCommunityPost,
    listCommunityLikes,
    listCommunityReplies,
    listCommunitySocial,
    toggleCommunityLike,
    createCommunityReply,
    deleteCommunityReply,
    getOrgLeaderboard,
    listTimetableEntries,
    createTimetableEntry,
    deleteTimetableEntry,
    listAnnouncements,
    createAnnouncement,
    deleteAnnouncement,
    listLessonNotes,
    createLessonNote,
    deleteLessonNote,
    listLessonQuestions,
    listLessonAnswers,
    listLessonQa,
    createLessonQuestion,
    deleteLessonQuestion,
    createLessonAnswer,
    deleteLessonAnswer,
    acceptLessonAnswer,
    detectResourceType,
    listLessonResources,
    createLessonResource,
    deleteLessonResource,
    uploadLessonFile,
    getLessonFileUrl,
    getGeminiKey,
    hasGeminiKey,
    setGeminiKey,
    clearGeminiKey,
    askGeminiTutor,
    listLessonQuizzes,
    listQuizAttempts,
    listOrgQuizAttempts,
    listLessonQuizData,
    createQuiz,
    deleteQuiz,
    getQuizForAttempt,
    submitQuizAttempt,
    buildVerifyUrl,
    issueCertificate,
    verifyCertificate,
    exportMyData,
    requestDeleteMyData,
  };
})();
