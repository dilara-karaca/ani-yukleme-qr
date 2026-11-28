import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Jost, Pinyon_Script } from "next/font/google";
import "./globals.css";

// Başlıklar: zarif, yüksek kontrastlı serif
const cormorant = Cormorant_Garamond({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

// Yalnızca "&" gibi küçük süs vurguları için el yazısı
const pinyon = Pinyon_Script({
  subsets: ["latin", "latin-ext"],
  weight: "400",
  variable: "--font-pinyon",
  display: "swap",
});

// Gövde: ince, modern ve okunaklı sans-serif
const jost = Jost({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500"],
  variable: "--font-jost",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Yunus & Merve — Anı Paylaş",
  description:
    "Bu özel günümüzden fotoğraf, video, not veya sesli anını bizimle paylaş.",
  robots: {
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#fbf8f4",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="tr"
      className={`${cormorant.variable} ${pinyon.variable} ${jost.variable}`}
    >
      <body className="antialiased selection:bg-blush selection:text-ink">
        {children}
      </body>
    </html>
  );
}
