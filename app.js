/* Prism Universal LMS — Interactive Engine (PrismDB live + mock fallback)
 * Zero direct localStorage calls live in this file — all access routes through window.PrismDB.
 */
(() => {
  const DB = window.PrismDB;

  const ICONS = {
    overview: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    player: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9"/><polygon points="10 8 16 12 10 16 10 8" fill="currentColor" stroke="none"/></svg>',
    assignments: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m9 14 2 2 4-4"/></svg>',
    community: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    attendance: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="4" width="18" height="17" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="m9 15 2 2 4-4"/></svg>',
    fees: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
    certificates: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="8" r="5"/><path d="m8.2 12.6-1.2 8.4L12 18l5 3-1.2-8.4"/></svg>',
    timetable: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="4" width="18" height="17" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><circle cx="12" cy="15.5" r="3.2"/><path d="M12 13.8v1.7l1.2.8"/></svg>',
    reports: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6"/><rect x="12" y="8" width="3" height="10"/><rect x="17" y="5" width="3" height="13"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
    people: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5"/><path d="M16 5.2a3.5 3.5 0 0 1 0 6.1M18.5 15.4c1.6.7 2.6 2.2 3 4.6"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
    sun: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    moon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function makeModeState(modeId) {
    const seed = clone(window.PRISM_MODE_DATA[modeId]);
    const firstCourse = seed.courses[0];
    const firstLesson = firstCourse && firstCourse.lessons[0];
    const firstAssign = seed.assignments[0];
    return {
      modules: Object.assign({
        payments_mor: false,
        regional_jazzcash: false,
        regional_easypaisa: false,
        regional_raast: false,
        regional_whatsapp: false,
      }, clone(window.PRISM_MODES[modeId].defaultModules)),
      data: seed,
      activeCourseId: firstCourse ? firstCourse.id : null,
      activeLessonId: firstLesson ? firstLesson.id : null,
      selectedAssignmentId: firstAssign ? firstAssign.id : null,
      aiMessages: {},
    };
  }

  function defaultState() {
    const modeStates = {};
    Object.keys(window.PRISM_MODES).forEach((id) => {
      modeStates[id] = makeModeState(id);
    });
    return {
      mode: 'school',
      role: 'admin',
      lang: 'en',
      theme: 'light',
      view: 'overview',
      uiMode: 'simple',
      simpleTypeChosen: false,
      lessonToolsOpen: false,
      playerTab: 'notes',
      playerProgress: 38,
      playerPlaying: false,
      communityFilter: 'All',
      xp: 940,
      streak: 11,
      modeStates,
    };
  }

  let state = loadState();
  const quizUi = {}; // quizId -> { questions, result, loading } attempt-in-progress UI state
  const BULK_INVITE_MAX = 200;
  const bulkInvite = { text: '', role: 'student', running: false, done: 0, total: 0, results: null, skipped: 0 };
  let playTimer = null;
  let aiBusy = false; // Gemini request in flight (prevents double-send)
  let cmdIndex = 0;

  /* Live Supabase session state (used only when DB.isSupabaseMode() is true) */
  const urlVerifyId = new URLSearchParams(window.location.search).get('verify') || '';
  const live = {
    session: null,
    profile: null,
    orgs: [],
    activeOrgId: null,
    members: [],
    slice: {
      containers: [], modules: [], lessons: [], progress: [], enrollments: [],
      assignments: [], submissions: [], attendance: [], fees: [], certificates: [], community: [], announcements: [],
    },
    lessonNotes: {}, // lessonId -> own private notes (live only)
    lessonNotesLoading: {}, // lessonId -> true while fetching
    lessonNotesError: {}, // lessonId -> true if fetch failed (e.g. migration not applied)
    lessonQa: {}, // lessonId -> { questions, answers } (live only)
    lessonQaLoading: {}, // lessonId -> true while fetching
    lessonQaError: {}, // lessonId -> true if fetch failed (e.g. migration not applied)
    lessonResources: {}, // lessonId -> resource links (live only)
    lessonResourcesLoading: {},
    lessonResourcesError: {},
    lessonQuizzes: {}, // lessonId -> { quizzes, attempts } (live only)
    lessonQuizzesLoading: {},
    lessonQuizzesError: {},
    reportQuizAttempts: null, // org quiz attempts for Reports (live only)
    reportQuizOrgId: null,
    reportQuizLoading: false,
    reportQuizError: false,
    timetable: null, // weekly entries for active org (live only)
    timetableLoading: false,
    timetableError: false,
    timetableOrgId: null,
    orgMembers: null, // admin member-management list for active org (live only)
    orgInvitations: null, // pending invitations for active org (live only)
    membersLoading: false,
    membersError: false,
    membersOrgId: null,
    communitySocial: null, // { likes, replies, leaderboard } for active org (live only)
    communitySocialLoading: false,
    communitySocialError: false,
    expandedReplies: {}, // postId -> true when replies are open
    attendanceContainerId: null,
    attendanceDate: DB.dateInTimezone(DB.detectTimezone()),
    attendanceDateTouched: false,
    booting: DB.isSupabaseMode(),
    loading: DB.isSupabaseMode(),
    optimistic: {},
    selectedLiveAssignKey: null,
    verifyQuery: urlVerifyId,
    verifyResult: null,
    verifyLoading: false,
    publicVerifyOpen: Boolean(urlVerifyId),
    authTab: 'signin',
    authError: '',
    authNotice: '',
    recovery: /type=recovery/.test(window.location.hash || ''),
  };

  function loadState() {
    const parsed = DB.mock.loadState();
    const base = defaultState();
    if (!parsed) return base;
    const merged = Object.assign(base, parsed);
    Object.keys(window.PRISM_MODES).forEach((id) => {
      if (!merged.modeStates || !merged.modeStates[id]) {
        merged.modeStates = merged.modeStates || {};
        merged.modeStates[id] = makeModeState(id);
      }
      if (merged.modeStates[id].data && !Array.isArray(merged.modeStates[id].data.announcements)) {
        merged.modeStates[id].data.announcements = clone(window.PRISM_MODE_DATA[id].announcements || []);
      }
      if (merged.modeStates[id].data && !Array.isArray(merged.modeStates[id].data.members)) {
        merged.modeStates[id].data.members = clone(window.PRISM_MODE_DATA[id].members || []);
      }
      if (merged.modeStates[id].data && (!merged.modeStates[id].data.quizzes || typeof merged.modeStates[id].data.quizzes !== 'object')) {
        merged.modeStates[id].data.quizzes = clone(window.PRISM_MODE_DATA[id].quizzes || {});
      }
      if (merged.modeStates[id].data && !Array.isArray(merged.modeStates[id].data.timetable)) {
        merged.modeStates[id].data.timetable = clone(window.PRISM_MODE_DATA[id].timetable || []);
      }
      if (merged.modeStates[id].data && !Array.isArray(merged.modeStates[id].data.invitations)) {
        merged.modeStates[id].data.invitations = clone(window.PRISM_MODE_DATA[id].invitations || []);
      }
      if (merged.modeStates[id].data && Array.isArray(merged.modeStates[id].data.community)) {
        merged.modeStates[id].data.community.forEach((post) => {
          if (!Array.isArray(post.replies)) post.replies = [];
        });
      }
    });
    if (!window.PRISM_MODES[merged.mode]) merged.mode = 'school';
    if (!['simple', 'advanced'].includes(merged.uiMode)) merged.uiMode = 'simple';
    merged.lessonToolsOpen = Boolean(merged.lessonToolsOpen);
    merged.simpleTypeChosen = Boolean(merged.simpleTypeChosen);
    return merged;
  }

  function saveState() {
    DB.mock.saveState(state);
  }

  const isLiveAuthed = () => DB.isSupabaseMode() && Boolean(live.session);
  const activeOrg = () => live.orgs.find((o) => o.id === live.activeOrgId) || null;
  const effectiveModeId = () => (isLiveAuthed() && activeOrg() ? activeOrg().mode : state.mode);
  const effectiveRole = () => {
    if (isLiveAuthed() && activeOrg()) {
      return activeOrg().role === 'owner' ? 'admin' : activeOrg().role;
    }
    return state.role;
  };
  const effectiveModules = () => {
    if (isLiveAuthed() && activeOrg()) {
      return Object.assign({
        community: true,
        attendance: false,
        fees: false,
        certificates: false,
        gamification: true,
        aiTutor: true,
        timetable: true,
        payments_mor: false,
        regional_jazzcash: false,
        regional_easypaisa: false,
        regional_raast: false,
        regional_whatsapp: false,
      }, activeOrg().enabled_modules || {});
    }
    return ms().modules;
  };

  const ms = () => state.modeStates[state.mode];
  const modeCfg = () => window.PRISM_MODES[effectiveModeId()] || window.PRISM_MODES.school;
  const terms = () => (state.lang === 'ur' ? modeCfg().urduTerms : modeCfg().terms);
  const t = (key) => (window.PRISM_I18N[state.lang] && window.PRISM_I18N[state.lang][key]) || window.PRISM_I18N.en[key] || key;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const isSimple = () => state.uiMode !== 'advanced';

  /* RBAC UI Guards (Server RLS enforces these on Postgres in live mode!) */
  const can = {
    createCourse: () => ['admin', 'teacher'].includes(effectiveRole()),
    addLesson: () => ['admin', 'teacher'].includes(effectiveRole()),
    grade: () => ['admin', 'teacher'].includes(effectiveRole()),
    markAttendance: () => ['admin', 'teacher'].includes(effectiveRole()),
    manageFees: () => effectiveRole() === 'admin',
    viewFees: () => ['admin', 'student'].includes(effectiveRole()),
    issueCert: () => ['admin', 'teacher'].includes(effectiveRole()),
    createAnnouncement: () => ['admin', 'teacher'].includes(effectiveRole()),
    moderateQa: () => ['admin', 'teacher'].includes(effectiveRole()),
    manageResources: () => ['admin', 'teacher'].includes(effectiveRole()),
    createQuiz: () => ['admin', 'teacher'].includes(effectiveRole()),
    manageTimetable: () => ['admin', 'teacher'].includes(effectiveRole()),
    moderateCommunity: () => ['admin', 'teacher'].includes(effectiveRole()),
    manageSettings: () => effectiveRole() === 'admin',
    manageMembers: () => effectiveRole() === 'admin', // owner maps to admin in effectiveRole
  };

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function friendlyAuthError(err) {
    const msg = String((err && err.message) || err || '');
    const low = msg.toLowerCase();
    if (msg === 'SUPABASE_NOT_CONFIGURED') return t('errNotConfigured');
    if (msg === 'INVALID_EMAIL') return t('invalidEmail');
    if (msg === 'PASSWORD_TOO_SHORT') return t('passwordTooShort');
    if (low.includes('invalid login credentials')) return t('errInvalidCredentials');
    if (low.includes('email not confirmed')) return t('errEmailNotConfirmed');
    if (low.includes('already registered') || low.includes('already exists')) return t('errUserExists');
    if (low.includes('rate limit')) return t('errRateLimit');
    if (low.includes('password should be') || low.includes('password is too short')) return t('passwordTooShort');
    if (low.includes('failed to fetch') || low.includes('network')) return t('errNetwork');
    return msg || 'Auth error';
  }

  function openRecoveryDialog() {
    live.recovery = true;
    live.authError = '';
    renderAuthModal();
    const modal = document.getElementById('auth-modal');
    if (modal) modal.classList.add('open');
  }

  function courseProgress(course) {
    if (!course || !course.lessons.length) return 0;
    return Math.round((course.lessons.filter((l) => l.completed).length / course.lessons.length) * 100);
  }

  function getActiveCoursesList() {
    if (isLiveAuthed() && activeOrg()) {
      const uid = live.session.user.id;
      const memberMap = {};
      live.members.forEach((mb) => { memberMap[mb.user_id] = mb.full_name || mb.email; });
      return live.slice.containers.map((c) => {
        const cMods = live.slice.modules.filter((md) => md.container_id === c.id);
        const cLessons = live.slice.lessons
          .filter((l) => l.container_id === c.id)
          .map((l) => {
            const myProg = live.slice.progress.find((p) => p.lesson_id === l.id && p.user_id === uid);
            return {
              id: l.id,
              moduleId: l.module_id,
              title: l.title,
              duration: DB.formatDuration(l.duration_seconds),
              type: l.lesson_type,
              videoEmbedUrl: l.video_embed_url || '',
              completed: Boolean(myProg && myProg.completed),
              summary: l.summary || '',
              checkpoint: l.checkpoint || null,
              resources: Array.isArray(l.resources) ? l.resources : [],
            };
          });
        const enrolledCount = live.slice.enrollments.filter((e) => e.container_id === c.id).length;
        return {
          id: c.id,
          code: c.code || 'LIVE',
          title: c.title,
          description: c.description || '',
          category: c.category || 'General',
          cohort: c.cohort || '',
          accent: c.accent || 'teal',
          instructor: memberMap[c.instructor_id] || (live.profile && live.profile.full_name) || '',
          enrolled: enrolledCount,
          priceMinor: c.price_minor || 0,
          currency: c.currency || activeOrg().currency || 'PKR',
          modules: cMods,
          lessons: cLessons,
          isLive: true,
        };
      });
    }
    return ms().data.courses;
  }

  function getActiveCourse() {
    const list = getActiveCoursesList();
    return list.find((c) => c.id === ms().activeCourseId) || list[0] || null;
  }

  function getActiveLesson(course) {
    if (!course) return null;
    return course.lessons.find((l) => l.id === ms().activeLessonId) || course.lessons[0] || null;
  }

  function applyShellAttributes() {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.documentElement.setAttribute('dir', state.lang === 'ur' ? 'rtl' : 'ltr');
    document.documentElement.setAttribute('lang', state.lang);
    document.documentElement.setAttribute('data-ui-mode', isSimple() ? 'simple' : 'advanced');
  }

  function syncModalLabels() {
    const tr = terms();
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    set('course-modal-title', `${t('createNew')} ${tr.course}`);
    set('lbl-c-title', t('titleField'));
    set('lbl-c-code', t('codeField'));
    set('lbl-c-cat', t('categoryField'));
    set('lbl-c-cohort', t('cohortField'));
    set('lbl-c-accent', t('accentField'));
    set('lbl-c-price', t('priceField'));
    set('lbl-c-desc', t('descField'));
    set('btn-c-cancel', t('cancel'));
    set('btn-c-submit', t('create'));

    set('module-modal-title', t('addModule'));
    set('lbl-m-title', t('titleField'));
    set('btn-m-cancel', t('cancel'));
    set('btn-m-submit', t('create'));

    set('lesson-modal-title', t('addLesson'));
    set('lbl-l-title', t('titleField'));
    set('lbl-l-module', t('moduleField'));
    set('lbl-l-dur', t('durationField'));
    set('lbl-l-type', t('formatField'));
    set('lbl-l-embed', t('videoEmbedField'));
    set('lbl-l-sum', t('summaryField'));
    set('btn-l-cancel', t('cancel'));
    set('btn-l-submit', t('addToCourse'));

    set('auth-modal-title', t('authTitle'));
    set('org-modal-title', t('createOrgTitle'));
    set('lbl-o-name', t('orgNameField'));
    set('lbl-o-mode', t('modeField'));
    set('lbl-o-locale', t('localeField'));
    set('lbl-o-country', t('countryField'));
    set('lbl-o-currency', t('currencyField'));
    set('lbl-o-tz', t('timezoneField'));
    set('btn-o-cancel', t('cancel'));
    set('btn-o-submit', t('create'));

    set('invite-modal-title', t('inviteTitle'));
    set('lbl-i-email', t('emailField'));
    set('lbl-i-role', t('roleField'));
    set('lbl-i-container', t('enrollInField'));
    set('btn-i-cancel', t('cancel'));
    set('btn-i-submit', t('sendInvite'));

    set('btn-open-new-org', t('createOrgBtn'));
    set('btn-open-invite', t('inviteBtn'));

    set('assignment-modal-title', t('createAssignmentTitle'));
    set('lbl-a-title', t('titleField'));
    set('lbl-a-container', t('containerField'));
    set('lbl-a-max', t('maxScoreField'));
    set('lbl-a-due', t('dueDateField'));
    set('lbl-a-inst', t('instructionsField'));
    set('btn-a-cancel', t('cancel'));
    set('btn-a-submit', t('create'));

    set('fee-modal-title', t('createFeeTitle'));
    set('lbl-f-member', t('memberField'));
    set('lbl-f-item', t('itemLabelField'));
    set('lbl-f-amount', t('amountField'));
    set('lbl-f-currency', t('currencyField'));
    set('lbl-f-method', t('methodField'));
    set('lbl-f-container', t('containerField'));
    set('btn-f-cancel', t('cancel'));
    set('btn-f-submit', t('create'));

    set('receipt-modal-title', t('receiptModalTitle'));
    set('lbl-r-method', t('paymentMethod'));
    set('lbl-r-reference', t('receiptReference'));
    set('lbl-r-url', t('receiptLink'));
    set('btn-r-cancel', t('cancel'));
    set('btn-r-submit', t('submitReceipt'));
    const rRef = document.getElementById('receipt-reference');
    if (rRef) rRef.placeholder = t('receiptReferenceHint');
    const rUrl = document.getElementById('receipt-url');
    if (rUrl) rUrl.placeholder = t('receiptLinkHint');

    set('announcement-modal-title', t('createAnnouncementTitle'));
    set('lbl-an-title', t('titleField'));
    set('lbl-an-body', t('announcementBodyField'));
    set('lbl-an-pinned', t('pinAnnouncement'));
    set('btn-an-cancel', t('cancel'));
    set('btn-an-submit', t('create'));

    set('quiz-modal-title', t('createQuizTitle'));
    set('lbl-qz-title', t('quizTitleField'));
    set('lbl-qz-pass', t('passPercentField'));
    set('btn-qz-add-question', t('addQuizQuestion'));
    set('btn-qz-cancel', t('cancel'));
    set('btn-qz-submit', t('create'));

    set('cert-modal-title', t('issueCertTitle'));
    set('lbl-ct-member', t('memberField'));
    set('lbl-ct-holder', t('holderNameField'));
    set('lbl-ct-course', t('courseTitleField'));
    set('lbl-ct-inst', t('instructorNameField'));
    set('btn-ct-cancel', t('cancel'));
    set('btn-ct-submit', t('create'));

    set('timetable-modal-title', t('createTimetableTitle'));
    set('lbl-tt-container', t('containerField'));
    set('lbl-tt-title', t('timetableEntryTitleField'));
    set('lbl-tt-day', t('dayField'));
    set('lbl-tt-start', t('startTimeField'));
    set('lbl-tt-end', t('endTimeField'));
    set('lbl-tt-room', t('roomField'));
    set('lbl-tt-teacher', t('teacherNameField'));
    set('btn-tt-cancel', t('cancel'));
    set('btn-tt-submit', t('create'));
    const ttDay = document.getElementById('new-tt-day');
    if (ttDay) {
      const curDay = ttDay.value;
      ttDay.innerHTML = [1, 2, 3, 4, 5, 6, 0]
        .map((d) => `<option value="${d}">${esc(dayName(d))}</option>`).join('');
      if (curDay !== '') ttDay.value = curDay;
    }

    const allCourses = getActiveCoursesList();
    const courseOpts = allCourses.map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join('');
    const aCont = document.getElementById('new-assign-container');
    if (aCont) aCont.innerHTML = courseOpts;
    const ttCont = document.getElementById('new-tt-container');
    if (ttCont) ttCont.innerHTML = `<option value="">${esc(t('optionalNone'))}</option>` + courseOpts;
    const fCont = document.getElementById('new-fee-container');
    if (fCont) fCont.innerHTML = `<option value="">${esc(t('optionalNone'))}</option>` + courseOpts;
    const fCur = document.getElementById('new-fee-currency');
    const feeModal = document.getElementById('fee-modal');
    if (fCur && (!feeModal || !feeModal.classList.contains('open'))) {
      fCur.value = (activeOrg() && activeOrg().currency) || 'PKR';
    }

    const memberOpts = live.members.length
      ? live.members.map((mb) => `<option value="${mb.user_id}" data-name="${esc(mb.full_name || mb.email)}">${esc(mb.full_name || mb.email)} (${esc(mb.role)})</option>`).join('')
      : `<option value="">${esc(t('noStudentsInOrg'))}</option>`;
    const fMem = document.getElementById('new-fee-member');
    if (fMem) fMem.innerHTML = memberOpts;
    const ctMem = document.getElementById('new-cert-member');
    if (ctMem) ctMem.innerHTML = memberOpts;

    const orgModeSel = document.getElementById('new-org-mode');
    if (orgModeSel) {
      orgModeSel.innerHTML = Object.values(window.PRISM_MODES)
        .map((md) => `<option value="${md.id}">${esc(state.lang === 'ur' ? md.urduLabel : md.label)}</option>`)
        .join('');
    }
    const tzInp = document.getElementById('new-org-tz');
    if (tzInp && (tzInp.value === 'UTC' || tzInp.value === 'Asia/Karachi')) tzInp.value = DB.detectTimezone();

    const invCont = document.getElementById('invite-container');
    if (invCont) {
      const list = getActiveCoursesList();
      invCont.innerHTML = `<option value="">${esc(t('optionalNone'))}</option>` +
        list.map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join('');
    }

    const modWrap = document.getElementById('lesson-module-select-wrap');
    const modSel = document.getElementById('new-lesson-module');
    const activeC = getActiveCourse();
    if (modWrap && modSel) {
      if (isLiveAuthed() && activeC && activeC.modules && activeC.modules.length) {
        modWrap.style.display = 'block';
        modSel.innerHTML = activeC.modules.map((md) => `<option value="${md.id}">${esc(md.title)}</option>`).join('');
      } else {
        modWrap.style.display = 'none';
      }
    }

    const cmdInp = document.getElementById('cmd-input');
    if (cmdInp) cmdInp.placeholder = t('cmdPlaceholder');
  }

  function renderChrome() {
    applyShellAttributes();
    syncModalLabels();
    const mc = modeCfg();
    const tr = terms();
    const m = ms();
    const mods = effectiveModules();
    const role = effectiveRole();
    const roleObj = window.PRISM_ROLES.find((r) => r.id === role) || window.PRISM_ROLES[0];

    if (live.booting) {
      document.getElementById('brand-org').textContent = t('loadingWorkspace');
      document.getElementById('active-workspace-label').textContent = t('activeNow');
      document.getElementById('search-placeholder').textContent = t('searchPlaceholder');
      document.getElementById('mode-select').innerHTML = `<option value="">${esc(t('loadingWorkspace'))}</option>`;
      document.getElementById('live-org-actions').style.display = 'none';
      document.getElementById('role-pills').style.display = 'none';
      document.getElementById('mobile-role-wrap').style.display = 'none';
      document.getElementById('btn-auth-footer').style.display = 'none';
      document.getElementById('profile-avatar').textContent = '…';
      document.getElementById('profile-name').textContent = t('loadingWorkspace');
      document.getElementById('profile-role').textContent = '…';
      const bb = document.getElementById('backend-btn');
      bb.textContent = t('loadingWorkspace');
      document.getElementById('lang-toggle').textContent = state.lang === 'en' ? 'اردو' : 'EN';
      document.getElementById('theme-toggle').innerHTML = state.theme === 'light' ? ICONS.moon : ICONS.sun;
      const bootToggle = document.getElementById('ui-mode-toggle');
      if (bootToggle) bootToggle.textContent = isSimple() ? t('allFeatures') : t('simpleMode');
      document.getElementById('sidebar-nav').innerHTML = '';
      return;
    }

    const orgTitle = isLiveAuthed() && activeOrg()
      ? activeOrg().name
      : (state.lang === 'ur' ? mc.urduOrg : mc.orgName);
    document.getElementById('brand-org').textContent = orgTitle;
    document.getElementById('active-workspace-label').textContent = isSimple()
      ? t(isLiveAuthed() ? 'yourWorkspace' : 'demoWorkspace')
      : t('activeNow');
    document.getElementById('mobile-role-label').textContent = t('switchRole');
    document.getElementById('search-placeholder').textContent = isSimple()
      ? (state.lang === 'ur' ? 'تلاش کریں…' : 'Search…')
      : t('searchPlaceholder');

    const modeSelect = document.getElementById('mode-select');
    const liveActions = document.getElementById('live-org-actions');
    const mobileRoleWrap = document.getElementById('mobile-role-wrap');
    const footerAuthBtn = document.getElementById('btn-auth-footer');
    const workspaceBox = document.getElementById('workspace-switcher-box');
    const uiToggle = document.getElementById('ui-mode-toggle');
    if (uiToggle) {
      uiToggle.textContent = isSimple() ? t('allFeatures') : t('simpleMode');
      uiToggle.title = isSimple() ? t('allFeaturesDesc') : t('simpleModeDesc');
      uiToggle.setAttribute('aria-pressed', String(!isSimple()));
    }
    const aboutLink = document.getElementById('about-link');
    if (aboutLink) aboutLink.style.display = isSimple() ? 'none' : '';
    if (workspaceBox) {
      workspaceBox.style.display = isSimple() && (!isLiveAuthed() || live.orgs.length <= 1) ? 'none' : '';
    }

    if (isLiveAuthed()) {
      modeSelect.innerHTML = live.orgs.length
        ? live.orgs.map((o) => `<option value="${o.id}" ${o.id === live.activeOrgId ? 'selected' : ''}>${esc(o.name)} (${esc(o.role)})</option>`).join('')
        : `<option value="">${esc(t('noOrgsYet'))}</option>`;
      liveActions.style.display = isSimple() ? 'none' : 'flex';
      document.getElementById('btn-open-invite').style.display = activeOrg() && can.manageSettings() ? 'inline-flex' : 'none';
      document.getElementById('role-pills').style.display = 'none';
      mobileRoleWrap.style.display = 'none';
      footerAuthBtn.style.display = 'inline-flex';
      footerAuthBtn.textContent = t('signOut');
    } else {
      modeSelect.innerHTML = Object.values(window.PRISM_MODES)
        .map((md) => `<option value="${md.id}" ${md.id === state.mode ? 'selected' : ''}>${state.lang === 'ur' ? md.urduLabel : md.label}</option>`)
        .join('');
      liveActions.style.display = 'none';
      document.getElementById('role-pills').style.display = isSimple() ? 'none' : '';
      mobileRoleWrap.style.display = isSimple() ? 'none' : '';
      footerAuthBtn.style.display = 'none';
    }

    const roleOpts = window.PRISM_ROLES
      .map((r) => `<option value="${r.id}" ${r.id === state.role ? 'selected' : ''}>${state.lang === 'ur' ? r.urdu : r.label} — ${r.user}</option>`)
      .join('');
    document.getElementById('mobile-role-select').innerHTML = roleOpts;

    const dispName = isLiveAuthed()
      ? ((live.profile && live.profile.full_name) || live.session.user.email)
      : roleObj.user;
    const dispInit = String(dispName || 'U').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
    document.getElementById('profile-avatar').textContent = dispInit;
    document.getElementById('profile-name').textContent = dispName;
    document.getElementById('profile-role').textContent = isLiveAuthed()
      ? (activeOrg() ? activeOrg().role : 'member')
      : (state.lang === 'ur' ? roleObj.urduTitle : roleObj.title);

    const backendBtn = document.getElementById('backend-btn');
    backendBtn.textContent = isSimple()
      ? (isLiveAuthed() ? t('yourWorkspace') : t('startRealData'))
      : (isLiveAuthed() ? t('backendLive') : (DB.isSupabaseMode() ? t('backendSignIn') : t('backendMock')));
    backendBtn.style.color = isLiveAuthed() ? 'var(--success)' : (DB.isSupabaseMode() ? 'var(--primary)' : 'var(--text-secondary)');

    document.getElementById('lang-toggle').textContent = state.lang === 'en' ? 'اردو' : 'EN';
    document.getElementById('theme-toggle').innerHTML = state.theme === 'light' ? ICONS.moon : ICONS.sun;

    document.getElementById('role-pills').innerHTML = window.PRISM_ROLES.map(
      (r) => `<button type="button" class="role-pill ${r.id === state.role ? 'active' : ''}" data-role="${r.id}">${state.lang === 'ur' ? r.urdu : r.label}</button>`
    ).join('');

    const pendingCount = isLiveAuthed()
      ? (role === 'student'
        ? live.slice.assignments.filter((a) => !live.slice.submissions.find((s) => s.assignment_id === a.id && s.user_id === live.session.user.id)).length
        : live.slice.submissions.filter((s) => s.status === 'submitted').length)
      : (role === 'student'
        ? m.data.assignments.filter((a) => a.isMine && a.status === 'pending').length
        : m.data.assignments.filter((a) => a.status === 'pending').length);

    const allNavItems = [
      { id: 'overview', label: t('overview'), show: true },
      { id: 'player', label: t('player'), show: true },
      { id: 'assignments', label: tr.assignments, badge: pendingCount || '', show: true },
      { id: 'community', label: t('community'), show: mods.community },
      { id: 'attendance', label: t('attendance'), show: mods.attendance },
      { id: 'fees', label: t('fees'), show: mods.fees && can.viewFees() },
      { id: 'certificates', label: t('certificates'), show: mods.certificates },
      { id: 'timetable', label: t('timetable'), show: mods.timetable !== false },
      { id: 'reports', label: t('reports'), show: true },
      { id: 'settings', label: t('settings'), show: can.manageSettings() },
    ];
    const navItems = isSimple()
      ? [
          { id: 'overview', icon: 'home', label: t('home'), show: true },
          { id: 'courses', icon: 'player', label: tr.courses, show: true },
          { id: 'assignments', icon: 'assignments', label: tr.assignments, badge: pendingCount || '', show: true },
          { id: 'people', icon: 'people', label: tr.students, show: true },
          { id: 'more', icon: 'more', label: t('more'), show: true },
        ]
      : allNavItems;

    const knownViews = allNavItems.concat([{ id: 'people', show: true }, { id: 'more', show: true }, { id: 'courses', show: true }]);
    if (!knownViews.find((n) => n.id === state.view && n.show)) state.view = 'overview';
    const activeNavId = isSimple() && ['community', 'attendance', 'fees', 'certificates', 'timetable', 'reports', 'settings'].includes(state.view)
      ? 'more'
      : isSimple() && state.view === 'player'
        ? 'courses'
        : state.view;

    document.getElementById('sidebar-nav').innerHTML = navItems
      .filter((n) => n.show)
      .map(
        (n) => `<button type="button" class="nav-item ${!live.publicVerifyOpen && activeNavId === n.id ? 'active' : ''}" data-view="${n.id}">
          ${ICONS[n.icon || n.id]}<span>${esc(n.label)}</span>
          ${n.badge ? `<span class="nav-badge">${n.badge}</span>` : ''}
        </button>`
      )
      .join('');
  }

  function renderRealQR(certId) {
    const verifyUrl = DB.buildVerifyUrl(certId);
    if (typeof window.qrcode === 'function') {
      const qr = window.qrcode(0, 'M');
      qr.addData(verifyUrl);
      qr.make();
      return { svg: qr.createSvgTag({ cellSize: 3, margin: 2, scalable: true }), url: verifyUrl };
    }
    return { svg: `<span class="mono small">${esc(certId)}</span>`, url: verifyUrl };
  }

  function renderRestricted() {
    return `<div class="card restricted-card">
      <div class="tag tag-danger" style="margin-bottom:10px">${esc(t('restrictedTitle'))}</div>
      <h1 class="page-title" style="font-size:20px">${esc(t('restrictedTitle'))}</h1>
      <p class="page-subtitle" style="margin:8px 0 18px">${esc(t('restrictedDesc'))}</p>
      <button type="button" class="btn btn-primary" data-view="overview">${esc(t('overview'))}</button>
    </div>`;
  }

  /* ---------------- AUTH MODAL ---------------- */

  function renderAuthModal() {
    const body = document.getElementById('auth-modal-body');
    const cfg = DB.getConfigSummary();

    const configBlock = `
      <div class="divider"></div>
      <form id="supabase-cfg-form" class="stack" style="gap:8px">
        <div class="small" style="font-weight:700">${esc(t('connectSupabase'))}</div>
        <div class="preview-notice">${esc(t('anonKeyWarning'))}</div>
        <div>
          <label class="field-label" for="cfg-sb-url">${esc(t('supabaseUrlField'))}</label>
          <input id="cfg-sb-url" class="input mono" type="url" value="${esc(cfg.supabaseUrl)}" placeholder="https://xxxx.supabase.co" />
        </div>
        <div>
          <label class="field-label" for="cfg-sb-anon">${esc(t('supabaseAnonField'))}</label>
          <input id="cfg-sb-anon" class="input mono" placeholder="eyJhbGci..." />
        </div>
        <div class="row" style="justify-content:flex-end;flex-wrap:wrap">
          ${cfg.mode === 'supabase' ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-disconnect-sb">${esc(t('disconnectSupabase'))}</button>` : ''}
          <button type="submit" class="btn btn-primary btn-sm">${esc(t('saveConnection'))}</button>
        </div>
      </form>
    `;

    if (live.recovery) {
      body.innerHTML = `
        <div style="font-weight:700">${esc(t('setNewPassword'))}</div>
        ${live.authError ? `<div class="preview-notice">${esc(live.authError)}</div>` : ''}
      ${live.authNotice ? `<div class="preview-notice">${esc(live.authNotice)}</div>` : ''}
        <form id="recovery-form" class="stack">
          <div>
            <label class="field-label" for="recovery-pass">${esc(t('newPasswordField'))}</label>
            <input id="recovery-pass" class="input" type="password" minlength="6" autocomplete="new-password" required />
            <div class="small muted">${esc(t('passwordMinHint'))}</div>
          </div>
          <div>
            <label class="field-label" for="recovery-pass2">${esc(t('confirmPasswordField'))}</label>
            <input id="recovery-pass2" class="input" type="password" minlength="6" autocomplete="new-password" required />
          </div>
          <button type="submit" class="btn btn-primary">${esc(t('saveNewPassword'))}</button>
        </form>
      `;
      return;
    }

    if (isLiveAuthed()) {
      body.innerHTML = `
        <div class="card card-pad stack" style="gap:6px">
          <span class="tag tag-success" style="align-self:flex-start">${esc(t('backendLive'))}</span>
          <div style="font-weight:700">${esc((live.profile && live.profile.full_name) || live.session.user.email)}</div>
          <div class="small muted">${esc(live.session.user.email)}</div>
        </div>
        <div class="row" style="justify-content:flex-end">
          <button type="button" class="btn btn-danger btn-sm" id="btn-signout-modal">${esc(t('signOut'))}</button>
        </div>
        ${configBlock}
      `;
      return;
    }

    if (!DB.isSupabaseMode()) {
      body.innerHTML = `
        <div class="preview-notice">${esc(t('backendMock'))} — ${esc(t('localSaveNote'))}</div>
        ${configBlock}
      `;
      return;
    }

    body.innerHTML = `
      <div class="tabs" style="padding:0">
        <button type="button" class="tab-btn ${live.authTab === 'signin' ? 'active' : ''}" data-auth-tab="signin">${esc(t('signInTab'))}</button>
        <button type="button" class="tab-btn ${live.authTab === 'signup' ? 'active' : ''}" data-auth-tab="signup">${esc(t('signUpTab'))}</button>
      </div>
      ${live.authError ? `<div class="preview-notice">${esc(live.authError)}</div>` : ''}
      <form id="auth-form" class="stack">
        ${live.authTab === 'signup' ? `
          <div>
            <label class="field-label" for="auth-name">${esc(t('fullNameField'))}</label>
            <input id="auth-name" class="input" required />
          </div>
          <div class="form-grid">
            <div>
              <label class="field-label" for="auth-locale">${esc(t('localeField'))}</label>
              <select id="auth-locale" class="select">
                <option value="en">English</option>
                <option value="ur">اردو</option>
              </select>
            </div>
            <div>
              <label class="field-label" for="auth-tz">${esc(t('timezoneField'))}</label>
              <input id="auth-tz" class="input mono" value="${esc(DB.detectTimezone())}" />
            </div>
          </div>
        ` : ''}
        <div>
          <label class="field-label" for="auth-email">${esc(t('emailField'))}</label>
          <input id="auth-email" class="input" type="email" autocomplete="email" required />
        </div>
        <div>
          <label class="field-label" for="auth-pass">${esc(t('passwordField'))}</label>
          <input id="auth-pass" class="input" type="password" minlength="6" autocomplete="${live.authTab === 'signup' ? 'new-password' : 'current-password'}" required />
          ${live.authTab === 'signup' ? `<div class="small muted">${esc(t('passwordMinHint'))}</div>` : ''}
        </div>
        <button type="submit" class="btn btn-primary">${esc(live.authTab === 'signup' ? t('signUpTab') : t('signInTab'))}</button>
        ${live.authTab === 'signin' ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-forgot-password">${esc(t('forgotPassword'))}</button>` : ''}
      </form>
      ${configBlock}
    `;
  }

  /* ---------------- VIEWS ---------------- */


  /* WhatsApp share (no API): wa.me link opens WhatsApp's share picker with
     prefilled text. No phone numbers are stored or needed. */
  function waShareUrl(text) {
    return `https://wa.me/?text=${encodeURIComponent(String(text || ''))}`;
  }

  function feeReminderUrl(student, item, amountText) {
    const text = t('feeReminderText')
      .replace('{student}', student).replace('{org}', orgDisplayName())
      .replace('{item}', item).replace('{amount}', amountText);
    return waShareUrl(text);
  }

  function orgDisplayName() {
    if (isLiveAuthed() && activeOrg()) return activeOrg().name;
    const mc = modeCfg();
    return state.lang === 'ur' ? mc.urduOrg : mc.orgName;
  }

  function formatFileSize(bytes) {
    const n = Number(bytes);
    if (!Number.isFinite(n) || n <= 0) return '';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  /* AI Tutor key settings (bring-your-own Gemini key, browser-only storage).
     Rendered in the AI tab for every user and in Modules & Setup. */
  function renderAiKeySettings() {
    const saved = DB.hasGeminiKey();
    const masked = saved ? `••••${DB.getGeminiKey().slice(-4)}` : '';
    return `<div class="stack" style="gap:6px;padding:10px 12px;border:1px solid var(--border);border-radius:8px">
      <strong class="small">${esc(t('aiKeyTitle'))}</strong>
      ${saved ? `<div class="small"><span class="tag tag-success">${esc(t('aiKeySaved'))}</span> <span class="mono muted" dir="ltr">${esc(masked)}</span></div>` : ''}
      <div class="row" style="gap:6px;flex-wrap:wrap">
        <input id="ai-key-input" class="input mono" type="password" autocomplete="off" dir="ltr"
          placeholder="${esc(t('aiKeyField'))}" aria-label="${esc(t('aiKeyField'))}" style="flex:1;min-width:180px" />
        <button type="button" class="btn btn-primary btn-sm" data-ai-key-save>${esc(t('aiKeySave'))}</button>
        ${saved ? `<button type="button" class="btn btn-danger btn-sm" data-ai-key-clear>${esc(t('aiKeyClear'))}</button>` : ''}
      </div>
      <div class="small muted">${esc(t('aiKeyPrivacy'))}
        <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">${esc(t('aiKeyGetFree'))}</a>
      </div>
    </div>`;
  }

  function aiErrorText(err) {
    const code = err && err.message;
    if (code === 'GEMINI_KEY_INVALID') return t('aiErrorInvalidKey');
    if (code === 'GEMINI_RATE_LIMIT') return t('aiErrorRateLimit');
    if (code === 'GEMINI_NETWORK') return t('aiErrorNetwork');
    return t('aiErrorGeneric');
  }

  function renderAnnouncements() {
    const liveMode = isLiveAuthed() && activeOrg();
    const raw = liveMode ? (live.slice.announcements || []) : (ms().data.announcements || []);
    const items = raw.slice().sort((a, b) => {
      if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
      const da = Date.parse(a.published_at || a.created_at || '') || 0;
      const db = Date.parse(b.published_at || b.created_at || '') || 0;
      return db - da;
    });
    const tz = liveMode ? (activeOrg().timezone || 'UTC') : null;
    const memberMap = {};
    if (liveMode) live.members.forEach((mb) => { memberMap[mb.user_id] = mb; });
    const myName = (window.PRISM_ROLES.find((r) => r.id === state.role) || {}).user;
    const rows = items.length ? items.map((a) => {
      let authorName; let when; let canDel;
      if (liveMode) {
        const author = memberMap[a.author_id];
        authorName = author ? (author.full_name || author.email) : String(a.author_id || '').slice(0, 8);
        when = DB.formatUtcInTz(a.published_at || a.created_at, tz, state.lang);
        canDel = a.author_id === live.session.user.id || can.manageSettings();
      } else {
        authorName = a.author || '';
        when = a.time || '';
        canDel = can.manageSettings() || a.author === myName;
      }
      return `<article style="padding:10px 12px;border-radius:8px;background:var(--bg-subtle)">
        <div class="row-between" style="flex-wrap:wrap;gap:6px">
          <div class="row" style="gap:6px;flex-wrap:wrap">
            <strong style="font-size:13.5px">${esc(a.title)}</strong>
            ${a.pinned ? `<span class="tag tag-amber">${esc(t('pinnedTag'))}</span>` : ''}
          </div>
          <span class="row" style="gap:6px;flex-wrap:wrap">
            <a class="btn btn-secondary btn-sm" href="${esc(waShareUrl(`📢 ${a.title}${a.body ? `\n${a.body}` : ''}\n— ${orgDisplayName()}`))}" target="_blank" rel="noopener noreferrer">${esc(t('whatsappShare'))}</a>
            ${canDel ? `<button type="button" class="btn btn-danger btn-sm" data-delete-announcement="${esc(a.id)}">${esc(t('deleteAnnouncement'))}</button>` : ''}
          </span>
        </div>
        ${a.body ? `<p style="margin:4px 0 0;font-size:13px;color:var(--text-secondary)">${esc(a.body)}</p>` : ''}
        <div class="small muted" style="margin-top:4px">${esc(authorName)} · <bdi dir="ltr">${esc(when)}</bdi></div>
      </article>`;
    }).join('') : `<div class="small muted">${esc(t('noAnnouncementsYet'))}</div>`;
    return `<section class="card card-pad" style="margin-bottom:16px">
      <div class="section-heading">
        <h2>${esc(t('announcementsTitle'))}</h2>
        ${can.createAnnouncement() ? `<button type="button" class="btn btn-primary btn-sm" data-open-modal="announcement-modal">${esc(t('newAnnouncementBtn'))}</button>` : ''}
      </div>
      <div class="stack" style="gap:8px">${rows}</div>
    </section>`;
  }

  function renderSimpleHome(ctx) {
    const { mc, tr, courses, totalStudents, totalLessons, activeCourse, nextLesson, dispFirst, role, mods, courseCards } = ctx;
    const liveMode = isLiveAuthed() && activeOrg();
    const orgName = liveMode ? activeOrg().name : (state.lang === 'ur' ? mc.urduOrg : mc.orgName);

    const runChoices = liveMode || state.simpleTypeChosen ? '' : `
      <section class="simple-start-card card card-pad">
        <div>
          <h2>${esc(t('whatRunTitle'))}</h2>
          <p>${esc(t('whatRunDesc'))}</p>
        </div>
        <div class="simple-choice-grid">
          ${[
            ['academy', t('runAcademy'), t('runAcademyDesc')],
            ['creator', t('runOnline'), t('runOnlineDesc')],
            ['school', t('runSchool'), t('runSchoolDesc')],
            ['corporate', t('runCompany'), t('runCompanyDesc')],
          ].map(([id, title, desc]) => `
            <button type="button" class="simple-choice ${state.mode === id ? 'active' : ''}" data-mode="${id}" aria-pressed="${state.mode === id}">
              <strong>${esc(title)}</strong>
              <span>${esc(desc)}</span>
            </button>`).join('')}
        </div>
      </section>`;

    const demoBanner = liveMode ? '' : `
      <section class="simple-demo-banner" role="note">
        <div>
          <strong>${esc(t('demoBannerTitle'))}</strong>
          <span>${esc(t('demoBannerDesc'))}</span>
        </div>
        <span class="row" style="gap:8px;flex-wrap:wrap">
          ${state.simpleTypeChosen ? `<button type="button" class="btn btn-secondary" data-view="more">${esc(t('changeType'))}</button>` : ''}
          <button type="button" class="btn btn-primary" data-open-modal="auth-modal">${esc(t('startRealData'))}</button>
        </span>
      </section>`;

    const setupSteps = liveMode && role !== 'student' ? [
      { label: t('stepOrg'), done: true },
      { label: t('stepCourse'), done: courses.length > 0, action: can.createCourse() ? `<button type="button" class="btn btn-primary btn-sm" data-open-modal="course-modal">${esc(t('createFirstCourse'))}</button>` : '' },
      { label: t('stepLesson'), done: totalLessons > 0, action: courses.length && can.addLesson() ? `<button type="button" class="btn btn-primary btn-sm" data-open-modal="lesson-modal">${esc(t('addFirstLesson'))}</button>` : '' },
      { label: t('stepStudents'), done: totalStudents > 0, action: can.manageMembers() ? `<button type="button" class="btn btn-primary btn-sm" data-open-modal="invite-modal">${esc(t('inviteStudents'))}</button>` : '' },
    ] : [];
    const nextSetupIndex = setupSteps.findIndex((s) => !s.done);
    const setupCard = setupSteps.length && nextSetupIndex >= 0 ? `
      <section class="card card-pad simple-setup">
        <div class="section-heading">
          <div>
            <h2>${esc(t('setupTitle'))}</h2>
            <p class="small muted">${esc(t('setupDesc'))}</p>
          </div>
          <span class="tag tag-teal">${esc(t('nextStep'))} ${nextSetupIndex + 1}/4</span>
        </div>
        <ol class="simple-steps">
          ${setupSteps.map((step, idx) => `
            <li class="${step.done ? 'done' : idx === nextSetupIndex ? 'next' : ''}">
              <span class="simple-step-dot" aria-hidden="true">${step.done ? '✓' : idx + 1}</span>
              <span>${esc(step.label)}${step.done ? ` <small>· ${esc(t('doneStep'))}</small>` : ''}</span>
              ${idx === nextSetupIndex ? step.action : ''}
            </li>`).join('')}
        </ol>
      </section>` : '';

    const actionCards = role === 'student'
      ? [
          { icon: 'player', title: t('continueLearning'), desc: nextLesson ? nextLesson.title : t('openCoursesDesc'), view: 'player' },
          { icon: 'assignments', title: tr.assignments, desc: t('featureAssignmentsDesc'), view: 'assignments' },
          mods.fees && can.viewFees()
            ? { icon: 'fees', title: t('fees'), desc: t('openFeesDesc'), view: 'fees' }
            : { icon: 'community', title: t('community'), desc: t('featureCommunityDesc'), view: 'community' },
          mods.attendance
            ? { icon: 'attendance', title: t('attendance'), desc: t('openAttendanceDesc'), view: 'attendance' }
            : { icon: 'certificates', title: t('certificates'), desc: t('featureCertificatesDesc'), view: 'certificates' },
        ]
      : [
          { icon: 'player', title: tr.courses, desc: `${courses.length} · ${totalLessons} ${tr.lessons}`, view: 'courses' },
          { icon: 'people', title: tr.students, desc: `${totalStudents} · ${t('openStudentsDesc')}`, view: 'people' },
          mods.fees && can.viewFees()
            ? { icon: 'fees', title: t('fees'), desc: t('openFeesDesc'), view: 'fees' }
            : { icon: 'assignments', title: tr.assignments, desc: t('featureAssignmentsDesc'), view: 'assignments' },
          mods.attendance
            ? { icon: 'attendance', title: t('attendance'), desc: t('openAttendanceDesc'), view: 'attendance' }
            : { icon: 'community', title: t('community'), desc: t('featureCommunityDesc'), view: 'community' },
        ];

    return `
      <div class="page-header simple-page-header">
        <div>
          <h1 class="page-title">${esc(t('welcomeBack'))}, ${esc(dispFirst)}</h1>
          <p class="page-subtitle">${esc(orgName)} · ${esc(t('simpleHomeDesc'))}</p>
        </div>
        <div class="header-actions">
          ${can.createCourse() ? `<button type="button" class="btn btn-primary" data-open-modal="course-modal">+ ${esc(tr.catalogAction)}</button>` : ''}
        </div>
      </div>

      ${demoBanner}
      ${runChoices}
      ${setupCard}

      <section class="simple-action-grid" aria-label="${esc(t('home'))}">
        ${actionCards.map((card) => `
          <button type="button" class="simple-action-card" data-view="${card.view}">
            <span class="simple-action-icon" aria-hidden="true">${ICONS[card.icon]}</span>
            <strong>${esc(card.title)}</strong>
            <span>${esc(card.desc)}</span>
          </button>`).join('')}
      </section>

      ${activeCourse && nextLesson ? `<section class="card card-pad simple-continue">
        <div>
          <div class="small muted">${esc(t('continueLearning'))}</div>
          <strong>${esc(nextLesson.title)}</strong>
          <div class="small muted">${esc(activeCourse.title)} · ${esc(nextLesson.duration)}</div>
        </div>
        <button type="button" class="btn btn-primary" data-jump-player="${activeCourse.id}:${nextLesson.id}">${esc(t('resume'))}</button>
      </section>` : ''}

      ${renderAnnouncements()}
    `;
  }

  function renderOverview() {
    const mc = modeCfg();
    const tr = terms();
    const m = ms();
    const mods = effectiveModules();
    const role = effectiveRole();
    const roleObj = window.PRISM_ROLES.find((r) => r.id === role) || window.PRISM_ROLES[0];

    if (isLiveAuthed() && !activeOrg()) {
      return `<div class="card restricted-card stack" style="align-items:center">
        <span class="tag tag-teal">${esc(t('liveSliceBadge'))}</span>
        <h1 class="page-title" style="font-size:20px">${esc(t('createOrgTitle'))}</h1>
        <p class="page-subtitle">${esc(t('noOrgsYet'))}</p>
        <button type="button" class="btn btn-primary" data-open-modal="org-modal">${esc(t('createOrgBtn'))}</button>
      </div>`;
    }

    const courses = getActiveCoursesList();
    const totalStudents = isLiveAuthed()
      ? live.members.filter((x) => x.role === 'student').length
      : (state.mode === 'learner' ? 1 : courses.reduce((s, c) => s + c.enrolled, 0));
    const totalLessons = courses.reduce((s, c) => s + c.lessons.length, 0);
    const pendingCount = isLiveAuthed()
      ? live.slice.progress.filter((p) => p.completed).length
      : (role === 'student'
        ? m.data.assignments.filter((a) => a.isMine && a.status === 'pending').length
        : m.data.assignments.filter((a) => a.status === 'pending').length);
    const avgProgress = courses.length
      ? Math.round(courses.reduce((s, c) => s + courseProgress(c), 0) / courses.length)
      : 0;

    const kpis = role === 'student'
      ? [
          { label: `${t('activeCourses')} ${tr.courses}`, value: courses.length, meta: `<strong>${totalLessons}</strong> ${tr.lessons} ${t('readySuffix')}` },
          { label: t('myProgress'), value: `${avgProgress}%`, meta: isLiveAuthed() ? esc(t('liveSliceBadge')) : `<strong><bdi dir="ltr">${state.xp} XP</bdi></strong> ${t('earnedSuffix')}` },
          { label: tr.scoreMetric, value: isLiveAuthed() ? `${activeOrg().currency || 'PKR'}` : mc.terms.scoreValue, meta: isLiveAuthed() ? esc(activeOrg().timezone) : (mods.gamification ? `<strong>${state.streak}</strong> ${t('streak')}` : t('acrossCohorts')) },
          { label: isLiveAuthed() ? t('completed') : t('myPending'), value: pendingCount, meta: isLiveAuthed() ? esc(t('liveSliceBadge')) : (pendingCount ? tr.assignments : t('allCaughtUp')) },
        ]
      : [
          { label: `${t('activeCourses')} ${tr.courses}`, value: courses.length, meta: `<strong>${totalLessons}</strong> ${tr.lessons} ${t('readySuffix')}` },
          { label: `${t('totalLearners')} ${tr.students}`, value: totalStudents, meta: isLiveAuthed() ? esc(t('liveSliceBadge')) : `<strong><bdi dir="ltr">+12%</bdi></strong> ${t('thisTerm')}` },
          { label: tr.scoreMetric, value: isLiveAuthed() ? `${activeOrg().country} · ${activeOrg().currency || 'PKR'}` : mc.terms.scoreValue, meta: isLiveAuthed() ? esc(activeOrg().timezone) : (mods.gamification ? `<strong>${state.streak}</strong> ${t('streak')}` : t('acrossCohorts')) },
          { label: isLiveAuthed() ? t('completed') : t('pendingReviews'), value: pendingCount, meta: isLiveAuthed() ? esc(t('liveSliceBadge')) : (pendingCount ? t('readyForGrader') : t('allCaughtUp')) },
        ];

    const modeStrip = isLiveAuthed()
      ? ''
      : `<div class="mode-strip" aria-label="Adapt workspace mode">${Object.values(window.PRISM_MODES)
          .map((md) => `<button type="button" class="mode-chip ${md.id === state.mode ? 'active' : ''}" data-mode="${md.id}">${state.lang === 'ur' ? md.urduShort : md.shortLabel}</button>`)
          .join('')}</div>`;

    const courseCards = courses.length
      ? courses.map((c) => {
          const pct = courseProgress(c);
          const priceLabel = c.priceMinor > 0 ? ` · ${DB.formatMoney(c.priceMinor, c.currency, state.lang)}` : '';
          return `<article class="card course-card">
            <div class="course-banner ${esc(c.accent)}"></div>
            <div class="course-body">
              <div class="course-meta-row">
                <span class="tag tag-teal">${esc(c.code)}</span>
                <span>${esc(c.cohort)}${esc(priceLabel)}</span>
              </div>
              <h3 class="course-title">${esc(c.title)}</h3>
              <p class="course-desc">${esc(c.description)}</p>
              <div class="progress-row">
                <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
                <span class="progress-pct">${pct}%</span>
              </div>
            </div>
            <div class="course-foot">
              <span>${esc(c.instructor)} · ${c.enrolled} ${esc(tr.students)}</span>
              <button type="button" class="btn btn-secondary btn-sm" data-open-course="${c.id}">${esc(t('open'))}</button>
            </div>
          </article>`;
        }).join('')
      : `<div class="card card-pad muted">${esc(t('noMatches'))}</div>`;

    const activeCourse = getActiveCourse();
    const nextLesson = activeCourse ? (activeCourse.lessons.find((l) => !l.completed) || activeCourse.lessons[0]) : null;
    const roleHint = role === 'admin' ? t('roleNoteAdmin') : role === 'teacher' ? t('roleNoteTeacher') : t('roleNoteStudent');
    const dispFirst = isLiveAuthed()
      ? (((live.profile && live.profile.full_name) || live.session.user.email).split(/[\s@]/)[0])
      : roleObj.user.split(' ')[0];

    if (isSimple()) {
      return renderSimpleHome({
        mc, tr, courses, totalStudents, totalLessons,
        activeCourse, nextLesson, dispFirst, role, mods, courseCards,
      });
    }

    const rightPanelLiveProgress = () => {
      if (!isLiveAuthed()) return '';
      const tz = activeOrg().timezone || 'UTC';
      const memberMap = {};
      live.members.forEach((mb) => { memberMap[mb.user_id] = mb.full_name || mb.email; });
      const lessonMap = {};
      live.slice.lessons.forEach((l) => { lessonMap[l.id] = l.title; });
      const doneRows = live.slice.progress.filter((p) => p.completed);
      return `<div class="card card-pad">
        <div class="section-heading">
          <h2>${esc(t('studentProgressTitle'))}</h2>
          <span class="tag tag-success">${esc(t('liveSliceBadge'))}</span>
        </div>
        ${doneRows.length ? `<div class="stack" style="gap:8px">${doneRows.slice(0, 6).map((p) => `
          <div style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle);font-size:12.5px">
            <div style="font-weight:600">${esc(memberMap[p.user_id] || p.user_id.slice(0, 8))}</div>
            <div class="small muted">${esc(lessonMap[p.lesson_id] || '')}</div>
            <div class="small muted mono">${esc(DB.formatUtcInTz(p.completed_at, tz, state.lang))}</div>
          </div>`).join('')}</div>` : `<div class="small muted">${esc(t('noProgressYet'))}</div>`}
      </div>`;
    };

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">${esc(t('welcomeBack'))}, ${esc(dispFirst)}</h1>
          <p class="page-subtitle">
            ${esc(isLiveAuthed() ? activeOrg().name : (state.lang === 'ur' ? mc.urduOrg : mc.orgName))} ·
            ${esc(t('viewingAs'))} <strong>${esc(isLiveAuthed() ? activeOrg().role : (state.lang === 'ur' ? roleObj.urdu : roleObj.label))}</strong> (${esc(roleHint)})
            ${isLiveAuthed() ? ` · <span class="tag tag-success">${esc(t('liveSliceBadge'))}</span>` : ''}
          </p>
        </div>
        <div class="header-actions">
          ${can.manageSettings() ? `<button type="button" class="btn btn-secondary" data-view="settings">${esc(t('settings'))}</button>` : ''}
          ${can.createCourse() ? `<button type="button" class="btn btn-primary" data-open-modal="course-modal">+ ${esc(tr.catalogAction)}</button>` : ''}
        </div>
      </div>

      ${modeStrip}

      <section class="kpi-grid">${kpis
        .map((k) => `<div class="card kpi-card"><div class="kpi-top"><span>${esc(k.label)}</span></div><div class="kpi-value">${esc(k.value)}</div><div class="kpi-meta">${k.meta}</div></div>`)
        .join('')}</section>

      ${renderAnnouncements()}

      <div class="section-grid">
        <div>
          <div class="section-heading">
            <h2>${esc(tr.courses)}</h2>
            <span class="small muted">${esc(t('commandHint'))}</span>
          </div>
          <div class="course-grid">${courseCards}</div>
        </div>

        <div class="stack">
          ${activeCourse && nextLesson ? `<div class="card card-pad">
            <div class="section-heading">
              <h2>${esc(t('continueLearning'))}</h2>
              <span class="tag tag-amber">${esc(state.lang === 'ur' ? mc.urduShort : mc.shortLabel)}</span>
            </div>
            <div class="muted small">${esc(activeCourse.title)}</div>
            <div style="font-weight:700;font-size:15px;margin:4px 0 10px">${esc(nextLesson.title)}</div>
            <div class="row-between">
              <span class="small muted">${esc(nextLesson.duration)} · ${esc(nextLesson.type)}</span>
              <button type="button" class="btn btn-primary btn-sm" data-jump-player="${activeCourse.id}:${nextLesson.id}">${esc(t('resume'))}</button>
            </div>
          </div>` : ''}

          ${isLiveAuthed() ? rightPanelLiveProgress() : `<div class="card card-pad">
            <div class="section-heading">
              <h2>${esc(mods.gamification ? t('topLearners') : t('recentActivity'))}</h2>
              ${mods.gamification ? `<span class="tag tag-teal"><bdi dir="ltr">${state.streak}d</bdi> ${esc(t('streak'))}</span>` : ''}
            </div>
            <div class="stack" style="gap:10px">
              ${(mods.gamification ? m.data.leaderboard.slice(0, 4) : m.data.assignments.slice(0, 3))
                .map((item, idx) =>
                  mods.gamification
                    ? `<div class="row-between">
                        <div class="row" style="gap:8px;min-width:0">
                          <span class="avatar" style="width:28px;height:28px;font-size:11px">${idx + 1}</span>
                          <div style="min-width:0"><div style="font-weight:600;font-size:13px">${esc(item.name)}</div><div class="small muted">${esc(item.badge)}</div></div>
                        </div>
                        <span class="mono small" style="font-weight:600"><bdi dir="ltr">${item.xp} XP</bdi></span>
                      </div>`
                    : `<div class="row-between">
                        <div style="min-width:0"><div style="font-weight:600;font-size:13px">${esc(item.title)}</div><div class="small muted">${esc(item.student)} · ${esc(item.submittedAt)}</div></div>
                        <span class="tag ${item.status === 'graded' ? 'tag-success' : 'tag-amber'}">${item.status === 'graded' ? `${item.score}%` : esc(t('pending'))}</span>
                      </div>`
                )
                .join('')}
            </div>
          </div>`}
        </div>
      </div>
    `;
  }

  function renderSyllabus(course, activeLessonId) {
    const lessonRow = (l) => `<button type="button" class="lesson-row ${l.id === activeLessonId ? 'active' : ''}" data-select-lesson="${l.id}">
      <span class="check-dot ${l.completed ? 'done' : ''}">${l.completed ? '✓' : ''}</span>
      <div style="flex:1;min-width:0">
        <div style="font-weight:600;font-size:13px">${esc(l.title)}</div>
        <div class="small muted">${esc(l.duration)} · ${esc(l.type)}</div>
      </div>
    </button>`;
    const modules = (course.modules || []).slice().sort((a, b) => (a.position || 0) - (b.position || 0));
    if (!modules.length) {
      return `<div class="lesson-list">${course.lessons.map(lessonRow).join('')}</div>`;
    }
    const known = new Set(modules.map((md) => md.id));
    const groups = modules.map((md) => ({
      title: md.title,
      lessons: course.lessons.filter((l) => l.moduleId === md.id),
    }));
    const ungrouped = course.lessons.filter((l) => !known.has(l.moduleId));
    if (ungrouped.length) groups.push({ title: t('moduleField'), lessons: ungrouped });
    // Hide the auto-created empty "Module N" placeholder once real modules
    // have lessons; genuinely empty named modules stay visible, cleanly.
    const anyLessons = groups.some((g) => g.lessons.length);
    const visible = anyLessons
      ? groups.filter((g) => g.lessons.length || !/^module\s+\d+$/i.test(String(g.title).trim()))
      : groups;
    return visible.map((g) => `
      <h3 style="font-size:13px;margin:14px 0 6px">${esc(g.title)}</h3>
      ${g.lessons.length
        ? `<div class="lesson-list">${g.lessons.map(lessonRow).join('')}</div>`
        : `<div class="small muted">${esc(t('noLessonsInModule'))}</div>`}
    `).join('');
  }

  /* Private lesson notes: fetched per lesson on demand (live), cached in
     live.lessonNotes. Mock mode uses ms().data.notes as before. */
  function ensureLessonNotes(lessonId) {
    if (!isLiveAuthed() || !activeOrg() || !lessonId) return;
    if (live.lessonNotes[lessonId] || live.lessonNotesLoading[lessonId]) return;
    live.lessonNotesLoading[lessonId] = true;
    DB.listLessonNotes(lessonId)
      .then((rows) => {
        // Merge: keep any just-created note a racing fetch might miss.
        const existing = live.lessonNotes[lessonId] || [];
        const merged = (rows || []).slice();
        existing.forEach((n) => { if (!merged.find((x) => x.id === n.id)) merged.unshift(n); });
        live.lessonNotes[lessonId] = merged;
        delete live.lessonNotesError[lessonId];
      })
      .catch(() => { live.lessonNotesError[lessonId] = true; })
      .finally(() => {
        delete live.lessonNotesLoading[lessonId];
        if (state.view === 'player') renderMain();
      });
  }

  /* Lesson Q&A: fetched per lesson on demand (live), cached in live.lessonQa.
     Mock mode uses ms().data.qa (normalized to answers[]; legacy saved
     states with a single `reply` string are upgraded in place). */
  function ensureLessonQa(lessonId) {
    if (!isLiveAuthed() || !activeOrg() || !lessonId) return;
    if (live.lessonQa[lessonId] || live.lessonQaLoading[lessonId]) return;
    live.lessonQaLoading[lessonId] = true;
    DB.listLessonQa(lessonId)
      .then(({ questions, answers }) => {
        // Merge: keep any just-posted rows a racing fetch might miss.
        const existing = live.lessonQa[lessonId] || { questions: [], answers: [] };
        const mergedQ = (questions || []).slice();
        existing.questions.forEach((q) => { if (!mergedQ.find((x) => x.id === q.id)) mergedQ.unshift(q); });
        const mergedA = (answers || []).slice();
        existing.answers.forEach((a) => { if (!mergedA.find((x) => x.id === a.id)) mergedA.push(a); });
        live.lessonQa[lessonId] = { questions: mergedQ, answers: mergedA };
        delete live.lessonQaError[lessonId];
      })
      .catch(() => { live.lessonQaError[lessonId] = true; })
      .finally(() => {
        delete live.lessonQaLoading[lessonId];
        if (state.view === 'player') renderMain();
      });
  }

  function normalizeMockQa(lessonId) {
    const list = ms().data.qa[lessonId] || (ms().data.qa[lessonId] = []);
    list.forEach((q) => {
      if (!Array.isArray(q.answers)) {
        q.answers = q.reply
          ? [{ id: `${q.id}-reply`, author: '', role: 'teacher', time: q.time || '', text: q.reply, isAccepted: false }]
          : [];
      }
    });
    return list;
  }

  /* Lesson resource links: fetched per lesson on demand (live), cached in
     live.lessonResources. Mock mode normalizes lesson.resources in place
     (legacy seed strings become link objects without a URL). */
  function ensureLessonResources(lessonId) {
    if (!isLiveAuthed() || !activeOrg() || !lessonId) return;
    if (live.lessonResources[lessonId] || live.lessonResourcesLoading[lessonId]) return;
    live.lessonResourcesLoading[lessonId] = true;
    DB.listLessonResources(lessonId)
      .then((rows) => {
        const existing = live.lessonResources[lessonId] || [];
        const merged = (rows || []).slice();
        existing.forEach((r) => { if (!merged.find((x) => x.id === r.id)) merged.unshift(r); });
        live.lessonResources[lessonId] = merged;
        delete live.lessonResourcesError[lessonId];
      })
      .catch(() => { live.lessonResourcesError[lessonId] = true; })
      .finally(() => {
        delete live.lessonResourcesLoading[lessonId];
        if (state.view === 'player') renderMain();
      });
  }

  function normalizeMockResources(lesson) {
    if (!Array.isArray(lesson.resources)) lesson.resources = [];
    lesson.resources = lesson.resources.map((r, i) => (typeof r === 'string'
      ? { id: `${lesson.id}-seed-res-${i}`, title: r, url: '', resource_type: DB.detectResourceType(r) }
      : r));
    return lesson.resources;
  }

  /* Checkpoint quizzes: fetched per lesson on demand (live), cached in
     live.lessonQuizzes. Questions/correct answers are never in this cache —
     attempt questions come from getQuizForAttempt without correct answers.
     Mock mode uses ms().data.quizzes. */
  function ensureLessonQuizzes(lessonId) {
    if (!isLiveAuthed() || !activeOrg() || !lessonId) return;
    if (live.lessonQuizzes[lessonId] || live.lessonQuizzesLoading[lessonId]) return;
    live.lessonQuizzesLoading[lessonId] = true;
    DB.listLessonQuizData(lessonId)
      .then(({ quizzes, attempts }) => {
        const existing = live.lessonQuizzes[lessonId] || { quizzes: [], attempts: [] };
        const mergedQ = (quizzes || []).slice();
        existing.quizzes.forEach((q) => { if (!mergedQ.find((x) => x.id === q.id)) mergedQ.unshift(q); });
        const mergedA = (attempts || []).slice();
        existing.attempts.forEach((a) => { if (!mergedA.find((x) => x.id === a.id)) mergedA.unshift(a); });
        live.lessonQuizzes[lessonId] = { quizzes: mergedQ, attempts: mergedA };
        delete live.lessonQuizzesError[lessonId];
      })
      .catch(() => { live.lessonQuizzesError[lessonId] = true; })
      .finally(() => {
        delete live.lessonQuizzesLoading[lessonId];
        if (state.view === 'player') renderMain();
      });
  }

  function normalizeMockQuizzes(lessonId) {
    if (!ms().data.quizzes || typeof ms().data.quizzes !== 'object') ms().data.quizzes = {};
    const list = ms().data.quizzes[lessonId] || (ms().data.quizzes[lessonId] = []);
    list.forEach((q) => {
      if (!Array.isArray(q.questions)) q.questions = [];
      if (!Array.isArray(q.attempts)) q.attempts = [];
    });
    return list;
  }

  /* Quiz builder modal: dynamic question blocks (prompt + up to 4 options +
     correct-option select). Empty option rows are dropped on submit. */
  function quizQuestionBlockHtml(idx) {
    return `<div class="quiz-q-block stack" style="padding:10px 12px;border:1px solid var(--border);border-radius:8px">
      <div class="row-between" style="flex-wrap:wrap;gap:6px">
        <strong class="small">${esc(t('quizQuestionField'))} ${idx + 1}</strong>
        <button type="button" class="btn btn-danger btn-sm" data-remove-quiz-question>${esc(t('removeQuizQuestion'))}</button>
      </div>
      <input class="input quiz-q-prompt" maxlength="1000" placeholder="${esc(t('quizQuestionField'))}…" />
      ${[0, 1, 2, 3].map((o) => `<input class="input quiz-q-option" maxlength="500" placeholder="${esc(t('quizOptionField'))} ${o + 1}${o > 1 ? ' (optional)' : ''}" />`).join('')}
      <label class="row small" style="gap:8px;flex-wrap:wrap">${esc(t('quizCorrectField'))}
        <select class="select quiz-q-correct" style="width:auto">
          ${[0, 1, 2, 3].map((o) => `<option value="${o}">${esc(t('quizOptionField'))} ${o + 1}</option>`).join('')}
        </select>
      </label>
    </div>`;
  }

  function initQuizBuilder() {
    const wrap = document.getElementById('quiz-questions-builder');
    if (!wrap) return;
    wrap.innerHTML = quizQuestionBlockHtml(0) + quizQuestionBlockHtml(1);
  }

  function renderCourses() {
    const tr = terms();
    const courses = getActiveCoursesList();
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">${esc(tr.courses)}</h1>
          <p class="page-subtitle">${esc(t('coursesSimpleDesc'))}</p>
        </div>
        <div class="header-actions">
          ${can.createCourse() ? `<button type="button" class="btn btn-primary" data-open-modal="course-modal">+ ${esc(tr.catalogAction)}</button>` : ''}
        </div>
      </div>
      ${courses.length ? `<div class="course-grid">${courses.map((c) => {
        const pct = courseProgress(c);
        return `<article class="card course-card">
          <div class="course-banner ${esc(c.accent)}"></div>
          <div class="course-body">
            <h3 class="course-title">${esc(c.title)}</h3>
            <p class="course-desc">${esc(c.description)}</p>
            <div class="progress-row">
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
              <span class="progress-pct">${pct}%</span>
            </div>
          </div>
          <div class="course-foot">
            <span>${c.lessons.length} ${esc(tr.lessons)} · ${c.enrolled} ${esc(tr.students)}</span>
            <button type="button" class="btn btn-primary btn-sm" data-open-course="${esc(c.id)}">${esc(t('open'))}</button>
          </div>
        </article>`;
      }).join('')}</div>` : `<div class="card card-pad stack">
        <p class="muted" style="margin:0">${esc(t('noMatches'))}</p>
        ${can.createCourse() ? `<button type="button" class="btn btn-primary" data-open-modal="course-modal">+ ${esc(tr.catalogAction)}</button>` : ''}
      </div>`}
    `;
  }

  function renderPlayer() {
    const tr = terms();
    const m = ms();
    const mods = effectiveModules();
    const courses = getActiveCoursesList();
    const course = getActiveCourse();
    const lesson = getActiveLesson(course);

    if (!course) {
      return `<div class="card card-pad"><h2>${esc(t('player'))}</h2><p class="muted">${esc(t('noMatches'))}</p>${can.createCourse() ? `<button class="btn btn-primary" data-open-modal="course-modal">+ ${esc(tr.catalogAction)}</button>` : ''}</div>`;
    }

    if (!lesson) {
      return `<div class="page-header">
        <div><h1 class="page-title">${esc(course.title)}</h1><p class="page-subtitle">${esc(course.code)}</p></div>
        <div class="header-actions">
          ${isLiveAuthed() && can.addLesson() ? `<button type="button" class="btn btn-secondary" data-open-modal="module-modal">+ ${esc(t('addModule'))}</button>` : ''}
          ${can.addLesson() ? `<button type="button" class="btn btn-primary" data-open-modal="lesson-modal">+ ${esc(t('addLesson'))}</button>` : ''}
        </div>
      </div>
      <div class="card card-pad">
        <h2 style="font-size:15px;margin:0 0 6px">${esc(terms().course)} ${esc(t('syllabusTitle'))}</h2>
        ${renderSyllabus(course, null)}
        ${!course.lessons.length && !(course.modules || []).length ? `<div class="small muted">${esc(t('noMatches'))}</div>` : ''}
      </div>`;
    }

    const liveNotesMode = isLiveAuthed() && Boolean(activeOrg());
    if (liveNotesMode) ensureLessonNotes(lesson.id);
    const notes = liveNotesMode
      ? (live.lessonNotes[lesson.id] || []).map((n) => ({
          id: n.id,
          time: DB.formatTimestampSeconds(n.timestamp_seconds),
          text: n.body,
        }))
      : (m.data.notes[lesson.id] || []);
    const liveQaMode = isLiveAuthed() && Boolean(activeOrg());
    if (liveQaMode) ensureLessonQa(lesson.id);
    const qaMemberMap = {};
    if (liveQaMode) live.members.forEach((mb) => { qaMemberMap[mb.user_id] = mb; });
    const qaAuthor = (authorId) => {
      const mb = qaMemberMap[authorId];
      if (mb) return { name: mb.full_name || mb.email, role: mb.role };
      if (live.session && authorId === live.session.user.id) {
        return { name: (live.profile && live.profile.full_name) || live.session.user.email, role: effectiveRole() };
      }
      return { name: String(authorId || '').slice(0, 8), role: '' };
    };
    const qaTz = (activeOrg() && activeOrg().timezone) || DB.detectTimezone();
    const qaList = liveQaMode
      ? ((live.lessonQa[lesson.id] || {}).questions || []).map((q) => ({
          id: q.id,
          authorId: q.author_id,
          author: qaAuthor(q.author_id).name,
          role: qaAuthor(q.author_id).role,
          time: DB.formatUtcInTz(q.created_at, qaTz, state.lang),
          text: q.body,
          answers: ((live.lessonQa[lesson.id] || {}).answers || [])
            .filter((a) => a.question_id === q.id)
            .map((a) => ({
              id: a.id,
              authorId: a.author_id,
              author: qaAuthor(a.author_id).name,
              role: qaAuthor(a.author_id).role,
              time: DB.formatUtcInTz(a.created_at, qaTz, state.lang),
              text: a.body,
              isAccepted: Boolean(a.is_accepted),
            })),
        }))
      : normalizeMockQa(lesson.id).map((q) => ({
          id: q.id,
          authorId: null,
          author: q.author,
          role: q.role || '',
          time: q.time || '',
          text: q.text,
          answers: q.answers.map((a) => ({
            id: a.id, authorId: null, author: a.author, role: a.role || '',
            time: a.time || '', text: a.text, isAccepted: Boolean(a.isAccepted),
          })),
        }));
    const liveQuizMode = isLiveAuthed() && Boolean(activeOrg());
    if (liveQuizMode) ensureLessonQuizzes(lesson.id);
    const quizList = liveQuizMode
      ? ((live.lessonQuizzes[lesson.id] || {}).quizzes || []).map((q) => ({
          id: q.id,
          title: q.title,
          passPercent: q.pass_percent,
          questionCount: q.question_count,
          attempts: ((live.lessonQuizzes[lesson.id] || {}).attempts || [])
            .filter((a) => a.quiz_id === q.id)
            .map((a) => ({
              id: a.id,
              authorId: a.user_id,
              author: qaAuthor(a.user_id).name,
              role: qaAuthor(a.user_id).role,
              time: DB.formatUtcInTz(a.created_at, qaTz, state.lang),
              scorePercent: a.score_percent,
              correctCount: a.correct_count,
              totalQuestions: a.total_questions,
              passed: Boolean(a.passed),
            })),
        }))
      : normalizeMockQuizzes(lesson.id).map((q) => ({
          id: q.id,
          title: q.title,
          passPercent: q.passPercent,
          questionCount: q.questions.length,
          attempts: q.attempts.map((a) => ({
            id: a.id, authorId: null, author: a.author, role: a.role || '',
            time: a.time || '', scorePercent: a.scorePercent,
            correctCount: a.correctCount, totalQuestions: a.totalQuestions,
            passed: Boolean(a.passed),
          })),
        }));
    const liveResourcesMode = isLiveAuthed() && Boolean(activeOrg());
    if (liveResourcesMode) ensureLessonResources(lesson.id);
    const resourceList = liveResourcesMode
      ? (live.lessonResources[lesson.id] || []).map((r) => ({
          id: r.id, title: r.title, url: r.url || '', storagePath: r.storage_path || '',
          fileName: r.file_name || '', fileSize: r.file_size,
          type: r.resource_type || DB.detectResourceType(r.url || r.file_name || ''),
        }))
      : normalizeMockResources(lesson).map((r) => ({
          id: r.id, title: r.title, url: r.url || '', storagePath: r.storage_path || '',
          fileName: r.file_name || '', fileSize: r.file_size,
          type: r.resource_type || DB.detectResourceType(r.url || r.title),
        }));
    const myMockName = (window.PRISM_ROLES.find((r) => r.id === state.role) || {}).user;
    const qaIsMine = (item) => liveQaMode
      ? Boolean(live.session && item.authorId === live.session.user.id)
      : item.author === myMockName;
    const aiMsgs = m.aiMessages[lesson.id] || [
      { role: 'ai', text: `Preview tutor ready for "${lesson.title}".` },
    ];
    if (state.playerTab === 'ai' && !mods.aiTutor) state.playerTab = 'notes';

    const tabContent = () => {
      if (state.playerTab === 'notes') {
        const notesLoading = liveNotesMode && live.lessonNotesLoading[lesson.id] && !live.lessonNotes[lesson.id];
        const notesError = liveNotesMode && live.lessonNotesError[lesson.id];
        return `<div class="stack">
          <div class="small muted">${esc(t('privateNotesNotice'))}</div>
          <form id="note-form" class="stack">
            <textarea id="note-input" class="textarea" maxlength="4000" placeholder="${esc(t('saveNote'))} — ${esc(lesson.title)}…"></textarea>
            <div class="row-between" style="flex-wrap:wrap;gap:8px">
              <input id="note-timestamp" class="input mono" style="width:170px" inputmode="numeric" placeholder="${esc(t('noteTimestampField'))}" aria-label="${esc(t('noteTimestampField'))}" />
              <button type="submit" class="btn btn-primary btn-sm">${esc(t('saveNote'))}</button>
            </div>
          </form>
          <div class="stack" style="gap:8px">
            ${notesError ? `<div class="preview-notice">${esc(t('notesLoadError'))}</div>` : ''}
            ${notesLoading ? `<div class="small muted">${esc(t('loadingNotes'))}</div>`
              : notes.length ? notes.map((n) => `<div style="padding:10px 12px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border)">
              <div class="row-between" style="flex-wrap:wrap;gap:6px">
                ${n.time ? `<span class="tag tag-teal mono"><bdi dir="ltr">${esc(n.time)}</bdi></span>` : '<span></span>'}
                <button type="button" class="btn btn-danger btn-sm" data-delete-note="${esc(n.id)}">${esc(t('deleteNote'))}</button>
              </div>
              <div style="font-size:13px;margin-top:4px;white-space:pre-wrap">${esc(n.text)}</div>
            </div>`).join('') : `<div class="small muted">${esc(t('noNotes'))}</div>`}
          </div>
        </div>`;
      }
      if (state.playerTab === 'ai') {
        const aiHasKey = DB.hasGeminiKey();
        return `<div class="stack">
          <div class="preview-notice">${esc(t(aiHasKey ? 'aiLiveNotice' : 'aiPreviewNotice'))}</div>
          ${renderAiKeySettings()}
          <div class="stack" style="gap:8px;max-height:220px;overflow-y:auto">
            ${aiMsgs.map((msg) => `<div style="padding:10px 12px;border-radius:10px;background:${msg.role === 'ai' ? 'var(--primary-soft)' : 'var(--bg-subtle)'};font-size:13px">
              <strong class="small" style="display:block;margin-bottom:2px">${msg.role === 'ai' ? esc(t('aiTutor')) : 'You'}</strong>
              ${esc(msg.text)}
            </div>`).join('')}
          </div>
          <form id="ai-form" class="row" style="gap:8px">
            <input id="ai-input" class="input" placeholder="${esc(t('askPlaceholder'))}" ${aiBusy ? 'disabled' : ''} />
            <button type="submit" class="btn btn-primary btn-sm" ${aiBusy ? 'disabled' : ''}>${esc(aiBusy ? t('aiThinking') : t('askBtn'))}</button>
          </form>
          <div class="row" style="flex-wrap:wrap;gap:6px">
            <button type="button" class="btn btn-secondary btn-sm" data-ai-prompt="Summarize this lesson">${esc(t('summarize'))}</button>
            <button type="button" class="btn btn-secondary btn-sm" data-ai-prompt="Give me a quiz question">${esc(t('practiceQuiz'))}</button>
          </div>
        </div>`;
      }
      if (state.playerTab === 'qa') {
        const qaLoading = liveQaMode && live.lessonQaLoading[lesson.id] && !live.lessonQa[lesson.id];
        const qaError = liveQaMode && live.lessonQaError[lesson.id];
        const answerHtml = (q, a) => `<div style="margin-top:6px;padding:8px 10px;border-radius:6px;background:var(--bg-subtle);font-size:12.5px;${a.isAccepted ? 'border:1px solid var(--success, #15803d)' : ''}">
              <div class="row-between small muted" style="flex-wrap:wrap;gap:6px">
                <strong>${esc(a.author)}${a.role ? ` · ${esc(a.role)}` : ''}</strong>
                <span><bdi dir="ltr">${esc(a.time)}</bdi></span>
              </div>
              <div style="margin:4px 0;white-space:pre-wrap">${esc(a.text)}</div>
              <div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">
                ${a.isAccepted ? `<span class="tag tag-success">✓ ${esc(t('acceptedAnswer'))}</span>` : ''}
                ${(qaIsMine(q) || can.moderateQa())
                  ? `<button type="button" class="btn btn-secondary btn-sm" data-accept-answer="${esc(a.id)}">${esc(t(a.isAccepted ? 'unmarkAccepted' : 'markAccepted'))}</button>` : ''}
                ${(qaIsMine(a) || can.moderateQa())
                  ? `<button type="button" class="btn btn-danger btn-sm" data-delete-answer="${esc(a.id)}">${esc(t('deleteAnswer'))}</button>` : ''}
              </div>
            </div>`;
        return `<div class="stack">
          <div class="small muted">${esc(t('qaNotice'))}</div>
          <form id="qa-form" class="stack">
            <textarea id="qa-input" class="textarea" maxlength="2000" placeholder="${esc(t('askQuestionPlaceholder'))}"></textarea>
            <button type="submit" class="btn btn-primary btn-sm" style="align-self:flex-end">${esc(t('postQuestion'))}</button>
          </form>
          ${qaError ? `<div class="preview-notice">${esc(t('qaLoadError'))}</div>` : ''}
          ${qaLoading ? `<div class="small muted">${esc(t('loadingQa'))}</div>`
            : qaList.length ? qaList.map((q) => `<div style="padding:11px 12px;border:1px solid var(--border);border-radius:8px">
            <div class="row-between small muted" style="flex-wrap:wrap;gap:6px">
              <strong>${esc(q.author)}${q.role ? ` · ${esc(q.role)}` : ''}</strong>
              <span><bdi dir="ltr">${esc(q.time)}</bdi></span>
            </div>
            <div style="margin:4px 0;font-size:13px;white-space:pre-wrap">${esc(q.text)}</div>
            ${(qaIsMine(q) || can.moderateQa())
              ? `<div class="row" style="margin-top:6px"><button type="button" class="btn btn-danger btn-sm" data-delete-question="${esc(q.id)}">${esc(t('deleteQuestion'))}</button></div>` : ''}
            ${q.answers.slice().sort((x, y) => Number(y.isAccepted) - Number(x.isAccepted)).map((a) => answerHtml(q, a)).join('')}
            <form class="qa-answer-form stack" data-question-id="${esc(q.id)}" style="margin-top:8px">
              <textarea class="textarea qa-answer-input" maxlength="2000" placeholder="${esc(t('answerPlaceholder'))}"></textarea>
              <button type="submit" class="btn btn-secondary btn-sm" style="align-self:flex-end">${esc(t('postAnswer'))}</button>
            </form>
          </div>`).join('') : `<div class="small muted">${esc(t('noQa'))}</div>`}
        </div>`;
      }
      if (state.playerTab === 'quiz') {
        const quizLoading = liveQuizMode && live.lessonQuizzesLoading[lesson.id] && !live.lessonQuizzes[lesson.id];
        const quizError = liveQuizMode && live.lessonQuizzesError[lesson.id];
        const attemptRow = (a) => `<div class="row-between small" style="flex-wrap:wrap;gap:6px;padding:6px 0;border-top:1px solid var(--border)">
            <span><strong>${esc(a.author)}</strong>${a.role ? ` · ${esc(a.role)}` : ''} · <bdi dir="ltr">${esc(a.time)}</bdi></span>
            <span class="row" style="gap:6px">
              <span class="mono">${a.correctCount}/${a.totalQuestions} · ${a.scorePercent}%</span>
              <span class="tag ${a.passed ? 'tag-success' : 'tag-danger'}">${esc(t(a.passed ? 'quizPassed' : 'quizFailed'))}</span>
            </span>
          </div>`;
        const quizCard = (q) => {
          const ui = quizUi[q.id] || {};
          const myAttempts = liveQuizMode
            ? q.attempts.filter((a) => live.session && a.authorId === live.session.user.id)
            : q.attempts.filter((a) => a.author === myMockName);
          const shownAttempts = can.createQuiz() ? q.attempts : myAttempts;
          return `<div style="padding:11px 12px;border:1px solid var(--border);border-radius:8px">
            <div class="row-between" style="flex-wrap:wrap;gap:6px">
              <strong style="font-size:13.5px">${esc(q.title)}</strong>
              <span class="small muted">${q.questionCount} ${esc(t('quizQuestionsCount'))} · ${esc(t('passMarkLabel'))} ${q.passPercent}%</span>
            </div>
            <div class="row" style="flex-wrap:wrap;gap:6px;margin-top:8px">
              <button type="button" class="btn btn-primary btn-sm" data-start-quiz="${esc(q.id)}">${esc(t('startQuiz'))}</button>
              ${can.createQuiz() ? `<button type="button" class="btn btn-danger btn-sm" data-delete-quiz="${esc(q.id)}">${esc(t('deleteQuiz'))}</button>` : ''}
            </div>
            ${ui.loading ? `<div class="small muted" style="margin-top:8px">${esc(t('loadingQuiz'))}</div>` : ''}
            ${ui.result ? `<div class="preview-notice" style="margin-top:8px">
              ${esc(t('quizScoreLabel'))}: <strong class="mono">${ui.result.correctCount}/${ui.result.totalQuestions} · ${ui.result.scorePercent}%</strong>
              — ${esc(t(ui.result.passed ? 'quizPassed' : 'quizFailed'))}
            </div>` : ''}
            ${ui.questions ? `<form class="quiz-attempt-form stack" data-quiz-id="${esc(q.id)}" style="margin-top:10px">
              ${ui.questions.map((qq, qi) => `<div class="stack" style="gap:4px">
                <strong class="small">${qi + 1}. ${esc(qq.prompt)}</strong>
                ${qq.options.map((opt, oi) => `<label class="row small" style="gap:8px;cursor:pointer">
                  <input type="radio" name="quiz-${esc(q.id)}-${esc(qq.id)}" value="${oi}" data-quiz-question="${esc(qq.id)}" />
                  <span>${esc(opt)}</span>
                </label>`).join('')}
              </div>`).join('')}
              <button type="submit" class="btn btn-primary btn-sm" style="align-self:flex-end">${esc(t('submitQuiz'))}</button>
            </form>` : ''}
            <div style="margin-top:10px">
              <strong class="small">${esc(t(can.createQuiz() ? 'quizResults' : 'yourAttempts'))} (${shownAttempts.length})</strong>
              ${shownAttempts.length ? shownAttempts.map(attemptRow).join('') : `<div class="small muted">${esc(t('noQuizAttempts'))}</div>`}
            </div>
          </div>`;
        };
        return `<div class="stack">
          <div class="small muted">${esc(t('quizNotice'))}</div>
          ${can.createQuiz() ? `<button type="button" class="btn btn-primary btn-sm" style="align-self:flex-start" data-open-modal="quiz-modal">${esc(t('createQuizBtn'))}</button>` : ''}
          ${quizError ? `<div class="preview-notice">${esc(t('quizLoadError'))}</div>` : ''}
          ${quizLoading ? `<div class="small muted">${esc(t('loadingQuiz'))}</div>`
            : quizList.length ? quizList.map(quizCard).join('') : `<div class="small muted">${esc(t('noQuizzesYet'))}</div>`}
        </div>`;
      }
      const resLoading = liveResourcesMode && live.lessonResourcesLoading[lesson.id] && !live.lessonResources[lesson.id];
      const resError = liveResourcesMode && live.lessonResourcesError[lesson.id];
      const typeLabel = (ty) => t(ty === 'pdf' ? 'resourceTypePdf' : ty === 'video' ? 'resourceTypeVideo' : ty === 'doc' ? 'resourceTypeDoc' : 'resourceTypeLink');
      return `<div class="stack">
        <div class="small muted">${esc(t('resourcesNotice'))}</div>
        ${can.manageResources() ? `<form id="resource-form" class="stack">
          <input id="resource-title" class="input" maxlength="180" placeholder="${esc(t('resourceTitleField'))}" />
          <input id="resource-url" class="input" type="url" maxlength="2048" placeholder="${esc(t('resourceUrlField'))}" dir="ltr" />
          <button type="submit" class="btn btn-primary btn-sm" style="align-self:flex-end">${esc(t('addResourceBtn'))}</button>
        </form>
        <form id="resource-upload-form" class="stack">
          <input id="resource-file-title" class="input" maxlength="180" placeholder="${esc(t('uploadTitleField'))}" />
          <input id="resource-file" class="input" type="file"
            accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.svg,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md,.csv,.rtf,.odt,.zip,.mp3,.mp4,.webm,.mov,.m4v" />
          <button type="submit" class="btn btn-secondary btn-sm" style="align-self:flex-end">${esc(t('uploadFileBtn'))} (max 10 MB)</button>
        </form>` : ''}
        ${resError ? `<div class="preview-notice">${esc(t('resourcesLoadError'))}</div>` : ''}
        ${resLoading ? `<div class="small muted">${esc(t('loadingResources'))}</div>`
          : resourceList.length ? resourceList.map((r) => `<div class="row-between" style="flex-wrap:wrap;gap:8px;padding:10px 12px;border:1px solid var(--border);border-radius:8px">
          <span style="font-size:13px;font-weight:500">${esc(r.title)} <span class="tag">${esc(typeLabel(r.type))}</span>${r.fileSize ? ` <span class="small muted mono" dir="ltr">${esc(formatFileSize(r.fileSize))}</span>` : ''}</span>
          <span class="row" style="gap:6px">
            ${r.storagePath ? `<button type="button" class="btn btn-secondary btn-sm" data-open-file="${esc(r.storagePath)}">${esc(t('openResource'))}</button>`
              : r.url && /^https:\/\//i.test(r.url) ? `<a class="btn btn-secondary btn-sm" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(t('openResource'))}</a>`
              : `<button type="button" class="btn btn-secondary btn-sm" data-toast="Saved demo file: ${esc(r.title)}">${esc(t('saveOffline'))}</button>`}
            ${can.manageResources() ? `<button type="button" class="btn btn-danger btn-sm" data-delete-resource="${esc(r.id)}">${esc(t('deleteResource'))}</button>` : ''}
          </span>
        </div>`).join('') : `<div class="small muted">${esc(t('noResourcesYet'))}</div>`}
      </div>`;
    };

    const lessonIdx = course.lessons.findIndex((l) => l.id === lesson.id);
    const cp = lesson.checkpoint;

    // Re-validate at render: DB only enforces https, so never iframe a raw
    // stored URL — only a normalized YouTube/Vimeo embed survives.
    let safeEmbedUrl = '';
    try { safeEmbedUrl = lesson.videoEmbedUrl ? DB.normalizeVideoEmbedUrl(lesson.videoEmbedUrl) : ''; } catch (_) { safeEmbedUrl = ''; }
    const stageHtml = safeEmbedUrl
      ? `<iframe class="video-embed-frame" src="${esc(safeEmbedUrl)}" title="${esc(lesson.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`
      : `<div class="player-stage">
          <div class="player-stage-top">
            <span class="tag" style="background:rgba(255,255,255,0.16);color:#fff">${esc(t('videoSimBadge'))}</span>
            <span>${esc(t('lowBandwidth'))}</span>
          </div>
          <div class="player-center">
            <button type="button" id="player-play-toggle" class="player-play-btn" aria-label="${state.playerPlaying ? 'Pause' : 'Play'}">
              ${state.playerPlaying
                ? '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>'
                : '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>'}
            </button>
            <div style="font-family:var(--font-display);font-size:18px;font-weight:700">${esc(lesson.title)}</div>
            <div style="font-size:12.5px;opacity:0.84;margin-top:6px">${esc(lesson.summary)}</div>
          </div>
          <div class="player-controls">
            <input id="player-scrubber" class="scrubber" type="range" min="0" max="100" value="${state.playerProgress}" aria-label="Lesson progress scrubber" />
            <div class="player-time-row">
              <span id="player-pct-label">${state.playerProgress}%</span>
              <span>${esc(lesson.duration)}</span>
            </div>
          </div>
        </div>`;

    const showLessonTools = !isSimple() || state.lessonToolsOpen || ['ai', 'quiz', 'resources'].includes(state.playerTab);
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">${esc(course.title)}</h1>
          <p class="page-subtitle">${esc(course.code)} · ${courseProgress(course)}% ${esc(t('completed'))} ${course.isLive ? `· <span class="tag tag-success">${esc(t('liveSliceBadge'))}</span>` : ''}</p>
        </div>
        <div class="header-actions">
          ${isSimple()
            ? `<button type="button" class="btn btn-secondary" data-view="courses">← ${esc(t('backToList'))}</button>`
            : `<select id="player-course-select" class="select" style="width:auto;min-width:170px">
            ${courses.map((c) => `<option value="${c.id}" ${c.id === course.id ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}
          </select>`}
          ${!isSimple() && isLiveAuthed() && can.addLesson() ? `<button type="button" class="btn btn-secondary" data-open-modal="module-modal">+ ${esc(t('addModule'))}</button>` : ''}
          ${can.addLesson() ? `<button type="button" class="btn btn-secondary" data-open-modal="lesson-modal">+ ${esc(t('addLesson'))}</button>` : ''}
        </div>
      </div>

      <div class="player-layout">
        <div class="stack">
          ${stageHtml}

          <div class="row-between" style="flex-wrap:wrap;gap:10px">
            <div class="row">
              <button type="button" class="btn btn-secondary btn-sm" ${lessonIdx <= 0 ? 'disabled' : ''} data-select-lesson="${lessonIdx > 0 ? course.lessons[lessonIdx - 1].id : ''}">${esc(t('prevLesson'))}</button>
              <button type="button" class="btn btn-secondary btn-sm" ${lessonIdx >= course.lessons.length - 1 ? 'disabled' : ''} data-select-lesson="${lessonIdx < course.lessons.length - 1 ? course.lessons[lessonIdx + 1].id : ''}">${esc(t('nextLesson'))}</button>
            </div>
            <button type="button" class="btn ${lesson.completed ? 'btn-secondary' : 'btn-primary'}" id="toggle-lesson-complete">
              ${lesson.completed ? '✓ ' + esc(t('completed')) : esc(t('markComplete'))}
            </button>
          </div>

          ${cp ? `<div class="card card-pad">
            <div class="row-between" style="margin-bottom:8px;flex-wrap:wrap">
              <strong style="font-size:14px">${esc(t('checkpointTitle'))}</strong>
              <span class="tag tag-amber mono">${esc(cp.time)}</span>
            </div>
            <div style="font-size:13.5px;margin-bottom:10px">${esc(cp.question)}</div>
            <div class="stack" style="gap:6px">
              ${cp.options.map((opt, idx) => `<button type="button" class="btn btn-secondary" style="justify-content:flex-start;text-align:start" data-quiz-answer="${idx}">${esc(opt)}</button>`).join('')}
            </div>
          </div>` : ''}

          ${isSimple() ? `<details class="card card-pad simple-details">
            <summary>${esc(t('lessonsListTitle'))} (${course.lessons.length})</summary>
            <div style="margin-top:10px">${renderSyllabus(course, lesson.id)}</div>
          </details>` : `<div class="card card-pad">
            <h2 style="font-size:15px;margin:0 0 6px">${esc(tr.course)} ${esc(t('syllabusTitle'))}</h2>
            ${renderSyllabus(course, lesson.id)}
          </div>`}
        </div>

        <div class="card" style="overflow:hidden">
          <div class="tabs">
            <button type="button" class="tab-btn ${state.playerTab === 'notes' ? 'active' : ''}" data-player-tab="notes">${esc(t('notes'))} (${notes.length})</button>
            <button type="button" class="tab-btn ${state.playerTab === 'qa' ? 'active' : ''}" data-player-tab="qa">${esc(t('qa'))} (${qaList.length})</button>
            ${showLessonTools && mods.aiTutor ? `<button type="button" class="tab-btn ${state.playerTab === 'ai' ? 'active' : ''}" data-player-tab="ai">${esc(t('aiTutor'))}</button>` : ''}
            ${showLessonTools ? `<button type="button" class="tab-btn ${state.playerTab === 'quiz' ? 'active' : ''}" data-player-tab="quiz">${esc(t('quizTab'))} (${quizList.length})</button>` : ''}
            ${showLessonTools ? `<button type="button" class="tab-btn ${state.playerTab === 'resources' ? 'active' : ''}" data-player-tab="resources">${esc(t('resources'))} (${resourceList.length})</button>` : ''}
            ${isSimple() ? `<button type="button" class="tab-btn" data-lesson-tools-toggle aria-expanded="${showLessonTools}">${esc(showLessonTools ? t('lessTools') : t('moreTools'))}</button>` : ''}
          </div>
          <div class="card-pad">${tabContent()}</div>
        </div>
      </div>
    `;
  }

  function renderPublicVerify() {
    const res = live.verifyResult;
    const tz = (activeOrg() && activeOrg().timezone) || DB.detectTimezone();
    let resultHtml = '';
    if (live.verifyLoading) {
      resultHtml = `<div class="card card-pad muted">${esc(t('verifyBtn'))}…</div>`;
    } else if (res && res.found && res.record) {
      const r = res.record;
      resultHtml = `<article class="cert-card" style="max-width:560px;margin:0 auto">
        <div class="row-between" style="flex-wrap:wrap;gap:8px">
          <span class="tag ${r.is_valid ? 'tag-success' : 'tag-danger'}">${esc(r.is_valid ? t('verifyValid') : t('verifyRevoked'))}</span>
          <span class="mono small muted">${esc(t('verifyIdLabel'))}: ${esc(r.verify_id)}</span>
        </div>
        <div>
          <div class="small muted">${esc(t('awardedTo'))}</div>
          <h2 class="cert-title">${esc(r.holder_name)}</h2>
          <div class="secondary mt-1">${esc(t('forCompleting'))} <strong>${esc(r.course_title)}</strong></div>
        </div>
        <div class="divider"></div>
        <div class="row-between small muted" style="flex-wrap:wrap;gap:8px">
          <span>${esc(t('issuedAtLabel'))}: <strong class="mono"><bdi dir="ltr">${esc(DB.formatUtcInTz(r.issued_at, tz, state.lang))}</bdi></strong></span>
          <span>${esc(t('validityLabel'))}: <strong>${esc(r.is_valid ? t('verifyValid') : t('verifyRevoked'))}</strong></span>
        </div>
      </article>`;
    } else if (live.verifyQuery) {
      resultHtml = `<div class="card card-pad" style="max-width:560px;margin:0 auto;text-align:center">
        <span class="tag tag-danger">${esc(t('verifyNotFound'))}</span>
        <p class="small muted mt-2 mono">${esc(live.verifyQuery)}</p>
      </div>`;
    }

    return `
      <div style="max-width:600px;margin:20px auto" class="stack">
        <div class="row-between" style="flex-wrap:wrap;gap:8px">
          <div>
            <h1 class="page-title">${esc(t('verifyPageTitle'))}</h1>
            <p class="page-subtitle">${esc(t('verifyPageSub'))}</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-back-from-verify">${esc(t('backToPrism'))}</button>
        </div>
        <form id="verify-form" class="card card-pad row" style="gap:8px;flex-wrap:wrap">
          <input id="verify-id-input" class="input mono" style="flex:1;min-width:180px" value="${esc(live.verifyQuery)}" placeholder="${esc(t('verifyInputPlaceholder'))}" required />
          <button type="submit" class="btn btn-primary">${esc(t('verifyBtn'))}</button>
        </form>
        ${resultHtml}
      </div>
    `;
  }

  function renderAssignments() {
    const tr = terms();
    const isGrader = can.grade();

    if (isLiveAuthed() && activeOrg()) {
      const tz = activeOrg().timezone || 'UTC';
      const memberMap = {};
      live.members.forEach((mb) => { memberMap[mb.user_id] = mb.full_name || mb.email; });
      const contMap = {};
      live.slice.containers.forEach((c) => { contMap[c.id] = c.title; });
      const myUid = live.session.user.id;

      // Build unified row list
      const rows = [];
      live.slice.assignments.forEach((a) => {
        if (isGrader) {
          const subs = live.slice.submissions.filter((s) => s.assignment_id === a.id);
          if (subs.length) {
            subs.forEach((s) => {
              rows.push({
                key: `${a.id}:${s.id}`,
                assignment: a,
                submission: s,
                studentName: memberMap[s.user_id] || s.user_id.slice(0, 8),
                status: s.status,
                score: s.score,
              });
            });
          } else {
            rows.push({
              key: `${a.id}:none`,
              assignment: a,
              submission: null,
              studentName: t('noSubmissionYet'),
              status: 'pending',
              score: null,
            });
          }
        } else {
          const mySub = live.slice.submissions.find((s) => s.assignment_id === a.id && s.user_id === myUid) || null;
          rows.push({
            key: `${a.id}:mine`,
            assignment: a,
            submission: mySub,
            studentName: (live.profile && live.profile.full_name) || live.session.user.email,
            status: mySub ? mySub.status : 'pending',
            score: mySub ? mySub.score : null,
          });
        }
      });

      const selected = rows.find((r) => r.key === live.selectedLiveAssignKey) || rows[0] || null;
      if (selected) live.selectedLiveAssignKey = selected.key;

      return `
        <div class="page-header">
          <div>
            <h1 class="page-title">${esc(tr.assignments)} ${isGrader && !isSimple() ? '· Fast Grader' : ''} <span class="tag tag-success">${esc(t('liveSliceBadge'))}</span></h1>
            <p class="page-subtitle">${esc(isGrader ? t('fastGraderSub') : t('studentAssignSub'))}</p>
          </div>
          ${isGrader ? `<div class="header-actions"><button type="button" class="btn btn-primary" data-open-modal="assignment-modal">${esc(t('newAssignmentBtn'))}</button></div>` : ''}
        </div>
        ${!rows.length ? `<div class="card card-pad muted">${esc(
          (live.loading || live.booting) ? t('loadingWorkspace')
            : isGrader
              ? (live.slice.containers.length ? t('noAssignmentsYet') : t('noContainersYet'))
              : t('allCaughtUp')
        )}</div>` : `
        <div class="section-grid">
          <div class="card" style="overflow:hidden">
            <div class="swipe-hint">${esc(t('swipeHint'))}</div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>${esc(tr.assignment)}</th><th>${esc(tr.student)}</th><th>${esc(t('status'))}</th><th>${esc(t('score'))}</th></tr></thead>
                <tbody>
                  ${rows.map((r) => `<tr style="cursor:pointer;background:${selected && selected.key === r.key ? 'var(--primary-soft)' : ''}" data-select-live-assign="${esc(r.key)}">
                    <td>
                      <div style="font-weight:600">${esc(r.assignment.title)}</div>
                      <div class="small muted">${esc(contMap[r.assignment.container_id] || '')}${r.assignment.due_at ? ` · ${esc(t('due'))} ${esc(DB.formatUtcInTz(r.assignment.due_at, tz, state.lang))}` : ''}</div>
                    </td>
                    <td>${esc(r.studentName)}</td>
                    <td><span class="tag ${r.status === 'graded' ? 'tag-success' : 'tag-amber'}">${esc(r.status === 'graded' ? t('graded') : r.status === 'submitted' ? t('submitted') : t('pending'))}</span></td>
                    <td class="mono">${r.score !== null && r.score !== undefined ? `${r.score}/${r.assignment.max_score}` : '—'}</td>
                  </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
          ${selected ? `<div class="card card-pad stack">
            <div class="row-between" style="flex-wrap:wrap;gap:6px">
              <div><div class="small muted">${esc(selected.studentName)}</div><h2 style="margin:2px 0 0;font-size:16px">${esc(selected.assignment.title)}</h2></div>
              <span class="tag ${selected.status === 'graded' ? 'tag-success' : 'tag-amber'}">${esc(selected.status === 'graded' ? t('graded') : selected.status === 'submitted' ? t('submitted') : t('pending'))}</span>
            </div>
            ${selected.assignment.instructions ? `<div class="small secondary">${esc(selected.assignment.instructions)}</div>` : ''}
            <div style="padding:12px;border-radius:8px;background:var(--bg-subtle);font-size:13px">${selected.submission ? esc(selected.submission.body) : `<span class="muted">${esc(t('noSubmissionYet'))}</span>`}</div>
            ${isGrader ? (selected.submission ? `
              <form id="live-grade-form" class="stack" data-sub-id="${esc(selected.submission.id)}">
                <div><label class="field-label" for="live-grade-score">${esc(t('scoreOutOf'))} (max ${selected.assignment.max_score})</label><input id="live-grade-score" type="number" min="0" max="${selected.assignment.max_score}" class="input mono" value="${selected.submission.score ?? 90}" required /></div>
                <div><label class="field-label" for="live-grade-feedback">${esc(t('inlineFeedback'))}</label><textarea id="live-grade-feedback" class="textarea">${esc(selected.submission.feedback || '')}</textarea></div>
                <button type="submit" class="btn btn-primary">${esc(t('saveGradeNext'))}</button>
              </form>
            ` : `<div class="small muted">${esc(t('noSubmissionYet'))}</div>`) : selected.status === 'graded' ? `
              <div style="padding:12px;border-radius:8px;background:var(--success-soft);color:var(--success);font-size:13px">
                <strong>${esc(t('score'))}: ${selected.submission.score}/${selected.assignment.max_score}</strong>
                <div style="margin-top:4px;color:var(--text)">${esc(selected.submission.feedback || '')}</div>
              </div>
            ` : `
              <form id="live-student-submit-form" class="stack" data-assign-id="${esc(selected.assignment.id)}">
                <label class="field-label" for="live-student-work">${esc(t('submitWork'))}</label>
                <textarea id="live-student-work" class="textarea" placeholder="${esc(t('turnInPlaceholder'))}" required>${esc(selected.submission ? selected.submission.body : '')}</textarea>
                <button type="submit" class="btn btn-primary">${esc(t('submitWork'))}</button>
              </form>
            `}
          </div>` : ''}
        </div>`}
      `;
    }

    // Mock fallback (signed out)
    const m = ms();
    const list = isGrader ? m.data.assignments : m.data.assignments.filter((a) => a.isMine);
    const selected = list.find((a) => a.id === m.selectedAssignmentId) || list[0];

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">${esc(tr.assignments)} ${isGrader && !isSimple() ? '· Fast Grader' : ''}</h1>
          <p class="page-subtitle">${esc(isGrader ? t('fastGraderSub') : t('studentAssignSub'))}</p>
        </div>
      </div>
      ${!list.length ? `<div class="card card-pad muted">${esc(t('allCaughtUp'))}</div>` : `
      <div class="section-grid">
        <div class="card" style="overflow:hidden">
          <div class="swipe-hint">${esc(t('swipeHint'))}</div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>${esc(tr.assignment)}</th><th>${esc(tr.student)}</th><th>${esc(t('status'))}</th><th>${esc(t('score'))}</th></tr></thead>
              <tbody>
                ${list.map((a) => `<tr style="cursor:pointer;background:${selected && selected.id === a.id ? 'var(--primary-soft)' : ''}" data-select-assignment="${a.id}">
                  <td><div style="font-weight:600">${esc(a.title)}</div><div class="small muted">${esc(t('due'))} ${esc(a.due)}</div></td>
                  <td>${esc(a.student)}</td>
                  <td><span class="tag ${a.status === 'graded' ? 'tag-success' : 'tag-amber'}">${esc(a.status === 'graded' ? t('graded') : t('pending'))}</span></td>
                  <td class="mono">${a.score !== null ? `${a.score}/${a.maxScore}` : '—'}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
        ${selected ? `<div class="card card-pad stack">
          <div class="row-between">
            <div><div class="small muted">${esc(selected.student)} · ${esc(selected.submittedAt)}</div><h2 style="margin:2px 0 0;font-size:16px">${esc(selected.title)}</h2></div>
            <span class="tag ${selected.status === 'graded' ? 'tag-success' : 'tag-amber'}">${esc(selected.status === 'graded' ? t('graded') : t('pending'))}</span>
          </div>
          <div style="padding:12px;border-radius:8px;background:var(--bg-subtle);font-size:13px">${esc(selected.submissionText)}</div>
          ${isGrader ? `
            <form id="grade-form" class="stack">
              <div><label class="field-label" for="grade-score">${esc(t('scoreOutOf'))}</label><input id="grade-score" type="number" min="0" max="${selected.maxScore}" class="input mono" value="${selected.score ?? 90}" required /></div>
              <div><label class="field-label" for="grade-feedback">${esc(t('inlineFeedback'))}</label><textarea id="grade-feedback" class="textarea">${esc(selected.feedback)}</textarea></div>
              <button type="submit" class="btn btn-primary">${esc(t('saveGradeNext'))}</button>
            </form>
          ` : selected.status === 'graded' ? `
            <div style="padding:12px;border-radius:8px;background:var(--success-soft);color:var(--success);font-size:13px">
              <strong>${esc(t('score'))}: ${selected.score}/${selected.maxScore}</strong>
              <div style="margin-top:4px;color:var(--text)">${esc(selected.feedback)}</div>
            </div>
          ` : `
            <form id="student-submit-form" class="stack">
              <label class="field-label" for="student-work-text">${esc(t('submitWork'))}</label>
              <textarea id="student-work-text" class="textarea" placeholder="${esc(t('turnInPlaceholder'))}" required>${esc(selected.submissionText)}</textarea>
              <button type="submit" class="btn btn-primary">${esc(t('submitWork'))}</button>
            </form>
          `}
        </div>` : ''}
      </div>`}
    `;
  }

  /* Community likes/replies/XP: fetched per org on demand (live), cached in
     live.communitySocial. Mock mode uses ms().data.community replies +
     ms().data.leaderboard, adjusted as the demo user acts. */
  function ensureCommunitySocial(force = false) {
    if (!isLiveAuthed() || !activeOrg()) return;
    if (live.communitySocialLoading) return;
    if (live.communitySocial && !force) return;
    const orgId = activeOrg().id;
    live.communitySocialLoading = true;
    Promise.all([DB.listCommunitySocial(orgId), DB.getOrgLeaderboard(orgId)])
      .then(([{ likes, replies }, leaderboard]) => {
        if (!activeOrg() || activeOrg().id !== orgId) return;
        live.communitySocial = { likes: likes || [], replies: replies || [], leaderboard: leaderboard || [] };
        live.communitySocialError = false;
      })
      .catch(() => { live.communitySocialError = true; })
      .finally(() => {
        live.communitySocialLoading = false;
        if (state.view === 'community') renderMain();
      });
  }

  function clearCommunitySocial() {
    live.communitySocial = null;
    live.communitySocialLoading = false;
    live.communitySocialError = false;
    live.expandedReplies = {};
  }

  function adjustMockXp(name, delta) {
    if (!name || !delta) return;
    const board = ms().data.leaderboard || (ms().data.leaderboard = []);
    let entry = board.find((l) => l.name === name);
    if (!entry) {
      entry = { name, xp: 0, streak: 0, badge: 'Member' };
      board.push(entry);
    }
    entry.xp = Math.max(0, (entry.xp || 0) + delta);
    board.sort((a, b) => b.xp - a.xp);
  }

  function renderLeaderboardRows(rows, myKey) {
    if (!rows.length) return `<div class="small muted">${esc(t('noMatches'))}</div>`;
    return rows.map((l, i) => `<div class="row-between" style="padding:8px 0;border-bottom:1px solid var(--border)">
      <div class="row" style="gap:9px"><span class="avatar" style="width:28px;height:28px;font-size:11px">${i + 1}</span><div><div style="font-weight:600;font-size:13px">${esc(l.name)}${l.key && l.key === myKey ? ` <span class="tag tag-teal">${esc(t('youTag'))}</span>` : ''}</div><div class="small muted">${esc(l.meta || '')}</div></div></div>
      <strong class="mono small"><bdi dir="ltr">${l.xp} XP</bdi></strong>
    </div>`).join('');
  }

  function renderCommunity() {
    const tags = ['All', 'Announcement', 'Showcase', 'Resource', 'Discussion'];
    const tagLabel = (tg) => tg === 'All' ? t('all') : tg === 'Announcement' ? t('announcement') : tg === 'Showcase' ? t('showcase') : tg === 'Resource' ? t('resource') : t('discussion');
    const initialsOf = (name) => String(name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

    if (isLiveAuthed() && activeOrg()) {
      ensureCommunitySocial();
      const tz = activeOrg().timezone || 'UTC';
      const myUid = live.session.user.id;
      const isAdmin = can.manageSettings();
      const memberMap = {};
      live.members.forEach((mb) => { memberMap[mb.user_id] = mb; });
      const nameOf = (uid) => {
        const mb = memberMap[uid];
        return mb ? (mb.full_name || mb.email) : String(uid || '').slice(0, 8);
      };
      const social = live.communitySocial || { likes: [], replies: [], leaderboard: [] };
      const likesByPost = {};
      social.likes.forEach((lk) => { (likesByPost[lk.post_id] = likesByPost[lk.post_id] || []).push(lk); });
      const repliesByPost = {};
      social.replies.forEach((r) => { (repliesByPost[r.post_id] = repliesByPost[r.post_id] || []).push(r); });
      const posts = live.slice.community.filter((p) => state.communityFilter === 'All' || p.tag === state.communityFilter);
      const boardRows = social.leaderboard.map((l) => ({
        key: l.user_id,
        name: l.display_name,
        xp: l.xp,
        meta: `${l.role} · ${l.posts} posts · ${l.replies} ${t('replies')} · ${l.lessons_completed} lessons`,
      }));

      return `
        <div class="page-header"><div><h1 class="page-title">${esc(t('communityTitle'))} <span class="tag tag-success">${esc(t('liveSliceBadge'))}</span></h1><p class="page-subtitle">${esc(t('communitySub'))}</p></div></div>
        ${live.communitySocialError ? `<div class="mock-banner">${esc(t('communitySocialLoadError'))}</div>` : ''}
        <div class="section-grid">
          <div class="stack">
            <form id="post-form" class="card card-pad stack">
              <div class="form-grid">
                <input id="post-title" class="input" required placeholder="${esc(t('postHeadlinePlaceholder'))}" />
                <select id="post-tag" class="select community-tag-select">
                  <option value="Discussion">${esc(t('discussion'))}</option>
                  <option value="Showcase">${esc(t('showcase'))}</option>
                  <option value="Announcement">${esc(t('announcement'))}</option>
                  <option value="Resource">${esc(t('resource'))}</option>
                </select>
              </div>
              <textarea id="post-body" class="textarea" required placeholder="${esc(t('postDetailsPlaceholder'))}"></textarea>
              <div class="row-between" style="flex-wrap:wrap">
                <div class="row community-filters" style="flex-wrap:wrap;gap:6px">
                  ${tags.map((tg) => `<button type="button" class="mode-chip ${state.communityFilter === tg ? 'active' : ''}" data-community-filter="${tg}">${esc(tagLabel(tg))}</button>`).join('')}
                </div>
                <button type="submit" class="btn btn-primary btn-sm">${esc(t('publishPost'))}</button>
              </div>
            </form>
            ${posts.length ? posts.map((p) => {
              const author = memberMap[p.author_id];
              const authorName = nameOf(p.author_id);
              const canDel = p.author_id === myUid || isAdmin;
              const postLikes = likesByPost[p.id] || [];
              const liked = postLikes.some((lk) => lk.user_id === myUid);
              const ownPost = p.author_id === myUid;
              const postReplies = repliesByPost[p.id] || [];
              const expanded = Boolean(live.expandedReplies[p.id]);
              return `<article class="card card-pad stack" style="gap:8px">
                <div class="row-between" style="flex-wrap:wrap;gap:6px">
                  <div class="row" style="gap:9px"><span class="avatar teal">${esc(initialsOf(authorName))}</span><div><div style="font-weight:600;font-size:13px">${esc(authorName)} ${author ? `<span class="small muted">· ${esc(author.role)}</span>` : ''}</div><div class="small muted mono"><bdi dir="ltr">${esc(DB.formatUtcInTz(p.created_at, tz, state.lang))}</bdi></div></div></div>
                  <div class="row" style="gap:6px">
                    <span class="tag ${p.tag === 'Announcement' ? 'tag-amber' : p.tag === 'Showcase' ? 'tag-teal' : 'tag-cobalt'}">${esc(tagLabel(p.tag))}</span>
                    ${canDel ? `<button type="button" class="btn btn-danger btn-sm" data-delete-post="${esc(p.id)}">${esc(t('deletePost'))}</button>` : ''}
                  </div>
                </div>
                <h3 style="margin:0;font-size:15.5px">${esc(p.title)}</h3>
                <p style="margin:0;font-size:13px;color:var(--text-secondary)">${esc(p.body)}</p>
                <div class="row" style="gap:8px;flex-wrap:wrap">
                  <button type="button" class="btn btn-sm ${liked ? 'btn-primary' : 'btn-secondary'}" data-live-like-post="${esc(p.id)}" ${ownPost ? 'disabled' : ''} aria-pressed="${liked}">♥ ${postLikes.length}</button>
                  <button type="button" class="btn btn-sm btn-secondary" data-toggle-replies="${esc(p.id)}" aria-expanded="${expanded}">${postReplies.length} ${esc(t('replies'))}</button>
                </div>
                ${expanded ? `<div class="stack" style="gap:8px;border-top:1px solid var(--border);padding-top:10px">
                  ${postReplies.length ? postReplies.map((r) => {
                    const rName = nameOf(r.author_id);
                    const canDelReply = r.author_id === myUid || can.moderateCommunity();
                    return `<div class="row-between" style="align-items:flex-start;gap:8px">
                      <div class="row" style="gap:8px;align-items:flex-start"><span class="avatar" style="width:26px;height:26px;font-size:10px">${esc(initialsOf(rName))}</span>
                      <div><div style="font-weight:600;font-size:12.5px">${esc(rName)} <span class="small muted mono"><bdi dir="ltr">${esc(DB.formatUtcInTz(r.created_at, tz, state.lang))}</bdi></span></div>
                      <div style="font-size:13px;color:var(--text-secondary)">${esc(r.body)}</div></div></div>
                      ${canDelReply ? `<button type="button" class="btn btn-danger btn-sm" data-delete-reply="${esc(r.id)}">${esc(t('deleteReply'))}</button>` : ''}
                    </div>`;
                  }).join('') : `<div class="small muted">${esc(t('noRepliesYet'))}</div>`}
                  <form class="reply-form row" data-post-id="${esc(p.id)}" style="gap:8px">
                    <input class="input reply-input" maxlength="2000" required placeholder="${esc(t('writeReplyPlaceholder'))}" style="flex:1" />
                    <button type="submit" class="btn btn-primary btn-sm">${esc(t('postReply'))}</button>
                  </form>
                </div>` : ''}
              </article>`;
            }).join('') : `<div class="card card-pad muted">${esc(t('noMatches'))}</div>`}
          </div>
          <div class="card card-pad stack">
            <div class="section-heading" style="margin-bottom:4px"><h2>${esc(t('leaderboardTitle'))}</h2><span class="tag tag-amber">XP</span></div>
            <div class="small muted">${esc(t('leaderboardSub'))}</div>
            ${live.communitySocialLoading && !live.communitySocial
              ? `<div class="small muted">${esc(t('loadingCommunitySocial'))}</div>`
              : renderLeaderboardRows(boardRows, myUid)}
          </div>
        </div>
      `;
    }

    // Mock fallback: likes/replies/XP simulate locally and persist in demo state.
    const m = ms();
    const myName = (window.PRISM_ROLES.find((r) => r.id === state.role) || {}).user;
    const posts = m.data.community.filter((p) => state.communityFilter === 'All' || p.tag === state.communityFilter);
    const boardRows = (m.data.leaderboard || []).slice().sort((a, b) => b.xp - a.xp).map((l) => ({
      key: l.name, name: l.name, xp: l.xp, meta: `${l.streak || 0}d · ${l.badge || ''}`,
    }));
    return `
      <div class="page-header"><div><h1 class="page-title">${esc(t('communityTitle'))}</h1><p class="page-subtitle">${esc(t('communitySub'))}</p></div></div>
      <div class="section-grid">
        <div class="stack">
          <form id="post-form" class="card card-pad stack">
            <div class="form-grid">
              <input id="post-title" class="input" required placeholder="${esc(t('postHeadlinePlaceholder'))}" />
              <select id="post-tag" class="select community-tag-select">
                <option value="Showcase">${esc(t('showcase'))}</option>
                <option value="Announcement">${esc(t('announcement'))}</option>
                <option value="Resource">${esc(t('resource'))}</option>
                <option value="Discussion">${esc(t('discussion'))}</option>
              </select>
            </div>
            <textarea id="post-body" class="textarea" required placeholder="${esc(t('postDetailsPlaceholder'))}"></textarea>
            <div class="row-between" style="flex-wrap:wrap">
              <div class="row community-filters" style="flex-wrap:wrap;gap:6px">
                ${tags.map((tg) => `<button type="button" class="mode-chip ${state.communityFilter === tg ? 'active' : ''}" data-community-filter="${tg}">${esc(tagLabel(tg))}</button>`).join('')}
              </div>
              <button type="submit" class="btn btn-primary btn-sm">${esc(t('publishPost'))}</button>
            </div>
          </form>
          ${posts.length ? posts.map((p) => {
            if (!Array.isArray(p.replies)) p.replies = [];
            const expanded = Boolean(live.expandedReplies[p.id]);
            const replyCount = Math.max(p.comments || 0, p.replies.length);
            return `<article class="card card-pad stack" style="gap:8px">
            <div class="row-between">
              <div class="row" style="gap:9px"><span class="avatar teal">${esc(p.initials || initialsOf(p.author))}</span><div><div style="font-weight:600;font-size:13px">${esc(p.author)} <span class="small muted">· ${esc(p.role)}</span></div><div class="small muted">${esc(p.time)}</div></div></div>
              <span class="tag ${p.tag === 'Announcement' ? 'tag-amber' : p.tag === 'Showcase' ? 'tag-teal' : 'tag-cobalt'}">${esc(tagLabel(p.tag))}</span>
            </div>
            <h3 style="margin:0;font-size:15.5px">${esc(p.title)}</h3>
            <p style="margin:0;font-size:13px;color:var(--text-secondary)">${esc(p.body)}</p>
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <button type="button" class="btn btn-sm ${p.liked ? 'btn-primary' : 'btn-secondary'}" data-like-post="${esc(p.id)}" aria-pressed="${Boolean(p.liked)}">♥ ${p.likes || 0}</button>
              <button type="button" class="btn btn-sm btn-secondary" data-toggle-replies="${esc(p.id)}" aria-expanded="${expanded}">${replyCount} ${esc(t('replies'))}</button>
            </div>
            ${expanded ? `<div class="stack" style="gap:8px;border-top:1px solid var(--border);padding-top:10px">
              ${p.replies.length ? p.replies.map((r) => {
                const canDelReply = r.author === myName || can.moderateCommunity();
                return `<div class="row-between" style="align-items:flex-start;gap:8px">
                  <div class="row" style="gap:8px;align-items:flex-start"><span class="avatar" style="width:26px;height:26px;font-size:10px">${esc(initialsOf(r.author))}</span>
                  <div><div style="font-weight:600;font-size:12.5px">${esc(r.author)} <span class="small muted">${esc(r.time || '')}</span></div>
                  <div style="font-size:13px;color:var(--text-secondary)">${esc(r.text)}</div></div></div>
                  ${canDelReply ? `<button type="button" class="btn btn-danger btn-sm" data-delete-reply="${esc(r.id)}" data-reply-post="${esc(p.id)}">${esc(t('deleteReply'))}</button>` : ''}
                </div>`;
              }).join('') : `<div class="small muted">${esc(t('noRepliesYet'))}</div>`}
              <form class="reply-form row" data-post-id="${esc(p.id)}" style="gap:8px">
                <input class="input reply-input" maxlength="2000" required placeholder="${esc(t('writeReplyPlaceholder'))}" style="flex:1" />
                <button type="submit" class="btn btn-primary btn-sm">${esc(t('postReply'))}</button>
              </form>
            </div>` : ''}
          </article>`;
          }).join('') : `<div class="card card-pad muted">${esc(t('noMatches'))}</div>`}
        </div>
        <div class="card card-pad stack">
          <div class="section-heading" style="margin-bottom:4px"><h2>${esc(t('leaderboardTitle'))}</h2><span class="tag tag-amber">XP</span></div>
          <div class="small muted">${esc(t('leaderboardSub'))}</div>
          ${renderLeaderboardRows(boardRows, myName)}
        </div>
      </div>
    `;
  }

  function renderAttendance() {
    const tr = terms();
    const canMark = can.markAttendance();
    const stLabel = (st) => st === 'present' ? t('present') : st === 'late' ? t('late') : st === 'excused' ? t('excused') : t('absent');

    if (isLiveAuthed() && activeOrg()) {
      const containers = live.slice.containers;
      if (!live.attendanceContainerId && containers.length) live.attendanceContainerId = containers[0].id;
      const cid = live.attendanceContainerId;
      const dateStr = live.attendanceDate;
      const contMap = {};
      containers.forEach((c) => { contMap[c.id] = c.title; });

      if (canMark) {
        const students = live.members.filter((mb) => mb.role === 'student');
        const records = live.slice.attendance.filter((r) => r.container_id === cid && r.session_date === dateStr);
        const recByUser = {};
        records.forEach((r) => { recByUser[r.user_id] = r; });
        const present = records.filter((r) => r.status === 'present').length;
        const late = records.filter((r) => r.status === 'late').length;
        const absent = records.filter((r) => r.status === 'absent').length;

        return `
          <div class="page-header">
            <div><h1 class="page-title">${esc(t('attendanceTitle'))} <span class="tag tag-success">${esc(t('liveSliceBadge'))}</span></h1><p class="page-subtitle">${esc(t('attendanceSub'))}</p></div>
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <select id="att-container-select" class="select" style="width:auto;min-width:160px">
                ${containers.map((c) => `<option value="${c.id}" ${c.id === cid ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}
              </select>
              <input id="att-date-input" class="input mono" type="date" style="width:auto" value="${esc(dateStr)}" />
            </div>
          </div>
          <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:14px">
            <span class="tag tag-success">${esc(t('present'))}: ${present}</span>
            <span class="tag tag-amber">${esc(t('late'))}: ${late}</span>
            <span class="tag tag-danger">${esc(t('absent'))}: ${absent}</span>
          </div>
          ${!containers.length ? `<div class="card card-pad muted">${esc(t('noContainersYet'))}</div>`
            : !students.length ? `<div class="card card-pad muted">${esc(t('noStudentsInOrg'))}</div>`
            : `<div class="card" style="overflow:hidden">
              <div class="swipe-hint">${esc(t('swipeHint'))}</div>
              <div class="table-wrap">
                <table>
                  <thead><tr><th>${esc(tr.student)}</th><th>${esc(t('emailField'))}</th><th>${esc(t('todayStatus'))}</th></tr></thead>
                  <tbody>
                    ${students.map((st) => {
                      const rec = recByUser[st.user_id];
                      const cur = rec ? rec.status : '';
                      return `<tr>
                        <td style="font-weight:600">${esc(st.full_name || st.email)}</td>
                        <td class="small muted">${esc(st.email)}</td>
                        <td><div class="row" style="gap:5px;flex-wrap:wrap">${['present', 'late', 'absent', 'excused'].map((s) => `<button type="button" class="btn btn-sm ${cur === s ? 'btn-primary' : 'btn-secondary'}" data-live-att="${esc(st.user_id)}:${s}">${esc(stLabel(s))}</button>`).join('')}</div></td>
                      </tr>`;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            </div>`}
        `;
      }

      // Student read-only own attendance
      const mine = live.slice.attendance.filter((r) => r.user_id === live.session.user.id);
      return `
        <div class="page-header"><div><h1 class="page-title">${esc(t('attendanceTitle'))} <span class="tag tag-success">${esc(t('liveSliceBadge'))}</span></h1><p class="page-subtitle">${esc(t('studentAttendanceSub'))}</p></div></div>
        <div class="card" style="overflow:hidden">
          <div class="swipe-hint">${esc(t('swipeHint'))}</div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>${esc(t('sessionDateField'))}</th><th>${esc(t('containerField'))}</th><th>${esc(t('status'))}</th></tr></thead>
              <tbody>
                ${mine.length ? mine.map((r) => `<tr>
                  <td class="mono">${esc(r.session_date)}</td>
                  <td>${esc(contMap[r.container_id] || '')}</td>
                  <td><span class="tag ${r.status === 'present' ? 'tag-success' : r.status === 'late' ? 'tag-amber' : 'tag-danger'}">${esc(stLabel(r.status))}</span></td>
                </tr>`).join('') : `<tr><td colspan="3" class="muted">${esc(t('noMatches'))}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    // Mock fallback
    const m = ms();
    const list = canMark ? m.data.attendance : m.data.attendance.filter((s) => s.isMine);
    const present = list.filter((s) => s.status === 'present').length;
    const late = list.filter((s) => s.status === 'late').length;
    const absent = list.filter((s) => s.status === 'absent').length;
    return `
      <div class="page-header">
        <div><h1 class="page-title">${esc(t('attendanceTitle'))}</h1><p class="page-subtitle">${esc(canMark ? t('attendanceSub') : t('studentAttendanceSub'))}</p></div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <span class="tag tag-success">${esc(t('present'))}: ${present}</span>
          <span class="tag tag-amber">${esc(t('late'))}: ${late}</span>
          <span class="tag tag-danger">${esc(t('absent'))}: ${absent}</span>
        </div>
      </div>
      <div class="card" style="overflow:hidden">
        <div class="swipe-hint">${esc(t('swipeHint'))}</div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>${esc(tr.student)}</th><th>${esc(t('idCol'))}</th><th>${esc(tr.cohortLabel)}</th><th>${esc(t('termRate'))}</th><th>${esc(t('todayStatus'))}</th></tr></thead>
            <tbody>
              ${list.map((s) => `<tr>
                <td style="font-weight:600">${esc(s.name)}</td><td class="mono muted">${esc(s.ref)}</td><td>${esc(s.cohort)}</td><td class="mono">${s.rate}%</td>
                <td>${canMark ? `<div class="row" style="gap:5px">${['present', 'late', 'absent'].map((st) => `<button type="button" class="btn btn-sm ${s.status === st ? 'btn-primary' : 'btn-secondary'}" data-att="${s.id}:${st}">${esc(stLabel(st))}</button>`).join('')}</div>` : `<span class="tag">${esc(stLabel(s.status))}</span>`}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }


  function feeMethodLabel(method) {
    const m = String(method || 'manual').trim().toLowerCase().replace(/[\s-]+/g, '_');
    const map = {
      jazzcash: 'JazzCash', easypaisa: 'EasyPaisa', raast: 'Raast',
      bank_transfer: t('bankTransfer'), bank_challan: t('bankTransfer'),
      cash: t('cashMethod'), manual: t('manualMethod'),
    };
    return map[m] || String(method || t('manualMethod'));
  }

  function feeReceiptSubmitted(f) {
    return !!(f.receipt_submitted_at || f.receiptSubmittedAt || f.receipt_reference || f.receiptReference || f.receipt_url || f.receiptUrl);
  }

  function feeReceiptDetail(f) {
    const ref = f.receipt_reference || f.receiptReference || '';
    const url = f.receipt_url || f.receiptUrl || '';
    if (!feeReceiptSubmitted(f)) return '';
    return `<div class="small" style="margin-top:4px">
      <span class="tag tag-amber">${esc(t('receiptSubmitted'))}</span>
      ${ref ? `<div class="mono muted" style="margin-top:3px"><bdi dir="ltr">${esc(ref)}</bdi></div>` : ''}
      ${url && /^https:\/\//i.test(url) ? `<div style="margin-top:3px"><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(t('viewReceipt'))}</a></div>` : ''}
    </div>`;
  }

  function renderFees() {
    if (!can.viewFees()) return renderRestricted();
    const tr = terms();
    const isAdmin = can.manageFees();

    if (isLiveAuthed() && activeOrg()) {
      const tz = activeOrg().timezone || 'UTC';
      const orgCurrency = activeOrg().currency || 'PKR';
      const memberMap = {};
      live.members.forEach((mb) => { memberMap[mb.user_id] = mb.full_name || mb.email; });
      const list = isAdmin ? live.slice.fees : live.slice.fees.filter((f) => f.user_id === live.session.user.id);
      // Totals grouped per currency so mixed-currency fees are never excluded.
      const totalsFor = (status) => {
        const byCur = {};
        list.filter((f) => !status || f.status === status).forEach((f) => {
          const cur = f.currency || orgCurrency;
          byCur[cur] = (byCur[cur] || 0) + (f.amount_minor || 0);
        });
        const curs = Object.keys(byCur).sort((a, b) => (a === orgCurrency ? -1 : b === orgCurrency ? 1 : a.localeCompare(b)));
        if (!curs.length) return DB.formatMoney(0, orgCurrency, state.lang);
        return curs.map((cur) => DB.formatMoney(byCur[cur], cur, state.lang)).join(' · ');
      };

      return `
        <div class="page-header">
          <div><h1 class="page-title">${esc(t('feesTitle'))} <span class="tag tag-success">${esc(t('liveSliceBadge'))}</span></h1><p class="page-subtitle">${esc(isAdmin ? t('liveFeesSub') : t('liveStudentFeesSub'))}</p></div>
          ${isAdmin ? `<div class="header-actions"><button type="button" class="btn btn-primary" data-open-modal="fee-modal">${esc(t('newFeeBtn'))}</button></div>` : ''}
        </div>
        <section class="kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">
          <div class="card kpi-card"><div class="kpi-top">${esc(t('expectedTotal'))}</div><div class="kpi-value"><bdi dir="ltr">${esc(totalsFor(null))}</bdi></div><div class="kpi-meta">${esc(t('totalRecords'))}: ${list.length}</div></div>
          <div class="card kpi-card"><div class="kpi-top">${esc(t('collected'))}</div><div class="kpi-value"><bdi dir="ltr">${esc(totalsFor('paid'))}</bdi></div><div class="kpi-meta">${esc(t('verifiedReceipts'))}</div></div>
          <div class="card kpi-card"><div class="kpi-top">${esc(t('pendingTotal'))}</div><div class="kpi-value"><bdi dir="ltr">${esc(totalsFor('pending'))}</bdi></div><div class="kpi-meta">${esc(t('awaitingConfirm'))}</div></div>
          <div class="card kpi-card fees-extra-kpi"><div class="kpi-top">${esc(t('totalRecords'))}</div><div class="kpi-value">${list.length}</div><div class="kpi-meta">${esc(tr.students)}</div></div>
        </section>
        <div class="card" style="overflow:hidden">
          <div class="swipe-hint">${esc(t('swipeHint'))}</div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>${esc(tr.student)}</th><th>${esc(t('itemCol'))}</th><th>${esc(t('methodCol'))}</th><th>${esc(t('amountCol'))}</th><th>${esc(t('status'))}</th><th>${esc(t('actionCol'))}</th></tr></thead>
              <tbody>
                ${list.length ? list.map((f) => `<tr>
                  <td style="font-weight:600">${esc(memberMap[f.user_id] || f.user_id.slice(0, 8))}</td>
                  <td>${esc(f.item_label)}<div class="small muted mono"><bdi dir="ltr">${esc(DB.formatUtcInTz(f.created_at, tz, state.lang))}</bdi></div></td>
                  <td><span class="tag">${esc(feeMethodLabel(f.method))}</span>${feeReceiptDetail(f)}</td>
                  <td class="mono"><bdi dir="ltr">${esc(DB.formatMoney(f.amount_minor, f.currency, state.lang))}</bdi></td>
                  <td><span class="tag ${f.status === 'paid' ? 'tag-success' : 'tag-amber'}">${esc(f.status === 'paid' ? t('paid') : t('pending'))}</span></td>
                  <td>${isAdmin
                    ? `<button type="button" class="btn btn-sm ${f.status === 'paid' ? 'btn-secondary' : 'btn-primary'}" data-live-fee="${esc(f.id)}:${f.status === 'paid' ? 'pending' : 'paid'}">${esc(f.status === 'paid' ? t('markPending') : t('verifyPaid'))}</button>${f.status !== 'paid' ? ` <a class="btn btn-secondary btn-sm" href="${esc(feeReminderUrl(memberMap[f.user_id] || '', f.item_label, DB.formatMoney(f.amount_minor, f.currency, state.lang)))}" target="_blank" rel="noopener noreferrer">${esc(t('whatsappFeeReminder'))}</a>` : ''}${f.status !== 'paid' && feeReceiptSubmitted(f) ? `<div class="small muted" style="margin-top:4px">${esc(t('awaitingVerification'))}</div>` : ''}`
                    : (f.status === 'pending'
                      ? `<button type="button" class="btn btn-sm btn-primary" data-submit-receipt="live:${esc(f.id)}">${esc(feeReceiptSubmitted(f) ? t('updateReceipt') : t('submitReceipt'))}</button>`
                      : `<span class="small muted">${esc(t('readOnly'))}</span>`)}</td>
                </tr>`).join('') : `<tr><td colspan="6" class="muted">${esc(t('noMatches'))}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    // Mock fallback
    const m = ms();
    const list = isAdmin ? m.data.fees : m.data.fees.filter((f) => f.isMine);
    const currency = 'PKR';
    const expectedMinor = list.reduce((s, f) => s + (f.amount * 100), 0);
    const collectedMinor = list.filter((f) => f.status === 'paid').reduce((s, f) => s + (f.amount * 100), 0);
    const pendingMinor = list.filter((f) => f.status === 'pending').reduce((s, f) => s + (f.amount * 100), 0);
    return `
      <div class="page-header"><div><h1 class="page-title">${esc(t('feesTitle'))}</h1><p class="page-subtitle">${esc(isAdmin ? t('feesSub') : t('studentFeesSub'))}</p></div></div>
      <section class="kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">
        <div class="card kpi-card"><div class="kpi-top">${esc(t('expectedTotal'))}</div><div class="kpi-value"><bdi dir="ltr">${esc(DB.formatMoney(expectedMinor, currency, state.lang))}</bdi></div><div class="kpi-meta">${esc(t('totalRecords'))}: ${list.length}</div></div>
        <div class="card kpi-card"><div class="kpi-top">${esc(t('collected'))}</div><div class="kpi-value"><bdi dir="ltr">${esc(DB.formatMoney(collectedMinor, currency, state.lang))}</bdi></div><div class="kpi-meta">${esc(t('verifiedReceipts'))}</div></div>
        <div class="card kpi-card"><div class="kpi-top">${esc(t('pendingTotal'))}</div><div class="kpi-value"><bdi dir="ltr">${esc(DB.formatMoney(pendingMinor, currency, state.lang))}</bdi></div><div class="kpi-meta">${esc(t('awaitingConfirm'))}</div></div>
        <div class="card kpi-card fees-extra-kpi"><div class="kpi-top">${esc(t('totalRecords'))}</div><div class="kpi-value">${list.length}</div><div class="kpi-meta">${esc(tr.students)}</div></div>
      </section>
      <div class="card" style="overflow:hidden">
        <div class="swipe-hint">${esc(t('swipeHint'))}</div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>${esc(tr.student)}</th><th>${esc(t('itemCol'))}</th><th>${esc(t('methodCol'))}</th><th>${esc(t('amountCol'))}</th><th>${esc(t('status'))}</th><th>${esc(t('actionCol'))}</th></tr></thead>
            <tbody>
              ${list.length ? list.map((f) => `<tr>
                <td style="font-weight:600">${esc(f.student)}</td>
                <td>${esc(f.item)}<div class="small muted">${esc(f.date)}</div></td>
                <td><span class="tag">${esc(feeMethodLabel(f.method))}</span>${feeReceiptDetail(f)}</td>
                <td class="mono"><bdi dir="ltr">${esc(DB.formatMoney(f.amount * 100, currency, state.lang))}</bdi></td>
                <td><span class="tag ${f.status === 'paid' ? 'tag-success' : 'tag-amber'}">${esc(f.status === 'paid' ? t('paid') : t('pending'))}</span></td>
                <td>${isAdmin
                  ? `<button type="button" class="btn btn-sm ${f.status === 'paid' ? 'btn-secondary' : 'btn-primary'}" data-toggle-fee="${f.id}">${esc(f.status === 'paid' ? t('markPending') : t('verifyPaid'))}</button>${f.status !== 'paid' ? ` <a class="btn btn-secondary btn-sm" href="${esc(feeReminderUrl(f.student, f.item, DB.formatMoney(f.amount * 100, currency, state.lang)))}" target="_blank" rel="noopener noreferrer">${esc(t('whatsappFeeReminder'))}</a>` : ''}${f.status !== 'paid' && feeReceiptSubmitted(f) ? `<div class="small muted" style="margin-top:4px">${esc(t('awaitingVerification'))}</div>` : ''}`
                  : (f.isMine && f.status === 'pending'
                    ? `<button type="button" class="btn btn-sm btn-primary" data-submit-receipt="mock:${esc(f.id)}">${esc(feeReceiptSubmitted(f) ? t('updateReceipt') : t('submitReceipt'))}</button>`
                    : `<span class="small muted">${esc(t('readOnly'))}</span>`)}</td>
              </tr>`).join('') : `<tr><td colspan="6" class="muted">${esc(t('noMatches'))}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderCertificates() {
    if (isLiveAuthed() && activeOrg()) {
      const tz = activeOrg().timezone || 'UTC';
      const list = effectiveRole() === 'student'
        ? live.slice.certificates.filter((c) => c.user_id === live.session.user.id)
        : live.slice.certificates;
      return `
        <div class="page-header">
          <div><h1 class="page-title">${esc(t('certTitle'))} <span class="tag tag-success">${esc(t('liveSliceBadge'))}</span></h1><p class="page-subtitle">${esc(t('liveCertSub'))}</p></div>
          <div class="header-actions">
            <button type="button" class="btn btn-secondary" data-open-verify="">${esc(t('openVerifyLink'))}</button>
            ${can.issueCert() ? `<button type="button" class="btn btn-primary" data-open-modal="cert-modal">+ ${esc(t('issueCertTitle'))}</button>` : ''}
          </div>
        </div>
        ${!list.length ? `<div class="card card-pad muted">${esc(t('noMatches'))}</div>` : `
        <div class="course-grid">
          ${list.map((cert) => {
            const qr = renderRealQR(cert.verify_id);
            return `<article class="cert-card">
              <div class="cert-top">
                <div><div class="tag ${cert.revoked_at ? 'tag-danger' : 'tag-success'}">${esc(cert.revoked_at ? t('verifyRevoked') : t('liveVerifyBadge'))}</div><div class="small muted mt-1">${esc(activeOrg().name)}</div></div>
                <div style="text-align:center"><div class="qr-box" title="${esc(qr.url)}">${qr.svg}</div><div class="small muted" style="font-size:10.5px;margin-top:3px"><button type="button" class="btn btn-secondary btn-sm" style="margin-top:3px" data-open-verify="${esc(cert.verify_id)}">${esc(t('openVerifyLink'))}</button></div></div>
              </div>
              <div><div class="small muted">${esc(t('awardedTo'))}</div><h2 class="cert-title">${esc(cert.holder_name)}</h2><div class="secondary mt-1">${esc(t('forCompleting'))} <strong>${esc(cert.course_title)}</strong></div></div>
              <div class="divider"></div>
              <div class="row-between small muted" style="flex-wrap:wrap;gap:6px"><span>${esc(t('instructorLabel'))}: <strong>${esc(cert.instructor_name || '—')}</strong></span><span class="mono"><bdi dir="ltr">${esc(cert.verify_id)} · ${esc(DB.formatUtcInTz(cert.issued_at, tz, state.lang))}</bdi></span></div>
            </article>`;
          }).join('')}
        </div>`}
      `;
    }

    // Mock fallback
    const mc = modeCfg();
    const m = ms();
    const list = effectiveRole() === 'student' ? m.data.certificates.filter((c) => c.isMine) : m.data.certificates;
    return `
      <div class="page-header">
        <div><h1 class="page-title">${esc(t('certTitle'))}</h1><p class="page-subtitle">${esc(t('certSub'))}</p></div>
        <div class="header-actions">
          <button type="button" class="btn btn-secondary" data-open-verify="">${esc(t('openVerifyLink'))}</button>
          ${can.issueCert() ? `<button type="button" class="btn btn-primary" id="issue-cert-btn">${esc(t('issueCert'))}</button>` : ''}
        </div>
      </div>
      ${!list.length ? `<div class="card card-pad muted">${esc(t('noMatches'))}</div>` : `
      <div class="course-grid">
        ${list.map((cert) => {
          const qr = renderRealQR(cert.id);
          return `<article class="cert-card">
            <div class="cert-top">
              <div><div class="tag tag-teal">${esc(t('prismVerified'))}</div><div class="small muted mt-1">${esc(state.lang === 'ur' ? mc.urduOrg : mc.orgName)}</div></div>
              <div style="text-align:center"><div class="qr-box" title="${esc(qr.url)}">${qr.svg}</div><div class="small muted" style="font-size:10.5px;margin-top:3px">${esc(t('scanLabel'))}</div></div>
            </div>
            <div><div class="small muted">${esc(t('awardedTo'))}</div><h2 class="cert-title">${esc(cert.learner)}</h2><div class="secondary mt-1">${esc(t('forCompleting'))} <strong>${esc(cert.course)}</strong></div></div>
            <div class="divider"></div>
            <div class="row-between small muted" style="flex-wrap:wrap;gap:6px"><span>${esc(t('instructorLabel'))}: <strong>${esc(cert.instructor)}</strong></span><span class="mono"><bdi dir="ltr">${esc(cert.id)} · ${esc(cert.issued)}</bdi></span></div>
          </article>`;
        }).join('')}
      </div>`}
    `;
  }

  /* Member management (owner/admin): live via SECURITY DEFINER RPCs,
     mock simulates on ms().data.members / invitations. */
  function clearMemberManagement(keepBulk = false) {
    if (!keepBulk && !bulkInvite.running) { bulkInvite.text = ''; bulkInvite.results = null; bulkInvite.skipped = 0; }
    live.orgMembers = null;
    live.orgInvitations = null;
    live.membersLoading = false;
    live.membersError = false;
    live.membersOrgId = null;
  }

  function ensureMemberManagement(force = false) {
    if (!isLiveAuthed() || !activeOrg() || !can.manageMembers()) return;
    if (live.membersLoading) return;
    if (live.orgMembers && live.membersOrgId === activeOrg().id && !force) return;
    const orgId = activeOrg().id;
    live.membersLoading = true;
    Promise.all([DB.listOrgMembers(orgId), DB.listOrgInvitations(orgId)])
      .then(([members, invitations]) => {
        if (!activeOrg() || activeOrg().id !== orgId) return;
        live.orgMembers = members || [];
        live.orgInvitations = invitations || [];
        live.membersOrgId = orgId;
        live.membersError = false;
      })
      .catch(() => { live.membersError = true; live.membersOrgId = orgId; })
      .finally(() => {
        live.membersLoading = false;
        if (['settings', 'people'].includes(state.view)) renderMain();
      });
  }

  function memberRoleLabel(role) {
    return t({ owner: 'roleOwner', admin: 'roleAdmin', teacher: 'roleTeacher', student: 'roleStudent', parent: 'roleParent' }[role] || 'roleStudent');
  }

  function memberStatusLabel(status) {
    return t({ active: 'statusActive', suspended: 'statusSuspended', pending: 'statusPending' }[status] || 'statusActive');
  }

  /* Bulk invite: paste comma / newline / CSV emails, preview
     valid/invalid/duplicate, then invite sequentially via inviteMember. */
  function parseBulkEmails(text, memberEmails, invitedEmails) {
    const valid = [];
    const invalid = [];
    const duplicates = [];
    const seen = new Set();
    const members = new Set((memberEmails || []).map((e) => String(e || '').trim().toLowerCase()));
    const invited = new Set((invitedEmails || []).map((e) => String(e || '').trim().toLowerCase()));
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    String(text || '').split(/\r?\n/).forEach((line) => {
      const cells = line.split(/[,;\t]+/);
      cells.forEach((cell) => {
        const parts = cell.trim().split(/\s+/).filter(Boolean);
        const candidates = parts.filter((p) => p.includes('@'));
        // CSV name cells / headers (no @, alongside other cells) are ignored;
        // a lone non-email token counts as invalid so typos are visible.
        const tokens = candidates.length ? candidates : (cells.length === 1 ? parts : []);
        tokens.forEach((raw) => {
          const email = raw.replace(/^["'<(\[]+|["'>)\].]+$/g, '').trim().toLowerCase();
          if (!email) return;
          if (!emailRe.test(email)) { invalid.push(email); return; }
          if (seen.has(email)) { duplicates.push({ email, reason: 'bulkDuplicateInList' }); return; }
          seen.add(email);
          if (members.has(email)) { duplicates.push({ email, reason: 'bulkAlreadyMember' }); return; }
          if (invited.has(email)) { duplicates.push({ email, reason: 'bulkAlreadyInvited' }); return; }
          valid.push(email);
        });
      });
    });
    return { valid, invalid, duplicates };
  }

  function currentBulkExisting() {
    if (isLiveAuthed() && activeOrg()) {
      return {
        memberEmails: (live.orgMembers || []).map((mb) => mb.email),
        invitedEmails: (live.orgInvitations || []).map((i) => i.email),
      };
    }
    return {
      memberEmails: (ms().data.members || []).map((mb) => mb.email),
      invitedEmails: (ms().data.invitations || []).map((i) => i.email),
    };
  }

  function bulkPreviewHtml(parsed) {
    const total = parsed.valid.length + parsed.invalid.length + parsed.duplicates.length;
    if (!total) return `<span class="muted">${esc(t('bulkPreviewEmpty'))}</span>`;
    const tooMany = parsed.valid.length > BULK_INVITE_MAX;
    const bad = [
      ...parsed.invalid.map((email) => `${email} (${t('bulkInvalidEmail')})`),
      ...parsed.duplicates.map((d) => `${d.email} (${t(d.reason)})`),
    ];
    return `
      <span class="tag tag-success">${esc(t('bulkValidCount').replace('{n}', parsed.valid.length))}</span>
      ${parsed.invalid.length ? `<span class="tag tag-danger">${esc(t('bulkInvalidCount').replace('{n}', parsed.invalid.length))}</span>` : ''}
      ${parsed.duplicates.length ? `<span class="tag tag-amber">${esc(t('bulkDuplicateCount').replace('{n}', parsed.duplicates.length))}</span>` : ''}
      ${tooMany ? `<div class="small" style="color:var(--danger,#b91c1c);margin-top:6px">${esc(t('bulkTooMany').replace('{max}', BULK_INVITE_MAX))}</div>` : ''}
      ${bad.length ? `<div class="small muted mono" style="margin-top:6px;word-break:break-all" dir="ltr">${esc(bad.slice(0, 20).join(' · '))}${bad.length > 20 ? ' …' : ''}</div>` : ''}`;
  }

  function bulkResultsHtml() {
    if (bulkInvite.running) {
      const pct = bulkInvite.total ? Math.round((bulkInvite.done / bulkInvite.total) * 100) : 0;
      return `<div role="status" class="small" style="margin-top:10px">${esc(t('bulkInviting').replace('{done}', bulkInvite.done).replace('{total}', bulkInvite.total))}</div>
        <div style="height:8px;border-radius:99px;background:var(--border,#e5e7eb);overflow:hidden;margin-top:6px"><div style="height:100%;width:${pct}%;background:var(--primary,#0f766e);transition:width .2s"></div></div>
        ${bulkResultRowsHtml()}`;
    }
    if (!bulkInvite.results) return '';
    const ok = bulkInvite.results.filter((r) => r.status !== 'failed').length;
    const failed = bulkInvite.results.length - ok;
    return `<div class="small" style="margin-top:10px" role="status"><strong>${esc(t('bulkDoneSummary')
        .replace('{ok}', ok).replace('{failed}', failed).replace('{skipped}', bulkInvite.skipped))}</strong>
        ${failed ? `<div class="muted" style="margin-top:2px">${esc(t('bulkFailedKept'))}</div>` : ''}</div>
      ${bulkResultRowsHtml()}
      <button type="button" class="btn btn-secondary btn-sm" style="margin-top:8px" data-bulk-clear>${esc(t('bulkClearResults'))}</button>`;
  }

  function bulkResultRowsHtml() {
    if (!bulkInvite.results || !bulkInvite.results.length) return '';
    const label = { added: 'bulkStatusAdded', invited: 'bulkStatusInvited', already_member: 'bulkStatusAlready', failed: 'bulkStatusFailed' };
    return `<div class="table-wrap" style="margin-top:8px;max-height:260px;overflow:auto"><table>
      <tbody>${bulkInvite.results.map((r) => `<tr>
        <td class="mono small"><bdi dir="ltr">${esc(r.email)}</bdi></td>
        <td><span class="tag ${r.status === 'failed' ? 'tag-danger' : 'tag-success'}">${esc(t(label[r.status] || 'bulkStatusInvited'))}</span></td>
        <td class="small muted">${esc(r.error || '')}</td>
      </tr>`).join('')}</tbody></table></div>`;
  }

  function renderBulkInvite() {
    const { memberEmails, invitedEmails } = currentBulkExisting();
    const parsed = parseBulkEmails(bulkInvite.text, memberEmails, invitedEmails);
    const disabled = bulkInvite.running || !parsed.valid.length || parsed.valid.length > BULK_INVITE_MAX;
    const roleOpts = ['student', 'teacher', 'admin', 'parent'].map((r) =>
      `<option value="${r}" ${bulkInvite.role === r ? 'selected' : ''}>${esc(memberRoleLabel(r))}</option>`).join('');
    return `
      <div class="card-pad" style="border-top:1px solid var(--border,#e5e7eb)">
        <h3 style="margin:0 0 4px;font-size:14px">${esc(t('bulkInviteTitle'))}</h3>
        <p class="small muted" style="margin:0 0 10px">${esc(t('bulkInviteDesc'))}</p>
        <label class="field-label" for="bulk-invite-text">${esc(t('memberEmail'))}</label>
        <textarea id="bulk-invite-text" class="textarea" rows="4" dir="ltr" ${bulkInvite.running ? 'disabled' : ''}
          placeholder="${esc(t('bulkInvitePlaceholder'))}">${esc(bulkInvite.text)}</textarea>
        <div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:10px">
          <div>
            <label class="field-label" for="bulk-invite-role">${esc(t('roleField'))}</label>
            <select id="bulk-invite-role" class="select" ${bulkInvite.running ? 'disabled' : ''}>${roleOpts}</select>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="bulk-invite-btn" data-bulk-invite ${disabled ? 'disabled' : ''}>${esc(t('bulkInviteBtn'))}</button>
        </div>
        <div id="bulk-invite-preview" class="small" style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap;align-items:center">${bulkPreviewHtml(parsed)}</div>
        <div id="bulk-invite-results">${bulkResultsHtml()}</div>
      </div>`;
  }

  function refreshBulkPreviewDom() {
    const preview = document.getElementById('bulk-invite-preview');
    const btn = document.getElementById('bulk-invite-btn');
    if (!preview && !btn) return;
    const { memberEmails, invitedEmails } = currentBulkExisting();
    const parsed = parseBulkEmails(bulkInvite.text, memberEmails, invitedEmails);
    if (preview) preview.innerHTML = bulkPreviewHtml(parsed);
    if (btn) btn.disabled = bulkInvite.running || !parsed.valid.length || parsed.valid.length > BULK_INVITE_MAX;
  }

  async function runBulkInvite() {
    if (bulkInvite.running || !can.manageMembers()) return;
    const { memberEmails, invitedEmails } = currentBulkExisting();
    const parsed = parseBulkEmails(bulkInvite.text, memberEmails, invitedEmails);
    if (!parsed.valid.length || parsed.valid.length > BULK_INVITE_MAX) return;
    const liveMode = isLiveAuthed() && activeOrg();
    const orgId = liveMode ? activeOrg().id : null;
    bulkInvite.running = true;
    bulkInvite.done = 0;
    bulkInvite.total = parsed.valid.length;
    bulkInvite.results = [];
    bulkInvite.skipped = parsed.invalid.length + parsed.duplicates.length;
    renderMain();
    for (const email of parsed.valid) {
      try {
        if (liveMode) {
          const res = await DB.inviteMember({ orgId, email, role: bulkInvite.role, containerId: null });
          bulkInvite.results.push({ email, status: (res && res.status) || 'invited' });
        } else {
          ms().data.invitations = ms().data.invitations || [];
          ms().data.invitations.push({ id: `inv-bulk-${Date.now()}-${bulkInvite.done}`, email, role: bulkInvite.role, status: 'pending' });
          bulkInvite.results.push({ email, status: 'invited' });
        }
      } catch (err) {
        bulkInvite.results.push({ email, status: 'failed', error: (err && err.message) || 'Error' });
      }
      bulkInvite.done += 1;
      const box = document.getElementById('bulk-invite-results');
      if (box) box.innerHTML = bulkResultsHtml();
    }
    const failed = bulkInvite.results.filter((r) => r.status === 'failed');
    bulkInvite.running = false;
    bulkInvite.text = failed.map((r) => r.email).join('\n');
    const ok = bulkInvite.results.length - failed.length;
    if (liveMode) {
      clearMemberManagement(true);
      await refreshLiveData().catch(() => {});
      ensureMemberManagement(true);
    } else {
      saveState();
    }
    renderMain();
    showToast(t('bulkDoneSummary').replace('{ok}', ok).replace('{failed}', failed.length).replace('{skipped}', bulkInvite.skipped));
  }

  function renderMembersSection() {
    if (!can.manageMembers()) return '';
    const liveMode = isLiveAuthed() && activeOrg();
    if (liveMode) ensureMemberManagement();
    const members = liveMode
      ? (live.orgMembers || []).map((mb) => ({
          id: mb.membership_id || mb.id,
          name: mb.full_name || mb.name || mb.email || '',
          email: mb.email || '',
          role: mb.role,
          status: mb.status || 'active',
          isSelf: Boolean(mb.is_self) || mb.user_id === live.session.user.id,
        }))
      : (ms().data.members || []);
    const invitations = liveMode
      ? (live.orgInvitations || []).map((i) => ({ id: i.invitation_id || i.id, email: i.email, role: i.role, status: 'pending' }))
      : (ms().data.invitations || []);
    const adminCount = members.filter((mb) => mb.status === 'active' && ['owner', 'admin'].includes(mb.role)).length;

    const roleSelect = (mb) => {
      const lastAdminSelf = mb.isSelf && mb.role === 'admin' && adminCount <= 1;
      const disabled = mb.role === 'owner' || lastAdminSelf;
      const opts = ['admin', 'teacher', 'student'].map((r) =>
        `<option value="${r}" ${mb.role === r ? 'selected' : ''}>${esc(memberRoleLabel(r))}</option>`).join('');
      const extra = mb.role === 'owner' || mb.role === 'parent'
        ? `<option value="${esc(mb.role)}" selected disabled>${esc(memberRoleLabel(mb.role))}</option>` : '';
      return `<select class="select" style="min-width:118px" data-member-role="${esc(mb.id)}" ${disabled ? 'disabled' : ''}
        aria-label="${esc(t('memberRole'))}: ${esc(mb.name)}" title="${esc(mb.role === 'owner' ? t('ownerProtected') : lastAdminSelf ? t('lastAdminGuard') : '')}">${extra}${opts}</select>`;
    };

    return `
      <div class="card" style="overflow:hidden;margin-top:16px">
        <div class="card-pad row-between" style="flex-wrap:wrap;gap:8px">
          <div><h2 style="margin:0;font-size:16px">${esc(t('membersTitle'))} ${liveMode ? `<span class="tag tag-success">${esc(t('liveSliceBadge'))}</span>` : ''}</h2>
          <p class="small muted" style="margin:4px 0 0">${esc(t('membersDesc'))}</p></div>
          ${liveMode ? `<button type="button" class="btn btn-primary btn-sm" data-open-modal="invite-modal">${esc(t('inviteBtn'))}</button>` : ''}
        </div>
        ${liveMode && live.membersError ? `<div class="mock-banner" style="margin:0 16px 12px">${esc(t('membersLoadError'))}</div>` : ''}
        ${liveMode && live.membersLoading && !live.orgMembers ? `<div class="card-pad muted" role="status">${esc(t('loadingMembers'))}</div>` : `
        <div class="swipe-hint">${esc(t('swipeHint'))}</div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>${esc(t('memberName'))}</th><th>${esc(t('memberEmail'))}</th><th>${esc(t('memberRole'))}</th><th>${esc(t('memberStatus'))}</th><th>${esc(t('memberActions'))}</th></tr></thead>
            <tbody>
              ${members.length ? members.map((mb) => {
                const lastAdminSelf = mb.isSelf && mb.role === 'admin' && adminCount <= 1;
                const removeDisabled = mb.role === 'owner' || lastAdminSelf;
                return `<tr>
                  <td style="font-weight:600">${esc(mb.name)}${mb.isSelf ? ` <span class="tag tag-teal">${esc(t('youTag'))}</span>` : ''}</td>
                  <td class="mono small"><bdi dir="ltr">${esc(mb.email)}</bdi></td>
                  <td>${roleSelect(mb)}</td>
                  <td><span class="tag ${mb.status === 'active' ? 'tag-success' : 'tag-amber'}">${esc(memberStatusLabel(mb.status))}</span></td>
                  <td><button type="button" class="btn btn-danger btn-sm" data-remove-member="${esc(mb.id)}" ${removeDisabled ? 'disabled' : ''}
                    title="${esc(mb.role === 'owner' ? t('ownerProtected') : lastAdminSelf ? t('lastAdminGuard') : '')}">${esc(t('removeMember'))}</button></td>
                </tr>`;
              }).join('') : `<tr><td colspan="5" class="muted">${esc(t('noMembersYet'))}</td></tr>`}
            </tbody>
          </table>
        </div>
        <div class="card-pad">
          <h3 style="margin:0 0 8px;font-size:14px">${esc(t('pendingInvitations'))}</h3>
          ${invitations.length ? `<div class="table-wrap"><table>
            <thead><tr><th>${esc(t('memberEmail'))}</th><th>${esc(t('memberRole'))}</th><th>${esc(t('memberStatus'))}</th><th>${esc(t('memberActions'))}</th></tr></thead>
            <tbody>${invitations.map((inv) => `<tr>
              <td class="mono small"><bdi dir="ltr">${esc(inv.email)}</bdi></td>
              <td><span class="tag">${esc(memberRoleLabel(inv.role))}</span></td>
              <td><span class="tag tag-amber">${esc(memberStatusLabel('pending'))}</span></td>
              <td><button type="button" class="btn btn-danger btn-sm" data-revoke-invitation="${esc(inv.id)}">${esc(t('revokeInvitation'))}</button></td>
            </tr>`).join('')}</tbody>
          </table></div>` : `<div class="small muted">${esc(t('noPendingInvitations'))}</div>`}
        </div>`}
        ${isSimple() ? `<details class="simple-details">
          <summary>${esc(t('bulkInviteTitle'))}</summary>
          ${renderBulkInvite()}
        </details>` : renderBulkInvite()}
      </div>
    `;
  }

  /* ---------------- TIMETABLE ---------------- */
  function dayName(day) {
    return t(['daySunday', 'dayMonday', 'dayTuesday', 'dayWednesday', 'dayThursday', 'dayFriday', 'daySaturday'][day] || 'dayMonday');
  }

  function clearTimetable() {
    live.timetable = null;
    live.timetableLoading = false;
    live.timetableError = false;
    live.timetableOrgId = null;
  }

  function ensureTimetable(force = false) {
    if (!isLiveAuthed() || !activeOrg()) return;
    if (live.timetableLoading) return;
    if (live.timetable && live.timetableOrgId === activeOrg().id && !force) return;
    const orgId = activeOrg().id;
    live.timetableLoading = true;
    DB.listTimetableEntries(orgId)
      .then((rows) => {
        if (!activeOrg() || activeOrg().id !== orgId) return;
        live.timetable = rows || [];
        live.timetableOrgId = orgId;
        live.timetableError = false;
      })
      .catch(() => { live.timetableError = true; live.timetableOrgId = orgId; })
      .finally(() => {
        live.timetableLoading = false;
        if (state.view === 'timetable') renderMain();
      });
  }

  function renderTimetable() {
    const liveMode = isLiveAuthed() && activeOrg();
    if (liveMode) ensureTimetable();
    const tz = liveMode ? (activeOrg().timezone || DB.detectTimezone()) : DB.detectTimezone();
    const today = DB.weekdayInTimezone(tz);
    const courseTitle = {};
    getActiveCoursesList().forEach((c) => { courseTitle[c.id] = c.title; });
    const raw = liveMode ? (live.timetable || []) : (ms().data.timetable || []);
    const entries = raw.map((e) => liveMode ? {
      id: e.id,
      course: courseTitle[e.container_id] || '',
      title: e.title || '',
      day: Number(e.day_of_week),
      start: String(e.start_time || '').slice(0, 5),
      end: String(e.end_time || '').slice(0, 5),
      room: e.room || '',
      teacher: e.teacher_name || '',
    } : {
      id: e.id,
      course: courseTitle[e.containerId] || '',
      title: e.title || '',
      day: Number(e.dayOfWeek),
      start: e.startTime || '',
      end: e.endTime || '',
      room: e.room || '',
      teacher: e.teacherName || '',
    }).sort((a, b) => (a.day - b.day) || a.start.localeCompare(b.start));
    const staff = can.manageTimetable();
    const dayCard = (day) => {
      const rows = entries.filter((e) => e.day === day);
      const isToday = day === today;
      return `<div class="card card-pad stack" style="gap:8px;${isToday ? 'border-color:var(--primary);box-shadow:0 0 0 1px var(--primary)' : ''}" data-timetable-day="${day}" ${isToday ? 'data-timetable-today="true"' : ''}>
        <div class="row-between"><strong>${esc(dayName(day))}</strong>${isToday ? `<span class="tag tag-teal">${esc(t('todayTag'))}</span>` : ''}</div>
        ${rows.length ? rows.map((e) => `<div style="border-top:1px solid var(--border);padding-top:8px">
          <div class="mono small"><bdi dir="ltr">${esc(DB.formatTimeOfDay(e.start, state.lang))} – ${esc(DB.formatTimeOfDay(e.end, state.lang))}</bdi></div>
          <div style="font-weight:600;font-size:13.5px">${esc(e.title || e.course || t('timetable'))}</div>
          ${e.title && e.course ? `<div class="small muted">${esc(e.course)}</div>` : ''}
          ${e.teacher ? `<div class="small muted">${esc(e.teacher)}</div>` : ''}
          ${e.room ? `<div class="small muted">${esc(e.room)}</div>` : ''}
          ${staff ? `<button type="button" class="btn btn-danger btn-sm" style="margin-top:6px" data-delete-timetable="${esc(e.id)}">${esc(t('deleteTimetableEntry'))}</button>` : ''}
        </div>`).join('') : `<div class="small muted">${esc(t('noTimetableDay'))}</div>`}
      </div>`;
    };
    return `<section class="stack">
      <div class="row-between" style="flex-wrap:wrap;gap:10px">
        <div>
          <h1 class="page-title">${esc(t('timetableTitle'))} ${liveMode ? `<span class="tag tag-success">${esc(t('liveSliceBadge'))}</span>` : ''}</h1>
          <p class="page-subtitle">${esc(t('timetableDesc'))} (<span class="mono"><bdi dir="ltr">${esc(tz)}</bdi></span>).</p>
        </div>
        ${staff ? `<button type="button" class="btn btn-primary" data-open-modal="timetable-modal">${esc(t('addTimetableEntry'))}</button>` : ''}
      </div>
      ${liveMode && live.timetableError ? `<div class="mock-banner">${esc(t('timetableLoadError'))}</div>` : ''}
      ${liveMode && live.timetableLoading && !live.timetable ? `<div class="card card-pad muted" role="status">${esc(t('loadingTimetable'))}</div>` : `
      ${!entries.length ? `<div class="card card-pad muted">${esc(t('noTimetableEntries'))}</div>` : ''}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;align-items:start">
        ${[1, 2, 3, 4, 5, 6, 0].map(dayCard).join('')}
      </div>`}
    </section>`;
  }

  /* ---------------- REPORTS ---------------- */
  function ensureReportQuizAttempts() {
    const org = activeOrg();
    if (!org || live.reportQuizLoading) return;
    if (live.reportQuizOrgId === org.id && (live.reportQuizAttempts || live.reportQuizError)) return;
    live.reportQuizLoading = true;
    DB.listOrgQuizAttempts(org.id)
      .then((rows) => { live.reportQuizAttempts = rows || []; live.reportQuizOrgId = org.id; live.reportQuizError = false; })
      .catch(() => { live.reportQuizAttempts = []; live.reportQuizOrgId = org.id; live.reportQuizError = true; })
      .finally(() => { live.reportQuizLoading = false; if (state.view === 'reports') renderMain(); });
  }

  function pct(done, total) { return total ? Math.round((done / total) * 100) : null; }
  function avg(nums) { return nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : null; }

  function computeReportRows() {
    const role = effectiveRole();
    if (isLiveAuthed() && activeOrg()) {
      ensureReportQuizAttempts();
      const uid = live.session.user.id;
      const totalLessons = live.slice.lessons.length;
      const totalAssign = live.slice.assignments.length;
      const maxByAssign = {};
      live.slice.assignments.forEach((a) => { maxByAssign[a.id] = a.max_score || 100; });
      let students = live.members.filter((mb) => mb.role === 'student');
      if (role === 'student') students = students.filter((mb) => mb.user_id === uid);
      if (!students.length && role === 'student') {
        students = [{ user_id: uid, full_name: (live.profile && live.profile.full_name) || live.session.user.email, email: live.session.user.email }];
      }
      return students.map((mb) => {
        const id = mb.user_id;
        const done = live.slice.progress.filter((p) => p.user_id === id && p.completed).length;
        const subs = live.slice.submissions.filter((s) => s.user_id === id);
        const graded = subs.filter((s) => s.status === 'graded' && s.score !== null && s.score !== undefined);
        const scores = graded.map((s) => Math.round((Number(s.score) / (maxByAssign[s.assignment_id] || 100)) * 100));
        const attempts = (live.reportQuizAttempts || []).filter((a) => a.user_id === id);
        const qScores = attempts.map((a) => Number(a.score_percent) || 0);
        const att = live.slice.attendance.filter((a) => a.user_id === id);
        const attOk = att.filter((a) => a.status === 'present' || a.status === 'late').length;
        const fees = live.slice.fees.filter((f) => f.user_id === id);
        return {
          name: mb.full_name || mb.email || String(id).slice(0, 8),
          lessonsPct: pct(done, totalLessons), lessonsDone: done, lessonsTotal: totalLessons,
          submitted: subs.length, assignmentsTotal: totalAssign, graded: graded.length, avgScore: avg(scores),
          quizAttempts: attempts.length, quizBest: qScores.length ? Math.max(...qScores) : null, quizAvg: avg(qScores),
          attendancePct: pct(attOk, att.length),
          feesPaid: fees.filter((f) => f.status === 'paid').length,
          feesPending: fees.filter((f) => f.status !== 'paid').length,
        };
      });
    }
    // Mock from seeds
    const d = ms().data;
    const names = new Set();
    (d.attendance || []).forEach((a) => names.add(a.name));
    (d.assignments || []).forEach((a) => names.add(a.student));
    (d.members || []).filter((m) => m.role === 'student').forEach((m) => names.add(m.name));
    let list = [...names];
    const myName = (window.PRISM_ROLES.find((r) => r.id === 'student') || {}).user;
    if (role === 'student') list = list.filter((n) => n === myName);
    const allLessons = (d.courses || []).flatMap((c) => c.lessons || []);
    const myDone = allLessons.filter((l) => l.completed).length;
    const quizAttempts = Object.values(d.quizzes || {}).flatMap((qs) => (qs || []).flatMap((q) => q.attempts || []));
    return list.map((name) => {
      const isMine = name === myName;
      const subs = (d.assignments || []).filter((a) => a.student === name);
      const graded = subs.filter((a) => a.status === 'graded' && a.score !== null);
      const scores = graded.map((a) => Math.round((a.score / (a.maxScore || 100)) * 100));
      const attempts = quizAttempts.filter((a) => a.author === name);
      const qScores = attempts.map((a) => Number(a.scorePercent) || 0);
      const att = (d.attendance || []).find((a) => a.name === name);
      const fees = (d.fees || []).filter((f) => f.student === name);
      return {
        name,
        lessonsPct: isMine ? pct(myDone, allLessons.length) : null,
        lessonsDone: isMine ? myDone : null, lessonsTotal: allLessons.length,
        submitted: subs.length, assignmentsTotal: null, graded: graded.length, avgScore: avg(scores),
        quizAttempts: attempts.length, quizBest: qScores.length ? Math.max(...qScores) : null, quizAvg: avg(qScores),
        attendancePct: att ? att.rate : null,
        feesPaid: fees.filter((f) => f.status === 'paid').length,
        feesPending: fees.filter((f) => f.status !== 'paid').length,
      };
    });
  }

  function reportCsv(rows) {
    const head = ['Student', 'Lessons %', 'Lessons done', 'Lessons total', 'Assignments submitted', 'Assignments graded', 'Avg score %', 'Quiz attempts', 'Quiz best %', 'Quiz avg %', 'Attendance %', 'Fees paid', 'Fees pending'];
    const cell = (v) => {
      let s = String(v === null || v === undefined ? '' : v);
      // CSV formula-injection guard: a name starting with = + - @ (or tab/CR
      // before one) would execute as a formula in Excel/Sheets.
      if (/^[\t\r]*[=+\-@]/.test(s)) s = "'" + s;
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = rows.map((r) => [r.name, r.lessonsPct, r.lessonsDone, r.lessonsTotal, r.submitted, r.graded, r.avgScore, r.quizAttempts, r.quizBest, r.quizAvg, r.attendancePct, r.feesPaid, r.feesPending].map(cell).join(','));
    return [head.join(','), ...lines].join('\n');
  }

  function renderReports() {
    const role = effectiveRole();
    const rows = computeReportRows();
    const dash = (v, suffix) => (v === null || v === undefined ? '—' : v + (suffix || ''));
    const body = rows.length ? rows.map((r) => `<tr>
      <td><strong>${esc(r.name)}</strong></td>
      <td class="mono">${dash(r.lessonsPct, '%')}${r.lessonsDone !== null && r.lessonsDone !== undefined ? ` <span class="muted small">(${r.lessonsDone}/${r.lessonsTotal})</span>` : ''}</td>
      <td class="mono">${r.submitted}${r.assignmentsTotal !== null && r.assignmentsTotal !== undefined ? '/' + r.assignmentsTotal : ''} ${esc(t('submittedWord'))} · ${r.graded} ${esc(t('gradedWord'))}</td>
      <td class="mono">${dash(r.avgScore, '%')}</td>
      <td class="mono">${r.quizAttempts ? `${r.quizBest}% / ${r.quizAvg}% <span class="muted small">(${r.quizAttempts} ${esc(t('attemptsWord'))})</span>` : '—'}</td>
      <td class="mono">${dash(r.attendancePct, '%')}</td>
      <td class="mono">${r.feesPaid} / ${r.feesPending}</td>
    </tr>`).join('') : `<tr><td colspan="7" class="muted">${esc(t('reportEmpty'))}</td></tr>`;
    return `<section class="stack print-area">
      <div class="row-between" style="flex-wrap:wrap;gap:10px">
        <div>
          <h1 class="page-title">${esc(role === 'student' ? t('myReportTitle') : t('reportsTitle'))}</h1>
          <p class="page-subtitle">${esc(t('reportsDesc'))}</p>
        </div>
        <div class="row no-print" style="gap:8px">
          <button type="button" class="btn btn-secondary" id="btn-report-csv">${esc(t('exportCsv'))}</button>
          <button type="button" class="btn btn-primary" id="btn-report-print">${esc(t('printReport'))}</button>
        </div>
      </div>
      ${isLiveAuthed() && live.reportQuizLoading ? `<div class="preview-notice no-print">${esc(t('reportLoadingQuiz'))}</div>` : ''}
      ${isLiveAuthed() && live.reportQuizError ? `<div class="preview-notice no-print">${esc(t('reportQuizError'))}</div>` : ''}
      <div class="card table-wrap">
        <table class="data-table">
          <thead><tr>
            <th>${esc(t('reportStudent'))}</th><th>${esc(t('reportLessons'))}</th>
            <th>${esc(t('reportAssignments'))}</th><th>${esc(t('reportAvgScore'))}</th>
            <th>${esc(t('reportQuizzes'))}</th><th>${esc(t('reportAttendance'))}</th>
            <th>${esc(t('reportFees'))}</th>
          </tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
    </section>`;
  }

  function renderPeople() {
    const tr = terms();
    const liveMode = isLiveAuthed() && activeOrg();
    const header = `
      <div class="page-header">
        <div>
          <h1 class="page-title">${esc(tr.students)}</h1>
          <p class="page-subtitle">${esc(can.manageMembers() ? t('peopleDesc') : t('peopleReadOnlyDesc'))}</p>
        </div>
        <div class="header-actions">
          ${liveMode && can.manageMembers() ? `<button type="button" class="btn btn-primary" data-open-modal="invite-modal">${esc(t('inviteStudents'))}</button>` : ''}
        </div>
      </div>`;

    if (can.manageMembers()) return `${header}${renderMembersSection()}`;

    const people = liveMode
      ? (live.members || []).map((mb) => ({
          name: mb.full_name || mb.email || '',
          role: mb.role,
          status: mb.status || 'active',
        }))
      : (ms().data.members || []).map((mb) => ({
          name: mb.name || mb.email || '',
          role: mb.role,
          status: mb.status || 'active',
        }));

    return `${header}
      <section class="card" style="overflow:hidden">
        ${people.length ? people.map((person) => `
          <div class="switch-row">
            <div class="row" style="gap:10px;min-width:0">
              <span class="avatar" aria-hidden="true">${esc(String(person.name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase())}</span>
              <div style="min-width:0">
                <div style="font-weight:600;font-size:13.5px">${esc(person.name)}</div>
                <div class="small muted">${esc(memberRoleLabel(person.role))}</div>
              </div>
            </div>
            <span class="tag ${person.status === 'active' ? 'tag-success' : 'tag-amber'}">${esc(memberStatusLabel(person.status))}</span>
          </div>`).join('')
        : `<div class="card-pad muted">${esc(t('noMembersYet'))}</div>`}
      </section>`;
  }

  function renderMore() {
    const tr = terms();
    const mods = effectiveModules();
    const features = [
      { id: 'assignments', icon: 'assignments', title: tr.assignments, desc: t('featureAssignmentsDesc'), show: true },
      { id: 'community', icon: 'community', title: t('community'), desc: t('featureCommunityDesc'), show: mods.community },
      { id: 'attendance', icon: 'attendance', title: t('attendance'), desc: t('openAttendanceDesc'), show: mods.attendance },
      { id: 'fees', icon: 'fees', title: t('fees'), desc: t('openFeesDesc'), show: mods.fees && can.viewFees() },
      { id: 'certificates', icon: 'certificates', title: t('certificates'), desc: t('featureCertificatesDesc'), show: mods.certificates },
      { id: 'timetable', icon: 'timetable', title: t('timetable'), desc: t('featureTimetableDesc'), show: mods.timetable !== false },
      { id: 'reports', icon: 'reports', title: t('reports'), desc: t('featureReportsDesc'), show: true },
      { id: 'people', icon: 'people', title: tr.students, desc: t('peopleDesc'), show: true },
      { id: 'settings', icon: 'settings', title: t('settings'), desc: t('featureSettingsDesc'), show: can.manageSettings() },
    ].filter((f) => f.show);

    const demoControls = isLiveAuthed() ? '' : `
      <details class="card card-pad simple-details" style="margin-top:16px">
        <summary>${esc(t('demoControls'))}</summary>
        <p class="small muted" style="margin:8px 0 12px">${esc(t('demoControlsDesc'))}</p>
        <div class="mode-strip" style="margin:0">
          ${Object.values(window.PRISM_MODES).map((md) => `<button type="button" class="mode-chip ${state.mode === md.id ? 'active' : ''}" data-mode="${md.id}">${esc(state.lang === 'ur' ? md.urduShort : md.shortLabel)}</button>`).join('')}
        </div>
        <div class="mode-strip" style="margin:10px 0 0">
          ${window.PRISM_ROLES.map((r) => `<button type="button" class="mode-chip ${state.role === r.id ? 'active' : ''}" data-role="${r.id}">${esc(state.lang === 'ur' ? r.urdu : r.label)}</button>`).join('')}
        </div>
      </details>`;

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">${esc(t('moreTitle'))}</h1>
          <p class="page-subtitle">${esc(t('moreDesc'))}</p>
        </div>
        <div class="header-actions">
          ${isLiveAuthed() && can.manageSettings() ? `<button type="button" class="btn btn-secondary" data-open-modal="org-modal">${esc(t('createOrgBtn'))}</button>` : ''}
          <button type="button" class="btn ${isSimple() ? 'btn-primary' : 'btn-secondary'}" data-ui-mode-toggle>${esc(isSimple() ? t('allFeatures') : t('simpleMode'))}</button>
        </div>
      </div>

      <section class="simple-action-grid">
        ${features.map((f) => `
          <button type="button" class="simple-action-card" data-view="${f.id}">
            <span class="simple-action-icon" aria-hidden="true">${ICONS[f.icon]}</span>
            <strong>${esc(f.title)}</strong>
            <span>${esc(f.desc)}</span>
          </button>`).join('')}
      </section>
      ${demoControls}
    `;
  }

  function renderSettings() {
    if (!can.manageSettings()) return renderRestricted();
    const mc = modeCfg();
    const mods = effectiveModules();
    const toggles = [
      { key: 'community', title: t('modCommunity'), desc: t('modCommunityDesc') },
      { key: 'attendance', title: t('modAttendance'), desc: t('modAttendanceDesc') },
      { key: 'fees', title: t('modFees'), desc: t('modFeesDesc') },
      { key: 'certificates', title: t('modCertificates'), desc: t('modCertificatesDesc') },
      { key: 'gamification', title: t('modGamification'), desc: t('modGamificationDesc') },
      { key: 'aiTutor', title: t('modAiTutor'), desc: t('modAiTutorDesc') },
      { key: 'timetable', title: t('modTimetable'), desc: t('modTimetableDesc') },
      { key: 'payments_mor', title: t('modRegionalPaymentsMoR'), desc: t('modRegionalPaymentsMoRDesc') },
      { key: 'regional_jazzcash', title: t('modRegionalJazzCash'), desc: t('modRegionalJazzCashDesc') },
      { key: 'regional_easypaisa', title: t('modRegionalEasyPaisa'), desc: t('modRegionalEasyPaisaDesc') },
      { key: 'regional_raast', title: t('modRegionalRaast'), desc: t('modRegionalRaastDesc') },
      { key: 'regional_whatsapp', title: t('modRegionalWhatsApp'), desc: t('modRegionalWhatsAppDesc') },
    ];

    return `
      <div class="page-header">
        <div><h1 class="page-title">${esc(t('moduleControl'))}</h1><p class="page-subtitle">${esc(t('moduleControlDesc'))}</p></div>
        ${isSimple() ? '' : `<div class="header-actions">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-export-data">${esc(t('exportMyData'))}</button>
          ${isLiveAuthed()
            ? `<button type="button" class="btn btn-danger btn-sm" id="btn-delete-data">${esc(t('requestDeleteData'))}</button>`
            : `<button type="button" class="btn btn-danger btn-sm" id="reset-demo-btn">${esc(t('resetDemo'))}</button>`}
        </div>`}
      </div>

      <div class="section-grid">
        <div class="card" style="overflow:hidden">
          <div class="card-pad" style="padding-bottom:4px"><h2 style="margin:0;font-size:16px">${esc(t('featuresOnOff'))}</h2></div>
          ${toggles.map((tg) => `<div class="switch-row">
            <div><div style="font-weight:600;font-size:13.5px">${esc(tg.title)}</div><div class="small muted">${esc(tg.desc)}</div></div>
            <button type="button" class="switch ${mods[tg.key] ? 'on' : ''}" role="switch" aria-checked="${!!mods[tg.key]}" data-toggle-module="${tg.key}" aria-label="${esc(tg.title)}"></button>
          </div>`).join('')}
        </div>

        <div class="card card-pad stack">
          <h2 style="margin:0;font-size:16px">${esc(t('activePreset'))}</h2>
          <p class="small muted" style="margin:0">${esc(t('activePresetDesc'))}</p>
          ${!isLiveAuthed() ? `<div class="stack" style="gap:8px">
            ${Object.values(window.PRISM_MODES).map((md) => `<button type="button" class="btn ${state.mode === md.id ? 'btn-primary' : 'btn-secondary'}" style="justify-content:space-between;gap:12px;flex-wrap:wrap;text-align:start;padding:10px 14px" data-mode="${md.id}">
              <span>${esc(state.lang === 'ur' ? md.urduLabel : md.label)}</span>
              <span class="small" style="opacity:0.82;white-space:nowrap">${esc((state.lang === 'ur' ? md.urduTerms : md.terms).courses)}</span>
            </button>`).join('')}
          </div>` : `<div class="small muted">${esc(activeOrg().name)} · ${esc(activeOrg().country)} · ${esc(activeOrg().currency)} · ${esc(activeOrg().timezone)}</div>`}
          <div class="divider"></div>
          <div class="small muted">${isLiveAuthed() ? esc(t('liveSliceBadge')) : `${esc(t('localSaveNote'))} ${esc(t('sampleDataNote'))}`} (<strong>${esc(isLiveAuthed() && activeOrg() ? activeOrg().name : (state.lang === 'ur' ? mc.urduOrg : mc.orgName))}</strong>)</div>
        </div>
      </div>
      ${isSimple() ? `<details class="card card-pad simple-details" style="margin-top:16px">
        <summary>${esc(t('aiTutor'))}</summary>
        <div style="margin-top:12px">${renderAiKeySettings()}</div>
      </details>
      <details class="card card-pad simple-details" style="margin-top:16px">
        <summary>${esc(t('yourDataTitle'))}</summary>
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-export-data">${esc(t('exportMyData'))}</button>
          ${isLiveAuthed()
            ? `<button type="button" class="btn btn-danger btn-sm" id="btn-delete-data">${esc(t('requestDeleteData'))}</button>`
            : `<button type="button" class="btn btn-danger btn-sm" id="reset-demo-btn">${esc(t('resetDemo'))}</button>`}
        </div>
      </details>` : `<section class="card card-pad stack" style="margin-top:16px">
        <h2 style="margin:0;font-size:16px">${esc(t('aiTutor'))}</h2>
        ${renderAiKeySettings()}
      </section>
      ${renderMembersSection()}`}
    `;
  }

  function renderMain() {
    const main = document.getElementById('app-main');
    if (live.booting && !live.publicVerifyOpen) {
      main.innerHTML = `<div class="card card-pad muted" role="status">${esc(t('loadingWorkspace'))}</div>`;
      return;
    }
    if (live.publicVerifyOpen) {
      main.innerHTML = renderPublicVerify();
      return;
    }
    switch (state.view) {
      case 'courses': main.innerHTML = renderCourses(); break;
      case 'player': main.innerHTML = renderPlayer(); break;
      case 'assignments': main.innerHTML = renderAssignments(); break;
      case 'community': main.innerHTML = renderCommunity(); break;
      case 'attendance': main.innerHTML = renderAttendance(); break;
      case 'fees': main.innerHTML = renderFees(); break;
      case 'certificates': main.innerHTML = renderCertificates(); break;
      case 'timetable': main.innerHTML = renderTimetable(); break;
      case 'reports': main.innerHTML = renderReports(); break;
      case 'people': main.innerHTML = renderPeople(); break;
      case 'more': main.innerHTML = renderMore(); break;
      case 'settings': main.innerHTML = renderSettings(); break;
      default: main.innerHTML = renderOverview(); break;
    }
  }

  async function runPublicVerify(id) {
    const clean = String(id || '').trim();
    live.publicVerifyOpen = true;
    live.verifyQuery = clean;
    if (!clean) {
      live.verifyResult = null;
      live.verifyLoading = false;
      render();
      return;
    }
    try {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('verify', clean);
      window.history.replaceState({}, '', nextUrl.toString());
    } catch (_) {}
    live.verifyLoading = true;
    render();
    try {
      live.verifyResult = await DB.verifyCertificate(clean);
    } catch (err) {
      live.verifyResult = { found: false, record: null };
      showToast(err.message);
    } finally {
      live.verifyLoading = false;
      render();
    }
  }

  function render() {
    renderChrome();
    renderMain();
    saveState();
  }

  /* ---------------- LIVE SUPABASE SYNC ---------------- */

  let refreshSeq = 0;

  /* Insert/replace a just-created row locally so lists update instantly,
     before the full workspace reload finishes. */
  function upsertLiveRow(key, row, append = false) {
    if (!row || !row.id) return;
    if (!Array.isArray(live.slice[key])) live.slice[key] = [];
    live.optimistic[key] = live.optimistic[key] || {};
    live.optimistic[key][row.id] = { row, append };
    const list = live.slice[key];
    const idx = list.findIndex((x) => x.id === row.id);
    if (idx >= 0) list[idx] = Object.assign({}, list[idx], row);
    else if (append) list.push(row);
    else list.unshift(row);
  }

  async function refreshAfterCreate(updates, toastMsg) {
    (updates || []).forEach(([key, row, append]) => upsertLiveRow(key, row, append));
    render();
    if (toastMsg) showToast(toastMsg);
    await refreshLiveData();
    if (toastMsg) showToast(toastMsg);
  }

  async function refreshLiveData() {
    if (!DB.isSupabaseMode()) { live.booting = false; live.loading = false; return; }
    const seq = ++refreshSeq;
    live.loading = true;
    try {
      const session = await DB.getSession();
      if (seq !== refreshSeq) return;
      live.session = session;
      if (!live.session) {
        live.orgs = [];
        live.activeOrgId = null;
        live.members = [];
        live.lessonNotes = {}; live.lessonNotesLoading = {}; live.lessonNotesError = {}; live.lessonQa = {}; live.lessonQaLoading = {}; live.lessonQaError = {}; live.lessonResources = {}; live.lessonResourcesLoading = {}; live.lessonResourcesError = {}; live.lessonQuizzes = {}; live.lessonQuizzesLoading = {}; live.lessonQuizzesError = {}; clearCommunitySocial(); clearMemberManagement(); clearTimetable();
        return;
      }
      const [profile, orgs] = await Promise.all([DB.getMyProfile(), DB.listMyOrganizations()]);
      if (seq !== refreshSeq) return;
      live.profile = profile;
      live.orgs = orgs;
      if (live.orgs.length && !live.orgs.find((o) => o.id === live.activeOrgId)) {
        live.activeOrgId = live.orgs[0].id;
      }
      if (live.activeOrgId) {
        const [slice, members] = await Promise.all([
          DB.loadWorkspaceSlice(live.activeOrgId),
          DB.listMembers(live.activeOrgId).catch(() => []),
        ]);
        if (seq !== refreshSeq) return;
        live.slice = slice;
        // Keep just-created rows visible even if a reload races the write,
        // and preserve locally entered fields the server row came back without.
        Object.entries(live.optimistic).forEach(([key, rows]) => {
          if (!Array.isArray(live.slice[key])) return;
          Object.values(rows).forEach(({ row, append }) => {
            const idx = live.slice[key].findIndex((x) => x.id === row.id);
            if (idx < 0) {
              if (append) live.slice[key].push(row); else live.slice[key].unshift(row);
            } else {
              // Just-updated row (fee receipt/status, grade, cert instructor):
              // keep its fields if the reload raced the write.
              live.slice[key][idx] = Object.assign({}, live.slice[key][idx], row);
            }
          });
        });
        live.members = members;
        if (!live.attendanceDateTouched && activeOrg()) {
          live.attendanceDate = DB.dateInTimezone(activeOrg().timezone || DB.detectTimezone());
        }
        const courses = getActiveCoursesList();
        if (courses.length && !courses.find((c) => c.id === ms().activeCourseId)) {
          ms().activeCourseId = courses[0].id;
          ms().activeLessonId = (courses[0].lessons[0] || {}).id || null;
        }
      }
    } catch (err) {
      if (seq === refreshSeq) showToast(err.message || 'Sync error');
    } finally {
      if (seq === refreshSeq) {
        live.loading = false;
        live.booting = false;
        render();
      }
    }
  }

  /* ---------------- COMMAND PALETTE ---------------- */

  function openCmdPalette() {
    document.getElementById('cmd-modal').classList.add('open');
    const inp = document.getElementById('cmd-input');
    inp.value = '';
    cmdIndex = 0;
    renderCmdResults('');
    setTimeout(() => inp.focus(), 20);
  }

  function buildCmdActions() {
    const m = ms();
    const tr = terms();
    const mods = effectiveModules();
    const actions = [];
    getActiveCoursesList().forEach((c) => {
      actions.push({ label: c.title, sub: `${c.code} · ${tr.course}`, run: () => { ms().activeCourseId = c.id; ms().activeLessonId = (c.lessons[0] || {}).id; state.view = 'player'; render(); } });
      c.lessons.forEach((l) => {
        actions.push({ label: l.title, sub: `${c.code} · ${tr.lesson} (${l.duration})`, run: () => { ms().activeCourseId = c.id; ms().activeLessonId = l.id; state.view = 'player'; render(); } });
      });
    });
    if (!isLiveAuthed()) {
      const seen = new Set();
      m.data.attendance.forEach((p) => {
        if (!seen.has(p.name)) { seen.add(p.name); actions.push({ label: p.name, sub: `${tr.student} · ${p.ref}`, run: () => { state.view = 'attendance'; render(); } }); }
      });
      m.data.courses.forEach((c) => {
        if (!seen.has(c.instructor)) { seen.add(c.instructor); actions.push({ label: c.instructor, sub: `${tr.teacher} · ${c.code}`, run: () => { ms().activeCourseId = c.id; state.view = 'player'; render(); } }); }
      });
    }
    if (can.manageSettings()) actions.push({ label: `${t('settings')} — ${t('moduleControl')}`, sub: 'Settings', run: () => { state.view = 'settings'; render(); } });
    actions.push({ label: t('overview'), sub: 'View', run: () => { state.view = 'overview'; render(); } });
    actions.push({ label: tr.assignments, sub: 'View', run: () => { state.view = 'assignments'; render(); } });
    if (mods.certificates) actions.push({ label: t('certificates'), sub: 'View', run: () => { state.view = 'certificates'; render(); } });
    if (mods.timetable !== false) actions.push({ label: t('timetable'), sub: 'View', run: () => { state.view = 'timetable'; render(); } });
    actions.push({ label: t('reports'), sub: 'View', run: () => { state.view = 'reports'; render(); } });
    if (mods.fees && can.viewFees()) actions.push({ label: t('fees'), sub: 'View', run: () => { state.view = 'fees'; render(); } });
    if (!isLiveAuthed()) {
      Object.values(window.PRISM_MODES).forEach((md) => actions.push({ label: `Switch to ${md.label}`, sub: 'Workspace Mode', run: () => switchMode(md.id) }));
    }
    actions.push({ label: 'Toggle Light / Dark Theme', sub: 'Appearance', run: () => { state.theme = state.theme === 'light' ? 'dark' : 'light'; render(); } });
    actions.push({ label: 'Switch Language (English / اردو RTL)', sub: 'Localization', run: () => { state.lang = state.lang === 'en' ? 'ur' : 'en'; render(); } });
    if (can.createCourse()) actions.push({ label: `${t('createNew')} ${tr.course}`, sub: 'Action', run: () => document.getElementById('course-modal').classList.add('open') });
    return actions;
  }

  function renderCmdResults(q) {
    const query = q.trim().toLowerCase();
    const filtered = buildCmdActions().filter((a) => !query || a.label.toLowerCase().includes(query) || a.sub.toLowerCase().includes(query)).slice(0, 12);
    if (cmdIndex >= filtered.length) cmdIndex = 0;
    window.__cmdList = filtered;
    document.getElementById('cmd-results').innerHTML = filtered.length
      ? filtered.map((a, i) => `<button type="button" class="lesson-row ${i === cmdIndex ? 'cmd-active' : ''}" data-cmd-idx="${i}">
          <div style="flex:1;min-width:0"><div style="font-weight:600;font-size:13px">${esc(a.label)}</div><div class="small muted">${esc(a.sub)}</div></div>
        </button>`).join('')
      : `<div class="small muted" style="padding:10px">${esc(t('noMatches'))}</div>`;
  }

  function switchMode(id) {
    if (!window.PRISM_MODES[id]) return;
    state.mode = id;
    state.playerPlaying = false;
    clearInterval(playTimer);
    showToast(`Workspace: ${window.PRISM_MODES[id].label}`);
    render();
  }

  function toggleUiMode() {
    state.uiMode = isSimple() ? 'advanced' : 'simple';
    if (isSimple() && ['community', 'attendance', 'fees', 'certificates', 'timetable', 'reports', 'settings'].includes(state.view)) {
      state.view = 'more';
    }
    closeSidebar();
    showToast(isSimple() ? t('simpleMode') : t('allFeatures'));
    render();
  }

  function closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.remove('open');
  }

  /* ---------------- EVENTS ---------------- */

  document.getElementById('mobile-menu-btn').addEventListener('click', () => {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebar-backdrop').classList.add('open');
  });
  document.getElementById('sidebar-close-btn').addEventListener('click', closeSidebar);
  document.getElementById('sidebar-backdrop').addEventListener('click', closeSidebar);

  document.getElementById('mode-select').addEventListener('change', async (e) => {
    if (isLiveAuthed()) {
      live.activeOrgId = e.target.value;
      live.lessonNotes = {}; live.lessonNotesLoading = {}; live.lessonNotesError = {}; live.lessonQa = {}; live.lessonQaLoading = {}; live.lessonQaError = {}; live.lessonResources = {}; live.lessonResourcesLoading = {}; live.lessonResourcesError = {}; live.lessonQuizzes = {}; live.lessonQuizzesLoading = {}; live.lessonQuizzesError = {}; clearCommunitySocial(); clearMemberManagement(); clearTimetable();
      live.attendanceDateTouched = false;
      live.attendanceContainerId = null;
      closeSidebar();
      await refreshLiveData();
    } else {
      switchMode(e.target.value);
      closeSidebar();
    }
  });
  document.getElementById('mobile-role-select').addEventListener('change', (e) => { state.role = e.target.value; showToast(`Role: ${state.role}`); closeSidebar(); render(); });
  document.getElementById('search-trigger').addEventListener('click', openCmdPalette);
  document.getElementById('btn-auth-footer').addEventListener('click', async () => {
    await DB.signOut();
    live.session = null; live.orgs = []; live.activeOrgId = null; live.members = [];
    live.lessonNotes = {}; live.lessonNotesLoading = {}; live.lessonNotesError = {}; live.lessonQa = {}; live.lessonQaLoading = {}; live.lessonQaError = {}; live.lessonResources = {}; live.lessonResourcesLoading = {}; live.lessonResourcesError = {}; live.lessonQuizzes = {}; live.lessonQuizzesLoading = {}; live.lessonQuizzesError = {}; clearCommunitySocial(); clearMemberManagement(); clearTimetable();
    live.slice = { containers: [], modules: [], lessons: [], progress: [], enrollments: [], assignments: [], submissions: [], attendance: [], fees: [], certificates: [], community: [], announcements: [] };
    showToast(t('signedOut'));
    render();
  });
  document.getElementById('lang-toggle').addEventListener('click', () => { state.lang = state.lang === 'en' ? 'ur' : 'en'; showToast(state.lang === 'ur' ? 'اردو (RTL)' : 'English (LTR)'); render(); });
  document.getElementById('theme-toggle').addEventListener('click', () => { state.theme = state.theme === 'light' ? 'dark' : 'light'; render(); });
  document.getElementById('ui-mode-toggle').addEventListener('click', toggleUiMode);

  document.addEventListener('keydown', (e) => {
    const cmdOpen = document.getElementById('cmd-modal').classList.contains('open');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmdPalette(); return; }
    if (e.key === 'Escape') { document.querySelectorAll('.backdrop.open').forEach((b) => b.classList.remove('open')); return; }
    if (cmdOpen) {
      const list = window.__cmdList || [];
      if (e.key === 'ArrowDown' && list.length) { e.preventDefault(); cmdIndex = (cmdIndex + 1) % list.length; renderCmdResults(document.getElementById('cmd-input').value); }
      else if (e.key === 'ArrowUp' && list.length) { e.preventDefault(); cmdIndex = (cmdIndex - 1 + list.length) % list.length; renderCmdResults(document.getElementById('cmd-input').value); }
      else if (e.key === 'Enter' && list[cmdIndex]) { e.preventDefault(); const act = list[cmdIndex]; document.getElementById('cmd-modal').classList.remove('open'); act.run(); }
    }
  });
  document.getElementById('cmd-input').addEventListener('input', (e) => { cmdIndex = 0; renderCmdResults(e.target.value); });

  document.addEventListener('click', async (e) => {
    const closeTarget = e.target.closest('[data-close-modal]');
    if (closeTarget) { document.getElementById(closeTarget.dataset.closeModal).classList.remove('open'); return; }
    if (e.target.classList.contains('backdrop')) { e.target.classList.remove('open'); return; }

    const openModalBtn = e.target.closest('[data-open-modal]');
    if (openModalBtn) {
      const target = openModalBtn.dataset.openModal;
      if (target === 'course-modal' && !can.createCourse()) return;
      if (target === 'lesson-modal' && !can.addLesson()) return;
      if (target === 'announcement-modal' && !can.createAnnouncement()) return;
      if (target === 'quiz-modal' && !can.createQuiz()) return;
      if (target === 'timetable-modal' && !can.manageTimetable()) return;
      if (target === 'quiz-modal') initQuizBuilder();
      if (target === 'auth-modal') { live.authError = ''; live.authNotice = ''; renderAuthModal(); }
      syncModalLabels();
      document.getElementById(target).classList.add('open');
      return;
    }

    const authTab = e.target.closest('[data-auth-tab]');
    if (authTab) { live.authTab = authTab.dataset.authTab; live.authError = ''; live.authNotice = ''; renderAuthModal(); return; }

    if (e.target.closest('#btn-forgot-password')) {
      const emailEl = document.getElementById('auth-email');
      const email = emailEl ? emailEl.value.trim() : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        live.authError = email ? t('invalidEmail') : t('resetEmailHint');
        live.authNotice = '';
        renderAuthModal();
        const el2 = document.getElementById('auth-email');
        if (el2) { el2.value = email; el2.focus(); }
        return;
      }
      try {
        await DB.resetPassword(email);
        live.authError = '';
        live.authNotice = t('resetEmailSent');
        renderAuthModal();
        const el2 = document.getElementById('auth-email');
        if (el2) el2.value = email;
        showToast(t('resetEmailSent'));
      } catch (err) {
        live.authError = friendlyAuthError(err);
        live.authNotice = '';
        renderAuthModal();
        const el2 = document.getElementById('auth-email');
        if (el2) el2.value = email;
      }
      return;
    }

    if (e.target.closest('#btn-signout-modal')) {
      await DB.signOut();
      live.session = null; live.orgs = []; live.activeOrgId = null;
      document.getElementById('auth-modal').classList.remove('open');
      render();
      return;
    }

    if (e.target.closest('#btn-disconnect-sb')) {
      DB.clearRuntimeConfig();
      live.session = null; live.orgs = []; live.activeOrgId = null;
      document.getElementById('auth-modal').classList.remove('open');
      showToast(t('backendMock'));
      render();
      return;
    }

    const cmdBtn = e.target.closest('[data-cmd-idx]');
    if (cmdBtn) { const act = (window.__cmdList || [])[Number(cmdBtn.dataset.cmdIdx)]; document.getElementById('cmd-modal').classList.remove('open'); if (act) act.run(); return; }

    if (e.target.closest('#btn-report-print')) { window.print(); return; }
    if (e.target.closest('#btn-report-csv')) {
      const csv = '\uFEFF' + reportCsv(computeReportRows());
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'prism-report.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    const viewBtn = e.target.closest('[data-view]');
    if (viewBtn) {
      live.publicVerifyOpen = false;
      try { const u = new URL(window.location.href); u.searchParams.delete('verify'); window.history.replaceState({}, '', u.toString()); } catch (_) {}
      state.view = viewBtn.dataset.view;
      closeSidebar();
      render();
      return;
    }

    const modeBtn = e.target.closest('[data-mode]');
    if (modeBtn) {
      if (modeBtn.closest('.simple-choice')) state.simpleTypeChosen = true;
      switchMode(modeBtn.dataset.mode);
      return;
    }

    const roleBtn = e.target.closest('[data-role]');
    if (roleBtn) { state.role = roleBtn.dataset.role; showToast(`Role: ${state.role}`); render(); return; }

    const openCourse = e.target.closest('[data-open-course]');
    if (openCourse) {
      const c = getActiveCoursesList().find((x) => x.id === openCourse.dataset.openCourse);
      if (c) { ms().activeCourseId = c.id; ms().activeLessonId = (c.lessons[0] || {}).id || null; state.view = 'player'; render(); }
      return;
    }

    const jumpPlayer = e.target.closest('[data-jump-player]');
    if (jumpPlayer) {
      const [cid, lid] = jumpPlayer.dataset.jumpPlayer.split(':');
      ms().activeCourseId = cid;
      if (lid) ms().activeLessonId = lid;
      state.view = 'player'; render(); return;
    }

    const lessonBtn = e.target.closest('[data-select-lesson]');
    if (lessonBtn && lessonBtn.dataset.selectLesson) {
      ms().activeLessonId = lessonBtn.dataset.selectLesson;
      state.playerProgress = 18; state.playerPlaying = false; clearInterval(playTimer); render(); return;
    }

    if (e.target.closest('[data-ui-mode-toggle]')) { toggleUiMode(); return; }

    if (e.target.closest('[data-lesson-tools-toggle]')) {
      const toolsVisible = state.lessonToolsOpen || ['ai', 'quiz', 'resources'].includes(state.playerTab);
      state.lessonToolsOpen = !toolsVisible;
      if (!state.lessonToolsOpen && ['ai', 'quiz', 'resources'].includes(state.playerTab)) state.playerTab = 'notes';
      renderMain();
      saveState();
      return;
    }

    const tabBtn = e.target.closest('[data-player-tab]');
    if (tabBtn) { state.playerTab = tabBtn.dataset.playerTab; renderMain(); saveState(); return; }

    const quizBtn = e.target.closest('[data-quiz-answer]');
    if (quizBtn) {
      const lesson = getActiveLesson(getActiveCourse());
      const correct = lesson.checkpoint.correct === Number(quizBtn.dataset.quizAnswer);
      showToast(correct ? 'Correct! +25 XP' : 'Try reviewing the summary.');
      if (correct && !isLiveAuthed()) { state.xp += 25; saveState(); }
      return;
    }

    if (e.target.closest('[data-ai-key-save]')) {
      const inp = document.getElementById('ai-key-input');
      try {
        DB.setGeminiKey(inp ? inp.value : '');
        showToast(t('aiKeySaved'));
      } catch (err) {
        showToast(t('aiKeyInvalid'));
      }
      renderMain();
      return;
    }
    if (e.target.closest('[data-ai-key-clear]')) {
      DB.clearGeminiKey();
      showToast(t('aiKeyCleared'));
      renderMain();
      return;
    }

    const aiPromptBtn = e.target.closest('[data-ai-prompt]');
    if (aiPromptBtn) { pushAiReply(aiPromptBtn.dataset.aiPrompt); return; }

    if (e.target.closest('#toggle-lesson-complete')) {
      const course = getActiveCourse();
      const lesson = getActiveLesson(course);
      if (!course || !lesson) return;
      const nextCompleted = !lesson.completed;
      if (isLiveAuthed()) {
        try {
          const prog = await DB.setLessonProgress({ orgId: activeOrg().id, containerId: course.id, lessonId: lesson.id, completed: nextCompleted });
          await refreshAfterCreate([['progress', prog]], nextCompleted ? t('completed') : t('pending'));
        } catch (err) {
          showToast(err.message);
        }
      } else {
        lesson.completed = nextCompleted;
        if (nextCompleted) { state.xp += 50; showToast(`${t('completed')} (+50 XP)`); }
        renderMain(); saveState();
      }
      return;
    }

    if (e.target.closest('#player-play-toggle')) {
      state.playerPlaying = !state.playerPlaying;
      clearInterval(playTimer);
      if (state.playerPlaying) {
        playTimer = setInterval(() => {
          state.playerProgress = Math.min(100, state.playerProgress + 2);
          const sc = document.getElementById('player-scrubber');
          const lbl = document.getElementById('player-pct-label');
          if (sc) sc.value = state.playerProgress;
          if (lbl) lbl.textContent = `${state.playerProgress}%`;
          if (state.playerProgress >= 100) { state.playerPlaying = false; clearInterval(playTimer); renderMain(); }
        }, 650);
      }
      renderMain(); return;
    }

    const assignRow = e.target.closest('[data-select-assignment]');
    if (assignRow) { ms().selectedAssignmentId = assignRow.dataset.selectAssignment; renderMain(); saveState(); return; }

    const liveAssignRow = e.target.closest('[data-select-live-assign]');
    if (liveAssignRow) { live.selectedLiveAssignKey = liveAssignRow.dataset.selectLiveAssign; renderMain(); return; }

    const delPostBtn = e.target.closest('[data-delete-post]');
    if (delPostBtn && isLiveAuthed()) {
      try {
        await DB.deleteCommunityPost(delPostBtn.dataset.deletePost);
        live.slice.community = live.slice.community.filter((p) => p.id !== delPostBtn.dataset.deletePost);
        if (live.optimistic.community) delete live.optimistic.community[delPostBtn.dataset.deletePost];
        if (live.communitySocial) {
          live.communitySocial.likes = live.communitySocial.likes.filter((lk) => lk.post_id !== delPostBtn.dataset.deletePost);
          live.communitySocial.replies = live.communitySocial.replies.filter((r) => r.post_id !== delPostBtn.dataset.deletePost);
        }
        delete live.expandedReplies[delPostBtn.dataset.deletePost];
        render();
        showToast(t('postDeleted'));
        await refreshLiveData();
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const delAnnBtn = e.target.closest('[data-delete-announcement]');
    if (delAnnBtn) {
      const annId = delAnnBtn.dataset.deleteAnnouncement;
      try {
        if (isLiveAuthed() && activeOrg()) {
          await DB.deleteAnnouncement(annId);
          live.slice.announcements = (live.slice.announcements || []).filter((a) => a.id !== annId);
          if (live.optimistic.announcements) delete live.optimistic.announcements[annId];
          render();
          showToast(t('announcementDeleted'));
          await refreshLiveData();
        } else {
          const list = ms().data.announcements || [];
          const item = list.find((a) => a.id === annId);
          const myName = (window.PRISM_ROLES.find((r) => r.id === state.role) || {}).user;
          if (!item || !(can.manageSettings() || item.author === myName)) return;
          ms().data.announcements = list.filter((a) => a.id !== annId);
          showToast(t('announcementDeleted'));
          renderMain(); saveState();
        }
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const delTtBtn = e.target.closest('[data-delete-timetable]');
    if (delTtBtn) {
      if (!can.manageTimetable()) return;
      if (!window.confirm(t('confirmDeleteTimetable'))) return;
      const entryId = delTtBtn.dataset.deleteTimetable;
      try {
        if (isLiveAuthed() && activeOrg()) {
          await DB.deleteTimetableEntry(entryId);
          live.timetable = (live.timetable || []).filter((x) => x.id !== entryId);
          showToast(t('timetableDeleted'));
          renderMain();
          ensureTimetable(true);
        } else {
          ms().data.timetable = (ms().data.timetable || []).filter((x) => x.id !== entryId);
          showToast(t('timetableDeleted'));
          renderMain(); saveState();
        }
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const delNoteBtn = e.target.closest('[data-delete-note]');
    if (delNoteBtn) {
      const noteId = delNoteBtn.dataset.deleteNote;
      const lesson = getActiveLesson(getActiveCourse());
      if (!lesson) return;
      try {
        if (isLiveAuthed() && activeOrg()) {
          await DB.deleteLessonNote(noteId);
          live.lessonNotes[lesson.id] = (live.lessonNotes[lesson.id] || []).filter((n) => n.id !== noteId);
          showToast(t('noteDeleted'));
          renderMain();
        } else {
          ms().data.notes[lesson.id] = (ms().data.notes[lesson.id] || []).filter((n) => n.id !== noteId);
          showToast(t('noteDeleted'));
          renderMain(); saveState();
        }
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const delQuestionBtn = e.target.closest('[data-delete-question]');
    if (delQuestionBtn) {
      const questionId = delQuestionBtn.dataset.deleteQuestion;
      const lesson = getActiveLesson(getActiveCourse());
      if (!lesson) return;
      try {
        if (isLiveAuthed() && activeOrg()) {
          await DB.deleteLessonQuestion(questionId);
          const cache = live.lessonQa[lesson.id] || { questions: [], answers: [] };
          cache.questions = cache.questions.filter((q) => q.id !== questionId);
          cache.answers = cache.answers.filter((a) => a.question_id !== questionId);
          live.lessonQa[lesson.id] = cache;
          showToast(t('questionDeleted'));
          renderMain();
        } else {
          const list = normalizeMockQa(lesson.id);
          const item = list.find((q) => q.id === questionId);
          const myName = (window.PRISM_ROLES.find((r) => r.id === state.role) || {}).user;
          if (!item || !(item.author === myName || can.moderateQa())) return;
          ms().data.qa[lesson.id] = list.filter((q) => q.id !== questionId);
          showToast(t('questionDeleted'));
          renderMain(); saveState();
        }
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const delAnswerBtn = e.target.closest('[data-delete-answer]');
    if (delAnswerBtn) {
      const answerId = delAnswerBtn.dataset.deleteAnswer;
      const lesson = getActiveLesson(getActiveCourse());
      if (!lesson) return;
      try {
        if (isLiveAuthed() && activeOrg()) {
          await DB.deleteLessonAnswer(answerId);
          const cache = live.lessonQa[lesson.id] || { questions: [], answers: [] };
          cache.answers = cache.answers.filter((a) => a.id !== answerId);
          live.lessonQa[lesson.id] = cache;
          showToast(t('answerDeleted'));
          renderMain();
        } else {
          const myName = (window.PRISM_ROLES.find((r) => r.id === state.role) || {}).user;
          let removed = false;
          normalizeMockQa(lesson.id).forEach((q) => {
            const item = q.answers.find((a) => a.id === answerId);
            if (item && (item.author === myName || can.moderateQa())) {
              q.answers = q.answers.filter((a) => a.id !== answerId);
              removed = true;
            }
          });
          if (!removed) return;
          showToast(t('answerDeleted'));
          renderMain(); saveState();
        }
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const acceptBtn = e.target.closest('[data-accept-answer]');
    if (acceptBtn) {
      const answerId = acceptBtn.dataset.acceptAnswer;
      const lesson = getActiveLesson(getActiveCourse());
      if (!lesson) return;
      try {
        if (isLiveAuthed() && activeOrg()) {
          const updated = await DB.acceptLessonAnswer(answerId);
          const cache = live.lessonQa[lesson.id] || { questions: [], answers: [] };
          cache.answers = cache.answers.map((a) => (a.question_id === updated.question_id
            ? Object.assign({}, a, { is_accepted: a.id === updated.id ? updated.is_accepted : false })
            : a));
          live.lessonQa[lesson.id] = cache;
          showToast(t(updated.is_accepted ? 'answerAcceptedToast' : 'answerUnacceptedToast'));
          renderMain();
        } else {
          const myName = (window.PRISM_ROLES.find((r) => r.id === state.role) || {}).user;
          let toggled = null;
          normalizeMockQa(lesson.id).forEach((q) => {
            const item = q.answers.find((a) => a.id === answerId);
            if (!item || !(q.author === myName || can.moderateQa())) return;
            const next = !item.isAccepted;
            q.answers.forEach((a) => { a.isAccepted = a.id === answerId ? next : false; });
            toggled = next;
          });
          if (toggled === null) return;
          showToast(t(toggled ? 'answerAcceptedToast' : 'answerUnacceptedToast'));
          renderMain(); saveState();
        }
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    if (e.target.closest('#btn-qz-add-question')) {
      const wrap = document.getElementById('quiz-questions-builder');
      if (wrap) wrap.insertAdjacentHTML('beforeend', quizQuestionBlockHtml(wrap.querySelectorAll('.quiz-q-block').length));
      return;
    }

    const removeQuizQBtn = e.target.closest('[data-remove-quiz-question]');
    if (removeQuizQBtn) {
      const block = removeQuizQBtn.closest('.quiz-q-block');
      if (block) block.remove();
      return;
    }

    const startQuizBtn = e.target.closest('[data-start-quiz]');
    if (startQuizBtn) {
      const quizId = startQuizBtn.dataset.startQuiz;
      const lesson = getActiveLesson(getActiveCourse());
      if (!lesson || !quizId) return;
      quizUi[quizId] = { loading: true };
      renderMain();
      try {
        if (isLiveAuthed() && activeOrg()) {
          const data = await DB.getQuizForAttempt(quizId);
          quizUi[quizId] = { questions: (data && data.questions) || [] };
        } else {
          const quiz = normalizeMockQuizzes(lesson.id).find((q) => q.id === quizId);
          if (!quiz) { delete quizUi[quizId]; renderMain(); return; }
          // Mock only: strip correct answers from the attempt UI state.
          quizUi[quizId] = { questions: quiz.questions.map((qq) => ({ id: qq.id, prompt: qq.prompt, options: qq.options.slice() })) };
        }
      } catch (err) {
        delete quizUi[quizId];
        showToast(err.message);
      }
      renderMain();
      return;
    }

    const deleteQuizBtn = e.target.closest('[data-delete-quiz]');
    if (deleteQuizBtn && can.createQuiz()) {
      const quizId = deleteQuizBtn.dataset.deleteQuiz;
      const lesson = getActiveLesson(getActiveCourse());
      if (!lesson || !quizId) return;
      if (!window.confirm(t('confirmDeleteQuiz'))) return;
      try {
        if (isLiveAuthed() && activeOrg()) {
          await DB.deleteQuiz(quizId);
          const cache = live.lessonQuizzes[lesson.id] || { quizzes: [], attempts: [] };
          cache.quizzes = cache.quizzes.filter((q) => q.id !== quizId);
          cache.attempts = cache.attempts.filter((a) => a.quiz_id !== quizId);
          live.lessonQuizzes[lesson.id] = cache;
          delete quizUi[quizId];
          showToast(t('quizDeleted'));
          renderMain();
        } else {
          ms().data.quizzes[lesson.id] = normalizeMockQuizzes(lesson.id).filter((q) => q.id !== quizId);
          delete quizUi[quizId];
          showToast(t('quizDeleted'));
          renderMain(); saveState();
        }
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const openFileBtn = e.target.closest('[data-open-file]');
    if (openFileBtn) {
      try {
        const signedUrl = await DB.getLessonFileUrl(openFileBtn.dataset.openFile);
        if (signedUrl) window.open(signedUrl, '_blank', 'noopener');
      } catch (err) {
        showToast(err.message === 'STORAGE_BUCKET_MISSING' ? t('storageNotReady') : err.message);
      }
      return;
    }

    const deleteResourceBtn = e.target.closest('[data-delete-resource]');
    if (deleteResourceBtn && can.manageResources()) {
      const resourceId = deleteResourceBtn.dataset.deleteResource;
      const lesson = getActiveLesson(getActiveCourse());
      if (!lesson || !resourceId) return;
      if (!window.confirm(t('confirmDeleteResource'))) return;
      try {
        if (isLiveAuthed() && activeOrg()) {
          const existing = (live.lessonResources[lesson.id] || []).find((r) => r.id === resourceId);
          await DB.deleteLessonResource(resourceId, existing && existing.storage_path);
          live.lessonResources[lesson.id] = (live.lessonResources[lesson.id] || []).filter((r) => r.id !== resourceId);
          showToast(t('resourceDeleted'));
          renderMain();
        } else {
          lesson.resources = normalizeMockResources(lesson).filter((r) => r.id !== resourceId);
          showToast(t('resourceDeleted'));
          renderMain(); saveState();
        }
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const liveAttBtn = e.target.closest('[data-live-att]');
    if (liveAttBtn && isLiveAuthed() && can.markAttendance()) {
      const [userId, st] = liveAttBtn.dataset.liveAtt.split(':');
      try {
        const rec = await DB.markAttendance(activeOrg().id, {
          containerId: live.attendanceContainerId,
          userId,
          sessionDate: live.attendanceDate,
          status: st,
        });
        await refreshAfterCreate([['attendance', rec]], t(st));
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const receiptBtn = e.target.closest('[data-submit-receipt]');
    if (receiptBtn) {
      const [mode, feeId] = receiptBtn.dataset.submitReceipt.split(':');
      const fee = mode === 'live'
        ? live.slice.fees.find((x) => x.id === feeId)
        : ms().data.fees.find((x) => x.id === feeId);
      document.getElementById('receipt-fee-id').value = feeId;
      document.getElementById('receipt-fee-mode').value = mode;
      const methodSel = document.getElementById('receipt-method');
      const cur = String((fee && fee.method) || 'jazzcash').trim().toLowerCase().replace(/[\s-]+/g, '_');
      methodSel.value = [...methodSel.options].some((o) => o.value === cur) ? cur : 'jazzcash';
      document.getElementById('receipt-reference').value = (fee && (fee.receipt_reference || fee.receiptReference)) || '';
      document.getElementById('receipt-url').value = (fee && (fee.receipt_url || fee.receiptUrl)) || '';
      document.getElementById('receipt-modal').classList.add('open');
      return;
    }

    const liveFeeBtn = e.target.closest('[data-live-fee]');
    if (liveFeeBtn && isLiveAuthed() && can.manageFees()) {
      const [feeId, nextStatus] = liveFeeBtn.dataset.liveFee.split(':');
      try {
        const fee = await DB.setFeeStatus(feeId, nextStatus);
        await refreshAfterCreate([['fees', fee]], t(nextStatus === 'paid' ? 'paid' : 'pending'));
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const openVerifyBtn = e.target.closest('[data-open-verify]');
    if (openVerifyBtn) {
      await runPublicVerify(openVerifyBtn.dataset.openVerify || '');
      return;
    }

    if (e.target.closest('#btn-back-from-verify')) {
      live.publicVerifyOpen = false;
      try { const u = new URL(window.location.href); u.searchParams.delete('verify'); window.history.replaceState({}, '', u.toString()); } catch (_) {}
      render();
      return;
    }

    const filterBtn = e.target.closest('[data-community-filter]');
    if (filterBtn) { state.communityFilter = filterBtn.dataset.communityFilter; renderMain(); return; }

    const toggleRepliesBtn = e.target.closest('[data-toggle-replies]');
    if (toggleRepliesBtn) {
      const pid = toggleRepliesBtn.dataset.toggleReplies;
      live.expandedReplies[pid] = !live.expandedReplies[pid];
      renderMain();
      return;
    }

    const liveLikeBtn = e.target.closest('[data-live-like-post]');
    if (liveLikeBtn && isLiveAuthed() && activeOrg()) {
      const postId = liveLikeBtn.dataset.liveLikePost;
      const myUid = live.session.user.id;
      if (!live.communitySocial) live.communitySocial = { likes: [], replies: [], leaderboard: [] };
      const wasLiked = live.communitySocial.likes.some((lk) => lk.post_id === postId && lk.user_id === myUid);
      // Immediate toggle; revert if the server rejects (e.g. self-like).
      if (wasLiked) {
        live.communitySocial.likes = live.communitySocial.likes.filter((lk) => !(lk.post_id === postId && lk.user_id === myUid));
      } else {
        live.communitySocial.likes.push({ post_id: postId, user_id: myUid, organization_id: activeOrg().id, created_at: new Date().toISOString() });
      }
      renderMain();
      try {
        await DB.toggleCommunityLike({ orgId: activeOrg().id, postId, liked: wasLiked });
        ensureCommunitySocial(true);
      } catch (err) {
        if (wasLiked) {
          live.communitySocial.likes.push({ post_id: postId, user_id: myUid, organization_id: activeOrg().id, created_at: new Date().toISOString() });
        } else {
          live.communitySocial.likes = live.communitySocial.likes.filter((lk) => !(lk.post_id === postId && lk.user_id === myUid));
        }
        renderMain();
        showToast(err.message);
      }
      return;
    }

    const delReplyBtn = e.target.closest('[data-delete-reply]');
    if (delReplyBtn) {
      const replyId = delReplyBtn.dataset.deleteReply;
      try {
        if (isLiveAuthed() && activeOrg()) {
          await DB.deleteCommunityReply(replyId);
          if (live.communitySocial) {
            live.communitySocial.replies = live.communitySocial.replies.filter((r) => r.id !== replyId);
          }
          showToast(t('replyDeleted'));
          renderMain();
          ensureCommunitySocial(true);
        } else {
          const post = ms().data.community.find((x) => x.id === delReplyBtn.dataset.replyPost);
          const myName = (window.PRISM_ROLES.find((r) => r.id === state.role) || {}).user;
          const item = post && (post.replies || []).find((r) => r.id === replyId);
          if (!post || !item || !(item.author === myName || can.moderateCommunity())) return;
          post.replies = post.replies.filter((r) => r.id !== replyId);
          post.comments = Math.max(post.replies.length, (post.comments || 1) - 1);
          adjustMockXp(item.author, -5);
          showToast(t('replyDeleted'));
          renderMain(); saveState();
        }
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const likeBtn = e.target.closest('[data-like-post]');
    if (likeBtn) {
      const p = ms().data.community.find((x) => x.id === likeBtn.dataset.likePost);
      if (p) {
        p.liked = !p.liked;
        p.likes = Math.max(0, (p.likes || 0) + (p.liked ? 1 : -1));
        adjustMockXp(p.author, p.liked ? 2 : -2);
        renderMain(); saveState();
      }
      return;
    }

    const attBtn = e.target.closest('[data-att]');
    if (attBtn) { if (!can.markAttendance()) return; const [id, st] = attBtn.dataset.att.split(':'); const row = ms().data.attendance.find((r) => r.id === id); if (row) { row.status = st; showToast(`${row.name}: ${st}`); renderMain(); saveState(); } return; }

    const feeBtn = e.target.closest('[data-toggle-fee]');
    if (feeBtn) { if (!can.manageFees()) return; const f = ms().data.fees.find((x) => x.id === feeBtn.dataset.toggleFee); if (f) { f.status = f.status === 'paid' ? 'pending' : 'paid'; showToast(`${f.student}: ${f.status}`); renderMain(); saveState(); } return; }

    if (e.target.closest('#issue-cert-btn')) {
      if (!can.issueCert()) return;
      const id = `PRM-2026-${Math.floor(1000 + Math.random() * 8999)}`;
      const course = getActiveCourse();
      ms().data.certificates.unshift({ id, learner: window.PRISM_ROLES.find((r) => r.id === state.role).user, isMine: state.role === 'student', course: course ? course.title : 'Completion', issued: new Date().toLocaleDateString(state.lang === 'ur' ? 'ur-PK' : 'en', { dateStyle: 'medium' }), instructor: course ? course.instructor : 'Admin' });
      showToast(id); renderMain(); saveState(); return;
    }

    const modToggle = e.target.closest('[data-toggle-module]');
    if (modToggle) {
      if (!can.manageSettings()) return;
      const key = modToggle.dataset.toggleModule;
      if (isLiveAuthed() && activeOrg()) {
        try {
          const nextMods = Object.assign({}, effectiveModules(), { [key]: !effectiveModules()[key] });
          await DB.updateOrganizationModules(activeOrg().id, nextMods);
          activeOrg().enabled_modules = nextMods;
          showToast(`${key}: ${nextMods[key] ? 'ON' : 'OFF'}`);
          render();
        } catch (err) {
          showToast(err.message);
        }
      } else {
        ms().modules[key] = !ms().modules[key];
        showToast(`${key}: ${ms().modules[key] ? 'ON' : 'OFF'}`);
        render();
      }
      return;
    }

    if (e.target.closest('#btn-export-data')) {
      try {
        const res = await DB.exportMyData();
        const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'prism-my-data.json';
        a.click();
        URL.revokeObjectURL(a.href);
        showToast('Exported JSON');
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    if (e.target.closest('#btn-delete-data')) {
      try {
        await DB.requestDeleteMyData();
        showToast('Deletion request logged');
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    if (e.target.closest('#reset-demo-btn')) {
      if (!can.manageSettings()) return;
      DB.mock.clearState();
      state = defaultState();
      showToast('Demo data reset');
      render();
      return;
    }

    const removeMemberBtn = e.target.closest('[data-remove-member]');
    if (removeMemberBtn && !removeMemberBtn.disabled) {
      if (!can.manageMembers()) return;
      if (!window.confirm(t('confirmRemoveMember'))) return;
      const membershipId = removeMemberBtn.dataset.removeMember;
      try {
        if (isLiveAuthed() && activeOrg()) {
          await DB.removeOrgMember({ orgId: activeOrg().id, membershipId });
          live.orgMembers = (live.orgMembers || []).filter((mb) => (mb.membership_id || mb.id) !== membershipId);
          renderMain(); showToast(t('memberRemoved'));
          clearMemberManagement();
          await refreshLiveData();
          ensureMemberManagement(true);
        } else {
          const list = ms().data.members || [];
          const target = list.find((mb) => mb.id === membershipId);
          if (!target) return;
          if (target.role === 'owner') { showToast(t('ownerProtected')); return; }
          const admins = list.filter((mb) => mb.status === 'active' && ['owner', 'admin'].includes(mb.role)).length;
          if (target.isSelf && admins <= 1) { showToast(t('lastAdminGuard')); return; }
          ms().data.members = list.filter((mb) => mb.id !== membershipId);
          renderMain(); saveState(); showToast(t('memberRemoved'));
        }
      } catch (err) {
        showToast(/last admin/i.test(err.message || '') ? t('lastAdminGuard')
          : /owner/i.test(err.message || '') ? t('ownerProtected') : (err.message || 'Error'));
        renderMain();
      }
      return;
    }

    const revokeInvBtn = e.target.closest('[data-revoke-invitation]');
    if (revokeInvBtn) {
      if (!can.manageMembers()) return;
      if (!window.confirm(t('confirmRevokeInvitation'))) return;
      const invitationId = revokeInvBtn.dataset.revokeInvitation;
      try {
        if (isLiveAuthed() && activeOrg()) {
          await DB.revokeOrgInvitation({ orgId: activeOrg().id, invitationId });
          live.orgInvitations = (live.orgInvitations || []).filter((i) => (i.invitation_id || i.id) !== invitationId);
          renderMain(); showToast(t('invitationRevoked'));
          ensureMemberManagement(true);
        } else {
          ms().data.invitations = (ms().data.invitations || []).filter((i) => i.id !== invitationId);
          renderMain(); saveState(); showToast(t('invitationRevoked'));
        }
      } catch (err) {
        showToast(err.message || 'Error');
        renderMain();
      }
      return;
    }

    const bulkBtn = e.target.closest('[data-bulk-invite]');
    if (bulkBtn && !bulkBtn.disabled) { runBulkInvite(); return; }

    const bulkClearBtn = e.target.closest('[data-bulk-clear]');
    if (bulkClearBtn) { bulkInvite.results = null; bulkInvite.skipped = 0; renderMain(); return; }

    const toastBtn = e.target.closest('[data-toast]');
    if (toastBtn) showToast(toastBtn.dataset.toast);
  });

  document.addEventListener('change', async (e) => {
    if (e.target.matches && e.target.matches('[data-member-role]')) {
      if (!can.manageMembers()) return;
      const membershipId = e.target.dataset.memberRole;
      const role = e.target.value;
      try {
        if (isLiveAuthed() && activeOrg()) {
          await DB.changeMemberRole({ orgId: activeOrg().id, membershipId, role });
          const row = (live.orgMembers || []).find((mb) => (mb.membership_id || mb.id) === membershipId);
          if (row) row.role = role;
          renderMain(); showToast(t('memberRoleChanged'));
          clearMemberManagement();
          await refreshLiveData();
          ensureMemberManagement(true);
          showToast(t('memberRoleChanged'));
        } else {
          const list = ms().data.members || [];
          const target = list.find((mb) => mb.id === membershipId);
          if (!target) return;
          if (target.role === 'owner') { showToast(t('ownerProtected')); renderMain(); return; }
          const admins = list.filter((mb) => mb.status === 'active' && ['owner', 'admin'].includes(mb.role)).length;
          if (target.isSelf && target.role === 'admin' && role !== 'admin' && admins <= 1) {
            showToast(t('lastAdminGuard')); renderMain(); return;
          }
          target.role = role;
          renderMain(); saveState(); showToast(t('memberRoleChanged'));
        }
      } catch (err) {
        showToast(/last admin/i.test(err.message || '') ? t('lastAdminGuard')
          : /owner/i.test(err.message || '') ? t('ownerProtected') : (err.message || 'Error'));
        renderMain();
      }
    } else if (e.target.id === 'player-course-select') {
      const c = getActiveCoursesList().find((x) => x.id === e.target.value);
      if (c) { ms().activeCourseId = c.id; ms().activeLessonId = (c.lessons[0] || {}).id || null; renderMain(); saveState(); }
    } else if (e.target.id === 'att-container-select') {
      live.attendanceContainerId = e.target.value;
      renderMain();
    } else if (e.target.id === 'att-date-input') {
      live.attendanceDateTouched = Boolean(e.target.value);
      live.attendanceDate = e.target.value
        || DB.dateInTimezone((activeOrg() && activeOrg().timezone) || DB.detectTimezone());
      renderMain();
    } else if (e.target.id === 'bulk-invite-role') {
      bulkInvite.role = e.target.value;
    } else if (e.target.id === 'new-cert-member') {
      const opt = e.target.options[e.target.selectedIndex];
      const holder = document.getElementById('new-cert-holder');
      if (opt && holder && !holder.value.trim()) holder.value = opt.dataset.name || '';
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target.id === 'player-scrubber') {
      state.playerProgress = Number(e.target.value);
      const lbl = document.getElementById('player-pct-label');
      if (lbl) lbl.textContent = `${state.playerProgress}%`;
    }
    if (e.target.id === 'bulk-invite-text') {
      bulkInvite.text = e.target.value;
      refreshBulkPreviewDom();
    }
  });

  async function pushAiReply(promptText) {
    const m = ms();
    const course = getActiveCourse();
    const lesson = getActiveLesson(course);
    if (!lesson || aiBusy) return;
    if (!m.aiMessages[lesson.id]) m.aiMessages[lesson.id] = [{ role: 'ai', text: `Tutor ready for "${lesson.title}".` }];
    const history = m.aiMessages[lesson.id].slice(-6);
    m.aiMessages[lesson.id].push({ role: 'user', text: promptText });
    state.playerTab = 'ai';
    if (!DB.hasGeminiKey()) {
      // No key: honest local preview from the lesson summary.
      const reply = promptText.toLowerCase().includes('quiz')
        ? `[Preview] ${lesson.checkpoint ? lesson.checkpoint.question : 'Write one key takeaway.'}`
        : `[Preview] ${lesson.summary}`;
      m.aiMessages[lesson.id].push({ role: 'ai', text: reply });
      renderMain(); saveState();
      return;
    }
    aiBusy = true;
    m.aiMessages[lesson.id].push({ role: 'ai', text: t('aiThinking') });
    renderMain();
    try {
      const reply = await DB.askGeminiTutor({
        courseTitle: course ? course.title : '',
        lessonTitle: lesson.title,
        lessonSummary: lesson.summary,
        question: promptText,
        history,
        lang: state.lang,
      });
      m.aiMessages[lesson.id][m.aiMessages[lesson.id].length - 1] = { role: 'ai', text: reply };
    } catch (err) {
      m.aiMessages[lesson.id][m.aiMessages[lesson.id].length - 1] = { role: 'ai', text: aiErrorText(err) };
      showToast(aiErrorText(err));
    } finally {
      aiBusy = false;
      renderMain(); saveState();
    }
  }

  document.addEventListener('submit', async (e) => {
    e.preventDefault();
    const m = ms();

    if (e.target.id === 'supabase-cfg-form') {
      try {
        const supabaseUrl = document.getElementById('cfg-sb-url').value.trim();
        const supabaseAnonKey = document.getElementById('cfg-sb-anon').value.trim();
        DB.saveRuntimeConfig({ supabaseUrl, supabaseAnonKey });
        document.getElementById('auth-modal').classList.remove('open');
        showToast(DB.isSupabaseMode() ? t('backendLive') : t('backendMock'));
        await refreshLiveData();
      } catch (err) {
        showToast(err.message === 'SERVICE_ROLE_FORBIDDEN' ? t('serviceRoleErr') : err.message);
      }
      return;
    }

    if (e.target.id === 'recovery-form') {
      const p1 = document.getElementById('recovery-pass').value;
      const p2 = document.getElementById('recovery-pass2').value;
      if (!p1 || p1.length < 6) { live.authError = t('passwordTooShort'); renderAuthModal(); return; }
      if (p1 !== p2) { live.authError = t('passwordsMismatch'); renderAuthModal(); return; }
      try {
        await DB.updatePassword(p1);
        live.recovery = false;
        live.authError = '';
        live.authNotice = '';
        try { window.history.replaceState({}, '', window.location.pathname + window.location.search); } catch (_) {}
        document.getElementById('auth-modal').classList.remove('open');
        showToast(t('passwordUpdated'));
        await refreshLiveData();
        showToast(t('passwordUpdated'));
      } catch (err) {
        live.authError = friendlyAuthError(err);
        renderAuthModal();
      }
      return;
    }

    if (e.target.id === 'auth-form') {
      const email = document.getElementById('auth-email').value.trim();
      try {
        live.authError = '';
        live.authNotice = '';
        const password = document.getElementById('auth-pass').value;
        if (live.authTab === 'signup') {
          if (!password || password.length < 6) throw new Error('PASSWORD_TOO_SHORT');
          const res = await DB.signUp({
            email, password,
            fullName: document.getElementById('auth-name').value.trim(),
            locale: document.getElementById('auth-locale').value,
            timezone: document.getElementById('auth-tz').value.trim() || DB.detectTimezone(),
          });
          if (!res || !res.session) {
            live.authTab = 'signin';
            live.authNotice = t('confirmEmailNotice');
            renderAuthModal();
            const el2 = document.getElementById('auth-email');
            if (el2) el2.value = email;
            return;
          }
        } else {
          await DB.signIn({ email, password });
        }
        document.getElementById('auth-modal').classList.remove('open');
        await refreshLiveData();
      } catch (err) {
        live.authError = friendlyAuthError(err);
        renderAuthModal();
        const el2 = document.getElementById('auth-email');
        if (el2) el2.value = email;
      }
      return;
    }

    if (e.target.id === 'org-form') {
      try {
        const mode = document.getElementById('new-org-mode').value;
        const org = await DB.createOrganization({
          name: document.getElementById('new-org-name').value.trim(),
          mode,
          country: document.getElementById('new-org-country').value.trim().toUpperCase(),
          currency: DB.normalizeCurrency(document.getElementById('new-org-currency').value),
          timezone: document.getElementById('new-org-tz').value.trim() || DB.detectTimezone(),
          defaultLocale: document.getElementById('new-org-locale').value,
          enabledModules: window.PRISM_MODES[mode].defaultModules,
        });
        live.activeOrgId = org.id;
        live.attendanceDateTouched = false;
        e.target.reset();
        document.getElementById('org-modal').classList.remove('open');
        showToast(org.name);
        await refreshLiveData();
        showToast(org.name);
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    if (e.target.id === 'invite-form') {
      try {
        const res = await DB.inviteMember({
          orgId: activeOrg().id,
          email: document.getElementById('invite-email').value.trim(),
          role: document.getElementById('invite-role').value,
          containerId: document.getElementById('invite-container').value || null,
        });
        e.target.reset();
        document.getElementById('invite-modal').classList.remove('open');
        clearMemberManagement();
        await refreshLiveData();
        ensureMemberManagement(true);
        showToast(`${res.status}: ${res.email}`);
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    if (e.target.id === 'course-form') {
      if (!can.createCourse()) return;
      const title = document.getElementById('new-course-title').value.trim();
      const code = document.getElementById('new-course-code').value.trim();
      const priceCurrency = (isLiveAuthed() && activeOrg() && activeOrg().currency) || 'PKR';
      const priceMinor = DB.majorToMinor(document.getElementById('new-course-price').value || 0, priceCurrency);
      if (isLiveAuthed() && activeOrg()) {
        try {
          const c = await DB.createContainer(activeOrg().id, {
            title, code,
            category: document.getElementById('new-course-category').value.trim() || 'General',
            cohort: document.getElementById('new-course-cohort').value.trim(),
            accent: document.getElementById('new-course-accent').value,
            description: document.getElementById('new-course-desc').value.trim(),
            priceMinor,
            currency: priceCurrency,
          });
          const firstModule = await DB.createModule(activeOrg().id, c.id, 'Module 1', 0);
          ms().activeCourseId = c.id;
          e.target.reset();
          document.getElementById('course-modal').classList.remove('open');
          await refreshAfterCreate([['containers', c], ['modules', firstModule, true]], `${t('createdToast')}: ${title}`);
        } catch (err) {
          showToast(err.message);
        }
        return;
      }
      const id = `c-${Date.now()}`;
      m.data.courses.unshift({
        id, title, code,
        category: document.getElementById('new-course-category').value.trim() || 'General',
        instructor: window.PRISM_ROLES.find((r) => r.id === state.role).user,
        cohort: document.getElementById('new-course-cohort').value.trim() || 'New Cohort',
        enrolled: 1,
        priceMinor,
        currency: priceCurrency,
        modules: [],
        accent: document.getElementById('new-course-accent').value,
        description: document.getElementById('new-course-desc').value.trim() || 'Fresh curriculum ready to customize.',
        lessons: [{
          id: `l-${Date.now()}`, title: 'Welcome & Roadmap', duration: '08:00', type: 'video', completed: false,
          summary: 'Overview of outcomes and starter steps.',
          checkpoint: { time: '04:00', question: 'Where do you save lesson notes?', options: ['Notes tab', 'Nowhere', 'Only on paper'], correct: 0 },
          resources: ['Syllabus.pdf'],
        }],
      });
      e.target.reset();
      document.getElementById('course-modal').classList.remove('open');
      showToast(`Created: ${title}`);
      render();
      return;
    }

    if (e.target.id === 'module-form') {
      if (!isLiveAuthed() || !activeOrg() || !can.addLesson()) return;
      const course = getActiveCourse();
      if (!course) return;
      try {
        const modTitle = document.getElementById('new-module-title').value.trim();
        const createdModule = await DB.createModule(activeOrg().id, course.id, modTitle, (course.modules || []).length);
        e.target.reset();
        document.getElementById('module-modal').classList.remove('open');
        await refreshAfterCreate([['modules', createdModule, true]], `${t('createdToast')}: ${modTitle}`);
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    if (e.target.id === 'lesson-form') {
      if (!can.addLesson()) return;
      const course = getActiveCourse();
      if (!course) return;
      const title = document.getElementById('new-lesson-title').value.trim();
      const rawEmbed = document.getElementById('new-lesson-embed').value.trim();
      let safeEmbed = '';
      if (rawEmbed) {
        try {
          safeEmbed = DB.normalizeVideoEmbedUrl(rawEmbed);
        } catch (_) {
          showToast(t('invalidEmbedErr'));
          return;
        }
      }
      if (isLiveAuthed() && activeOrg()) {
        try {
          let modId = document.getElementById('new-lesson-module').value;
          let createdMod = null;
          if (!modId) {
            const firstMod = course.modules && course.modules[0];
            if (firstMod) modId = firstMod.id;
            else {
              createdMod = await DB.createModule(activeOrg().id, course.id, 'Module 1', 0);
              modId = createdMod.id;
            }
          }
          const created = await DB.createLesson(activeOrg().id, course.id, modId, {
            title,
            duration: document.getElementById('new-lesson-duration').value.trim() || '10:00',
            lessonType: document.getElementById('new-lesson-type').value,
            videoEmbedUrl: safeEmbed,
            summary: document.getElementById('new-lesson-summary').value.trim(),
            position: course.lessons.length,
          });
          ms().activeLessonId = created.id;
          e.target.reset();
          document.getElementById('lesson-modal').classList.remove('open');
          await refreshAfterCreate(
            createdMod ? [['modules', createdMod, true], ['lessons', created, true]] : [['lessons', created, true]],
            `${t('createdToast')}: ${title}`
          );
        } catch (err) {
          showToast(err.message);
        }
        return;
      }
      const id = `l-${Date.now()}`;
      course.lessons.push({
        id, title,
        duration: document.getElementById('new-lesson-duration').value.trim() || '10:00',
        type: document.getElementById('new-lesson-type').value,
        videoEmbedUrl: safeEmbed,
        completed: false,
        summary: document.getElementById('new-lesson-summary').value.trim() || 'New lesson content.',
        checkpoint: null,
        resources: ['Lesson-Notes.pdf'],
      });
      ms().activeLessonId = id;
      e.target.reset();
      document.getElementById('lesson-modal').classList.remove('open');
      showToast(`Added: ${title}`);
      render();
      return;
    }

    if (e.target.id === 'note-form') {
      const txt = document.getElementById('note-input').value.trim();
      if (!txt) return;
      if (txt.length > 4000) { showToast(t('noteTooLong')); return; }
      const lesson = getActiveLesson(getActiveCourse());
      if (!lesson) return;
      const tsRaw = document.getElementById('note-timestamp').value;
      const tsSeconds = DB.parseTimestampToSeconds(tsRaw);
      if (Number.isNaN(tsSeconds)) { showToast(t('invalidNoteTimestamp')); return; }
      if (isLiveAuthed() && activeOrg()) {
        try {
          const created = await DB.createLessonNote({
            orgId: activeOrg().id, lessonId: lesson.id, body: txt, timestampSeconds: tsSeconds,
          });
          live.lessonNotes[lesson.id] = live.lessonNotes[lesson.id] || [];
          if (!live.lessonNotes[lesson.id].find((n) => n.id === created.id)) {
            live.lessonNotes[lesson.id].unshift(created);
          }
          delete live.lessonNotesError[lesson.id];
          e.target.reset();
          showToast(t('noteSaved'));
          renderMain();
        } catch (err) {
          showToast(err.message === 'INVALID_NOTE_BODY' ? t('noteTooLong')
            : err.message === 'INVALID_NOTE_TIMESTAMP' ? t('invalidNoteTimestamp')
            : err.message);
        }
        return;
      }
      m.data.notes[lesson.id] = m.data.notes[lesson.id] || [];
      m.data.notes[lesson.id].unshift({
        id: `n-${Date.now()}`,
        time: DB.formatTimestampSeconds(tsSeconds),
        text: txt,
      });
      e.target.reset();
      showToast(t('noteSaved')); renderMain(); saveState(); return;
    }

    if (e.target.id === 'ai-form') {
      const inp = document.getElementById('ai-input');
      if (!inp.value.trim()) return;
      pushAiReply(inp.value.trim()); return;
    }

    if (e.target.id === 'qa-form') {
      const txt = document.getElementById('qa-input').value.trim();
      if (!txt) return;
      if (txt.length > 2000) { showToast(t('qaBodyTooLong')); return; }
      const lesson = getActiveLesson(getActiveCourse());
      if (!lesson) return;
      if (isLiveAuthed() && activeOrg()) {
        try {
          const created = await DB.createLessonQuestion({
            orgId: activeOrg().id, lessonId: lesson.id, body: txt,
          });
          const cache = live.lessonQa[lesson.id] || { questions: [], answers: [] };
          if (!cache.questions.find((q) => q.id === created.id)) cache.questions.unshift(created);
          live.lessonQa[lesson.id] = cache;
          delete live.lessonQaError[lesson.id];
          e.target.reset();
          showToast(t('questionPosted'));
          renderMain();
        } catch (err) {
          showToast(err.message === 'INVALID_QA_BODY' ? t('qaBodyTooLong') : err.message);
        }
        return;
      }
      normalizeMockQa(lesson.id).unshift({
        id: `q-${Date.now()}`,
        author: window.PRISM_ROLES.find((r) => r.id === state.role).user,
        role: state.role, time: 'Just now', text: txt, answers: [],
      });
      e.target.reset();
      showToast(t('questionPosted')); renderMain(); saveState(); return;
    }

    if (e.target.classList && e.target.classList.contains('qa-answer-form')) {
      const questionId = e.target.dataset.questionId;
      const input = e.target.querySelector('.qa-answer-input');
      const txt = input ? input.value.trim() : '';
      if (!txt || !questionId) return;
      if (txt.length > 2000) { showToast(t('qaBodyTooLong')); return; }
      const lesson = getActiveLesson(getActiveCourse());
      if (!lesson) return;
      if (isLiveAuthed() && activeOrg()) {
        try {
          const created = await DB.createLessonAnswer({
            orgId: activeOrg().id, questionId, body: txt,
          });
          const cache = live.lessonQa[lesson.id] || { questions: [], answers: [] };
          if (!cache.answers.find((a) => a.id === created.id)) cache.answers.push(created);
          live.lessonQa[lesson.id] = cache;
          delete live.lessonQaError[lesson.id];
          e.target.reset();
          showToast(t('answerPosted'));
          renderMain();
        } catch (err) {
          showToast(err.message === 'INVALID_QA_BODY' ? t('qaBodyTooLong') : err.message);
        }
        return;
      }
      const question = normalizeMockQa(lesson.id).find((q) => q.id === questionId);
      if (!question) return;
      question.answers.push({
        id: `a-${Date.now()}`,
        author: window.PRISM_ROLES.find((r) => r.id === state.role).user,
        role: state.role, time: 'Just now', text: txt, isAccepted: false,
      });
      e.target.reset();
      showToast(t('answerPosted')); renderMain(); saveState(); return;
    }

    if (e.target.id === 'resource-form') {
      if (!can.manageResources()) return;
      const title = document.getElementById('resource-title').value.trim();
      const url = document.getElementById('resource-url').value.trim();
      const lesson = getActiveLesson(getActiveCourse());
      if (!lesson) return;
      if (isLiveAuthed() && activeOrg()) {
        try {
          const created = await DB.createLessonResource({
            orgId: activeOrg().id, lessonId: lesson.id, title, url,
          });
          live.lessonResources[lesson.id] = live.lessonResources[lesson.id] || [];
          if (!live.lessonResources[lesson.id].find((r) => r.id === created.id)) {
            live.lessonResources[lesson.id].unshift(created);
          }
          delete live.lessonResourcesError[lesson.id];
          e.target.reset();
          showToast(t('resourceAdded'));
          renderMain();
        } catch (err) {
          showToast(err.message === 'INVALID_RESOURCE_TITLE' || err.message === 'INVALID_RESOURCE_URL'
            ? t('invalidResource') : err.message);
        }
        return;
      }
      // Mock: validate the same way db.js does (https URL, title length).
      let valid = Boolean(title) && title.length <= 180 && url.length <= 2048 && !/\s/.test(url);
      if (valid) {
        try {
          const parsed = new URL(url);
          valid = parsed.protocol === 'https:' && Boolean(parsed.hostname)
            && (parsed.hostname === 'localhost' || parsed.hostname.includes('.'));
        } catch (err) { valid = false; }
      }
      if (!valid) { showToast(t('invalidResource')); return; }
      normalizeMockResources(lesson).unshift({
        id: `res-${Date.now()}`, title, url, resource_type: DB.detectResourceType(url),
      });
      e.target.reset();
      showToast(t('resourceAdded')); renderMain(); saveState(); return;
    }

    if (e.target.id === 'resource-upload-form') {
      if (!can.manageResources()) return;
      const fileInput = document.getElementById('resource-file');
      const file = fileInput && fileInput.files && fileInput.files[0];
      const title = document.getElementById('resource-file-title').value.trim();
      const lesson = getActiveLesson(getActiveCourse());
      if (!lesson) return;
      if (!file) { showToast(t('chooseFileFirst')); return; }
      if (Number(file.size) > 10 * 1024 * 1024) { showToast(t('fileTooLarge')); return; }
      if (isLiveAuthed() && activeOrg()) {
        try {
          showToast(t('fileUploading'));
          const created = await DB.uploadLessonFile({
            orgId: activeOrg().id, lessonId: lesson.id, file, title,
          });
          live.lessonResources[lesson.id] = live.lessonResources[lesson.id] || [];
          if (!live.lessonResources[lesson.id].find((r) => r.id === created.id)) {
            live.lessonResources[lesson.id].unshift(created);
          }
          delete live.lessonResourcesError[lesson.id];
          e.target.reset();
          showToast(t('fileUploaded'));
          renderMain();
        } catch (err) {
          showToast(err.message === 'FILE_TOO_LARGE' ? t('fileTooLarge')
            : err.message === 'FILE_TYPE_NOT_ALLOWED' ? t('fileTypeNotAllowed')
            : err.message === 'STORAGE_BUCKET_MISSING' ? t('storageNotReady')
            : err.message);
        }
        return;
      }
      // Mock: simulate the upload locally (file itself is not stored).
      normalizeMockResources(lesson).unshift({
        id: `res-${Date.now()}`, title: title || file.name, url: '',
        file_name: file.name, file_size: file.size,
        resource_type: DB.detectResourceType(file.name),
      });
      e.target.reset();
      showToast(t('fileUploaded')); renderMain(); saveState(); return;
    }

    if (e.target.id === 'quiz-form') {
      if (!can.createQuiz()) return;
      const lesson = getActiveLesson(getActiveCourse());
      if (!lesson) return;
      const quizTitle = document.getElementById('new-quiz-title').value.trim();
      const passPercent = Number(document.getElementById('new-quiz-pass').value);
      const questions = [];
      let valid = Boolean(quizTitle) && Number.isInteger(passPercent) && passPercent >= 1 && passPercent <= 100;
      e.target.querySelectorAll('.quiz-q-block').forEach((block) => {
        const prompt = block.querySelector('.quiz-q-prompt').value.trim();
        const rawOptions = Array.from(block.querySelectorAll('.quiz-q-option')).map((i) => i.value.trim());
        const correctRaw = Number(block.querySelector('.quiz-q-correct').value);
        const options = rawOptions.filter(Boolean);
        // Correct index must point at a filled option; remap after dropping empties.
        const correct = rawOptions.slice(0, correctRaw + 1).filter(Boolean).length - 1;
        if (!prompt || options.length < 2 || !rawOptions[correctRaw]) valid = false;
        questions.push({ prompt, options, correct_option: correct });
      });
      if (!valid || !questions.length) { showToast(t('invalidQuiz')); return; }
      try {
        if (isLiveAuthed() && activeOrg()) {
          const created = await DB.createQuiz({
            orgId: activeOrg().id, lessonId: lesson.id, title: quizTitle, passPercent, questions,
          });
          const cache = live.lessonQuizzes[lesson.id] || { quizzes: [], attempts: [] };
          if (!cache.quizzes.find((q) => q.id === created.id)) cache.quizzes.unshift(created);
          live.lessonQuizzes[lesson.id] = cache;
          delete live.lessonQuizzesError[lesson.id];
          e.target.reset();
          document.getElementById('quiz-modal').classList.remove('open');
          state.playerTab = 'quiz';
          showToast(t('quizCreated'));
          renderMain();
        } else {
          const quizId = `qz-${Date.now()}`;
          normalizeMockQuizzes(lesson.id).unshift({
            id: quizId,
            title: quizTitle,
            passPercent,
            author: window.PRISM_ROLES.find((r) => r.id === state.role).user,
            questions: questions.map((q, i) => ({
              id: `${quizId}-q${i + 1}`, prompt: q.prompt, options: q.options, correct: q.correct_option,
            })),
            attempts: [],
          });
          e.target.reset();
          document.getElementById('quiz-modal').classList.remove('open');
          state.playerTab = 'quiz';
          showToast(t('quizCreated'));
          renderMain(); saveState();
        }
      } catch (err) {
        showToast(err.message === 'INVALID_QUIZ' ? t('invalidQuiz') : err.message);
      }
      return;
    }

    if (e.target.classList && e.target.classList.contains('quiz-attempt-form')) {
      const quizId = e.target.dataset.quizId;
      const lesson = getActiveLesson(getActiveCourse());
      if (!lesson || !quizId) return;
      const ui = quizUi[quizId] || {};
      const answers = {};
      e.target.querySelectorAll('input[type="radio"]:checked').forEach((input) => {
        answers[input.dataset.quizQuestion] = Number(input.value);
      });
      if (!ui.questions || Object.keys(answers).length < ui.questions.length) {
        showToast(t('answerAllQuestions'));
        return;
      }
      try {
        if (isLiveAuthed() && activeOrg()) {
          const attempt = await DB.submitQuizAttempt(quizId, answers);
          const cache = live.lessonQuizzes[lesson.id] || { quizzes: [], attempts: [] };
          if (!cache.attempts.find((a) => a.id === attempt.id)) cache.attempts.unshift(attempt);
          live.lessonQuizzes[lesson.id] = cache;
          quizUi[quizId] = {
            result: {
              scorePercent: attempt.score_percent,
              correctCount: attempt.correct_count,
              totalQuestions: attempt.total_questions,
              passed: Boolean(attempt.passed),
            },
          };
          showToast(t('quizSubmittedToast'));
          renderMain();
        } else {
          const quiz = normalizeMockQuizzes(lesson.id).find((q) => q.id === quizId);
          if (!quiz) return;
          const total = quiz.questions.length;
          const correctCount = quiz.questions.filter((qq) => answers[qq.id] === qq.correct).length;
          const scorePercent = total ? Math.round((correctCount / total) * 100) : 0;
          const passed = scorePercent >= quiz.passPercent;
          const roleObj = window.PRISM_ROLES.find((r) => r.id === state.role);
          quiz.attempts.unshift({
            id: `qa-${Date.now()}`, author: roleObj.user, role: state.role,
            scorePercent, correctCount, totalQuestions: total, passed, time: 'Just now',
          });
          quizUi[quizId] = { result: { scorePercent, correctCount, totalQuestions: total, passed } };
          showToast(t('quizSubmittedToast'));
          renderMain(); saveState();
        }
      } catch (err) {
        showToast(err.message === 'INVALID_QUIZ_ANSWERS' ? t('answerAllQuestions') : err.message);
      }
      return;
    }

    if (e.target.id === 'grade-form') {
      if (!can.grade()) return;
      const selected = m.data.assignments.find((a) => a.id === m.selectedAssignmentId);
      if (!selected) return;
      selected.score = Number(document.getElementById('grade-score').value);
      selected.feedback = document.getElementById('grade-feedback').value.trim();
      selected.status = 'graded';
      const next = m.data.assignments.find((a) => a.status === 'pending');
      if (next) m.selectedAssignmentId = next.id;
      showToast(`Graded ${selected.student} (${selected.score}%)`); render(); return;
    }

    if (e.target.id === 'student-submit-form') {
      const selected = m.data.assignments.find((a) => a.id === m.selectedAssignmentId && a.isMine);
      if (!selected) return;
      selected.submissionText = document.getElementById('student-work-text').value.trim();
      selected.submittedAt = 'Just now';
      showToast('Submitted'); renderMain(); saveState(); return;
    }

    if (e.target.id === 'verify-form') {
      await runPublicVerify(document.getElementById('verify-id-input').value.trim());
      return;
    }

    if (e.target.id === 'assignment-form') {
      if (!isLiveAuthed() || !activeOrg() || !can.grade()) return;
      try {
        const dueRaw = document.getElementById('new-assign-due').value;
        const assignTitle = document.getElementById('new-assign-title').value.trim();
        const createdAssign = await DB.createAssignment(activeOrg().id, {
          containerId: document.getElementById('new-assign-container').value,
          title: assignTitle,
          maxScore: Number(document.getElementById('new-assign-max').value || 100),
          dueAt: dueRaw ? DB.zonedDateTimeToUtcIso(dueRaw, '23:59:59', activeOrg().timezone || DB.detectTimezone()) : null,
          instructions: document.getElementById('new-assign-instructions').value.trim(),
        });
        e.target.reset();
        document.getElementById('assignment-modal').classList.remove('open');
        await refreshAfterCreate([['assignments', createdAssign]], `${t('createdToast')}: ${assignTitle}`);
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    if (e.target.id === 'live-grade-form') {
      if (!isLiveAuthed() || !can.grade()) return;
      const subId = e.target.dataset.subId;
      try {
        const score = Number(document.getElementById('live-grade-score').value);
        const feedback = document.getElementById('live-grade-feedback').value.trim();
        const graded = await DB.gradeSubmission(subId, { score, feedback });
        await refreshAfterCreate([['submissions', graded]], `${t('graded')} (${score})`);
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    if (e.target.id === 'live-student-submit-form') {
      if (!isLiveAuthed() || !activeOrg()) return;
      const assignId = e.target.dataset.assignId;
      try {
        const submitted = await DB.submitAssignment(activeOrg().id, {
          assignmentId: assignId,
          body: document.getElementById('live-student-work').value.trim(),
        });
        await refreshAfterCreate([['submissions', submitted]], t('workSubmitted'));
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    if (e.target.id === 'receipt-form') {
      const feeId = document.getElementById('receipt-fee-id').value;
      const mode = document.getElementById('receipt-fee-mode').value;
      const method = document.getElementById('receipt-method').value;
      const reference = document.getElementById('receipt-reference').value.trim();
      const receiptUrl = document.getElementById('receipt-url').value.trim();
      if (receiptUrl && !/^https:\/\//i.test(receiptUrl)) { showToast(t('receiptInvalidUrl')); return; }
      if (!reference && !receiptUrl) { showToast(t('receiptReferenceRequired')); return; }
      try {
        if (mode === 'live') {
          if (!isLiveAuthed()) return;
          const fee = await DB.submitFeeReceipt(feeId, { method, receiptUrl, reference });
          document.getElementById('receipt-modal').classList.remove('open');
          e.target.reset();
          await refreshAfterCreate([['fees', fee]], t('receiptSubmittedToast'));
        } else {
          const f = ms().data.fees.find((x) => x.id === feeId);
          if (!f || !f.isMine || f.status !== 'pending') return;
          f.method = method;
          f.receiptReference = reference;
          f.receiptUrl = receiptUrl;
          f.receiptSubmittedAt = new Date().toISOString();
          document.getElementById('receipt-modal').classList.remove('open');
          e.target.reset();
          showToast(t('receiptSubmittedToast'));
          renderMain(); saveState();
        }
      } catch (err) {
        showToast(err.message === 'RECEIPT_URL_MUST_BE_HTTPS' ? t('receiptInvalidUrl')
          : err.message === 'RECEIPT_REFERENCE_REQUIRED' ? t('receiptReferenceRequired')
          : err.message);
      }
      return;
    }

    if (e.target.id === 'fee-form') {
      if (!isLiveAuthed() || !activeOrg() || !can.manageFees()) return;
      try {
        const feeCurrency = DB.normalizeCurrency(
          document.getElementById('new-fee-currency').value || activeOrg().currency || 'PKR'
        );
        const createdFee = await DB.createFeeRecord(activeOrg().id, {
          userId: document.getElementById('new-fee-member').value,
          containerId: document.getElementById('new-fee-container').value || null,
          itemLabel: document.getElementById('new-fee-item').value.trim(),
          amountMinor: DB.majorToMinor(document.getElementById('new-fee-amount').value || 0, feeCurrency),
          currency: feeCurrency,
          method: document.getElementById('new-fee-method').value.trim() || 'manual',
        });
        e.target.reset();
        document.getElementById('fee-modal').classList.remove('open');
        await refreshAfterCreate([['fees', createdFee]], `${t('createdToast')}: ${DB.formatMoney(createdFee.amount_minor, createdFee.currency, state.lang)}`);
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    if (e.target.id === 'cert-form') {
      if (!isLiveAuthed() || !activeOrg() || !can.issueCert()) return;
      try {
        const instructorName = document.getElementById('new-cert-instructor').value.trim();
        const cert = await DB.issueCertificate(activeOrg().id, {
          userId: document.getElementById('new-cert-member').value,
          holderName: document.getElementById('new-cert-holder').value.trim(),
          courseTitle: document.getElementById('new-cert-course').value.trim(),
          instructorName,
          timezone: activeOrg().timezone || DB.detectTimezone(),
        });
        e.target.reset();
        document.getElementById('cert-modal').classList.remove('open');
        await refreshAfterCreate(
          [['certificates', Object.assign({}, cert, { instructor_name: cert.instructor_name || instructorName })]],
          `${t('certIssued')}: ${cert.verify_id}`
        );
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    if (e.target.id === 'timetable-form') {
      if (!can.manageTimetable()) return;
      const ttContainer = document.getElementById('new-tt-container').value || null;
      const ttTitle = document.getElementById('new-tt-title').value.trim();
      const ttDay = Number(document.getElementById('new-tt-day').value);
      const ttStart = document.getElementById('new-tt-start').value;
      const ttEnd = document.getElementById('new-tt-end').value;
      const ttRoom = document.getElementById('new-tt-room').value.trim();
      const ttTeacher = document.getElementById('new-tt-teacher').value.trim();
      if (!Number.isInteger(ttDay) || ttDay < 0 || ttDay > 6 || !ttStart || !ttEnd || ttEnd <= ttStart) {
        showToast(t('invalidTimetable'));
        return;
      }
      try {
        if (isLiveAuthed() && activeOrg()) {
          const created = await DB.createTimetableEntry({
            orgId: activeOrg().id, containerId: ttContainer, title: ttTitle,
            dayOfWeek: ttDay, startTime: ttStart, endTime: ttEnd,
            room: ttRoom, teacherName: ttTeacher,
          });
          if (!live.timetable) live.timetable = [];
          if (!live.timetable.find((x) => x.id === created.id)) live.timetable.push(created);
          e.target.reset();
          document.getElementById('timetable-modal').classList.remove('open');
          showToast(t('timetableAdded'));
          renderMain();
          ensureTimetable(true);
        } else {
          ms().data.timetable = ms().data.timetable || [];
          ms().data.timetable.push({
            id: `tt-${Date.now()}`, containerId: ttContainer, title: ttTitle,
            dayOfWeek: ttDay, startTime: ttStart, endTime: ttEnd,
            room: ttRoom, teacherName: ttTeacher,
          });
          e.target.reset();
          document.getElementById('timetable-modal').classList.remove('open');
          showToast(t('timetableAdded'));
          renderMain(); saveState();
        }
      } catch (err) {
        showToast(String(err.message || '').startsWith('INVALID_TIMETABLE') ? t('invalidTimetable') : err.message);
      }
      return;
    }

    if (e.target.id === 'announcement-form') {
      if (!can.createAnnouncement()) return;
      const annTitle = document.getElementById('new-announcement-title').value.trim();
      const annBody = document.getElementById('new-announcement-body').value.trim();
      const annPinned = document.getElementById('new-announcement-pinned').checked;
      if (!annTitle) return;
      try {
        if (isLiveAuthed() && activeOrg()) {
          const created = await DB.createAnnouncement({
            orgId: activeOrg().id, title: annTitle, body: annBody, pinned: annPinned,
          });
          e.target.reset();
          document.getElementById('announcement-modal').classList.remove('open');
          await refreshAfterCreate([['announcements', created]], t('announcementPublished'));
        } else {
          const roleObj = window.PRISM_ROLES.find((r) => r.id === state.role);
          ms().data.announcements = ms().data.announcements || [];
          ms().data.announcements.unshift({
            id: `ann-${Date.now()}`, author: roleObj.user, authorRole: state.role,
            title: annTitle, body: annBody, pinned: annPinned, time: 'Just now',
            published_at: new Date().toISOString(),
          });
          e.target.reset();
          document.getElementById('announcement-modal').classList.remove('open');
          showToast(t('announcementPublished'));
          renderMain(); saveState();
        }
      } catch (err) {
        showToast(err.message === 'INVALID_ANNOUNCEMENT_TITLE' ? t('titleField') : err.message);
      }
      return;
    }

    if (e.target.classList && e.target.classList.contains('reply-form')) {
      const postId = e.target.dataset.postId;
      const input = e.target.querySelector('.reply-input');
      const txt = input ? input.value.trim() : '';
      if (!txt || !postId) return;
      if (txt.length > 2000) { showToast(t('replyTooLong')); return; }
      try {
        if (isLiveAuthed() && activeOrg()) {
          const created = await DB.createCommunityReply({ orgId: activeOrg().id, postId, body: txt });
          if (!live.communitySocial) live.communitySocial = { likes: [], replies: [], leaderboard: [] };
          if (!live.communitySocial.replies.find((r) => r.id === created.id)) {
            live.communitySocial.replies.push(created);
          }
          live.expandedReplies[postId] = true;
          e.target.reset();
          showToast(t('replyPosted'));
          renderMain();
          ensureCommunitySocial(true);
        } else {
          const post = ms().data.community.find((x) => x.id === postId);
          if (!post) return;
          const roleObj = window.PRISM_ROLES.find((r) => r.id === state.role);
          if (!Array.isArray(post.replies)) post.replies = [];
          post.replies.push({
            id: `r-${Date.now()}`, author: roleObj.user, role: state.role, time: 'Just now', text: txt,
          });
          post.comments = Math.max(post.replies.length, (post.comments || 0) + 1);
          live.expandedReplies[postId] = true;
          adjustMockXp(roleObj.user, 5);
          e.target.reset();
          showToast(t('replyPosted'));
          renderMain(); saveState();
        }
      } catch (err) {
        showToast(err.message === 'INVALID_REPLY_BODY' ? t('replyTooLong') : err.message);
      }
      return;
    }

    if (e.target.id === 'post-form') {
      if (isLiveAuthed() && activeOrg()) {
        try {
          const createdPost = await DB.createCommunityPost(activeOrg().id, {
            tag: document.getElementById('post-tag').value,
            title: document.getElementById('post-title').value.trim(),
            body: document.getElementById('post-body').value.trim(),
          });
          e.target.reset();
          state.communityFilter = 'All';
          await refreshAfterCreate([['community', createdPost]], t('postPublished'));
          ensureCommunitySocial(true);
        } catch (err) {
          showToast(err.message);
        }
        return;
      }
      const roleObj = window.PRISM_ROLES.find((r) => r.id === state.role);
      m.data.community.unshift({
        id: `p-${Date.now()}`, author: roleObj.user, role: roleObj.label, initials: roleObj.initials,
        tag: document.getElementById('post-tag').value, time: 'Just now',
        title: document.getElementById('post-title').value.trim(),
        body: document.getElementById('post-body').value.trim(),
        likes: 0, liked: false, comments: 0, replies: [],
      });
      adjustMockXp(roleObj.user, 10);
      state.communityFilter = 'All'; showToast(t('postPublished')); renderMain(); saveState();
    }
  });

  render();
  if (urlVerifyId) {
    runPublicVerify(urlVerifyId);
  }
  if (DB.isSupabaseMode()) {
    DB.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') openRecoveryDialog();
      refreshLiveData();
    });
    if (live.recovery) {
      openRecoveryDialog();
      DB.consumeRecoveryFromUrl()
        .then(() => refreshLiveData())
        .catch((err) => { live.authError = friendlyAuthError(err); renderAuthModal(); });
    } else {
      refreshLiveData();
    }
  } else {
    live.booting = false;
    live.loading = false;
    render();
  }
})();
