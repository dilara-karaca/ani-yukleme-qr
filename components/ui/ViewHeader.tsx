import { Ornament } from "@/components/ui/Ornament";

interface ViewHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
}

export function ViewHeader({ eyebrow, title, description }: ViewHeaderProps) {
  return (
    <header className="mb-8 text-center">
      <p className="text-[11px] font-medium tracking-[0.3em] uppercase text-gold">
        {eyebrow}
      </p>
      <h1 className="mt-3 font-serif text-[40px] leading-none font-light tracking-tight text-ink">
        {title}
      </h1>
      <Ornament className="mt-5" />
      <p className="mx-auto mt-5 max-w-[19rem] font-serif text-[19px] italic leading-snug text-ink-muted text-balance">
        {description}
      </p>
    </header>
  );
}
