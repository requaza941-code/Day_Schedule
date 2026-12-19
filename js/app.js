((DC) => {
  'use strict';

  const {
    DEFAULT_SETTINGS,
    loadState,
    saveState,
    uid,
    toLocalISO,
    shiftDateISO,
    cloneBlock
  } = DC.state;
  const {
    snapMinutes,
    minutesToPx,
    pxToSnappedMinutes,
    formatMinutes,
    formatHourLabel,
    minutesToTimeInput,
    timeInputToMinutes,
    formatDuration,
    computeOverlapLayout,
    findNextFreeSlot
  } = DC.layout;
  const { FocusTimer } = DC;
  const { buildDayICS, downloadTextFile, parseBackupJSON } = DC.ics;

const DENSITY_HEIGHT = { compact: 52, cozy: 72, spacious: 98 };

let state = loadState();
let activeDate = toLocalISO();
let activeCategoryFilter = null;
let undoStack = [];
let editingBlockId = null;
let editingSubtasks = [];
let editingCategoryId = null;
let dragInboxTaskId = null;

// ---------- DOM References ----------
const el = {
  daySummaryChip: document.getElementById('day-summary-chip'),
  activeDateLabel: document.getElementById('active-date-label'),
  datePicker: document.getElementById('date-picker'),
  prevDayBtn: document.getElementById('prev-day-btn'),
  nextDayBtn: document.getElementById('next-day-btn'),
  todayBtn: document.getElementById('today-btn'),
  undoBtn: document.getElementById('undo-btn'),
  addBlockBtn: document.getElementById('add-block-btn'),
  toggleSidebarBtn: document.getElementById('toggle-sidebar-btn'),
  leftRail: document.getElementById('left-rail'),
  toggleCustomizerBtn: document.getElementById('toggle-customizer-btn'),
  closeCustomizerBtn: document.getElementById('close-customizer-btn'),
  customizerDrawer: document.getElementById('customizer-drawer'),
  openTemplatesBtn: document.getElementById('open-templates-btn'),
  openExportBtn: document.getElementById('open-export-btn'),

  // Timer
  timerDot: document.getElementById('timer-dot'),
  timerReadout: document.getElementById('timer-readout'),
  timerTaskLabel: document.getElementById('timer-task-label'),
  timerToggleBtn: document.getElementById('timer-toggle-btn'),
  timerResetBtn: document.getElementById('timer-reset-btn'),

  // Inbox & Categories & Stats
  inboxForm: document.getElementById('inbox-form'),
  inboxTitleInput: document.getElementById('inbox-title-input'),
  inboxDurationSelect: document.getElementById('inbox-duration-select'),
  inboxCategorySelect: document.getElementById('inbox-category-select'),
  inboxList: document.getElementById('inbox-list'),
  inboxCount: document.getElementById('inbox-count'),
  categoryList: document.getElementById('category-list'),
  addCategoryBtn: document.getElementById('add-category-btn'),
  completionRateLabel: document.getElementById('completion-rate-label'),
  completionProgressFill: document.getElementById('completion-progress-fill'),
  statsGrid: document.getElementById('stats-grid'),
  categoryBreakdown: document.getElementById('category-breakdown'),
  copyNextDayBtn: document.getElementById('copy-next-day-btn'),
  clearDayBtn: document.getElementById('clear-day-btn'),

  // Timeline
  gridInfoChip: document.getElementById('grid-info-chip'),
  printDateHeading: document.getElementById('print-date-heading'),
  jumpNowBtn: document.getElementById('jump-now-btn'),
  clearFilterBtn: document.getElementById('clear-filter-btn'),
  timelineScroll: document.getElementById('timeline-scroll'),
  timelineBoard: document.getElementById('timeline-board'),
  timeGutter: document.getElementById('time-gutter'),
  gridCanvas: document.getElementById('grid-canvas'),
  gridLines: document.getElementById('grid-lines'),
  nowLine: document.getElementById('now-line'),
  nowBadge: document.getElementById('now-badge'),
  dragGhost: document.getElementById('drag-ghost'),
  dragGhostTime: document.getElementById('drag-ghost-time'),
  blocksLayer: document.getElementById('blocks-layer'),

  // Customizer Controls
  themeSegmented: document.getElementById('theme-segmented'),
  accentSwatches: document.getElementById('accent-swatches'),
  accentColorInput: document.getElementById('accent-color-input'),
  clockSegmented: document.getElementById('clock-segmented'),
  snapSegmented: document.getElementById('snap-segmented'),
  densitySegmented: document.getElementById('density-segmented'),
  gridStyleSegmented: document.getElementById('grid-style-segmented'),
  dayStartSelect: document.getElementById('day-start-select'),
  dayEndSelect: document.getElementById('day-end-select'),
  toggleNowLine: document.getElementById('toggle-now-line'),
  toggleDimCompleted: document.getElementById('toggle-dim-completed'),
  toggleChime: document.getElementById('toggle-chime'),
  focusDefaultMin: document.getElementById('focus-default-min'),
  resetSettingsBtn: document.getElementById('reset-settings-btn'),

  // Block Dialog
  blockDialog: document.getElementById('block-dialog'),
  blockForm: document.getElementById('block-form'),
  blockModalTitle: document.getElementById('block-modal-title'),
  closeBlockDialogBtn: document.getElementById('close-block-dialog-btn'),
  cancelBlockBtn: document.getElementById('cancel-block-btn'),
  deleteBlockBtn: document.getElementById('delete-block-btn'),
  duplicateBlockBtn: document.getElementById('duplicate-block-btn'),
  blockTitleInput: document.getElementById('block-title-input'),
  blockStartInput: document.getElementById('block-start-input'),
  blockEndInput: document.getElementById('block-end-input'),
  blockDurationPreview: document.getElementById('block-duration-preview'),
  blockCategorySelect: document.getElementById('block-category-select'),
  blockPrioritySelect: document.getElementById('block-priority-select'),
  blockCustomColorEnabled: document.getElementById('block-custom-color-enabled'),
  blockCustomColorInput: document.getElementById('block-custom-color-input'),
  blockNotesInput: document.getElementById('block-notes-input'),
  newSubtaskInput: document.getElementById('new-subtask-input'),
  addSubtaskBtn: document.getElementById('add-subtask-btn'),
  modalSubtaskList: document.getElementById('modal-subtask-list'),

  // Category Dialog
  categoryDialog: document.getElementById('category-dialog'),
  categoryForm: document.getElementById('category-form'),
  categoryModalTitle: document.getElementById('category-modal-title'),
  closeCategoryDialogBtn: document.getElementById('close-category-dialog-btn'),
  cancelCategoryBtn: document.getElementById('cancel-category-btn'),
  deleteCategoryBtn: document.getElementById('delete-category-btn'),
  catIconInput: document.getElementById('cat-icon-input'),
  catColorInput: document.getElementById('cat-color-input'),
  catNameInput: document.getElementById('cat-name-input'),

  // Templates Dialog
  templatesDialog: document.getElementById('templates-dialog'),
  closeTemplatesDialogBtn: document.getElementById('close-templates-dialog-btn'),
  saveTemplateForm: document.getElementById('save-template-form'),
  templateNameInput: document.getElementById('template-name-input'),
  templateList: document.getElementById('template-list'),

  // Export Dialog
  exportDialog: document.getElementById('export-dialog'),
  closeExportDialogBtn: document.getElementById('close-export-dialog-btn'),
  printScheduleBtn: document.getElementById('print-schedule-btn'),
  exportIcsBtn: document.getElementById('export-ics-btn'),
  exportJsonBtn: document.getElementById('export-json-btn'),
  importJsonInput: document.getElementById('import-json-input'),

  toastRegion: document.getElementById('toast-region')
};

// ---------- Utilities ----------
function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(79, 70, 229, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function showToast(message) {
  const item = document.createElement('div');
  item.className = 'toast';
  item.textContent = message;
  el.toastRegion.appendChild(item);
  setTimeout(() => item.remove(), 2600);
}

function getHourHeight() {
  return DENSITY_HEIGHT[state.settings.density] || 72;
}

function getDayBlocks(dateISO = activeDate) {
  return state.days[dateISO] || [];
}

function getCategoryMap() {
  return new Map(state.categories.map((c) => [c.id, c]));
}

function commitMutation(mutator, recordUndo = true) {
  if (recordUndo) {
    undoStack.push(JSON.stringify(state));
    if (undoStack.length > 15) undoStack.shift();
  }
  mutator();
  saveState(state);
  renderAll();
}

function performUndo() {
  if (!undoStack.length) return;
  const prev = undoStack.pop();
  state = JSON.parse(prev);
  saveState(state);
  renderAll();
  showToast('Undid last change');
}

// ---------- Focus Timer ----------
const focusTimer = new FocusTimer({
  isChimeEnabled: () => state.settings.chimeEnabled,
  onTick: ({ formatted, running, linkedTitle }) => {
    el.timerReadout.textContent = formatted;
    el.timerTaskLabel.textContent = linkedTitle;
    el.timerToggleBtn.textContent = running ? '❚❚' : '▶';
    el.timerDot.classList.toggle('running', running);
  },
  onComplete: (title) => {
    showToast(`Focus session complete: ${title}`);
  }
});

// ---------- Appearance & Settings ----------
function applyAppearance() {
  const s = state.settings;
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const resolvedTheme = s.theme === 'system' ? (prefersDark ? 'dark' : 'light') : s.theme;

  document.documentElement.dataset.theme = resolvedTheme;
  document.documentElement.dataset.density = s.density;
  document.documentElement.dataset.gridStyle = s.gridStyle;
  document.documentElement.style.setProperty('--accent', s.accent);
  document.documentElement.style.setProperty('--accent-soft', hexToRgba(s.accent, 0.14));

  // Sync customizer controls
  el.themeSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.themeVal === s.theme);
  });
  el.clockSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.clockVal === s.clockFormat);
  });
  el.snapSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.snapVal) === s.snapMinutes);
  });
  el.densitySegmented.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.densityVal === s.density);
  });
  el.gridStyleSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.gridVal === s.gridStyle);
  });

  el.accentColorInput.value = s.accent;
  el.accentSwatches.querySelectorAll('.swatch').forEach((sw) => {
    sw.classList.toggle('active', sw.dataset.color.toLowerCase() === s.accent.toLowerCase());
  });

  populateHourRangeSelects();
  el.toggleNowLine.checked = s.showNowLine;
  el.toggleDimCompleted.checked = s.showCompletedDimmed;
  el.toggleChime.checked = s.chimeEnabled;
  el.focusDefaultMin.value = s.focusDefaultMin;
}

function populateHourRangeSelects() {
  const s = state.settings;
  el.dayStartSelect.innerHTML = '';
  el.dayEndSelect.innerHTML = '';

  for (let h = 0; h <= 22; h++) {
    const opt = document.createElement('option');
    opt.value = h;
    opt.textContent = formatHourLabel(h, s.clockFormat);
    el.dayStartSelect.appendChild(opt);
  }
  for (let h = 2; h <= 24; h++) {
    const opt = document.createElement('option');
    opt.value = h;
    opt.textContent = h === 24 ? '12 AM (End)' : formatHourLabel(h, s.clockFormat);
    el.dayEndSelect.appendChild(opt);
  }

  el.dayStartSelect.value = s.dayStartHour;
  el.dayEndSelect.value = s.dayEndHour;
}

// ---------- Rendering ----------
function renderAll() {
  applyAppearance();
  renderHeader();
  renderCategorySelects();
  renderInbox();
  renderCategories();
  renderTimeline();
  renderStats();
  el.undoBtn.disabled = undoStack.length === 0;
}

function renderHeader() {
  const today = toLocalISO();
  const blocks = getDayBlocks();
  const totalMin = blocks.reduce((acc, b) => acc + Math.max(0, b.endMin - b.startMin), 0);
  el.daySummaryChip.textContent = `${blocks.length} block${blocks.length === 1 ? '' : 's'} · ${formatDuration(totalMin)}`;

  const dateObj = new Date(`${activeDate}T12:00:00`);
  const formattedShort = dateObj.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const formattedFull = dateObj.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  if (activeDate === today) el.activeDateLabel.textContent = `Today · ${formattedShort}`;
  else if (activeDate === shiftDateISO(today, 1)) el.activeDateLabel.textContent = `Tomorrow · ${formattedShort}`;
  else if (activeDate === shiftDateISO(today, -1)) el.activeDateLabel.textContent = `Yesterday · ${formattedShort}`;
  else el.activeDateLabel.textContent = formattedShort;

  el.datePicker.value = activeDate;
  el.printDateHeading.textContent = formattedFull;

  const s = state.settings;
  el.gridInfoChip.textContent = `${formatHourLabel(s.dayStartHour, s.clockFormat)} – ${formatHourLabel(s.dayEndHour, s.clockFormat)} · ${s.snapMinutes}m snap`;
  el.clearFilterBtn.classList.toggle('hidden', !activeCategoryFilter);
}

function renderCategorySelects() {
  const optionsHTML = state.categories
    .map((c) => `<option value="${escapeHTML(c.id)}">${escapeHTML(c.icon)} ${escapeHTML(c.name)}</option>`)
    .join('');
  el.inboxCategorySelect.innerHTML = optionsHTML;
  el.blockCategorySelect.innerHTML = optionsHTML;
}

function renderInbox() {
  const catMap = getCategoryMap();
  el.inboxCount.textContent = state.inbox.length;

  if (!state.inbox.length) {
    el.inboxList.innerHTML = '<li class="muted-sm" style="padding:4px 2px;">Inbox clear. Add tasks above to drag onto your day.</li>';
    return;
  }

  el.inboxList.innerHTML = state.inbox
    .map((task) => {
      const cat = catMap.get(task.categoryId) || state.categories[0];
      return `
        <li class="inbox-item" draggable="true" data-task-id="${escapeHTML(task.id)}" style="--cat-color:${escapeHTML(cat?.color || '#4f46e5')}">
          <div class="inbox-item-main">
            <div class="inbox-item-title">${escapeHTML(task.title)}</div>
            <div class="inbox-item-meta">${escapeHTML(cat?.icon || '')} ${escapeHTML(cat?.name || '')} · ${formatDuration(task.durationMin)}</div>
          </div>
          <button type="button" class="icon-btn xs" data-action="schedule-task" title="Auto-schedule into next free slot">+</button>
          <button type="button" class="icon-btn xs" data-action="delete-task" title="Remove task">✕</button>
        </li>
      `;
    })
    .join('');
}

function renderCategories() {
  const blocks = getDayBlocks();
  const minutesByCat = new Map();
  for (const b of blocks) {
    minutesByCat.set(b.categoryId, (minutesByCat.get(b.categoryId) || 0) + (b.endMin - b.startMin));
  }

  el.categoryList.innerHTML = state.categories
    .map((cat) => {
      const mins = minutesByCat.get(cat.id) || 0;
      const isFiltered = activeCategoryFilter === cat.id;
      return `
        <li class="category-row ${isFiltered ? 'active-filter' : ''}" data-cat-id="${escapeHTML(cat.id)}" title="Click to filter timeline by ${escapeHTML(cat.name)}">
          <span class="cat-dot" style="background:${escapeHTML(cat.color)}"></span>
          <span>${escapeHTML(cat.icon)}</span>
          <span class="cat-name">${escapeHTML(cat.name)}</span>
          <span class="cat-hours tabular">${mins ? formatDuration(mins) : ''}</span>
          <button type="button" class="icon-btn xs" data-action="edit-cat" title="Edit category">✎</button>
        </li>
      `;
    })
    .join('');
}

function renderStats() {
  const blocks = getDayBlocks();
  const s = state.settings;
  const dayWindowMin = (s.dayEndHour - s.dayStartHour) * 60;
  const scheduledMin = blocks.reduce((acc, b) => acc + Math.max(0, b.endMin - b.startMin), 0);
  const completedBlocks = blocks.filter((b) => b.completed).length;
  const completedMin = blocks.filter((b) => b.completed).reduce((acc, b) => acc + Math.max(0, b.endMin - b.startMin), 0);
  const freeMin = Math.max(0, dayWindowMin - scheduledMin);
  const pct = blocks.length ? Math.round((completedBlocks / blocks.length) * 100) : 0;

  el.completionRateLabel.textContent = `${pct}% done`;
  el.completionProgressFill.style.width = `${pct}%`;

  el.statsGrid.innerHTML = `
    <div class="stat-box"><div class="stat-val tabular">${formatDuration(scheduledMin)}</div><div class="stat-lbl">Scheduled</div></div>
    <div class="stat-box"><div class="stat-val tabular">${formatDuration(completedMin)}</div><div class="stat-lbl">Completed</div></div>
    <div class="stat-box"><div class="stat-val tabular">${formatDuration(freeMin)}</div><div class="stat-lbl">Free Window</div></div>
  `;

  if (!blocks.length || scheduledMin === 0) {
    el.categoryBreakdown.innerHTML = '<div class="muted-sm">No time blocks scheduled for this day yet.</div>';
    return;
  }

  const catMap = getCategoryMap();
  const totals = new Map();
  for (const b of blocks) {
    totals.set(b.categoryId, (totals.get(b.categoryId) || 0) + (b.endMin - b.startMin));
  }

  const rows = [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([catId, mins]) => {
      const cat = catMap.get(catId) || { name: 'Other', color: '#64748b' };
      const widthPct = Math.round((mins / scheduledMin) * 100);
      return `
        <div class="breakdown-item">
          <span class="cat-dot" style="background:${escapeHTML(cat.color)}"></span>
          <span style="min-width:74px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHTML(cat.name)}</span>
          <div class="breakdown-bar-wrap"><div class="breakdown-bar" style="width:${widthPct}%;background:${escapeHTML(cat.color)}"></div></div>
          <span class="tabular muted-sm">${formatDuration(mins)}</span>
        </div>
      `;
    });

  el.categoryBreakdown.innerHTML = rows.join('');
}

function renderTimeline() {
  const s = state.settings;
  const hourHeight = getHourHeight();
  const totalHours = s.dayEndHour - s.dayStartHour;
  const boardHeight = totalHours * hourHeight;

  el.timelineBoard.style.height = `${boardHeight}px`;

  // Gutter + Grid lines
  let gutterHTML = '';
  let linesHTML = '';
  for (let h = s.dayStartHour; h < s.dayEndHour; h++) {
    gutterHTML += `<div class="gutter-hour"><span>${escapeHTML(formatHourLabel(h, s.clockFormat))}</span></div>`;
    linesHTML += `<div class="hour-row"></div>`;
  }
  el.timeGutter.innerHTML = gutterHTML;
  el.gridLines.innerHTML = linesHTML;

  // Blocks
  const catMap = getCategoryMap();
  const minWindow = s.dayStartHour * 60;
  const maxWindow = s.dayEndHour * 60;
  const visibleBlocks = getDayBlocks().filter((b) => b.endMin > minWindow && b.startMin < maxWindow);
  const placed = computeOverlapLayout(visibleBlocks);

  el.blocksLayer.innerHTML = placed
    .map(({ block, colIdx, totalCols }) => {
      const visStart = Math.max(minWindow, block.startMin);
      const visEnd = Math.min(maxWindow, block.endMin);
      const top = minutesToPx(visStart, s.dayStartHour, hourHeight);
      const height = Math.max(20, minutesToPx(visEnd, s.dayStartHour, hourHeight) - top);
      const widthPct = 100 / totalCols;
      const leftPct = colIdx * widthPct;
      const cat = catMap.get(block.categoryId);
      const color = block.customColor || cat?.color || s.accent;
      const isCompact = height < 42;
      const showNotes = height >= 68 && block.notes;
      const subtasksDone = (block.subtasks || []).filter((st) => st.done).length;
      const subtasksTotal = (block.subtasks || []).length;
      const filteredOut = activeCategoryFilter && block.categoryId !== activeCategoryFilter;

      const classes = [
        'time-block',
        isCompact ? 'is-compact' : '',
        block.completed ? 'is-completed' : '',
        s.showCompletedDimmed ? 'dim-enabled' : '',
        filteredOut ? 'is-filtered-out' : ''
      ].filter(Boolean).join(' ');

      const timeStr = `${formatMinutes(block.startMin, s.clockFormat)} – ${formatMinutes(block.endMin, s.clockFormat)}`;
      const subtaskBadge = subtasksTotal ? `☑ ${subtasksDone}/${subtasksTotal}` : '';
      const priorityHTML = block.priority !== 'normal' ? `<span class="priority-dot ${block.priority}" title="${block.priority} priority"></span>` : '';

      return `
        <article
          class="${classes}"
          data-block-id="${escapeHTML(block.id)}"
          style="top:${top}px;height:${height}px;left:calc(${leftPct}% + 4px);width:calc(${widthPct}% - 8px);--block-color:${escapeHTML(color)};"
          tabindex="0"
          aria-label="${escapeHTML(block.title)} ${timeStr}"
        >
          <div class="resize-handle top" data-resize="top"></div>
          <div class="block-head">
            <input type="checkbox" class="block-check" ${block.completed ? 'checked' : ''} aria-label="Mark completed" />
            ${priorityHTML}
            <span class="block-title">${escapeHTML(cat?.icon ? `${cat.icon} ` : '')}${escapeHTML(block.title)}</span>
            <div class="block-actions">
              <button type="button" class="block-action-btn" data-action="focus-block" title="Start focus timer for this block">▶</button>
              <button type="button" class="block-action-btn" data-action="edit-block" title="Edit block">✎</button>
            </div>
          </div>
          ${!isCompact ? `<div class="block-meta tabular"><span>${escapeHTML(timeStr)}</span><span>${formatDuration(block.endMin - block.startMin)}</span>${subtaskBadge ? `<span>${subtaskBadge}</span>` : ''}</div>` : ''}
          ${showNotes ? `<div class="block-notes-preview">${escapeHTML(block.notes)}</div>` : ''}
          <div class="resize-handle bottom" data-resize="bottom"></div>
        </article>
      `;
    })
    .join('');

  updateNowLine();
}

function updateNowLine() {
  const s = state.settings;
  const isToday = activeDate === toLocalISO();
  if (!isToday || !s.showNowLine) {
    el.nowLine.classList.add('hidden');
    return;
  }

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  if (nowMin < s.dayStartHour * 60 || nowMin > s.dayEndHour * 60) {
    el.nowLine.classList.add('hidden');
    return;
  }

  const top = minutesToPx(nowMin, s.dayStartHour, getHourHeight());
  el.nowLine.style.top = `${top}px`;
  el.nowBadge.textContent = formatMinutes(nowMin, s.clockFormat);
  el.nowLine.classList.remove('hidden');
}

function scrollToNow() {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const y = minutesToPx(nowMin, state.settings.dayStartHour, getHourHeight());
  el.timelineScroll.scrollTo({ top: Math.max(0, y - 140), behavior: 'smooth' });
}

// ---------- Pointer Drag-to-Create / Move / Resize ----------
function initTimelinePointerInteractions() {
  let activeOp = null;

  el.gridCanvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('input, button')) return;

    const s = state.settings;
    const hourHeight = getHourHeight();
    const minWindow = s.dayStartHour * 60;
    const maxWindow = s.dayEndHour * 60;
    const rect = el.gridCanvas.getBoundingClientRect();

    const resizeHandle = e.target.closest('.resize-handle');
    const blockEl = e.target.closest('.time-block');

    if (resizeHandle && blockEl) {
      const blk = getDayBlocks().find((b) => b.id === blockEl.dataset.blockId);
      if (!blk) return;
      e.preventDefault();
      blockEl.setPointerCapture(e.pointerId);
      activeOp = {
        type: 'resize',
        edge: resizeHandle.dataset.resize,
        blockEl,
        blockId: blk.id,
        origStart: blk.startMin,
        origEnd: blk.endMin,
        newStart: blk.startMin,
        newEnd: blk.endMin,
        captureEl: blockEl,
        pointerId: e.pointerId
      };
      blockEl.classList.add('is-dragging');
      return;
    }

    if (blockEl) {
      const blk = getDayBlocks().find((b) => b.id === blockEl.dataset.blockId);
      if (!blk) return;
      e.preventDefault();
      blockEl.setPointerCapture(e.pointerId);
      const pointerMin = pxToSnappedMinutes(e.clientY - rect.top, s.dayStartHour, s.dayEndHour, hourHeight, s.snapMinutes);
      activeOp = {
        type: 'move',
        blockEl,
        blockId: blk.id,
        origStart: blk.startMin,
        origEnd: blk.endMin,
        newStart: blk.startMin,
        newEnd: blk.endMin,
        offsetMin: pointerMin - blk.startMin,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        captureEl: blockEl,
        pointerId: e.pointerId
      };
      return;
    }

    // Empty grid: drag-to-create
    e.preventDefault();
    el.gridCanvas.setPointerCapture(e.pointerId);
    const anchorMin = pxToSnappedMinutes(e.clientY - rect.top, s.dayStartHour, s.dayEndHour, hourHeight, s.snapMinutes);
    const clampedAnchor = Math.min(maxWindow - s.snapMinutes, Math.max(minWindow, anchorMin));

    activeOp = {
      type: 'create',
      anchorMin: clampedAnchor,
      newStart: clampedAnchor,
      newEnd: Math.min(maxWindow, clampedAnchor + s.snapMinutes),
      startY: e.clientY,
      moved: false,
      captureEl: el.gridCanvas,
      pointerId: e.pointerId
    };
  });

  window.addEventListener('pointermove', (e) => {
    if (!activeOp) return;
    const s = state.settings;
    const hourHeight = getHourHeight();
    const minWindow = s.dayStartHour * 60;
    const maxWindow = s.dayEndHour * 60;
    const rect = el.gridCanvas.getBoundingClientRect();
    const curMin = pxToSnappedMinutes(e.clientY - rect.top, s.dayStartHour, s.dayEndHour, hourHeight, s.snapMinutes);

    if (activeOp.type === 'create') {
      if (Math.abs(e.clientY - activeOp.startY) > 4) activeOp.moved = true;
      if (curMin >= activeOp.anchorMin) {
        activeOp.newStart = activeOp.anchorMin;
        activeOp.newEnd = Math.min(maxWindow, Math.max(activeOp.anchorMin + s.snapMinutes, curMin));
      } else {
        activeOp.newStart = Math.max(minWindow, curMin);
        activeOp.newEnd = activeOp.anchorMin + s.snapMinutes;
      }

      const top = minutesToPx(activeOp.newStart, s.dayStartHour, hourHeight);
      const height = Math.max(14, minutesToPx(activeOp.newEnd, s.dayStartHour, hourHeight) - top);
      el.dragGhost.style.top = `${top}px`;
      el.dragGhost.style.height = `${height}px`;
      el.dragGhostTime.textContent = `${formatMinutes(activeOp.newStart, s.clockFormat)} – ${formatMinutes(activeOp.newEnd, s.clockFormat)}`;
      el.dragGhost.classList.remove('hidden');
      return;
    }

    if (activeOp.type === 'move') {
      if (!activeOp.moved && Math.hypot(e.clientX - activeOp.startX, e.clientY - activeOp.startY) < 4) return;
      activeOp.moved = true;
      activeOp.blockEl.classList.add('is-dragging');
      const duration = activeOp.origEnd - activeOp.origStart;
      let start = snapMinutes(curMin - activeOp.offsetMin, s.snapMinutes, minWindow, maxWindow - duration);
      let end = start + duration;
      activeOp.newStart = start;
      activeOp.newEnd = end;
      activeOp.blockEl.style.top = `${minutesToPx(start, s.dayStartHour, hourHeight)}px`;
      const meta = activeOp.blockEl.querySelector('.block-meta span');
      if (meta) meta.textContent = `${formatMinutes(start, s.clockFormat)} – ${formatMinutes(end, s.clockFormat)}`;
      return;
    }

    if (activeOp.type === 'resize') {
      if (activeOp.edge === 'bottom') {
        activeOp.newEnd = Math.min(maxWindow, Math.max(activeOp.origStart + s.snapMinutes, curMin));
      } else {
        activeOp.newStart = Math.max(minWindow, Math.min(activeOp.origEnd - s.snapMinutes, curMin));
      }
      const top = minutesToPx(activeOp.newStart, s.dayStartHour, hourHeight);
      const height = Math.max(18, minutesToPx(activeOp.newEnd, s.dayStartHour, hourHeight) - top);
      activeOp.blockEl.style.top = `${top}px`;
      activeOp.blockEl.style.height = `${height}px`;
      const meta = activeOp.blockEl.querySelector('.block-meta span');
      if (meta) meta.textContent = `${formatMinutes(activeOp.newStart, s.clockFormat)} – ${formatMinutes(activeOp.newEnd, s.clockFormat)}`;
    }
  });

  const finishOp = (cancelled = false) => {
    if (!activeOp) return;
    const op = activeOp;
    activeOp = null;
    el.dragGhost.classList.add('hidden');
    op.blockEl?.classList.remove('is-dragging');
    try { op.captureEl?.releasePointerCapture(op.pointerId); } catch {}

    if (cancelled) {
      renderTimeline();
      return;
    }

    if (op.type === 'create') {
      const endMin = op.moved
        ? op.newEnd
        : Math.min(state.settings.dayEndHour * 60, op.anchorMin + 60);
      openBlockDialog(null, { startMin: op.newStart, endMin });
      return;
    }

    if (op.type === 'move' && !op.moved) {
      openBlockDialog(op.blockId);
      return;
    }

    if (op.newStart !== op.origStart || op.newEnd !== op.origEnd) {
      commitMutation(() => {
        const blk = getDayBlocks().find((b) => b.id === op.blockId);
        if (blk) {
          blk.startMin = op.newStart;
          blk.endMin = op.newEnd;
        }
      });
    } else {
      renderTimeline();
    }
  };

  window.addEventListener('pointerup', () => finishOp(false));
  window.addEventListener('pointercancel', () => finishOp(true));
}

// ---------- Inbox Drag & Drop onto Timeline ----------
function initInboxDrop() {
  el.gridCanvas.addEventListener('dragover', (e) => {
    if (!dragInboxTaskId) return;
    e.preventDefault();
    const task = state.inbox.find((t) => t.id === dragInboxTaskId);
    if (!task) return;

    const s = state.settings;
    const hourHeight = getHourHeight();
    const rect = el.gridCanvas.getBoundingClientRect();
    const startMin = pxToSnappedMinutes(e.clientY - rect.top, s.dayStartHour, s.dayEndHour, hourHeight, s.snapMinutes);
    const clampedStart = Math.min(s.dayEndHour * 60 - task.durationMin, Math.max(s.dayStartHour * 60, startMin));
    const endMin = Math.min(s.dayEndHour * 60, clampedStart + task.durationMin);

    const top = minutesToPx(clampedStart, s.dayStartHour, hourHeight);
    const height = Math.max(18, minutesToPx(endMin, s.dayStartHour, hourHeight) - top);
    el.dragGhost.style.top = `${top}px`;
    el.dragGhost.style.height = `${height}px`;
    el.dragGhostTime.textContent = `${task.title} · ${formatMinutes(clampedStart, s.clockFormat)}`;
    el.dragGhost.classList.remove('hidden');
  });

  el.gridCanvas.addEventListener('dragleave', () => {
    el.dragGhost.classList.add('hidden');
  });

  el.gridCanvas.addEventListener('drop', (e) => {
    e.preventDefault();
    el.dragGhost.classList.add('hidden');
    const taskId = e.dataTransfer?.getData('text/plain') || dragInboxTaskId;
    dragInboxTaskId = null;
    const task = state.inbox.find((t) => t.id === taskId);
    if (!task) return;

    const s = state.settings;
    const rect = el.gridCanvas.getBoundingClientRect();
    const dropMin = pxToSnappedMinutes(e.clientY - rect.top, s.dayStartHour, s.dayEndHour, getHourHeight(), s.snapMinutes);
    const startMin = Math.min(s.dayEndHour * 60 - task.durationMin, Math.max(s.dayStartHour * 60, dropMin));
    const endMin = Math.min(s.dayEndHour * 60, startMin + task.durationMin);

    commitMutation(() => {
      state.inbox = state.inbox.filter((t) => t.id !== task.id);
      if (!state.days[activeDate]) state.days[activeDate] = [];
      state.days[activeDate].push(cloneBlock({
        title: task.title,
        startMin,
        endMin,
        categoryId: task.categoryId,
        priority: task.priority
      }));
    });
    showToast(`Scheduled "${task.title}"`);
  });
}

// ---------- Modals ----------
function openBlockDialog(blockId = null, prefill = null) {
  editingBlockId = blockId;
  const existing = blockId ? getDayBlocks().find((b) => b.id === blockId) : null;
  const s = state.settings;

  if (existing) {
    el.blockModalTitle.textContent = 'Edit Time Block';
    el.blockTitleInput.value = existing.title;
    el.blockStartInput.value = minutesToTimeInput(existing.startMin);
    el.blockEndInput.value = minutesToTimeInput(existing.endMin);
    el.blockCategorySelect.value = existing.categoryId;
    el.blockPrioritySelect.value = existing.priority;
    el.blockCustomColorEnabled.checked = Boolean(existing.customColor);
    el.blockCustomColorInput.value = existing.customColor || s.accent;
    el.blockCustomColorInput.disabled = !existing.customColor;
    el.blockNotesInput.value = existing.notes || '';
    editingSubtasks = (existing.subtasks || []).map((st) => ({ ...st }));
    el.deleteBlockBtn.classList.remove('hidden');
    el.duplicateBlockBtn.classList.remove('hidden');
  } else {
    el.blockModalTitle.textContent = 'New Time Block';
    const slot = prefill || findNextFreeSlot(getDayBlocks(), 60, s.dayStartHour, s.dayEndHour, s.snapMinutes);
    el.blockTitleInput.value = '';
    el.blockStartInput.value = minutesToTimeInput(slot.startMin);
    el.blockEndInput.value = minutesToTimeInput(Math.min(1439, slot.endMin));
    el.blockCategorySelect.value = state.categories[0]?.id || 'cat_deep';
    el.blockPrioritySelect.value = 'normal';
    el.blockCustomColorEnabled.checked = false;
    el.blockCustomColorInput.value = s.accent;
    el.blockCustomColorInput.disabled = true;
    el.blockNotesInput.value = '';
    editingSubtasks = [];
    el.deleteBlockBtn.classList.add('hidden');
    el.duplicateBlockBtn.classList.add('hidden');
  }

  updateModalDurationPreview();
  renderModalSubtasks();
  el.blockDialog.showModal();
  el.blockTitleInput.focus();
}

function updateModalDurationPreview() {
  const start = timeInputToMinutes(el.blockStartInput.value);
  const end = timeInputToMinutes(el.blockEndInput.value);
  const diff = end - start;
  el.blockDurationPreview.textContent = diff > 0 ? `(${formatDuration(diff)})` : '(must be after start)';
}

function renderModalSubtasks() {
  el.modalSubtaskList.innerHTML = editingSubtasks
    .map((st, idx) => `
      <li class="subtask-row ${st.done ? 'done' : ''}">
        <input type="checkbox" data-st-idx="${idx}" ${st.done ? 'checked' : ''} />
        <span>${escapeHTML(st.text)}</span>
        <button type="button" class="icon-btn xs" data-st-del="${idx}" aria-label="Remove sub-task">✕</button>
      </li>
    `)
    .join('');
}

function openCategoryDialog(catId = null) {
  editingCategoryId = catId;
  const existing = catId ? state.categories.find((c) => c.id === catId) : null;

  if (existing) {
    el.categoryModalTitle.textContent = 'Edit Category';
    el.catIconInput.value = existing.icon;
    el.catColorInput.value = existing.color;
    el.catNameInput.value = existing.name;
    el.deleteCategoryBtn.classList.toggle('hidden', state.categories.length <= 1);
  } else {
    el.categoryModalTitle.textContent = 'New Category';
    el.catIconInput.value = '📌';
    el.catColorInput.value = state.settings.accent;
    el.catNameInput.value = '';
    el.deleteCategoryBtn.classList.add('hidden');
  }

  el.categoryDialog.showModal();
  el.catNameInput.focus();
}

function openTemplatesDialog() {
  renderTemplatesList();
  el.templatesDialog.showModal();
}

function renderTemplatesList() {
  el.templateList.innerHTML = state.templates
    .map((tpl) => {
      const totalMin = tpl.blocks.reduce((acc, b) => acc + Math.max(0, b.endMin - b.startMin), 0);
      return `
        <li class="template-card" data-tpl-id="${escapeHTML(tpl.id)}">
          <div class="template-card-info">
            <strong>${escapeHTML(tpl.name)} ${tpl.builtIn ? '<span class="badge">Starter</span>' : ''}</strong>
            <span>${tpl.blocks.length} blocks · ${formatDuration(totalMin)}</span>
          </div>
          <div class="template-card-actions">
            <button type="button" class="btn btn-primary btn-xs" data-action="apply-tpl">Apply</button>
            ${!tpl.builtIn ? '<button type="button" class="btn btn-ghost btn-xs danger-text" data-action="delete-tpl">Delete</button>' : ''}
          </div>
        </li>
      `;
    })
    .join('');
}

// ---------- Event Wiring ----------
function wireEvents() {
  // Date navigation
  el.prevDayBtn.addEventListener('click', () => { activeDate = shiftDateISO(activeDate, -1); renderAll(); });
  el.nextDayBtn.addEventListener('click', () => { activeDate = shiftDateISO(activeDate, 1); renderAll(); });
  el.todayBtn.addEventListener('click', () => { activeDate = toLocalISO(); renderAll(); });
  el.datePicker.addEventListener('change', (e) => {
    if (e.target.value) {
      activeDate = e.target.value;
      renderAll();
    }
  });

  // Topbar actions
  el.undoBtn.addEventListener('click', performUndo);
  el.addBlockBtn.addEventListener('click', () => openBlockDialog(null));
  el.jumpNowBtn.addEventListener('click', () => {
    activeDate = toLocalISO();
    renderAll();
    scrollToNow();
  });
  el.clearFilterBtn.addEventListener('click', () => {
    activeCategoryFilter = null;
    renderAll();
  });

  el.toggleSidebarBtn.addEventListener('click', () => el.leftRail.classList.toggle('open'));

  el.toggleCustomizerBtn.addEventListener('click', () => {
    const hidden = el.customizerDrawer.classList.toggle('hidden');
    el.toggleCustomizerBtn.setAttribute('aria-expanded', String(!hidden));
  });
  el.closeCustomizerBtn.addEventListener('click', () => {
    el.customizerDrawer.classList.add('hidden');
    el.toggleCustomizerBtn.setAttribute('aria-expanded', 'false');
  });

  el.openTemplatesBtn.addEventListener('click', openTemplatesDialog);
  el.openExportBtn.addEventListener('click', () => el.exportDialog.showModal());

  // Timer
  el.timerToggleBtn.addEventListener('click', () => focusTimer.toggle());
  el.timerResetBtn.addEventListener('click', () => focusTimer.reset());

  // Inbox
  el.inboxForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = el.inboxTitleInput.value.trim();
    if (!title) return;
    commitMutation(() => {
      state.inbox.unshift({
        id: uid('tsk'),
        title,
        durationMin: Number(el.inboxDurationSelect.value) || 30,
        categoryId: el.inboxCategorySelect.value || state.categories[0].id,
        priority: 'normal'
      });
    });
    el.inboxTitleInput.value = '';
  });

  el.inboxList.addEventListener('dragstart', (e) => {
    const item = e.target.closest('.inbox-item');
    if (!item) return;
    dragInboxTaskId = item.dataset.taskId;
    e.dataTransfer?.setData('text/plain', dragInboxTaskId);
  });

  el.inboxList.addEventListener('click', (e) => {
    const item = e.target.closest('.inbox-item');
    if (!item) return;
    const taskId = item.dataset.taskId;
    const btn = e.target.closest('button');
    if (!btn) return;

    if (btn.dataset.action === 'delete-task') {
      commitMutation(() => {
        state.inbox = state.inbox.filter((t) => t.id !== taskId);
      });
    } else if (btn.dataset.action === 'schedule-task') {
      const task = state.inbox.find((t) => t.id === taskId);
      if (!task) return;
      const s = state.settings;
      const slot = findNextFreeSlot(getDayBlocks(), task.durationMin, s.dayStartHour, s.dayEndHour, s.snapMinutes);
      commitMutation(() => {
        state.inbox = state.inbox.filter((t) => t.id !== taskId);
        if (!state.days[activeDate]) state.days[activeDate] = [];
        state.days[activeDate].push(cloneBlock({
          title: task.title,
          startMin: slot.startMin,
          endMin: slot.endMin,
          categoryId: task.categoryId,
          priority: task.priority
        }));
      });
      showToast(`Slotted "${task.title}" at ${formatMinutes(slot.startMin, s.clockFormat)}`);
    }
  });

  // Categories
  el.addCategoryBtn.addEventListener('click', () => openCategoryDialog(null));
  el.categoryList.addEventListener('click', (e) => {
    const row = e.target.closest('.category-row');
    if (!row) return;
    const catId = row.dataset.catId;
    if (e.target.closest('[data-action="edit-cat"]')) {
      openCategoryDialog(catId);
      return;
    }
    activeCategoryFilter = activeCategoryFilter === catId ? null : catId;
    renderAll();
  });

  // Day actions
  el.copyNextDayBtn.addEventListener('click', () => {
    const current = getDayBlocks();
    if (!current.length) return showToast('Nothing to copy on this day');
    const nextISO = shiftDateISO(activeDate, 1);
    commitMutation(() => {
      state.days[nextISO] = current.map((b) => cloneBlock(b, { completed: false }));
    });
    activeDate = nextISO;
    renderAll();
    showToast(`Copied ${current.length} blocks to tomorrow`);
  });

  el.clearDayBtn.addEventListener('click', () => {
    const current = getDayBlocks();
    if (!current.length) return;
    commitMutation(() => {
      state.days[activeDate] = [];
    });
    showToast('Cleared day (Undo available)');
  });

  // Block quick interactions (checkbox, focus, edit button)
  el.blocksLayer.addEventListener('click', (e) => {
    const blockEl = e.target.closest('.time-block');
    if (!blockEl) return;
    const blockId = blockEl.dataset.blockId;

    if (e.target.classList.contains('block-check')) {
      e.stopPropagation();
      commitMutation(() => {
        const blk = getDayBlocks().find((b) => b.id === blockId);
        if (blk) blk.completed = e.target.checked;
      });
      return;
    }

    const actionBtn = e.target.closest('.block-action-btn');
    if (!actionBtn) return;
    e.stopPropagation();
    const blk = getDayBlocks().find((b) => b.id === blockId);
    if (!blk) return;

    if (actionBtn.dataset.action === 'edit-block') {
      openBlockDialog(blockId);
    } else if (actionBtn.dataset.action === 'focus-block') {
      const mins = Math.min(180, Math.max(5, blk.endMin - blk.startMin));
      focusTimer.setDurationMinutes(mins, blk.title);
      focusTimer.start();
      showToast(`Focus timer started: ${blk.title}`);
    }
  });

  // Customizer controls
  el.themeSegmented.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-theme-val]');
    if (!btn) return;
    commitMutation(() => { state.settings.theme = btn.dataset.themeVal; }, false);
  });

  el.accentSwatches.addEventListener('click', (e) => {
    const sw = e.target.closest('.swatch');
    if (!sw) return;
    commitMutation(() => { state.settings.accent = sw.dataset.color; }, false);
  });

  el.accentColorInput.addEventListener('input', (e) => {
    state.settings.accent = e.target.value;
    saveState(state);
    applyAppearance();
  });

  el.clockSegmented.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-clock-val]');
    if (!btn) return;
    commitMutation(() => { state.settings.clockFormat = btn.dataset.clockVal; }, false);
  });

  el.snapSegmented.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-snap-val]');
    if (!btn) return;
    commitMutation(() => { state.settings.snapMinutes = Number(btn.dataset.snapVal); }, false);
  });

  el.densitySegmented.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-density-val]');
    if (!btn) return;
    commitMutation(() => { state.settings.density = btn.dataset.densityVal; }, false);
  });

  el.gridStyleSegmented.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-grid-val]');
    if (!btn) return;
    commitMutation(() => { state.settings.gridStyle = btn.dataset.gridVal; }, false);
  });

  el.dayStartSelect.addEventListener('change', (e) => {
    const start = Number(e.target.value);
    commitMutation(() => {
      state.settings.dayStartHour = start;
      if (state.settings.dayEndHour <= start) {
        state.settings.dayEndHour = Math.min(24, start + 1);
      }
    }, false);
  });

  el.dayEndSelect.addEventListener('change', (e) => {
    const end = Number(e.target.value);
    commitMutation(() => {
      state.settings.dayEndHour = end;
      if (state.settings.dayStartHour >= end) {
        state.settings.dayStartHour = Math.max(0, end - 1);
      }
    }, false);
  });

  el.toggleNowLine.addEventListener('change', (e) => {
    commitMutation(() => { state.settings.showNowLine = e.target.checked; }, false);
  });

  el.toggleDimCompleted.addEventListener('change', (e) => {
    commitMutation(() => { state.settings.showCompletedDimmed = e.target.checked; }, false);
  });

  el.toggleChime.addEventListener('change', (e) => {
    commitMutation(() => { state.settings.chimeEnabled = e.target.checked; }, false);
  });

  el.focusDefaultMin.addEventListener('change', (e) => {
    const mins = Math.max(5, Math.min(180, Number(e.target.value) || 25));
    commitMutation(() => { state.settings.focusDefaultMin = mins; }, false);
    if (!focusTimer.running) focusTimer.setDurationMinutes(mins, 'Focus');
  });

  el.resetSettingsBtn.addEventListener('click', () => {
    commitMutation(() => { state.settings = { ...DEFAULT_SETTINGS }; }, false);
    focusTimer.setDurationMinutes(DEFAULT_SETTINGS.focusDefaultMin, 'Focus');
    showToast('Appearance & grid reset to defaults');
  });

  // Block Dialog
  el.blockStartInput.addEventListener('input', updateModalDurationPreview);
  el.blockEndInput.addEventListener('input', updateModalDurationPreview);

  el.blockForm.querySelector('.quick-durations').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-dur]');
    if (!btn) return;
    const startMin = timeInputToMinutes(el.blockStartInput.value);
    const endMin = Math.min(1439, startMin + Number(btn.dataset.dur));
    el.blockEndInput.value = minutesToTimeInput(endMin);
    updateModalDurationPreview();
  });

  el.blockCustomColorEnabled.addEventListener('change', (e) => {
    el.blockCustomColorInput.disabled = !e.target.checked;
  });

  el.addSubtaskBtn.addEventListener('click', () => {
    const text = el.newSubtaskInput.value.trim();
    if (!text) return;
    editingSubtasks.push({ id: uid('st'), text, done: false });
    el.newSubtaskInput.value = '';
    renderModalSubtasks();
  });

  el.newSubtaskInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      el.addSubtaskBtn.click();
    }
  });

  el.modalSubtaskList.addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-st-del]');
    if (delBtn) {
      editingSubtasks.splice(Number(delBtn.dataset.stDel), 1);
      renderModalSubtasks();
      return;
    }
    if (e.target.type === 'checkbox') {
      const idx = Number(e.target.dataset.stIdx);
      if (editingSubtasks[idx]) editingSubtasks[idx].done = e.target.checked;
      renderModalSubtasks();
    }
  });

  el.blockForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = el.blockTitleInput.value.trim();
    const startMin = timeInputToMinutes(el.blockStartInput.value);
    const endMin = timeInputToMinutes(el.blockEndInput.value);
    if (!title || endMin <= startMin) {
      showToast('End time must be after start time');
      return;
    }

    const payload = {
      title,
      startMin,
      endMin,
      categoryId: el.blockCategorySelect.value,
      priority: el.blockPrioritySelect.value,
      customColor: el.blockCustomColorEnabled.checked ? el.blockCustomColorInput.value : null,
      notes: el.blockNotesInput.value.trim(),
      subtasks: editingSubtasks
    };

    commitMutation(() => {
      if (!state.days[activeDate]) state.days[activeDate] = [];
      if (editingBlockId) {
        const idx = state.days[activeDate].findIndex((b) => b.id === editingBlockId);
        if (idx !== -1) state.days[activeDate][idx] = { ...state.days[activeDate][idx], ...payload };
      } else {
        state.days[activeDate].push(cloneBlock(payload));
      }
    });
    el.blockDialog.close();
  });

  el.deleteBlockBtn.addEventListener('click', () => {
    if (!editingBlockId) return;
    commitMutation(() => {
      state.days[activeDate] = getDayBlocks().filter((b) => b.id !== editingBlockId);
    });
    el.blockDialog.close();
    showToast('Block deleted');
  });

  el.duplicateBlockBtn.addEventListener('click', () => {
    const existing = getDayBlocks().find((b) => b.id === editingBlockId);
    if (!existing) return;
    const dur = existing.endMin - existing.startMin;
    const s = state.settings;
    const slot = findNextFreeSlot(getDayBlocks(), dur, s.dayStartHour, s.dayEndHour, s.snapMinutes, existing.endMin);
    commitMutation(() => {
      state.days[activeDate].push(cloneBlock(existing, {
        startMin: slot.startMin,
        endMin: slot.endMin,
        completed: false
      }));
    });
    el.blockDialog.close();
    showToast('Block duplicated');
  });

  el.closeBlockDialogBtn.addEventListener('click', () => el.blockDialog.close());
  el.cancelBlockBtn.addEventListener('click', () => el.blockDialog.close());

  // Category Dialog
  el.categoryForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = el.catNameInput.value.trim();
    if (!name) return;
    const icon = el.catIconInput.value.trim() || '📌';
    const color = el.catColorInput.value;

    commitMutation(() => {
      if (editingCategoryId) {
        const cat = state.categories.find((c) => c.id === editingCategoryId);
        if (cat) Object.assign(cat, { name, icon, color });
      } else {
        state.categories.push({ id: uid('cat'), name, icon, color });
      }
    });
    el.categoryDialog.close();
  });

  el.deleteCategoryBtn.addEventListener('click', () => {
    if (!editingCategoryId || state.categories.length <= 1) return;
    const fallbackId = state.categories.find((c) => c.id !== editingCategoryId)?.id;
    commitMutation(() => {
      state.categories = state.categories.filter((c) => c.id !== editingCategoryId);
      for (const list of Object.values(state.days)) {
        list.forEach((b) => { if (b.categoryId === editingCategoryId) b.categoryId = fallbackId; });
      }
      state.inbox.forEach((t) => { if (t.categoryId === editingCategoryId) t.categoryId = fallbackId; });
      if (activeCategoryFilter === editingCategoryId) activeCategoryFilter = null;
    });
    el.categoryDialog.close();
  });

  el.closeCategoryDialogBtn.addEventListener('click', () => el.categoryDialog.close());
  el.cancelCategoryBtn.addEventListener('click', () => el.categoryDialog.close());

  // Templates Dialog
  el.saveTemplateForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = el.templateNameInput.value.trim();
    const blocks = getDayBlocks();
    if (!name) return;
    if (!blocks.length) return showToast('Schedule at least one block before saving a template');

    commitMutation(() => {
      state.templates.push({
        id: uid('tpl'),
        name,
        builtIn: false,
        blocks: blocks.map((b) => cloneBlock(b, { completed: false }))
      });
    });
    el.templateNameInput.value = '';
    renderTemplatesList();
    showToast(`Saved template "${name}"`);
  });

  el.templateList.addEventListener('click', (e) => {
    const card = e.target.closest('.template-card');
    if (!card) return;
    const tpl = state.templates.find((t) => t.id === card.dataset.tplId);
    if (!tpl) return;
    const btn = e.target.closest('button');
    if (!btn) return;

    if (btn.dataset.action === 'apply-tpl') {
      const mode = document.querySelector('input[name="tpl-apply-mode"]:checked')?.value || 'replace';
      commitMutation(() => {
        const copies = tpl.blocks.map((b) => cloneBlock(b, { completed: false }));
        state.days[activeDate] = mode === 'merge'
          ? [...getDayBlocks(), ...copies]
          : copies;
      });
      el.templatesDialog.close();
      showToast(`Applied "${tpl.name}"`);
    } else if (btn.dataset.action === 'delete-tpl') {
      commitMutation(() => {
        state.templates = state.templates.filter((t) => t.id !== tpl.id);
      });
      renderTemplatesList();
    }
  });

  el.closeTemplatesDialogBtn.addEventListener('click', () => el.templatesDialog.close());

  // Export & Backup Dialog
  el.closeExportDialogBtn.addEventListener('click', () => el.exportDialog.close());
  el.printScheduleBtn.addEventListener('click', () => {
    el.exportDialog.close();
    window.print();
  });
  el.exportIcsBtn.addEventListener('click', () => {
    const blocks = getDayBlocks();
    if (!blocks.length) return showToast('No blocks on this day to export');
    const ics = buildDayICS(activeDate, blocks, state.categories);
    downloadTextFile(`daycraft-${activeDate}.ics`, ics, 'text/calendar;charset=utf-8');
    showToast(`Downloaded daycraft-${activeDate}.ics`);
  });
  el.exportJsonBtn.addEventListener('click', () => {
    downloadTextFile(`daycraft-backup-${toLocalISO()}.json`, JSON.stringify(state, null, 2), 'application/json');
    showToast('Downloaded JSON backup');
  });
  el.importJsonInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseBackupJSON(text);
      commitMutation(() => { state = imported; });
      el.exportDialog.close();
      showToast('Backup restored successfully');
    } catch {
      showToast('Invalid backup JSON file');
    } finally {
      e.target.value = '';
    }
  });

  // Backdrop click close for all dialogs
  [el.blockDialog, el.categoryDialog, el.templatesDialog, el.exportDialog].forEach((dlg) => {
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close();
    });
  });

  // Global keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag);

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) {
      e.preventDefault();
      performUndo();
      return;
    }

    if (typing || document.querySelector('dialog[open]')) return;

    if (e.key.toLowerCase() === 'n') {
      e.preventDefault();
      openBlockDialog(null);
    } else if (e.key.toLowerCase() === 't') {
      activeDate = toLocalISO();
      renderAll();
    } else if (e.key === 'ArrowLeft') {
      activeDate = shiftDateISO(activeDate, -1);
      renderAll();
    } else if (e.key === 'ArrowRight') {
      activeDate = shiftDateISO(activeDate, 1);
      renderAll();
    }
  });

  // System theme change listener
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (state.settings.theme === 'system') applyAppearance();
  });
}

  // ---------- Init ----------
  focusTimer.setDurationMinutes(state.settings.focusDefaultMin, 'Focus');
  initTimelinePointerInteractions();
  initInboxDrop();
  wireEvents();
  renderAll();
  setInterval(updateNowLine, 30000);
})(window.DayCraft);
