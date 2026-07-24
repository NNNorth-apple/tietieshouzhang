/* ============================================================
 * 贴贴 · app.js  —  路由 + 6 页面渲染 + 拖拽缩放 + 自动拼版
 * ============================================================ */

// ---------- 全局状态 ----------
const state = {
  journal: null,          // 当前选中手帐 obj
  basket: [],             // 待打印列表 [{id, src, wmm, hmm, qty}]
  paper: null,            // 当前打印纸 obj
  layoutMode: 'compact',  // compact | grid
  exportFmt: 'jpg',
  spreadMode: 'single',   // single(单页) | double(双页跨页)
  // 预览页临时对象
  editing: [],            // 当前手帐里的照片对象
  photoSeq: 0,
};

const views = document.getElementById('views');
const tabbar = document.getElementById('tabbar');

// ---------- 工具 ----------
const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const round1 = v => Math.round(v * 10) / 10;

function toast(msg) {
  let t = $('#toast');
  if (!t) { t = el('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('show'), 1700);
}

// 二次确认弹窗
function confirmDialog(title, message, onOk, okText = '删除', cancelText = '取消') {
  const m = el('div', 'sheet-modal show');
  m.innerHTML = `
    <div class="mask"></div>
    <div class="body">
      <h3>${title}</h3>
      <p class="sub">${message}</p>
      <div class="panel-actions">
        <button class="btn btn-ghost" data-x>${cancelText}</button>
        <button class="btn btn-danger" data-ok>${okText}</button>
      </div>
    </div>`;
  document.body.appendChild(m);
  const close = () => m.remove();
  $('.mask', m).onclick = close;
  m.querySelector('[data-x]').onclick = close;
  m.querySelector('[data-ok]').onclick = () => { close(); onOk && onOk(); };
}

function updateBadge() {
  const badge = $('#basketBadge');
  const n = state.basket.reduce((s, p) => s + p.qty, 0);
  if (badge) { if (n > 0) { badge.hidden = false; badge.textContent = n; } else badge.hidden = true; }
  // 预览页打印篮入口计数
  const cnt = document.getElementById('basketCnt');
  if (cnt) { cnt.textContent = n; cnt.style.display = n > 0 ? '' : 'none'; }
}

// SVG 图标
const IC = {
  back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`,
  unlock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7-1.5"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
  add: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>`,
  photo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="M21 16l-5-5-8 8"/></svg>`,
  basket: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h16l-1.2 10.2a2 2 0 0 1-2 1.8H7.2a2 2 0 0 1-2-1.8L4 8z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/></svg>`,
  warn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
  refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>`,
  rotate: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4h5v5"/><path d="M20 9a8 8 0 1 0 .5 4"/></svg>`,
  crop: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M2 6h14a2 2 0 0 1 2 2v14"/></svg>`,
  export: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>`,
};

// ---------- 手帐缩略 SVG（与预览页同一套视觉语言：修长环、穿纸、短横线、软阴影） ----------
function journalThumb(j, maxH = 108) {
  const ratio = j.w / j.h;
  const h = maxH, w = h * ratio;
  const rings = j.rings || 6;
  const isLoose = j.bindingType === 'looseleaf';
  // 暖白纸 + 软阴影 + 微叠页
  const shadow = `<filter id="sh${j.id}" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#3a3a44" flood-opacity="0.16"/></filter>`;
  // 短横线（左右内缩、中性淡灰）
  const ruleX1 = isLoose ? w*0.26 : w*0.16, ruleX2 = w*0.88;
  const rulesN = 7;
  const rulesSvg = Array.from({length: rulesN}).map((_,i)=>{
    const y = h*0.16 + i*(h*0.68)/(rulesN-1);
    return `<line x1="${ruleX1}" y1="${y}" x2="${ruleX2}" y2="${y}" stroke="#c4c4cc" stroke-width="1" opacity=".5"/>`;
  }).join('');
  // 纸张矩形
  const pageX = isLoose ? 8 : 1;
  const pageRect = `<rect x="${pageX}" y="1" width="${w-pageX-1}" height="${h-2}" rx="5" fill="${j.paper}" stroke="#eaeaef" stroke-width="1" filter="url(#sh${j.id})"/>`;
  let ringsSvg = '';
  if (isLoose) {
    // 修长金属环，中心落在纸左缘(pageX)，一半在外、一半在内
    for (let i = 0; i < rings; i++) {
      const cy = (h / (rings + 1)) * (i + 1);
      ringsSvg += `
        <rect x="${pageX-9}" y="${cy-3}" width="18" height="6" rx="3" fill="url(#ringGrad)" stroke="#9ca1a9" stroke-width=".6"/>
        <line x1="${pageX-6}" y1="${cy-1}" x2="${pageX+5}" y2="${cy-1}" stroke="rgba(255,255,255,.8)" stroke-width=".8"/>`;
    }
    // 纸左缘遮挡条（环内侧）
    ringsSvg += `<rect x="${pageX}" y="1" width="6" height="${h-2}" fill="url(#edgeShade)"/>`;
  }
  const defs = `<defs>${shadow}
    <linearGradient id="ringGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/><stop offset=".34" stop-color="#e9ebef"/>
      <stop offset=".62" stop-color="#c3c7cd"/><stop offset="1" stop-color="#9ca1a9"/></linearGradient>
    <linearGradient id="edgeShade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="rgba(70,70,80,.13)"/><stop offset="1" stop-color="rgba(70,70,80,0)"/></linearGradient>
  </defs>`;
  const inner = `${defs}${pageRect}${rulesSvg}${ringsSvg}`;
  return `<svg viewBox="-10 -4 ${w+20} ${h+10}" width="${w+20}" height="${h+10}">${inner}</svg>`;
}

/* ============================================================
 *  路由
 * ============================================================ */
const routes = {};
let current = null;

function nav(name, opts) {
  if (routes[name]) {
    views.innerHTML = '';
    const node = routes[name](opts || {});
    views.appendChild(node);
    current = name;
    // tabbar 高亮
    const map = { journals: 'journals', preview: 'journals', custom: 'journals',
                  basket: 'basket', paper: 'paper', layout: 'paper', export: 'paper' };
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.nav === map[name]));
    // 有自带底部面板的页面隐藏 tabbar，避免遮挡主按钮
    const noTab = { preview: 1, layout: 1 };
    tabbar.classList.toggle('hidden', !!noTab[name]);
    views.scrollTop = 0;
  }
}

document.querySelectorAll('.tab').forEach(t => {
  t.addEventListener('click', () => {
    const n = t.dataset.nav;
    if (n === 'basket') nav('basket');
    else if (n === 'paper') { state.basket.length ? nav('paper') : toast('先在手帐里加入照片吧'); }
    else nav('journals');
  });
});

/* ============================================================
 *  页面 1：选择我的手帐
 * ============================================================ */
routes.journals = () => {
  const v = el('div', 'view');
  const hero = el('div', 'hero');
  hero.innerHTML = `
    <span class="kicker">✦ 打印前先试贴</span>
    <h1>选择我的手帐</h1>
    <p>看看照片贴进去到底有多大</p>
    <div class="byline">by <b>@苹果小北</b></div>`;
  v.appendChild(hero);

  const grid = el('div', 'jgrid');
  JOURNALS.forEach(j => {
    const c = el('div', 'jcard');
    c.innerHTML = `
      <div class="thumb">${journalThumb(j)}</div>
      <div class="jname">${j.name}</div>
      <div class="jsize">${j.w} × ${j.h} mm</div>
      <div class="jdesc">${j.desc}</div>`;
    c.onclick = () => { state.journal = j; state.spreadMode = 'single'; nav('preview'); };
    grid.appendChild(c);
  });
  // 自定义
  const cc = el('div', 'jcard custom');
  cc.innerHTML = `<div class="plus">＋</div><div class="jname">自定义尺寸</div><div class="jdesc">输入你的本子宽高</div>`;
  cc.onclick = openCustomJournal;
  grid.appendChild(cc);

  v.appendChild(grid);
  return v;
};

function openCustomJournal() {
  const m = el('div', 'sheet-modal show');
  m.innerHTML = `
    <div class="mask"></div>
    <div class="body">
      <h3>自定义手帐尺寸</h3>
      <p class="sub">输入本子内页宽高（毫米）并选择装订类型</p>
      <div class="size-field" style="margin-bottom:14px"><label>手帐名称</label>
        <div class="inp"><input id="cjName" type="text" value="我的手帐" style="font-size:15px;font-weight:600"></div></div>
      <div class="size-inputs">
        <div class="size-field"><label>宽度</label><div class="inp"><input id="cjw" type="number" value="120"><span class="unit">mm</span></div></div>
        <div class="size-field"><label>高度</label><div class="inp"><input id="cjh" type="number" value="180"><span class="unit">mm</span></div></div>
      </div>
      <label style="display:block;font-size:11px;color:var(--ink-3);font-weight:600;margin:16px 0 7px">装订类型</label>
      <div class="seg binding-seg" id="cjBind">
        <button data-bind="looseleaf">活页（带环）</button>
        <button data-bind="bound" class="on">定页（无环）</button>
      </div>
      <div class="panel-actions" style="margin-top:18px">
        <button class="btn btn-ghost" id="cjCancel">取消</button>
        <button class="btn btn-primary" id="cjOk">${IC.check}创建</button>
      </div>
    </div>`;
  document.body.appendChild(m);
  let bindType = 'bound';
  m.querySelectorAll('#cjBind [data-bind]').forEach(b => b.onclick = () => {
    bindType = b.dataset.bind;
    m.querySelectorAll('#cjBind [data-bind]').forEach(x => x.classList.toggle('on', x === b));
  });
  const close = () => m.remove();
  $('.mask', m).onclick = close;
  $('#cjCancel', m).onclick = close;
  $('#cjOk', m).onclick = () => {
    const w = clamp(+$('#cjw', m).value || 120, 30, 300);
    const h = clamp(+$('#cjh', m).value || 180, 30, 400);
    const name = ($('#cjName', m).value || '').trim() || '自定义';
    // 自定义手帐也写入同一套模型字段（widthMm/heightMm/bindingType）
    state.journal = {
      id: 'custom', name, en: 'Custom',
      widthMm: w, heightMm: h, w, h,
      bindingType: bindType, rings: 6, spread: true,
      paper: '#fffefb', desc: (bindType === 'looseleaf' ? '活页' : '定页') + ' · 自定义尺寸',
    };
    // 保存本次自定义配置（供后续复用/读取）
    state.customJournal = { ...state.journal };
    state.spreadMode = 'single';
    close(); nav('preview');
  };
}

/* ============================================================
 *  页面 2：虚拟手帐尺寸预览（核心）
 * ============================================================ */
routes.preview = () => {
  const j = state.journal;
  const v = el('div', 'view no-tab');

  // 顶栏（spread 手帐显示 单页/双页 切换 + 打印篮入口）
  const top = el('div', 'topbar');
  const spreadToggle = j.spread ? `
    <div class="spread-toggle" id="spreadToggle">
      <button data-sp="single" class="${state.spreadMode==='single'?'on':''}">单页</button>
      <button data-sp="double" class="${state.spreadMode==='double'?'on':''}">双页</button>
    </div>` : '';
  top.innerHTML = `<button class="back">${IC.back}</button>
    <div class="ttl"><b>${j.name}</b><small>在手帐里试贴照片</small></div>
    <div class="spacer"></div>${spreadToggle}
    <button class="basket-entry" id="basketEntry" title="打印篮">${IC.basket}<em class="cnt" id="basketCnt">0</em></button>`;
  $('.back', top).onclick = () => nav('journals');
  v.appendChild(top);

  // 舞台
  const stage = el('div', 'stage');
  stage.id = 'previewStage';
  v.appendChild(stage);

  // 底部控制面板（尺寸区默认收起）
  const panel = el('div', 'editor-panel');
  panel.innerHTML = `
    <div class="panel-grip"></div>
    <div class="size-collapsed" id="sizeCollapsed">
      <span class="sc-val" id="scVal">选中照片调整尺寸</span>
      <span class="sc-lock" id="scLock">${IC.lock}</span>
      <span class="sc-caret">‹</span>
    </div>
    <div class="size-expand" id="sizeExpand" hidden>
      <div class="size-inputs">
        <div class="size-field"><label>宽度</label><div class="inp"><input id="inW" type="number" step="1" value="42"><span class="unit">mm</span></div></div>
        <button class="lock-btn on" id="lockBtn" title="锁定比例">${IC.lock}</button>
        <div class="size-field"><label>高度</label><div class="inp"><input id="inH" type="number" step="1" value="35"><span class="unit">mm</span></div></div>
      </div>
    </div>
    <div class="panel-actions">
      <button class="btn btn-ghost" id="addMore">${IC.add}继续添加</button>
      <button class="btn btn-primary" id="confirmSize" disabled>${IC.basket}加入打印篮</button>
    </div>
    <input type="file" accept="image/*" multiple class="file-input" id="fileInput">`;
  v.appendChild(panel);

  // 状态：初始化预览
  state.editing = [];
  state.photoSeq = 0;
  // 绑定单/双页切换
  const spEl = $('#spreadToggle', top);
  if (spEl) {
    spEl.querySelectorAll('[data-sp]').forEach(b => {
      b.onclick = () => {
        if (state.spreadMode === b.dataset.sp) return;
        state.spreadMode = b.dataset.sp;
        nav('preview'); // 重建预览（画布尺寸/中缝随之变化）
      };
    });
  }
  requestAnimationFrame(() => initPreview(stage, panel, j));
  return v;
};

// 预览页核心逻辑
function initPreview(stage, panel, j) {
  // 双页模式：手帐宽度翻倍（左右两页），中间有装订缝；单页：就是标注尺寸，无缝
  const isDouble = j.spread && state.spreadMode === 'double';
  const dispW = isDouble ? j.w * 2 : j.w;   // 真实内页显示总宽(mm)
  const dispH = j.h;                         // 真实内页高(mm)

  // ⭐ 关键：page-area 严格按真实内页 mm 比例，屏幕只决定整体缩放倍数。
  // 活页环只由 bindingType 决定（与尺寸、名称无关），属于独立视觉层，不参与 mm 比例。
  const isLoose = j.bindingType === 'looseleaf';
  const gutterMM = isLoose ? 10 : 0;         // 活页左侧预留装订空间(mm)，仅视觉、不计入内页
  const pad = 46;
  const availW = stage.clientWidth - pad * 2;
  const availH = stage.clientHeight - pad * 2;
  // 缩放同时满足：内页(dispW) + 装订槽(gutter) 不超宽，内页高不超高
  const scale = Math.min(availW / (dispW + gutterMM), availH / dispH);   // px per mm（内页与外壳同一 scale）
  const pw = dispW * scale, ph = dispH * scale;   // 内页像素尺寸（真实比例）
  stage._mmScale = scale;
  stage._dispW = dispW;

  // notebook-shell：外壳（含装订槽），只负责容纳内页 + 装订视觉
  const shell = el('div', 'notebook-shell');
  shell.style.width = (pw + gutterMM * scale) + 'px';
  shell.style.height = ph + 'px';
  shell.style.paddingLeft = (gutterMM * scale) + 'px';   // 左侧留出装订槽
  shell.style.setProperty('--gutter', (gutterMM * scale) + 'px');

  // page-area：真实内页区域（照片定位 & mm 换算全部基于它）
  const pageArea = el('div', 'page-area');
  pageArea.style.width = pw + 'px';
  pageArea.style.height = ph + 'px';

  const stack = el('div', 'sheet-stack');
  stack.style.position = 'absolute'; stack.style.inset = '0';
  pageArea.appendChild(stack);

  const page = el('div', 'page');
  page.style.position = 'absolute'; page.style.inset = '0';
  page.style.background = j.paper;
  page.innerHTML = `<div class="rule"></div>`;
  pageArea.appendChild(page);

  shell.appendChild(pageArea);

  // binder-rings：独立视觉层（恢复 v1.0 样式），跨在内页左缘，绝不影响内页比例；不再显示独立圆孔
  if (isLoose) {
    const rings = el('div', 'binder-rings');
    const n = j.rings || 6;
    for (let i = 0; i < n; i++) rings.appendChild(el('div', 'ring'));
    shell.appendChild(rings);
  } else if (isDouble) {
    // 定页本双页才画中缝（TN 松紧带 / 装订缝），加在内页层
    pageArea.appendChild(el('div', j.id && j.id.startsWith('tn') ? 'tn-band' : 'spine'));
  }
  // 定页单页：无环无缝

  stage.appendChild(shell);
  stage._journal = shell;
  stage._page = page;

  // 空态提示
  const hint = el('div', 'stage-hint', `${IC.photo}<span>点「继续添加」上传照片，拖动/缩放试贴</span>`);
  stage.appendChild(hint);
  stage._hint = hint;

  // ---- 绑定面板交互 ----
  const fileInput = $('#fileInput', panel);
  const inW = $('#inW', panel), inH = $('#inH', panel);
  const lockBtn = $('#lockBtn', panel);
  let ratioLock = true;

  $('#addMore', panel).onclick = () => fileInput.click();
  fileInput.onchange = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    // 多图批量导入：逐张读取，失败不影响其他；显示 loading
    const imgs = files.filter(f => f.type.startsWith('image/'));
    if (!imgs.length) { toast('未选到图片文件'); return; }
    if (imgs.length > 1) toast(`正在导入 ${imgs.length} 张照片…`);
    let ok = 0, fail = 0, doneCount = 0;
    imgs.forEach((f) => {
      const reader = new FileReader();
      reader.onload = ev => {
        addPhoto(stage, ev.target.result);
        ok++; doneCount++;
        if (doneCount === imgs.length && imgs.length > 1) toast(`已导入 ${ok} 张${fail ? `，${fail} 张失败` : ''}`);
      };
      reader.onerror = () => {
        fail++; doneCount++;
        if (doneCount === imgs.length && imgs.length > 1) toast(`已导入 ${ok} 张${fail ? `，${fail} 张失败` : ''}`);
      };
      reader.readAsDataURL(f);
    });
    fileInput.value = '';
  };

  lockBtn.onclick = () => {
    ratioLock = !ratioLock;
    lockBtn.classList.toggle('on', ratioLock);
    lockBtn.innerHTML = ratioLock ? IC.lock : IC.unlock;
  };
  stage._getLock = () => ratioLock;

  // 手动输入尺寸
  const applyInput = (changed) => {
    const sel = stage._sel;
    if (!sel) return;
    const { maxW, maxH } = photoMaxMM(stage);
    let wmm = clamp(+inW.value || 1, PHOTO_MIN_MM, maxW);
    let hmm = clamp(+inH.value || 1, PHOTO_MIN_MM, maxH);
    if (ratioLock && sel._ratio) {
      if (changed === 'w') hmm = round1(wmm / sel._ratio);
      else wmm = round1(hmm * sel._ratio);
      // 二次限幅，保证锁比例时也不超框
      if (wmm > maxW) { wmm = maxW; hmm = round1(wmm / sel._ratio); }
      if (hmm > maxH) { hmm = maxH; wmm = round1(hmm * sel._ratio); }
      inW.value = round1(wmm); inH.value = round1(hmm);
    }
    setPhotoSize(stage, sel, wmm, hmm);
  };
  inW.addEventListener('input', () => applyInput('w'));
  inH.addEventListener('input', () => applyInput('h'));
  stage._inW = inW; stage._inH = inH;

  $('#confirmSize', panel).onclick = () => {
    const sel = stage._sel;
    if (!sel) { toast('先选中一张照片'); return; }
    addToBasketWithFly(stage, sel);
  };

  // 底部尺寸区：点击收起行 → 展开详细输入
const sizeCollapsed = $('#sizeCollapsed', panel);
  const sizeExpand = $('#sizeExpand', panel);
  if (sizeCollapsed) sizeCollapsed.onclick = () => {
    const willShow = sizeExpand.hasAttribute('hidden');
    if (willShow) sizeExpand.removeAttribute('hidden'); else sizeExpand.setAttribute('hidden', '');
    sizeCollapsed.classList.toggle('open', willShow);
  };

  // 打印篮入口：打开 Bottom Sheet（不跳页）
  $('#basketEntry').onclick = () => openBasketSheet(stage);

  // 点击空白取消选中
  stage.addEventListener('pointerdown', (e) => {
    if (e.target === stage || e.target === journal || e.target === page || e.target.classList.contains('rule')) {
      selectPhoto(stage, null);
    }
  });

  // 不再自动放示例照片：新页面保持为空，仅显示空态引导
}

// 照片尺寸限幅（mm）：最大不超过当前手帐可操作区域，最小保证可选中
const PHOTO_MIN_MM = 15;
function photoMaxMM(stage) {
  const j = state.journal;
  const dispW = stage._dispW || j.w;
  return { maxW: dispW, maxH: j.h };   // 不得超过页面本身（可操作范围）
}

// 添加照片对象
function addPhoto(stage, src, isSample) {
  const j = state.journal;
  const scale = stage._mmScale;
  const { maxW, maxH } = photoMaxMM(stage);
  const img = new Image();
  img.onload = () => {
    const natRatio = img.width / img.height;
    // 默认 42mm 宽（横图），并限制在页面可操作范围内
    let wmm = Math.min(42, maxW * 0.9);
    let hmm = round1(wmm / natRatio);
    if (hmm > maxH * 0.9) { hmm = round1(maxH * 0.55); wmm = round1(hmm * natRatio); }
    wmm = round1(clamp(wmm, PHOTO_MIN_MM, maxW));
    hmm = round1(clamp(hmm, PHOTO_MIN_MM, maxH));

    const obj = el('div', 'photo-obj sel');
    obj._src = src; obj._ratio = natRatio; obj._rot = 0;
    obj.innerHTML = `
      <img src="${src}" alt="">
      <div class="frame"></div>
      <div class="handle"></div>
      <div class="dim-w">${wmm} mm</div>
      <div class="dim-h">${hmm} mm</div>
      <div class="quick-actions">
        <button class="qa" data-qa="rotate" title="旋转90°">${IC.rotate}</button>
        <button class="qa" data-qa="crop" title="裁切">${IC.crop}</button>
        <button class="qa danger" data-qa="del" title="删除">${IC.trash}</button>
      </div>`;
    // 居中放置 + 多图途错开（避免完全重叠）
    const pw = (stage._dispW || j.w) * scale, ph = j.h * scale;
    obj._wmm = wmm; obj._hmm = hmm;
    obj.style.width = wmm * scale + 'px';
    obj.style.height = hmm * scale + 'px';
    const off = (state.editing.length % 6) * 10;
    obj._x = clamp((pw - wmm * scale) / 2 + off, 0, Math.max(0, pw - wmm * scale));
    obj._y = clamp((ph - hmm * scale) / 2 + off, 0, Math.max(0, ph - hmm * scale));
    obj.style.left = obj._x + 'px';
    obj.style.top = obj._y + 'px';

    stage._page.appendChild(obj);
    state.editing.push(obj);
    bindPhotoGestures(stage, obj);
    bindQuickActions(stage, obj);
    selectPhoto(stage, obj);
    if (stage._hint) stage._hint.style.display = 'none';
    const cs = $('#confirmSize'); if (cs) cs.disabled = false;
  };
  img.onerror = () => { toast('某张照片加载失败'); };
  img.src = src;
}

function setPhotoSize(stage, obj, wmm, hmm) {
  const scale = stage._mmScale;
  obj._wmm = wmm; obj._hmm = hmm;
  obj.style.width = wmm * scale + 'px';
  obj.style.height = hmm * scale + 'px';
  $('.dim-w', obj).textContent = round1(wmm) + ' mm';
  $('.dim-h', obj).textContent = round1(hmm) + ' mm';
  syncSizeBar(stage);
}

// 同步底部收起的尺寸行
function syncSizeBar(stage) {
  const sel = stage._sel;
  const scVal = $('#scVal');
  if (!scVal) return;
  if (sel) scVal.textContent = `${round1(sel._wmm)} × ${round1(sel._hmm)} mm`;
  else scVal.textContent = '选中照片调整尺寸';
}

// 绑定照片框附近的快捷操作（旋转 / 裁切 / 删除）
function bindQuickActions(stage, obj) {
  obj.querySelectorAll('.quick-actions .qa').forEach(btn => {
    btn.addEventListener('pointerdown', e => { e.stopPropagation(); });
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const act = btn.dataset.qa;
      if (act === 'rotate') rotatePhoto90(stage, obj);
      else if (act === 'crop') openCropModal(stage, obj);
      else if (act === 'del') deletePhotoObj(stage, obj);
    });
  });
}

// 旋转 90°：把旋转烘入新图像（像素级），宽高交换。
// 这样后续打印篮/拼版/导出都把它当普通图，方向天然一致（不依赖下游 rot 标记）。
function rotatePhoto90(stage, obj) {
  selectPhoto(stage, obj);
  const src = obj._src;
  const img = new Image();
  img.onload = () => {
    // 把图顺时针转 90°写入新 canvas
    const cv = document.createElement('canvas');
    cv.width = img.height; cv.height = img.width;
    const ctx = cv.getContext('2d');
    ctx.translate(cv.width / 2, cv.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    const newSrc = cv.toDataURL('image/png');
    obj._src = newSrc;
    $('img', obj).src = newSrc;
    // 图本身已转，回到普通充满，比例 = 新图比例
    obj._ratio = img.height / img.width;
    const imgEl = $('img', obj);
    imgEl.style.transform = ''; imgEl.style.width = '100%'; imgEl.style.height = '100%';
    imgEl.style.left = '0'; imgEl.style.top = '0'; imgEl.style.position = '';
    // 尺寸宽高交换，并限幅
    const { maxW, maxH } = photoMaxMM(stage);
    let nw = obj._hmm, nh = obj._wmm;
    if (nw > maxW) { const k = maxW / nw; nw = maxW; nh = round1(nh * k); }
    if (nh > maxH) { const k = maxH / nh; nh = maxH; nw = round1(nw * k); }
    setPhotoSize(stage, obj, round1(nw), round1(nh));
    if (stage._inW) { stage._inW.value = round1(nw); stage._inH.value = round1(nh); }
    // 若已在打印篮，同步新图 + 交换后尺寸
    if (obj._basketId) {
      const b = state.basket.find(x => x.id === obj._basketId);
      if (b) { b.wmm = round1(nw); b.hmm = round1(nh); b.src = newSrc; state._pages = null; }
    }
  };
  img.src = src;
}

// 删除照片对象（快捷；二次确认；同步清理打印篮/拼版）
function deletePhotoObj(stage, obj) {
  selectPhoto(stage, obj);
  const inBasket = obj._basketId && state.basket.some(b => b.id === obj._basketId);
  const msg = inBasket ? '这张照片已加入打印篮，删除将同时从打印篮与拼版中移除。确定删除？' : '确定删除这张照片？';
  confirmDialog('删除照片', msg, () => {
    if (obj._basketId) {
      const i = state.basket.findIndex(b => b.id === obj._basketId);
      if (i >= 0) state.basket.splice(i, 1);
      state._pages = null;
    }
    const idx = state.editing.indexOf(obj);
    if (idx >= 0) state.editing.splice(idx, 1);
    obj.remove();
    stage._sel = null;
    updateBadge();
    if (state.editing.length) selectPhoto(stage, state.editing[state.editing.length - 1]);
    else {
      const cs = $('#confirmSize'); if (cs) cs.disabled = true;
      if (stage._hint) stage._hint.style.display = '';
      syncSizeBar(stage);
    }
    toast('已删除');
  });
}

// 加入打印篮 + 飞入动画（仅移除当前这一张，其他照片不动）
function addToBasketWithFly(stage, sel) {
  // 1) 先更新数据（已链接则更新，否则新增，避免重复）
  const existing = sel._basketId && state.basket.find(b => b.id === sel._basketId);
  if (existing) {
    existing.wmm = round1(sel._wmm); existing.hmm = round1(sel._hmm); existing.src = sel._src;
  } else {
    const bid = 'p' + Date.now() + Math.random().toString(36).slice(2, 5);
    sel._basketId = bid;
    state.basket.push({ id: bid, src: sel._src, wmm: round1(sel._wmm), hmm: round1(sel._hmm), qty: 1 });
  }

  // 2) 飞入动画：克隆一个飞行体，从照片位置飞向打印篮入口
  const entry = document.getElementById('basketEntry');
  const from = sel.getBoundingClientRect();
  const to = entry ? entry.getBoundingClientRect() : { left: window.innerWidth - 40, top: 40, width: 30, height: 30 };
  const flyer = document.createElement('div');
  flyer.className = 'fly-photo';
  flyer.style.cssText = `position:fixed;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;
    background-image:url("${sel._src}");background-size:cover;background-position:center;border-radius:4px;border:2px solid #fff;
    box-shadow:0 6px 16px rgba(0,0,0,.3);z-index:9999;pointer-events:none;transition:all .45s cubic-bezier(.5,.0,.7,.4);`;
  document.body.appendChild(flyer);

  // 3) 当前照片从画布移除（不重排其他）
  const idx = state.editing.indexOf(sel);
  if (idx >= 0) state.editing.splice(idx, 1);
  sel.remove();
  stage._sel = null;

  // 下一帧启动飞行
  requestAnimationFrame(() => {
    const tx = to.left + to.width / 2 - to.width * 0.15;
    const ty = to.top + to.height / 2;
    flyer.style.left = tx + 'px';
    flyer.style.top = ty + 'px';
    flyer.style.width = '24px'; flyer.style.height = '24px';
    flyer.style.opacity = '0.2';
  });
  setTimeout(() => {
    flyer.remove();
    updateBadge();                    // 4) 数量 +1（动画结束后更新）
    if (entry) { entry.classList.remove('pulse'); void entry.offsetWidth; entry.classList.add('pulse'); }
    // 5) 选中态收尾：不自动选其他照片
    if (!state.editing.length) {
      const cs = document.getElementById('confirmSize'); if (cs) cs.disabled = true;
      if (stage._hint) stage._hint.style.display = '';
    }
    syncSizeBar(stage);
  }, 470);
}

// 打印篮 Bottom Sheet（不跳页）
function openBasketSheet(stage) {
  const existing = document.getElementById('basketSheet');
  if (existing) existing.remove();
  const m = el('div', 'sheet-modal show');
  m.id = 'basketSheet';
  const close = () => m.remove();

  // ⭐ 壳只建一次（入场动画仅此时播一次）：mask + body + head + list 容器 + cta
  m.innerHTML = `
    <div class="mask"></div>
    <div class="body sheet-body">
      <div class="panel-grip"></div>
      <div class="bs-head"><h3>打印篮</h3><small id="bsSummary"></small></div>
      <div class="bs-list" id="bsList"></div>
      <button class="btn btn-primary bs-cta" id="startLayout">${IC.arrow}开始拼版</button>
    </div>`;
  $('.mask', m).onclick = close;
  const listEl = $('#bsList', m);
  const summaryEl = $('#bsSummary', m);
  const startBtn = $('#startLayout', m);
  startBtn.onclick = () => { close(); if (!state.basket.length) { toast('打印篮是空的'); return; } nav('paper'); };

  // 仅更新顶部/底部汇总（不动列表/容器/遮罩）
  function updateSummary() {
    const items = state.basket;
    const total = items.reduce((s, p) => s + p.qty, 0);
    summaryEl.textContent = `共 ${items.length} 种 · ${total} 张`;
    startBtn.disabled = !items.length;
    if (!items.length && !listEl.querySelector('.bs-empty')) renderList();
  }

  // 创建单行（仅在打开/删除/结构变化时用）
  function makeRow(p) {
    const row = el('div', 'bs-item');
    row.dataset.id = p.id;
    row.innerHTML = `
      <div class="bs-thumb" style="background-image:url(&quot;${p.src}&quot;)"></div>
      <div class="bs-info">
        <div class="bs-size">${round1(p.wmm)} × ${round1(p.hmm)} mm</div>
        <div class="qty">
          <button data-dec>−</button><span class="qnum">×${p.qty}</span><button data-inc>＋</button>
        </div>
      </div>
      <div class="bs-ops">
        <button class="bs-op" data-edit>重新编辑</button>
        <button class="bs-op del" data-del title="删除">${IC.trash}</button>
      </div>`;
    const qnum = $('.qnum', row);
    const bump = () => { qnum.textContent = '×' + p.qty; qnum.classList.remove('bump'); void qnum.offsetWidth; qnum.classList.add('bump'); };
    // ⭐ 数量 +/-：只改当前行数字 + 汇总，不重建任何容器
    $('[data-inc]', row).onclick = () => { p.qty++; state._pages = null; bump(); updateSummary(); updateBadge(); };
    $('[data-dec]', row).onclick = () => { if (p.qty > 1) { p.qty--; state._pages = null; bump(); updateSummary(); updateBadge(); } };
    // 删除：局部移除该行 DOM，不重建其他、不重播动画
    $('[data-del]', row).onclick = () => {
      const i = state.basket.findIndex(b => b.id === p.id);
      if (i >= 0) state.basket.splice(i, 1);
      state._pages = null;
      state.editing.forEach(o => { if (o._basketId === p.id) o._basketId = null; });
      row.style.transition = 'opacity .2s, transform .2s';
      row.style.opacity = '0'; row.style.transform = 'translateX(20px)';
      setTimeout(() => { row.remove(); updateSummary(); }, 200);
      updateBadge();
    };
    $('[data-edit]', row).onclick = () => {
      const i = state.basket.findIndex(b => b.id === p.id);
      if (i >= 0) state.basket.splice(i, 1);
      state._pages = null;
      updateBadge();
      close();
      let existObj = state.editing.find(o => o._basketId === p.id);
      if (existObj) { existObj._basketId = null; selectPhoto(stage, existObj); }
      else reAddPhotoFromBasket(stage, p);
    };
    return row;
  }

  // 全量渲染列表（仅打开时一次；空态切换时一次）
  function renderList() {
    listEl.innerHTML = '';
    if (!state.basket.length) {
      listEl.innerHTML = `<div class="bs-empty">${IC.basket}<p>打印篮还是空的<br>在手帐里调好尺寸后加入</p></div>`;
      return;
    }
    state.basket.forEach(p => listEl.appendChild(makeRow(p)));
  }

  document.body.appendChild(m);
  renderList();
  updateSummary();
}

// 重新编辑：把打印篮里的图重新放回画布（保留实际尺寸）
function reAddPhotoFromBasket(stage, p) {
  const j = state.journal;
  const scale = stage._mmScale;
  const img = new Image();
  img.onload = () => {
    const natRatio = p.wmm / p.hmm;
    const obj = el('div', 'photo-obj sel');
    obj._src = p.src; obj._ratio = natRatio; obj._rot = 0; obj._basketId = null;
    obj.innerHTML = `
      <img src="${p.src}" alt="">
      <div class="frame"></div>
      <div class="handle"></div>
      <div class="dim-w">${round1(p.wmm)} mm</div>
      <div class="dim-h">${round1(p.hmm)} mm</div>
      <div class="quick-actions">
        <button class="qa" data-qa="rotate" title="旋转90°">${IC.rotate}</button>
        <button class="qa" data-qa="crop" title="裁切">${IC.crop}</button>
        <button class="qa danger" data-qa="del" title="删除">${IC.trash}</button>
      </div>`;
    const pw = (stage._dispW || j.w) * scale, ph = j.h * scale;
    obj._wmm = round1(p.wmm); obj._hmm = round1(p.hmm);
    obj.style.width = p.wmm * scale + 'px';
    obj.style.height = p.hmm * scale + 'px';
    obj._x = clamp((pw - p.wmm * scale) / 2, 0, Math.max(0, pw - p.wmm * scale));
    obj._y = clamp((ph - p.hmm * scale) / 2, 0, Math.max(0, ph - p.hmm * scale));
    obj.style.left = obj._x + 'px'; obj.style.top = obj._y + 'px';
    stage._page.appendChild(obj);
    state.editing.push(obj);
    bindPhotoGestures(stage, obj);
    bindQuickActions(stage, obj);
    selectPhoto(stage, obj);
    if (stage._hint) stage._hint.style.display = 'none';
    const cs = document.getElementById('confirmSize'); if (cs) cs.disabled = false;
    toast('已放回手帐，可继续调整');
  };
  img.src = p.src;
}

// 照片裁切（简洁）：仅改内部构图，不改实际打印尺寸
function openCropModal(stage, obj) {
  selectPhoto(stage, obj);
  const m = el('div', 'sheet-modal show');
  m.id = 'cropModal';
  m.innerHTML = `
    <div class="mask"></div>
    <div class="body">
      <h3>裁切照片</h3>
      <p class="sub">拖动图片、缩放、拖裁切框四角/四边自由构图 · 比例由你决定</p>
      <div class="crop-stage" id="cropStage">
        <img id="cropImg" src="${obj._src}" draggable="false">
        <div class="crop-overlay" id="cropOverlay"></div>
        <div class="crop-box" id="cropBox">
          <span class="ch ch-nw" data-h="nw"></span><span class="ch ch-ne" data-h="ne"></span>
          <span class="ch ch-sw" data-h="sw"></span><span class="ch ch-se" data-h="se"></span>
          <span class="ce ce-n" data-h="n"></span><span class="ce ce-s" data-h="s"></span>
          <span class="ce ce-w" data-h="w"></span><span class="ce ce-e" data-h="e"></span>
        </div>
      </div>
      <div class="crop-zoom"><span>缩放</span><input type="range" id="cropZoom" min="0.3" max="3" step="0.01" value="1"></div>
      <div class="panel-actions">
        <button class="btn btn-ghost" id="cropCancel">取消</button>
        <button class="btn btn-primary" id="cropOk">${IC.check}完成</button>
      </div>
    </div>`;
  document.body.appendChild(m);
  const close = () => m.remove();
  $('.mask', m).onclick = close;
  $('#cropCancel', m).onclick = close;

  const cs = $('#cropStage', m);
  const cimg = $('#cropImg', m);
  const box = $('#cropBox', m);
  const overlay = $('#cropOverlay', m);
  // 舞台尺寸（固定）
  const SW = 320, SH = 300;
  cs.style.width = SW + 'px'; cs.style.height = SH + 'px';

  // 图片状态（自由拖动 + 缩放）
  let img = { x: 0, y: 0, baseW: SW, baseH: SH, zoom: 1, natRatio: 1 };
  // 裁切框状态（自由大小/位置，相对舞台）
  let cb = { x: 0, y: 0, w: 0, h: 0 };

  cimg.onload = () => {
    img.natRatio = cimg.naturalWidth / cimg.naturalHeight;
    // 初始：图按 contain 放入舞台
    if (img.natRatio > SW / SH) { img.baseW = SW; img.baseH = SW / img.natRatio; }
    else { img.baseH = SH; img.baseW = SH * img.natRatio; }
    img.zoom = 1;
    img.x = (SW - img.baseW) / 2; img.y = (SH - img.baseH) / 2;
    layoutImg();
    // 裁切框初始 = 图片当前可见区域的 82%，居中
    const iw = img.baseW * img.zoom, ih = img.baseH * img.zoom;
    cb.w = Math.min(iw, SW) * 0.82; cb.h = Math.min(ih, SH) * 0.82;
    cb.x = (SW - cb.w) / 2; cb.y = (SH - cb.h) / 2;
    layoutBox();
  };
  if (cimg.complete && cimg.naturalWidth) cimg.onload();

  function layoutImg() {
    const w = img.baseW * img.zoom, h = img.baseH * img.zoom;
    cimg.style.width = w + 'px'; cimg.style.height = h + 'px';
    cimg.style.left = img.x + 'px'; cimg.style.top = img.y + 'px';
  }
  function layoutBox() {
    box.style.left = cb.x + 'px'; box.style.top = cb.y + 'px';
    box.style.width = cb.w + 'px'; box.style.height = cb.h + 'px';
    // 遮罩：用大阴影挖洞
    overlay.style.boxShadow = `0 0 0 2000px rgba(30,25,20,.55)`;
    overlay.style.left = cb.x + 'px'; overlay.style.top = cb.y + 'px';
    overlay.style.width = cb.w + 'px'; overlay.style.height = cb.h + 'px';
  }

  // ---- 缩放 ----
  $('#cropZoom', m).oninput = e => {
    const nz = +e.target.value;
    // 以舞台中心为锚缩放
    const cx = SW / 2, cy = SH / 2;
    const k = nz / img.zoom;
    img.x = cx - (cx - img.x) * k; img.y = cy - (cy - img.y) * k;
    img.zoom = nz; layoutImg();
  };

  // ---- 拖动图片（在舞台空白或图上拖）----
  let dragImg = null;
  cs.addEventListener('pointerdown', e => {
    if (e.target.classList.contains('ch') || e.target.classList.contains('ce') || e.target === box) return;
    e.preventDefault(); cs.setPointerCapture(e.pointerId);
    dragImg = { x: e.clientX, y: e.clientY, ox: img.x, oy: img.y };
  });
  cs.addEventListener('pointermove', e => {
    if (!dragImg) return;
    img.x = dragImg.ox + (e.clientX - dragImg.x);
    img.y = dragImg.oy + (e.clientY - dragImg.y);
    layoutImg();
  });
  const endDragImg = () => dragImg = null;
  cs.addEventListener('pointerup', endDragImg); cs.addEventListener('pointercancel', endDragImg);

  // ---- 拖动裁切框本体（移位）----
  let dragBox = null;
  box.addEventListener('pointerdown', e => {
    if (e.target.dataset.h) return; // 手柄交给手柄逻辑
    e.preventDefault(); e.stopPropagation(); box.setPointerCapture(e.pointerId);
    dragBox = { x: e.clientX, y: e.clientY, ox: cb.x, oy: cb.y };
  });
  box.addEventListener('pointermove', e => {
    if (!dragBox) return;
    cb.x = clamp(dragBox.ox + (e.clientX - dragBox.x), 0, SW - cb.w);
    cb.y = clamp(dragBox.oy + (e.clientY - dragBox.y), 0, SH - cb.h);
    layoutBox();
  });
  const endDragBox = () => dragBox = null;
  box.addEventListener('pointerup', endDragBox); box.addEventListener('pointercancel', endDragBox);

  // ---- 拖动手柄自由调大小（四角四边，无比例约束）----
  const MIN = 40;
  box.querySelectorAll('[data-h]').forEach(hd => {
    hd.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); hd.setPointerCapture(e.pointerId);
      const dir = hd.dataset.h;
      const start = { mx: e.clientX, my: e.clientY, x: cb.x, y: cb.y, w: cb.w, h: cb.h };
      const onMove = ev => {
        const dx = ev.clientX - start.mx, dy = ev.clientY - start.my;
        let { x, y, w, h } = start;
        if (dir.includes('e')) w = clamp(start.w + dx, MIN, SW - start.x);
        if (dir.includes('s')) h = clamp(start.h + dy, MIN, SH - start.y);
        if (dir.includes('w')) { const nw = clamp(start.w - dx, MIN, start.x + start.w); x = start.x + start.w - nw; w = nw; }
        if (dir.includes('n')) { const nh = clamp(start.h - dy, MIN, start.y + start.h); y = start.y + start.h - nh; h = nh; }
        cb = { x, y, w, h }; layoutBox();
      };
      const onUp = () => { hd.removeEventListener('pointermove', onMove); hd.removeEventListener('pointerup', onUp); };
      hd.addEventListener('pointermove', onMove); hd.addEventListener('pointerup', onUp);
    });
  });

  // ---- 完成：按裁切框区域烘图，新比例 = 框比例 ----
  $('#cropOk', m).onclick = () => {
    const iw = img.baseW * img.zoom, ih = img.baseH * img.zoom;
    // 裁切框相对图片的区域 → 映射到原图像素
    let sx = (cb.x - img.x) / iw * cimg.naturalWidth;
    let sy = (cb.y - img.y) / ih * cimg.naturalHeight;
    let sw = cb.w / iw * cimg.naturalWidth;
    let sh = cb.h / ih * cimg.naturalHeight;
    // 限制在图像内（框可能超出图边，超出部分补白避免拉伸）
    const OW = Math.max(1, Math.round(sw)), OH = Math.max(1, Math.round(sh));
    const out = document.createElement('canvas');
    out.width = OW; out.height = OH;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, OW, OH);
    ctx.drawImage(cimg, sx, sy, sw, sh, 0, 0, OW, OH);
    const newSrc = out.toDataURL('image/png');
    const newRatio = cb.w / cb.h;   // 新比例 = 裁切框比例

    // 更新照片：保留当前宽 mm，高 mm 按新比例重算（比例=裁切，尺寸=后续调）
    obj._src = newSrc; obj._ratio = newRatio;
    $('img', obj).src = newSrc;
    $('img', obj).style.cssText = '';   // 清除旧的旋转/尺寸 transform，回到 100% 充满
    const keepW = obj._wmm;
    let newH = round1(keepW / newRatio);
    // 限幅：高不超页面
    const { maxW, maxH } = photoMaxMM(stage);
    let newW = keepW;
    if (newH > maxH) { newH = maxH; newW = round1(newH * newRatio); }
    if (newW > maxW) { newW = maxW; newH = round1(newW / newRatio); }
    setPhotoSize(stage, obj, round1(newW), round1(newH));
    if (stage._inW) { stage._inW.value = round1(newW); stage._inH.value = round1(newH); }
    // 同步打印篮
    if (obj._basketId) { const b = state.basket.find(x => x.id === obj._basketId); if (b) { b.src = newSrc; b.wmm = round1(newW); b.hmm = round1(newH); state._pages = null; } }
    close();
    toast('裁切完成');
  };
}

function selectPhoto(stage, obj) {
  state.editing.forEach(o => o.classList.remove('sel'));
  stage._sel = obj;
  if (obj) {
    obj.classList.add('sel');
    stage._page.appendChild(obj); // 置顶
    if (stage._inW) { stage._inW.value = round1(obj._wmm); stage._inH.value = round1(obj._hmm); }
  }
  syncSizeBar(stage);
}

// 拖拽 + 缩放（单指拖动、手柄缩放、双指捏合）
function bindPhotoGestures(stage, obj) {
  const scale = stage._mmScale;
  const j = state.journal;
  const handle = $('.handle', obj);

  // ---- 拖动 ----
  let drag = null;
  obj.addEventListener('pointerdown', (e) => {
    if (e.target === handle) return;
    e.stopPropagation();
    selectPhoto(stage, obj);
    obj.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, ox: obj._x, oy: obj._y };
    obj.style.cursor = 'grabbing';
  });
  obj.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const pw = (stage._dispW || j.w) * scale, ph = j.h * scale;
    const ow = obj._wmm * scale, oh = obj._hmm * scale;
    // 限制在页面内（至少完整可见、不跑出可操作区）
    obj._x = clamp(drag.ox + (e.clientX - drag.x), 0, Math.max(0, pw - ow));
    obj._y = clamp(drag.oy + (e.clientY - drag.y), 0, Math.max(0, ph - oh));
    obj.style.left = obj._x + 'px';
    obj.style.top = obj._y + 'px';
  });
  const endDrag = () => { drag = null; obj.style.cursor = 'grab'; };
  obj.addEventListener('pointerup', endDrag);
  obj.addEventListener('pointercancel', endDrag);

  // ---- 手柄缩放 ----
  let rs = null;
  handle.addEventListener('pointerdown', (e) => {
    e.stopPropagation(); e.preventDefault();
    selectPhoto(stage, obj);
    handle.setPointerCapture(e.pointerId);
    rs = { x: e.clientX, y: e.clientY, w: obj._wmm, h: obj._hmm };
  });
  handle.addEventListener('pointermove', (e) => {
    if (!rs) return;
    const dxmm = (e.clientX - rs.x) / scale;
    const lock = stage._getLock();
    const { maxW, maxH } = photoMaxMM(stage);
    let wmm = clamp(rs.w + dxmm, PHOTO_MIN_MM, maxW);
    let hmm;
    if (lock) {
      hmm = round1(wmm / obj._ratio);
      if (hmm > maxH) { hmm = maxH; wmm = round1(hmm * obj._ratio); }
      else if (hmm < PHOTO_MIN_MM) { hmm = PHOTO_MIN_MM; wmm = round1(hmm * obj._ratio); }
    } else {
      const dymm = (e.clientY - rs.y) / scale; hmm = clamp(rs.h + dymm, PHOTO_MIN_MM, maxH);
    }
    setPhotoSize(stage, obj, round1(wmm), round1(hmm));
    if (stage._inW) { stage._inW.value = round1(wmm); stage._inH.value = round1(hmm); }
  });
  const endRs = () => rs = null;
  handle.addEventListener('pointerup', endRs);
  handle.addEventListener('pointercancel', endRs);

  // ---- 双指捏合缩放 ----
  const pts = new Map();
  let pinch = null;
  obj.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, e); });
  obj.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, e);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (!pinch) { pinch = { dist, w: obj._wmm, h: obj._hmm }; drag = null; }
      else {
        const f = dist / pinch.dist;
        const { maxW, maxH } = photoMaxMM(stage);
        let wmm = clamp(pinch.w * f, PHOTO_MIN_MM, maxW);
        let hmm = round1(wmm / obj._ratio);
        if (hmm > maxH) { hmm = maxH; wmm = round1(hmm * obj._ratio); }
        else if (hmm < PHOTO_MIN_MM) { hmm = PHOTO_MIN_MM; wmm = round1(hmm * obj._ratio); }
        setPhotoSize(stage, obj, round1(wmm), hmm);
        if (stage._inW) { stage._inW.value = round1(wmm); stage._inH.value = round1(hmm); }
      }
    }
  });
  const clearPt = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; };
  obj.addEventListener('pointerup', clearPt);
  obj.addEventListener('pointercancel', clearPt);
}

/* ============================================================
 *  页面 3：待打印照片
 * ============================================================ */
routes.basket = () => {
  const v = el('div', 'view');
  const top = el('div', 'topbar');
  top.innerHTML = `<div class="ttl" style="padding-left:4px"><b>打印篮</b><small>确认每张照片的实际尺寸</small></div>`;
  v.appendChild(top);

  if (state.basket.length === 0) {
    const em = el('div', 'empty');
    em.innerHTML = `${IC.basket}<b>打印篮还是空的</b><p>去手帐里试贴照片，确定尺寸后加进来</p>
      <button class="btn btn-primary" style="flex:none;padding:13px 24px;margin-top:6px">${IC.add}去选手帐</button>`;
    $('.btn', em).onclick = () => nav('journals');
    v.appendChild(em);
    return v;
  }

  const wrap = el('div', 'list-wrap');
  state.basket.forEach((p, idx) => {
    const c = el('div', 'pcard');
    c.innerHTML = `
      <div class="pthumb"></div>
      <div class="pinfo">
        <div class="psize">${round1(p.wmm)} × ${round1(p.hmm)} mm</div>
        <div class="pmeta">实际打印尺寸 · <a data-edit>重新试贴</a></div>
        <div class="qty">
          <button data-dec>−</button><span>×${p.qty}</span><button data-inc>＋</button>
        </div>
      </div>
      <button class="del" title="删除">${IC.trash}</button>`;
    $('.pthumb', c).style.backgroundImage = `url("${p.src}")`;
    $('[data-inc]', c).onclick = () => { p.qty++; render(); };
    $('[data-dec]', c).onclick = () => { if (p.qty > 1) { p.qty--; render(); } };
    $('[data-edit]', c).onclick = () => { toast('可在手帐预览页重新试贴'); nav('journals'); };
    $('.del', c).onclick = () => { state.basket.splice(idx, 1); render(); };
    wrap.appendChild(c);
    function render() { updateBadge(); nav('basket'); }
  });
  v.appendChild(wrap);

  const cta = el('div', 'sticky-cta');
  const totalPhotos = state.basket.reduce((s, p) => s + p.qty, 0);
  cta.innerHTML = `
    <div class="summary-line"><span>共 <b>${state.basket.length}</b> 种照片 · <b>${totalPhotos}</b> 张</span><span>下一步选打印纸</span></div>
    <button class="btn btn-primary">${IC.arrow}开始拼版</button>`;
  $('.btn', cta).onclick = () => nav('paper');
  v.appendChild(cta);
  return v;
};

/* ============================================================
 *  页面 4：选择打印纸
 * ============================================================ */
routes.paper = () => {
  const v = el('div', 'view');
  const top = el('div', 'topbar');
  top.innerHTML = `<button class="back">${IC.back}</button>
    <div class="ttl"><b>选择打印纸</b><small>照片将自动拼到这张纸上</small></div>`;
  $('.back', top).onclick = () => nav('basket');
  v.appendChild(top);

  const list = el('div', 'paper-list');
  const maxThumb = 74;
  PAPERS.forEach(p => {
    const ratio = p.w / p.h;
    let tw, th;
    if (ratio >= 1) { tw = maxThumb; th = maxThumb / ratio; }
    else { th = maxThumb; tw = maxThumb * ratio; }
    const c = el('div', 'paper-card' + (state.paper && state.paper.id === p.id ? ' sel' : ''));
    c.innerHTML = `
      <div class="paper-preview"><div class="sheet" style="width:${tw}px;height:${th}px"><small>${p.en}</small></div></div>
      <div class="paper-info">
        <b>${p.name}</b><span class="en">${p.en}</span>
        <p>${p.desc}</p>
        <div class="mm">${p.w} × ${p.h} mm</div>
      </div>
      <div class="radio"></div>`;
    c.onclick = () => { state.paper = p; nav('paper'); setTimeout(() => nav('layout'), 180); };
    list.appendChild(c);
  });
  // 自定义
  const cc = el('div', 'paper-card');
  cc.innerHTML = `
    <div class="paper-preview"><div class="sheet" style="width:56px;height:74px;display:grid;place-items:center;border:1.5px dashed #ddd;box-shadow:none"><span style="font-size:22px;color:#c8795a">＋</span></div></div>
    <div class="paper-info"><b>自定义尺寸</b><p>输入打印纸宽高</p></div>
    <div class="radio"></div>`;
  cc.onclick = openCustomPaper;
  list.appendChild(cc);

  v.appendChild(list);
  return v;
};

function openCustomPaper() {
  const m = el('div', 'sheet-modal show');
  m.innerHTML = `
    <div class="mask"></div>
    <div class="body">
      <h3>自定义打印纸</h3>
      <p class="sub">输入打印纸宽高（毫米）</p>
      <div class="size-inputs">
        <div class="size-field"><label>宽度</label><div class="inp"><input id="cpw" type="number" value="200"><span class="unit">mm</span></div></div>
        <div class="size-field"><label>高度</label><div class="inp"><input id="cph" type="number" value="300"><span class="unit">mm</span></div></div>
      </div>
      <div class="panel-actions">
        <button class="btn btn-ghost" id="cpCancel">取消</button>
        <button class="btn btn-primary" id="cpOk">${IC.check}确定</button>
      </div>
    </div>`;
  document.body.appendChild(m);
  const close = () => m.remove();
  $('.mask', m).onclick = close;
  $('#cpCancel', m).onclick = close;
  $('#cpOk', m).onclick = () => {
    const w = clamp(+$('#cpw', m).value || 200, 50, 500);
    const h = clamp(+$('#cph', m).value || 300, 50, 500);
    state.paper = { id: 'custom', name: '自定义纸', en: 'Custom', w, h, desc: '自定义尺寸' };
    close(); nav('layout');
  };
}

/* ============================================================
 *  页面 5：自动拼版
 * ============================================================ */
// 展开 basket 成单张列表（含 qty）
function expandItems() {
  const items = [];
  state.basket.forEach(p => {
    for (let i = 0; i < p.qty; i++) items.push({ src: p.src, wmm: p.wmm, hmm: p.hmm, itemId: p.id + '_' + i });
  });
  return items;
}

// 拼版算法：多页 skyline / 货架混合装箱，支持旋转 90° + 自动分页
// 返回 pages: [ { items:[{x,y,w,h,rot,src,itemId}], usedArea } , ... ]
// 核心原则：绝不丢照片、绝不改变用户确定的实际尺寸(wmm/hmm)，只改位置/朝向
function packLayout(items, paper, mode, gap = 3, margin = 5) {
  const PW = paper.w - margin * 2;   // 可用宽
  const PH = paper.h - margin * 2;   // 可用高

  // 排序：紧凑模式按高度降序（skyline 装箱对高度降序效果最好）；整齐模式保持原序
  let list = items.map((it, i) => ({ ...it, _i: i }));
  if (mode === 'compact') {
    list.sort((a, b) => (Math.max(b.wmm, b.hmm) - Math.max(a.wmm, a.hmm)) || (b.wmm * b.hmm - a.wmm * a.hmm));
  }

  const pages = [];
  // 为单张照片寻找一个可放位置（在某一页的 skyline 上）
  function tryPlaceOnPage(page, it) {
    const orients = [{ w: it.wmm, h: it.hmm, rot: false }];
    // 紧凑模式允许旋转 90°以更好利用空间
    if (mode === 'compact' && Math.abs(it.wmm - it.hmm) > 0.01) {
      orients.push({ w: it.hmm, h: it.wmm, rot: true });
    }
    let best = null;
    for (const o of orients) {
      if (o.w > PW + 0.01 || o.h > PH + 0.01) continue; // 连空白纸都放不下这个朝向
      const pos = findPosition(page.skyline, o.w, o.h, PW, PH, gap);
      if (pos) {
        // best-fit：选 y 最小（尽量填平），次选 x 最小
        if (!best || pos.y < best.y - 0.01 || (Math.abs(pos.y - best.y) < 0.01 && pos.x < best.x)) {
          best = { x: pos.x, y: pos.y, w: o.w, h: o.h, rot: o.rot };
        }
      }
    }
    if (!best) return false;
    placeOnSkyline(page.skyline, best.x, best.y, best.w, best.h, gap, PW);
    page.items.push({
      x: margin + best.x, y: margin + best.y, w: best.w, h: best.h,
      rot: best.rot, src: it.src, wmm: it.wmm, hmm: it.hmm, itemId: it.itemId,
    });
    return true;
  }

  for (const it of list) {
    // 尺寸本身超过整张可用纸（两个朝向都装不下）：单独放一页并标警（不丢）
    const fitsNormal = it.wmm <= PW + 0.01 && it.hmm <= PH + 0.01;
    const fitsRot = it.hmm <= PW + 0.01 && it.wmm <= PH + 0.01;
    if (!fitsNormal && !fitsRot) {
      pages.push({ items: [{ x: margin, y: margin, w: Math.min(it.wmm, PW), h: Math.min(it.hmm, PH),
        rot: false, src: it.src, wmm: it.wmm, hmm: it.hmm, itemId: it.itemId, tooBig: true }],
        skyline: [{ x: 0, y: PH }] });
      continue;
    }
    // 依次尝试现有页面；都放不下就新建一页
    let placed = false;
    for (const page of pages) {
      if (page._full) continue;
      if (tryPlaceOnPage(page, it)) { placed = true; break; }
    }
    if (!placed) {
      const page = { items: [], skyline: [{ x: 0, y: 0 }] };
      pages.push(page);
      if (!tryPlaceOnPage(page, it)) {
        // 理论上新页一定放得下（前面已判 fits），兵底兵：强放左上
        page.items.push({ x: margin, y: margin, w: it.wmm, h: it.hmm, rot: false,
          src: it.src, wmm: it.wmm, hmm: it.hmm, itemId: it.itemId });
      }
    }
  }

  // 统计每页利用率
  pages.forEach(p => {
    p.usedArea = p.items.reduce((s, it) => s + it.w * it.h, 0);
    delete p.skyline; delete p._full;
  });
  return pages;
}

// ---- skyline 装箱辅助 ----
// skyline: 按 x 升序的地平线段 [{x, y}]，y = 该处已占高度
function findPosition(skyline, w, h, PW, PH, gap) {
  let best = null;
  for (let i = 0; i < skyline.length; i++) {
    const x = skyline[i].x;
    if (x + w > PW + 0.01) break;
    // 该宽度区间内的最高 y
    let y = 0;
    for (let k = i; k < skyline.length; k++) {
      if (skyline[k].x >= x + w - 0.01) break;
      y = Math.max(y, skyline[k].y);
    }
    if (y + h > PH + 0.01) continue;
    if (!best || y < best.y - 0.01 || (Math.abs(y - best.y) < 0.01 && x < best.x)) {
      best = { x, y };
    }
  }
  return best;
}

function placeOnSkyline(skyline, x, y, w, h, gap, PW) {
  const top = y + h + gap;   // 预留裁切间距
  const x1 = x, x2 = x + w + gap;
  // 移除被覆盖的段，插入新顶部段
  const next = [];
  let insertedRight = false;
  for (const seg of skyline) {
    if (seg.x + 0.001 < x1) { next.push(seg); }
  }
  next.push({ x: x1, y: top });
  // 右侧恢复原高度
  let rightY = 0;
  for (const seg of skyline) { if (seg.x <= x2 + 0.001) rightY = seg.y; }
  if (x2 < PW + 0.01) next.push({ x: x2, y: rightY });
  // 保留 x2 右侧原有段
  for (const seg of skyline) { if (seg.x > x2 + 0.001) next.push(seg); }
  // 去重排序 + 合并同高相邻段
  next.sort((a, b) => a.x - b.x);
  const merged = [];
  for (const seg of next) {
    if (merged.length && Math.abs(merged[merged.length - 1].y - seg.y) < 0.01) continue;
    if (merged.length && Math.abs(merged[merged.length - 1].x - seg.x) < 0.01) { merged[merged.length - 1] = seg; continue; }
    merged.push({ ...seg });
  }
  skyline.length = 0;
  merged.forEach(s => skyline.push(s));
}

routes.layout = () => {
  const v = el('div', 'view no-tab');
  const top = el('div', 'topbar');
  top.innerHTML = `<button class="back">${IC.back}</button>
    <div class="ttl"><b>自动拼版</b><small>${state.paper.name} · ${state.paper.w}×${state.paper.h}mm</small></div>`;
  $('.back', top).onclick = () => nav('paper');
  v.appendChild(top);

  // 排列方式切换
  const tb = el('div', 'layout-toolbar');
  tb.innerHTML = `<div class="seg">
      <button data-mode="compact" class="${state.layoutMode==='compact'?'on':''}">智能紧凑</button>
      <button data-mode="grid" class="${state.layoutMode==='grid'?'on':''}">整齐排列</button>
    </div>`;
  v.appendChild(tb);

  // 利用率条 + 张数汇总
  const util = el('div', 'util-bar');
  util.innerHTML = `<span class="util-label">当前纸利用率</span>
    <div class="util-track"><div class="util-fill" id="utilFill" style="width:0%"></div></div>
    <span class="util-val" id="utilVal">0%</span>`;
  v.appendChild(util);

  const note = el('div', 'layout-note', '拖动照片微调位置 · 双击照片旋转90° · 已保留5mm安全边距与3mm裁切间距');
  v.appendChild(note);

  const stage = el('div', 'layout-stage');
  stage.id = 'layoutStage';
  v.appendChild(stage);

  // 分页器（圆点 + 上/下一张）
  const pager = el('div', 'pager');
  pager.id = 'pager';
  v.appendChild(pager);

  // 底部操作
  const cta = el('div', 'editor-panel');
  cta.style.borderRadius = '22px 22px 0 0';
  cta.innerHTML = `<div class="panel-actions">
      <button class="btn btn-ghost" id="reflow" title="恢复默认排版">${IC.refresh}</button>
      <button class="btn btn-primary" id="toExport">${IC.arrow}导出打印</button>
    </div>`;
  $('#toExport', cta).onclick = () => nav('export');
  $('#reflow', cta).onclick = () => { rebuildPages(); state._curPage = clamp(state._curPage||0, 0, (state._pages.length-1)); drawLayout(stage); toast('已恢复自动排版'); };
  v.appendChild(cta);

  tb.querySelectorAll('[data-mode]').forEach(b => {
    b.onclick = () => {
      state.layoutMode = b.dataset.mode;
      tb.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('on', x === b));
      rebuildPages(); state._curPage = 0; drawLayout(stage);
    };
  });

  // 初始生成分页
  rebuildPages();
  state._curPage = 0;
  requestAnimationFrame(() => drawLayout(stage));
  return v;
};

// 重建分页数据（自动拼版）——写入 state._pages
function rebuildPages() {
  const items = expandItems();
  state._pages = packLayout(items, state.paper, state.layoutMode);
  if (state._pages.length === 0) state._pages = [{ items: [], usedArea: 0 }];
}

// 渲染当前页
function drawLayout(stage) {
  const paper = state.paper;
  const pages = state._pages || [];
  const cur = clamp(state._curPage || 0, 0, Math.max(0, pages.length - 1));
  state._curPage = cur;
  const page = pages[cur] || { items: [] };

  // 计算画布显示尺寸
  const pad = 20;
  const availW = stage.clientWidth - pad * 2;
  const availH = stage.clientHeight - pad * 2;
  const scale = Math.min(availW / paper.w, availH / paper.h);
  const cw = paper.w * scale, ch = paper.h * scale;

  stage.innerHTML = '';
  const canvas = el('div', 'canvas-paper');
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
  stage._scale = scale;
  stage._canvas = canvas;

  // 安全边距框
  const margin = 5;
  const ml = el('div', 'margin-line');
  ml.style.left = margin * scale + 'px'; ml.style.top = margin * scale + 'px';
  ml.style.right = margin * scale + 'px'; ml.style.bottom = margin * scale + 'px';
  canvas.appendChild(ml);

  let usedArea = 0;
  page.items.forEach((pl) => {
    const d = el('div', 'placed');
    d.style.left = pl.x * scale + 'px';
    d.style.top = pl.y * scale + 'px';
    d.style.width = pl.w * scale + 'px';
    d.style.height = pl.h * scale + 'px';
    d.innerHTML = placedImgHTML(pl, scale) + `<div class="cut"></div>`;
    if (pl.tooBig) d.classList.add('overflow');
    canvas.appendChild(d);
    pl._dom = d;
    bindLayoutDrag(d, pl, scale, canvas, paper, page);
    usedArea += pl.w * pl.h;
  });

  stage.appendChild(canvas);

  // 利用率
  const rate = Math.min(100, Math.round(usedArea / (paper.w * paper.h) * 100));
  const uf = $('#utilFill'), uv = $('#utilVal');
  if (uf) { setTimeout(() => { uf.style.width = rate + '%'; }, 50); uv.textContent = rate + '%'; }

  // 更新标题副标 + 分页器
  const sub = document.querySelector('.topbar .ttl small');
  if (sub) sub.textContent = `${paper.name} · 第 ${cur + 1}/${pages.length} 张`;
  renderPager(stage);
}

function renderPager(stage) {
  const pager = $('#pager');
  if (!pager) return;
  const pages = state._pages || [];
  const cur = state._curPage || 0;
  if (pages.length <= 1) { pager.innerHTML = ''; pager.style.display = 'none'; return; }
  pager.style.display = 'flex';
  const dots = pages.map((_, i) => `<span class="dot ${i === cur ? 'on' : ''}" data-p="${i}"></span>`).join('');
  pager.innerHTML = `
    <button class="pg-arrow" data-pg="prev" ${cur === 0 ? 'disabled' : ''}>‹</button>
    <div class="pg-info"><b>${cur + 1}</b> / ${pages.length}</div>
    <div class="pg-dots">${dots}</div>
    <button class="pg-arrow" data-pg="next" ${cur === pages.length - 1 ? 'disabled' : ''}>›</button>`;
  $('[data-pg="prev"]', pager).onclick = () => { if (state._curPage > 0) { state._curPage--; drawLayout(stage); } };
  $('[data-pg="next"]', pager).onclick = () => { if (state._curPage < pages.length - 1) { state._curPage++; drawLayout(stage); } };
  pager.querySelectorAll('.dot').forEach(dt => dt.onclick = () => { state._curPage = +dt.dataset.p; drawLayout(stage); });
}

// 已拼版照片的内部 <img>：旋转时整张图跟着转 90°（不用 background cover 避免二次裁切）
function placedImgHTML(pl, scale) {
  const boxW = pl.w * scale, boxH = pl.h * scale;
  if (!pl.rot) {
    // 未旋转：img 填满盒（尺寸与照片实际比例一致，不会变形/裁切）
    return `<img class="pimg" src="${pl.src}" style="width:${boxW}px;height:${boxH}px">`;
  }
  // 旋转 90°：img 本身宽高 = 旋转前尺寸（=盒的高×宽），再整体 rotate 90°填满盒
  // 盒宽boxW对应原图高、盒高boxH对应原图宽；img 未转前尺寸为 boxH(宽)×boxW(高)
  return `<img class="pimg rot" src="${pl.src}" style="width:${boxH}px;height:${boxW}px;
    left:50%;top:50%;transform:translate(-50%,-50%) rotate(90deg)">`;
}

function overlapsOthers(page, self, x, y, w, h, gap = 0) {
  for (const o of page.items) {
    if (o === self) continue;
    if (x < o.x + o.w + gap && x + w + gap > o.x && y < o.y + o.h + gap && y + h + gap > o.y) return true;
  }
  return false;
}

function bindLayoutDrag(d, pl, scale, canvas, paper, page) {
  const margin = 5;
  const minX = margin, minY = margin;
  const maxX = () => paper.w - margin - pl.w;
  const maxY = () => paper.h - margin - pl.h;
  let drag = null;

  d.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    d.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, ox: pl.x, oy: pl.y, moved: false };
    d.style.cursor = 'grabbing'; d.style.zIndex = 10;
  });
  d.addEventListener('pointermove', (e) => {
    if (!drag) return;
    let nx = clamp(drag.ox + (e.clientX - drag.x) / scale, minX, Math.max(minX, maxX()));
    let ny = clamp(drag.oy + (e.clientY - drag.y) / scale, minY, Math.max(minY, maxY()));
    if (Math.abs(nx - drag.ox) > 0.3 || Math.abs(ny - drag.oy) > 0.3) drag.moved = true;
    pl._tmpX = nx; pl._tmpY = ny;
    d.style.left = nx * scale + 'px'; d.style.top = ny * scale + 'px';
    // 非法位置（重叠）高亮提示
    d.classList.toggle('invalid', overlapsOthers(page, pl, nx, ny, pl.w, pl.h, 0));
  });
  const end = () => {
    if (!drag) return;
    d.classList.remove('invalid');
    const nx = pl._tmpX != null ? pl._tmpX : pl.x;
    const ny = pl._tmpY != null ? pl._tmpY : pl.y;
    if (overlapsOthers(page, pl, nx, ny, pl.w, pl.h, 0)) {
      // 非法：回弹
      d.style.left = pl.x * scale + 'px'; d.style.top = pl.y * scale + 'px';
      toast('位置重叠，已回弹');
    } else {
      pl.x = clamp(nx, minX, Math.max(minX, maxX()));
      pl.y = clamp(ny, minY, Math.max(minY, maxY()));
    }
    pl._tmpX = pl._tmpY = null;
    drag = null; d.style.cursor = 'grab'; d.style.zIndex = '';
  };
  d.addEventListener('pointerup', end);
  d.addEventListener('pointercancel', end);

  // 双击旋转 90°（旋转后重叠/越界则不执行）
  d.addEventListener('dblclick', (e) => { e.preventDefault(); rotatePlaced(pl, page, paper, scale); });
}

// 旋转已拼版照片 90°（交换 w/h，保持中心；非法则回退）
function rotatePlaced(pl, page, paper, scale) {
  const margin = 5;
  const cx = pl.x + pl.w / 2, cy = pl.y + pl.h / 2;
  const nw = pl.h, nh = pl.w;
  let nx = cx - nw / 2, ny = cy - nh / 2;
  nx = clamp(nx, margin, paper.w - margin - nw);
  ny = clamp(ny, margin, paper.h - margin - nh);
  if (nw > paper.w - margin * 2 + 0.01 || nh > paper.h - margin * 2 + 0.01 ||
      overlapsOthers(page, pl, nx, ny, nw, nh, 0)) {
    toast('旋转后会超出或重叠，已取消');
    return;
  }
  pl.w = nw; pl.h = nh; pl.x = nx; pl.y = ny; pl.rot = !pl.rot;
  const d = pl._dom;
  if (d) {
    d.style.left = nx * scale + 'px'; d.style.top = ny * scale + 'px';
    d.style.width = nw * scale + 'px'; d.style.height = nh * scale + 'px';
  }
}

/* ============================================================
 *  页面 6：导出
 * ============================================================ */
routes.export = () => {
  const v = el('div', 'view');
  const top = el('div', 'topbar');
  top.innerHTML = `<button class="back">${IC.back}</button>
    <div class="ttl"><b>导出打印文件</b><small>按实际尺寸导出</small></div>`;
  $('.back', top).onclick = () => nav('layout');
  v.appendChild(top);

  const wrap = el('div', 'export-wrap');
  const paper = state.paper;
  const pages = state._pages || [];

  // 每页迷你预览
  const maxW = 150, maxH = 190;
  const ratio = paper.w / paper.h;
  let mw, mh;
  if (paper.w / maxW > paper.h / maxH) { mw = maxW; mh = maxW / ratio; }
  else { mh = maxH; mw = maxH * ratio; }
  const s = mw / paper.w;

  let totalPhotos = 0;
  const grid = el('div', 'export-pages');
  pages.forEach((page, pi) => {
    let miniItems = '';
    page.items.forEach(pl => {
      totalPhotos++;
      const bw = pl.w * s, bh = pl.h * s;
      const imgStyle = pl.rot
        ? `width:${bh}px;height:${bw}px;left:50%;top:50%;transform:translate(-50%,-50%) rotate(90deg)`
        : `width:${bw}px;height:${bh}px;left:0;top:0`;
      miniItems += `<div style="position:absolute;left:${pl.x*s}px;top:${pl.y*s}px;width:${bw}px;height:${bh}px;
        overflow:hidden;border:1px solid #fff;border-radius:1px;box-shadow:0 1px 2px rgba(0,0,0,.15)">
        <img src="${pl.src}" style="position:absolute;object-fit:cover;${imgStyle}"></div>`;
    });
    const cell = el('div', 'export-page-cell');
    cell.innerHTML = `<div class="mini-paper" style="width:${mw}px;height:${mh}px">${miniItems}</div>
      <div class="pg-tag">第 ${pi + 1} 张 · ${page.items.length} 张照片</div>`;
    grid.appendChild(cell);
  });

  const preview = el('div', 'export-preview');
  preview.appendChild(grid);
  const cap = el('div', 'cap');
  cap.innerHTML = `共 <b>${pages.length}</b> 张 ${paper.name} · 共排入 <b>${totalPhotos}</b> 张照片 · <b>${paper.w}×${paper.h}mm</b>`;
  preview.appendChild(cap);
  wrap.appendChild(preview);

  // 格式选择
  const fmtTitle = el('div', 'fmt-title', '选择导出格式');
  wrap.appendChild(fmtTitle);
  const fmts = [
    { id: 'jpg', ic: 'JPG', desc: '通用 · 体积小' },
    { id: 'png', ic: 'PNG', desc: '无损 · 更清晰' },
    { id: 'pdf', ic: 'PDF', desc: '多页合一' },
  ];
  const row = el('div', 'fmt-row');
  fmts.forEach(f => {
    const c = el('div', 'fmt' + (state.exportFmt === f.id ? ' sel' : ''));
    c.innerHTML = `<div class="fmt-ic">${f.ic}</div><div class="fmt-desc">${f.desc}</div>`;
    c.onclick = () => { state.exportFmt = f.id; row.querySelectorAll('.fmt').forEach(x => x.classList.remove('sel')); c.classList.add('sel'); };
    row.appendChild(c);
  });
  wrap.appendChild(row);

  const notice = el('div', 'notice');
  const multiTip = pages.length > 1
    ? `共 <b>${pages.length}</b> 张纸将全部导出（JPG/PNG 为多个文件，PDF 为一个多页文件）。`
    : '';
  notice.innerHTML = `${IC.warn}<p><b>按照实际尺寸导出。</b>${multiTip}打印时请在打印设置里选择 <b>100% / 原始尺寸</b>，关闭「适应纸张」等自动缩放，才能保证照片贴进手帐后尺寸准确。</p>`;
  wrap.appendChild(notice);

  v.appendChild(wrap);

  const cta = el('div', 'sticky-cta');
  cta.innerHTML = `<button class="btn btn-primary">${IC.export}导出打印文件</button>`;
  $('.btn', cta).onclick = () => exportFile();
  v.appendChild(cta);
  return v;
};

// 将单页拼版绘到 canvas（300dpi），返回 Promise<canvas>
function renderPageCanvas(page, paper, DPI = 300) {
  const mmToPx = mm => Math.round(mm / 25.4 * DPI);
  const cw = mmToPx(paper.w), ch = mmToPx(paper.h);
  const cv = document.createElement('canvas');
  cv.width = cw; cv.height = ch;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cw, ch);
  const items = page.items || [];
  if (items.length === 0) return Promise.resolve(cv);
  return Promise.all(items.map(pl => new Promise(res => {
    const img = new Image();
    img.onload = () => {
      const x = mmToPx(pl.x), y = mmToPx(pl.y), w = mmToPx(pl.w), h = mmToPx(pl.h);
      if (pl.rot) {
        ctx.save();
        ctx.translate(x + w / 2, y + h / 2);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(img, -h / 2, -w / 2, h, w);
        ctx.restore();
      } else {
        ctx.drawImage(img, x, y, w, h);
      }
      res();
    };
    img.onerror = () => res();
    img.src = pl.src;
  }))).then(() => cv);
}

// 导出：多页全部导出
async function exportFile() {
  const paper = state.paper;
  const pages = (state._pages || []).filter(p => p.items && p.items.length);
  if (pages.length === 0) { toast('没有可导出的照片'); return; }
  const fmt = state.exportFmt;
  toast('正在生成打印文件…');

  const canvases = [];
  for (const page of pages) canvases.push(await renderPageCanvas(page, paper));

  if (fmt === 'pdf') {
    const w = window.open('');
    if (!w) { toast('请允许弹窗以导出 PDF'); return; }
    const imgs = canvases.map(cv => `<img src="${cv.toDataURL('image/jpeg', 0.95)}">`).join('');
    w.document.write(`<html><head><title>拼版打印_${paper.name}</title>
      <style>@page{size:${paper.w}mm ${paper.h}mm;margin:0}html,body{margin:0}
      img{width:${paper.w}mm;height:${paper.h}mm;display:block;page-break-after:always}</style>
      </head><body>${imgs}
      <script>window.onload=function(){setTimeout(function(){window.print()},400)}<\/script>
      </body></html>`);
    w.document.close();
    toast(`已生成 ${pages.length} 页 PDF，请在打印对话框选“另存为 PDF”`);
  } else {
    const mime = fmt === 'png' ? 'image/png' : 'image/jpeg';
    const ext = fmt === 'png' ? 'png' : 'jpg';
    canvases.forEach((cv, i) => {
      const a = document.createElement('a');
      a.href = cv.toDataURL(mime, 0.95);
      a.download = `拼版打印_${paper.name}_${paper.w}x${paper.h}mm_第${i + 1}张.${ext}`;
      setTimeout(() => a.click(), i * 350);
    });
    toast(`已导出 ${canvases.length} 张 ${ext.toUpperCase()} · 打印请选 100% 原始尺寸`);
  }
}

/* ============================================================
 *  iOS Safari 防双击缩放（仅拦快速双击，不影响双指缩放/无障碍）
 * ============================================================ */
(function preventDoubleTapZoom() {
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    // 仅单指快速二次点击才拦（双指手势 touches>0，不影响）
    if (now - lastTouchEnd <= 300 && e.touches.length === 0) {
      e.preventDefault();
    }
    lastTouchEnd = now;
  }, { passive: false });
  // 阻止 Safari 手势放大（gesturestart）在编辑区之外的默认行为
  document.addEventListener('gesturestart', (e) => {
    // 允许在照片/画布内自定义缩放；其他区域阻止页面整体缩放
    const t = e.target;
    if (t && t.closest && (t.closest('.stage') || t.closest('.layout-stage'))) return;
    e.preventDefault();
  }, { passive: false });
})();

/* ============================================================
 *  启动
 * ============================================================ */
updateBadge();
nav('journals');
