// 231 포스트잇 — 메인 프로세스 (제작자 Lee Sang Il)
const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, screen, clipboard, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { COLORS } = require('./colors');
const win32 = require('./win32');

const APP_NAME = '231 포스트잇';
const VERSION = app.getVersion();

if (!app.requestSingleInstanceLock()) { app.quit(); return; }

const DATA = process.env.POSTIT_DATA || app.getPath('userData');
const NOTES_DIR = path.join(DATA, 'notes');
const SETTINGS_FILE = path.join(DATA, 'settings.json');
const ASSETS = path.join(__dirname, 'assets');

const DEFAULTS = {
  desktopMode: false,       // 바탕화면 모드 (클릭 통과)
  desktopTransparency: 35,  // 바탕화면 모드 투명도 (%)
  desktopBehind: true,      // 바탕화면 모드에서 다른 창 뒤로
  defaultColor: 'yellow',
  font: 'gothic',
  fontSize: 15,
  autoStart: false
};
let S = { ...DEFAULTS };
const notes = new Map();  // id -> { data, win, saveTimer }
let tbWin = null, tray = null, settingsWin = null, quitting = false, bottomTimer = null;

// ───────── 저장 ─────────
function writeJson(file, obj) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj));
  fs.renameSync(tmp, file);
}
function loadSettings() {
  try { S = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')) }; } catch (e) { S = { ...DEFAULTS }; }
}
function saveSettings() { try { writeJson(SETTINGS_FILE, S); } catch (e) { console.error(e); } }

function noteFile(id) { return path.join(NOTES_DIR, id + '.json'); }
function saveNoteNow(n) {
  clearTimeout(n.saveTimer); n.saveTimer = null;
  try { writeJson(noteFile(n.data.id), n.data); } catch (e) { console.error('save failed', e); }
}
function saveNote(n, delay = 400) {
  clearTimeout(n.saveTimer);
  n.saveTimer = setTimeout(() => saveNoteNow(n), delay);
}
function loadNotes() {
  fs.mkdirSync(NOTES_DIR, { recursive: true });
  const out = [];
  for (const f of fs.readdirSync(NOTES_DIR)) {
    if (!f.endsWith('.json')) continue;
    try { out.push(JSON.parse(fs.readFileSync(path.join(NOTES_DIR, f), 'utf8'))); } catch (e) { /* 손상된 파일 건너뜀 */ }
  }
  return out.sort((a, b) => (a.updated || 0) - (b.updated || 0));
}

// ───────── 메모 창 ─────────
const DEF_W = 300, DEF_H = 310, MIN_W = 240, MIN_H = 160;

function onScreen(d) {
  return screen.getAllDisplays().some(s => {
    const a = s.workArea;
    return d.x + d.w - 60 > a.x && d.x + 60 < a.x + a.width && d.y + 20 > a.y && d.y + 20 < a.y + a.height;
  });
}
function placeNew(from) {
  const a = screen.getPrimaryDisplay().workArea;
  if (from) {
    let x = from.x + 34, y = from.y + 34;
    if (x + DEF_W > a.x + a.width || y + DEF_H > a.y + a.height) { x = from.x - 34; y = from.y + 34; }
    if (onScreen({ x, y, w: DEF_W, h: DEF_H })) return { x, y };
  }
  const k = notes.size % 8;
  return { x: a.x + Math.round(a.width * 0.62) + k * 28, y: a.y + 80 + k * 28 };
}

function createNote(opts = {}) {
  const from = opts.from && notes.get(opts.from);
  let color = S.defaultColor;
  if (color === 'cycle') color = COLORS[notes.size % COLORS.length].id;
  const p = placeNew(from && from.data);
  const data = {
    id: Date.now().toString(36) + crypto.randomBytes(3).toString('hex'),
    x: p.x, y: p.y, w: DEF_W, h: DEF_H,
    color, pinned: false,
    html: opts.html || '',
    created: Date.now(), updated: Date.now()
  };
  const n = openNote(data, true);
  saveNoteNow(n);
  return n;
}

function openNote(data, fresh) {
  if (!onScreen(data)) { const a = screen.getPrimaryDisplay().workArea; data.x = a.x + 120; data.y = a.y + 120; }
  data.w = Math.max(MIN_W, data.w || DEF_W); data.h = Math.max(MIN_H, data.h || DEF_H);
  const win = new BrowserWindow({
    x: Math.round(data.x), y: Math.round(data.y), width: Math.round(data.w), height: Math.round(data.h),
    frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false, fullscreenable: false,
    skipTaskbar: true, hasShadow: false, show: false, backgroundColor: '#00000000',
    alwaysOnTop: !!data.pinned && !S.desktopMode, title: APP_NAME,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, spellcheck: false }
  });
  const n = { data, win, saveTimer: null, fresh: !!fresh };
  notes.set(data.id, n);
  win.loadFile(path.join(__dirname, 'note.html'), { query: { id: data.id } });
  win.once('ready-to-show', () => {
    if (S.desktopMode) { win.showInactive(); applyMode(n); }
    else { win.show(); applyMode(n); if (fresh) win.focus(); }
  });
  const track = () => {
    if (win.isDestroyed()) return;
    const b = win.getBounds();
    Object.assign(data, { x: b.x, y: b.y, w: b.width, h: b.height });
    saveNote(n, 600);
  };
  win.on('move', track);
  win.on('resize', track);
  win.on('closed', () => { if (notes.get(data.id) === n) notes.delete(data.id); });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  return n;
}

function applyMode(n) {
  const w = n.win;
  if (!w || w.isDestroyed()) return;
  const d = S.desktopMode;
  w.setIgnoreMouseEvents(d);
  w.setFocusable(!d);
  w.setAlwaysOnTop(!d && !!n.data.pinned);
  w.webContents.send('mode', { desktop: d, transparency: S.desktopTransparency });
  if (d && S.desktopBehind) win32.sendToBottom(w);
}

function setDesktopMode(on) {
  S.desktopMode = !!on; saveSettings();
  for (const n of notes.values()) applyMode(n);
  if (!S.desktopMode) {
    for (const n of notes.values()) if (!n.win.isDestroyed()) { n.win.showInactive(); n.win.moveTop(); }
  }
  clearInterval(bottomTimer); bottomTimer = null;
  if (S.desktopMode && S.desktopBehind) {
    // 다른 프로그램이 순서를 바꿔도 계속 맨 뒤에 머물도록
    bottomTimer = setInterval(() => { for (const n of notes.values()) win32.sendToBottom(n.win); }, 2500);
  }
  updateChrome();
  broadcastSettings();
}
function toggleDesktop() { setDesktopMode(!S.desktopMode); }

function bringAllFront() {
  if (S.desktopMode) setDesktopMode(false);
  for (const n of notes.values()) { n.win.show(); n.win.moveTop(); }
  if (!notes.size) createNote();
}

function newNote(from) {
  if (S.desktopMode) setDesktopMode(false);
  createNote({ from });
}

function deleteNote(id) {
  const n = notes.get(id);
  if (!n) return;
  clearTimeout(n.saveTimer);
  notes.delete(id);
  try { fs.unlinkSync(noteFile(id)); } catch (e) { /* 없음 */ }
  if (!n.win.isDestroyed()) n.win.destroy();
}

function broadcastSettings() {
  for (const n of notes.values()) if (!n.win.isDestroyed()) n.win.webContents.send('settings', publicSettings());
  if (settingsWin && !settingsWin.isDestroyed()) settingsWin.webContents.send('settings', publicSettings());
}
function publicSettings() { return { ...S, version: VERSION, behindSupported: process.platform !== 'win32' || win32.available() }; }

// ───────── 작업표시줄 / 트레이 ─────────
function icon(name) { return nativeImage.createFromPath(path.join(ASSETS, name)); }

function createTaskbarWindow() {
  // 작업표시줄에 보이는 '231 포스트잇' 버튼 역할만 하는 보이지 않는 창.
  // 최소화된 상태로 두었다가, 아이콘을 누르면(복원되면) 바탕화면 모드를 전환하고 다시 최소화한다.
  const a = screen.getPrimaryDisplay().workArea;
  tbWin = new BrowserWindow({
    x: a.x + a.width - 2, y: a.y + a.height - 2, width: 1, height: 1,
    frame: false, transparent: true, resizable: false, hasShadow: false, show: false,
    skipTaskbar: false, title: APP_NAME, icon: path.join(ASSETS, 'icon.png'), backgroundColor: '#00000000',
    webPreferences: { contextIsolation: true, sandbox: true }
  });
  tbWin.loadURL('data:text/html;charset=utf-8,<title>231</title>');
  tbWin.on('page-title-updated', e => e.preventDefault());
  tbWin.setTitle(APP_NAME);
  tbWin.once('ready-to-show', () => {
    tbWin.showInactive();
    tbWin.minimize();
    updateChrome();
  });
  let last = 0;
  tbWin.on('restore', () => {
    const now = Date.now();
    if (now - last > 400) { last = now; toggleDesktop(); }
    setTimeout(() => { if (!tbWin.isDestroyed()) tbWin.minimize(); }, 10);
  });
  tbWin.on('show', () => setTimeout(() => { if (!tbWin.isDestroyed() && !tbWin.isMinimized()) tbWin.minimize(); }, 10));
  tbWin.on('close', e => { if (!quitting) { e.preventDefault(); quitApp(); } });
}

function updateChrome() {
  const d = S.desktopMode;
  if (tbWin && !tbWin.isDestroyed()) {
    try {
      tbWin.setIcon(icon(d ? 'icon-desktop.png' : 'icon.png'));
      tbWin.setOverlayIcon(d ? icon('overlay-desktop.png') : null, d ? '바탕화면 모드' : '');
      tbWin.setThumbnailToolTip(d ? '231 포스트잇 · 바탕화면 모드 (클릭하면 메모 편집)' : '231 포스트잇 · 클릭하면 바탕화면 모드');
      tbWin.setThumbarButtons([
        { tooltip: '새 메모', icon: icon('tb-new.png'), click: () => newNote() },
        { tooltip: d ? '편집 모드로' : '바탕화면 모드로', icon: icon(d ? 'tb-edit.png' : 'tb-desktop.png'), click: toggleDesktop },
        { tooltip: '설정', icon: icon('tb-settings.png'), click: openSettings }
      ]);
    } catch (e) { /* 일부 OS에서는 미지원 */ }
  }
  if (tray) {
    tray.setImage(icon(d ? 'tray-desktop.png' : 'tray.png'));
    tray.setToolTip(d ? '231 포스트잇 (바탕화면 모드)' : '231 포스트잇');
    tray.setContextMenu(trayMenu());
  }
}

function trayMenu() {
  return Menu.buildFromTemplate([
    { label: '새 메모', click: () => newNote() },
    { label: '바탕화면 모드', type: 'checkbox', checked: S.desktopMode, click: toggleDesktop },
    { label: '모든 메모 앞으로', click: bringAllFront },
    { type: 'separator' },
    { label: '설정', click: openSettings },
    { type: 'separator' },
    { label: '231 포스트잇 종료', click: quitApp }
  ]);
}

function createTray() {
  tray = new Tray(icon('tray.png'));
  tray.on('click', toggleDesktop);
  updateChrome();
}

function setJumpList() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  try {
    app.setUserTasks([
      { program: process.execPath, arguments: '--new-note', iconPath: process.execPath, iconIndex: 0, title: '새 메모', description: '새 포스트잇 만들기' },
      { program: process.execPath, arguments: '--toggle', iconPath: process.execPath, iconIndex: 0, title: '바탕화면 모드 전환', description: '바탕화면 모드 켜기/끄기' },
      { program: process.execPath, arguments: '--settings', iconPath: process.execPath, iconIndex: 0, title: '설정', description: '231 포스트잇 설정' }
    ]);
  } catch (e) { /* 무시 */ }
}

function handleArgs(argv, firstRun) {
  if (argv.includes('--new-note')) return newNote();
  if (argv.includes('--toggle')) return toggleDesktop();
  if (argv.includes('--settings')) return openSettings();
  if (firstRun) return;
  // 이미 실행 중일 때 다시 실행하면: 바탕화면 모드 ↔ 편집 모드 전환
  if (!notes.size) return newNote();
  toggleDesktop();
}

// ───────── 설정 창 ─────────
function openSettings() {
  if (settingsWin && !settingsWin.isDestroyed()) { settingsWin.show(); settingsWin.focus(); return; }
  settingsWin = new BrowserWindow({
    width: 440, height: Math.min(760, screen.getPrimaryDisplay().workArea.height - 30), frame: false, transparent: true, resizable: false, maximizable: false,
    show: false, title: '231 포스트잇 설정', icon: path.join(ASSETS, 'icon.png'), backgroundColor: '#00000000', hasShadow: false,
    alwaysOnTop: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, spellcheck: false }
  });
  settingsWin.loadFile(path.join(__dirname, 'settings.html'));
  settingsWin.once('ready-to-show', () => { settingsWin.show(); settingsWin.focus(); });
  settingsWin.on('closed', () => { settingsWin = null; });
}

function quitApp() {
  quitting = true;
  for (const n of notes.values()) { if (n.saveTimer) saveNoteNow(n); }
  saveSettings();
  app.quit();
}

// ───────── IPC ─────────
ipcMain.handle('note-init', (e, id) => {
  const n = notes.get(id);
  if (!n) return null;
  const fresh = n.fresh; n.fresh = false;
  return { note: n.data, settings: publicSettings(), fresh };
});
ipcMain.on('note-save', (e, { id, html }) => {
  const n = notes.get(id); if (!n) return;
  if (n.data.html === html) return;
  n.data.html = html; n.data.updated = Date.now();
  saveNote(n);
});
ipcMain.on('note-flush', (e, { id, html }) => {
  const n = notes.get(id); if (!n) return;
  if (typeof html === 'string' && html !== n.data.html) { n.data.html = html; n.data.updated = Date.now(); }
  saveNoteNow(n);
});
ipcMain.on('note-color', (e, { id, color }) => {
  const n = notes.get(id); if (!n) return;
  n.data.color = color; saveNote(n, 100);
});
ipcMain.on('note-pin', (e, { id, pinned }) => {
  const n = notes.get(id); if (!n) return;
  n.data.pinned = !!pinned; applyMode(n); saveNote(n, 100);
});
ipcMain.on('note-new', (e, { from }) => newNote(from));
ipcMain.on('note-delete', (e, { id }) => deleteNote(id));
ipcMain.handle('note-bounds', e => BrowserWindow.fromWebContents(e.sender).getBounds());
ipcMain.on('note-resize', (e, { w, h }) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  if (!win) return;
  const b = win.getBounds();
  win.setBounds({ x: b.x, y: b.y, width: Math.max(MIN_W, Math.round(w)), height: Math.max(MIN_H, Math.round(h)) });
});
ipcMain.on('toggle-desktop', toggleDesktop);
ipcMain.on('open-settings', openSettings);

ipcMain.handle('pick-images', async e => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(win, {
    title: '그림 넣기', properties: ['openFile', 'multiSelections'],
    filters: [{ name: '그림', extensions: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'] }]
  });
  if (r.canceled) return [];
  return r.filePaths.slice(0, 10).map(p => {
    const ext = path.extname(p).slice(1).toLowerCase().replace('jpg', 'jpeg');
    return `data:image/${ext};base64,` + fs.readFileSync(p).toString('base64');
  });
});

function popupChoice(win, template) {
  return new Promise(resolve => {
    let chosen = null;
    const wire = items => items.map(it => {
      const o = { ...it };
      if (o.submenu) o.submenu = wire(o.submenu);
      if (o.id && !o.role) o.click = () => { chosen = o.id; };
      return o;
    });
    Menu.buildFromTemplate(wire(template)).popup({ window: win, callback: () => setTimeout(() => resolve(chosen), 0) });
  });
}

ipcMain.handle('menu-note', async (e, { id }) => {
  const n = notes.get(id); if (!n) return null;
  const c = await popupChoice(n.win, [
    { id: 'new', label: '새 메모\tCtrl+N' },
    { id: 'pin', label: '항상 위에 표시', type: 'checkbox', checked: !!n.data.pinned },
    { type: 'separator' },
    { id: 'desktop', label: '바탕화면 모드로 전환' },
    { id: 'front', label: '모든 메모 앞으로' },
    { id: 'settings', label: '설정...' },
    { type: 'separator' },
    { id: 'delete', label: '이 메모 삭제' }
  ]);
  if (c === 'new') newNote(id);
  else if (c === 'desktop') toggleDesktop();
  else if (c === 'front') bringAllFront();
  else if (c === 'settings') openSettings();
  return c; // pin, delete 는 화면 쪽에서 처리
});

ipcMain.handle('menu-text', async (e, { hasSel }) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  return popupChoice(win, [
    { label: '잘라내기', role: 'cut', enabled: hasSel },
    { label: '복사', role: 'copy', enabled: hasSel },
    { label: '붙여넣기', role: 'paste' },
    { type: 'separator' },
    { id: 'image', label: '그림 넣기...' },
    { id: 'clear', label: '서식 지우기', enabled: hasSel },
    { label: '모두 선택', role: 'selectAll' }
  ]);
});

ipcMain.handle('menu-image', async e => {
  const win = BrowserWindow.fromWebContents(e.sender);
  return popupChoice(win, [
    { id: 'small', label: '작게 (25%)' },
    { id: 'half', label: '중간 (50%)' },
    { id: 'fit', label: '메모 너비에 맞춤' },
    { id: 'orig', label: '원래 크기' },
    { type: 'separator' },
    { id: 'copy', label: '그림 복사' },
    { id: 'save', label: '그림 저장...' },
    { type: 'separator' },
    { id: 'delete', label: '그림 삭제' }
  ]);
});
ipcMain.on('image-copy', (e, src) => { try { clipboard.writeImage(nativeImage.createFromDataURL(src)); } catch (err) { /* 무시 */ } });
ipcMain.handle('image-save', async (e, src) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const m = /^data:image\/(\w+);base64,(.*)$/s.exec(src || '');
  if (!m) return false;
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const r = await dialog.showSaveDialog(win, { title: '그림 저장', defaultPath: '포스트잇 그림.' + ext, filters: [{ name: '그림', extensions: [ext] }] });
  if (r.canceled || !r.filePath) return false;
  fs.writeFileSync(r.filePath, Buffer.from(m[2], 'base64'));
  return true;
});

// 설정 창
ipcMain.handle('settings-get', () => publicSettings());
ipcMain.on('settings-set', (e, patch) => {
  const before = { ...S };
  for (const k of Object.keys(DEFAULTS)) if (k in patch && k !== 'desktopMode') S[k] = patch[k];
  S.desktopTransparency = Math.max(0, Math.min(90, Number(S.desktopTransparency) || 0));
  S.fontSize = Math.max(11, Math.min(28, Number(S.fontSize) || 15));
  saveSettings();
  if (before.autoStart !== S.autoStart && app.isPackaged) {
    try { app.setLoginItemSettings({ openAtLogin: !!S.autoStart }); } catch (err) { /* 무시 */ }
  }
  if (before.desktopBehind !== S.desktopBehind && S.desktopMode) setDesktopMode(true);
  else broadcastSettings();
  if (S.desktopMode) for (const n of notes.values()) n.win.webContents.send('mode', { desktop: true, transparency: S.desktopTransparency });
});
ipcMain.on('settings-close', () => { if (settingsWin) settingsWin.close(); });
ipcMain.on('desktop-set', (e, on) => setDesktopMode(on));
ipcMain.on('new-note', () => newNote());

// ───────── 시작 ─────────
app.on('second-instance', (e, argv) => handleArgs(argv, false));
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => { /* 트레이에 남아 있음 */ });

app.whenReady().then(() => {
  loadSettings();
  Menu.setApplicationMenu(null);
  const list = loadNotes();
  if (!list.length) {
    createNote({ html: welcomeHtml() });
  } else {
    for (const d of list) openNote(d, false);
  }
  createTaskbarWindow();
  createTray();
  setJumpList();
  if (S.desktopMode) setDesktopMode(true);
  handleArgs(process.argv, true);
  screen.on('display-removed', () => {
    for (const n of notes.values()) if (!onScreen(n.data)) {
      const a = screen.getPrimaryDisplay().workArea; n.win.setPosition(a.x + 120, a.y + 120);
    }
  });
  if (process.env.POSTIT_TEST) require('./selftest')({ notes, createNote, setDesktopMode, openSettings, S: () => S, tbWin: () => tbWin });
});

function welcomeHtml() {
  return [
    '<div><b>231 포스트잇</b> 에 오신 걸 환영해요 :)</div>',
    '<div><br></div>',
    '<div class="todo">그림은 Ctrl+V 로 붙여넣기</div>',
    '<div class="todo">그림 모서리를 끌어 크기 조절</div>',
    '<div class="todo">위쪽 ● 으로 색상 바꾸기</div>',
    '<div class="todo">작업표시줄 아이콘 → 바탕화면 모드</div>'
  ].join('');
}
