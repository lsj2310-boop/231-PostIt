// 231 포스트잇 — 3M Post-it 느낌의 색상표 (메인·화면 공용)
(function (g) {
  const COLORS = [
    { id: 'yellow', name: '카나리아 옐로', hex: '#FFF07A' },
    { id: 'lemon',  name: '레몬',          hex: '#FAF7B6' },
    { id: 'orange', name: '네온 오렌지',    hex: '#FFC069' },
    { id: 'peach',  name: '피치',          hex: '#FFCFB0' },
    { id: 'pink',   name: '파워 핑크',      hex: '#FF9EC4' },
    { id: 'lilac',  name: '라일락',        hex: '#D8C6F5' },
    { id: 'blue',   name: '스카이 블루',    hex: '#A9D3FF' },
    { id: 'aqua',   name: '아쿠아',        hex: '#93EEF0' },
    { id: 'lime',   name: '라임',          hex: '#D4F08C' },
    { id: 'mint',   name: '민트',          hex: '#B4EBCB' },
    { id: 'white',  name: '화이트',        hex: '#FAF8F2' },
    { id: 'gray',   name: '쿨 그레이',      hex: '#DCDFE4' }
  ];
  function hexOf(c) {
    const f = COLORS.find(x => x.id === c);
    if (f) return f.hex;
    return /^#[0-9a-f]{6}$/i.test(c || '') ? c : COLORS[0].hex;
  }
  const api = { COLORS, hexOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else g.PostitColors = api;
})(this);
