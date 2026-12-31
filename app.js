/* Prism Universal LMS — Interactive Engine v2 (6 Modes, RBAC, Real QR, Full Shell i18n) */
(() => {
  const STORAGE_KEY = 'prism_lms_state_v2';

  const ICONS = {
    overview: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    player: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9"/><polygon points="10 8 16 12 10 16 10 8" fill="currentColor" stroke="none"/></svg>',
    assignments: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m9 14 2 2 4-4"/></svg>',
    community: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    attendance: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="4" width="18" height="17" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="m9 15 2 2 4-4"/></svg>',
    fees: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
    certificates: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="8" r="5"/><path d="m8.2 12.6-1.2 8.4L12 18l5 3-1.2-8.4"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>',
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
      modules: clone(window.PRISM_MODES[modeId].defaultModules),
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
  let playTimer = null;
  let cmdIndex = 0;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const base = defaultState();
        const merged = Object.assign(base, parsed);
        // Ensure any newly added mode exists cleanly
        Object.keys(window.PRISM_MODES).forEach((id) => {
          if (!merged.modeStates || !merged.modeStates[id]) {
            merged.modeStates = merged.modeStates || {};
            merged.modeStates[id] = makeModeState(id);
          }
        });
        if (!window.PRISM_MODES[merged.mode]) merged.mode = 'school';
        return merged;
      }
    } catch (_) {}
    return defaultState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  const ms = () => state.modeStates[state.mode];
  const modeCfg = () => window.PRISM_MODES[state.mode];
  const terms = () => (state.lang === 'ur' ? modeCfg().urduTerms : modeCfg().terms);
  const t = (key) => (window.PRISM_I18N[state.lang] && window.PRISM_I18N[state.lang][key]) || window.PRISM_I18N.en[key] || key;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  /* RBAC Permissions */
  const can = {
    createCourse: () => state.role === 'admin' || state.role === 'teacher',
    addLesson: () => state.role === 'admin' || state.role === 'teacher',
    grade: () => state.role === 'admin' || state.role === 'teacher',
    markAttendance: () => state.role === 'admin' || state.role === 'teacher',
    manageFees: () => state.role === 'admin',
    viewFees: () => state.role === 'admin' || state.role === 'student',
    issueCert: () => state.role === 'admin' || state.role === 'teacher',
    manageSettings: () => state.role === 'admin',
  };

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function courseProgress(course) {
    if (!course.lessons.length) return 0;
    return Math.round((course.lessons.filter((l) => l.completed).length / course.lessons.length) * 100);
  }

  function getActiveCourse() {
    const m = ms();
    return m.data.courses.find((c) => c.id === m.activeCourseId) || m.data.courses[0];
  }

  function getActiveLesson(course) {
    if (!course) return null;
    const m = ms();
    return course.lessons.find((l) => l.id === m.activeLessonId) || course.lessons[0] || null;
  }

  function applyShellAttributes() {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.documentElement.setAttribute('dir', state.lang === 'ur' ? 'rtl' : 'ltr');
    document.documentElement.setAttribute('lang', state.lang);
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
    set('lbl-c-desc', t('descField'));
    set('btn-c-cancel', t('cancel'));
    set('btn-c-submit', t('create'));

    set('lesson-modal-title', `${t('addLesson')}`);
    set('lbl-l-title', t('titleField'));
    set('lbl-l-dur', t('durationField'));
    set('lbl-l-type', t('formatField'));
    set('lbl-l-sum', t('summaryField'));
    set('btn-l-cancel', t('cancel'));
    set('btn-l-submit', t('addToCourse'));

    const cmdInp = document.getElementById('cmd-input');
    if (cmdInp) cmdInp.placeholder = t('cmdPlaceholder');
  }

  function renderChrome() {
    applyShellAttributes();
    syncModalLabels();
    const mc = modeCfg();
    const tr = terms();
    const m = ms();
    const roleObj = window.PRISM_ROLES.find((r) => r.id === state.role) || window.PRISM_ROLES[0];

    document.getElementById('brand-org').textContent = state.lang === 'ur' ? mc.urduOrg : mc.orgName;
    document.getElementById('active-workspace-label').textContent = t('activeNow');
    document.getElementById('mobile-role-label').textContent = t('switchRole');
    document.getElementById('search-placeholder').textContent = t('searchPlaceholder');

    const modeOpts = Object.values(window.PRISM_MODES)
      .map((md) => `<option value="${md.id}" ${md.id === state.mode ? 'selected' : ''}>${state.lang === 'ur' ? md.urduLabel : md.label}</option>`)
      .join('');
    document.getElementById('mode-select').innerHTML = modeOpts;

    const roleOpts = window.PRISM_ROLES
      .map((r) => `<option value="${r.id}" ${r.id === state.role ? 'selected' : ''}>${state.lang === 'ur' ? r.urdu : r.label} — ${r.user}</option>`)
      .join('');
    document.getElementById('mobile-role-select').innerHTML = roleOpts;

    document.getElementById('profile-avatar').textContent = roleObj.initials;
    document.getElementById('profile-name').textContent = roleObj.user;
    document.getElementById('profile-role').textContent = state.lang === 'ur' ? roleObj.urduTitle : roleObj.title;

    document.getElementById('lang-toggle').textContent = state.lang === 'en' ? 'اردو' : 'EN';
    document.getElementById('theme-toggle').innerHTML = state.theme === 'light' ? ICONS.moon : ICONS.sun;

    document.getElementById('role-pills').innerHTML = window.PRISM_ROLES.map(
      (r) => `<button type="button" class="role-pill ${r.id === state.role ? 'active' : ''}" data-role="${r.id}">${state.lang === 'ur' ? r.urdu : r.label}</button>`
    ).join('');

    const visibleAssigns = state.role === 'student'
      ? m.data.assignments.filter((a) => a.isMine && a.status === 'pending')
      : m.data.assignments.filter((a) => a.status === 'pending');

    const navItems = [
      { id: 'overview', label: t('overview'), show: true },
      { id: 'player', label: t('player'), show: true },
      { id: 'assignments', label: tr.assignments, badge: visibleAssigns.length || '', show: true },
      { id: 'community', label: t('community'), show: m.modules.community },
      { id: 'attendance', label: t('attendance'), show: m.modules.attendance },
      { id: 'fees', label: t('fees'), show: m.modules.fees && can.viewFees() },
      { id: 'certificates', label: t('certificates'), show: m.modules.certificates },
      { id: 'settings', label: t('settings'), show: can.manageSettings() },
    ];

    if (!navItems.find((n) => n.id === state.view && n.show)) state.view = 'overview';

    document.getElementById('sidebar-nav').innerHTML = navItems
      .filter((n) => n.show)
      .map(
        (n) => `<button type="button" class="nav-item ${state.view === n.id ? 'active' : ''}" data-view="${n.id}">
          ${ICONS[n.id]}<span>${esc(n.label)}</span>
          ${n.badge ? `<span class="nav-badge">${n.badge}</span>` : ''}
        </button>`
      )
      .join('');
  }

  /* Real ISO/IEC 18004 Scannable QR Code using bundled qrcode-generator */
  function renderRealQR(certId) {
    const verifyUrl = `https://prism-lms.local/verify/${encodeURIComponent(certId)}`;
    if (typeof window.qrcode === 'function') {
      const qr = window.qrcode(0, 'M');
      qr.addData(verifyUrl);
      qr.make();
      return {
        svg: qr.createSvgTag({ cellSize: 3, margin: 2, scalable: true }),
        url: verifyUrl,
        real: true,
      };
    }
    return { svg: `<span class="mono small">${esc(certId)}</span>`, url: verifyUrl, real: false };
  }

  function renderRestricted(reasonKey) {
    return `<div class="card restricted-card">
      <div class="tag tag-danger" style="margin-bottom:10px">${esc(t('restrictedTitle'))}</div>
      <h1 class="page-title" style="font-size:20px">${esc(t(reasonKey || 'restrictedTitle'))}</h1>
      <p class="page-subtitle" style="margin:8px 0 18px">${esc(t('restrictedDesc'))}</p>
      <button type="button" class="btn btn-primary" data-view="overview">${esc(t('overview'))}</button>
    </div>`;
  }

  /* ---------------- VIEWS ---------------- */

  function renderOverview() {
    const mc = modeCfg();
    const tr = terms();
    const m = ms();
    const roleObj = window.PRISM_ROLES.find((r) => r.id === state.role);
    const totalStudents = state.mode === 'learner' ? 1 : m.data.courses.reduce((s, c) => s + c.enrolled, 0);
    const totalLessons = m.data.courses.reduce((s, c) => s + c.lessons.length, 0);
    const pendingCount = (state.role === 'student'
      ? m.data.assignments.filter((a) => a.isMine && a.status === 'pending')
      : m.data.assignments.filter((a) => a.status === 'pending')).length;
    const avgProgress = Math.round(
      m.data.courses.reduce((s, c) => s + courseProgress(c), 0) / Math.max(1, m.data.courses.length)
    );

    const kpis = state.role === 'student'
      ? [
          { label: `${t('activeCourses')} ${tr.courses}`, value: m.data.courses.length, meta: `<strong>${totalLessons}</strong> ${tr.lessons} ${t('readySuffix')}` },
          { label: t('myProgress'), value: `${avgProgress}%`, meta: `<strong><bdi dir="ltr">${state.xp} XP</bdi></strong> ${t('earnedSuffix')}` },
          { label: tr.scoreMetric, value: mc.terms.scoreValue, meta: m.modules.gamification ? `<strong>${state.streak}</strong> ${t('streak')}` : t('acrossCohorts') },
          { label: t('myPending'), value: pendingCount, meta: pendingCount ? tr.assignments : t('allCaughtUp') },
        ]
      : [
          { label: `${t('activeCourses')} ${tr.courses}`, value: m.data.courses.length, meta: `<strong>${totalLessons}</strong> ${tr.lessons} ${t('readySuffix')}` },
          { label: `${t('totalLearners')} ${tr.students}`, value: totalStudents, meta: `<strong><bdi dir="ltr">+12%</bdi></strong> ${t('thisTerm')}` },
          { label: tr.scoreMetric, value: mc.terms.scoreValue, meta: m.modules.gamification ? `<strong>${state.streak}</strong> ${t('streak')}` : t('acrossCohorts') },
          { label: t('pendingReviews'), value: pendingCount, meta: pendingCount ? t('readyForGrader') : t('allCaughtUp') },
        ];

    const modeStrip = Object.values(window.PRISM_MODES)
      .map((md) => `<button type="button" class="mode-chip ${md.id === state.mode ? 'active' : ''}" data-mode="${md.id}">${state.lang === 'ur' ? md.urduShort : md.shortLabel}</button>`)
      .join('');

    const courseCards = m.data.courses
      .map((c) => {
        const pct = courseProgress(c);
        return `<article class="card course-card">
          <div class="course-banner ${esc(c.accent)}"></div>
          <div class="course-body">
            <div class="course-meta-row">
              <span class="tag tag-teal">${esc(c.code)}</span>
              <span>${esc(c.cohort)}</span>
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
      })
      .join('');

    const activeCourse = getActiveCourse();
    const nextLesson = activeCourse ? (activeCourse.lessons.find((l) => !l.completed) || activeCourse.lessons[0]) : null;
    const roleHint = state.role === 'admin' ? t('roleNoteAdmin') : state.role === 'teacher' ? t('roleNoteTeacher') : t('roleNoteStudent');

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">${t('welcomeBack')}, ${esc(roleObj.user.split(' ')[0])}</h1>
          <p class="page-subtitle">${esc(state.lang === 'ur' ? mc.urduOrg : mc.orgName)} · ${esc(state.lang === 'ur' ? mc.urduTagline : mc.tagline)} · ${esc(t('viewingAs'))} <strong>${esc(state.lang === 'ur' ? roleObj.urdu : roleObj.label)}</strong> (${esc(roleHint)})</p>
        </div>
        <div class="header-actions">
          ${can.manageSettings() ? `<button type="button" class="btn btn-secondary" data-view="settings">${esc(t('settings'))}</button>` : ''}
          ${can.createCourse() ? `<button type="button" class="btn btn-primary" data-open-modal="course-modal">+ ${esc(tr.catalogAction)}</button>` : ''}
        </div>
      </div>

      <div class="mode-strip" aria-label="Adapt workspace mode">${modeStrip}</div>

      <section class="kpi-grid">${kpis
        .map((k) => `<div class="card kpi-card"><div class="kpi-top"><span>${esc(k.label)}</span></div><div class="kpi-value">${esc(k.value)}</div><div class="kpi-meta">${k.meta}</div></div>`)
        .join('')}</section>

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

          <div class="card card-pad">
            <div class="section-heading">
              <h2>${esc(m.modules.gamification ? t('topLearners') : t('recentActivity'))}</h2>
              ${m.modules.gamification ? `<span class="tag tag-teal"><bdi dir="ltr">${state.streak}d</bdi> ${esc(t('streak'))}</span>` : ''}
            </div>
            <div class="stack" style="gap:10px">
              ${(m.modules.gamification ? m.data.leaderboard.slice(0, 4) : m.data.assignments.slice(0, 3))
                .map((item, idx) =>
                  m.modules.gamification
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
          </div>
        </div>
      </div>
    `;
  }

  function renderPlayer() {
    const tr = terms();
    const m = ms();
    const course = getActiveCourse();
    const lesson = getActiveLesson(course);
    if (!course || !lesson) {
      return `<div class="card card-pad"><h2>${esc(t('player'))}</h2><p class="muted">${esc(t('noMatches'))}</p>${can.addLesson() ? `<button class="btn btn-primary" data-open-modal="lesson-modal">+ ${esc(t('addLesson'))}</button>` : ''}</div>`;
    }

    const notes = m.data.notes[lesson.id] || [];
    const qaList = m.data.qa[lesson.id] || [];
    const aiMsgs = m.aiMessages[lesson.id] || [
      { role: 'ai', text: `Preview tutor ready for "${lesson.title}". Ask for a summary or practice quiz.` },
    ];

    if (state.playerTab === 'ai' && !m.modules.aiTutor) state.playerTab = 'notes';

    const tabContent = () => {
      if (state.playerTab === 'notes') {
        return `<div class="stack">
          <form id="note-form" class="stack">
            <textarea id="note-input" class="textarea" placeholder="${esc(t('saveNote'))} — ${esc(lesson.title)}…"></textarea>
            <div class="row-between">
              <span class="small muted mono">${Math.floor((state.playerProgress / 100) * 14)}:${String(Math.floor(((state.playerProgress / 100) * 840) % 60)).padStart(2, '0')}</span>
              <button type="submit" class="btn btn-primary btn-sm">${esc(t('saveNote'))}</button>
            </div>
          </form>
          <div class="stack" style="gap:8px">
            ${notes.length ? notes.map((n) => `<div style="padding:10px 12px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border)">
              <span class="tag tag-teal mono" style="margin-bottom:4px">${esc(n.time)}</span>
              <div style="font-size:13px">${esc(n.text)}</div>
            </div>`).join('') : `<div class="small muted">${esc(t('noNotes'))}</div>`}
          </div>
        </div>`;
      }
      if (state.playerTab === 'ai') {
        return `<div class="stack">
          <div class="preview-notice">${esc(t('aiPreviewNotice'))}</div>
          <div class="stack" style="gap:8px;max-height:220px;overflow-y:auto">
            ${aiMsgs.map((msg) => `<div style="padding:10px 12px;border-radius:10px;background:${msg.role === 'ai' ? 'var(--primary-soft)' : 'var(--bg-subtle)'};font-size:13px">
              <strong class="small" style="display:block;margin-bottom:2px">${msg.role === 'ai' ? esc(t('aiTutor')) : 'You'}</strong>
              ${esc(msg.text)}
            </div>`).join('')}
          </div>
          <form id="ai-form" class="row" style="gap:8px">
            <input id="ai-input" class="input" placeholder="${esc(t('askPlaceholder'))}" />
            <button type="submit" class="btn btn-primary btn-sm">${esc(t('askBtn'))}</button>
          </form>
          <div class="row" style="flex-wrap:wrap;gap:6px">
            <button type="button" class="btn btn-secondary btn-sm" data-ai-prompt="Summarize this lesson in 3 bullets">${esc(t('summarize'))}</button>
            <button type="button" class="btn btn-secondary btn-sm" data-ai-prompt="Give me a quick practice question">${esc(t('practiceQuiz'))}</button>
          </div>
        </div>`;
      }
      if (state.playerTab === 'qa') {
        return `<div class="stack">
          <form id="qa-form" class="stack">
            <input id="qa-input" class="input" placeholder="${esc(t('postQuestion'))}…" />
            <button type="submit" class="btn btn-primary btn-sm" style="align-self:flex-end">${esc(t('postQuestion'))}</button>
          </form>
          ${qaList.length ? qaList.map((q) => `<div style="padding:11px 12px;border:1px solid var(--border);border-radius:8px">
            <div class="row-between small muted"><strong>${esc(q.author)}</strong><span>${esc(q.time)}</span></div>
            <div style="margin:4px 0;font-size:13px">${esc(q.text)}</div>
            ${q.reply ? `<div style="margin-top:6px;padding:7px 10px;border-radius:6px;background:var(--bg-subtle);font-size:12.5px"><strong>Reply:</strong> ${esc(q.reply)}</div>` : ''}
          </div>`).join('') : `<div class="small muted">${esc(t('noQa'))}</div>`}
        </div>`;
      }
      return `<div class="stack" style="gap:8px">
        ${(lesson.resources || []).map((r) => `<div class="row-between" style="padding:10px 12px;border:1px solid var(--border);border-radius:8px">
          <span style="font-size:13px;font-weight:500">${esc(r)}</span>
          <button type="button" class="btn btn-secondary btn-sm" data-toast="Saved demo file: ${esc(r)}">${esc(t('saveOffline'))}</button>
        </div>`).join('')}
      </div>`;
    };

    const lessonIdx = course.lessons.findIndex((l) => l.id === lesson.id);
    const cp = lesson.checkpoint;

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">${esc(course.title)}</h1>
          <p class="page-subtitle">${esc(course.code)} · ${esc(course.instructor)} · ${courseProgress(course)}% ${esc(t('completed'))}</p>
        </div>
        <div class="header-actions">
          <select id="player-course-select" class="select" style="width:auto;min-width:180px">
            ${m.data.courses.map((c) => `<option value="${c.id}" ${c.id === course.id ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}
          </select>
          ${can.addLesson() ? `<button type="button" class="btn btn-secondary" data-open-modal="lesson-modal">+ ${esc(t('addLesson'))}</button>` : ''}
        </div>
      </div>

      <div class="player-layout">
        <div class="stack">
          <div class="player-stage">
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
          </div>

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

          <div class="card card-pad">
            <h2 style="font-size:15px;margin:0 0 6px">${esc(tr.course)} ${esc(t('syllabusTitle'))}</h2>
            <div class="lesson-list">
              ${course.lessons.map((l) => `<button type="button" class="lesson-row ${l.id === lesson.id ? 'active' : ''}" data-select-lesson="${l.id}">
                <span class="check-dot ${l.completed ? 'done' : ''}">${l.completed ? '✓' : ''}</span>
                <div style="flex:1;min-width:0">
                  <div style="font-weight:600;font-size:13px">${esc(l.title)}</div>
                  <div class="small muted">${esc(l.duration)} · ${esc(l.type)}</div>
                </div>
              </button>`).join('')}
            </div>
          </div>
        </div>

        <div class="card" style="overflow:hidden">
          <div class="tabs">
            <button type="button" class="tab-btn ${state.playerTab === 'notes' ? 'active' : ''}" data-player-tab="notes">${esc(t('notes'))} (${notes.length})</button>
            ${m.modules.aiTutor ? `<button type="button" class="tab-btn ${state.playerTab === 'ai' ? 'active' : ''}" data-player-tab="ai">${esc(t('aiTutor'))}</button>` : ''}
            <button type="button" class="tab-btn ${state.playerTab === 'qa' ? 'active' : ''}" data-player-tab="qa">${esc(t('qa'))}</button>
            <button type="button" class="tab-btn ${state.playerTab === 'resources' ? 'active' : ''}" data-player-tab="resources">${esc(t('resources'))}</button>
          </div>
          <div class="card-pad">${tabContent()}</div>
        </div>
      </div>
    `;
  }

  function renderAssignments() {
    const tr = terms();
    const m = ms();
    const isGrader = can.grade();
    const list = isGrader ? m.data.assignments : m.data.assignments.filter((a) => a.isMine);
    const selected = list.find((a) => a.id === m.selectedAssignmentId) || list[0];

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">${esc(tr.assignments)} ${isGrader ? '· Fast Grader' : ''}</h1>
          <p class="page-subtitle">${esc(isGrader ? t('fastGraderSub') : t('studentAssignSub'))}</p>
        </div>
      </div>

      ${!list.length ? `<div class="card card-pad muted">${esc(t('allCaughtUp'))}</div>` : `
      <div class="section-grid">
        <div class="card" style="overflow:hidden">
          <div class="swipe-hint">${esc(t('swipeHint'))}</div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>${esc(tr.assignment)}</th><th>${esc(tr.student)}</th><th>${esc(t('status'))}</th><th>${esc(t('score'))}</th></tr>
              </thead>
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
            <div>
              <div class="small muted">${esc(selected.student)} · ${esc(selected.submittedAt)}</div>
              <h2 style="margin:2px 0 0;font-size:16px">${esc(selected.title)}</h2>
            </div>
            <span class="tag ${selected.status === 'graded' ? 'tag-success' : 'tag-amber'}">${esc(selected.status === 'graded' ? t('graded') : t('pending'))}</span>
          </div>
          <div style="padding:12px;border-radius:8px;background:var(--bg-subtle);font-size:13px">${esc(selected.submissionText)}</div>
          ${isGrader ? `
            <form id="grade-form" class="stack">
              <div>
                <label class="field-label" for="grade-score">${esc(t('scoreOutOf'))}</label>
                <input id="grade-score" type="number" min="0" max="${selected.maxScore}" class="input mono" value="${selected.score ?? 90}" required />
              </div>
              <div>
                <label class="field-label" for="grade-feedback">${esc(t('inlineFeedback'))}</label>
                <textarea id="grade-feedback" class="textarea" placeholder="${esc(t('inlineFeedback'))}…">${esc(selected.feedback)}</textarea>
              </div>
              <button type="submit" class="btn btn-primary">${esc(t('saveGradeNext'))}</button>
            </form>
          ` : selected.status === 'graded' ? `
            <div style="padding:12px;border-radius:8px;background:var(--success-soft);color:var(--success);font-size:13px">
              <strong>${esc(t('score'))}: ${selected.score}/${selected.maxScore}</strong>
              <div style="margin-top:4px;color:var(--text)">${esc(selected.feedback || 'Great work!')}</div>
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

  function renderCommunity() {
    const m = ms();
    const tags = ['All', 'Announcement', 'Showcase', 'Resource'];
    const tagLabel = (tg) => tg === 'All' ? t('all') : tg === 'Announcement' ? t('announcement') : tg === 'Showcase' ? t('showcase') : t('resource');
    const posts = m.data.community.filter((p) => state.communityFilter === 'All' || p.tag === state.communityFilter);

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">${esc(t('communityTitle'))}</h1>
          <p class="page-subtitle">${esc(t('communitySub'))}</p>
        </div>
      </div>

      <div class="section-grid">
        <div class="stack">
          <form id="post-form" class="card card-pad stack">
            <div class="form-grid">
              <input id="post-title" class="input" required placeholder="Headline / Update…" />
              <select id="post-tag" class="select">
                <option value="Showcase">${esc(t('showcase'))}</option>
                <option value="Announcement">${esc(t('announcement'))}</option>
                <option value="Resource">${esc(t('resource'))}</option>
              </select>
            </div>
            <textarea id="post-body" class="textarea" required placeholder="Write details for the group…"></textarea>
            <div class="row-between" style="flex-wrap:wrap">
              <div class="row" style="flex-wrap:wrap;gap:6px">
                ${tags.map((tg) => `<button type="button" class="mode-chip ${state.communityFilter === tg ? 'active' : ''}" data-community-filter="${tg}">${esc(tagLabel(tg))}</button>`).join('')}
              </div>
              <button type="submit" class="btn btn-primary btn-sm">${esc(t('publishPost'))}</button>
            </div>
          </form>

          ${posts.length ? posts.map((p) => `<article class="card card-pad stack" style="gap:8px">
            <div class="row-between">
              <div class="row" style="gap:9px">
                <span class="avatar teal">${esc(p.initials)}</span>
                <div>
                  <div style="font-weight:600;font-size:13px">${esc(p.author)} <span class="small muted">· ${esc(p.role)}</span></div>
                  <div class="small muted">${esc(p.time)}</div>
                </div>
              </div>
              <span class="tag ${p.tag === 'Announcement' ? 'tag-amber' : p.tag === 'Showcase' ? 'tag-teal' : 'tag-cobalt'}">${esc(tagLabel(p.tag))}</span>
            </div>
            <h3 style="margin:0;font-size:15.5px;font-family:var(--font-display)">${esc(p.title)}</h3>
            <p style="margin:0;font-size:13px;color:var(--text-secondary)">${esc(p.body)}</p>
            <div class="row" style="gap:12px;padding-top:4px">
              <button type="button" class="btn btn-sm ${p.liked ? 'btn-primary' : 'btn-secondary'}" data-like-post="${p.id}">♥ ${p.likes}</button>
              <span class="small muted">${p.comments} ${esc(t('replies'))}</span>
            </div>
          </article>`).join('') : `<div class="card card-pad muted">${esc(t('noMatches'))}</div>`}
        </div>

        <div class="card card-pad stack">
          <div class="section-heading" style="margin-bottom:4px"><h2>${esc(t('leaderboardTitle'))}</h2><span class="tag tag-amber">XP</span></div>
          ${m.data.leaderboard.map((l, i) => `<div class="row-between" style="padding:8px 0;border-bottom:1px solid var(--border)">
            <div class="row" style="gap:9px">
              <span class="avatar" style="width:28px;height:28px;font-size:11px">${i + 1}</span>
              <div>
                <div style="font-weight:600;font-size:13px">${esc(l.name)}</div>
                <div class="small muted"><bdi dir="ltr">${l.streak}d</bdi> · ${esc(l.badge)}</div>
              </div>
            </div>
            <strong class="mono small">${l.xp}</strong>
          </div>`).join('')}
        </div>
      </div>
    `;
  }

  function renderAttendance() {
    const tr = terms();
    const m = ms();
    const canMark = can.markAttendance();
    const list = canMark ? m.data.attendance : m.data.attendance.filter((s) => s.isMine);
    const present = list.filter((s) => s.status === 'present').length;
    const late = list.filter((s) => s.status === 'late').length;
    const absent = list.filter((s) => s.status === 'absent').length;
    const stLabel = (st) => st === 'present' ? t('present') : st === 'late' ? t('late') : t('absent');

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">${esc(t('attendanceTitle'))}</h1>
          <p class="page-subtitle">${esc(canMark ? t('attendanceSub') : t('studentAttendanceSub'))}</p>
        </div>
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
            <thead>
              <tr><th>${esc(tr.student)}</th><th>${esc(t('idCol'))}</th><th>${esc(tr.cohortLabel)}</th><th>${esc(t('termRate'))}</th><th>${esc(t('todayStatus'))}</th></tr>
            </thead>
            <tbody>
              ${list.map((s) => `<tr>
                <td style="font-weight:600">${esc(s.name)}</td>
                <td class="mono muted">${esc(s.ref)}</td>
                <td>${esc(s.cohort)}</td>
                <td class="mono">${s.rate}%</td>
                <td>
                  ${canMark
                    ? `<div class="row" style="gap:5px">${['present', 'late', 'absent'].map((st) => `<button type="button" class="btn btn-sm ${s.status === st ? 'btn-primary' : 'btn-secondary'}" data-att="${s.id}:${st}">${esc(stLabel(st))}</button>`).join('')}</div>`
                    : `<span class="tag ${s.status === 'present' ? 'tag-success' : s.status === 'late' ? 'tag-amber' : 'tag-danger'}">${esc(stLabel(s.status))}</span>`}
                </td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderFees() {
    if (!can.viewFees()) return renderRestricted();
    const tr = terms();
    const m = ms();
    const isAdmin = can.manageFees();
    const list = isAdmin ? m.data.fees : m.data.fees.filter((f) => f.isMine);
    const collected = list.filter((f) => f.status === 'paid').reduce((s, f) => s + f.amount, 0);
    const pending = list.filter((f) => f.status === 'pending').reduce((s, f) => s + f.amount, 0);

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">${esc(t('feesTitle'))}</h1>
          <p class="page-subtitle">${esc(isAdmin ? t('feesSub') : t('studentFeesSub'))}</p>
        </div>
      </div>

      <section class="kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">
        <div class="card kpi-card"><div class="kpi-top">${esc(t('collected'))}</div><div class="kpi-value"><bdi dir="ltr">PKR ${collected.toLocaleString()}</bdi></div><div class="kpi-meta">${esc(t('verifiedReceipts'))}</div></div>
        <div class="card kpi-card"><div class="kpi-top">${esc(t('pendingTotal'))}</div><div class="kpi-value"><bdi dir="ltr">PKR ${pending.toLocaleString()}</bdi></div><div class="kpi-meta">${esc(t('awaitingConfirm'))}</div></div>
        <div class="card kpi-card"><div class="kpi-top">${esc(t('totalRecords'))}</div><div class="kpi-value">${list.length}</div><div class="kpi-meta">${esc(tr.students)}</div></div>
      </section>

      <div class="card" style="overflow:hidden">
        <div class="swipe-hint">${esc(t('swipeHint'))}</div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>${esc(tr.student)}</th><th>${esc(t('itemCol'))}</th><th>${esc(t('methodCol'))}</th><th>${esc(t('amountCol'))}</th><th>${esc(t('status'))}</th><th>${esc(t('actionCol'))}</th></tr>
            </thead>
            <tbody>
              ${list.length ? list.map((f) => `<tr>
                <td style="font-weight:600">${esc(f.student)}</td>
                <td>${esc(f.item)}<div class="small muted">${esc(f.date)}</div></td>
                <td><span class="tag">${esc(f.method)}</span></td>
                <td class="mono"><bdi dir="ltr">PKR ${f.amount.toLocaleString()}</bdi></td>
                <td><span class="tag ${f.status === 'paid' ? 'tag-success' : 'tag-amber'}">${esc(f.status === 'paid' ? t('paid') : t('pending'))}</span></td>
                <td>${isAdmin
                  ? `<button type="button" class="btn btn-sm ${f.status === 'paid' ? 'btn-secondary' : 'btn-primary'}" data-toggle-fee="${f.id}">${esc(f.status === 'paid' ? t('markPending') : t('verifyPaid'))}</button>`
                  : `<span class="small muted">${esc(t('readOnly'))}</span>`}</td>
              </tr>`).join('') : `<tr><td colspan="6" class="muted">${esc(t('noMatches'))}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderCertificates() {
    const mc = modeCfg();
    const m = ms();
    const list = state.role === 'student' ? m.data.certificates.filter((c) => c.isMine) : m.data.certificates;

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">${esc(t('certTitle'))}</h1>
          <p class="page-subtitle">${esc(t('certSub'))}</p>
        </div>
        ${can.issueCert() ? `<button type="button" class="btn btn-primary" id="issue-cert-btn">${esc(t('issueCert'))}</button>` : ''}
      </div>

      ${!list.length ? `<div class="card card-pad muted">${esc(t('noMatches'))}</div>` : `
      <div class="course-grid">
        ${list.map((cert) => {
          const qr = renderRealQR(cert.id);
          return `<article class="cert-card">
            <div class="cert-top">
              <div>
                <div class="tag tag-teal">${esc(t('prismVerified'))}</div>
                <div class="small muted mt-1">${esc(state.lang === 'ur' ? mc.urduOrg : mc.orgName)}</div>
              </div>
              <div style="text-align:center">
                <div class="qr-box" title="${esc(qr.url)}">${qr.svg}</div>
                <div class="small muted" style="font-size:10.5px;margin-top:3px">${esc(t('scanLabel'))}</div>
              </div>
            </div>
            <div>
              <div class="small muted">${esc(t('awardedTo'))}</div>
              <h2 class="cert-title">${esc(cert.learner)}</h2>
              <div class="secondary mt-1">${esc(t('forCompleting'))} <strong>${esc(cert.course)}</strong></div>
            </div>
            <div class="divider"></div>
            <div class="row-between small muted" style="flex-wrap:wrap;gap:6px">
              <span>${esc(t('instructorLabel'))}: <strong>${esc(cert.instructor)}</strong></span>
              <span class="mono"><bdi dir="ltr">${esc(cert.id)} · ${esc(cert.issued)}</bdi></span>
            </div>
          </article>`;
        }).join('')}
      </div>`}
    `;
  }

  function renderSettings() {
    if (!can.manageSettings()) return renderRestricted();
    const mc = modeCfg();
    const m = ms();
    const toggles = [
      { key: 'community', title: t('modCommunity'), desc: t('modCommunityDesc') },
      { key: 'attendance', title: t('modAttendance'), desc: t('modAttendanceDesc') },
      { key: 'fees', title: t('modFees'), desc: t('modFeesDesc') },
      { key: 'certificates', title: t('modCertificates'), desc: t('modCertificatesDesc') },
      { key: 'gamification', title: t('modGamification'), desc: t('modGamificationDesc') },
      { key: 'aiTutor', title: t('modAiTutor'), desc: t('modAiTutorDesc') },
    ];

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">${esc(t('moduleControl'))}</h1>
          <p class="page-subtitle">${esc(t('moduleControlDesc'))}</p>
        </div>
        <button type="button" class="btn btn-danger btn-sm" id="reset-demo-btn">${esc(t('resetDemo'))}</button>
      </div>

      <div class="section-grid">
        <div class="card" style="overflow:hidden">
          ${toggles.map((tg) => `<div class="switch-row">
            <div>
              <div style="font-weight:600;font-size:14px">${esc(tg.title)}</div>
              <div class="small muted">${esc(tg.desc)}</div>
            </div>
            <button type="button" class="switch ${m.modules[tg.key] ? 'on' : ''}" role="switch" aria-checked="${!!m.modules[tg.key]}" data-toggle-module="${tg.key}" aria-label="Toggle ${esc(tg.title)}"></button>
          </div>`).join('')}
        </div>

        <div class="card card-pad stack">
          <h2 style="margin:0;font-size:16px">${esc(t('activePreset'))}</h2>
          <p class="small muted" style="margin:0">${esc(t('activePresetDesc'))}</p>
          <div class="stack" style="gap:8px">
            ${Object.values(window.PRISM_MODES).map((md) => `<button type="button" class="btn ${state.mode === md.id ? 'btn-primary' : 'btn-secondary'}" style="justify-content:space-between;gap:12px;flex-wrap:wrap;text-align:start;padding:10px 14px" data-mode="${md.id}">
              <span>${esc(state.lang === 'ur' ? md.urduLabel : md.label)}</span>
              <span class="small" style="opacity:0.82;white-space:nowrap">${esc((state.lang === 'ur' ? md.urduTerms : md.terms).courses)}</span>
            </button>`).join('')}
          </div>
          <div class="divider"></div>
          <div class="small muted">${esc(t('localSaveNote'))} ${esc(t('sampleDataNote'))} (<strong>${esc(state.lang === 'ur' ? mc.urduOrg : mc.orgName)}</strong>)</div>
        </div>
      </div>
    `;
  }

  function renderMain() {
    const main = document.getElementById('app-main');
    switch (state.view) {
      case 'player': main.innerHTML = renderPlayer(); break;
      case 'assignments': main.innerHTML = renderAssignments(); break;
      case 'community': main.innerHTML = renderCommunity(); break;
      case 'attendance': main.innerHTML = renderAttendance(); break;
      case 'fees': main.innerHTML = renderFees(); break;
      case 'certificates': main.innerHTML = renderCertificates(); break;
      case 'settings': main.innerHTML = renderSettings(); break;
      default: main.innerHTML = renderOverview(); break;
    }
  }

  function render() {
    renderChrome();
    renderMain();
    saveState();
  }

  /* ---------------- COMMAND PALETTE (Courses, Lessons, People, Settings, Modes) ---------------- */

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
    const actions = [];

    // Courses
    m.data.courses.forEach((c) => {
      actions.push({
        label: c.title,
        sub: `${c.code} · ${tr.course}`,
        run: () => { m.activeCourseId = c.id; m.activeLessonId = (c.lessons[0] || {}).id; state.view = 'player'; render(); },
      });
      // Individual Lessons
      c.lessons.forEach((l) => {
        actions.push({
          label: l.title,
          sub: `${c.code} · ${tr.lesson} (${l.duration})`,
          run: () => { m.activeCourseId = c.id; m.activeLessonId = l.id; state.view = 'player'; render(); },
        });
      });
    });

    // People (students & instructors)
    const seenPeople = new Set();
    m.data.attendance.forEach((p) => {
      if (!seenPeople.has(p.name)) {
        seenPeople.add(p.name);
        actions.push({ label: p.name, sub: `${tr.student} · ${p.ref}`, run: () => { state.view = 'attendance'; render(); } });
      }
    });
    m.data.courses.forEach((c) => {
      if (!seenPeople.has(c.instructor)) {
        seenPeople.add(c.instructor);
        actions.push({ label: c.instructor, sub: `${tr.teacher} · ${c.code}`, run: () => { m.activeCourseId = c.id; state.view = 'player'; render(); } });
      }
    });

    // Views & Settings
    if (can.manageSettings()) {
      actions.push({ label: `${t('settings')} — ${t('moduleControl')}`, sub: 'Settings', run: () => { state.view = 'settings'; render(); } });
    }
    actions.push({ label: t('overview'), sub: 'View', run: () => { state.view = 'overview'; render(); } });
    actions.push({ label: tr.assignments, sub: 'View', run: () => { state.view = 'assignments'; render(); } });
    if (m.modules.certificates) actions.push({ label: t('certificates'), sub: 'View', run: () => { state.view = 'certificates'; render(); } });
    if (m.modules.fees && can.viewFees()) actions.push({ label: t('fees'), sub: 'View', run: () => { state.view = 'fees'; render(); } });

    // Modes
    Object.values(window.PRISM_MODES).forEach((md) => {
      actions.push({ label: `Switch to ${md.label}`, sub: 'Workspace Mode', run: () => switchMode(md.id) });
    });

    // Actions
    actions.push({ label: 'Toggle Light / Dark Theme', sub: 'Appearance', run: () => { state.theme = state.theme === 'light' ? 'dark' : 'light'; render(); } });
    actions.push({ label: 'Switch Language (English / اردو RTL)', sub: 'Localization', run: () => { state.lang = state.lang === 'en' ? 'ur' : 'en'; render(); } });
    if (can.createCourse()) {
      actions.push({ label: `${t('createNew')} ${tr.course}`, sub: 'Action', run: () => document.getElementById('course-modal').classList.add('open') });
    }
    return actions;
  }

  function renderCmdResults(q) {
    const query = q.trim().toLowerCase();
    const filtered = buildCmdActions()
      .filter((a) => !query || a.label.toLowerCase().includes(query) || a.sub.toLowerCase().includes(query))
      .slice(0, 12);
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

  document.getElementById('mode-select').addEventListener('change', (e) => { switchMode(e.target.value); closeSidebar(); });
  document.getElementById('mobile-role-select').addEventListener('change', (e) => {
    state.role = e.target.value;
    showToast(`Role: ${state.role}`);
    closeSidebar();
    render();
  });
  document.getElementById('search-trigger').addEventListener('click', openCmdPalette);
  document.getElementById('lang-toggle').addEventListener('click', () => {
    state.lang = state.lang === 'en' ? 'ur' : 'en';
    showToast(state.lang === 'ur' ? 'اردو (RTL) آن' : 'English (LTR) active');
    render();
  });
  document.getElementById('theme-toggle').addEventListener('click', () => {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    render();
  });

  document.addEventListener('keydown', (e) => {
    const cmdOpen = document.getElementById('cmd-modal').classList.contains('open');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openCmdPalette();
      return;
    }
    if (e.key === 'Escape') {
      document.querySelectorAll('.backdrop.open').forEach((b) => b.classList.remove('open'));
      return;
    }
    if (cmdOpen) {
      const list = window.__cmdList || [];
      if (e.key === 'ArrowDown' && list.length) {
        e.preventDefault();
        cmdIndex = (cmdIndex + 1) % list.length;
        renderCmdResults(document.getElementById('cmd-input').value);
      } else if (e.key === 'ArrowUp' && list.length) {
        e.preventDefault();
        cmdIndex = (cmdIndex - 1 + list.length) % list.length;
        renderCmdResults(document.getElementById('cmd-input').value);
      } else if (e.key === 'Enter' && list[cmdIndex]) {
        e.preventDefault();
        const act = list[cmdIndex];
        document.getElementById('cmd-modal').classList.remove('open');
        act.run();
      }
    }
  });

  document.getElementById('cmd-input').addEventListener('input', (e) => {
    cmdIndex = 0;
    renderCmdResults(e.target.value);
  });

  document.addEventListener('click', (e) => {
    const closeTarget = e.target.closest('[data-close-modal]');
    if (closeTarget) { document.getElementById(closeTarget.dataset.closeModal).classList.remove('open'); return; }
    if (e.target.classList.contains('backdrop')) { e.target.classList.remove('open'); return; }

    const openModalBtn = e.target.closest('[data-open-modal]');
    if (openModalBtn) {
      const target = openModalBtn.dataset.openModal;
      if (target === 'course-modal' && !can.createCourse()) return;
      if (target === 'lesson-modal' && !can.addLesson()) return;
      document.getElementById(target).classList.add('open');
      return;
    }

    const cmdBtn = e.target.closest('[data-cmd-idx]');
    if (cmdBtn) {
      const act = (window.__cmdList || [])[Number(cmdBtn.dataset.cmdIdx)];
      document.getElementById('cmd-modal').classList.remove('open');
      if (act) act.run();
      return;
    }

    const viewBtn = e.target.closest('[data-view]');
    if (viewBtn) {
      state.view = viewBtn.dataset.view;
      closeSidebar();
      render();
      return;
    }

    const modeBtn = e.target.closest('[data-mode]');
    if (modeBtn) { switchMode(modeBtn.dataset.mode); return; }

    const roleBtn = e.target.closest('[data-role]');
    if (roleBtn) {
      state.role = roleBtn.dataset.role;
      showToast(`Role: ${roleBtn.dataset.role}`);
      render();
      return;
    }

    const openCourse = e.target.closest('[data-open-course]');
    if (openCourse) {
      const m = ms();
      const c = m.data.courses.find((x) => x.id === openCourse.dataset.openCourse);
      if (c) {
        m.activeCourseId = c.id;
        m.activeLessonId = (c.lessons[0] || {}).id;
        state.view = 'player';
        state.playerProgress = 25;
        render();
      }
      return;
    }

    const jumpPlayer = e.target.closest('[data-jump-player]');
    if (jumpPlayer) {
      const m = ms();
      const [cid, lid] = jumpPlayer.dataset.jumpPlayer.split(':');
      m.activeCourseId = cid;
      if (lid) m.activeLessonId = lid;
      state.view = 'player';
      render();
      return;
    }

    const lessonBtn = e.target.closest('[data-select-lesson]');
    if (lessonBtn && lessonBtn.dataset.selectLesson) {
      ms().activeLessonId = lessonBtn.dataset.selectLesson;
      state.playerProgress = 18;
      state.playerPlaying = false;
      clearInterval(playTimer);
      render();
      return;
    }

    const tabBtn = e.target.closest('[data-player-tab]');
    if (tabBtn) { state.playerTab = tabBtn.dataset.playerTab; renderMain(); saveState(); return; }

    const quizBtn = e.target.closest('[data-quiz-answer]');
    if (quizBtn) {
      const lesson = getActiveLesson(getActiveCourse());
      const correct = lesson.checkpoint.correct === Number(quizBtn.dataset.quizAnswer);
      showToast(correct ? 'Correct! +25 XP earned.' : 'Review the lesson summary and retry.');
      if (correct) { state.xp += 25; saveState(); }
      return;
    }

    const aiPromptBtn = e.target.closest('[data-ai-prompt]');
    if (aiPromptBtn) { pushAiReply(aiPromptBtn.dataset.aiPrompt); return; }

    if (e.target.closest('#toggle-lesson-complete')) {
      const lesson = getActiveLesson(getActiveCourse());
      lesson.completed = !lesson.completed;
      if (lesson.completed) { state.xp += 50; showToast('Completed! +50 XP'); }
      renderMain();
      saveState();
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
          if (state.playerProgress >= 100) {
            state.playerPlaying = false;
            clearInterval(playTimer);
            renderMain();
          }
        }, 650);
      }
      renderMain();
      return;
    }

    const assignRow = e.target.closest('[data-select-assignment]');
    if (assignRow) { ms().selectedAssignmentId = assignRow.dataset.selectAssignment; renderMain(); saveState(); return; }

    const filterBtn = e.target.closest('[data-community-filter]');
    if (filterBtn) { state.communityFilter = filterBtn.dataset.communityFilter; renderMain(); return; }

    const likeBtn = e.target.closest('[data-like-post]');
    if (likeBtn) {
      const post = ms().data.community.find((p) => p.id === likeBtn.dataset.likePost);
      if (post) { post.liked = !post.liked; post.likes += post.liked ? 1 : -1; renderMain(); saveState(); }
      return;
    }

    const attBtn = e.target.closest('[data-att]');
    if (attBtn) {
      if (!can.markAttendance()) return;
      const [id, st] = attBtn.dataset.att.split(':');
      const row = ms().data.attendance.find((r) => r.id === id);
      if (row) { row.status = st; showToast(`${row.name}: ${st}`); renderMain(); saveState(); }
      return;
    }

    const feeBtn = e.target.closest('[data-toggle-fee]');
    if (feeBtn) {
      if (!can.manageFees()) return;
      const f = ms().data.fees.find((x) => x.id === feeBtn.dataset.toggleFee);
      if (f) { f.status = f.status === 'paid' ? 'pending' : 'paid'; showToast(`${f.student}: ${f.status}`); renderMain(); saveState(); }
      return;
    }

    if (e.target.closest('#issue-cert-btn')) {
      if (!can.issueCert()) return;
      const id = `PRM-2026-${Math.floor(1000 + Math.random() * 8999)}`;
      const course = getActiveCourse();
      ms().data.certificates.unshift({
        id,
        learner: window.PRISM_ROLES.find((r) => r.id === state.role).user,
        isMine: state.role === 'student',
        course: course ? course.title : 'General Completion',
        issued: 'Dec 31, 2026',
        instructor: course ? course.instructor : 'Prism Admin',
      });
      showToast(`Issued sample cert ${id}`);
      renderMain();
      saveState();
      return;
    }

    const modToggle = e.target.closest('[data-toggle-module]');
    if (modToggle) {
      if (!can.manageSettings()) return;
      const key = modToggle.dataset.toggleModule;
      const m = ms();
      m.modules[key] = !m.modules[key];
      showToast(`${key}: ${m.modules[key] ? 'ON' : 'OFF'}`);
      render();
      return;
    }

    if (e.target.closest('#reset-demo-btn')) {
      if (!can.manageSettings()) return;
      localStorage.removeItem(STORAGE_KEY);
      state = defaultState();
      showToast('Demo data reset');
      render();
      return;
    }

    const toastBtn = e.target.closest('[data-toast]');
    if (toastBtn) showToast(toastBtn.dataset.toast);
  });

  document.addEventListener('change', (e) => {
    if (e.target.id === 'player-course-select') {
      const m = ms();
      const c = m.data.courses.find((x) => x.id === e.target.value);
      if (c) { m.activeCourseId = c.id; m.activeLessonId = (c.lessons[0] || {}).id; renderMain(); saveState(); }
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target.id === 'player-scrubber') {
      state.playerProgress = Number(e.target.value);
      const lbl = document.getElementById('player-pct-label');
      if (lbl) lbl.textContent = `${state.playerProgress}%`;
    }
  });

  function pushAiReply(promptText) {
    const m = ms();
    const lesson = getActiveLesson(getActiveCourse());
    if (!m.aiMessages[lesson.id]) {
      m.aiMessages[lesson.id] = [{ role: 'ai', text: `Preview tutor ready for "${lesson.title}".` }];
    }
    m.aiMessages[lesson.id].push({ role: 'user', text: promptText });
    const reply = promptText.toLowerCase().includes('quiz')
      ? `[Mock preview] Try this check: ${lesson.checkpoint ? lesson.checkpoint.question : 'Write one key takeaway from this lesson.'}`
      : `[Mock preview] Summary of "${lesson.title}": ${lesson.summary}`;
    m.aiMessages[lesson.id].push({ role: 'ai', text: reply });
    state.playerTab = 'ai';
    renderMain();
    saveState();
  }

  document.addEventListener('submit', (e) => {
    e.preventDefault();
    const m = ms();

    if (e.target.id === 'course-form') {
      if (!can.createCourse()) return;
      const title = document.getElementById('new-course-title').value.trim();
      const code = document.getElementById('new-course-code').value.trim();
      const id = `c-${Date.now()}`;
      m.data.courses.unshift({
        id,
        title,
        code,
        category: document.getElementById('new-course-category').value.trim() || 'General',
        instructor: window.PRISM_ROLES.find((r) => r.id === state.role).user,
        cohort: document.getElementById('new-course-cohort').value.trim() || 'New Cohort',
        enrolled: 1,
        accent: document.getElementById('new-course-accent').value,
        description: document.getElementById('new-course-desc').value.trim() || 'Fresh curriculum ready to customize.',
        lessons: [{
          id: `l-${Date.now()}`, title: 'Welcome & Roadmap', duration: '08:00', type: 'video', completed: false,
          summary: 'Overview of outcomes, schedule, and starter steps.',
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

    if (e.target.id === 'lesson-form') {
      if (!can.addLesson()) return;
      const course = getActiveCourse();
      const title = document.getElementById('new-lesson-title').value.trim();
      const id = `l-${Date.now()}`;
      course.lessons.push({
        id, title,
        duration: document.getElementById('new-lesson-duration').value.trim() || '10:00',
        type: document.getElementById('new-lesson-type').value,
        completed: false,
        summary: document.getElementById('new-lesson-summary').value.trim() || 'New lesson content.',
        checkpoint: null,
        resources: ['Lesson-Notes.pdf'],
      });
      m.activeLessonId = id;
      e.target.reset();
      document.getElementById('lesson-modal').classList.remove('open');
      showToast(`Added: ${title}`);
      render();
      return;
    }

    if (e.target.id === 'note-form') {
      const txt = document.getElementById('note-input').value.trim();
      if (!txt) return;
      const lesson = getActiveLesson(getActiveCourse());
      const mins = Math.floor((state.playerProgress / 100) * 14);
      const secs = String(Math.floor(((state.playerProgress / 100) * 840) % 60)).padStart(2, '0');
      m.data.notes[lesson.id] = m.data.notes[lesson.id] || [];
      m.data.notes[lesson.id].unshift({ id: `n-${Date.now()}`, time: `${String(mins).padStart(2, '0')}:${secs}`, text: txt });
      showToast('Note saved');
      renderMain();
      saveState();
      return;
    }

    if (e.target.id === 'ai-form') {
      const inp = document.getElementById('ai-input');
      if (!inp.value.trim()) return;
      pushAiReply(inp.value.trim());
      return;
    }

    if (e.target.id === 'qa-form') {
      const txt = document.getElementById('qa-input').value.trim();
      if (!txt) return;
      const lesson = getActiveLesson(getActiveCourse());
      m.data.qa[lesson.id] = m.data.qa[lesson.id] || [];
      m.data.qa[lesson.id].unshift({
        id: `q-${Date.now()}`, author: window.PRISM_ROLES.find((r) => r.id === state.role).user,
        role: state.role, time: 'Just now', text: txt, reply: '',
      });
      showToast('Question posted');
      renderMain();
      saveState();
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
      showToast(`Graded ${selected.student} (${selected.score}%)`);
      render();
      return;
    }

    if (e.target.id === 'student-submit-form') {
      const selected = m.data.assignments.find((a) => a.id === m.selectedAssignmentId && a.isMine);
      if (!selected) return;
      selected.submissionText = document.getElementById('student-work-text').value.trim();
      selected.submittedAt = 'Just now';
      showToast('Work submitted!');
      renderMain();
      saveState();
      return;
    }

    if (e.target.id === 'post-form') {
      const roleObj = window.PRISM_ROLES.find((r) => r.id === state.role);
      m.data.community.unshift({
        id: `p-${Date.now()}`, author: roleObj.user, role: roleObj.label, initials: roleObj.initials,
        tag: document.getElementById('post-tag').value, time: 'Just now',
        title: document.getElementById('post-title').value.trim(),
        body: document.getElementById('post-body').value.trim(),
        likes: 1, liked: true, comments: 0,
      });
      state.communityFilter = 'All';
      showToast('Post published');
      renderMain();
      saveState();
    }
  });

  render();
})();
