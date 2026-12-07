/**
 * Browser helper: the access key travels in the page URL (`?k=...`, from the QR code)
 * and is sent to our API as a header with every upload request.
 */
export const ACCESS_KEY_HEADER = "x-event-key";

export function getAccessHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const key = new URLSearchParams(window.location.search).get("k");
  return key ? { [ACCESS_KEY_HEADER]: key } : {};
}
