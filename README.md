# KariyerBul — Kişisel Kariyer Platformu

Express + MongoDB (Mongoose) ile çalışan, her kullanıcının kendi profili olan modern kariyer platformu.

## Özellikler
- **İş arayan & Şirket** hesap türleri
- Zengin özgeçmiş: özet, teknik yetkinlikler, iş deneyimi, üniversite/eğitim, projeler, yabancı diller, referanslar, çalıştığı kişiler
- Kişiselleştirilmiş ilan listesi (profil eşleşmesi + incelenen / “bana göre değil” öğrenmesi)
- Kaydedilen ilanlar, başvurular, AI niyet mektubu (Gemini veya yerleşik yedek)
- Canva tarzı modern arayüz (mor → turkuaz, yuvarlak kartlar, yumuşak gölgeler)

## Şirket paneli (`/company`)
Şirket hesabıyla giriş yapınca otomatik açılır. Her sayfa ayrı tasarlanmıştır:
- `/company` — Panel: toplam başvuru, yayındaki ilan, mülakat, görüntülenme, ilan bazlı başvuru çubukları, başvuru hunisi
- `/company/ilan-yayimla` — 5 adımlı ilan formu + adayların göreceği canlı önizleme (taslak / yayımla, `?duzenle=ID` ile düzenleme)
- `/company/ilanlarim` — Yayında / Taslak / Kapalı sekmeleri, başvuru sayısı, yayından kaldır, sil
- `/company/basvurular` — Aşama panosu (Başvuru Alındı → İnceleniyor → Mülakat → Teklif → Olumsuz), aday detayı ve niyet mektubu
- `/company/profil` — Şirket bilgileri (ilanlarda şirket adı buradan gelir)

Yayımlanan ilanlar iş arayanların akışına otomatik düşer; adayların başvuruları şirket panelinde görünür.

## CV Stüdyosu (Özgeçmişim sekmesi)
Özgeçmiş bilgileri girildikçe sağdaki A4 CV **anlık** güncellenir (ad, özet, deneyim, eğitim, projeler, yetkinlikler, diller, referanslar).
- 5 şablon: LaTeX Klasik, Modern (kenar çubuklu), Minimal, Kurumsal, Akademik — küçük resimler kendi verinizle çizilir
- Vurgu rengi, yazı boyutu ve CV'de görünecek bölümleri seçme (tercihler tarayıcıda saklanır)
- **PDF indir**: yazdırma penceresinde "PDF olarak kaydet" (vektör, seçilebilir metin, A4, çok sayfaya taşar)
- **LaTeX (.tex) indir**: Overleaf'te pdfLaTeX ile derlenir
- Dosyalar: `public/cv.js`, `public/cv.css`, `public/fonts/` (CMU Serif — LaTeX görünümü için, OFL lisanslı)

## Kurulum
1. `npm install`
2. `.env.example` dosyasını `.env` olarak kopyalayın; `MONGODB_URI` ve `JWT_SECRET` değerlerini girin.
3. MongoDB'yi başlatın (yerel `mongod` veya MongoDB Atlas bağlantı adresi).
4. `npm start` → http://localhost:3000

İlk açılışta 20 iş ilanı (`seed/jobs.json`) MongoDB'ye otomatik yüklenir.

## Yapı
- `server.js` — API, oturum (JWT + httpOnly çerez), MongoDB modelleri, AI niyet mektubu vekil servisi
- `public/index.html` — Giriş / hesap oluşturma (iş arayan veya şirket)
- `views/company/*.html`, `public/company.css`, `public/company.js` — Şirket paneli sayfaları ve ortak kabuk
- `views/app.html` — Ana uygulama (iş arayan); sunucu, giriş yapan kullanıcının verisini sayfaya gömer
- `public/theme.css` — Canva tarzı tema

## Veri modeli
- `users`: e-posta, şifre özeti, rol (seeker/company), profil (eğitim, projeler, diller, referanslar, meslektaşlar dahil), kaydedilenler, incelenenler, “bana göre değil”, başvurular
- `jobs`: iş ilanları

## AI niyet mektubu
`GEMINI_API_KEY` tanımlarsanız mektuplar Gemini ile üretilir; tanımlı değilse uygulamanın yerleşik yedek motoru çalışır. Anahtar tarayıcıya hiç gönderilmez.
