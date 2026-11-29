/* KariyerBul — CV Stüdyosu
 * Özgeçmiş verisi (state.profile) değiştikçe CV anlık olarak güncellenir.
 * 5 şablon, vurgu rengi, bölüm seçimi, PDF (yazdırma) ve LaTeX (.tex) çıktısı.
 */
(() => {
  const PREF_KEY = 'kb_cv_prefs_v1';
  const A4_W = 794, A4_H = 1123;
  const ACCENTS = [['Mor', '#7d2ae8'], ['Turkuaz', '#08a3aa'], ['Lacivert', '#1e3a8a'], ['Bordo', '#9f1239'], ['Siyah', '#111827']];
  const TEMPLATES = {
    klasik:   { name: 'LaTeX Klasik',  accent: '#111827', page: '14mm 16mm' },
    modern:   { name: 'Modern',        accent: '#7d2ae8', page: '0' },
    minimal:  { name: 'Minimal',       accent: '#08a3aa', page: '15mm 16mm' },
    kurumsal: { name: 'Kurumsal',      accent: '#1e3a8a', page: '0' },
    akademik: { name: 'Akademik',      accent: '#111827', page: '14mm 17mm' }
  };
  const SECTIONS = [['summary', 'Özet'], ['experience', 'Deneyim'], ['education', 'Eğitim'], ['projects', 'Projeler'], ['skills', 'Yetkinlikler'], ['languages', 'Diller'], ['references', 'Referanslar'], ['colleagues', 'Birlikte çalıştıklarım']];
  const DEFAULT_PREFS = { template: 'klasik', accent: null, size: 1, sections: { summary: true, experience: true, education: true, projects: true, skills: true, languages: true, references: true, colleagues: false } };

  let prefs = loadPrefs();
  function loadPrefs() {
    try { const p = JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); return { ...DEFAULT_PREFS, ...p, sections: { ...DEFAULT_PREFS.sections, ...(p.sections || {}) } }; }
    catch { return JSON.parse(JSON.stringify(DEFAULT_PREFS)); }
  }
  function savePrefs() { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch { /* yoksay */ } }

  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = id => document.getElementById(id);

  // ---------- Veri ----------
  function data() {
    const p = (typeof state !== 'undefined' && state.profile) || {};
    const arr = k => Array.isArray(p[k]) ? p[k] : [];
    return {
      name: (p.name || '').trim(), title: (p.title || '').trim(), location: (p.location || '').trim(),
      email: (p.email || '').trim(), phone: (p.phone || '').trim(), summary: (p.summary || '').trim(),
      skills: arr('skills').filter(Boolean), exps: arr('experiences'), edu: arr('education'),
      projects: arr('projects'), langs: arr('languages'), refs: arr('references'), cols: arr('colleagues')
    };
  }
  const statusLabel = s => s === 'mezun' ? 'Mezun' : s === 'devam' ? 'Devam ediyor' : s === 'terk' ? 'Yarım bırakıldı' : (s || '');
  const expDates = x => x.start ? `${x.start} – ${x.end || 'Devam'}` : (x.end || '');
  const expMeta = x => [x.city, x.mode].filter(Boolean).join(' • ');
  function bullets(text) {
    const lines = String(text || '').split(/\n+/).map(s => s.trim().replace(/^[-•*]\s*/, '')).filter(Boolean);
    if (!lines.length) return '';
    return lines.length > 1 ? `<ul>${lines.map(l => `<li>${E(l)}</li>`).join('')}</ul>` : `<p>${E(lines[0])}</p>`;
  }
  const contactItems = d => [d.email, d.phone, d.location].filter(Boolean);
  const on = k => prefs.sections[k];

  // ---------- Ortak bölüm parçaları ----------
  const itExp = x => `<div class="cv-it"><div class="cv-row"><b>${E(x.org || x.role || 'Şirket')}</b><span>${E(expDates(x))}</span></div>
    <div class="cv-row"><span class="cv-sub">${E(x.org ? x.role : '')}</span><span class="cv-sub cv-muted">${E(expMeta(x))}</span></div>${bullets(x.detail)}</div>`;
  const itEdu = e => `<div class="cv-it"><div class="cv-row"><b>${E(e.school || 'Okul')}</b><span>${E(e.years)}</span></div>
    <div class="cv-row"><span class="cv-sub">${E([e.degree, e.field].filter(Boolean).join(' • '))}</span><span class="cv-sub cv-muted">${E([[e.city, e.district].filter(Boolean).join(' / '), statusLabel(e.status), e.gpa && 'GPA ' + e.gpa].filter(Boolean).join(' • '))}</span></div>${bullets(e.detail)}</div>`;
  const itProj = p => `<div class="cv-it"><div class="cv-row"><b>${E(p.name || 'Proje')}</b><span>${E(p.year)}</span></div>
    ${(p.type || p.tech) ? `<div class="cv-sub cv-muted">${E([p.type, p.tech].filter(Boolean).join(' • '))}</div>` : ''}${bullets(p.description)}${p.link ? `<div class="cv-muted" style="font-size:.9em">${E(p.link)}</div>` : ''}</div>`;
  const itRef = r => `<div class="cv-it"><b>${E(r.name || 'İsim')}</b>${r.title || r.company ? ` — <span class="cv-sub">${E([r.title, r.company].filter(Boolean).join(', '))}</span>` : ''}<div class="cv-muted" style="font-size:.92em">${E([r.relation, r.contact].filter(Boolean).join(' • '))}</div></div>`;
  const itCol = c => `<div class="cv-it"><b>${E(c.name || 'İsim')}</b>${c.role || c.company ? ` — <span class="cv-sub">${E([c.role, c.company].filter(Boolean).join(', '))}</span>` : ''}${c.note ? `<div class="cv-muted" style="font-size:.92em">${E(c.note)}</div>` : ''}</div>`;
  const list = (arr, fn) => arr.map(fn).join('');
  const hint = t => `<p class="cv-empty">${t}</p>`;

  // Ana sütun bölümleri (deneyim, eğitim, proje, ...) — şablona göre sıralı
  function mainSections(d, order, wrap) {
    const S = {
      summary: () => d.summary && wrap('Özet', `<p>${E(d.summary).replace(/\n/g, '<br>')}</p>`),
      experience: () => wrap('Deneyim', d.exps.length ? list(d.exps, itExp) : hint('Deneyim ekleyin.')),
      education: () => wrap('Eğitim', d.edu.length ? list(d.edu, itEdu) : hint('Eğitim bilgisi ekleyin.')),
      projects: () => d.projects.length && wrap('Projeler', list(d.projects, itProj)),
      skills: () => d.skills.length && wrap('Yetkinlikler', `<p>${d.skills.map(E).join(' • ')}</p>`),
      languages: () => d.langs.length && wrap('Diller', `<p>${d.langs.map(l => E(l.lang) + (l.level ? ` (${E(l.level)})` : '')).join(' • ')}</p>`),
      references: () => d.refs.length && wrap('Referanslar', list(d.refs, itRef)),
      colleagues: () => d.cols.length && wrap('Birlikte Çalıştıklarım', list(d.cols, itCol))
    };
    return order.filter(on).map(k => S[k]() || '').join('');
  }
  const h2wrap = (t, body) => `<section><h2>${t}</h2>${body}</section>`;
  const nameOf = d => E(d.name || 'Adınız Soyadınız');
  const ini = d => E((d.name || 'K').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toLocaleUpperCase('tr-TR'));

  // ---------- Şablonlar ----------
  const R = {
    klasik(d) {
      return `<header class="k-head"><h1>${nameOf(d)}</h1>${d.title ? `<div class="k-sub">${E(d.title)}</div>` : ''}
        <div class="k-contact">${contactItems(d).map(E).join(' &nbsp;|&nbsp; ')}</div></header>` +
        mainSections(d, ['summary', 'education', 'experience', 'projects', 'skills', 'languages', 'references', 'colleagues'], h2wrap);
    },
    akademik(d) {
      return `<div class="a-head"><div><h1>${nameOf(d)}</h1>${d.title ? `<div class="a-title">${E(d.title)}</div>` : ''}</div>
        <div class="a-contact">${contactItems(d).map(E).join('<br>')}</div></div>` +
        mainSections(d, ['summary', 'education', 'experience', 'projects', 'skills', 'languages', 'references', 'colleagues'], h2wrap);
    },
    minimal(d) {
      const sec = (t, body) => `<section class="n-sec"><h2>${t}</h2><div>${body}</div></section>`;
      return `<header><h1>${nameOf(d)}</h1>${d.title ? `<div class="n-title">${E(d.title)}</div>` : ''}
        <div class="n-contact">${contactItems(d).map(c => `<span>${E(c)}</span>`).join('')}</div></header>` +
        mainSections(d, ['summary', 'experience', 'education', 'projects', 'skills', 'languages', 'references', 'colleagues'], sec);
    },
    modern(d) {
      const side = [];
      side.push(`<div class="m-avatar">${ini(d)}</div>`);
      const cs = contactItems(d);
      if (cs.length) side.push(`<section><h2>İletişim</h2>${cs.map(c => `<p>${E(c)}</p>`).join('')}</section>`);
      if (on('skills') && d.skills.length) side.push(`<section><h2>Yetkinlikler</h2>${d.skills.map(s => `<span class="m-chip">${E(s)}</span>`).join('')}</section>`);
      if (on('languages') && d.langs.length) side.push(`<section><h2>Diller</h2>${d.langs.map(l => `<p><b>${E(l.lang)}</b>${l.level ? ' · ' + E(l.level) : ''}</p>`).join('')}</section>`);
      if (on('references') && d.refs.length) side.push(`<section><h2>Referanslar</h2>${d.refs.map(r => `<p><b>${E(r.name)}</b><br>${E([r.title, r.company].filter(Boolean).join(', '))}<br>${E(r.contact)}</p>`).join('<div style="height:.5em"></div>')}</section>`);
      const main = `<h1>${nameOf(d)}</h1>${d.title ? `<div class="m-title">${E(d.title)}</div>` : ''}` +
        mainSections(d, ['summary', 'experience', 'education', 'projects', 'colleagues'], h2wrap);
      return `<div class="m-wrap"><aside class="m-side">${side.join('')}</aside><main class="m-main">${main}</main></div>`;
    },
    kurumsal(d) {
      const band = `<div class="q-band"><div><h1>${nameOf(d)}</h1>${d.title ? `<div class="q-title">${E(d.title)}</div>` : ''}</div><div class="q-contact">${contactItems(d).map(E).join('<br>')}</div></div>`;
      const side = [];
      if (on('skills') && d.skills.length) side.push(`<section><h2>Yetkinlikler</h2>${d.skills.map(s => `<span class="q-chip">${E(s)}</span>`).join('')}</section>`);
      if (on('languages') && d.langs.length) side.push(`<section><h2>Diller</h2>${d.langs.map(l => `<p><b>${E(l.lang)}</b>${l.level ? ' — ' + E(l.level) : ''}</p>`).join('')}</section>`);
      if (on('references') && d.refs.length) side.push(`<section><h2>Referanslar</h2>${list(d.refs, itRef)}</section>`);
      const main = mainSections(d, ['summary', 'experience', 'education', 'projects', 'colleagues'], h2wrap);
      return band + `<div class="q-body"><div class="q-main">${main}</div><div class="q-side">${side.join('')}</div></div>`;
    }
  };

  const accentOf = t => prefs.accent || TEMPLATES[t].accent;
  function sheetHtml(t, extraClass = '') {
    const d = data();
    return `<div class="cv-sheet t-${t} ${extraClass}" style="--ac:${accentOf(t)};--fs:${prefs.size}">${R[t](d)}</div>`;
  }

  // ---------- Arayüz ----------
  let timer = null;
  function renderCvPreview() {
    clearTimeout(timer);
    timer = setTimeout(draw, 60);
  }
  function draw() {
    const wrap = $('cv-sheet-wrap');
    if (!wrap) return;
    wrap.innerHTML = sheetHtml(prefs.template);
    fit();
    // şablon küçük resimleri — gerçek verinizle
    const th = $('cv-templates');
    if (th) th.innerHTML = Object.entries(TEMPLATES).map(([k, t]) => `
      <button type="button" class="cv-thumb ${k === prefs.template ? 'active' : ''}" data-tpl="${k}" aria-label="${t.name} şablonu" aria-pressed="${k === prefs.template}">
        <div class="cv-thumb-view">${sheetHtml(k)}</div>
        <div class="text-[11px] font-bold mt-1 ${k === prefs.template ? 'text-brand-700' : 'text-slate-600'}">${t.name}</div>
      </button>`).join('');
    const ac = $('cv-accents');
    if (ac) ac.innerHTML = `<button type="button" data-acc="" class="px-2.5 py-1 rounded-full text-[11px] font-bold ${prefs.accent ? 'bg-slate-100 text-slate-600' : 'bg-brand-600 text-white'}">Otomatik</button>` +
      ACCENTS.map(([n, c]) => `<button type="button" class="cv-swatch ${prefs.accent === c ? 'active' : ''}" data-acc="${c}" style="background:${c}" aria-label="${n}" title="${n}"></button>`).join('');
    const sc = $('cv-sections');
    if (sc) sc.innerHTML = SECTIONS.map(([k, l]) => `<button type="button" data-sec="${k}" aria-pressed="${!!prefs.sections[k]}" class="px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${prefs.sections[k] ? 'bg-mint-50 border-mint-500 text-mint-700' : 'bg-white border-slate-200 text-slate-400 line-through'}">${l}</button>`).join('');
    const sz = $('cv-size'); if (sz) sz.value = String(prefs.size);
  }
  function fit() {
    const stage = $('cv-stage'), wrap = $('cv-sheet-wrap'), box = $('cv-scaler');
    if (!stage || !wrap || !box) return;
    const w = stage.clientWidth - 24;
    if (w <= 50) return; // sekme gizli
    const s = Math.min(1, w / A4_W);
    wrap.style.transform = `scale(${s})`;
    const h = wrap.offsetHeight;
    box.style.height = Math.ceil(h * s) + 'px';
    box.style.width = Math.ceil(A4_W * s) + 'px';
    const margin = parseFloat(TEMPLATES[prefs.template].page.split(' ')[0]) || 0;
    const usable = A4_H - 2 * margin * 3.78;
    const pages = Math.max(1, Math.ceil((h - 2 * margin * 3.78) / usable - 0.02));
    const pe = $('cv-pages'); if (pe) pe.textContent = `≈ ${pages} sayfa`;
  }

  // ---------- Çıktılar ----------
  function emptyGuard() {
    const d = data();
    if (!d.name) { if (typeof showToast === 'function') showToast('Önce ad soyad girin.', 'info'); return false; }
    return true;
  }
  async function exportPdf() {
    if (!emptyGuard()) return;
    const t = prefs.template, root = $('cv-print-root');
    root.innerHTML = sheetHtml(t);
    let st = $('cv-page-style');
    if (!st) { st = document.createElement('style'); st.id = 'cv-page-style'; document.head.appendChild(st); }
    st.textContent = `@page{size:A4;margin:${TEMPLATES[t].page}}`;
    const d = data();
    const oldTitle = document.title;
    document.title = 'CV - ' + (d.name || 'KariyerBul').replace(/[\\/:*?"<>|]/g, '');
    try { await document.fonts.ready; } catch { /* yoksay */ }
    document.body.classList.add('printing-cv');
    if (typeof showToast === 'function') showToast('Açılan pencerede hedef olarak “PDF olarak kaydet” seçin; “Arka plan grafikleri” açık olsun.', 'info');
    const done = () => { document.body.classList.remove('printing-cv'); document.title = oldTitle; root.innerHTML = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => window.print(), 250);
  }

  const TMAP = { '\\': '\\textbackslash{}', '&': '\\&', '%': '\\%', '$': '\\$', '#': '\\#', '_': '\\_', '{': '\\{', '}': '\\}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}' };
  const T = s => String(s ?? '').replace(/[\\&%$#_{}~^]/g, c => TMAP[c]).replace(/\n+/g, ' ').trim();
  function buildTex() {
    const d = data(); const out = [];
    out.push(String.raw`% KariyerBul CV — pdfLaTeX ile derleyin (Overleaf: Menü > Compiler > pdfLaTeX)
\documentclass[10pt,a4paper]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage{lmodern}
\usepackage[turkish]{babel}
\usepackage[top=1.4cm,bottom=1.4cm,left=1.6cm,right=1.6cm]{geometry}
\usepackage{titlesec}
\usepackage{enumitem}
\usepackage[hidelinks]{hyperref}
\pagestyle{empty}
\setlength{\parindent}{0pt}
\titleformat{\section}{\scshape\large\bfseries}{}{0em}{}[\titlerule]
\titlespacing*{\section}{0pt}{10pt}{5pt}
\setlist[itemize]{leftmargin=1.2em,itemsep=1pt,topsep=2pt}
\newcommand{\entry}[4]{\textbf{#1}\hfill #2\\ \textit{#3}\hfill \textit{#4}\par\vspace{2pt}}
\begin{document}
`);
    out.push(`\\begin{center}\n{\\Huge\\scshape\\bfseries ${T(d.name || 'Ad Soyad')}}\\\\[3pt]`);
    if (d.title) out.push(`\\textit{${T(d.title)}}\\\\[2pt]`);
    out.push(`${contactItems(d).map(T).join(' $|$ ')}\n\\end{center}\n`);
    const items = txt => {
      const ls = String(txt || '').split(/\n+/).map(s => s.trim().replace(/^[-•*]\s*/, '')).filter(Boolean);
      if (!ls.length) return '';
      return ls.length > 1 ? `\\begin{itemize}\n${ls.map(l => `  \\item ${T(l)}`).join('\n')}\n\\end{itemize}\n` : `${T(ls[0])}\\par\n`;
    };
    const S = {
      summary: () => d.summary && `\\section{Özet}\n${T(d.summary)}\n`,
      education: () => d.edu.length && `\\section{Eğitim}\n${d.edu.map(e => `\\entry{${T(e.school)}}{${T(e.years)}}{${T([e.degree, e.field].filter(Boolean).join(', '))}}{${T([statusLabel(e.status), e.gpa && 'GPA ' + e.gpa].filter(Boolean).join(', '))}}\n${items(e.detail)}`).join('\n')}`,
      experience: () => d.exps.length && `\\section{Deneyim}\n${d.exps.map(x => `\\entry{${T(x.org || x.role)}}{${T(expDates(x))}}{${T(x.org ? x.role : '')}}{${T(expMeta(x))}}\n${items(x.detail)}`).join('\n')}`,
      projects: () => d.projects.length && `\\section{Projeler}\n${d.projects.map(p => `\\entry{${T(p.name)}}{${T(p.year)}}{${T([p.type, p.tech].filter(Boolean).join(', '))}}{}\n${items(p.description)}`).join('\n')}`,
      skills: () => d.skills.length && `\\section{Yetkinlikler}\n${d.skills.map(T).join(', ')}\n`,
      languages: () => d.langs.length && `\\section{Diller}\n${d.langs.map(l => T(l.lang) + (l.level ? ` (${T(l.level)})` : '')).join(', ')}\n`,
      references: () => d.refs.length && `\\section{Referanslar}\n${d.refs.map(r => `\\textbf{${T(r.name)}} --- ${T([r.title, r.company].filter(Boolean).join(', '))}${r.contact ? `, ${T(r.contact)}` : ''}\\par`).join('\n')}\n`,
      colleagues: () => d.cols.length && `\\section{Birlikte Çalıştıklarım}\n${d.cols.map(c => `\\textbf{${T(c.name)}} --- ${T([c.role, c.company].filter(Boolean).join(', '))}\\par`).join('\n')}\n`
    };
    ['summary', 'education', 'experience', 'projects', 'skills', 'languages', 'references', 'colleagues'].filter(on).forEach(k => { const v = S[k](); if (v) out.push(v); });
    out.push('\\end{document}\n');
    return out.join('\n');
  }
  function exportTex() {
    if (!emptyGuard()) return;
    const blob = new Blob([buildTex()], { type: 'application/x-tex;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'cv-' + (data().name || 'kariyerbul').toLocaleLowerCase('tr-TR').replace(/[^a-z0-9çğıöşü]+/g, '-') + '.tex';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    if (typeof showToast === 'function') showToast('.tex dosyası indirildi. Overleaf’e yükleyip pdfLaTeX ile derleyebilirsiniz.', 'success');
  }

  // ---------- Olaylar ----------
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-tpl]'); if (t) { prefs.template = t.dataset.tpl; savePrefs(); draw(); return; }
    const a = e.target.closest('[data-acc]'); if (a) { prefs.accent = a.dataset.acc || null; savePrefs(); draw(); return; }
    const s = e.target.closest('[data-sec]'); if (s) { prefs.sections[s.dataset.sec] = !prefs.sections[s.dataset.sec]; savePrefs(); draw(); }
  });
  document.addEventListener('change', e => { if (e.target.id === 'cv-size') { prefs.size = parseFloat(e.target.value) || 1; savePrefs(); draw(); } });

  // Form alanları → anlık CV (ve otomatik kayıt)
  const LIVE = { 'cv-summary-input': 'summary', 'cv-name-input': 'name', 'cv-title-input': 'title', 'cv-location-input': 'location', 'cv-email-input': 'email', 'cv-phone-input': 'phone' };
  document.addEventListener('input', e => {
    const k = LIVE[e.target.id]; if (!k || typeof state === 'undefined') return;
    state.profile[k] = e.target.value;
    renderCvPreview();
    if (typeof persistState === 'function') persistState();
  });

  if (window.ResizeObserver) { const ro = new ResizeObserver(() => fit()); window.addEventListener('DOMContentLoaded', () => { const s = $('cv-stage'); if (s) ro.observe(s); }); }
  window.addEventListener('resize', fit);

  window.renderCvPreview = renderCvPreview;
  window.cvOnShow = () => { draw(); };
  window.cvExportPdf = () => { if (typeof switchTab === 'function') switchTab('ozgecmisim'); exportPdf(); };
  window.cvExportTex = exportTex;
  window.addEventListener('DOMContentLoaded', () => setTimeout(draw, 0));
})();
