/**
 * One-time helper: signs in to the Google account whose Drive will store the uploads
 * and prints a refresh token to put into .env.local as GOOGLE_REFRESH_TOKEN.
 *
 * Usage:  npm run drive:token
 * Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (OAuth client of type "Desktop app") in .env.local.
 */
import http from "node:http";
import crypto from "node:crypto";

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const PORT = 53682;
const REDIRECT_URI = `http://127.0.0.1:${PORT}/oauth2callback`;
// drive.file = the app can only see and manage files it created itself (least privilege)
const SCOPE = "https://www.googleapis.com/auth/drive.file";

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error(
    "\n❌ GOOGLE_CLIENT_ID ve GOOGLE_CLIENT_SECRET .env.local içinde bulunamadı.\n" +
      "   Önce Google Cloud Console'da 'Desktop app' tipinde bir OAuth client oluştur.\n"
  );
  process.exit(1);
}

const state = crypto.randomBytes(16).toString("hex");

const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
authUrl.search = new URLSearchParams({
  client_id: CLIENT_ID,
  redirect_uri: REDIRECT_URI,
  response_type: "code",
  scope: SCOPE,
  access_type: "offline", // ask for a refresh token
  prompt: "consent", // always return a refresh token, even if consent was given before
  state,
}).toString();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  if (url.pathname !== "/oauth2callback") {
    res.writeHead(404).end();
    return;
  }

  const finish = (status, message) => {
    res.writeHead(status, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`<p style="font-family:sans-serif">${message}</p>`);
    setTimeout(() => server.close(), 200);
  };

  if (url.searchParams.get("state") !== state) {
    finish(400, "Geçersiz state. Script'i yeniden çalıştır.");
    console.error("❌ State eşleşmedi, işlem iptal edildi.");
    return;
  }

  const error = url.searchParams.get("error");
  const code = url.searchParams.get("code");
  if (error || !code) {
    finish(400, `İzin verilmedi: ${error ?? "kod yok"}`);
    console.error(`❌ İzin verilmedi: ${error ?? "kod yok"}`);
    return;
  }

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        redirect_uri: REDIRECT_URI,
        grant_type: "authorization_code",
      }),
    });
    const data = await tokenResponse.json();

    if (!tokenResponse.ok || !data.refresh_token) {
      finish(500, "Token alınamadı, terminale bak.");
      console.error("❌ Token alınamadı:", data);
      return;
    }

    finish(200, "✅ Tamamlandı! Bu sekmeyi kapatıp terminale dönebilirsin.");

    console.log("\n✅ Refresh token alındı. .env.local dosyana şu satırı ekle:\n");
    console.log(`GOOGLE_REFRESH_TOKEN=${data.refresh_token}\n`);

    if (data.refresh_token_expires_in) {
      const days = Math.round(Number(data.refresh_token_expires_in) / 86400);
      console.warn(
        `⚠️  Bu token yaklaşık ${days} gün sonra geçersiz olacak.\n` +
          "   Sebep: OAuth uygulaması 'Testing' modunda. Deneme için sorun değil;\n" +
          "   asıl etkinlikten önce Google Auth Platform > Audience > 'Publish app' yapıp\n" +
          "   bu script'i TEKRAR çalıştır ve yeni token'ı kullan.\n"
      );
    }
  } catch (err) {
    finish(500, "Beklenmeyen hata, terminale bak.");
    console.error("❌ Beklenmeyen hata:", err);
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("\n1) Bu adresi tarayıcıda aç ve dosyaların kaydedileceği Google hesabıyla giriş yap:\n");
  console.log(authUrl.toString());
  console.log(
    "\n2) 'Google bu uygulamayı doğrulamadı' uyarısı çıkarsa: Gelişmiş > (uygulama adı)'na git.\n" +
      "   Bu senin kendi uygulaman olduğu için güvenli.\n\nGiriş bekleniyor...\n"
  );
});
