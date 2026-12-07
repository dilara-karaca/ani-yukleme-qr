# ani-yukleme-qr

QR-based wedding & engagement guest media sharing web app.

Misafirler QR kodu okutarak, hiçbir uygulama indirmeden ve giriş yapmadan şunları gönderebilir:

- 📸 Fotoğraf
- 🎥 Video
- 💌 Not
- 🎙️ Ses kaydı

Gönderilen her şey **anonim** olarak etkinliğin Google Drive klasörüne düşer:

```
YUNUS & MERVE/
├── Fotoğraflar/
├── Videolar/
├── Notlar/      (her not ayrı bir .txt dosyası)
└── Sesler/
```

Drive'da dosyaların sahibi olarak bağlı Google hesabı görünür. Misafirin kim olduğu hiçbir yerde kaydedilmez.

---

## İçindekiler

1. [Tech Stack](#tech-stack)
2. [Nasıl çalışır?](#nasıl-çalışır)
3. [Kurulum ve çalıştırma](#kurulum-ve-çalıştırma)
4. [.env.local: ne yazılır, değerler nereden alınır?](#envlocal-ne-yazılır-değerler-nereden-alınır)
5. [Tüm sınırlar ve limitler](#tüm-sınırlar-ve-limitler)
6. [Yayınlama (Vercel)](#yayınlama-vercel)
7. [Sorun giderme](#sorun-giderme)
8. [Proje yapısı](#proje-yapısı)
9. [Değişiklik geçmişi](#değişiklik-geçmişi)

---

## Tech Stack

- Next.js 15 (App Router), React 19, TypeScript
- Tailwind CSS 4, Framer Motion, Lucide React
- Google Drive API v3 (ekstra SDK yok, doğrudan `fetch` ile)

## Nasıl çalışır?

```
Telefon ──(1) dosya adı / tipi / boyutu ──▶ /api/events/[slug]/videos   (Next.js sunucusu)
                                              │ doğrular, Drive'da "resumable upload" oturumu açar
Telefon ◀──────── tek kullanımlık yükleme adresi ──┘
Telefon ──(2) dosyanın kendisi (PUT) ─────────────▶ Google Drive
```

- Dosyanın kendisi bizim sunucumuzdan **geçmez**, telefondan doğrudan Google'a gider. Bu sayede Vercel'in 4.5 MB istek limiti büyük videoları etkilemez.
- Notlar küçük olduğu için sunucu üzerinden `.txt` olarak kaydedilir.
- Birden fazla dosya seçildiğinde dosyalar **sırayla**, birer birer gönderilir. Mobil veride paralel yükleme her dosyayı yavaşlatır.
- **Bağlantı koparsa** (mobil veri, Wi-Fi değişimi): uygulama telefonun tekrar internete bağlanmasını bekler, Google'a dosyanın ne kadarının ulaştığını sorar ve **kaldığı yerden** devam eder. Bu mümkün olmazsa yeni bir oturum açıp dosyayı baştan gönderir. Bu sırada ekranda "Bağlantı bekleniyor, kaldığı yerden devam edilecek..." yazar.
- Uzun yüklemelerde, destekleyen tarayıcılarda ekranın kapanması engellenir (Wake Lock API).

---

## Kurulum ve çalıştırma

**Gereksinim:** Node.js 20.6 veya üzeri (`node -v` ile kontrol edebilirsin).

```bash
git clone https://github.com/dilara-karaca/ani-yukleme-qr.git
cd ani-yukleme-qr
npm install
cp .env.example .env.local      # Windows PowerShell: copy .env.example .env.local
```

Ardından sırasıyla:

1. Aşağıdaki [.env.local](#envlocal-ne-yazılır-değerler-nereden-alınır) bölümüne göre Google bilgilerini doldur.
2. `npm run drive:token` ile refresh token al ve `.env.local` dosyasına ekle.
3. `npm run drive:setup` ile bağlantıyı test et ve Drive klasörlerini oluştur.
4. `npm run dev` ile siteyi başlat:
   - http://localhost:3000 → varsayılan etkinlik
   - http://localhost:3000/event/yunus-merve

### Komutlar

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Geliştirme sunucusunu başlatır (http://localhost:3000). |
| `npm run build` / `npm start` | Production build alır / çalıştırır. |
| `npm run typecheck` | TypeScript tip kontrolü yapar. |
| `npm run drive:token` | Google hesabıyla giriş yaptırır ve refresh token'ı terminale yazar. |
| `npm run drive:setup` | Drive bağlantısını test eder, hesabı ve boş alanı gösterir, klasörleri oluşturur. Tekrar çalıştırmak güvenlidir, var olan klasörleri yeniden oluşturmaz. |

### Telefonda test

Mikrofon (ses kaydı) yalnızca **HTTPS** üzerinde veya `localhost`'ta çalışır. Telefondan bilgisayarın IP adresiyle (`http://192.168...`) açarsan fotoğraf, video ve not çalışır ama ses kaydı çalışmaz. Çözüm: `npx next dev --experimental-https` kullan veya Vercel'e yükleyip oradan test et.

---

## .env.local: ne yazılır, değerler nereden alınır?

`.env.local` dosyası **asla GitHub'a gönderilmez** (`.gitignore` içinde). Örnek dosya `.env.example`'dır.

```env
# --- Uygulama ---
NEXT_PUBLIC_APP_URL=http://localhost:3000
ALLOWED_ORIGINS=

# --- Limitler (isteğe bağlı, boş bırakılırsa varsayılanlar kullanılır) ---
NEXT_PUBLIC_MAX_PHOTO_SIZE_MB=30
NEXT_PUBLIC_MAX_PHOTOS_PER_UPLOAD=20
NEXT_PUBLIC_MAX_VIDEO_SIZE_MB=300
NEXT_PUBLIC_MAX_VIDEOS_PER_UPLOAD=5
NEXT_PUBLIC_MAX_AUDIO_SIZE_MB=25

# --- Google Drive (GİZLİ) ---
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REFRESH_TOKEN=
```

| Değişken | Zorunlu mu? | Ne işe yarar | Nereden alınır |
|---|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Evet | Sitenin adresi. Yükleme isteklerinin hangi siteden geldiğini (Origin) kontrol etmek için kullanılır. | Lokalde `http://localhost:3000`, Vercel'de site adresi (ör. `https://ani-yukleme-qr.vercel.app`). |
| `ALLOWED_ORIGINS` | Hayır | Virgülle ayrılmış ek izinli adresler. | Özel bir alan adı bağlarsan buraya eklersin (ör. `https://yunusmerve.com`). |
| `GOOGLE_CLIENT_ID` | Evet | Google'a hangi uygulamanın bağlandığını söyler. | Aşağıdaki **Adım A**. |
| `GOOGLE_CLIENT_SECRET` | Evet | Uygulamanın gizli anahtarı. | Aşağıdaki **Adım A** (Client ID ile birlikte verilir). |
| `GOOGLE_REFRESH_TOKEN` | Evet | Dosyaların kaydedileceği Google hesabı adına çalışma izni. | Aşağıdaki **Adım B**: `npm run drive:token`. |
| `NEXT_PUBLIC_MAX_*` | Hayır | Boyut ve adet limitleri. | Kendin belirlersin. Bkz. [limitler](#tüm-sınırlar-ve-limitler). |

> ⚠️ Gizli değerler (`GOOGLE_*`) hiçbir zaman `NEXT_PUBLIC_` önekiyle tanımlanmamalıdır; o önek değeri tarayıcıya gönderir.
>
> Kodda `GOOGLE_OAUTH_TOKEN_URL_OVERRIDE` ve `GOOGLE_API_BASE_URL_OVERRIDE` değişkenleri de okunur. Bunlar yalnızca sahte (mock) bir Google sunucusuyla test yapmak içindir, **gerçek kullanımda tanımlanmamalıdır**.

### Adım A: Google Client ID ve Client Secret (bir kerelik, ~10 dk)

1. [console.cloud.google.com](https://console.cloud.google.com) adresine dosyaların kaydedileceği (veya projeyi yönetecek) Google hesabıyla gir.
2. Üstteki proje seçiciden **New Project** de (ör. `ani-yukleme-qr`) ve projeyi seç.
3. **APIs & Services → Library** sayfasında **Google Drive API**'yi arat ve **Enable** de.
4. Sol menüden **Google Auth Platform**'a git (eski adı OAuth consent screen) ve **Get started** de:
   - **App name:** ör. `Anı Yükleme`
   - **User support email:** kendi e-postan
   - **Audience:** **External**
   - **Contact information:** kendi e-postan
   - Koşulları kabul edip **Create** de.
5. **Audience → Test users → Add users**: dosyaların kaydedileceği Gmail adresini ekle.
6. **Clients → Create client**:
   - **Application type:** **Desktop app** (Web application değil!)
   - İsim ver ve **Create** de.
   - Çıkan **Client ID** değerini `GOOGLE_CLIENT_ID`'ye, **Client secret** değerini `GOOGLE_CLIENT_SECRET`'a yaz.

### Adım B: Refresh token

```bash
npm run drive:token
```

1. Terminalde çıkan linki tarayıcıda aç.
2. **Dosyaların kaydedileceği Google hesabıyla** giriş yap.
3. "Google bu uygulamayı doğrulamadı" uyarısı çıkarsa **Gelişmiş → (uygulama adı)'na git** de. Kendi uygulaman olduğu için güvenli.
4. İzin verince terminalde `GOOGLE_REFRESH_TOKEN=...` satırı çıkar. Bu satırı `.env.local` dosyasına yapıştır ve **dosyayı kaydet**.
5. `npm run drive:setup` ile test et.

> ⚠️ **Testing modundaki token 7 gün sonra geçersiz olur.** Uygulama Google tarafında "Testing" durumundayken alınan refresh token 7 gün yaşar. Asıl etkinlikten önce:
> 1. **Google Auth Platform → Audience → Publish app** ile uygulamayı yayına al.
> 2. `npm run drive:token` komutunu **tekrar** çalıştır (Testing modunda alınmış eski token yayından sonra da 7 günlük kalır).
> 3. Yeni token'ı `.env.local` dosyasına ve Vercel'e yaz.
>
> Script, token'ın süreli olduğunu fark ederse terminalde uyarı verir.

### Başka bir Google hesabına geçmek (ör. çiftin hesabı)

1. Yeni hesabı **Audience → Test users** listesine ekle (uygulama yayındaysa gerekmez).
2. `npm run drive:token` komutunu çalıştır ve **yeni hesapla** giriş yap.
3. Çıkan token'ı `.env.local` dosyasına (ve Vercel'e) yaz.
4. `npm run drive:setup` ile klasörleri yeni hesapta oluştur.

---

## Tüm sınırlar ve limitler

### Dosya türleri ve boyutlar

| Tür | Kabul edilen formatlar | Dosya başına boyut | Tek seferde adet | Değiştirmek için |
|---|---|---|---|---|
| **Fotoğraf** | JPG/JPEG, PNG, HEIC, HEIF, WEBP, AVIF, GIF | **30 MB** | **20** | `NEXT_PUBLIC_MAX_PHOTO_SIZE_MB`, `NEXT_PUBLIC_MAX_PHOTOS_PER_UPLOAD` |
| **Video** | MP4, MOV, M4V, WEBM, 3GP | **300 MB** | **5** | `NEXT_PUBLIC_MAX_VIDEO_SIZE_MB`, `NEXT_PUBLIC_MAX_VIDEOS_PER_UPLOAD` |
| **Ses** | Dosya seçilmez, tarayıcıda kaydedilir. iPhone ve Chrome: M4A; Firefox: OGG/WEBM. Sunucu WEBM, M4A/MP4, MP3, OGG, WAV, AAC kabul eder. | **25 MB**, en fazla **3 dakika** | 1 kayıt | `NEXT_PUBLIC_MAX_AUDIO_SIZE_MB`; süre: `lib/upload/config.ts` → `audioMaxDurationSeconds` |
| **Not** | Düz metin (`.txt`, UTF-8) | **1000 karakter** | 1 not | `lib/upload/config.ts` → `noteMaxLength` |

**Desteklenmeyenler:** RAW/DNG fotoğraflar, MKV/AVI videolar, telefonda hazır duran bir ses dosyasını yüklemek (yalnızca uygulama içinde kayıt var).

> Kontrol, tarayıcının bildirdiği dosya tipine (MIME) göre yapılır. Bazı telefonlar HEIC fotoğraflar için tipi boş gönderir; bu durumda tip dosya uzantısından anlaşılır.

### İstek limitleri (kötüye kullanım koruması)

IP adresi başına, **dakikada** en fazla:

| Uç nokta | Limit |
|---|---|
| Fotoğraf yükleme oturumu (her fotoğraf 1 oturum) | 300 |
| Video yükleme oturumu | 60 |
| Ses yükleme oturumu | 60 |
| Not gönderimi | 60 |

Bu limitler bilerek geniş tutuldu. Salon Wi-Fi'ındaki misafirler aynı IP'yi paylaşır; mobil operatörler de çok sayıda kullanıcıyı aynı IP'nin arkasına koyabilir (CGNAT). Limitler sunucu belleğinde tutulduğu için Vercel'de her sunucu örneğinin kendi sayacı vardır; yani kesin değil, yaklaşık bir korumadır. Değerler `app/api/events/[slug]/*/route.ts` dosyalarındadır.

### Yükleme davranışı

| Konu | Değer |
|---|---|
| Tek bir yükleme isteği için zaman aşımı | 30 dakika |
| Bağlantı kopunca aynı oturumda devam etme denemesi | En fazla 6 (bekleme 1 sn'den başlayıp 15 sn'ye kadar artar) |
| Devam edilemezse yeni oturumla baştan gönderme | En fazla 2 kez |
| Telefonun tekrar çevrimiçi olmasını bekleme süresi | Her seferinde en fazla 2 dakika |
| Dosya adı uzunluğu | En fazla 255 karakter |
| Drive'daki dosya adları | `foto-…`, `video-…`, `ses-…`, `not-…` + zaman damgası + rastgele ek. Orijinal dosya adı saklanmaz. |

### Dış servislerin sınırları

| Servis | Sınır | Not |
|---|---|---|
| **Google Drive depolama** | Ücretsiz hesapta **15 GB** (Gmail ve Google Fotoğraflar ile ortak) | 300 MB'lık videolar kotayı hızla doldurabilir. `npm run drive:setup` boş alanı gösterir. Gerekirse Google One ile artırılabilir (ücretli). |
| **OAuth "Testing" modu** | Refresh token **7 gün** geçerli, en fazla 100 test kullanıcısı | Asıl etkinlikten önce **Publish app** yapılmalı (bkz. Adım B). |
| **`drive.file` izni** | Uygulama **yalnızca kendi oluşturduğu** dosya ve klasörleri görebilir | Drive'da elle aynı isimde klasör açarsan uygulama onu görmez, kendi klasörünü oluşturur. Etkinlik klasörünün **adını değiştirme**; uygulama klasörü adıyla bulur ve bulamazsa yenisini açar. Silinirse yeniden oluşturur. |
| **Vercel istek gövdesi** | 4.5 MB | Bizi etkilemez, çünkü dosyalar sunucudan geçmez. Notlar 1000 karakterle sınırlı. |
| **Vercel Hobby (ücretsiz) plan** | Yalnızca **ticari olmayan, kişisel** kullanım | Ücretli bir hizmet olarak sunulacaksa Pro plan gerekir. |
| **Mikrofon** | Yalnızca HTTPS veya localhost | Vercel'de HTTPS otomatik gelir. |

---

## Yayınlama (Vercel)

1. Kodu GitHub'a gönder.
2. [vercel.com](https://vercel.com)'a GitHub ile giriş yap → **Add New → Project** → repoyu **Import** et. Framework otomatik olarak Next.js seçilir.
3. **Environment Variables** bölümüne `.env.local` içindeki değerleri gir:
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`
   - `NEXT_PUBLIC_APP_URL` = Vercel'in vereceği adres (ör. `https://ani-yukleme-qr.vercel.app`)
   - İstersen `NEXT_PUBLIC_MAX_*` limitleri
4. **Deploy** de. Sonraki her `git push`'ta site otomatik güncellenir.
5. `NEXT_PUBLIC_APP_URL` değerini sonradan değiştirirsen **Redeploy** gerekir (`NEXT_PUBLIC_` değerleri build sırasında koda gömülür).

---

## Sorun giderme

| Belirti | Olası sebep | Çözüm |
|---|---|---|
| `drive:setup` → `invalid_grant` | Token `.env.local` dosyasına kaydedilmedi, yanlış kopyalandı veya 7 gün doldu. | Dosyayı kaydettiğinden emin ol. Gerekirse `npm run drive:token` komutunu tekrar çalıştır. |
| Sitede "Yükleme sistemi şu anda hazır değil" | `GOOGLE_*` değişkenlerinden biri eksik. | `.env.local` dosyasını (Vercel'de Environment Variables'ı) kontrol et, sunucuyu yeniden başlat. |
| Yüklemede "Bu sayfadan yükleme yapılamıyor" (403) | Site, `NEXT_PUBLIC_APP_URL` / `ALLOWED_ORIGINS` dışında bir adresten açıldı. | Kullandığın adresi bu değişkenlerden birine ekle. |
| `drive:token` → "GOOGLE_CLIENT_ID ... bulunamadı" | `.env.local` yok veya değerler boş. | `.env.local` dosyasını proje kök klasöründe oluştur ve doldur. |
| `drive:token` → `redirect_uri_mismatch` | Client tipi "Web application" seçilmiş. | Google Cloud'da **Desktop app** tipinde yeni bir client oluştur. |
| Konsolda "A tree hydrated but some attributes..." | Bir tarayıcı eklentisi sayfaya özellik ekliyor. | `<body>` üzerinde bastırıldı. Görmeye devam edersen gizli sekmede dene. |
| Ses kaydı başlamıyor | HTTP üzerinden açıldı veya mikrofon izni verilmedi. | HTTPS kullan, tarayıcı ayarlarından mikrofon izni ver. |

Sunucu tarafındaki hatalar (Drive'dan gelen yanıtlar dahil) `npm run dev` terminaline ve Vercel → **Logs** ekranına `[upload:...]` önekiyle yazılır.

---

## Proje yapısı

```
app/
  api/events/[slug]/
    photos/route.ts     videos/route.ts     audio/route.ts   → yükleme oturumu açar
    notes/route.ts                                           → notu .txt olarak kaydeder
  event/[slug]/page.tsx   → etkinlik sayfası
  layout.tsx, page.tsx, not-found.tsx
components/
  EventHub.tsx            → ana ekran ve görünümler arası geçiş
  upload/                 → Fotoğraf, Video, Not, Ses ekranları
  ui/                     → ortak arayüz parçaları
lib/
  events.ts               → etkinlik tanımları (isimler, tarih, Drive klasör adı)
  google/drive.ts         → Google Drive istemcisi (token, klasör, yükleme) — YALNIZCA SUNUCU
  upload/
    client-upload.ts      → tarayıcıdan Drive'a yükleme, kaldığı yerden devam
    media-route.ts        → foto/video/ses route'larının ortak mantığı
    storage.ts            → dosya adlandırma, klasör seçimi
    validation.ts         → format ve boyut kontrolleri
    config.ts             → limitler, kabul edilen formatlar
    rate-limit.ts, request.ts
scripts/
  get-refresh-token.mjs   → npm run drive:token
  drive-setup.ts          → npm run drive:setup
types/memory.ts
```

### Etkinlik ekleme / düzenleme

Etkinlikler `lib/events.ts` dosyasında tanımlıdır (isimler, tarih, alt başlık, Drive klasör adı). Tarayıcı sekmesindeki başlık şimdilik `app/layout.tsx` içinde ayrıca yazılıdır. Yeni bir etkinlik ekledikten sonra `npm run drive:setup` komutunu çalıştır.

---

## Değişiklik geçmişi

### Aralık 2026: Google Drive entegrasyonu ve yükleme altyapısı

**Depolama**
- Yüklemeler artık gerçekten Google Drive'a kaydediliyor (önceden dosyalar doğrulanıp atılıyordu).
- Dosyalar telefondan doğrudan Google'a gidiyor (resumable upload). Sunucu yalnızca doğrulama yapıp yükleme oturumu açıyor.
- Notlar UTF-8 `.txt` dosyası olarak kaydediliyor.
- Etkinlik klasörü ve alt klasörler otomatik oluşturuluyor. Klasör Drive'dan silinirse yeniden oluşturuluyor.
- Drive ayarları eksikse sahte "başarılı" yanıt yerine açık bir hata dönüyor. Hatalar sunucu loguna yazılıyor.

**Mobil veri ve kopan bağlantılar**
- Bağlantı koparsa telefonun tekrar internete bağlanması bekleniyor ve yükleme kaldığı yerden devam ediyor. Bu mümkün değilse yeni oturumla baştan gönderiliyor.
- Ekranda "Bağlantı bekleniyor..." durumu gösteriliyor.
- Uzun yüklemelerde ekranın kapanması engelleniyor (Wake Lock).

**Özellikler**
- **Çoklu video:** tek seferde 5 videoya kadar seçim, her video için ayrı ilerleme göstergesi, başarısız olanı tek tek tekrar deneme, iptal edip sonra devam etme.
- Yeni formatlar: fotoğrafta AVIF ve GIF, videoda M4V ve 3GP.
- Limitler yükseltildi: fotoğraf 15 → 30 MB, video 150 → 300 MB.

**Güvenlik**
- Yükleme oturumu yalnızca sitenin kendi adresinden gelen isteklerle açılabiliyor (Origin kontrolü).
- Google izni en dar kapsamla (`drive.file`) alınıyor: uygulama yalnızca kendi oluşturduğu dosyaları görebilir.
- İstek limitleri ortak IP senaryosuna (salon Wi-Fi'ı, mobil operatör CGNAT) göre ayarlandı.

**Geliştirici deneyimi**
- `npm run drive:token` ve `npm run drive:setup` script'leri eklendi.
- Foto, video ve ses route'ları tek bir ortak handler'da toplandı.
- Tarayıcı eklentisi kaynaklı hydration uyarısı giderildi.
- Kullanılmayan `serverActions.bodySizeLimit` ayarı kaldırıldı.

### İlk sürüm
- Mobil öncelikli arayüz; fotoğraf, video, not ve ses akışları.

---

## Durum

🚧 Geliştirme devam ediyor. Sıradaki işler: QR erişim anahtarı, QR kod üretimi, Vercel yayını.

## Geliştirenler

- Dilara Karaca: arayüz ve yükleme akışları
- Barkın Gümüş: Google Drive entegrasyonu ve yükleme altyapısı
