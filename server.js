require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');

const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/kariyerbul';
const JWT_SECRET = process.env.JWT_SECRET || require('crypto').randomBytes(32).toString('hex');
if (!process.env.JWT_SECRET) console.warn('⚠ JWT_SECRET tanımlı değil; sunucu yeniden başlayınca oturumlar kapanır.');
const COOKIE = 'kb_token';
const APP_STATUSES = ['Başvuru Alındı', 'İnceleniyor', 'Mülakat', 'Teklif', 'Sonuçsuz / Olumsuz'];
const JOB_STATUSES = ['Yayında', 'Taslak', 'Kapalı'];

// ---------- MongoDB modelleri ----------
const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['seeker', 'company'], default: 'seeker' }, // iş arayan / şirket
  profile: { type: mongoose.Schema.Types.Mixed, default: {} },
  savedIds: { type: [String], default: [] },
  viewedIds: { type: [String], default: [] },
  notForMeIds: { type: [String], default: [] },
  applications: { type: [mongoose.Schema.Types.Mixed], default: [] }
}, { timestamps: true });
const User = mongoose.model('User', userSchema);
const Job = mongoose.model('Job', new mongoose.Schema({ id: { type: String, unique: true } }, { strict: false }));

async function seedJobs() {
  const jobs = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed', 'jobs.json'), 'utf8'));
  await Job.bulkWrite(jobs.map(j => ({ updateOne: { filter: { id: j.id }, update: { $set: j }, upsert: true } })));
  console.log(`✔ ${jobs.length} ilan MongoDB'ye yüklendi`);
}

// ---------- Yardımcılar ----------
const PROFILE_KEYS = [
  'name', 'title', 'location', 'email', 'phone', 'summary',
  'skills', 'experiences', 'education', 'projects', 'languages', 'references', 'colleagues',
  'sector', 'size', 'website', 'about' // şirket profili alanları
];
const str = (v, max = 4000) => String(v ?? '').slice(0, max);
const strList = (v, n, max) => (Array.isArray(v) ? v : []).slice(0, n).map(s => str(s, max).trim()).filter(Boolean);
function cleanProfile(p = {}) {
  const out = {};
  for (const k of PROFILE_KEYS) {
    if (k === 'skills') {
      out.skills = (Array.isArray(p.skills) ? p.skills : []).slice(0, 60).map(s => str(s, 60));
    } else if (k === 'experiences') {
      out.experiences = (Array.isArray(p.experiences) ? p.experiences : []).slice(0, 30)
        .map(e => ({ id: str(e?.id, 40), role: str(e?.role, 200), org: str(e?.org, 200), detail: str(e?.detail, 1200), start: str(e?.start, 20), end: str(e?.end, 20), city: str(e?.city, 60), mode: str(e?.mode, 40) }));
    } else if (k === 'education') {
      out.education = (Array.isArray(p.education) ? p.education : []).slice(0, 10)
        .map(e => ({
          id: str(e?.id, 40), school: str(e?.school, 200), degree: str(e?.degree, 120), field: str(e?.field, 150),
          years: str(e?.years, 40), detail: str(e?.detail, 800),
          city: str(e?.city, 60), district: str(e?.district, 60), status: str(e?.status, 30), gpa: str(e?.gpa, 10)
        }));
    } else if (k === 'projects') {
      out.projects = (Array.isArray(p.projects) ? p.projects : []).slice(0, 20)
        .map(e => ({ id: str(e?.id, 40), name: str(e?.name, 200), description: str(e?.description, 1200), tech: str(e?.tech, 300), link: str(e?.link, 300), year: str(e?.year, 20), type: str(e?.type, 60) }));
    } else if (k === 'languages') {
      out.languages = (Array.isArray(p.languages) ? p.languages : []).slice(0, 12)
        .map(e => ({ id: str(e?.id, 40), lang: str(e?.lang, 80), level: str(e?.level, 60) }));
    } else if (k === 'references') {
      out.references = (Array.isArray(p.references) ? p.references : []).slice(0, 10)
        .map(e => ({ id: str(e?.id, 40), name: str(e?.name, 120), title: str(e?.title, 150), company: str(e?.company, 150), contact: str(e?.contact, 200), relation: str(e?.relation, 120) }));
    } else if (k === 'colleagues') {
      out.colleagues = (Array.isArray(p.colleagues) ? p.colleagues : []).slice(0, 20)
        .map(e => ({ id: str(e?.id, 40), name: str(e?.name, 120), role: str(e?.role, 150), company: str(e?.company, 150), note: str(e?.note, 400) }));
    } else {
      out[k] = str(p[k], (k === 'summary' || k === 'about') ? 2500 : 200);
    }
  }
  if ((!out.languages || out.languages.length === 0) && p.language) {
    out.languages = [{ id: 'lang-legacy', lang: str(p.language, 80), level: '' }];
  }
  return out;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const initials = n => (String(n).trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('') || 'K').toLocaleUpperCase('tr-TR');
const setCookie = (res, uid) => res.cookie(COOKIE, jwt.sign({ uid }, JWT_SECRET, { expiresIn: '7d' }), {
  httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 7 * 864e5
});
const daysSince = d => Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 864e5));
const postedLabel = n => n === 0 ? 'Bugün yayınlandı' : n === 1 ? 'Dün yayınlandı' : `${n} gün önce yayınlandı`;

async function auth(req, res, next) {
  try {
    const { uid } = jwt.verify(req.cookies[COOKIE], JWT_SECRET);
    req.user = await User.findById(uid);
    if (!req.user) throw new Error('yok');
    next();
  } catch {
    if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'Oturum gerekli. Lütfen giriş yapın.' });
    res.redirect('/');
  }
}
function companyOnly(req, res, next) {
  if (req.user.role === 'company') return next();
  if (req.originalUrl.startsWith('/api/')) return res.status(403).json({ error: 'Bu alan yalnızca şirket hesapları içindir.' });
  res.redirect('/app');
}

// ---------- Uygulama ----------
const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, message: { error: 'Çok fazla deneme yaptınız. 15 dakika sonra tekrar deneyin.' } });

app.post('/api/auth/register', authLimiter, async (req, res) => {
  const name = str(req.body.name, 80).trim(), email = str(req.body.email, 120).trim().toLowerCase(), password = str(req.body.password, 200);
  const role = (req.body.role === 'company') ? 'company' : 'seeker';
  if (name.length < 2) return res.status(400).json({ error: 'Ad soyad en az 2 karakter olmalı.' });
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Geçerli bir e-posta adresi girin.' });
  if (password.length < 8) return res.status(400).json({ error: 'Şifre en az 8 karakter olmalı.' });
  if (await User.exists({ email })) return res.status(409).json({ error: 'Bu e-posta ile kayıtlı bir hesap var. Giriş yapmayı deneyin.' });
  const user = await User.create({
    email, passwordHash: await bcrypt.hash(password, 11), role,
    profile: cleanProfile({ name, email, title: role === 'company' ? 'Şirket hesabı' : 'Yeni aday' })
  });
  setCookie(res, user.id);
  res.status(201).json({ ok: true, role });
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  const user = await User.findOne({ email: str(req.body.email, 120).trim().toLowerCase() });
  if (!user || !(await bcrypt.compare(str(req.body.password, 200), user.passwordHash)))
    return res.status(401).json({ error: 'E-posta veya şifre hatalı.' });
  setCookie(res, user.id);
  res.json({ ok: true, role: user.role });
});

app.post('/api/auth/logout', (req, res) => { res.clearCookie(COOKIE); res.json({ ok: true }); });

app.get('/api/me', auth, (req, res) => res.json({ email: req.user.email, role: req.user.role, profile: req.user.profile }));

app.put('/api/me/state', auth, async (req, res) => {
  const { profile, savedIds, viewedIds, notForMeIds, applications } = req.body || {};
  if (profile) req.user.profile = cleanProfile(profile);
  if (Array.isArray(savedIds)) req.user.savedIds = savedIds.slice(0, 500).map(s => str(s, 40));
  if (Array.isArray(viewedIds)) req.user.viewedIds = viewedIds.slice(0, 800).map(s => str(s, 40));
  if (Array.isArray(notForMeIds)) req.user.notForMeIds = notForMeIds.slice(0, 500).map(s => str(s, 40));
  if (Array.isArray(applications)) req.user.applications = applications.slice(0, 500);
  req.user.markModified('profile');
  req.user.markModified('applications');
  await req.user.save();
  res.json({ ok: true });
});

app.post('/api/ai/letter', auth, async (req, res) => {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(503).json({ error: 'GEMINI_API_KEY tanımlı değil.' });
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${key}`;
  const body = JSON.stringify({
    contents: [{ parts: [{ text: str(req.body.promptText, 12000) }] }],
    systemInstruction: { parts: [{ text: 'Sen Türkiye iş piyasasına hakim, doğal ve profesyonel Türkçe kullanan uzman bir kariyer danışmanısın. Sadece niyet mektubu metnini döndür; başlık veya açıklama ekleme.' }] }
  });
  for (const wait of [0, 1000, 2000, 4000]) {
    await new Promise(r => setTimeout(r, wait));
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const text = (await r.json())?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text && text.trim().length > 40) return res.json({ text: text.trim() });
    } catch (e) { /* yeniden dene */ }
  }
  res.status(502).json({ error: 'AI servisine ulaşılamadı.' });
});

// ---------- ŞİRKET API ----------
const C = [auth, companyOnly];

function cleanJob(b = {}) {
  const title = str(b.title, 140).trim();
  const job = {
    title,
    city: str(b.city, 60).trim(), district: str(b.district, 60).trim(),
    workMode: ['Ofisten', 'Hibrit', 'Uzaktan'].includes(b.workMode) ? b.workMode : 'Ofisten',
    experienceLevel: ['Yeni Mezun / Stajyer', '0-2 Yıl', '2-5 Yıl', '5+ Yıl'].includes(b.experienceLevel) ? b.experienceLevel : '0-2 Yıl',
    department: str(b.department, 80).trim(),
    salaryRange: str(b.salaryRange, 60).trim(),
    education: str(b.education, 200).trim(),
    description: str(b.description, 3000).trim(),
    skills: strList(b.skills, 30, 40),
    benefits: strList(b.benefits, 20, 40),
    responsibilities: strList(b.responsibilities, 15, 300),
    qualifications: strList(b.qualifications, 15, 300),
    status: JOB_STATUSES.includes(b.status) ? b.status : 'Yayında'
  };
  return job;
}

async function companyJobIds(uid) {
  return (await Job.find({ ownerId: String(uid) }, { id: 1, _id: 0 }).lean()).map(j => j.id);
}

// Şirketin tüm başvuruları (aday bilgisiyle birlikte)
async function collectApplications(uid) {
  const ids = await companyJobIds(uid);
  if (!ids.length) return [];
  const users = await User.find({ role: 'seeker', 'applications.jobId': { $in: ids } }, { profile: 1, email: 1, applications: 1 }).lean();
  const out = [];
  for (const u of users) {
    for (const a of u.applications || []) {
      if (!ids.includes(a.jobId)) continue;
      out.push({
        candidateId: String(u._id), jobId: a.jobId, jobTitle: a.jobTitle,
        name: a.applicantName || u.profile?.name || 'Aday', email: a.applicantEmail || u.email, phone: a.applicantPhone || u.profile?.phone || '',
        headline: u.profile?.title || '', skills: (u.profile?.skills || []).slice(0, 8),
        matchScore: a.matchScore ?? null, coverLetter: a.coverLetter || '',
        status: APP_STATUSES.includes(a.status) ? a.status : 'Başvuru Alındı',
        appliedAt: a.appliedAt || '', appliedTs: a.appliedTs || null
      });
    }
  }
  return out;
}

app.get('/api/company/overview', C, async (req, res) => {
  const jobs = await Job.find({ ownerId: String(req.user._id) }, { _id: 0, __v: 0 }).lean();
  const apps = await collectApplications(req.user._id);
  const ids = jobs.map(j => j.id);
  const views = ids.length ? await User.countDocuments({ role: 'seeker', viewedIds: { $in: ids } }) : 0;
  const perJob = jobs.map(j => ({
    id: j.id, title: j.title, status: j.status, city: j.city, workMode: j.workMode,
    applicants: apps.filter(a => a.jobId === j.id).length,
    days: daysSince(j.createdAt || Date.now())
  })).sort((a, b) => b.applicants - a.applicants);
  const byStatus = Object.fromEntries(APP_STATUSES.map(s => [s, apps.filter(a => a.status === s).length]));
  res.json({
    company: req.user.profile?.name || '',
    totals: {
      jobs: jobs.length, live: jobs.filter(j => j.status === 'Yayında').length, drafts: jobs.filter(j => j.status === 'Taslak').length,
      applications: apps.length, interviews: byStatus['Mülakat'] || 0, views
    },
    byStatus, perJob,
    recent: apps.slice(0, 6)
  });
});

app.get('/api/company/jobs', C, async (req, res) => {
  const jobs = await Job.find({ ownerId: String(req.user._id) }, { _id: 0, __v: 0 }).lean();
  const apps = await collectApplications(req.user._id);
  jobs.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  res.json(jobs.map(j => ({ ...j, applicants: apps.filter(a => a.jobId === j.id).length })));
});

app.get('/api/company/jobs/:id', C, async (req, res) => {
  const j = await Job.findOne({ id: req.params.id, ownerId: String(req.user._id) }, { _id: 0, __v: 0 }).lean();
  if (!j) return res.status(404).json({ error: 'İlan bulunamadı.' });
  res.json(j);
});

app.post('/api/company/jobs', C, async (req, res) => {
  const j = cleanJob(req.body);
  if (j.title.length < 3) return res.status(400).json({ error: 'İlan başlığı en az 3 karakter olmalı.' });
  if (j.status === 'Yayında' && (!j.city || j.description.length < 30))
    return res.status(400).json({ error: 'Yayınlamak için şehir ve en az 30 karakterlik açıklama gerekli. Aksi halde taslak olarak kaydedin.' });
  const id = 'c-' + require('crypto').randomBytes(5).toString('hex');
  const doc = await Job.create({
    ...j, id, ownerId: String(req.user._id), company: req.user.profile?.name || 'Şirket',
    daysAgo: 0, postedLabel: postedLabel(0), createdAt: new Date().toISOString()
  });
  res.status(201).json({ ok: true, id: doc.id });
});

app.put('/api/company/jobs/:id', C, async (req, res) => {
  const j = cleanJob(req.body);
  if (j.title.length < 3) return res.status(400).json({ error: 'İlan başlığı en az 3 karakter olmalı.' });
  if (j.status === 'Yayında' && (!j.city || j.description.length < 30))
    return res.status(400).json({ error: 'Yayınlamak için şehir ve en az 30 karakterlik açıklama gerekli.' });
  const r = await Job.updateOne({ id: req.params.id, ownerId: String(req.user._id) }, { $set: j });
  if (!r.matchedCount) return res.status(404).json({ error: 'İlan bulunamadı.' });
  res.json({ ok: true });
});

app.patch('/api/company/jobs/:id/status', C, async (req, res) => {
  if (!JOB_STATUSES.includes(req.body.status)) return res.status(400).json({ error: 'Geçersiz durum.' });
  const r = await Job.updateOne({ id: req.params.id, ownerId: String(req.user._id) }, { $set: { status: req.body.status } });
  if (!r.matchedCount) return res.status(404).json({ error: 'İlan bulunamadı.' });
  res.json({ ok: true });
});

app.delete('/api/company/jobs/:id', C, async (req, res) => {
  const r = await Job.deleteOne({ id: req.params.id, ownerId: String(req.user._id) });
  if (!r.deletedCount) return res.status(404).json({ error: 'İlan bulunamadı.' });
  res.json({ ok: true });
});

app.get('/api/company/applications', C, async (req, res) => {
  res.json(await collectApplications(req.user._id));
});

app.patch('/api/company/applications/status', C, async (req, res) => {
  const { candidateId, jobId, status } = req.body || {};
  if (!APP_STATUSES.includes(status)) return res.status(400).json({ error: 'Geçersiz durum.' });
  if (!(await companyJobIds(req.user._id)).includes(String(jobId))) return res.status(403).json({ error: 'Bu ilan size ait değil.' });
  if (!mongoose.isValidObjectId(candidateId)) return res.status(400).json({ error: 'Geçersiz aday.' });
  const r = await User.updateOne({ _id: candidateId, 'applications.jobId': String(jobId) }, { $set: { 'applications.$.status': status } });
  if (!r.matchedCount) return res.status(404).json({ error: 'Başvuru bulunamadı.' });
  res.json({ ok: true });
});

app.get('/api/company/profile', C, (req, res) => res.json({ email: req.user.email, profile: req.user.profile }));
app.put('/api/company/profile', C, async (req, res) => {
  const p = { ...(req.user.profile || {}), ...req.body };
  if (str(p.name, 200).trim().length < 2) return res.status(400).json({ error: 'Şirket adı en az 2 karakter olmalı.' });
  req.user.profile = cleanProfile(p);
  req.user.markModified('profile');
  await req.user.save();
  await Job.updateMany({ ownerId: String(req.user._id) }, { $set: { company: req.user.profile.name } });
  res.json({ ok: true });
});

// ---------- Sayfalar ----------
const COMPANY_PAGES = {
  '/company': 'panel.html', '/company/ilan-yayimla': 'ilan-yayimla.html',
  '/company/ilanlarim': 'ilanlarim.html', '/company/basvurular': 'basvurular.html', '/company/profil': 'sirket-profil.html'
};
for (const [route, file] of Object.entries(COMPANY_PAGES)) {
  app.get(route, ...C, (req, res) => {
    const p = req.user.profile || {};
    const html = fs.readFileSync(path.join(__dirname, 'views', 'company', file), 'utf8')
      .replace(/\{\{COMPANY\}\}/g, esc(p.name || 'Şirketim')).replace(/\{\{INITIALS\}\}/g, esc(initials(p.name || 'S')));
    res.set('Cache-Control', 'no-store').type('html').send(html);
  });
}

// Ana uygulama (iş arayan)
app.get('/app', auth, async (req, res) => {
  const u = req.user, p = u.profile || {};
  if (u.role === 'company') return res.redirect('/company');
  const jobs = (await Job.find({ status: { $nin: ['Taslak', 'Kapalı'] } }, { _id: 0, __v: 0, ownerId: 0 }).lean())
    .map(j => j.createdAt ? { ...j, daysAgo: daysSince(j.createdAt), postedLabel: postedLabel(daysSince(j.createdAt)) } : j);
  jobs.sort((a, b) => a.id.localeCompare(b.id));
  const boot = {
    jobs,
    profile: cleanProfile({ ...p, email: p.email || u.email }),
    savedIds: u.savedIds || [],
    viewedIds: u.viewedIds || [],
    notForMeIds: u.notForMeIds || [],
    applications: u.applications || [],
    role: u.role || 'seeker'
  };
  const tokens = {
    NAME: esc(p.name), EMAIL: esc(p.email || u.email), PHONE: esc(p.phone), SUMMARY: esc(p.summary),
    TITLE: esc(p.title || 'Profilini tamamla'), TITLE_SHORT: esc((p.title || 'Aday').split('•')[0].trim()),
    INITIALS: esc(initials(p.name || u.email))
  };
  let html = fs.readFileSync(path.join(__dirname, 'views', 'app.html'), 'utf8')
    .replace('/*BOOT*/null', () => JSON.stringify(boot).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' '))
    .replace(/\{\{(\w+)\}\}/g, (m, k) => tokens[k] ?? m);
  res.set('Cache-Control', 'no-store').type('html').send(html);
});

mongoose.connect(MONGODB_URI).then(seedJobs).then(() => {
  app.listen(PORT, () => console.log(`✔ KariyerBul çalışıyor → http://localhost:${PORT}`));
}).catch(err => { console.error('MongoDB bağlantı hatası:', err.message); process.exit(1); });
