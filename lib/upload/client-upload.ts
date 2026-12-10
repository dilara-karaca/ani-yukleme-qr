import type {
  MemoryCategory,
  UploadApiResponse,
  UploadSessionRequest,
  UploadSuccessItem,
} from "@/types/memory";

type MediaCategory = Exclude<MemoryCategory, "notes">;

export type UploadStatus = "uploading" | "reconnecting";

export interface DirectUploadOptions {
  eventSlug: string;
  category: MediaCategory;
  file: File;
  /** Required for audio: guest display name stored with the Drive file */
  guestName?: string;
  onProgress?: (percent: number) => void;
  /** "reconnecting" while the connection is down and the upload waits to resume */
  onStatusChange?: (status: UploadStatus) => void;
  signal?: AbortSignal;
}

/** How many times one upload session may be resumed after a connection drop */
const MAX_RESUME_ATTEMPTS = 6;
/** How many fresh sessions we may open if a session cannot be resumed */
const MAX_SESSION_RESTARTS = 2;
/** Max time to wait for the phone to come back online before giving up */
const OFFLINE_WAIT_MS = 2 * 60 * 1000;

const ABORT_MESSAGE = "Yükleme iptal edildi.";
const NETWORK_MESSAGE =
  "İnternet bağlantısı kesildi. Bağlantınızı kontrol edip tekrar deneyin; dosyanız telefonunuzda duruyor.";

function abortError(): Error {
  const error = new Error(ABORT_MESSAGE);
  error.name = "AbortError";
  return error;
}

/** Network-level failure: worth resuming the same session */
class RetryableUploadError extends Error {}
/** Session is gone or its state is unknown: open a new session and start over */
class RestartSessionError extends Error {}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(abortError());
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Resolves when the browser reports it is online again (or after a timeout). */
function waitForOnline(signal?: AbortSignal): Promise<void> {
  if (typeof navigator === "undefined" || navigator.onLine) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      window.removeEventListener("online", onOnline);
      signal?.removeEventListener("abort", onAbort);
    };
    const onOnline = () => {
      cleanup();
      resolve();
    };
    const onAbort = () => {
      cleanup();
      reject(abortError());
    };
    const timer = setTimeout(() => {
      cleanup();
      resolve(); // try anyway; the request itself will tell us if we are still offline
    }, OFFLINE_WAIT_MS);
    window.addEventListener("online", onOnline);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Keeps the screen awake during long uploads. On phones, a locked screen often pauses
 * or kills an upload. Unsupported browsers simply skip it.
 */
async function acquireWakeLock(): Promise<{ release: () => Promise<void> } | null> {
  try {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
    };
    return (await nav.wakeLock?.request("screen")) ?? null;
  } catch {
    return null;
  }
}

function sessionErrorMessage(status: number, payload: UploadApiResponse | null): string {
  if (payload?.error) return payload.error;
  if (status === 413) return "Dosya boyutu izin verilen limiti aşıyor.";
  if (status === 429) return "Çok fazla deneme yapıldı. Lütfen biraz bekleyip tekrar deneyin.";
  return "Yükleme başlatılamadı. Lütfen tekrar deneyin.";
}

/** Step 1: ask our API for a one-time Google Drive upload URL (only metadata is sent). */
async function requestUploadSession(
  options: DirectUploadOptions
): Promise<{ uploadUrl: string; contentType: string; item: UploadSuccessItem }> {
  const body: UploadSessionRequest = {
    fileName: options.file.name,
    mimeType: options.file.type,
    size: options.file.size,
    ...(options.guestName ? { name: options.guestName } : {}),
  };

  let response: Response;
  try {
    response = await fetch(
      `/api/events/${encodeURIComponent(options.eventSlug)}/${options.category}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: options.signal,
      }
    );
  } catch (error) {
    if (options.signal?.aborted) throw abortError();
    throw new RetryableUploadError(NETWORK_MESSAGE, { cause: error });
  }

  let payload: UploadApiResponse | null = null;
  try {
    payload = (await response.json()) as UploadApiResponse;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.ok || !payload.uploadUrl || !payload.items?.[0]) {
    throw new Error(sessionErrorMessage(response.status, payload));
  }

  return {
    uploadUrl: payload.uploadUrl,
    contentType: payload.contentType || options.file.type || "application/octet-stream",
    item: payload.items[0],
  };
}

/**
 * Low-level XHR PUT to the session URL. XHR (not fetch) because only XHR reports upload progress.
 * Returns the HTTP status; network failures reject with RetryableUploadError.
 */
function xhrPut(params: {
  url: string;
  body: Blob | null;
  headers: Record<string, string>;
  onUploadProgress?: (loaded: number) => void;
  signal?: AbortSignal;
}): Promise<XMLHttpRequest> {
  return new Promise((resolve, reject) => {
    if (params.signal?.aborted) return reject(abortError());

    const xhr = new XMLHttpRequest();
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      params.signal?.removeEventListener("abort", onAbort);
      fn();
    };
    function onAbort() {
      xhr.abort();
      finish(() => reject(abortError()));
    }
    params.signal?.addEventListener("abort", onAbort, { once: true });

    if (params.onUploadProgress) {
      xhr.upload.addEventListener("progress", (event) => params.onUploadProgress?.(event.loaded));
    }
    xhr.addEventListener("load", () => finish(() => resolve(xhr)));
    xhr.addEventListener("error", () =>
      finish(() => reject(new RetryableUploadError(NETWORK_MESSAGE)))
    );
    xhr.addEventListener("timeout", () =>
      finish(() => reject(new RetryableUploadError(NETWORK_MESSAGE)))
    );

    xhr.open("PUT", params.url);
    for (const [key, value] of Object.entries(params.headers)) {
      xhr.setRequestHeader(key, value);
    }
    xhr.timeout = 30 * 60 * 1000; // Large videos on slow mobile data can take a while
    xhr.send(params.body);
  });
}

/**
 * Asks Google how many bytes it already has for this session.
 * Returns the next byte offset, or "complete" if the file is already fully stored.
 */
async function queryUploadedOffset(
  uploadUrl: string,
  size: number,
  signal?: AbortSignal
): Promise<number | "complete"> {
  const xhr = await xhrPut({
    url: uploadUrl,
    body: null,
    headers: { "Content-Range": `bytes */${size}` },
    signal,
  });

  if (xhr.status === 200 || xhr.status === 201) return "complete";
  if (xhr.status === 308) {
    // "Range: bytes=0-12345" means bytes 0..12345 are stored. No header means nothing stored
    // OR the header is not readable cross-origin; we cannot tell, so start a fresh session.
    const range = xhr.getAllResponseHeaders().match(/^range:\s*bytes=0-(\d+)/im);
    if (range) return Number(range[1]) + 1;
    throw new RestartSessionError("Upload offset unknown");
  }
  if (xhr.status === 404 || xhr.status === 410) throw new RestartSessionError("Session expired");
  if (xhr.status >= 500) throw new RetryableUploadError(NETWORK_MESSAGE);
  throw new Error("Dosya kaydedilemedi. Lütfen tekrar deneyin.");
}

/**
 * Step 2: sends the file bytes directly to Google Drive. If the connection drops
 * (common on mobile data while moving around the venue), it waits until the phone is
 * back online, asks Google how much already arrived and continues from there.
 */
async function sendWithResume(params: {
  uploadUrl: string;
  file: File;
  contentType: string;
  onProgress?: (percent: number) => void;
  onStatusChange?: (status: UploadStatus) => void;
  signal?: AbortSignal;
}): Promise<void> {
  const { uploadUrl, file, contentType, onProgress, onStatusChange, signal } = params;
  const size = file.size;
  let offset = 0;
  let attempts = 0;

  const report = (sentBytes: number) => {
    // Keep at most 99% until Google confirms the file was saved, never below the 5% session step
    const percent = Math.round(((offset + sentBytes) / size) * 100);
    onProgress?.(Math.max(5, Math.min(99, percent)));
  };

  while (true) {
    try {
      const headers: Record<string, string> = { "Content-Type": contentType };
      if (offset > 0) headers["Content-Range"] = `bytes ${offset}-${size - 1}/${size}`;

      const xhr = await xhrPut({
        url: uploadUrl,
        body: offset > 0 ? file.slice(offset) : file,
        headers,
        onUploadProgress: report,
        signal,
      });

      if (xhr.status === 200 || xhr.status === 201) {
        onProgress?.(100);
        return;
      }
      if (xhr.status === 308 || xhr.status >= 500) {
        throw new RetryableUploadError(NETWORK_MESSAGE);
      }
      if (xhr.status === 404 || xhr.status === 410) {
        throw new RestartSessionError("Session expired");
      }
      throw new Error("Dosya kaydedilemedi. Lütfen tekrar deneyin.");
    } catch (error) {
      if (!(error instanceof RetryableUploadError)) throw error;
      if (attempts >= MAX_RESUME_ATTEMPTS) throw new Error(NETWORK_MESSAGE);
      attempts += 1;

      onStatusChange?.("reconnecting");
      await waitForOnline(signal);
      await sleep(Math.min(1000 * 2 ** (attempts - 1), 15000), signal);

      // Ask Google where to continue; network errors here just count as another attempt
      let next: number | "complete";
      try {
        next = await queryUploadedOffset(uploadUrl, size, signal);
      } catch (queryError) {
        if (queryError instanceof RetryableUploadError) continue;
        throw queryError;
      }
      onStatusChange?.("uploading");
      if (next === "complete") {
        onProgress?.(100);
        return;
      }
      offset = next;
      report(0);
    }
  }
}

/**
 * Uploads a photo / video / audio file:
 *   1) our API validates the metadata and opens a Drive upload session,
 *   2) the browser streams the file straight to Google, resuming after connection drops.
 * Large files never touch our server, so hosting body-size limits do not apply.
 */
export async function uploadFileDirect(options: DirectUploadOptions): Promise<UploadSuccessItem> {
  const wakeLock = await acquireWakeLock();
  try {
    for (let restart = 0; ; restart += 1) {
      try {
        options.onProgress?.(2);
        const session = await requestUploadSession(options);
        options.onStatusChange?.("uploading");
        options.onProgress?.(5);

        await sendWithResume({
          uploadUrl: session.uploadUrl,
          file: options.file,
          contentType: session.contentType,
          onProgress: options.onProgress,
          onStatusChange: options.onStatusChange,
          signal: options.signal,
        });
        return session.item;
      } catch (error) {
        const canRestart =
          restart < MAX_SESSION_RESTARTS &&
          (error instanceof RestartSessionError || error instanceof RetryableUploadError);
        if (!canRestart) {
          if (error instanceof RestartSessionError) throw new Error(NETWORK_MESSAGE);
          throw error;
        }
        // Could not resume this session: open a new one and send the file from the start
        options.onStatusChange?.("reconnecting");
        await waitForOnline(options.signal);
        await sleep(1500, options.signal);
      }
    }
  } finally {
    options.onStatusChange?.("uploading");
    await wakeLock?.release().catch(() => undefined);
  }
}
