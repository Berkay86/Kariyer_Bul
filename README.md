# KariyerBul — Kişisel Kariyer Platformu

Express + MongoDB (Mongoose) ile çalışan, her kullanıcının kendi profili olan modern kariyer platformu.

## Özellikler
- **İş arayan & Şirket** hesap türleri
- Zengin özgeçmiş: özet, teknik yetkinlikler, iş deneyimi, üniversite/eğitim, projeler, yabancı diller, referanslar, çalıştığı kişiler
- Kişiselleştirilmiş ilan listesi (profil eşleşmesi + incelenen / “bana göre değil” öğrenmesi)
- Kaydedilen ilanlar, başvurular, AI niyet mektubu (Gemini veya yerleşik yedek)
- Canva tarzı modern arayüz (mor → turkuaz, yuvarlak kartlar, yumuşak gölgeler)

## Kurulum
1. `npm install`
2. `.env.example` dosyasını `.env` olarak kopyalayın; `MONGODB_URI` ve `JWT_SECRET` değerlerini girin.
3. MongoDB'yi başlatın (yerel `mongod` veya MongoDB Atlas bağlantı adresi).
4. `npm start` → http://localhost:3000

İlk açılışta 20 iş ilanı (`seed/jobs.json`) MongoDB'ye otomatik yüklenir.

## Yapı
- `server.js` — API, oturum (JWT + httpOnly çerez), MongoDB modelleri, AI niyet mektubu vekil servisi
- `public/index.html` — Giriş / hesap oluşturma (iş arayan veya şirket)
- `views/app.html` — Ana uygulama; sunucu, giriş yapan kullanıcının verisini sayfaya gömer
- `public/theme.css` — Canva tarzı tema

## Veri modeli
- `users`: e-posta, şifre özeti, rol (seeker/company), profil (eğitim, projeler, diller, referanslar, meslektaşlar dahil), kaydedilenler, incelenenler, “bana göre değil”, başvurular
- `jobs`: iş ilanları

## AI niyet mektubu
`GEMINI_API_KEY` tanımlarsanız mektuplar Gemini ile üretilir; tanımlı değilse uygulamanın yerleşik yedek motoru çalışır. Anahtar tarayıcıya hiç gönderilmez.
