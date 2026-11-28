# KariyerBul — İstatistik & Analitik Kariyer Platformu

Express + MongoDB (Mongoose) ile çalışan, her kullanıcının kendi profili olan kariyer platformu.

## Kurulum
1. `npm install`
2. `.env.example` dosyasını `.env` olarak kopyalayın; `MONGODB_URI` ve `JWT_SECRET` değerlerini girin.
3. MongoDB'yi başlatın (yerel `mongod` veya MongoDB Atlas bağlantı adresi).
4. `npm start` → http://localhost:3000

İlk açılışta 20 iş ilanı (`seed/jobs.json`) MongoDB'ye otomatik yüklenir.

## Yapı
- `server.js` — API, oturum (JWT + httpOnly çerez), MongoDB modelleri, AI niyet mektubu vekil servisi
- `public/index.html` — Giriş / hesap oluşturma ekranı (ana sayfa)
- `views/app.html` — Ana uygulama; sunucu, giriş yapan kullanıcının verisini sayfaya gömer
- `public/theme.css` — Canva tarzı tema

## Veri modeli
- `users`: e-posta, şifre özeti (bcrypt), profil, kaydedilen ilanlar, başvurular
- `jobs`: iş ilanları

## AI niyet mektubu
`GEMINI_API_KEY` tanımlarsanız mektuplar Gemini ile üretilir; tanımlı değilse uygulamanın yerleşik yedek motoru çalışır. Anahtar tarayıcıya hiç gönderilmez.
