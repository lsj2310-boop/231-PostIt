/* global postit, PostitColors */
'use strict';
const $ = s => document.querySelector(s);
let S = {};

function paintRange(el) { const p = (el.value - el.min) / (el.max - el.min) * 100; el.style.setProperty('--p', p + '%'); }
function set(patch) { Object.assign(S, patch); postit.send('settings-set', patch); }

function render() {
  $('#desktopMode').checked = !!S.desktopMode;
  $('#desktopBehind').checked = !!S.desktopBehind;
  $('#behindRow').style.display = S.behindSupported === false ? 'none' : '';
  $('#autoStart').checked = !!S.autoStart;
  const t = $('#desktopTransparency'); t.value = S.desktopTransparency; paintRange(t);
  $('#tv').textContent = S.desktopTransparency + '%';
  document.querySelectorAll('#pv .mini').forEach(m => { m.style.opacity = 1 - S.desktopTransparency / 100; });
  const f = $('#fontSize'); f.value = S.fontSize; paintRange(f); $('#fv').textContent = S.fontSize;
  document.querySelectorAll('#font button').forEach(b => b.classList.toggle('on', b.dataset.v === S.font));
  document.querySelectorAll('#colors button').forEach(b => b.classList.toggle('on', b.dataset.id === S.defaultColor));
  $('#ver').textContent = 'v' + (S.version || '');
}

$('#colors').innerHTML = PostitColors.COLORS.map(c => `<button data-id="${c.id}" title="${c.name}" style="background:${c.hex}"></button>`).join('')
  + '<button class="cyc" data-id="cycle" title="새 메모마다 색을 바꿔가며">순서대로</button>';
$('#colors').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { set({ defaultColor: b.dataset.id }); render(); } });
$('#font').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { set({ font: b.dataset.v }); render(); } });
$('#desktopTransparency').addEventListener('input', e => { set({ desktopTransparency: Number(e.target.value) }); render(); });
$('#fontSize').addEventListener('input', e => { set({ fontSize: Number(e.target.value) }); render(); });
$('#desktopBehind').addEventListener('change', e => set({ desktopBehind: e.target.checked }));
$('#autoStart').addEventListener('change', e => set({ autoStart: e.target.checked }));
$('#desktopMode').addEventListener('change', e => postit.send('desktop-set', e.target.checked));
$('#x').onclick = () => postit.send('settings-close');
document.addEventListener('keydown', e => { if (e.key === 'Escape') postit.send('settings-close'); });

postit.on('settings', s => { S = s; render(); });
postit.invoke('settings-get').then(s => { S = s; render(); });
