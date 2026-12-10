import type { ReactNode } from "react";

interface PageShellProps {
  children: ReactNode;
  /** Decorative layer (e.g. film strip) rendered behind page content */
  decoration?: ReactNode;
}

export function PageShell({ children, decoration }: PageShellProps) {
  return (
    <div className="relative isolate flex min-h-dvh w-full flex-col overflow-hidden bg-ivory text-ink">
      {/* Yumuşak blush ve gold ışıklar — hafif, statik arka plan */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          backgroundImage:
            "radial-gradient(60rem 28rem at 50% -8rem, rgba(244,227,225,0.85), transparent 70%), radial-gradient(34rem 24rem at 110% 105%, rgba(233,222,203,0.7), transparent 70%), radial-gradient(28rem 20rem at -10% 60%, rgba(244,227,225,0.45), transparent 70%)",
        }}
      />

      {decoration}

      {/* Dekorasyon varsa içerik alttaki film bandının üstünde biter */}
      <main
        className={`relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col px-6 pt-10 sm:pt-16 ${
          decoration ? "pb-[calc(2rem+min(30vw,8.5rem))]" : "pb-8"
        }`}
      >
        {children}
      </main>

      <footer className="relative z-10 pb-6 text-center">
        <p className="text-[10px] font-light tracking-[0.28em] uppercase text-ink-muted/60">
          Developed by Dilara Karaca
        </p>
      </footer>
    </div>
  );
}
