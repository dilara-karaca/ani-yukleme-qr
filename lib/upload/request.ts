import { NextResponse } from "next/server";
import type { UploadApiResponse } from "@/types/memory";

function toOrigin(value: string | undefined | null): string | null {
  if (!value) return null;
  try {
    return new URL(value.trim()).origin;
  } catch {
    return null;
  }
}

/**
 * Returns the request's Origin if it is our own site, otherwise null.
 * Google needs the browser origin when the upload session is created so that it answers the
 * browser's later PUT with the right CORS headers. Checking it here also blocks other websites
 * from opening upload sessions with our credentials.
 */
export function resolveTrustedOrigin(request: Request): string | null {
  const origin = toOrigin(request.headers.get("origin"));
  if (!origin) return null;

  const allowed = new Set<string>();

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto =
    request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  if (host) allowed.add(`${proto}://${host}`);

  const configured = [
    process.env.NEXT_PUBLIC_APP_URL,
    ...(process.env.ALLOWED_ORIGINS ?? "").split(","),
  ];
  for (const entry of configured) {
    const normalized = toOrigin(entry);
    if (normalized) allowed.add(normalized);
  }

  return allowed.has(origin) ? origin : null;
}

export function jsonError(
  status: number,
  message: string,
  error: string,
  headers?: HeadersInit
): NextResponse<UploadApiResponse> {
  return NextResponse.json<UploadApiResponse>({ ok: false, message, error }, { status, headers });
}

export const ACCESS_DENIED_ERROR =
  "Bu bağlantı geçersiz. Lütfen masadaki QR kodu tekrar okutun.";

export const STORAGE_NOT_CONFIGURED_ERROR =
  "Yükleme sistemi şu anda hazır değil. Lütfen biraz sonra tekrar deneyin.";
