((DC) => {
  'use strict';

  const STORAGE_KEY = 'daycraft_state_v1';

  const DEFAULT_SETTINGS = {
    theme: 'light',
    accent: '#4f46e5',
    clockFormat: '12h',
    density: 'cozy',
    gridStyle: 'lines',
    dayStartHour: 6,
    dayEndHour: 23,
    snapMinutes: 15,
    showNowLine: true,
    showCompletedDimmed: true,
    chimeEnabled: true,
    focusDefaultMin: 25
  };

  const DEFAULT_CATEGORIES = [
    { id: 'cat_deep', name: 'Deep Work', color: '#4f46e5', icon: '💻' },
    { id: 'cat_meet', name: 'Meetings', color: '#0ea5e9', icon: '📅' },
    { id: 'cat_health', name: 'Health & Fitness', color: '#10b981', icon: '🏃' },
    { id: 'cat_break', name: 'Rest & Meals', color: '#f59e0b', icon: '☕' },
    { id: 'cat_personal', name: 'Personal', color: '#ec4899', icon: '✨' }
  ];

  const BUILT_IN_TEMPLATES = [
    {
      id: 'tpl_workday',
      name: 'Balanced Workday',
      builtIn: true,
      blocks: [
        { title: 'Morning Routine & Hydration', startMin: 420, endMin: 465, categoryId: 'cat_health', priority: 'normal', notes: 'Light stretch + breakfast', subtasks: [] },
        { title: 'Deep Work Block #1', startMin: 510, endMin: 630, categoryId: 'cat_deep', priority: 'high', notes: 'Top priority task before checking messages', subtasks: [{ id: 's1', text: 'Define single goal', done: false }] },
        { title: 'Admin, Email & Sync', startMin: 645, endMin: 705, categoryId: 'cat_meet', priority: 'normal', notes: '', subtasks: [] },
        { title: 'Lunch & Screen Break', startMin: 750, endMin: 810, categoryId: 'cat_break', priority: 'normal', notes: 'Step outside for 15 mins', subtasks: [] },
        { title: 'Deep Work Block #2', startMin: 840, endMin: 960, categoryId: 'cat_deep', priority: 'high', notes: '', subtasks: [] },
        { title: 'Workout / Walk', startMin: 1050, endMin: 1110, categoryId: 'cat_health', priority: 'normal', notes: '', subtasks: [] },
        { title: 'Evening Wind-down & Reading', startMin: 1260, endMin: 1320, categoryId: 'cat_personal', priority: 'low', notes: 'Prep tomorrow’s top 3 tasks', subtasks: [] }
      ]
    },
    {
      id: 'tpl_sprint',
      name: 'Deep Focus Sprint',
      builtIn: true,
      blocks: [
        { title: 'Planning & Coffee', startMin: 480, endMin: 510, categoryId: 'cat_break', priority: 'normal', notes: '', subtasks: [] },
        { title: 'Sprint Session 1', startMin: 510, endMin: 660, categoryId: 'cat_deep', priority: 'high', notes: 'Phone on Do Not Disturb', subtasks: [] },
        { title: 'Recharge Walk & Lunch', startMin: 660, endMin: 750, categoryId: 'cat_health', priority: 'normal', notes: '', subtasks: [] },
        { title: 'Sprint Session 2', startMin: 750, endMin: 900, categoryId: 'cat_deep', priority: 'high', notes: '', subtasks: [] },
        { title: 'Review & Wrap-up', startMin: 930, endMin: 990, categoryId: 'cat_meet', priority: 'normal', notes: '', subtasks: [] }
      ]
    },
    {
      id: 'tpl_weekend',
      name: 'Weekend Reset',
      builtIn: true,
      blocks: [
        { title: 'Slow Breakfast & Coffee', startMin: 510, endMin: 570, categoryId: 'cat_break', priority: 'low', notes: '', subtasks: [] },
        { title: 'Outdoor Exercise', startMin: 600, endMin: 675, categoryId: 'cat_health', priority: 'normal', notes: '', subtasks: [] },
        { title: 'Personal Project / Hobby', startMin: 750, endMin: 870, categoryId: 'cat_personal', priority: 'normal', notes: '', subtasks: [] },
        { title: 'Weekly Reset & Meal Prep', startMin: 990, endMin: 1080, categoryId: 'cat_personal', priority: 'normal', notes: 'Clean desk & plan Monday', subtasks: [] }
      ]
    }
  ];

  /** Generate a compact unique identifier with an optional prefix. */
  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  /** Return local YYYY-MM-DD string for a Date or today. */
  function toLocalISO(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /** Add delta days to an ISO date string. */
  function shiftDateISO(iso, deltaDays) {
    const d = new Date(`${iso}T12:00:00`);
    d.setDate(d.getDate() + deltaDays);
    return toLocalISO(d);
  }

  /** Create a clean copy of a block with fresh IDs. */
  function cloneBlock(src, overrides = {}) {
    return {
      id: uid('blk'),
      title: String(src.title || 'Untitled Block').slice(0, 100),
      startMin: Number(src.startMin) || 540,
      endMin: Number(src.endMin) || 600,
      categoryId: src.categoryId || 'cat_deep',
      customColor: src.customColor || null,
      priority: ['low', 'normal', 'high'].includes(src.priority) ? src.priority : 'normal',
      completed: Boolean(src.completed),
      notes: String(src.notes || ''),
      subtasks: Array.isArray(src.subtasks)
        ? src.subtasks.map((st) => ({ id: uid('st'), text: String(st.text || ''), done: Boolean(st.done) }))
        : [],
      ...overrides
    };
  }

  /** Create initial state for first-time visitors with today pre-populated from Balanced Workday. */
  function createDefaultState() {
    const today = toLocalISO();
    const starterBlocks = BUILT_IN_TEMPLATES[0].blocks.map((b, idx) =>
      cloneBlock(b, { completed: idx === 0 })
    );

    return {
      version: 1,
      settings: { ...DEFAULT_SETTINGS },
      categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
      days: { [today]: starterBlocks },
      inbox: [
        { id: uid('tsk'), title: 'Plan tomorrow’s priorities', durationMin: 30, categoryId: 'cat_personal', priority: 'normal' },
        { id: uid('tsk'), title: '20-min mobility stretch', durationMin: 30, categoryId: 'cat_health', priority: 'low' }
      ],
      templates: BUILT_IN_TEMPLATES.map((t) => ({ ...t, blocks: t.blocks.map((b) => ({ ...b })) }))
    };
  }

  /** Validate and normalize parsed state so partial or older backups load safely. */
  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object') return createDefaultState();
    const settings = { ...DEFAULT_SETTINGS, ...(raw.settings || {}) };
    settings.dayStartHour = Math.max(0, Math.min(22, Number(settings.dayStartHour) || 0));
    settings.dayEndHour = Math.max(settings.dayStartHour + 1, Math.min(24, Number(settings.dayEndHour) || 24));
    settings.snapMinutes = [15, 30, 60].includes(Number(settings.snapMinutes)) ? Number(settings.snapMinutes) : 15;
    settings.focusDefaultMin = Math.max(5, Math.min(180, Number(settings.focusDefaultMin) || 25));

    const categories = Array.isArray(raw.categories) && raw.categories.length
      ? raw.categories.map((c) => ({
          id: String(c.id || uid('cat')),
          name: String(c.name || 'Category').slice(0, 32),
          color: /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : '#4f46e5',
          icon: String(c.icon || '📌').slice(0, 4)
        }))
      : DEFAULT_CATEGORIES.map((c) => ({ ...c }));

    const days = {};
    if (raw.days && typeof raw.days === 'object') {
      for (const [dateKey, list] of Object.entries(raw.days)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !Array.isArray(list)) continue;
        days[dateKey] = list
          .filter((b) => b && typeof b === 'object')
          .map((b) => cloneBlock(b, { id: String(b.id || uid('blk')) }));
      }
    }

    const inbox = Array.isArray(raw.inbox)
      ? raw.inbox.map((t) => ({
          id: String(t.id || uid('tsk')),
          title: String(t.title || 'Task').slice(0, 80),
          durationMin: Math.max(15, Number(t.durationMin) || 30),
          categoryId: String(t.categoryId || categories[0].id),
          priority: ['low', 'normal', 'high'].includes(t.priority) ? t.priority : 'normal'
        }))
      : [];

    const customTemplates = Array.isArray(raw.templates)
      ? raw.templates.filter((t) => t && !t.builtIn).map((t) => ({
          id: String(t.id || uid('tpl')),
          name: String(t.name || 'Custom Template').slice(0, 48),
          builtIn: false,
          blocks: Array.isArray(t.blocks) ? t.blocks.map((b) => cloneBlock(b)) : []
        }))
      : [];

    const templates = [
      ...BUILT_IN_TEMPLATES.map((t) => ({ ...t, blocks: t.blocks.map((b) => ({ ...b })) })),
      ...customTemplates
    ];

    return { version: 1, settings, categories, days, inbox, templates };
  }

  /** Load persisted state from localStorage, falling back to defaults. */
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      return sanitizeState(JSON.parse(raw));
    } catch {
      return createDefaultState();
    }
  }

  /** Persist state safely to localStorage. */
  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in restricted browsing modes
    }
  }

  DC.state = {
    DEFAULT_SETTINGS,
    uid,
    toLocalISO,
    shiftDateISO,
    cloneBlock,
    sanitizeState,
    loadState,
    saveState
  };
})(window.DayCraft = window.DayCraft || {});
