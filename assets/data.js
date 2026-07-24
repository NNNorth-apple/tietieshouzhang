/* ============================================================
 * data.js — 手帐 Notebook Presets / 打印纸尺寸 数据模型
 * 单位：毫米(mm)。【手帐模型系统】尺寸/装订/视觉三者解耦：
 *   - widthMm / heightMm : 只决定真实内页比例 + 照片换算 + 拖拽边界 + 最大尺寸
 *   - bindingType        : 只决定是否显示活页环（looseleaf 活页 / bound 定页）
 *   - paper/theme        : 只决定纸张颜色等美术表现
 * 向后兼容：代码中仍用 j.w / j.h 读取尺寸（= widthMm/heightMm 别名）。
 * ============================================================ */

// bindingType: 'looseleaf'(活页环) | 'bound'(定页，无环)
// spread: 是否支持单/双页展开（定页本/TN 支持；活页不涉及）
const NOTEBOOK_PRESETS = [
  { id: 'm5',          name: 'M5',       en: 'M5',                 widthMm: 70,  heightMm: 105, bindingType: 'looseleaf', rings: 6, spread: false, paper: '#fffefb', desc: '活页 · 窄长比例' },
  { id: 'a6p',         name: 'A6P 活页', en: 'A6 Personal',        widthMm: 95,  heightMm: 170, bindingType: 'looseleaf', rings: 6, spread: false, paper: '#fffefb', desc: '活页 · A6 Personal' },
  { id: 'tn-std',      name: 'TN 标准',  en: 'Traveler Standard',  widthMm: 110, heightMm: 210, bindingType: 'bound',     spread: true,  paper: '#fffdf8', desc: '定页 · 窄长开本' },
  { id: 'tn-passport', name: 'TN 护照',  en: 'Traveler Passport',  widthMm: 90,  heightMm: 125, bindingType: 'bound',     spread: true,  paper: '#fffdf8', desc: '定页 · 护照开本' },
  { id: 'a6',          name: 'A6',       en: 'A6 Notebook',        widthMm: 105, heightMm: 148, bindingType: 'bound',     spread: true,  paper: '#ffffff', desc: '定页 · 单/双页' },
  { id: 'a5',          name: 'A5',       en: 'A5 Notebook',        widthMm: 148, heightMm: 210, bindingType: 'bound',     spread: true,  paper: '#ffffff', desc: '定页 · 单/双页' },
];

// 向后兼容：为每个 preset 提供 w/h 别名（旧代码读 j.w / j.h）
const JOURNALS = NOTEBOOK_PRESETS.map(p => ({ ...p, w: p.widthMm, h: p.heightMm }));

// 打印纸尺寸(mm)
const PAPERS = [
  { id: '6inch', name: '6 寸相纸', en: '4R', w: 152, h: 102, desc: '最常用 · 4R 相纸' },
  { id: '8inch', name: '8 寸相纸', en: '6R', w: 203, h: 152, desc: '大尺寸 · 6R 相纸' },
  { id: 'a4',    name: 'A4',      en: 'A4', w: 210, h: 297, desc: '普通打印纸' },
  { id: 'a5',    name: 'A5',      en: 'A5', w: 148, h: 210, desc: '小幅打印纸' },
];

// 示例照片（内置渐变缩略，模拟上传）——用 SVG data-uri，无需外部资源
function samplePhoto(i) {
  const palettes = [
    ['#ffd3a5', '#fd6585'],
    ['#a1c4fd', '#c2e9fb'],
    ['#d4fc79', '#96e6a1'],
    ['#fbc2eb', '#a6c1ee'],
    ['#ffecd2', '#fcb69f'],
    ['#84fab0', '#8fd3f4'],
    ['#e0c3fc', '#8ec5fc'],
    ['#f6d365', '#fda085'],
  ];
  const [a, b] = palettes[i % palettes.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="320">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/>
    </linearGradient></defs>
    <rect width="400" height="320" fill="url(#g)"/>
    <circle cx="${80 + (i * 37) % 240}" cy="${90 + (i * 53) % 140}" r="46" fill="rgba(255,255,255,.35)"/>
    <circle cx="${300 - (i * 29) % 200}" cy="${220 - (i * 41) % 120}" r="30" fill="rgba(255,255,255,.25)"/>
  </svg>`;
  // base64 编码，避免引号 / # 破坏 CSS url()
  return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
}
