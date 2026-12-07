"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink px-6 py-2.5 text-sm font-medium text-ivory shadow-[0_6px_20px_rgba(44,36,32,0.14)] transition-all hover:bg-ink/90 active:scale-[0.99]"
    >
      <Printer className="h-4 w-4" />
      <span>Yazdır / PDF olarak kaydet</span>
    </button>
  );
}
