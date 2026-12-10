/**
 * Minimal Google Drive v3 client built on fetch (no heavy `googleapis` dependency).
 *
 * SERVER-ONLY: this module reads secrets from process.env. Never import it from a
 * "use client" component.
 *
 * Auth model: OAuth 2.0 refresh token of a personal Google account, scope `drive.file`.
 * (Service accounts have no Drive storage quota, so they cannot own uploaded files.)
 * With `drive.file`, the app can only see files/folders it created itself.
 */

const GOOGLE_TOKEN_URL =
  process.env.GOOGLE_OAUTH_TOKEN_URL_OVERRIDE ?? "https://oauth2.googleapis.com/token";
// Overrides exist only for local tests against a mock server. Leave them unset in real use.
const GOOGLE_API_BASE =
  process.env.GOOGLE_API_BASE_URL_OVERRIDE ?? "https://www.googleapis.com";

const FOLDER_MIME_TYPE = "application/vnd.google-apps.folder";

export class DriveError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly detail?: string
  ) {
    super(message);
    this.name = "DriveError";
  }
}

export function isDriveConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REFRESH_TOKEN
  );
}

/* ------------------------------------------------------------------ */
/* Access token (cached per server instance)                           */
/* ------------------------------------------------------------------ */

let cachedToken: { value: string; expiresAt: number } | null = null;
let inflightToken: Promise<string> | null = null;

async function fetchAccessToken(): Promise<string> {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REFRESH_TOKEN) {
    throw new DriveError("Google Drive environment variables are missing.");
  }

  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      refresh_token: GOOGLE_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });

  const text = await response.text();
  if (!response.ok) {
    const hint = text.includes("invalid_grant")
      ? " Refresh token is invalid or expired (apps in 'Testing' status get tokens that expire after 7 days). Run `npm run drive:token` again."
      : "";
    throw new DriveError(`Could not refresh Google access token.${hint}`, response.status, text);
  }

  const data = JSON.parse(text) as { access_token: string; expires_in: number };
  cachedToken = {
    value: data.access_token,
    // Refresh one minute early to avoid using a token that expires mid-request
    expiresAt: Date.now() + (data.expires_in - 60) * 1000,
  };
  return data.access_token;
}

export async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.value;
  }
  // Concurrent requests share one refresh call instead of hammering the token endpoint
  if (!inflightToken) {
    inflightToken = fetchAccessToken().finally(() => {
      inflightToken = null;
    });
  }
  return inflightToken;
}

async function driveFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getAccessToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return fetch(`${GOOGLE_API_BASE}${path}`, { ...init, headers, cache: "no-store" });
}

async function ensureOk(response: Response, action: string): Promise<void> {
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new DriveError(`Drive request failed: ${action}`, response.status, detail);
  }
}

/* ------------------------------------------------------------------ */
/* Folders                                                             */
/* ------------------------------------------------------------------ */

function escapeQueryValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

async function findFolder(name: string, parentId: string): Promise<string | null> {
  const q = [
    `name = '${escapeQueryValue(name)}'`,
    `mimeType = '${FOLDER_MIME_TYPE}'`,
    `'${escapeQueryValue(parentId)}' in parents`,
    "trashed = false",
  ].join(" and ");

  const params = new URLSearchParams({
    q,
    fields: "files(id,name)",
    orderBy: "createdTime",
    pageSize: "10",
    spaces: "drive",
  });

  const response = await driveFetch(`/drive/v3/files?${params}`);
  await ensureOk(response, `find folder "${name}"`);
  const data = (await response.json()) as { files?: Array<{ id: string }> };
  return data.files?.[0]?.id ?? null;
}

async function createFolder(name: string, parentId: string): Promise<string> {
  const response = await driveFetch("/drive/v3/files?fields=id", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8" },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME_TYPE, parents: [parentId] }),
  });
  await ensureOk(response, `create folder "${name}"`);
  const data = (await response.json()) as { id: string };
  return data.id;
}

// Memoized per server instance: parallel uploads wait on the same promise,
// so one instance never creates the same folder twice.
const folderCache = new Map<string, Promise<string>>();

function ensureFolder(name: string, parentId: string): Promise<string> {
  const key = `${parentId}/${name}`;
  const cached = folderCache.get(key);
  if (cached) return cached;

  const promise = (async () => {
    const existing = await findFolder(name, parentId);
    return existing ?? createFolder(name, parentId);
  })();

  folderCache.set(key, promise);
  // Do not cache failures, so the next request can retry
  promise.catch(() => folderCache.delete(key));
  return promise;
}

/** Forget cached folder ids (e.g. someone deleted or trashed a folder in Drive). */
export function clearFolderCache(): void {
  folderCache.clear();
}

/**
 * Runs `action` with the folder id; if Drive says the folder no longer exists (404),
 * clears the cache, re-creates the folder path once and retries.
 */
export async function withFolder<T>(
  rootName: string,
  subName: string,
  action: (folderId: string) => Promise<T>
): Promise<T> {
  try {
    return await action(await ensureFolderPath(rootName, subName));
  } catch (error) {
    if (!(error instanceof DriveError) || error.status !== 404) throw error;
    clearFolderCache();
    return action(await ensureFolderPath(rootName, subName));
  }
}

/**
 * Ensures `<rootName>/<subName>` exists in the account's My Drive and returns the sub folder id.
 * Run `npm run drive:setup` once before the event so folders already exist before guests arrive.
 */
export async function ensureFolderPath(rootName: string, subName: string): Promise<string> {
  const rootId = await ensureFolder(rootName, "root");
  return ensureFolder(subName, rootId);
}

/* ------------------------------------------------------------------ */
/* Uploads                                                             */
/* ------------------------------------------------------------------ */

/**
 * Opens a resumable upload session. The returned URL lets the BROWSER upload the bytes directly
 * to Google, so large videos never pass through our server (Vercel caps request bodies at 4.5 MB).
 * The session URL is a short-lived credential for this single file only.
 */
export async function createResumableUploadSession(params: {
  folderId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  /** Browser origin; Google uses it to send CORS headers for the later browser PUT */
  origin: string;
  /** Optional Drive file description (e.g. guest name for audio) */
  description?: string;
}): Promise<string> {
  const metadata: {
    name: string;
    parents: string[];
    description?: string;
  } = {
    name: params.fileName,
    parents: [params.folderId],
  };
  if (params.description) {
    metadata.description = params.description;
  }

  const response = await driveFetch(
    "/upload/drive/v3/files?uploadType=resumable&fields=id,name,size",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": params.mimeType,
        "X-Upload-Content-Length": String(params.sizeBytes),
        Origin: params.origin,
      },
      body: JSON.stringify(metadata),
    }
  );
  await ensureOk(response, `create upload session for "${params.fileName}"`);

  const location = response.headers.get("location");
  if (!location) {
    throw new DriveError("Drive did not return an upload session URL.");
  }
  return location;
}

/** Uploads a small UTF-8 text file in a single multipart request (used for guest notes). */
export async function uploadTextFile(params: {
  folderId: string;
  fileName: string;
  content: string;
}): Promise<{ id: string }> {
  const boundary = `note-boundary-${crypto.randomUUID()}`;
  const metadata = JSON.stringify({
    name: params.fileName,
    parents: [params.folderId],
    mimeType: "text/plain",
  });

  const body = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    metadata,
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "",
    params.content,
    `--${boundary}--`,
    "",
  ].join("\r\n");

  const response = await driveFetch("/upload/drive/v3/files?uploadType=multipart&fields=id", {
    method: "POST",
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body,
  });
  await ensureOk(response, `upload note "${params.fileName}"`);
  return (await response.json()) as { id: string };
}

/** Best-effort account info, used by the setup script to show which account is connected. */
export async function getAccountInfo(): Promise<{
  email?: string;
  usageBytes?: number;
  limitBytes?: number;
} | null> {
  const response = await driveFetch(
    "/drive/v3/about?fields=user(emailAddress),storageQuota(limit,usage)"
  );
  if (!response.ok) return null;
  const data = (await response.json()) as {
    user?: { emailAddress?: string };
    storageQuota?: { limit?: string; usage?: string };
  };
  return {
    email: data.user?.emailAddress,
    usageBytes: data.storageQuota?.usage ? Number(data.storageQuota.usage) : undefined,
    limitBytes: data.storageQuota?.limit ? Number(data.storageQuota.limit) : undefined,
  };
}
