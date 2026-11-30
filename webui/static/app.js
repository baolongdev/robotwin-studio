/* RoboTwin Studio — plain JS frontend (no build step) */
'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const svgIcon = (name, cls = 'icon') => `<svg class="${cls}"><use href="#i-${name}"/></svg>`;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

const store = {
  get(key, fallback = null) {
    try {
      const value = localStorage.getItem('rts.' + key);
      return value === null ? fallback : value;
    } catch (e) { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('rts.' + key, String(value)); } catch (e) { /* ignore */ }
  },
};

const CAMERA_LABEL = {
  head: 'Camera chính',
  wrist: 'Camera cổ tay',
  left_wrist: 'Camera cổ tay trái',
  right_wrist: 'Camera cổ tay phải',
};
const CAMERA_SHORT = {
  head: 'Chính',
  wrist: 'Cổ tay',
  left_wrist: 'Cổ tay trái',
  right_wrist: 'Cổ tay phải',
};
const shortCameraLabel = (cam) => CAMERA_SHORT[cam] || CAMERA_LABEL[cam] || cam;
const CAMERA_ORDER = ['head', 'wrist', 'left_wrist', 'right_wrist'];
const RUNNING_STATES = ['starting', 'planning', 'recording'];
const TERMINAL_STATES = ['done', 'failed', 'cancelled'];
// Categorical slots 1-6 from the validated reference palette (adjacent-pair safe).
const JOINT_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17'];
const GRIPPER_COLORS = ['#257de0', '#f47230'];
const RAD2DEG = 180 / Math.PI;
const STATE_LABEL = {
  starting: 'Đang khởi động', planning: 'Lập kế hoạch', recording: 'Đang ghi dữ liệu',
  done: 'Hoàn thành', failed: 'Thất bại', cancelled: 'Đã dừng', idle: 'Đang chờ',
};
const LAYOUTS = ['main', 'main-secondary', 'split', 'grid', 'pip'];
const TABS = ['task', 'config', 'status', 'logs', 'episodes'];

const S = {
  catalog: [],
  samples: [],
  info: null,
  gpu: null,
  connected: null,
  envTask: '',
  arm: 'auto',
  randomize: true,
  resolved: null,
  resolveError: '',
  resolving: false,
  starting: false,
  job: null,
  jobPollTimer: null,
  syncing: false,
  lastState: null,
  layout: LAYOUTS.includes(store.get('layout')) ? store.get('layout') : 'main-secondary',
  primary: store.get('primary') || 'head',
  joint: {
    data: null,
    reason: '',
    source: null,
    url: null,
    sig: '',
    fetchAt: 0,
    loading: false,
    paused: false,
    window: 30,
    episode: null,
    task: null,
    hover: null,
    charts: [],
    redrawQueued: false,
    chartKey: '',
    samples: [],
  },
  history: {
    search: '',
    task: '',
    config: '',
    sort: 'newest',
    closed: new Set(),
    limit: 50,
  },
  tab: 'task',
  sidebarCollapsed: store.get('sidebarCollapsed') === '1',
  replayMode: false,
  replay: null,
  selectedEpisodeId: null,
  episodes: [],
  episodesSig: '',
  log: { full: [], clearAt: 0, filter: 'all', autoScroll: true, displayPaused: false, scrollTop: 0 },
  resolveSeq: 0,
  tileKey: '',
  gpuTimer: null,
  episodesTimer: null,
  idleCameras: ['head', 'wrist'],
};

class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data || {};
  }
}

async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(path, { cache: 'no-store', ...options });
  } catch (e) {
    setConnection(false);
    throw new ApiError('Không thể kết nối với máy chủ mô phỏng.', 0, {});
  }
  setConnection(true);
  let data = {};
  try { data = await res.json(); } catch (e) { data = {}; }
  if (!res.ok) throw new ApiError(data.error || `Lỗi HTTP ${res.status}`, res.status, data);
  return data;
}

function setConnection(ok) {
  const previous = S.connected;
  S.connected = ok;
  const chip = $('#connection');
  chip.classList.toggle('offline', !ok);
  $('#connection-label').textContent = ok ? 'Đã kết nối' : 'Mất kết nối';
  if (!ok && previous === true) toast('Mất kết nối máy chủ — đang thử lại…', 'error', 3000);
}

function toast(message, type = 'info', ms = 4200) {
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  box.appendChild(el);
  while (box.children.length > 4) box.firstElementChild.remove();
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 160ms'; }, ms - 180);
  setTimeout(() => el.remove(), ms);
}

function fmtBytes(bytes) {
  if (bytes == null) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let n = Number(bytes), i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i += 1; }
  return `${i === 0 ? Math.round(n) : n.toFixed(n >= 100 ? 0 : 1)} ${units[i]}`;
}

function fmtAgo(ts) {
  if (!ts) return '';
  const sec = Math.max(0, Date.now() / 1000 - ts);
  if (sec < 60) return 'vừa xong';
  if (sec < 3600) return `${Math.floor(sec / 60)} phút trước`;
  if (sec < 86400) return `${Math.floor(sec / 3600)} giờ trước`;
  if (sec < 86400 * 30) return `${Math.floor(sec / 86400)} ngày trước`;
  return new Date(ts * 1000).toLocaleDateString();
}

function fmtElapsed(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0));
  const m = Math.floor(total / 60), s = total % 60;
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}s`;
}

function fmtClock(seconds) {
  if (!Number.isFinite(seconds)) return '0:00';
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60), s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const pad3 = (n) => String(n ?? 0).padStart(3, '0');
const displayTask = (task) => {
  const item = S.catalog.find((entry) => entry.task === task);
  return item ? item.display : String(task || '').replaceAll('_', ' ');
};
const armLabel = (arm) => (arm === 'single' ? 'Một tay' : arm === 'dual' ? 'Hai tay' : 'Tự động');
const isRunning = () => !!(S.job && RUNNING_STATES.includes(S.job.state));
const isTerminal = (state) => TERMINAL_STATES.includes(state);

function orderCameras(cams) {
  const set = new Set(cams || []);
  return CAMERA_ORDER.filter((cam) => set.has(cam)).concat(
    Array.from(set).filter((cam) => !CAMERA_ORDER.includes(cam)),
  );
}

function selectedCatalogItem(task) {
  return S.catalog.find((entry) => entry.task === task) || null;
}

/* ------------------------------------------------------------------ boot */
document.addEventListener('DOMContentLoaded', init);

async function init() {
  restorePreferences();
  bindEvents();
  buildCameraPlaceholders();
  updateRunState();
  renderStatusIdle();
  renderJoint();
  await Promise.allSettled([loadCatalog(), loadEpisodes(), refreshGpu()]);
  await syncJob();
  S.gpuTimer = setInterval(refreshGpu, 10000);
  S.episodesTimer = setInterval(loadEpisodes, 30000);
  const params = new URLSearchParams(location.search);
  const wantedLayout = params.get('layout');
  const wantedTab = params.get('tab');
  if (TABS.includes(wantedTab)) setSidebarTab(wantedTab);
  if (params.get('advanced') === '1') $('#advanced').open = true;
  const wantedSidebar = params.get('sidebar');
  if (wantedSidebar === '1' || wantedSidebar === '0') {
    if (window.innerWidth <= 1024) {
      $('#sidebar').classList.toggle('open', wantedSidebar === '1');
    } else {
      S.sidebarCollapsed = wantedSidebar === '0';
      store.set('sidebarCollapsed', S.sidebarCollapsed ? '1' : '0');
      $('#sidebar').classList.toggle('collapsed', S.sidebarCollapsed);
    }
    syncSidebarToggle();
  }
  if (LAYOUTS.includes(wantedLayout)) {
    S.layout = wantedLayout;
    setLayoutButtons();
  }
  const wantedTask = params.get('task');
  const wantedPrompt = params.get('prompt');
  const wantedArm = params.get('arm');
  if (wantedTask) setEnvTask(wantedTask);
  if (wantedPrompt) $('#prompt-input').value = wantedPrompt;
  if (wantedArm === 'single' || wantedArm === 'dual') S.arm = wantedArm;
  if (wantedTask || wantedPrompt || wantedArm) {
    renderRobotOptions();
    scheduleResolve();
  }
  const wantedEpisode = params.get('episode');
  if (wantedEpisode) {
    const episode = S.episodes.find((item) => item.id === wantedEpisode);
    if (episode) startReplay(episode);
  }
}

function restorePreferences() {
  setSidebarTab('task');
  if (S.sidebarCollapsed && window.innerWidth > 1024) $('#sidebar').classList.add('collapsed');
  setLayoutButtons();
  syncSidebarToggle();
}

/* ----------------------------------------------------------- catalog/env */
async function loadCatalog() {
  try {
    const data = await api('/api/tasks');
    S.catalog = data.tasks || [];
    S.samples = data.samples || [];
    buildEnvList('');
    renderRobotOptions();
    updateSuggestions();
    if (!S.resolved && !S.resolveError) renderResolved();
    renderJoint();
  } catch (e) {
    toast('Không tải được danh sách môi trường.', 'error');
  }
}

function buildEnvList(filter) {
  const list = $('#env-list');
  const term = (filter || '').trim().toLowerCase();
  const items = [];
  const autoSelected = !S.envTask;
  items.push(`<button type="button" class="combo-item ${autoSelected ? 'active' : ''}" data-task="">
    <span class="combo-name">Tự động theo câu lệnh</span>
    <span class="combo-task">tự động</span>
  </button>`);
  for (const entry of S.catalog) {
    if (term && !`${entry.display} ${entry.task}`.toLowerCase().includes(term)) continue;
    const tags = [
      entry.single ? '<span class="arm-tag" title="Một tay">1T</span>' : '',
      entry.dual ? '<span class="arm-tag" title="Hai tay">2T</span>' : '',
    ].join('');
    items.push(`<button type="button" class="combo-item ${S.envTask === entry.task ? 'active' : ''}" data-task="${esc(entry.task)}">
      <span class="combo-name">${esc(entry.display)}</span>
      <span class="combo-task">${esc(entry.task)}</span>
      <span class="arm-tags">${tags}</span>
    </button>`);
  }
  list.innerHTML = items.length ? items.join('') : '<div class="combo-empty">Không tìm thấy môi trường.</div>';
}

function setEnvTask(task) {
  S.envTask = task || '';
  const item = selectedCatalogItem(S.envTask);
  $('#env-value').textContent = item ? item.display : 'Tự động theo câu lệnh';
  $('#env-source').textContent = item ? 'đã chọn' : 'tự động';
  S.arm = 'auto';
  renderRobotOptions();
  updateSuggestions();
  scheduleResolve();
  closeEnvPopover();
}

function openEnvPopover() {
  const pop = $('#env-popover');
  pop.hidden = false;
  $('#env-trigger').setAttribute('aria-expanded', 'true');
  buildEnvList('');
  $('#env-search').value = '';
  setTimeout(() => $('#env-search').focus(), 0);
}

function closeEnvPopover() {
  $('#env-popover').hidden = true;
  $('#env-trigger').setAttribute('aria-expanded', 'false');
}

function renderRobotOptions() {
  const task = S.envTask || (S.resolved ? S.resolved.task : '');
  const item = selectedCatalogItem(task);
  const singleOk = !item || item.single;
  const dualOk = !item || item.dual;
  if (S.arm === 'single' && !singleOk) S.arm = 'auto';
  if (S.arm === 'dual' && !dualOk) S.arm = 'auto';
  const options = [
    '<option value="auto">Tự động</option>',
    `<option value="single" ${singleOk ? '' : 'disabled'}>Một tay${singleOk ? '' : ' — không hỗ trợ'}</option>`,
    `<option value="dual" ${dualOk ? '' : 'disabled'}>Hai tay${dualOk ? '' : ' — không hỗ trợ'}</option>`,
  ];
  const select = $('#robot-select');
  select.innerHTML = options.join('');
  select.value = S.arm;
  select.disabled = isRunning();
}

function updateSuggestions() {
  const task = S.envTask || (S.resolved ? S.resolved.task : '');
  const item = selectedCatalogItem(task);
  const suggestions = (item && item.suggestions && item.suggestions.length ? item.suggestions : S.samples).slice(0, 5);
  const box = $('#suggestions');
  if (!suggestions.length) { box.innerHTML = ''; return; }
  box.innerHTML = suggestions.map((text) => `<button type="button" class="suggestion" data-prompt="${esc(text)}" title="${esc(text)}">${esc(text)}</button>`).join('');
}

/* -------------------------------------------------------------- resolve */
let resolveTimer = null;
function scheduleResolve() {
  clearTimeout(resolveTimer);
  resolveTimer = setTimeout(doResolve, 280);
}

async function doResolve() {
  const prompt = $('#prompt-input').value.trim();
  if (!S.envTask && !prompt) {
    S.resolved = null;
    S.resolveError = '';
    S.resolving = false;
    renderResolved();
    updateRunState();
    return;
  }
  const seq = ++S.resolveSeq;
  S.resolving = true;
  renderResolved();
  const params = new URLSearchParams();
  if (prompt) params.set('prompt', prompt);
  if (S.envTask) params.set('task', S.envTask);
  if (S.arm !== 'auto') params.set('arm', S.arm);
  try {
    const data = await api(`/api/resolve?${params.toString()}`);
    if (seq !== S.resolveSeq) return;
    S.resolved = data.mapping;
    S.resolveError = '';
  } catch (e) {
    if (seq !== S.resolveSeq) return;
    S.resolved = null;
    S.resolveError = e.message;
  } finally {
    if (seq === S.resolveSeq) {
      S.resolving = false;
      renderResolved();
      renderRobotOptions();
      updateSuggestions();
      updateRunState();
    }
  }
}

function renderResolved() {
  const box = $('#resolved');
  if (S.resolving) {
    box.className = 'resolved';
    box.innerHTML = '<span class="muted">Resolving task…</span>';
    return;
  }
  if (S.resolveError) {
    box.className = 'resolved error';
    box.innerHTML = `${svgIcon('alert')}<span>${esc(S.resolveError)}</span>`;
    return;
  }
  if (!S.resolved) {
    box.className = 'resolved';
    box.innerHTML = '<span class="muted">Nhập câu lệnh hoặc chọn môi trường.</span>';
    return;
  }
  const m = S.resolved;
  box.className = 'resolved ok';
  box.innerHTML = `<span>→</span><b>${esc(m.display || displayTask(m.task))}</b>
    <span class="badge subtle">${esc(armLabel(m.arm_mode))}</span>
    <span class="badge subtle mono">${esc(m.config)}</span>`;
}

function expectedCamerasForArm(arm) {
  if (arm === 'dual') return ['head', 'left_wrist', 'right_wrist'];
  if (arm === 'single') return ['head', 'wrist'];
  return [];
}

function currentCamerasForJob(job) {
  if (!job) return S.idleCameras;
  const expected = expectedCamerasForArm(job.arm_mode);
  let frames = Array.isArray(job.frames) ? job.frames : [];
  // Early live frames may expose a generic wrist (or one side) before both
  // wrist cameras exist. Keep the two-arm tile set stable from the start.
  if (job.arm_mode === 'dual') frames = frames.filter((cam) => cam !== 'wrist');
  if (job.arm_mode === 'single') frames = frames.filter((cam) => cam !== 'left_wrist' && cam !== 'right_wrist');
  const cams = Array.from(new Set([...expected, ...frames]));
  return cams.length ? orderCameras(cams) : S.idleCameras;
}

function liveCameraSrc(job, cam) {
  const id = encodeURIComponent(job.id);
  return `/api/live/${id}/${encodeURIComponent(cam)}.jpg?t=${job.ended_at || job.started_at || 0}`;
}

function recordedThumbSrc(job, cam) {
  const video = (job.videos || []).find((item) => item && item.camera === cam);
  if (!video || !video.url || !video.url.startsWith('/media/')) return null;
  return '/thumb/' + video.url.slice('/media/'.length);
}

/* --------------------------------------------------------------- run flow */
function parseEpisodes() {
  const value = Number($('#episodes-input').value || '1');
  return Number.isInteger(value) ? value : NaN;
}

function parseSeed() {
  const raw = $('#seed-input').value.trim();
  if (raw === '') return null;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 ? value : NaN;
}

function runBlockedReason() {
  if (S.starting) return 'Đang gửi yêu cầu…';
  if (isRunning()) return 'Đang có tác vụ khác chạy.';
  if (!S.resolved || S.resolveError) return 'Cần câu lệnh hợp lệ hoặc môi trường đã chọn.';
  const episodes = parseEpisodes();
  if (!Number.isInteger(episodes) || episodes < 1 || episodes > 10) return 'Số lượt thực hiện phải từ 1 đến 10.';
  const seed = parseSeed();
  if (Number.isNaN(seed)) return 'Seed ngẫu nhiên phải là số nguyên không âm hoặc để trống.';
  if (S.gpu && S.gpu.ok === false) {
    return `GPU chỉ còn ${S.gpu.free_mib} MiB VRAM trống (cần ${S.gpu.min_free_mib} MiB).`;
  }
  return '';
}

function updateRunState() {
  const reason = runBlockedReason();
  const btn = $('#run-btn');
  btn.disabled = !!reason;
  btn.title = reason || 'Thực thi tác vụ (Ctrl+Enter)';
  $('#cancel-btn').disabled = !isRunning();
  $('#reset-btn').disabled = isRunning();
  const active = isRunning();
  ['#env-trigger', '#robot-select', '#seed-input', '#episodes-input', '#random-switch', '#prompt-input', '#policy-select']
    .forEach((sel) => { const el = $(sel); if (el) el.disabled = active; });
  if (!active) {
    $('#random-switch').setAttribute('aria-checked', String(S.randomize));
    $('#robot-select').value = S.arm;
  }
  updateAdvanced();
}

async function runTask() {
  const reason = runBlockedReason();
  if (reason) {
    toast(reason, 'error');
    return;
  }
  const seed = parseSeed();
  const payload = {
    prompt: $('#prompt-input').value.trim(),
    task: S.envTask || undefined,
    arm: S.arm === 'auto' ? undefined : S.arm,
    episodes: parseEpisodes(),
    randomize: S.randomize,
    seed: seed === null ? undefined : seed,
  };
  S.starting = true;
  updateRunState();
  $('#run-btn').textContent = 'Đang khởi động…';
  try {
    const data = await api('/api/prompt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const job = data.job;
    adoptJob(job, false);
    toast(`Đã bắt đầu: ${displayTask(job.task)}`, 'info');
    scheduleJobPoll(700);
  } catch (e) {
    if (e.status === 503) refreshGpu();
    if (e.data && e.data.job) {
      adoptJob(e.data.job, false);
      scheduleJobPoll(900);
    }
    showStatusError(e.message);
    toast(e.message, 'error', 6500);
  } finally {
    S.starting = false;
    $('#run-btn').textContent = 'Thực thi';
    updateRunState();
  }
}

async function cancelTask() {
  if (!S.job || !isRunning()) return;
  try {
    await api(`/api/job/${encodeURIComponent(S.job.id)}/cancel`, { method: 'POST' });
    toast('Đã yêu cầu dừng tác vụ.', 'info');
    scheduleJobPoll(500);
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function resetWorkspace() {
  if (isRunning()) return;
  try {
    await api('/api/reset', { method: 'POST' });
  } catch (e) { /* the display can still reset */ }
  S.job = null;
  S.lastState = null;
  S.envTask = '';
  S.arm = 'auto';
  S.randomize = true;
  S.resolved = null;
  S.resolveError = '';
  S.selectedEpisodeId = null;
  resetLogState();
  S.joint.data = null;
  S.joint.reason = '';
  S.joint.sig = '';
  S.joint.source = null;
  S.joint.url = null;
  S.joint.episode = null;
  S.joint.hover = null;
  S.joint.chartKey = '';
  S.joint.task = null;
  S.joint.paused = false;
  $('#joint-pause').checked = false;
  $('#prompt-input').value = '';
  $('#seed-input').value = '';
  $('#episodes-input').value = '1';
  $('#env-value').textContent = 'Tự động theo câu lệnh';
  $('#env-source').textContent = 'tự động';
  exitReplay(false);
  $('#replay-bar').hidden = true;
  renderRobotOptions();
  renderResolved();
  updateSuggestions();
  renderStatusIdle();
  renderLog();
  buildCameraPlaceholders();
  renderJoint();
  loadJointData(true);
  updateRunState();
  document.querySelectorAll('.ep-row.selected').forEach((el) => el.classList.remove('selected'));
  toast('Đã đặt lại khu làm việc.', 'info');
}

/* ---------------------------------------------------------------- job sync */
function scheduleJobPoll(delay = 1200) {
  clearTimeout(S.jobPollTimer);
  S.jobPollTimer = setTimeout(syncJob, delay);
}

async function syncJob() {
  if (S.syncing) return;
  S.syncing = true;
  try {
    const data = await api('/api/job/current');
    const job = data.job || null;
    const relevantJob = job && (S.job || RUNNING_STATES.includes(job.state));
    if (relevantJob) {
      const changed = !S.job || S.job.id !== job.id;
      const previousState = S.lastState;
      if (changed) {
        adoptJob(job, false);
      } else {
        S.job = job;
        renderJob(job);
      }
      if (previousState && RUNNING_STATES.includes(previousState) && isTerminal(job.state)) {
        handleJobEnd(job);
      } else if (!previousState || previousState !== job.state) {
        if (job.state === 'recording') toast('Mô phỏng đang ghi dữ liệu.', 'info', 2600);
      }
      S.lastState = job.state;
      scheduleJobPoll(isRunning() ? 1000 : 5000);
    } else {
      if (S.job) {
        S.job = null;
        S.lastState = null;
        S.tileKey = '';
        S.joint.data = null;
        S.joint.reason = '';
        S.joint.sig = '';
        S.joint.source = null;
        S.joint.url = null;
        S.joint.hover = null;
        S.joint.chartKey = '';
        S.joint.task = null;
        if (!S.replayMode) {
          renderStatusIdle();
          buildCameraPlaceholders();
          renderJoint();
          loadJointData(true);
        }
        updateRunState();
      }
      scheduleJobPoll(5000);
    }
  } catch (e) {
    scheduleJobPoll(4000);
  } finally {
    S.syncing = false;
  }
}

function adoptJob(job, announce = true) {
  const changed = !S.job || S.job.id !== job.id;
  S.job = job;
  if (changed) {
    S.lastState = null;
    S.selectedEpisodeId = null;
    resetLogState();
    S.joint.data = null;
    S.joint.reason = '';
    S.joint.sig = '';
    S.joint.source = null;
    S.joint.url = null;
    S.joint.episode = null;
    S.joint.hover = null;
    S.joint.chartKey = '';
    S.joint.task = null;
    S.joint.paused = false;
    const pauseBox = $('#joint-pause');
    if (pauseBox) pauseBox.checked = false;
    renderJoint();
    if (RUNNING_STATES.includes(job.state)) {
      exitReplay(false);
      $('#replay-bar').hidden = true;
      hydrateFormFromJob(job);
    }
    closeEnvPopover();
    markSelectedEpisode();
    S.tileKey = '';
  }
  if (announce) toast(`Phát hiện phiên chạy: ${displayTask(job.task)}`, 'info', 2600);
  renderJob(job);
}

function hydrateFormFromJob(job) {
  if (!$('#prompt-input').value.trim() && job.prompt) $('#prompt-input').value = job.prompt;
  if (job.task) {
    S.envTask = job.task;
    const item = selectedCatalogItem(job.task);
    $('#env-value').textContent = item ? item.display : displayTask(job.task);
    $('#env-source').textContent = 'đã chọn';
  }
  if (job.arm_mode === 'single' || job.arm_mode === 'dual') S.arm = job.arm_mode;
  $('#seed-input').value = job.seed == null ? '' : String(job.seed);
  $('#episodes-input').value = String(job.episodes || 1);
  S.randomize = job.randomize !== false;
  $('#random-switch').setAttribute('aria-checked', String(S.randomize));
  renderRobotOptions();
  updateSuggestions();
  scheduleResolve();
}

function updateFooterStatus(job) {
  const box = $('#footer-status');
  const text = $('#footer-status-text');
  box.className = 'footer-status';
  if (!job) {
    text.textContent = 'Sẵn sàng';
    return;
  }
  const state = job.state;
  if (RUNNING_STATES.includes(state)) box.classList.add(state === 'recording' ? 'running' : 'planning');
  else if (state === 'done') box.classList.add('done');
  else if (state === 'failed') box.classList.add('failed');
  const progress = job.progress || {};
  const episode = progress.episode;
  const frame = progress.frame ?? (job.live || {}).frame_index;
  const parts = [STATE_LABEL[state] || state];
  if (episode != null) parts.push(`Lượt ${episode + 1}/${job.episodes || 1}`);
  if (frame != null) parts.push(`khung ${frame}`);
  if (job.elapsed) parts.push(fmtElapsed(job.elapsed));
  text.textContent = parts.join(' · ');
  box.title = text.textContent;
}

function handleJobEnd(job) {
  loadEpisodes(true);
  if (job.state === 'done') {
    const count = (job.videos || []).length;
    toast(`Tác vụ hoàn thành${count ? ` — ${count} video` : ''}.`, 'success');
  } else if (job.state === 'failed') {
    toast(job.error || 'Tác vụ thất bại.', 'error', 6500);
  } else if (job.state === 'cancelled') {
    toast('Đã dừng tác vụ.', 'info');
  }
}

function renderJob(job) {
  renderSimState(job);
  const running = isRunning();
  const state = job.state;
  const display = displayTask(job.task);
  const progress = job.progress || {};
  const live = job.live || {};

  $('#status-badge').textContent = STATE_LABEL[state] || state;
  $('#status-badge').className = `badge state ${state}`;
  $('#st-task').textContent = display;
  $('#st-task').title = display;
  const episodeNow = progress.episode ?? live.episode;
  const episodeTotal = job.episodes || 1;
  $('#st-episode').textContent = episodeNow == null
    ? (episodeTotal > 1 ? `— / ${episodeTotal}` : '—')
    : `${episodeNow + 1} / ${episodeTotal}`;
  const frame = progress.frame ?? live.frame_index;
  $('#st-frame').textContent = frame == null ? '—' : String(frame);
  $('#st-elapsed').textContent = fmtElapsed(job.elapsed);
  const frames = job.frames || [];
  const robot = job.config || armLabel(job.arm_mode) || '—';
  const cameraText = frames.length
    ? `${frames.length} · ${frames.map((cam) => shortCameraLabel(cam)).join(', ')}`
    : '—';
  $('#st-robot').textContent = robot;
  $('#st-robot').title = robot;
  $('#st-fps').textContent = live.fps == null ? '—' : String(live.fps);
  $('#st-cameras').textContent = cameraText;
  $('#st-cameras').title = cameraText;
  $('#st-recording').textContent = state === 'recording' ? 'Có' : state === 'done' ? 'Đã lưu' : running ? 'Đang chờ' : 'Không';
  $('#st-result').textContent = state === 'done' ? 'Thành công'
    : state === 'failed' ? 'Thất bại'
      : state === 'cancelled' ? 'Đã dừng' : '—';
  const progressEl = $('#st-progress');
  progressEl.hidden = false;
  progressEl.classList.toggle('done', state === 'done');
  progressEl.classList.toggle('failed', state === 'failed' || state === 'cancelled');
  progressEl.classList.toggle('running', running);
  $('#st-message').textContent = job.message || '';
  if (job.error && state === 'failed') {
    showStatusError(job.error);
  } else {
    hideStatusError();
  }
  $('#adv-output').textContent = `data/prompt_lab/${job.id}`;

  if (!S.replayMode) {
    $('#workspace-context').textContent = `${display} · ${STATE_LABEL[state] || state}`;
    $('#live-badge').hidden = !running;
  }
  $('#cancel-btn').disabled = !running;
  updateFooterStatus(job);
  updateRunState();

  updateLogFromJob(job);
  updateSummary(job);
  if (!S.replayMode) {
    renderLiveCameras(job);
  }
  loadJointData();
  renderLog();
}

function renderStatusIdle() {
  $('#status-badge').textContent = 'Đang chờ';
  $('#status-badge').className = 'badge state';
  $('#st-task').textContent = '—';
  $('#st-task').title = '';
  $('#st-episode').textContent = '—';
  $('#st-frame').textContent = '—';
  $('#st-elapsed').textContent = '—';
  $('#st-robot').textContent = '—';
  $('#st-robot').title = '';
  $('#st-fps').textContent = '—';
  $('#st-cameras').textContent = '—';
  $('#st-cameras').title = '';
  $('#st-recording').textContent = 'Không';
  $('#st-result').textContent = '—';
  $('#st-progress').hidden = true;
  $('#st-message').textContent = 'Chưa có phiên chạy.';
  hideStatusError();
  $('#workspace-context').textContent = 'Chưa có phiên chạy';
  $('#live-badge').hidden = true;
  renderSimState(null);
  updateFooterStatus(null);
  updateSummary(null);
}

function showStatusError(message) {
  const el = $('#st-error');
  el.hidden = false;
  el.textContent = message;
}
function hideStatusError() { $('#st-error').hidden = true; }

function renderSimState(job) {
  const chip = $('#sim-chip');
  const label = $('#sim-label');
  chip.className = 'chip';
  if (!job) {
    label.textContent = 'Đang chờ';
    return;
  }
  const state = job.state;
  label.textContent = STATE_LABEL[state] || state;
  if (RUNNING_STATES.includes(state)) chip.classList.add(state === 'recording' ? 'running' : 'planning');
  else if (state === 'done') chip.classList.add('done');
  else if (state === 'failed') chip.classList.add('failed');
}

/* -------------------------------------------------------------------- log */
function classifyLine(line) {
  const low = line.toLowerCase();
  if (/(error|traceback|exception|out of memory|failed)/.test(low)) return 'error';
  if (/(warn|deprecated)/.test(low)) return 'warn';
  return 'info';
}

function renderLog(force = false) {
  const body = $('#log-body');
  if (!body || (S.log.displayPaused && !force)) return;
  const visible = body.offsetParent !== null;
  const previous = visible ? body.scrollTop : S.log.scrollTop;
  const lines = S.log.full.slice(S.log.clearAt).slice(-200);
  const filter = S.log.filter;
  const shown = lines.filter((line) => {
    const level = classifyLine(line);
    if (filter === 'info') return level === 'info';
    if (filter === 'warn') return level === 'warn';
    if (filter === 'error') return level === 'error';
    return true;
  });
  if (!shown.length) {
    body.innerHTML = '<div class="log-empty">Chưa có nhật ký.</div>';
  } else {
    body.innerHTML = shown.map((line) => {
      const level = classifyLine(line);
      return `<div class="log-line ${level}">${esc(line)}</div>`;
    }).join('');
  }
  if (S.log.autoScroll) {
    body.scrollTop = body.scrollHeight;
    if (visible) S.log.scrollTop = body.scrollTop;
  } else {
    body.scrollTop = previous;
    if (visible) S.log.scrollTop = previous;
  }
}

function syncLogControls() {
  const auto = $('#log-autoscroll');
  if (auto) {
    auto.classList.toggle('active', S.log.autoScroll);
    auto.setAttribute('aria-pressed', String(S.log.autoScroll));
    auto.title = S.log.autoScroll ? 'Tự động cuộn: bật' : 'Tự động cuộn: tắt';
  }
  const pause = $('#log-pause');
  if (pause) {
    pause.classList.toggle('active', S.log.displayPaused);
    pause.setAttribute('aria-pressed', String(S.log.displayPaused));
    pause.innerHTML = svgIcon(S.log.displayPaused ? 'play' : 'pause');
    pause.title = S.log.displayPaused ? 'Tiếp tục hiển thị nhật ký' : 'Tạm dừng hiển thị nhật ký';
  }
  const level = $('#log-level');
  if (level) level.value = S.log.filter;
}

function updateLogFromJob(job) {
  const lines = Array.isArray(job.log_tail) ? job.log_tail : [];
  S.log.full = lines;
  if (S.log.clearAt > lines.length) S.log.clearAt = lines.length;
}

function fallbackCopy(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  if (!ok) throw new Error('copy failed');
}

function resetLogState() {
  S.log = { full: [], clearAt: 0, filter: 'all', autoScroll: true, displayPaused: false, scrollTop: 0 };
  syncLogControls();
}

/* -------------------------------------------------------------- cameras */
function buildCameraPlaceholders() {
  S.tileKey = '';
  renderLiveCameras(S.job);
}

function createCameraTile(cam) {
  const tile = document.createElement('article');
  tile.className = 'cam-tile';
  tile.dataset.cam = cam;
  tile.innerHTML = `
    <header class="cam-head">
      <span class="cam-name">${esc(CAMERA_LABEL[cam] || cam)}</span>
      <span class="cam-status"><span class="dot"></span><span class="cam-status-text">Đang chờ</span></span>
      <div class="cam-actions">
        <button type="button" class="icon-btn sm" data-action="snapshot" title="Chụp ảnh ${esc(CAMERA_LABEL[cam] || cam)}" aria-label="Chụp ảnh ${esc(CAMERA_LABEL[cam] || cam)}">${svgIcon('camera')}</button>
        <button type="button" class="icon-btn sm" data-action="fullscreen" title="Toàn màn hình ${esc(CAMERA_LABEL[cam] || cam)}" aria-label="Toàn màn hình ${esc(CAMERA_LABEL[cam] || cam)}">${svgIcon('maximize')}</button>
      </div>
    </header>
    <div class="cam-body">
      <div class="cam-placeholder">${svgIcon('camera')}<span>No camera feed</span></div>
    </div>`;
  tile.querySelector('[data-action="snapshot"]').addEventListener('click', (e) => {
    e.stopPropagation();
    snapshotCamera(tile, cam);
  });
  tile.querySelector('[data-action="fullscreen"]').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFullscreen(tile);
  });
  return tile;
}

function renderLiveCameras(job) {
  if (S.replayMode) { renderReplayCameras(); return; }
  const cams = currentCamerasForJob(job);
  const key = `${job ? job.id : 'idle'}|live|${cams.join(',')}`;
  if (key !== S.tileKey) {
    S.tileKey = key;
    rebuildTiles(cams);
  }
  if (!cams.includes(S.primary)) S.primary = cams[0] || 'head';
  updatePrimarySelect(cams);
  for (const cam of cams) {
    const tile = $(`.cam-tile[data-cam="${cam}"]`);
    if (!tile) continue;
    const body = tile.querySelector('.cam-body');
    const placeholder = body.querySelector('.cam-placeholder');
    const statusText = tile.querySelector('.cam-status-text');
    const status = tile.querySelector('.cam-status');
    const hasFrames = !!(job && Array.isArray(job.frames) && job.frames.includes(cam));
    const ended = !!(job && isTerminal(job.state));
    const liveSrc = hasFrames
      ? (ended
        ? liveCameraSrc(job, cam)
        : `/api/live/${encodeURIComponent(job.id)}/${encodeURIComponent(cam)}.mjpg?t=${job.started_at || 0}`)
      : (ended ? recordedThumbSrc(job, cam) : null);
    let img = body.querySelector('img');
    if (liveSrc) {
      if (!img) {
        img = document.createElement('img');
        img.alt = CAMERA_LABEL[cam] || cam;
        img.addEventListener('error', () => {
          const p = body.querySelector('.cam-placeholder');
          img.remove();
          if (p) {
            p.hidden = false;
            p.querySelector('span').textContent = 'Không có khung hình camera.';
          }
        });
        body.appendChild(img);
      }
      const srcKey = `${job.id}|${cam}|${ended ? 'ended' : 'live'}|${liveSrc}`;
      if (img.dataset.srcKey !== srcKey) {
        img.dataset.srcKey = srcKey;
        img.src = liveSrc;
      }
      if (placeholder) placeholder.hidden = true;
      status.className = 'cam-status' + (ended ? '' : ' live');
      const fps = job.live && job.live.fps;
      statusText.textContent = ended ? 'Đã kết thúc' : (fps ? `Trực tiếp · ${fps} fps` : 'Trực tiếp');
    } else {
      if (img) img.remove();
      if (placeholder) {
        placeholder.hidden = false;
        placeholder.querySelector('span').textContent = job
          ? (RUNNING_STATES.includes(job.state) ? 'Đang chờ khung hình…' : 'Không có khung hình')
          : 'Chưa có hình ảnh camera — hãy chạy tác vụ hoặc phát lại bản ghi';
      }
      status.className = 'cam-status';
      statusText.textContent = 'Đang chờ';
    }
  }
  applyLayout(cams);
}

function rebuildTiles(cams) {
  const area = $('#camera-area');
  area.querySelectorAll('.cam-tile').forEach((el) => el.remove());
  area.classList.remove('pip');
  cams.forEach((cam) => area.append(createCameraTile(cam)));
}

function applyLayout(cams) {
  const area = $('#camera-area');
  const tiles = $$('.cam-tile', area);
  tiles.forEach((tile) => {
    tile.style.gridArea = '';
    tile.style.display = '';
    tile.classList.remove('pip-secondary');
  });
  area.classList.remove('pip');
  const primary = cams.includes(S.primary) ? S.primary : cams[0];
  const primaryTile = $(`.cam-tile[data-cam="${primary}"]`);
  const secondary = cams.filter((cam) => cam !== primary);
  const mode = S.layout;

  const setArea = (tile, areaValue) => { if (tile) tile.style.gridArea = areaValue; };
  if (!cams.length || !primaryTile) {
    area.style.gridTemplateColumns = 'minmax(0,1fr)';
    area.style.gridTemplateRows = 'minmax(0,1fr)';
    return;
  }

  if (window.innerWidth <= 720) {
    area.style.gridTemplateColumns = 'minmax(0,1fr)';
    area.style.gridTemplateRows = `repeat(${cams.length}, minmax(0,1fr))`;
    cams.forEach((cam, index) => {
      setArea($(`.cam-tile[data-cam="${cam}"]`), `${index + 1} / 1 / ${index + 2} / 2`);
    });
    return;
  }

  if (mode === 'main' || secondary.length === 0) {
    area.style.gridTemplateColumns = 'minmax(0,1fr)';
    area.style.gridTemplateRows = 'minmax(0,1fr)';
    setArea(primaryTile, '1 / 1 / 2 / 2');
    secondary.forEach((cam) => {
      const tile = $(`.cam-tile[data-cam="${cam}"]`);
      if (tile) tile.style.display = 'none';
    });
  } else if (mode === 'main-secondary') {
    const cols = secondary.length;
    area.style.gridTemplateColumns = `repeat(${cols}, minmax(0,1fr))`;
    area.style.gridTemplateRows = 'minmax(0,2.2fr) minmax(120px,1fr)';
    setArea(primaryTile, `1 / 1 / 2 / ${cols + 1}`);
    secondary.forEach((cam, index) => {
      setArea($(`.cam-tile[data-cam="${cam}"]`), `2 / ${index + 1} / 3 / ${index + 2}`);
    });
  } else if (mode === 'split') {
    const cols = Math.min(cams.length, 3);
    const rows = Math.ceil(cams.length / cols);
    area.style.gridTemplateColumns = `repeat(${cols}, minmax(0,1fr))`;
    area.style.gridTemplateRows = `repeat(${rows}, minmax(0,1fr))`;
    cams.forEach((cam, index) => {
      const row = Math.floor(index / cols) + 1;
      const col = (index % cols) + 1;
      setArea($(`.cam-tile[data-cam="${cam}"]`), `${row} / ${col} / ${row + 1} / ${col + 1}`);
    });
  } else if (mode === 'grid') {
    const cols = cams.length <= 1 ? 1 : cams.length <= 4 ? 2 : 3;
    const rows = Math.ceil(cams.length / cols);
    area.style.gridTemplateColumns = `repeat(${cols}, minmax(0,1fr))`;
    area.style.gridTemplateRows = `repeat(${rows}, minmax(0,1fr))`;
    cams.forEach((cam, index) => {
      const row = Math.floor(index / cols) + 1;
      const col = (index % cols) + 1;
      setArea($(`.cam-tile[data-cam="${cam}"]`), `${row} / ${col} / ${row + 1} / ${col + 1}`);
    });
  } else if (mode === 'pip') {
    area.classList.add('pip');
    area.style.gridTemplateColumns = 'minmax(0,1fr)';
    area.style.gridTemplateRows = 'minmax(0,1fr)';
    setArea(primaryTile, '1 / 1 / 2 / 2');
    secondary.forEach((cam) => {
      const tile = $(`.cam-tile[data-cam="${cam}"]`);
      if (tile) tile.classList.add('pip-secondary');
    });
  }
}

function updatePrimarySelect(cams) {
  const select = $('#primary-camera');
  const value = cams.includes(S.primary) ? S.primary : (cams[0] || '');
  const signature = cams.join(',');
  if (select.dataset.sig !== signature) {
    select.dataset.sig = signature;
    select.innerHTML = cams.map((cam) => `<option value="${esc(cam)}">${esc(CAMERA_LABEL[cam] || cam)}</option>`).join('');
  }
  select.value = value;
  select.disabled = !cams.length;
}

function setLayout(mode) {
  if (!LAYOUTS.includes(mode)) return;
  S.layout = mode;
  store.set('layout', mode);
  setLayoutButtons();
  if (S.replayMode) renderReplayCameras();
  else renderLiveCameras(S.job);
}

function setLayoutButtons() {
  $$('#layout-modes .seg').forEach((btn) => {
    const active = btn.dataset.mode === S.layout;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function snapshotCamera(tile, cam) {
  const img = tile.querySelector('img');
  const video = tile.querySelector('video');
  const canvas = document.createElement('canvas');
  let width = 0, height = 0;
  if (img && img.naturalWidth) { width = img.naturalWidth; height = img.naturalHeight; }
  else if (video && video.videoWidth) { width = video.videoWidth; height = video.videoHeight; }
  if (!width || !height) { toast('Chưa có khung hình để chụp.', 'error'); return; }
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  try {
    if (img && img.naturalWidth) ctx.drawImage(img, 0, 0, width, height);
    else ctx.drawImage(video, 0, 0, width, height);
  } catch (e) {
    toast('Không chụp được khung hình.', 'error');
    return;
  }
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cam}-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('Đã lưu ảnh chụp.', 'success', 2200);
  }, 'image/png');
}

function toggleFullscreen(element) {
  if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return; }
  if (element.requestFullscreen) element.requestFullscreen().catch(() => toast('Không thể bật toàn màn hình.', 'error'));
}

/* --------------------------------------------------------------- replay */
function startReplay(episode) {
  if (!episode || !episode.cameras || !episode.cameras.length) {
    toast('Bản ghi này chưa có video.', 'error');
    return;
  }
  if (S.replay) {
    Object.values(S.replay.videos || {}).forEach((video) => {
      video.pause();
      video.removeAttribute('src');
      video.load();
    });
  }
  S.joint.data = null;
  S.joint.reason = '';
  S.joint.sig = '';
  S.joint.source = null;
  S.joint.url = null;
  S.joint.hover = null;
  S.joint.chartKey = '';
  S.joint.task = null;
  S.joint.paused = false;
  const jointPauseBox = $('#joint-pause');
  if (jointPauseBox) jointPauseBox.checked = false;
  S.replayMode = true;
  S.selectedEpisodeId = episode.id;
  S.tileKey = '';
  S.primary = episode.cameras.some((cam) => cam.camera === 'head') ? 'head' : episode.cameras[0].camera;
  const cams = orderCameras(episode.cameras.map((cam) => cam.camera));
  S.replay = { episode, videos: {}, master: null, cams };
  S.tileKey = `replay|${episode.id}|${cams.join(',')}`;
  rebuildTiles(cams);
  const byCam = new Map(episode.cameras.map((cam) => [cam.camera, cam]));
  cams.forEach((cam) => {
    const tile = $(`.cam-tile[data-cam="${cam}"]`);
    const body = tile.querySelector('.cam-body');
    const placeholder = body.querySelector('.cam-placeholder');
    if (placeholder) placeholder.remove();
    const video = document.createElement('video');
    video.src = byCam.get(cam).url;
    video.playsInline = true;
    video.preload = 'auto';
    video.muted = true;
    video.addEventListener('loadedmetadata', () => updateReplayUI());
    video.addEventListener('error', () => {
      body.innerHTML = `<div class="cam-placeholder">${svgIcon('alert')}<span>Không xem được video</span></div>`;
    });
    body.appendChild(video);
    S.replay.videos[cam] = video;
    const status = tile.querySelector('.cam-status');
    status.className = 'cam-status replay';
    tile.querySelector('.cam-status-text').textContent = 'Phát lại';
  });
  const masterCam = S.replay.videos[S.primary] ? S.primary : cams[0];
  const master = S.replay.videos[masterCam];
  S.replay.master = master;
  if (master) {
    master.addEventListener('timeupdate', updateReplayUI);
    master.addEventListener('play', () => {
      setReplayIcon(true);
      Object.values(S.replay.videos).forEach((video) => {
        if (video === master) return;
        if (Math.abs(video.currentTime - master.currentTime) > 0.25) {
          try { video.currentTime = master.currentTime; } catch (e) { /* ignore */ }
        }
        video.play().catch(() => {});
      });
    });
    master.addEventListener('pause', () => {
      setReplayIcon(false);
      Object.values(S.replay.videos).forEach((video) => { if (video !== master) video.pause(); });
    });
    master.addEventListener('ended', () => {
      setReplayIcon(false);
      Object.values(S.replay.videos).forEach((v) => v.pause());
      updateReplayUI();
    });
    master.play().catch(() => { setReplayIcon(false); });
  }
  updatePrimarySelect(cams);
  applyLayout(cams);
  $('#replay-bar').hidden = false;
  $('#replay-exit').hidden = false;
  $('#live-badge').hidden = true;
  $('#replay-label').textContent = `${displayTask(episode.task)} · Lượt ${pad3(episode.episode)} · ${episode.camera_count} camera`;
  $('#workspace-context').textContent = `${displayTask(episode.task)} · Phát lại`;
  updateReplayUI();
  updateSummary(S.job);
  loadJointData(true);
  markSelectedEpisode();
}

function updateReplayUI() {
  if (!S.replayMode || !S.replay || !S.replay.master) return;
  const master = S.replay.master;
  const duration = Number.isFinite(master.duration) ? master.duration : 0;
  const current = Number.isFinite(master.currentTime) ? master.currentTime : 0;
  $('#replay-seek').value = duration ? String(Math.round((current / duration) * 1000)) : '0';
  $('#replay-time').textContent = `${fmtClock(current)} / ${fmtClock(duration)}`;
  if (S.replayMode) updateSummary(S.job);
}

function setReplayIcon(playing) {
  const use = $('#replay-play').querySelector('use');
  use.setAttribute('href', playing ? '#i-pause' : '#i-play');
}

function replayToggle() {
  if (!S.replayMode || !S.replay || !S.replay.master) return;
  const master = S.replay.master;
  if (master.paused) {
    Object.values(S.replay.videos).forEach((video) => {
      try { video.currentTime = master.currentTime; } catch (e) { /* ignore */ }
      video.play().catch(() => {});
    });
  } else {
    Object.values(S.replay.videos).forEach((video) => video.pause());
  }
}

function replaySeek(value) {
  if (!S.replayMode || !S.replay || !S.replay.master) return;
  const master = S.replay.master;
  const duration = Number.isFinite(master.duration) ? master.duration : 0;
  const time = duration * (Number(value) / 1000);
  Object.values(S.replay.videos).forEach((video) => {
    try { video.currentTime = time; } catch (e) { /* ignore */ }
  });
  updateReplayUI();
}

function renderReplayCameras() {
  if (!S.replay) return;
  const cams = S.replay.cams;
  const key = `replay|${S.replay.episode.id}|${cams.join(',')}`;
  if (key !== S.tileKey) {
    S.tileKey = key;
    rebuildTiles(cams);
    /* tiles are populated by startReplay; this path only runs on layout changes */
    renderReplayPlaceholders(cams);
  }
  applyLayout(cams);
  updatePrimarySelect(cams);
}

function renderReplayPlaceholders(cams) {
  if (!S.replay || !S.replay.episode) return;
  const byCam = new Map(S.replay.episode.cameras.map((cam) => [cam.camera, cam]));
  cams.forEach((cam) => {
    const tile = $(`.cam-tile[data-cam="${cam}"]`);
    if (!tile) return;
    const body = tile.querySelector('.cam-body');
    if (!body.querySelector('video')) {
      const ph = body.querySelector('.cam-placeholder');
      if (ph) ph.remove();
      const video = document.createElement('video');
      video.src = byCam.get(cam).url;
      video.playsInline = true;
      video.preload = 'auto';
      video.muted = true;
      body.appendChild(video);
      S.replay.videos[cam] = video;
    }
    tile.querySelector('.cam-status').className = 'cam-status replay';
    tile.querySelector('.cam-status-text').textContent = 'Phát lại';
  });
}

function exitReplay(rebuild = true) {
  if (S.replay) {
    Object.values(S.replay.videos || {}).forEach((video) => {
      video.pause();
      video.removeAttribute('src');
      video.load();
    });
  }
  S.replayMode = false;
  S.replay = null;
  S.joint.data = null;
  S.joint.reason = '';
  S.joint.sig = '';
  S.joint.source = null;
  S.joint.url = null;
  S.joint.hover = null;
  S.joint.chartKey = '';
  S.joint.task = null;
  S.joint.paused = false;
  $('#joint-pause').checked = false;
  $('#replay-bar').hidden = true;
  $('#replay-exit').hidden = true;
  setReplayIcon(false);
  S.tileKey = '';
  if (rebuild) {
    renderLiveCameras(S.job);
    loadJointData(true);
    if (S.job) {
      $('#workspace-context').textContent = `${displayTask(S.job.task)} · ${STATE_LABEL[S.job.state] || S.job.state}`;
      $('#live-badge').hidden = !isRunning();
    } else {
      renderStatusIdle();
    }
    updateSummary(S.job);
  }
}

function markSelectedEpisode() {
  $$('.ep-row').forEach((el) => {
    el.classList.toggle('selected', el.dataset.episodeId === S.selectedEpisodeId);
  });
}

/* --------------------------------------------------------------- history */
async function loadEpisodes(force = false) {
  try {
    const data = await api('/api/episodes');
    const episodes = data.episodes || [];
    const signature = JSON.stringify(episodes.map((ep) => [ep.id, ep.mtime, ep.camera_count, ep.result, ep.run_prompt || '']));
    if (!force && signature === S.episodesSig) return;
    S.episodesSig = signature;
    S.episodes = episodes;
    populateHistoryFilters();
    renderHistory();
    if (S.selectedEpisodeId) markSelectedEpisode();
    if (!S.replayMode && !S.job && !S.joint.data) {
      loadJointData(true);
    }
  } catch (e) {
    if (!S.episodes.length) {
      $('#history-body').innerHTML = '<div class="history-empty">Không tải được lịch sử.</div>';
    }
  }
}

function populateHistoryFilters() {
  const select = $('#history-task');
  if (!select) return;
  const tasks = Array.from(new Map(S.episodes.map((ep) => [ep.task, ep.task_display])).entries())
    .sort((a, b) => a[1].localeCompare(b[1]));
  select.innerHTML = '<option value="">Tất cả tác vụ</option>' + tasks
    .map(([task, display]) => `<option value="${esc(task)}">${esc(display)}</option>`).join('');
  if (!tasks.some(([task]) => task === S.history.task)) S.history.task = '';
  select.value = S.history.task;
}

function filteredEpisodes() {
  const h = S.history;
  let items = S.episodes.slice();
  const term = h.search.trim().toLowerCase();
  if (term) {
    items = items.filter((ep) => `${ep.task_display} ${ep.task} ${ep.config} ${ep.run_id || ''} ${ep.instruction || ''} ${ep.run_prompt || ''}`
      .toLowerCase().includes(term));
  }
  if (h.task) items = items.filter((ep) => ep.task === h.task);
  if (h.config) items = items.filter((ep) => (ep.arm_mode || '') === h.config);
  items.sort((a, b) => (h.sort === 'oldest' ? a.mtime - b.mtime : b.mtime - a.mtime));
  return items;
}

function historyDisplayTime(ts) {
  return new Date(ts * 1000).toLocaleString('vi-VN', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function renderHistory() {
  const body = $('#history-body');
  const items = filteredEpisodes();
  const countEl = $('#history-count');
  if (countEl) countEl.textContent = `${items.length} lượt`;
  if (!items.length) {
    body.innerHTML = `<div class="history-empty">${S.episodes.length ? 'Không có bản ghi phù hợp bộ lọc.' : 'Chưa có bản ghi. Hãy chạy tác vụ để tạo bản ghi.'}</div>`;
    return;
  }
  const limited = items.slice(0, S.history.limit);
  const groups = new Map();
  for (const ep of limited) {
    const key = ep.run_id || `manual:${ep.task}/${ep.config}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(ep);
  }
  const html = Array.from(groups.entries()).map(([key, eps]) => {
    const first = eps[0];
    let title;
    if (first.run_id) {
      title = first.run_prompt ? esc(first.run_prompt) : 'Phiên chạy theo câu lệnh';
    } else {
      title = `${esc(displayTask(first.task))} · ${esc(first.config)}`;
    }
    const meta = first.run_id
      ? `<span class="run-meta">${esc(first.run_id)}</span><span class="run-meta">${esc(first.config)}</span>`
      : '';
    const runCount = `<span class="run-count">${eps.length} lượt</span>`;
    const open = S.history.closed.has(key) ? '' : ' open';
    return `<details class="run-group" data-run="${esc(key)}"${open}>
      <summary class="run-head"><svg class="icon run-caret"><use href="#i-chevron-down"/></svg><span class="run-title">${title}</span>${meta}${runCount}</summary>
      <div class="ep-list">${eps.map(episodeRowHtml).join('')}</div>
    </details>`;
  }).join('');
  const remaining = items.length - limited.length;
  const more = remaining > 0
    ? `<div class="episodes-more"><button type="button" class="btn ghost sm" data-action="history-more">Hiện thêm ${Math.min(50, remaining)}</button></div>`
    : '';
  body.innerHTML = html + more;
  markSelectedEpisode();
}

function resultBadge(result) {
  if (result === 'success') return '<span class="ep-badge success">Thành công</span>';
  if (result === 'failed') return '<span class="ep-badge failed">Thất bại</span>';
  return '<span class="ep-badge">Chưa xác định</span>';
}

function downloadHref(ep) {
  const cam = ep.cameras.find((item) => item.camera === 'head') || ep.cameras[0];
  return cam ? { url: cam.url, name: cam.name } : null;
}

function episodeRowHtml(ep) {
  const dl = downloadHref(ep);
  const thumb = ep.thumbnail
    ? `<img loading="lazy" src="${esc(ep.thumbnail)}" alt="" onerror="this.style.display='none'">`
    : `<div class="ph">${svgIcon('camera')}</div>`;
  return `<div class="ep-row" data-episode-id="${esc(ep.id)}" tabindex="0" role="button"
      title="${esc(ep.task_display)} · Lượt ${pad3(ep.episode)} · ${esc(historyDisplayTime(ep.mtime))}">
    <div class="ep-thumb">${thumb}</div>
    <div class="ep-row-main">
      <span class="ep-row-title">${esc(ep.task_display)}</span>
      <span class="ep-row-sub">Lượt ${pad3(ep.episode)} · ${esc(armLabel(ep.arm_mode))} · ${ep.camera_count} camera</span>
    </div>
    ${resultBadge(ep.result)}
    <span class="ep-time">${esc(historyDisplayTime(ep.mtime))}</span>
    <div class="ep-actions">
      <button type="button" class="btn ghost sm" data-action="replay" title="Phát lại bản ghi" aria-label="Phát lại bản ghi">${svgIcon('play')}</button>
      ${ep.joints_url ? `<button type="button" class="btn ghost sm" data-action="joints" title="Dữ liệu khớp" aria-label="Mở dữ liệu khớp">${svgIcon('chart')}</button>` : ''}
      ${dl ? `<a class="btn ghost sm" href="${esc(dl.url)}" download="${esc(dl.name)}" data-action="download" title="Tải video camera chính" aria-label="Tải video camera chính">${svgIcon('download')}</a>` : ''}
    </div>
  </div>`;
}

function handleHistoryClick(event) {
  const target = event.target;
  if (target.closest('a[data-action="download"]')) return;
  const card = target.closest('[data-episode-id]');
  if (!card) return;
  const episode = S.episodes.find((ep) => ep.id === card.dataset.episodeId);
  if (!episode) return;
  if (target.closest('[data-action="joints"]')) {
    startReplay(episode);
    requestAnimationFrame(() => $('#joint-panel').scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
    return;
  }
  startReplay(episode);
}

/* ------------------------------------------------------------------ gpu */
async function refreshGpu() {
  try {
    const data = await api('/api/gpu');
    S.gpu = data.gpu;
    renderGpu();
    updateRunState();
  } catch (e) { /* connection state handled by api */ }
}

function renderGpu() {
  const chip = $('#gpu-chip');
  const gpu = S.gpu;
  if (!gpu) {
    chip.textContent = 'GPU —';
    chip.classList.remove('warn');
    chip.title = 'Không có thông tin GPU.';
    return;
  }
  const usedGb = (gpu.used_mib / 1024).toFixed(1);
  const totalGb = (gpu.total_mib / 1024).toFixed(1);
  const util = Number.isFinite(gpu.utilization) ? `${gpu.utilization}% · ` : '';
  chip.innerHTML = `<span class="gpu-chip-text">GPU ${util}${usedGb}/${totalGb} GB</span><span class="gpu-chip-mini mono">${usedGb}/${totalGb}G</span>`;
  chip.classList.toggle('warn', gpu.ok === false);
  chip.title = gpu.ok
    ? `GPU đang dùng ${gpu.utilization ?? '?'}% · còn ${gpu.free_mib} MiB trống`
    : `VRAM thấp: còn ${gpu.free_mib} MiB (tối thiểu ${gpu.min_free_mib} MiB)`;
}

/* --------------------------------------------------------------- settings */
async function openSettings() {
  try {
    if (!S.info) S.info = await api('/api/info');
    $('#set-data-root').textContent = S.info.data_root || '—';
    $('#set-repo').textContent = S.info.repo || '—';
    $('#set-gpu-min').textContent = `${S.info.gpu_min_free_mib} MiB`;
  } catch (e) {
    $('#set-data-root').textContent = 'không khả dụng';
  }
  $('#settings-dialog').showModal();
}

/* ------------------------------------------------------------------ bind */
function bindEvents() {
  $('#run-btn').addEventListener('click', runTask);
  $('#cancel-btn').addEventListener('click', cancelTask);
  $('#reset-btn').addEventListener('click', resetWorkspace);
  $('#settings-btn').addEventListener('click', openSettings);

  $('#prompt-input').addEventListener('input', () => {
    scheduleResolve();
  });
  $('#prompt-input').addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      if (!runBlockedReason()) runTask();
    }
  });
  $('#seed-input').addEventListener('input', updateRunState);
  $('#episodes-input').addEventListener('input', () => { updateAdvanced(); updateRunState(); });
  $('#random-switch').addEventListener('click', () => {
    S.randomize = !S.randomize;
    $('#random-switch').setAttribute('aria-checked', String(S.randomize));
  });
  $('#robot-select').addEventListener('change', (event) => {
    S.arm = event.target.value;
    scheduleResolve();
  });
  $('#policy-select').addEventListener('change', (event) => {
    if (event.target.value !== 'scripted') {
      event.target.value = 'scripted';
      toast('SmolVLA/Phát lại chưa được cấu hình làm phương thức điều khiển. Hãy dùng Phát lại trong Lịch sử.', 'info', 4200);
    }
  });

  $('#env-trigger').addEventListener('click', () => {
    if ($('#env-popover').hidden) openEnvPopover(); else closeEnvPopover();
  });
  $('#env-search').addEventListener('input', (event) => buildEnvList(event.target.value));
  $('#env-list').addEventListener('click', (event) => {
    const item = event.target.closest('[data-task]');
    if (item) setEnvTask(item.dataset.task || '');
  });
  document.addEventListener('click', (event) => {
    if (!$('#env-combo').contains(event.target)) closeEnvPopover();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    closeEnvPopover();
  });

  $('#suggestions').addEventListener('click', (event) => {
    const button = event.target.closest('[data-prompt]');
    if (!button) return;
    $('#prompt-input').value = button.dataset.prompt;
    $('#prompt-input').focus();
    scheduleResolve();
  });

  $$('#layout-modes .seg').forEach((button) => {
    button.addEventListener('click', () => setLayout(button.dataset.mode));
  });
  $('#joint-window').addEventListener('change', (event) => {
    const value = Number(event.target.value);
    S.joint.window = Number.isFinite(value) ? value : 30;
    S.joint.hover = null;
    $('#joint-tooltip').hidden = true;
    drawJointCharts();
  });
  $('#joint-pause').addEventListener('change', (event) => {
    S.joint.paused = event.target.checked;
    if (!S.joint.paused) loadJointData(true);
  });
  $('#joint-table').addEventListener('click', openJointTable);
  $('#joint-csv').addEventListener('click', exportJointCsv);
  const jointObserver = new ResizeObserver(() => scheduleJointRedraw());
  jointObserver.observe($('#joint-body'));
  $('#primary-camera').addEventListener('change', (event) => {
    S.primary = event.target.value;
    store.set('primary', S.primary);
    if (S.replayMode) applyLayout(S.replay ? S.replay.cams : []);
    else renderLiveCameras(S.job);
  });
  $('#workspace-fullscreen').addEventListener('click', () => toggleFullscreen($('#workspace')));
  $('#replay-play').addEventListener('click', replayToggle);
  $('#replay-seek').addEventListener('input', (event) => replaySeek(event.target.value));
  $('#replay-close').addEventListener('click', () => exitReplay(true));
  $('#replay-exit').addEventListener('click', () => exitReplay(true));

  $('#log-autoscroll').addEventListener('click', () => {
    S.log.autoScroll = !S.log.autoScroll;
    syncLogControls();
    if (S.log.autoScroll && !S.log.displayPaused) {
      const body = $('#log-body');
      body.scrollTop = body.scrollHeight;
      S.log.scrollTop = body.scrollTop;
    }
  });
  $('#log-pause').addEventListener('click', () => {
    S.log.displayPaused = !S.log.displayPaused;
    syncLogControls();
    if (!S.log.displayPaused) renderLog();
  });
  $('#log-body').addEventListener('scroll', () => {
    S.log.scrollTop = $('#log-body').scrollTop;
  });
  $('#log-copy').addEventListener('click', async () => {
    const text = S.log.full.slice(S.log.clearAt).join('\n');
    if (!text) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        fallbackCopy(text);
      }
      toast('Đã sao chép nhật ký.', 'success', 2200);
    } catch (e) {
      toast('Không sao chép được nhật ký.', 'error');
    }
  });
  $('#log-clear').addEventListener('click', () => {
    S.log.clearAt = S.log.full.length;
    renderLog(true);
  });
  $('#log-level').addEventListener('change', (event) => {
    S.log.filter = event.target.value;
    renderLog();
  });

  $('#history-body').addEventListener('click', handleHistoryClick);
  $('#history-body').addEventListener('click', (event) => {
    if (!event.target.closest('[data-action="history-more"]')) return;
    S.history.limit += 50;
    renderHistory();
  });
  $('#history-body').addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (event.target.closest('button, a')) return;
    const card = event.target.closest('[data-episode-id]');
    if (card) { event.preventDefault(); handleHistoryClick({ target: card }); }
  });
  $('#history-body').addEventListener('toggle', (event) => {
    const group = event.target.closest('details.run-group');
    if (!group) return;
    if (group.open) S.history.closed.delete(group.dataset.run);
    else S.history.closed.add(group.dataset.run);
  }, true);
  $('#history-search').addEventListener('input', (event) => {
    S.history.search = event.target.value;
    S.history.limit = 50;
    renderHistory();
  });
  $('#history-task').addEventListener('change', (event) => {
    S.history.task = event.target.value;
    S.history.limit = 50;
    renderHistory();
  });
  $('#history-config').addEventListener('change', (event) => {
    S.history.config = event.target.value;
    S.history.limit = 50;
    renderHistory();
  });
  $('#history-sort').addEventListener('change', (event) => {
    S.history.sort = event.target.value;
    renderHistory();
  });

  $$('.sidebar-tab').forEach((tab) => {
    tab.addEventListener('click', () => setSidebarTab(tab.dataset.tab));
  });
  $('#sidebar-tabs').addEventListener('keydown', handleTabKeydown);

  $('#sidebar-toggle').addEventListener('click', toggleSidebar);
  $('#sidebar-collapse').addEventListener('click', closeSidebarForCurrentLayout);
  $('#settings-dialog').addEventListener('click', (event) => {
    if (event.target === $('#settings-dialog')) $('#settings-dialog').close();
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 1024) {
      $('#sidebar').classList.remove('open');
      $('#sidebar').classList.toggle('collapsed', S.sidebarCollapsed);
    } else {
      $('#sidebar').classList.remove('collapsed');
      $('#sidebar').style.removeProperty('width');
    }
    syncSidebarToggle();
    if (S.replayMode) {
      renderReplayCameras();
    } else {
      renderLiveCameras(S.job);
    }
    renderJoint();
    scheduleJointRedraw();
  });
}

function updateAdvanced() {
  const episodes = parseEpisodes();
  const minutes = Number.isInteger(episodes) && episodes >= 1
    ? Math.min(60, 15 + 5 * (episodes - 1))
    : 15;
  $('#adv-timeout').textContent = `${minutes} phút`;
}

/* --------------------------------------------------------- panel controls */
function syncSidebarToggle() {
  const sidebar = $('#sidebar');
  const open = window.innerWidth <= 1024
    ? sidebar.classList.contains('open')
    : !sidebar.classList.contains('collapsed');
  const button = $('#sidebar-toggle');
  button.classList.toggle('active', open);
  button.setAttribute('aria-pressed', String(open));
}

function toggleSidebar() {
  if (window.innerWidth <= 1024) {
    $('#sidebar').classList.toggle('open');
    syncSidebarToggle();
    return;
  }
  S.sidebarCollapsed = !S.sidebarCollapsed;
  store.set('sidebarCollapsed', S.sidebarCollapsed ? '1' : '0');
  $('#sidebar').classList.toggle('collapsed', S.sidebarCollapsed);
  syncSidebarToggle();
}

function closeSidebarForCurrentLayout() {
  if (window.innerWidth <= 1024) {
    $('#sidebar').classList.remove('open');
    syncSidebarToggle();
    return;
  }
  S.sidebarCollapsed = true;
  store.set('sidebarCollapsed', '1');
  $('#sidebar').classList.add('collapsed');
  syncSidebarToggle();
}

function setSidebarTab(name, focus = false) {
  if (!TABS.includes(name)) name = 'task';
  S.tab = name;
  $$('.sidebar-tab').forEach((tab) => {
    const active = tab.dataset.tab === name;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active && focus) tab.focus();
  });
  $$('.tab-panel').forEach((panel) => {
    const active = panel.dataset.panel === name;
    panel.hidden = !active;
    panel.classList.toggle('active', active);
  });
  if (name === 'logs') {
    const desired = S.log.scrollTop;
    if (!S.log.displayPaused) renderLog();
    const body = $('#log-body');
    if (body) {
      if (!S.log.displayPaused && S.log.autoScroll) {
        body.scrollTop = body.scrollHeight;
        S.log.scrollTop = body.scrollTop;
      } else {
        body.scrollTop = desired;
        S.log.scrollTop = desired;
      }
    }
  }
}

function handleTabKeydown(event) {
  const tabs = $$('.sidebar-tab');
  const current = tabs.indexOf(document.activeElement);
  if (current < 0) return;
  let next = null;
  if (event.key === 'ArrowRight') next = (current + 1) % tabs.length;
  else if (event.key === 'ArrowLeft') next = (current - 1 + tabs.length) % tabs.length;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = tabs.length - 1;
  if (next == null) return;
  event.preventDefault();
  setSidebarTab(tabs[next].dataset.tab, true);
}

/* ============================================================ workspace views */
/* ---------------------------------------------------------- joint telemetry */
function updateSummary(job) {
  const stateEl = $('#sum-state');
  const detailEl = $('#sum-detail');
  const episodeEl = $('#sum-episode');
  const taskEl = $('#sum-task');
  const frameEl = $('#sum-frame');
  const frameDetail = $('#sum-frame-detail');
  const elapsedEl = $('#sum-elapsed');
  const elapsedDetail = $('#sum-elapsed-detail');
  const fpsEl = $('#sum-fps');
  const fpsDetail = $('#sum-fps-detail');
  const camerasEl = $('#sum-cameras');
  const cameraDetail = $('#sum-camera-detail');
  stateEl.className = '';
  if (S.replayMode && S.replay && S.replay.episode) {
    const ep = S.replay.episode;
    const master = S.replay.master;
    const current = master && Number.isFinite(master.currentTime) ? master.currentTime : 0;
    const duration = master && Number.isFinite(master.duration) ? master.duration : 0;
    stateEl.textContent = 'Phát lại';
    detailEl.textContent = displayTask(ep.task);
    episodeEl.textContent = pad3(ep.episode);
    taskEl.textContent = ep.config;
    frameEl.textContent = String(Math.round(current * 30));
    frameDetail.textContent = 'khung hình video';
    elapsedEl.textContent = fmtClock(current);
    elapsedDetail.textContent = `/ ${fmtClock(duration)}`;
    fpsEl.textContent = '30';
    fpsDetail.textContent = 'phát lại';
    camerasEl.textContent = String(ep.camera_count || 0);
    cameraDetail.textContent = (ep.cameras || []).map((cam) => CAMERA_LABEL[cam.camera] || cam.camera).join(' · ');
    return;
  }
  if (!job) {
    stateEl.textContent = 'Đang chờ';
    detailEl.textContent = 'Chưa có phiên chạy';
    episodeEl.textContent = '—';
    taskEl.textContent = '—';
    frameEl.textContent = '—';
    frameDetail.textContent = '—';
    elapsedEl.textContent = '—';
    elapsedDetail.textContent = '—';
    fpsEl.textContent = '—';
    fpsDetail.textContent = '—';
    camerasEl.textContent = '—';
    cameraDetail.textContent = '—';
    return;
  }
  const running = RUNNING_STATES.includes(job.state);
  stateEl.textContent = STATE_LABEL[job.state] || job.state;
  if (job.state === 'done' || job.state === 'recording') stateEl.classList.add('ok');
  else if (job.state === 'failed') stateEl.classList.add('bad');
  else if (running) stateEl.classList.add('warn');
  detailEl.textContent = displayTask(job.task);
  const progress = job.progress || {};
  const live = job.live || {};
  const episode = progress.episode ?? live.episode;
  episodeEl.textContent = episode == null ? '—' : `${episode + 1} / ${job.episodes || 1}`;
  taskEl.textContent = job.config || armLabel(job.arm_mode);
  const frame = progress.frame ?? live.frame_index;
  frameEl.textContent = frame == null ? '—' : String(frame);
  frameDetail.textContent = frame == null ? '—' : 'chỉ số đã lưu';
  elapsedEl.textContent = fmtElapsed(job.elapsed);
  elapsedDetail.textContent = STATE_LABEL[job.state] || job.state;
  fpsEl.textContent = live.fps == null ? '—' : String(live.fps);
  fpsDetail.textContent = live.fps == null ? '—' : 'xem trước trực tiếp';
  const frames = job.frames || [];
  camerasEl.textContent = String(frames.length || 0);
  cameraDetail.textContent = frames.length
    ? frames.map((cam) => shortCameraLabel(cam)).join(' · ')
    : 'đang chờ';
}

function updateJointButtons(enabled) {
  $('#joint-table').disabled = !enabled;
  $('#joint-csv').disabled = !enabled;
}

function jointSourceLabel() {
  if (S.joint.source === 'replay') return 'Phát lại';
  if (S.joint.source === 'live') return S.job && isRunning() ? 'Trực tiếp' : 'Đã ghi';
  if (S.joint.source === 'latest') return 'Bản ghi gần nhất';
  return 'Dữ liệu khớp';
}

function loadJointData(force = false) {
  const J = S.joint;
  if (J.loading) return;
  if (J.paused && !force) return;
  let url = null;
  let source = null;
  let episode = null;
  let task = null;
  let reason = '';
  if (S.replayMode && S.replay && S.replay.episode) {
    const ep = S.replay.episode;
    task = ep.task;
    if (ep.joints_url) {
      url = ep.joints_url;
      source = 'replay';
      episode = ep.episode;
    } else {
      reason = 'Bản ghi này không có dữ liệu khớp (bản ghi cũ hoặc quay tay).';
    }
  } else if (S.job) {
    url = `/api/live/${encodeURIComponent(S.job.id)}/joints?limit=4000`;
    source = 'live';
    task = S.job.task;
    episode = S.job.progress && S.job.progress.episode != null ? S.job.progress.episode : null;
    if (episode == null && S.job.live) episode = S.job.live.episode ?? null;
  } else {
    const latest = (S.episodes || [])
      .filter((ep) => ep.joints_url && ep.episode != null)
      .sort((a, b) => b.mtime - a.mtime)[0];
    if (latest) {
      url = latest.joints_url;
      source = 'latest';
      episode = latest.episode;
      task = latest.task;
    } else {
      reason = 'Chưa có phiên chạy nào ghi dữ liệu khớp — hãy chạy tác vụ hoặc phát lại bản ghi mới.';
    }
  }
  if (!url) {
    J.data = null;
    J.reason = reason;
    J.source = source;
    J.task = task;
    J.sig = '';
    J.samples = [];
    J.episode = null;
    renderJoint();
    return;
  }
  const now = performance.now();
  if (!force && J.source === source && J.url === url && now - J.fetchAt < 800) return;
  J.loading = true;
  api(url)
    .then((data) => {
      if (J.paused && !force) return;
      J.data = data;
      J.reason = '';
      J.source = source;
      J.task = task;
      J.url = url;
      J.fetchAt = performance.now();
      J.episode = episode;
      const samples = data.samples || [];
      if (J.episode == null && samples.length) J.episode = samples[samples.length - 1].ep ?? 0;
      const signature = `${source}|${data.count}|${samples.length ? samples[samples.length - 1].t : 0}`;
      if (signature !== J.sig) {
        J.sig = signature;
        renderJoint();
      } else {
        $('#joint-meta').textContent = jointMetaText();
      }
    })
    .catch(() => {
      if (!J.data) {
        J.reason = 'Không đọc được dữ liệu khớp.';
        renderJoint();
      }
    })
    .finally(() => { J.loading = false; });
}

function jointMetaText() {
  const samples = S.joint.samples || [];
  const ep = S.joint.episode;
  const bits = [jointSourceLabel()];
  if (S.joint.task) bits.push(displayTask(S.joint.task));
  if (ep != null) bits.push(`lượt ${ep + 1}`);
  bits.push(`${samples.length} mẫu`);
  return bits.join(' · ');
}

function renderJoint() {
  const J = S.joint;
  const empty = $('#joint-empty');
  const charts = $('#joint-charts');
  const legend = $('#joint-legend');
  const data = J.data;
  let samples = data && Array.isArray(data.samples) ? data.samples.slice() : [];
  const ep = J.episode;
  if (ep != null) samples = samples.filter((sample) => (sample.ep ?? 0) === ep);
  J.samples = samples;
  const hasLeft = samples.some((sample) => Array.isArray(sample.left) && sample.left.length);
  const hasRight = samples.some((sample) => Array.isArray(sample.right) && sample.right.length);
  const hasGrip = samples.some((sample) =>
    Number.isFinite(sample.left_grip) || Number.isFinite(sample.right_grip));
  if (!samples.length || (!hasLeft && !hasRight)) {
    empty.hidden = false;
    empty.textContent = J.reason || 'Chưa có dữ liệu khớp — hãy chạy tác vụ hoặc phát lại một bản ghi.';
    charts.replaceChildren();
    legend.replaceChildren();
    $('#joint-meta').textContent = J.reason || 'Chưa có dữ liệu';
    $('#joint-tooltip').hidden = true;
    J.hover = null;
    J.charts = [];
    J.chartKey = '';
    updateJointButtons(false);
    return;
  }
  empty.hidden = true;
  $('#joint-meta').textContent = jointMetaText();
  if (S.joint.source === 'latest' && !S.job && !S.replayMode) {
    $('#workspace-context').textContent = `Bản ghi gần nhất · ${displayTask(S.joint.task || '')}`;
  }
  updateJointButtons(true);
  const key = `${hasLeft ? 'L' : ''}${hasRight ? 'R' : ''}${hasGrip ? 'G' : ''}|${window.innerWidth <= 720 ? 'm' : 'd'}`;
  if (key !== J.chartKey) {
    J.chartKey = key;
    buildJointChartDom(hasLeft, hasRight, hasGrip);
  }
  renderJointLegend(hasLeft, hasRight, hasGrip);
  drawJointCharts();
}

function buildJointChartDom(hasLeft, hasRight, hasGrip) {
  const wrap = $('#joint-charts');
  wrap.replaceChildren();
  const arms = [];
  if (hasLeft) arms.push(['left', 'Tay trái']);
  if (hasRight) arms.push(['right', 'Tay phải']);
  for (const [arm, title] of arms) {
    const chart = document.createElement('div');
    chart.className = 'joint-chart';
    chart.dataset.arm = arm;
    chart.innerHTML = `<header class="joint-chart-head"><span>${title}</span><span>độ</span></header><canvas></canvas>`;
    wrap.appendChild(chart);
  }
  if (hasGrip) {
    const chart = document.createElement('div');
    chart.className = 'joint-chart gripper';
    const legend = [
      `<span class="lg"><i class="sw" style="background:${GRIPPER_COLORS[0]}"></i>Trái</span>`,
      hasRight ? `<span class="lg"><i class="sw" style="background:${GRIPPER_COLORS[1]}"></i>Phải</span>` : '',
    ].join('');
    chart.innerHTML = `<header class="joint-chart-head"><span>Tay gắp</span><span class="chart-legend">${legend}</span><span>%</span></header><canvas></canvas>`;
    wrap.appendChild(chart);
  }
  // The plot column is narrow (camera + plot + sidebar are all visible), so
  // arm panels are stacked as small multiples instead of squeezed side by side.
  const mobile = window.innerWidth <= 720;
  wrap.style.gridTemplateColumns = 'minmax(0,1fr)';
  wrap.style.gridTemplateRows = `${arms.map(() => (mobile ? 'minmax(130px,1fr)' : 'minmax(0,1fr)')).join(' ')}${hasGrip ? (mobile ? ' 96px' : ' 92px') : ''}`;
  wrap.style.overflow = mobile ? 'auto' : 'hidden';
  const armCharts = $$('.joint-chart[data-arm]', wrap);
  armCharts.forEach((chart, index) => {
    chart.style.gridRow = String(index + 1);
    chart.style.gridColumn = 'auto';
  });
  if (hasGrip) {
    const grip = $('.joint-chart.gripper', wrap);
    grip.style.gridColumn = '1 / -1';
    grip.style.gridRow = String(arms.length + 1);
  }
  $$('canvas', wrap).forEach((canvas) => {
    canvas.addEventListener('pointermove', onJointPointerMove);
    canvas.addEventListener('pointerleave', onJointPointerLeave);
  });
}

function renderJointLegend(hasLeft, hasRight, hasGrip) {
  const items = JOINT_COLORS.map((color, index) =>
    `<span class="lg"><i class="sw" style="background:${color}"></i>J${index + 1}</span>`).join('');
  const note = hasRight ? '<span class="lg muted">Mỗi tay một biểu đồ; màu theo khớp.</span>' : '';
  $('#joint-legend').innerHTML = items + note;
}

function scheduleJointRedraw() {
  if (S.joint.redrawQueued) return;
  S.joint.redrawQueued = true;
  requestAnimationFrame(() => {
    S.joint.redrawQueued = false;
    drawJointCharts();
  });
}

function niceTicks(min, max, count) {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
    return { ticks: [min, max], min, max };
  }
  const span = max - min;
  const rough = span / count;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const norm = rough / magnitude;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * magnitude;
  const start = Math.ceil(min / step) * step;
  const end = Math.floor(max / step) * step;
  const ticks = [];
  for (let value = start; value <= end + step * 1e-6; value += step) {
    ticks.push(Math.abs(value) < step * 1e-6 ? 0 : value);
  }
  if (ticks.length < 2) ticks.push(start + step);
  return { ticks, min: ticks[0], max: ticks[ticks.length - 1] };
}

function jointWindowSamples() {
  const all = S.joint.samples || [];
  if (!all.length) return { samples: [], x0: 0, x1: 1 };
  const start = all[0].t;
  const points = all.map((sample) => ({ ...sample, x: Math.max(0, sample.t - start) }));
  const lastX = points[points.length - 1].x;
  const windowSize = S.joint.window;
  const running = S.joint.source === 'live' && S.job && RUNNING_STATES.includes(S.job.state);
  const xEnd = windowSize && running ? Math.max(windowSize, lastX) : Math.max(lastX, 0.5);
  const xStart = windowSize ? Math.max(0, xEnd - windowSize) : 0;
  let visible = points.filter((sample) => sample.x >= xStart - 1e-6).slice(-4000);
  if (visible.length > 1500) {
    const step = Math.ceil(visible.length / 1500);
    const down = [];
    for (let index = 0; index < visible.length; index += step) down.push(visible[index]);
    if (down[down.length - 1] !== visible[visible.length - 1]) down.push(visible[visible.length - 1]);
    visible = down;
  }
  return { samples: visible, x0: xStart, x1: xEnd };
}

function drawJointCharts() {
  const wrap = $('#joint-charts');
  const { samples: visible, x0, x1 } = jointWindowSamples();
  S.joint.visible = visible;
  S.joint.visibleXs = visible.map((sample) => sample.x);
  if (S.joint.hover && S.joint.hover.t != null) {
    const index = visible.findIndex((sample) => sample.t === S.joint.hover.t);
    if (index < 0) S.joint.hover = null;
    else S.joint.hover.index = index;
  }
  if (!visible.length) return;
  for (const chart of $$('.joint-chart', wrap)) {
    const canvas = chart.querySelector('canvas');
    if (!canvas) continue;
    const arm = chart.dataset.arm;
    let series = [];
    let unit = 'deg';
    let minSpan = 10;
    if (arm === 'left' || arm === 'right') {
      series = JOINT_COLORS.map((color, index) => ({
        label: `J${index + 1}`,
        color,
        values: visible.map((sample) => {
          const value = sample[arm] && sample[arm][index];
          return Number.isFinite(value) ? value * RAD2DEG : null;
        }),
      }));
    } else {
      unit = '%';
      minSpan = 10;
      series = [
        { label: 'Trái', color: GRIPPER_COLORS[0], values: visible.map((sample) => Number.isFinite(sample.left_grip) ? sample.left_grip * 100 : null) },
      ];
      if (visible.some((sample) => Number.isFinite(sample.right_grip))) {
        series.push({ label: 'Phải', color: GRIPPER_COLORS[1], values: visible.map((sample) => Number.isFinite(sample.right_grip) ? sample.right_grip * 100 : null) });
      }
    }
    drawJointCanvas(canvas, series, { x0, x1, unit, minSpan, visible });
  }
  updateJointTooltip();
}

function drawJointCanvas(canvas, series, options) {
  const { x0, x1, unit, minSpan, visible } = options;
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(2, Math.floor(rect.width));
  const height = Math.max(2, Math.floor(rect.height));
  if (rect.width < 40 || rect.height < 30) return;
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const margin = { left: 42, right: 8, top: 5, bottom: 17 };
  const plot = {
    left: margin.left,
    top: margin.top,
    width: Math.max(10, width - margin.left - margin.right),
    height: Math.max(10, height - margin.top - margin.bottom),
  };
  let min = Infinity;
  let max = -Infinity;
  for (const item of series) {
    for (const value of item.values) {
      if (value == null || !Number.isFinite(value)) continue;
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
  }
  if (unit === '%') {
    min = 0;
    max = 100;
  } else {
    if (min === Infinity) { min = -1; max = 1; }
    const mid = (min + max) / 2;
    const span = Math.max(max - min, minSpan) * 1.12;
    min = mid - span / 2;
    max = mid + span / 2;
  }
  const yTicks = niceTicks(min, max, 4);
  const yMin = Math.min(min, yTicks.min);
  const yMax = Math.max(max, yTicks.max);
  const xTicks = niceTicks(x0, x1, 4);
  const xMin = x0;
  const xMax = x1 <= x0 ? x0 + 1 : x1;
  const px = (x) => plot.left + ((x - xMin) / (xMax - xMin)) * plot.width;
  const py = (y) => plot.top + (1 - (y - yMin) / (yMax - yMin || 1)) * plot.height;

  ctx.lineWidth = 1;
  ctx.strokeStyle = '#E7E7E7';
  for (const tick of yTicks.ticks) {
    const y = Math.round(py(tick)) + 0.5;
    if (y < plot.top || y > plot.top + plot.height) continue;
    ctx.beginPath(); ctx.moveTo(plot.left, y); ctx.lineTo(plot.left + plot.width, y); ctx.stroke();
  }
  for (const tick of xTicks.ticks) {
    const x = Math.round(px(tick)) + 0.5;
    if (x < plot.left || x > plot.left + plot.width) continue;
    ctx.beginPath(); ctx.moveTo(x, plot.top); ctx.lineTo(x, plot.top + plot.height); ctx.stroke();
  }
  ctx.strokeStyle = '#C2C2C2';
  ctx.beginPath();
  ctx.moveTo(plot.left + 0.5, plot.top);
  ctx.lineTo(plot.left + 0.5, plot.top + plot.height);
  ctx.lineTo(plot.left + plot.width, plot.top + plot.height + 0.5);
  ctx.stroke();

  ctx.font = '9px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#666666';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const yDigits = Math.abs(yMax - yMin) < 5 ? 1 : 0;
  for (const tick of yTicks.ticks) {
    const y = py(tick);
    if (y < plot.top - 1 || y > plot.top + plot.height + 1) continue;
    ctx.fillText(`${tick.toFixed(yDigits)}${unit === '%' ? '%' : '°'}`, plot.left - 5, y);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const tick of xTicks.ticks) {
    const x = px(tick);
    if (x < plot.left - 1 || x > plot.left + plot.width + 1) continue;
    ctx.fillText(`${tick.toFixed(tick < 10 ? 1 : 0)}s`, x, plot.top + plot.height + 4);
  }
  ctx.textAlign = 'right';
  ctx.fillText('t', plot.left + plot.width, height - 8);

  ctx.save();
  ctx.beginPath();
  ctx.rect(plot.left, plot.top, plot.width, plot.height);
  ctx.clip();
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const item of series) {
    ctx.strokeStyle = item.color;
    ctx.beginPath();
    let started = false;
    item.values.forEach((value, index) => {
      if (value == null || !Number.isFinite(value)) { started = false; return; }
      const x = px(visible[index].x);
      const y = py(value);
      if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
    });
    ctx.stroke();
    let lastIndex = -1;
    for (let index = item.values.length - 1; index >= 0; index--) {
      if (item.values[index] != null && Number.isFinite(item.values[index])) { lastIndex = index; break; }
    }
    if (lastIndex >= 0) {
      const x = px(visible[lastIndex].x);
      const y = py(item.values[lastIndex]);
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = item.color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
    }
  }
  const hover = S.joint.hover;
  if (hover && hover.index != null && visible[hover.index]) {
    const sample = visible[hover.index];
    const hx = px(sample.x);
    ctx.strokeStyle = '#A1A1AA';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hx + 0.5, plot.top);
    ctx.lineTo(hx + 0.5, plot.top + plot.height);
    ctx.stroke();
    series.forEach((item) => {
      const value = item.values[hover.index];
      if (value == null || !Number.isFinite(value)) return;
      ctx.beginPath();
      ctx.arc(hx, py(value), 4, 0, Math.PI * 2);
      ctx.fillStyle = item.color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
    });
  }
  ctx.restore();
  canvas._jointChart = { xMin, xMax, plot, visible };
}

function nearestVisibleIndex(x) {
  const xs = S.joint.visibleXs || [];
  if (!xs.length) return null;
  let lo = 0, hi = xs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] < x) lo = mid + 1; else hi = mid;
  }
  if (lo > 0 && Math.abs(xs[lo - 1] - x) <= Math.abs(xs[lo] - x)) return lo - 1;
  return lo;
}

function onJointPointerMove(event) {
  const canvas = event.currentTarget;
  const info = canvas._jointChart;
  if (!info) return;
  const rect = canvas.getBoundingClientRect();
  const localX = event.clientX - rect.left;
  if (localX < info.plot.left || localX > info.plot.left + info.plot.width) {
    onJointPointerLeave();
    return;
  }
  const x = info.xMin + ((localX - info.plot.left) / info.plot.width) * (info.xMax - info.xMin);
  const index = nearestVisibleIndex(x);
  if (index == null) return;
  const sample = (S.joint.visible || [])[index];
  S.joint.hover = { index, t: sample ? sample.t : null, clientX: event.clientX, clientY: event.clientY };
  scheduleJointRedraw();
}

function onJointPointerLeave() {
  if (!S.joint.hover) return;
  S.joint.hover = null;
  scheduleJointRedraw();
}

function updateJointTooltip() {
  const tooltip = $('#joint-tooltip');
  const hover = S.joint.hover;
  const visible = S.joint.visible || [];
  if (!hover || hover.index == null || !visible[hover.index]) {
    tooltip.hidden = true;
    return;
  }
  const sample = visible[hover.index];
  const rows = [];
  if (Array.isArray(sample.left)) {
    sample.left.forEach((value, index) => {
      if (Number.isFinite(value)) {
        rows.push(`<div class="tt-row"><span><i class="sw" style="background:${JOINT_COLORS[index]}"></i>Trái J${index + 1}</span><b>${(value * RAD2DEG).toFixed(1)}°</b></div>`);
      }
    });
    if (Number.isFinite(sample.left_grip)) {
      rows.push(`<div class="tt-row"><span><i class="sw" style="background:${GRIPPER_COLORS[0]}"></i>Tay gắp trái</span><b>${(sample.left_grip * 100).toFixed(0)}%</b></div>`);
    }
  }
  if (Array.isArray(sample.right)) {
    sample.right.forEach((value, index) => {
      if (Number.isFinite(value)) {
        rows.push(`<div class="tt-row"><span><i class="sw" style="background:${JOINT_COLORS[index]}"></i>Phải J${index + 1}</span><b>${(value * RAD2DEG).toFixed(1)}°</b></div>`);
      }
    });
    if (Number.isFinite(sample.right_grip)) {
      rows.push(`<div class="tt-row"><span><i class="sw" style="background:${GRIPPER_COLORS[1]}"></i>Tay gắp phải</span><b>${(sample.right_grip * 100).toFixed(0)}%</b></div>`);
    }
  }
  tooltip.innerHTML = `<div class="tt-head">t ${sample.x.toFixed(2)} s · khung ${sample.frame ?? '—'}</div><div class="tt-grid">${rows.join('')}</div>`;
  tooltip.hidden = false;
  const body = $('#joint-body');
  const bodyRect = body.getBoundingClientRect();
  let left = hover.clientX - bodyRect.left + 14;
  let top = hover.clientY - bodyRect.top + 12;
  const tooltipRect = tooltip.getBoundingClientRect();
  if (left + tooltipRect.width > bodyRect.width - 6) left = hover.clientX - bodyRect.left - tooltipRect.width - 14;
  if (top + tooltipRect.height > bodyRect.height - 6) top = hover.clientY - bodyRect.top - tooltipRect.height - 12;
  tooltip.style.left = `${Math.max(6, left)}px`;
  tooltip.style.top = `${Math.max(6, top)}px`;
}

function openJointTable() {
  const samples = S.joint.samples || [];
  if (!samples.length) return;
  const hasRight = samples.some((sample) => Array.isArray(sample.right));
  const head = ['Thời gian (s)', 'Khung hình', 'Lượt'];
  for (let index = 0; index < 6; index++) head.push(`Trái J${index + 1}`);
  head.push('Tay gắp trái');
  if (hasRight) {
    for (let index = 0; index < 6; index++) head.push(`Phải J${index + 1}`);
    head.push('Tay gắp phải');
  }
  const start = samples[0].t;
  const rows = samples.slice(-300).map((sample) => {
    const cells = [
      (sample.t - start).toFixed(2),
      String(sample.frame ?? ''),
      String((sample.ep ?? 0) + 1),
    ];
    for (let index = 0; index < 6; index++) {
      const value = sample.left && sample.left[index];
      cells.push(Number.isFinite(value) ? (value * RAD2DEG).toFixed(1) : '');
    }
    cells.push(Number.isFinite(sample.left_grip) ? (sample.left_grip * 100).toFixed(0) : '');
    if (hasRight) {
      for (let index = 0; index < 6; index++) {
        const value = sample.right && sample.right[index];
        cells.push(Number.isFinite(value) ? (value * RAD2DEG).toFixed(1) : '');
      }
      cells.push(Number.isFinite(sample.right_grip) ? (sample.right_grip * 100).toFixed(0) : '');
    }
    return `<tr>${cells.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`;
  }).join('');
  $('#joint-table-wrap').innerHTML = `<table class="joint-table"><thead><tr>${head.map((label) => `<th>${esc(label)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;
  $('#joint-dialog').showModal();
}

function exportJointCsv() {
  const samples = S.joint.samples || [];
  if (!samples.length) return;
  const hasRight = samples.some((sample) => Array.isArray(sample.right));
  const header = ['time_s', 'frame', 'ep'];
  for (let index = 0; index < 6; index++) header.push(`left_j${index + 1}_deg`);
  header.push('left_grip_pct');
  if (hasRight) {
    for (let index = 0; index < 6; index++) header.push(`right_j${index + 1}_deg`);
    header.push('right_grip_pct');
  }
  const start = samples[0].t;
  const lines = [header.join(',')];
  for (const sample of samples) {
    const row = [(sample.t - start).toFixed(3), sample.frame ?? '', (sample.ep ?? 0) + 1];
    for (let index = 0; index < 6; index++) {
      const value = sample.left && sample.left[index];
      row.push(Number.isFinite(value) ? (value * RAD2DEG).toFixed(3) : '');
    }
    row.push(Number.isFinite(sample.left_grip) ? (sample.left_grip * 100).toFixed(1) : '');
    if (hasRight) {
      for (let index = 0; index < 6; index++) {
        const value = sample.right && sample.right[index];
        row.push(Number.isFinite(value) ? (value * RAD2DEG).toFixed(3) : '');
      }
      row.push(Number.isFinite(sample.right_grip) ? (sample.right_grip * 100).toFixed(1) : '');
    }
    lines.push(row.join(','));
  }
  const blob = new Blob([lines.join('\n') + '\n'], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `robotwin-joints-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
