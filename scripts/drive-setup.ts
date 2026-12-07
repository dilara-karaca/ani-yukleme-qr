/**
 * Checks the Google Drive connection and creates the folder tree for every event:
 *   <driveFolderName>/Fotoğraflar, Videolar, Notlar, Sesler
 *
 * Run it once after setting the env variables, and again whenever the Drive account changes:
 *   npm run drive:setup
 */
import { EVENTS } from "../lib/events";
import { DRIVE_SUBFOLDERS } from "../lib/upload/config";
import {
  DriveError,
  ensureFolderPath,
  getAccessToken,
  getAccountInfo,
  isDriveConfigured,
} from "../lib/google/drive";

function formatGb(bytes: number): string {
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}

async function main() {
  if (!isDriveConfigured()) {
    console.error(
      "❌ GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET veya GOOGLE_REFRESH_TOKEN eksik (.env.local)."
    );
    process.exit(1);
  }

  await getAccessToken();
  console.log("✅ Google bağlantısı çalışıyor.");

  const account = await getAccountInfo();
  if (account?.email) console.log(`   Hesap: ${account.email}`);
  if (account?.usageBytes !== undefined && account.limitBytes) {
    const free = account.limitBytes - account.usageBytes;
    console.log(
      `   Depolama: ${formatGb(account.usageBytes)} / ${formatGb(account.limitBytes)} kullanılıyor (boş: ${formatGb(free)})`
    );
    if (free < 5 * 1024 ** 3) {
      console.warn("   ⚠️  5 GB'tan az boş alan var. Düğün videoları için yetmeyebilir.");
    }
  }

  for (const event of Object.values(EVENTS)) {
    console.log(`\n📁 ${event.driveFolderName}`);
    for (const subfolder of Object.values(DRIVE_SUBFOLDERS)) {
      const id = await ensureFolderPath(event.driveFolderName, subfolder);
      console.log(`   ✓ ${subfolder}: https://drive.google.com/drive/folders/${id}`);
    }
  }

  console.log("\nHazır! Artık `npm run dev` ile siteyi açıp yükleme deneyebilirsin.");
}

main().catch((error) => {
  if (error instanceof DriveError) {
    console.error(`❌ ${error.message}`);
    if (error.status) console.error(`   HTTP ${error.status}`);
    if (error.detail) console.error(`   ${error.detail}`);
  } else {
    console.error("❌ Beklenmeyen hata:", error);
  }
  process.exit(1);
});
