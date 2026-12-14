/* global postit, PostitColors */
'use strict';
const $ = s => document.querySelector(s);
const ed = $('#ed');
const ID = new URLSearchParams(location.search).get('id');
let NOTE = null, S = {}, selPic = null, saveTimer = null;

// ───────── 색상 ─────────
function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function rgbToHex(r, g, b) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
function mix(h, to, k) { const a = hexToRgb(h), b = hexToRgb(to); return rgbToHex(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k); }
function applyColor(c) {
  const hex = PostitColors.hexOf(c);
  const r = document.documentElement.style;
  r.setProperty('--paper', hex);
  r.setProperty('--paper-hi', mix(hex, '#ffffff', .28));
  r.setProperty('--paper-lo', mix(hex, '#000000', .07));
  const [R, G, B] = hexToRgb(hex);
  const lum = (0.299 * R + 0.587 * G + 0.114 * B) / 255;
  r.setProperty('--ink', lum < .55 ? '#FFFFFF' : '#3A3527');
  document.querySelectorAll('#sw button').forEach(b => b.classList.toggle('on', b.dataset.id === c));
  $('#custom').value = hex;
}
function buildSwatches() {
  $('#sw').innerHTML = PostitColors.COLORS.map(c => `<button data-id="${c.id}" title="${c.name}" style="background:${c.hex}"></button>`).join('');
  $('#sw').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    setColor(b.dataset.id); togglePop(false);
  });
  $('#custom').addEventListener('input', e => setColor(e.target.value));
}
function setColor(c) { NOTE.color = c; applyColor(c); postit.send('note-color', { id: ID, color: c }); }
function togglePop(on) {
  const p = $('#pop');
  on = on === undefined ? !p.classList.contains('on') : on;
  p.classList.toggle('on', on);
  $('#pal').classList.toggle('on', on);
  if (on && $('#tcPop')) toggleTc(false);
}

// ───────── 설정 ─────────
const FONTS = {
  gothic: { f: "'Malgun Gothic', '맑은 고딕', 'Apple SD Gothic Neo', 'Noto Sans CJK KR', sans-serif", k: 1 },
  pen: { f: "'Nanum Pen Script', 'Malgun Gothic', '맑은 고딕', cursive", k: 1.38 },
  serif: { f: "'Batang', '바탕', 'Noto Serif CJK KR', serif", k: 1 }
};
function applySettings(s) {
  S = s;
  const f = FONTS[s.font] || FONTS.gothic;
  const r = document.documentElement.style;
  r.setProperty('--font', f.f);
  r.setProperty('--fs', Math.round(s.fontSize * f.k * 10) / 10 + 'px');
  applyMode({ desktop: s.desktopMode, transparency: s.desktopTransparency });
}
// ───────── 글자 색 ─────────
const TEXT_COLORS = [
  ['#2B2B2B', '검정'], ['#D93025', '빨강'], ['#E8710A', '주황'], ['#188038', '초록'], ['#1A73E8', '파랑'],
  ['#3C4BA8', '남색'], ['#8E24AA', '보라'], ['#D01884', '분홍'], ['#8D5524', '갈색'], ['#7A7A7A', '회색']
];
let tcRange = null;
let lastTc = (() => { try { return localStorage.getItem('postit.tc') || '#D93025'; } catch (e) { return '#D93025'; } })();
function setLastTc(c) { lastTc = c; try { localStorage.setItem('postit.tc', c); } catch (e) { /* 무시 */ } document.documentElement.style.setProperty('--tc', c); }
function saveRange() { const s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode)) tcRange = s.getRangeAt(0).cloneRange(); }
function restoreRange() { ed.focus(); if (tcRange) { const s = getSelection(); s.removeAllRanges(); s.addRange(tcRange); } }
function applyTextColor(c) {
  restoreRange();
  document.execCommand('styleWithCSS', false, true);
  document.execCommand('foreColor', false, c);
  saveRange(); setLastTc(c); changed(); markTc();
}
function resetTextColor() {
  // 표시용 색을 칠한 뒤 그 색만 지워서 원래(메모 기본) 글자색으로 돌린다
  restoreRange();
  if (getSelection().isCollapsed) return;
  const MARK = 'rgb(1, 2, 3)';
  document.execCommand('styleWithCSS', false, true);
  document.execCommand('foreColor', false, '#010203');
  ed.querySelectorAll('[style*="color"], font[color]').forEach(el => {
    if (el.style.color === MARK) el.style.color = '';
    if (el.tagName === 'FONT' && /^#010203$/i.test(el.getAttribute('color') || '')) el.removeAttribute('color');
    if (el.tagName === 'SPAN' && !el.getAttribute('style') && el.attributes.length <= 1) el.replaceWith(...el.childNodes);
    else if (el.getAttribute('style') === '') el.removeAttribute('style');
  });
  saveRange(); changed(); markTc();
}
function currentTc() {
  const s = getSelection(); if (!s.rangeCount) return null;
  let n = s.anchorNode; if (n && n.nodeType === 3) n = n.parentNode;
  while (n && n !== ed) { if (n.style && n.style.color) return n.style.color; if (n.tagName === 'FONT' && n.getAttribute('color')) return n.getAttribute('color'); n = n.parentNode; }
  return null;
}
function norm(c) { const d = document.createElement('i'); d.style.color = c; return d.style.color; }
function markTc() {
  const cur = currentTc(); const nc = cur && norm(cur);
  document.querySelectorAll('#tcSw button').forEach(b => b.classList.toggle('on', !!nc && norm(b.dataset.c) === nc));
}
function toggleTc(on) {
  const p = $('#tcPop');
  on = on === undefined ? !p.classList.contains('on') : on;
  if (on) { saveRange(); togglePop(false); markTc(); }
  p.classList.toggle('on', on); $('#tcBtn').classList.toggle('on', on);
}
function buildTc() {
  $('#tcSw').innerHTML = TEXT_COLORS.map(([c, n]) => `<button data-c="${c}" title="${n}" style="background:${c}"></button>`).join('');
  $('#tcSw').addEventListener('mousedown', e => e.preventDefault());
  $('#tcSw').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { applyTextColor(b.dataset.c); toggleTc(false); } });
  $('#tcReset').addEventListener('mousedown', e => e.preventDefault());
  $('#tcReset').addEventListener('click', () => { resetTextColor(); toggleTc(false); });
  $('#tcCustom').addEventListener('input', e => applyTextColor(e.target.value));
  $('#tcCustom').addEventListener('change', () => toggleTc(false));
  const btn = $('#tcBtn');
  btn.addEventListener('mousedown', e => e.preventDefault());
  btn.addEventListener('click', () => toggleTc());
  setLastTc(lastTc);
}

function applyMode(m) {
  document.body.classList.toggle('desktop', !!m.desktop);
  document.body.style.setProperty('--dop', String(1 - (m.transparency || 0) / 100));
  if (m.desktop) { togglePop(false); toggleTc(false); $('#confirm').classList.remove('on'); deselectPic(); window.getSelection().removeAllRanges(); ed.blur(); }
}

// ───────── 저장 ─────────
function serialize() {
  const c = ed.cloneNode(true);
  c.querySelectorAll('.sel').forEach(x => x.classList.remove('sel'));
  c.querySelectorAll('.psize').forEach(x => x.remove());
  return c.innerHTML;
}
function isEmpty() { return !ed.textContent.trim() && !ed.querySelector('img'); }
function changed() {
  ed.classList.toggle('empty', isEmpty() && ed.querySelectorAll('div,li').length <= 1);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { saveTimer = null; postit.send('note-save', { id: ID, html: serialize() }); }, 350);
  NOTE.updated = Date.now(); showDate();
}
function flush() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; } postit.send('note-flush', { id: ID, html: serialize() }); }
window.addEventListener('beforeunload', flush);
window.addEventListener('blur', () => { if (saveTimer) flush(); });

function showDate() {
  const d = new Date(NOTE.updated || NOTE.created || Date.now());
  const now = new Date();
  const same = d.toDateString() === now.toDateString();
  const t = d.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
  $('#date').textContent = same ? '오늘 ' + t : `${d.getFullYear() !== now.getFullYear() ? d.getFullYear() + '. ' : ''}${d.getMonth() + 1}. ${d.getDate()}. ${t}`;
}

// ───────── 편집 ─────────
function ensureBlocks() {
  if (!ed.firstChild || ed.innerHTML === '<br>') { ed.innerHTML = '<div><br></div>'; placeCaret(ed.firstChild, true); }
  // 맨 앞에 떠 있는 글자는 줄(div)로 감싸기
  const loose = [];
  for (const n of ed.childNodes) { if (n.nodeType === 3 && n.textContent.length) loose.push(n); }
  for (const t of loose) {
    const d = document.createElement('div');
    t.replaceWith(d); d.appendChild(t);
    const sel = getSelection();
    if (sel.anchorNode === t) placeCaret(t, false, sel.anchorOffset);
  }
}
function placeCaret(node, start, offset) {
  const r = document.createRange();
  if (offset !== undefined) r.setStart(node, offset);
  else { r.selectNodeContents(node); r.collapse(!!start); }
  const s = getSelection(); s.removeAllRanges(); s.addRange(r);
}
function currentBlock() {
  const s = getSelection(); if (!s.rangeCount) return null;
  let n = s.anchorNode;
  if (n === ed) n = ed.childNodes[Math.min(s.anchorOffset, ed.childNodes.length - 1)];
  while (n && n.parentNode && n.parentNode !== ed && n.nodeName !== 'LI') n = n.parentNode;
  if (!n || !ed.contains(n)) return null;
  return n.nodeType === 1 && /^(DIV|P|LI|H\d)$/.test(n.nodeName) ? n : null;
}
function toggleTodo() {
  ed.focus();
  let b = currentBlock();
  if (!b) { document.execCommand('formatBlock', false, 'div'); b = currentBlock(); }
  if (!b) return;
  b.classList.toggle('todo'); b.classList.remove('done');
  changed();
}
function runCmd(cmd) {
  if (cmd === 'todo') return toggleTodo();
  if (cmd === 'image') return pickImages();
  ed.focus();
  if (cmd === 'list') document.execCommand('insertUnorderedList');
  else document.execCommand(cmd);
  changed(); updateToolState();
}
function updateToolState() {
  for (const b of document.querySelectorAll('footer .tb[data-cmd]')) {
    const c = b.dataset.cmd;
    let on = false;
    try {
      if (c === 'list') on = document.queryCommandState('insertUnorderedList');
      else if (c === 'todo') { const bl = currentBlock(); on = !!(bl && bl.classList.contains('todo')); }
      else if (c !== 'image') on = document.queryCommandState(c);
    } catch (e) { /* 무시 */ }
    b.classList.toggle('act', on && document.activeElement === ed);
  }
}

document.querySelectorAll('footer .tb[data-cmd]').forEach(b => {
  b.addEventListener('mousedown', e => e.preventDefault());
  b.addEventListener('click', () => runCmd(b.dataset.cmd));
});
document.execCommand('defaultParagraphSeparator', false, 'div');

ed.addEventListener('input', () => {
  ensureBlocks();
  // 체크된 줄에서 Enter로 새 줄을 만들면 새 줄은 체크 해제
  for (const t of ed.querySelectorAll('.todo.done')) if (!t.textContent.trim() && !t.querySelector('img')) t.classList.remove('done');
  changed();
});
ed.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) {
    const b = currentBlock();
    if (b && b.classList.contains('todo') && !b.textContent.trim() && !b.querySelector('img')) {
      e.preventDefault(); b.classList.remove('todo', 'done'); changed();
    }
  }
  if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '    '); }
});
document.addEventListener('selectionchange', updateToolState);

// 체크 상자 클릭
ed.addEventListener('mousedown', e => {
  const t = e.target.closest && e.target.closest('.todo');
  if (t && !e.target.closest('.pic')) {
    const r = t.getBoundingClientRect();
    if (e.clientX - r.left < 22 && e.clientY - r.top < parseFloat(getComputedStyle(ed).fontSize) * 1.6) {
      e.preventDefault(); t.classList.toggle('done'); changed(); return;
    }
  }
  const pic = e.target.closest && e.target.closest('.pic');
  if (pic && !e.target.classList.contains('pgrip')) { e.preventDefault(); selectPic(pic); return; }
  if (!pic) deselectPic();
});

// 붙여넣기: 그림은 그림으로, 나머지는 서식 없는 글자로
ed.addEventListener('paste', e => {
  e.preventDefault();
  const items = [...(e.clipboardData.items || [])];
  const imgs = items.filter(i => i.kind === 'file' && i.type.startsWith('image/'));
  if (imgs.length) {
    imgs.forEach(i => readFile(i.getAsFile()).then(insertImage));
    return;
  }
  const html = e.clipboardData.getData('text/html');
  const m = html && /<img[^>]+src="(data:image\/[^"]+)"/i.exec(html);
  const text = e.clipboardData.getData('text/plain');
  if (!text && m) return insertImage(m[1]);
  if (text) document.execCommand('insertText', false, text);
});

// 끌어놓기
window.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
window.addEventListener('drop', e => {
  e.preventDefault();
  const files = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/'));
  if (!files.length) return;
  const r = document.caretRangeFromPoint(e.clientX, e.clientY);
  if (r && ed.contains(r.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  else placeCaret(ed, false);
  files.slice(0, 10).forEach(f => readFile(f).then(insertImage));
});

function readFile(f) {
  return new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(null); fr.readAsDataURL(f); });
}

// ───────── 그림 ─────────
function contentWidth() { return ed.clientWidth - 36 - 2; }
function normalize(src) {
  return new Promise(res => {
    const im = new Image();
    im.onload = () => {
      const MAX = 2400, W = im.naturalWidth, H = im.naturalHeight;
      if (W <= MAX && H <= MAX) return res({ src, w: W });
      const k = MAX / Math.max(W, H);
      const c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      res({ src: /^data:image\/jpe?g/.test(src) ? c.toDataURL('image/jpeg', .9) : c.toDataURL('image/png'), w: c.width });
    };
    im.onerror = () => res(null);
    im.src = src;
  });
}
async function insertImage(src) {
  if (!src) return;
  const r = await normalize(src); if (!r) return;
  const nw = Math.round(r.w / (window.devicePixelRatio || 1));
  const w = Math.max(40, Math.min(nw, contentWidth()));
  ed.focus();
  const s = getSelection();
  if (!s.rangeCount || !ed.contains(s.anchorNode)) placeCaret(ed.lastChild || ed, false);
  document.execCommand('insertHTML', false,
    `<span class="pic" contenteditable="false" data-nw="${nw}" data-new="1"><img src="${r.src}" style="width:${w}px" draggable="false"><i class="pgrip"></i></span>`);
  const pic = ed.querySelector('.pic[data-new]');
  if (pic) {
    pic.removeAttribute('data-new');
    if (!pic.nextSibling) pic.after(document.createElement('br'));
    const rr = document.createRange(); rr.setStartAfter(pic); rr.collapse(true); s.removeAllRanges(); s.addRange(rr);
  }
  changed();
}
async function pickImages() {
  const list = await postit.invoke('pick-images');
  for (const src of list) await insertImage(src);
}
function selectPic(p) { deselectPic(); selPic = p; p.classList.add('sel'); }
function deselectPic() { if (selPic) selPic.classList.remove('sel'); selPic = null; }
function setPicWidth(p, w) {
  const img = p.querySelector('img');
  img.style.width = Math.round(Math.max(40, Math.min(w, contentWidth()))) + 'px';
  changed();
}
document.addEventListener('keydown', e => {
  if (selPic && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); selPic.remove(); selPic = null; changed(); }
  if (e.key === 'Escape') { togglePop(false); toggleTc(false); $('#confirm').classList.remove('on'); deselectPic(); }
  if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'n') { e.preventDefault(); postit.send('note-new', { from: ID }); }
});

// 그림 크기 조절 (오른쪽 아래 손잡이)
ed.addEventListener('pointerdown', e => {
  if (!e.target.classList.contains('pgrip')) return;
  e.preventDefault(); e.stopPropagation();
  const pic = e.target.closest('.pic'); selectPic(pic);
  const img = pic.querySelector('img');
  const sx = e.clientX, sw = img.getBoundingClientRect().width;
  const badge = document.createElement('span'); badge.className = 'psize'; pic.appendChild(badge);
  const g = e.target; g.setPointerCapture(e.pointerId);
  const move = ev => {
    const w = Math.round(Math.max(40, Math.min(sw + ev.clientX - sx, contentWidth())));
    img.style.width = w + 'px';
    badge.textContent = w + ' × ' + Math.round(img.getBoundingClientRect().height);
  };
  const up = () => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('mouseup', up);
    badge.remove(); changed();
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('mouseup', up);
});

// 오른쪽 클릭
ed.addEventListener('contextmenu', async e => {
  e.preventDefault();
  const pic = e.target.closest('.pic');
  if (pic) {
    selectPic(pic);
    const img = pic.querySelector('img');
    const a = await postit.invoke('menu-image');
    const nw = Number(pic.dataset.nw) || img.naturalWidth;
    if (a === 'small') setPicWidth(pic, nw * .25);
    else if (a === 'half') setPicWidth(pic, nw * .5);
    else if (a === 'fit') setPicWidth(pic, contentWidth());
    else if (a === 'orig') setPicWidth(pic, nw);
    else if (a === 'copy') postit.send('image-copy', img.src);
    else if (a === 'save') postit.invoke('image-save', img.src);
    else if (a === 'delete') { pic.remove(); selPic = null; changed(); }
    return;
  }
  const a = await postit.invoke('menu-text', { hasSel: !getSelection().isCollapsed });
  if (a === 'image') pickImages();
  else if (a === 'clear') { document.execCommand('removeFormat'); changed(); }
});

// ───────── 위쪽 버튼 ─────────
$('#add').onclick = () => postit.send('note-new', { from: ID });
$('#pal').onclick = e => { e.stopPropagation(); togglePop(); };
$('#pin').onclick = () => setPinned(!NOTE.pinned);
$('#close').onclick = () => { if (isEmpty()) postit.send('note-delete', { id: ID }); else askDelete(); };
$('#more').onclick = async () => {
  $('#more').classList.add('on');
  const a = await postit.invoke('menu-note', { id: ID });
  $('#more').classList.remove('on');
  if (a === 'pin') setPinned(!NOTE.pinned);
  if (a === 'delete') askDelete();
};
document.querySelector('header').addEventListener('dblclick', e => {
  if (e.target.closest('.ib')) return;
  postit.send('desktop-set', true);
});
document.querySelector('header').addEventListener('contextmenu', e => { e.preventDefault(); $('#more').click(); });
document.addEventListener('mousedown', e => {
  if (!e.target.closest('#pop') && !e.target.closest('#pal')) togglePop(false);
  if (!e.target.closest('#tcPop') && !e.target.closest('#tcBtn')) toggleTc(false);
});

function pinUI(p) {
  $('#pin').classList.toggle('on', p);
  $('#pin').title = p ? '항상 위에 표시 중 (누르면 해제)' : '항상 위에 표시';
}
function setPinned(p) { NOTE.pinned = p; pinUI(p); postit.send('note-pin', { id: ID, pinned: p }); }
function askDelete() { $('#confirm').classList.add('on'); $('#yes').focus(); }
$('#yes').onclick = () => postit.send('note-delete', { id: ID });
$('#no').onclick = () => $('#confirm').classList.remove('on');

// ───────── 메모 창 크기 조절 ─────────
document.querySelectorAll('[data-dir]').forEach(h => {
  h.addEventListener('pointerdown', async e => {
    if (e.button !== 0) return;
    e.preventDefault();
    h.setPointerCapture(e.pointerId);
    const dir = h.dataset.dir, sx = e.screenX, sy = e.screenY;
    const b = await postit.invoke('note-bounds');
    let raf = 0, last = null;
    const move = ev => {
      last = { w: dir.includes('r') ? b.width + ev.screenX - sx : b.width, h: dir.includes('b') ? b.height + ev.screenY - sy : b.height };
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; postit.send('note-resize', last); });
    };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('mouseup', up);
      if (last) postit.send('note-resize', last);
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('mouseup', up);
  });
});
const ro = new ResizeObserver(() => document.body.classList.toggle('narrow', innerWidth < 300));
ro.observe(document.body);

// ───────── 창 포커스 ─────────
window.addEventListener('focus', () => document.body.classList.add('focused'));
window.addEventListener('blur', () => { document.body.classList.remove('focused'); deselectPic(); });

postit.on('mode', applyMode);
postit.on('settings', applySettings);

// ───────── 시작 ─────────
(async () => {
  const r = await postit.invoke('note-init', ID);
  if (!r) return;
  NOTE = r.note;
  buildSwatches();
  buildTc();
  applyColor(NOTE.color);
  applySettings(r.settings);
  pinUI(!!NOTE.pinned);
  ed.innerHTML = NOTE.html || '<div><br></div>';
  ed.classList.toggle('empty', isEmpty() && ed.querySelectorAll('div,li').length <= 1);
  showDate();
  if (r.fresh && !r.settings.desktopMode) { ed.focus(); placeCaret(ed, false); }
  if (document.hasFocus()) document.body.classList.add('focused');
})();
