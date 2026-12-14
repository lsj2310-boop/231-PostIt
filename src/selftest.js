// 개발용 자동 시험 (POSTIT_TEST=1 일 때만 실행)
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const OUT = process.env.POSTIT_SHOTS || '/tmp/shots';
const wait = ms => new Promise(r => setTimeout(r, ms));

module.exports = async function (h) {
  fs.mkdirSync(OUT, { recursive: true });
  const log = (...a) => console.log('[TEST]', ...a);
  const js = (n, code) => n.win.webContents.executeJavaScript(code, true);
  try {
    await wait(1500);
    const first = [...h.notes.values()][0];
    log('notes at start', h.notes.size);

    if (process.env.POSTIT_PHASE === 'restart') {
      for (const n of h.notes.values()) log('reloaded', n.data.color, (await js(n, 'document.querySelector("#ed").innerText')).slice(0, 40).replace(/\n/g, ' | '), 'imgs', await js(n, 'document.querySelectorAll(".pic img").length'), 'w', await js(n, 'document.querySelector(".pic img") ? document.querySelector(".pic img").style.width : "-"'));
      log('desktopMode', h.S().desktopMode, 'transparency', h.S().desktopTransparency);
      for (const n of h.notes.values()) log('body.desktop', await js(n, 'document.body.classList.contains("desktop") + " " + getComputedStyle(document.body).opacity'));
      app.exit(0); return;
    }

    // 체크 하나 완료로
    await js(first, `(() => { const t = document.querySelectorAll('.todo')[0]; const r = t.getBoundingClientRect(); t.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, clientX:r.left+8, clientY:r.top+8})); return t.className; })()`).then(v => log('todo click ->', v));

    // 메모 2: 핑크, 글자 + 그림
    const n2 = h.createNote({});
    await wait(1200);
    n2.win.setBounds({ x: 420, y: 70, width: 330, height: 400 });
    await js(n2, `document.querySelector('#sw button[data-id="pink"]').click()`);
    n2.win.webContents.insertText('고객품질 회의 메모');
    await js(n2, `document.execCommand('insertParagraph')`);
    n2.win.webContents.insertText('라인 3 불량 사진 첨부 ↓');
    await js(n2, `document.execCommand('insertParagraph')`);
    // 시험용 그림 만들기 → 붙여넣기와 같은 경로로 넣기
    await js(n2, `(async () => {
      const c = document.createElement('canvas'); c.width = 640; c.height = 400; const g = c.getContext('2d');
      const gr = g.createLinearGradient(0,0,640,400); gr.addColorStop(0,'#3A6EA5'); gr.addColorStop(1,'#9CC3E6'); g.fillStyle = gr; g.fillRect(0,0,640,400);
      g.fillStyle = '#E9EEF3'; g.fillRect(60,170,520,150); g.fillStyle='#C0392B'; g.fillRect(90,120,200,140); g.fillStyle='#2C3E50'; g.beginPath(); g.arc(160,330,38,0,7); g.arc(480,330,38,0,7); g.fill();
      g.fillStyle='#fff'; g.font='bold 34px sans-serif'; g.fillText('LINE 3', 380, 120);
      const dt = new DataTransfer(); const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      dt.items.add(new File([blob], 'a.png', { type: 'image/png' }));
      const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      document.querySelector('#ed').dispatchEvent(ev);
      await new Promise(r => setTimeout(r, 600));
      return document.querySelectorAll('.pic').length;
    })()`).then(v => log('pasted pics', v));
    n2.win.webContents.insertText('스크랩 확인 필요');

    // 그림 손잡이를 실제 마우스로 끌어 크기 줄이기
    const g = await js(n2, `(() => { const p = document.querySelector('.pic'); p.classList.add('sel'); const r = p.querySelector('.pgrip').getBoundingClientRect(); return [r.left + r.width/2, r.top + r.height/2, p.querySelector('img').getBoundingClientRect().width]; })()`);
    log('pic width before', g[2]);
    n2.win.focus();
    const wc = n2.win.webContents;
    wc.sendInputEvent({ type: 'mouseMove', x: Math.round(g[0]), y: Math.round(g[1]) });
    wc.sendInputEvent({ type: 'mouseDown', x: Math.round(g[0]), y: Math.round(g[1]), button: 'left', clickCount: 1 });
    for (let i = 1; i <= 6; i++) { await wait(40); wc.sendInputEvent({ type: 'mouseMove', x: Math.round(g[0] - i * 15), y: Math.round(g[1] - i * 8), button: 'left', modifiers: ['leftButtonDown'] }); }
    wc.sendInputEvent({ type: 'mouseUp', x: Math.round(g[0] - 90), y: Math.round(g[1] - 48), button: 'left', clickCount: 1 });
    await wait(300);
    log('pic width after drag', await js(n2, `document.querySelector('.pic img').getBoundingClientRect().width`));
    await js(n2, `document.querySelector('.pic').classList.remove('sel')`);

    // 메모 3: 하늘색, 굵게/목록
    const n3 = h.createNote({});
    await wait(1200);
    n3.win.setBounds({ x: 790, y: 60, width: 280, height: 260 });
    await js(n3, `document.querySelector('#sw button[data-id="blue"]').click()`);
    await js(n3, `document.execCommand('bold')`);
    n3.win.webContents.insertText('12/17 내부감사');
    await js(n3, `document.execCommand('bold')`);
    await js(n3, `document.execCommand('insertParagraph')`);
    await js(n3, `document.execCommand('insertUnorderedList')`);
    n3.win.webContents.insertText('ATR 자료 최종본');
    await js(n3, `document.execCommand('insertParagraph')`);
    n3.win.webContents.insertText('ERM 보고 수치 확인');
    await js(n3, `document.execCommand('insertParagraph')`);
    n3.win.webContents.insertText('박혜영 대리 회신');

    // 메모 4: 라임, 손글씨 아님 / 오렌지 (커스텀 색 테스트)
    const n4 = h.createNote({});
    await wait(1200);
    n4.win.setBounds({ x: 800, y: 345, width: 260, height: 230 });
    await js(n4, `document.querySelector('#sw button[data-id="lime"]').click()`);
    n4.win.webContents.insertText('점심 약속 12:00');
    await js(n4, `document.execCommand('insertParagraph')`);
    n4.win.webContents.insertText('☕ 커피 사기');

    first.win.setBounds({ x: 60, y: 70, width: 320, height: 300 });
    first.win.focus();
    await wait(800);

    // 글자 색: n3 '12/17' 줄의 '내부감사'를 빨강, n4 첫 줄을 파랑 후 '기본색'으로 되돌리기 시험
    log('tc', await js(n3, `(async () => {
      const ed = document.querySelector('#ed');
      const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT); let t; while ((t = walker.nextNode()) && !t.textContent.includes('내부감사'));
      const i = t.textContent.indexOf('내부감사'); const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 4);
      getSelection().removeAllRanges(); getSelection().addRange(r);
      document.querySelector('#tcBtn').click();
      document.querySelector('#tcSw button[data-c="#D93025"]').click();
      const w2 = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT); let u; while ((u = w2.nextNode()) && !u.textContent.includes('ERM'));
      const r2 = document.createRange(); r2.setStart(u, 0); r2.setEnd(u, 3); getSelection().removeAllRanges(); getSelection().addRange(r2);
      document.querySelector('#tcBtn').click();
      document.querySelector('#tcSw button[data-c="#1A73E8"]').click();
      return ed.innerHTML.match(/<[^>]*color[^>]*>[^<]*/g);
    })()`));
    log('tc reset', await js(n4, `(() => {
      const ed = document.querySelector('#ed'); const t = ed.querySelector('div').firstChild;
      const r = document.createRange(); r.setStart(t, 0); r.setEnd(t, 5); getSelection().removeAllRanges(); getSelection().addRange(r);
      document.querySelector('#tcBtn').click(); document.querySelector('#tcSw button[data-c="#188038"]').click();
      const before = ed.innerHTML;
      const s = ed.querySelector('[style*="color"]'); const r2 = document.createRange(); r2.selectNodeContents(s); getSelection().removeAllRanges(); getSelection().addRange(r2);
      document.querySelector('#tcBtn').click(); document.querySelector('#tcReset').click();
      return [before.slice(0, 90), ed.innerHTML.slice(0, 90)];
    })()`));
    await js(n4, `(() => { const ed = document.querySelector('#ed'); const t = ed.querySelectorAll('div')[1].lastChild; const r = document.createRange(); r.setStart(t, 2); r.setEnd(t, t.length); getSelection().removeAllRanges(); getSelection().addRange(r); document.querySelector('#tcBtn').click(); document.querySelector('#tcSw button[data-c="#8E24AA"]').click(); document.querySelector('#tcBtn').click(); })()`);
    await wait(300);
    await shotAll('normal');
    await js(n4, `document.querySelector('#tcPop').classList.remove('on')`);

    // 바탕화면 모드
    h.setDesktopMode(true);
    await wait(700);
    for (const n of h.notes.values()) log('desktop body', await js(n, `document.body.className + ' op=' + getComputedStyle(document.body).opacity`), 'focusable', n.win.isFocusable(), 'top', n.win.isAlwaysOnTop());
    await shotAll('desktop');

    // 투명도 변경 반영 확인
    h.openSettings();
    await wait(1500);
    const { BrowserWindow } = require('electron');
    const sw = BrowserWindow.getAllWindows().find(w => w.getTitle().includes('설정'));
    await sw.webContents.executeJavaScript(`(() => { const r = document.querySelector('#desktopTransparency'); r.value = 50; r.dispatchEvent(new Event('input')); })()`);
    await wait(500);
    log('after slider 50%', await js(first, `getComputedStyle(document.body).opacity`));
    const img = await sw.webContents.capturePage();
    fs.writeFileSync(path.join(OUT, 'settings.png'), img.toPNG());
    await shotAll('desktop50');
    sw.close();

    // 편집 모드로 돌린 뒤, 위쪽 빈 곳 두 번 클릭 → 바탕화면 모드
    h.setDesktopMode(false);
    await wait(500);
    await shotAll('back');
    await js(first, `document.querySelector('header .sp').dispatchEvent(new MouseEvent('dblclick', {bubbles: true}))`);
    await wait(500);
    log('after header dblclick: desktopMode', h.S().desktopMode);
    await js(first, `0`);
    // 다시 바탕화면 모드로 두고 종료 (재시작 시 유지 확인)
    h.setDesktopMode(true);
    await wait(500);
    log('files', fs.readdirSync(path.join(process.env.POSTIT_DATA, 'notes')).length);
  } catch (e) { log('ERROR', e.stack); }
  setTimeout(() => app.exit(0), 1200);

  async function shotAll(tag) {
    const meta = [];
    let i = 0;
    for (const n of h.notes.values()) {
      const im = await n.win.webContents.capturePage();
      const f = `${tag}_${i++}.png`;
      fs.writeFileSync(path.join(OUT, f), im.toPNG());
      meta.push({ f, b: n.win.getBounds() });
    }
    fs.writeFileSync(path.join(OUT, tag + '.json'), JSON.stringify(meta));
  }
};
