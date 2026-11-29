// KariyerBul Şirket Paneli — ortak kabuk (kenar çubuğu, üst bar, yardımcılar)
const KB = (() => {
  const NAV = [
    ['/company', 'Panel', 'M3 12l9-9 9 9M5 10v10h5v-6h4v6h5V10'],
    ['/company/ilan-yayimla', 'İlan Yayımla', 'M12 5v14M5 12h14'],
    ['/company/ilanlarim', 'İlanlarım', 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'],
    ['/company/basvurular', 'Başvurular', 'M17 20v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2M10 10a4 4 0 100-8 4 4 0 000 8zM21 20v-2a4 4 0 00-3-3.9M16 2.1a4 4 0 010 7.8'],
    ['/company/profil', 'Şirket Profili', 'M3 21h18M5 21V7l7-4 7 4v14M9 9h1m4 0h1M9 13h1m4 0h1M9 17h1m4 0h1']
  ];
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = d => `<svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="${d}"/></svg>`;

  function shell(active, title, subtitle, actionsHtml = '') {
    const company = document.body.dataset.company, ini = document.body.dataset.initials;
    const links = NAV.map(([href, label, d]) => `<a href="${href}" class="side-link ${href === active ? 'active' : ''}">${icon(d)}<span>${label}</span></a>`).join('');
    document.body.insertAdjacentHTML('afterbegin', `
    <div class="min-h-screen lg:grid lg:grid-cols-[272px_1fr]">
      <aside class="hidden lg:flex flex-col p-5 bg-white border-r border-[#efe8fb] sticky top-0 h-screen">
        <a href="/company" class="flex items-center gap-2.5 px-2 mb-8">
          <div class="w-10 h-10 rounded-2xl bg-gradient-to-br from-brand-600 to-mint-500 flex items-center justify-center text-white">${icon('M4 20V10m6 10V4m6 16v-8m4 8H2')}</div>
          <div><div class="font-display text-xl font-extrabold leading-none">KariyerBul</div><div class="text-[11px] font-bold text-mint-700 mt-1">ŞİRKET PANELİ</div></div>
        </a>
        <nav class="space-y-1.5 flex-1" aria-label="Şirket menüsü">${links}</nav>
        <div class="card p-3 flex items-center gap-3 mt-4">
          <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-500 to-mint-500 text-white font-extrabold flex items-center justify-center">${esc(ini)}</div>
          <div class="min-w-0 flex-1"><div class="text-sm font-bold truncate">${esc(company)}</div><button id="kb-logout" class="text-xs font-semibold text-brand-700 hover:underline">Çıkış yap</button></div>
        </div>
      </aside>
      <div class="min-w-0">
        <header class="lg:hidden sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-[#efe8fb] px-3 py-2 flex gap-1 overflow-x-auto">${NAV.map(([h, l]) => `<a href="${h}" class="chip whitespace-nowrap ${h === active ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-700'}">${l}</a>`).join('')}</header>
        <div id="kb-hero"></div>
        <main class="max-w-6xl mx-auto px-4 sm:px-8 pb-16" id="kb-main"></main>
      </div>
    </div><div id="kb-toast" class="toast" role="status" aria-live="polite"></div>`);
    $('#kb-logout').onclick = async () => { await fetch('/api/auth/logout', { method: 'POST' }); location.href = '/'; };
    return { head: (tone) => `<div class="px-4 sm:px-8 pt-8 pb-6"><div class="max-w-6xl mx-auto"><div class="${tone} rounded-[28px] p-7 sm:p-9 text-white relative overflow-hidden"><div class="relative z-10 flex flex-wrap items-end justify-between gap-4"><div><h1 class="font-display text-3xl sm:text-4xl font-extrabold">${title}</h1><p class="text-white/85 mt-1.5 max-w-xl">${subtitle}</p></div><div class="flex gap-2 flex-wrap">${actionsHtml}</div></div><div class="absolute -right-10 -top-10 w-52 h-52 rounded-full bg-white/10"></div><div class="absolute right-28 -bottom-16 w-40 h-40 rounded-full bg-white/10"></div></div></div></div>` };
  }
  let tt; function toast(msg, err) { const t = $('#kb-toast'); t.textContent = msg; t.className = 'toast show' + (err ? ' err' : ''); clearTimeout(tt); tt = setTimeout(() => t.className = 'toast', 2800); }
  async function api(url, method = 'GET', body) {
    const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401) { location.href = '/'; throw new Error('Oturum kapandı'); }
    if (!r.ok) throw new Error(d.error || 'Bir sorun oluştu.');
    return d;
  }
  function init(active, tone, title, subtitle, actionsHtml) {
    const s = shell(active, title, subtitle, actionsHtml);
    $('#kb-hero').innerHTML = s.head(tone);
    return $('#kb-main');
  }
  const STATUS_STYLE = { 'Başvuru Alındı': 'bg-sky-100 text-sky-800', 'İnceleniyor': 'bg-amber-100 text-amber-800', 'Mülakat': 'bg-brand-100 text-brand-700', 'Teklif': 'bg-emerald-100 text-emerald-800', 'Sonuçsuz / Olumsuz': 'bg-rose-100 text-rose-700' };
  const JOB_STYLE = { 'Yayında': 'bg-emerald-100 text-emerald-800', 'Taslak': 'bg-slate-200 text-slate-700', 'Kapalı': 'bg-rose-100 text-rose-700' };
  return { $, esc, icon, init, toast, api, STATUS_STYLE, JOB_STYLE };
})();
