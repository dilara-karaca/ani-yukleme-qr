/**
 * Generates the QR codes guests will scan:  qr/<slug>.png  and  qr/<slug>.svg
 * Each QR contains the event link WITH its access key: <APP_URL>/event/<slug>?k=<key>
 *
 *   npm run qr                                   → uses NEXT_PUBLIC_APP_URL
 *   npm run qr -- --url https://site.vercel.app  → overrides the base URL
 *
 * The qr/ folder is git-ignored because the images contain the access key.
 */
import fs from "node:fs";
import path from "node:path";
import QRCode from "qrcode";
import { EVENTS } from "../lib/events";
import { generateAccessKey, getEventAccessKey } from "../lib/events-access";

const OUTPUT_DIR = path.join(process.cwd(), "qr");
const INK = "#2c2420"; // same dark tone as the site's text, prints well

function readBaseUrl(): string {
  const flagIndex = process.argv.indexOf("--url");
  const raw =
    flagIndex !== -1 ? process.argv[flagIndex + 1] : process.env.NEXT_PUBLIC_APP_URL;
  if (!raw) {
    console.error("❌ Site adresi yok. .env.local içine NEXT_PUBLIC_APP_URL yaz veya --url ver.");
    process.exit(1);
  }
  try {
    return new URL(raw).origin;
  } catch {
    console.error(`❌ Geçersiz adres: ${raw}`);
    process.exit(1);
  }
}

async function main() {
  const baseUrl = readBaseUrl();
  const host = new URL(baseUrl).hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    console.warn(
      "⚠️  Adres localhost. Bu QR yalnızca bu bilgisayarda çalışır, telefonlarda AÇILMAZ.\n" +
        "   Baskı için Vercel adresiyle üret:  npm run qr -- --url https://<site>.vercel.app\n"
    );
  }

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  let missingKey = false;

  for (const event of Object.values(EVENTS)) {
    const key = getEventAccessKey(event.slug);
    if (!key) {
      missingKey = true;
      console.error(
        `❌ "${event.slug}" için erişim anahtarı yok. .env.local içine şunu ekleyebilirsin:\n` +
          `   EVENT_ACCESS_KEYS=${event.slug}:${generateAccessKey()}\n`
      );
      continue;
    }

    const url = `${baseUrl}/event/${event.slug}?k=${encodeURIComponent(key)}`;
    const options = {
      errorCorrectionLevel: "M" as const, // survives small print defects / scratches
      margin: 2, // quiet zone (white border) scanners need
      color: { dark: INK, light: "#ffffff" },
    };

    const pngPath = path.join(OUTPUT_DIR, `${event.slug}.png`);
    const svgPath = path.join(OUTPUT_DIR, `${event.slug}.svg`);
    await QRCode.toFile(pngPath, url, { ...options, type: "png", width: 2000 });
    fs.writeFileSync(svgPath, await QRCode.toString(url, { ...options, type: "svg" }));

    console.log(`✅ ${event.title}`);
    console.log(`   Link: ${url}`);
    console.log(`   PNG : ${pngPath}  (2000×2000, baskı için)`);
    console.log(`   SVG : ${svgPath}  (vektör, tasarım programları için)\n`);
  }

  if (missingKey) process.exit(1);
  console.log("⚠️  Bu dosyalar erişim anahtarını içerir; herkese açık bir yere yükleme.");
}

main().catch((error) => {
  console.error("❌ QR üretilemedi:", error);
  process.exit(1);
});
