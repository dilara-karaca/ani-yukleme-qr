import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { AlertTriangle, Camera, Mail, Mic, Video } from "lucide-react";
import { AccessRequiredView } from "@/components/AccessRequiredView";
import { PrintButton } from "@/components/card/PrintButton";
import { getEventAccessKey, hasEventAccess } from "@/lib/events-access";
import { getEventBySlug } from "@/lib/events";

/**
 * Printable QR card: /event/<slug>/kart?k=<key>
 * The QR always encodes the address this page was opened on, so open it on the
 * published site (not localhost) before printing.
 */

interface CardPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ k?: string | string[] }>;
}

export const metadata: Metadata = {
  title: "QR Kartı",
  robots: { index: false, follow: false },
};

const INK = "#2c2420";

const CATEGORIES = [
  { label: "Fotoğraf", icon: Camera },
  { label: "Video", icon: Video },
  { label: "Not", icon: Mail },
  { label: "Ses", icon: Mic },
];

async function getRequestOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export default async function CardPage({ params, searchParams }: CardPageProps) {
  const { slug } = await params;
  const { k } = await searchParams;
  const event = getEventBySlug(slug);
  if (!event) notFound();

  if (!hasEventAccess(event.slug, typeof k === "string" ? k : null)) {
    return <AccessRequiredView event={event} />;
  }

  const origin = await getRequestOrigin();
  const key = getEventAccessKey(event.slug);
  const eventUrl = `${origin}/event/${event.slug}${key ? `?k=${encodeURIComponent(key)}` : ""}`;

  const qrSvg = await QRCode.toString(eventUrl, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 2,
    color: { dark: INK, light: "#ffffff" },
  });

  const hostname = new URL(origin).hostname;
  const isLocal = hostname === "localhost" || hostname === "127.0.0.1" || /^192\.168\./.test(hostname);

  return (
    <div className="card-page min-h-dvh bg-cream px-4 py-8 print:bg-transparent print:p-0">
      {/* A5 portrait, no printer margins; keep background colors when printing */}
      <style>{`
        @page { size: 148mm 210mm; margin: 0; }
        @media print {
          html, body { background: #fbf8f4 !important; padding: 0 !important; }
          .qr-card { box-shadow: none !important; margin: 0 !important; }
        }
        .qr-card { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .qr-card .qr-code svg { width: 100%; height: 100%; display: block; }
      `}</style>

      {/* Screen-only toolbar */}
      <div className="mx-auto mb-6 flex max-w-[148mm] flex-col items-center gap-3 text-center print:hidden">
        <PrintButton />
        <p className="text-xs leading-relaxed text-ink-muted">
          Yazdırırken: <strong>Kağıt boyutu A5</strong> (A4 için &quot;Sayfaya sığdır&quot;),{" "}
          <strong>Kenar boşlukları: Yok</strong>, <strong>Arka plan grafikleri: Açık</strong>.
        </p>
        {isLocal && (
          <p className="flex items-start gap-2 rounded-2xl border border-blush-strong bg-blush/50 px-4 py-2.5 text-left text-xs text-rose-ink">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Bu kart <strong>{hostname}</strong> adresini içeriyor; bu QR telefonlarda açılmaz.
              Basmadan önce kartı yayındaki siteden aç.
            </span>
          </p>
        )}
        {!key && (
          <p className="flex items-start gap-2 rounded-2xl border border-blush-strong bg-blush/50 px-4 py-2.5 text-left text-xs text-rose-ink">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Bu etkinlik için erişim anahtarı tanımlı değil (EVENT_ACCESS_KEYS); QR anahtarsız
              link içeriyor.
            </span>
          </p>
        )}
      </div>

      {/* The card itself: 148 × 210 mm (A5) */}
      <article
        className="qr-card relative mx-auto h-[210mm] w-[148mm] overflow-hidden bg-ivory text-ink shadow-[0_20px_60px_rgba(44,36,32,0.12)]"
        style={{
          backgroundImage:
            "radial-gradient(120mm 70mm at 50% -12mm, rgba(244,227,225,0.95), transparent 70%), radial-gradient(90mm 70mm at 115% 108%, rgba(233,222,203,0.9), transparent 70%), radial-gradient(70mm 60mm at -15% 62%, rgba(244,227,225,0.55), transparent 70%)",
        }}
      >
        {/* Double gold frame */}
        <div className="pointer-events-none absolute inset-[7mm] border-[0.35mm] border-gold/70" />
        <div className="pointer-events-none absolute inset-[8.6mm] border-[0.2mm] border-gold/40" />

        <div className="relative flex h-full flex-col items-center px-[16mm] pt-[17mm] text-center">
          <p className="flex items-center justify-center gap-[3mm] font-sans text-[2.9mm] font-medium tracking-[0.32em] text-gold uppercase">
            <span className="h-px w-[9mm] bg-gold/60" />
            {event.dateLabel}
            <span className="h-px w-[9mm] bg-gold/60" />
          </p>

          <h1 className="mt-[6mm] font-serif font-light leading-[0.92] text-ink">
            <span className="block text-[15.5mm] tracking-tight">{event.names[0]}</span>
            <span className="-my-[1mm] block font-script text-[13mm] leading-none font-normal text-gold">
              &amp;
            </span>
            <span className="block text-[15.5mm] tracking-tight">{event.names[1]}</span>
          </h1>

          <div className="mt-[5mm] flex items-center justify-center gap-[2.5mm]" aria-hidden="true">
            <span className="h-px w-[13mm] bg-gradient-to-r from-transparent to-gold/80" />
            <span className="h-[1.5mm] w-[1.5mm] rotate-45 border-[0.25mm] border-gold" />
            <span className="h-px w-[13mm] bg-gradient-to-l from-transparent to-gold/80" />
          </div>

          <p className="mt-[4mm] max-w-[96mm] font-serif text-[5.2mm] leading-snug text-ink-muted italic">
            Bu özel günden bir anını bizimle paylaş
          </p>

          <div className="mt-[7mm] rounded-[4mm] border-[0.3mm] border-gold/60 bg-white p-[2.5mm] shadow-[0_2mm_6mm_rgba(44,36,32,0.06)]">
            <div
              className="qr-code h-[56mm] w-[56mm]"
              // Generated locally by the qrcode package from our own URL, not user input
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          </div>

          <p className="mt-[6mm] font-sans text-[2.7mm] font-medium tracking-[0.22em] text-ink uppercase">
            Telefonunun kamerasıyla okut
          </p>

          <ul className="mt-[5mm] flex items-start justify-center gap-[6mm]">
            {CATEGORIES.map(({ label, icon: Icon }) => (
              <li key={label} className="flex flex-col items-center gap-[1.4mm]">
                <span className="flex h-[8.5mm] w-[8.5mm] items-center justify-center rounded-full border-[0.25mm] border-gold/50 bg-blush/60 text-rose-ink">
                  <Icon className="h-[4mm] w-[4mm] stroke-[1.5]" />
                </span>
                <span className="font-sans text-[2.4mm] tracking-wide text-ink-muted">{label}</span>
              </li>
            ))}
          </ul>

          <p className="mt-auto mb-[14mm] font-serif text-[3.6mm] text-ink-muted/90 italic">
            Uygulama indirmene gerek yok · Gönderdiklerin yalnızca bizimle paylaşılır
          </p>
        </div>
      </article>
    </div>
  );
}
