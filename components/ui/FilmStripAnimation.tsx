"use client";

import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";

export type FilmStripPhase =
  | "welcome"
  | "menu"
  | "photos"
  | "videos"
  | "notes"
  | "audio"
  | "thank-you";

interface FilmStripAnimationProps {
  phase: FilmStripPhase;
}

type Vec = readonly [number, number];
type Cubic = readonly [Vec, Vec, Vec, Vec];

/**
 * Tasarım koordinatları 390 x 844'lük bir telefon ekranına göredir. SVG alta
 * sabitlenir ve yalnızca genişliğe göre ölçeklenir; oran hiçbir ekranda bozulmaz.
 */
const VIEW_W = 390;
const VIEW_H = 844;

/* ------------------------------------------------------------------ */
/* Merkez çizgisi: SOL → dalga → KALP → dalga → SAĞ → yukarı devam      */
/* ------------------------------------------------------------------ */

/** Kalbin alt ucu: şeridin kendi üzerinden geçtiği nokta */
const TIP: Vec = [250, 760];
const tip = (dx: number, dy: number): Vec => [TIP[0] + dx, TIP[1] + dy];

/** Kalbin üst ortasındaki girintiye kadar olan kısım */
const BEFORE_CLEFT: Cubic[] = [
  // soldan giriş, ilk tepe
  [[-34, 758], [8, 758], [40, 730], [78, 730]],
  // dalga çukuru
  [[78, 730], [124, 730], [150, 780], [198, 780]],
  // kalbin ucuna doğru yükseliş
  [[198, 780], [222, 780], [232, 776], TIP],
  // kalbin sağ kenarı
  [TIP, tip(18, -16), tip(50, -32), tip(50, -56)],
  // sağ lob
  [tip(50, -56), tip(50, -72), tip(41, -83), tip(27, -83)],
  // üst girinti
  [tip(27, -83), tip(14.5, -83), tip(12.5, -70), tip(0, -70)],
];

/** Girintiden sonrası: sol lob, uçtan çıkış, sağa dalga ve sayfa ortasından devam */
const AFTER_CLEFT: Cubic[] = [
  // sol lob
  [tip(0, -70), tip(-12.5, -70), tip(-14.5, -83), tip(-27, -83)],
  [tip(-27, -83), tip(-41, -83), tip(-50, -72), tip(-50, -56)],
  // sol kenardan uca iniş (burada gelen şeridin altından geçer)
  [tip(-50, -56), tip(-50, -32), tip(-18, -16), TIP],
  // kalpten çıkış
  [TIP, tip(18, 16), tip(28, 20), tip(52, 20)],
  // sağa doğru dalga — karşılama ekranı burada biter
  [[302, 780], [322, 780], [340, 769], [356, 756]],
  // devam: sağdan dönüp sayfanın ortasından geniş kavislerle yukarı çıkar,
  // yazıların ve kartların arkasından geçer
  [[356, 756], [370.4, 744.3], [374, 718], [374, 692]],
  // sağdan sola, kalbin üstünden
  [[374, 692], [374, 617], [68, 631], [68, 556]],
  // soldan sağa
  [[68, 556], [68, 481], [320, 495], [320, 420]],
  // sağdan sola
  [[320, 420], [320, 345], [80, 365], [80, 290]],
  // son kavis: ortaya doğru
  [[80, 290], [80, 232], [190, 214], [250, 208]],
];

const TIP_SEGMENT = 2;
const CLEFT_SEGMENT = BEFORE_CLEFT.length - 1;
const WELCOME_SEGMENT = BEFORE_CLEFT.length + 4;

/* ------------------------------------------------------------------ */
/* Film ölçüleri (tasarım birimi ≈ 390px genişlikte 1px)                */
/* ------------------------------------------------------------------ */

const FILM_COLOR = "#C5B49C";

/** Şeridin yarı genişliği */
const HALF_WIDTH = 9.5;
/** Girişteki incelik ve tam genişliğe ulaşılan mesafe */
const TAPER_START = 0.28;
const TAPER_LENGTH = 170;

/** Bir kare + bir ayırıcı çizgi */
const FRAME_PITCH = 15;
const DIVIDER = 3;
/** Boş karenin yarı genişliği (şerit yarı genişliğinin oranı) */
const WINDOW_HALF = 0.5;

const HOLES_PER_FRAME = 3;
const HOLE_LENGTH = 2.6;
const HOLE_INNER = 0.63;
const HOLE_OUTER = 0.87;

/** İki parça arasındaki dikiş görünmesin diye küçük bindirme */
const SEAM_OVERLAP = 0.6;
/** Kesişimde alttaki şerit ile üstteki arasında bırakılan boşluk */
const CROSSING_GAP = 1.6;
const CROSSING_REACH = 28;

/** Çizim maskesinin şeritten taşan payı */
const REVEAL_WIDTH = HALF_WIDTH * 2 + 8;

/** Çizim hızı (birim/sn) ve süre sınırları. Devam kavisleri uzun olduğu için daha hızlı çizilir. */
const DRAW_SPEED = 200;
const CONTINUE_SPEED = 300;
const MIN_DURATION = 0.9;
const MAX_DURATION = 4;

/* ------------------------------------------------------------------ */
/* Geometri                                                            */
/* ------------------------------------------------------------------ */

interface Centerline {
  x: number[];
  y: number[];
  tx: number[];
  ty: number[];
  s: number[];
  /** Her eğri parçasının bittiği yay uzunluğu */
  ends: number[];
  length: number;
}

const SAMPLES_PER_CUBIC = 28;

function sampleCenterline(cubics: Cubic[]): Centerline {
  const line: Centerline = {
    x: [],
    y: [],
    tx: [],
    ty: [],
    s: [],
    ends: [],
    length: 0,
  };

  cubics.forEach(([p0, p1, p2, p3], index) => {
    for (let i = index === 0 ? 0 : 1; i <= SAMPLES_PER_CUBIC; i++) {
      const u = i / SAMPLES_PER_CUBIC;
      const v = 1 - u;

      const x =
        v * v * v * p0[0] +
        3 * v * v * u * p1[0] +
        3 * v * u * u * p2[0] +
        u * u * u * p3[0];
      const y =
        v * v * v * p0[1] +
        3 * v * v * u * p1[1] +
        3 * v * u * u * p2[1] +
        u * u * u * p3[1];

      const dx =
        3 * v * v * (p1[0] - p0[0]) +
        6 * v * u * (p2[0] - p1[0]) +
        3 * u * u * (p3[0] - p2[0]);
      const dy =
        3 * v * v * (p1[1] - p0[1]) +
        6 * v * u * (p2[1] - p1[1]) +
        3 * u * u * (p3[1] - p2[1]);
      const dl = Math.hypot(dx, dy) || 1;

      const last = line.x.length - 1;
      if (last >= 0) {
        line.length += Math.hypot(x - line.x[last], y - line.y[last]);
      }

      line.x.push(x);
      line.y.push(y);
      line.tx.push(dx / dl);
      line.ty.push(dy / dl);
      line.s.push(line.length);
    }
    line.ends.push(line.length);
  });

  return line;
}

/** Yay uzunluğuna göre nokta ve (sola bakan) normal */
function pointAt(line: Centerline, at: number) {
  const s = Math.min(Math.max(at, 0), line.length);

  let lo = 0;
  let hi = line.s.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (line.s[mid] <= s) lo = mid;
    else hi = mid;
  }

  const span = line.s[hi] - line.s[lo];
  const f = span > 0 ? (s - line.s[lo]) / span : 0;
  const tx = line.tx[lo] + (line.tx[hi] - line.tx[lo]) * f;
  const ty = line.ty[lo] + (line.ty[hi] - line.ty[lo]) * f;
  const tl = Math.hypot(tx, ty) || 1;

  return {
    x: line.x[lo] + (line.x[hi] - line.x[lo]) * f,
    y: line.y[lo] + (line.y[hi] - line.y[lo]) * f,
    nx: -ty / tl,
    ny: tx / tl,
  };
}

/** 0..1: şerit ince başlar, TAPER_LENGTH sonunda tam genişliğe ulaşır */
function widthScale(s: number): number {
  const u = Math.min(Math.max(s / TAPER_LENGTH, 0), 1);
  return TAPER_START + (1 - TAPER_START) * u * u * (3 - 2 * u);
}

const fmt = (n: number) => String(Math.round(n * 100) / 100);

/**
 * Merkez çizgisi boyunca, yanal `a` ve `b` oranları arasında kalan bant.
 * Gövde (-1..1), boş kare ve perforasyon deliklerinin hepsi bununla üretilir.
 */
function band(
  line: Centerline,
  from: number,
  to: number,
  a: number,
  b: number,
  step: number,
  pad = 0,
): string {
  const count = Math.max(1, Math.ceil((to - from) / step));
  const forward: string[] = [];
  const backward: string[] = [];

  for (let i = 0; i <= count; i++) {
    const s = from + ((to - from) * i) / count;
    const p = pointAt(line, s);
    const half = HALF_WIDTH * widthScale(s) + pad;
    forward.push(`${fmt(p.x + p.nx * half * a)} ${fmt(p.y + p.ny * half * a)}`);
    backward.push(`${fmt(p.x + p.nx * half * b)} ${fmt(p.y + p.ny * half * b)}`);
  }

  return `M${forward.join("L")}L${backward.reverse().join("L")}Z`;
}

/** Bir karenin boş penceresi ve iki kenarındaki delikleri */
function frameCutouts(line: Centerline, from: number, to: number): string {
  const scale = widthScale((from + to) / 2);
  const inset = (DIVIDER * scale) / 2;
  let d = band(line, from + inset, to - inset, -WINDOW_HALF, WINDOW_HALF, 3);

  // Çok ince başlangıç bölümünde delikler piksel altına düşer; çizme
  if (scale < 0.5) return d;

  const holeHalf = (HOLE_LENGTH * scale) / 2;
  for (let i = 0; i < HOLES_PER_FRAME; i++) {
    const center = from + ((i + 0.5) / HOLES_PER_FRAME) * (to - from);
    const start = center - holeHalf;
    const end = center + holeHalf;
    d += band(line, start, end, HOLE_INNER, HOLE_OUTER, HOLE_LENGTH);
    d += band(line, start, end, -HOLE_OUTER, -HOLE_INNER, HOLE_LENGTH);
  }

  return d;
}

const cubicsToPath = (cubics: Cubic[]) =>
  `M${cubics[0][0].join(" ")}` +
  cubics
    .map(([, p1, p2, p3]) => `C${p1.join(" ")} ${p2.join(" ")} ${p3.join(" ")}`)
    .join("");

function firstBelowHeight(line: Centerline, after: number, y: number): number {
  for (let i = 0; i < line.s.length; i++) {
    if (line.s[i] > after && line.y[i] <= y) return line.s[i];
  }
  return line.length;
}

function buildGeometry() {
  const line = sampleCenterline([...BEFORE_CLEFT, ...AFTER_CLEFT]);
  const cleft = line.ends[CLEFT_SEGMENT];
  const crossing = line.ends[TIP_SEGMENT];
  const welcomeEnd = line.ends[WELCOME_SEGMENT];

  // Kare düzeni girintiden iki yöne doğru kurulur; böylece iki parçanın
  // birleştiği yer tam bir ayırıcı çizgiye denk gelir.
  let first = band(line, 0, cleft + SEAM_OVERLAP, -1, 1, 2.5);
  for (let end = cleft; end > 0; ) {
    const length = FRAME_PITCH * widthScale(end);
    if (end - length < 0) break;
    first += frameCutouts(line, end - length, end);
    end -= length;
  }

  let second = band(line, cleft, line.length, -1, 1, 2.5);
  for (let start = cleft; start + FRAME_PITCH <= line.length; start += FRAME_PITCH) {
    second += frameCutouts(line, start, start + FRAME_PITCH);
  }

  const cleftPoint = BEFORE_CLEFT[CLEFT_SEGMENT][3];

  return {
    length: line.length,
    cleft,
    first,
    second,
    /** Çıkan şerit, kalbin ucunda gelen şeridin altından geçer */
    crossing: band(
      line,
      crossing - CROSSING_REACH,
      crossing + CROSSING_REACH,
      -1,
      1,
      2.5,
      CROSSING_GAP,
    ),
    firstReveal: `${cubicsToPath(BEFORE_CLEFT)}L${cleftPoint[0] - 1} ${cleftPoint[1]}`,
    firstRevealLength: cleft + 1,
    secondReveal: cubicsToPath(AFTER_CLEFT),
    /** Her ekranda şeridin durduğu yay uzunluğu */
    stops: {
      welcome: welcomeEnd,
      menu: firstBelowHeight(line, welcomeEnd, 585),
      audio: firstBelowHeight(line, welcomeEnd, 510),
      notes: firstBelowHeight(line, welcomeEnd, 425),
      videos: firstBelowHeight(line, welcomeEnd, 340),
      photos: firstBelowHeight(line, welcomeEnd, 255),
    },
  };
}

const GEOMETRY = buildGeometry();

/** Karşılama / menüde net; yükleme ekranlarında yazıların üstüne binmesin diye soluk */
const PHASE_OPACITY: Record<FilmStripPhase, number> = {
  welcome: 1,
  menu: 1,
  photos: 0.34,
  videos: 0.34,
  notes: 0.34,
  audio: 0.34,
  "thank-you": 0.28,
};

const clamp01 = (n: number) => Math.min(Math.max(n, 0), 1);
const subscribeNever = () => () => {};

/* ------------------------------------------------------------------ */
/* Bileşen                                                             */
/* ------------------------------------------------------------------ */

export function FilmStripAnimation({ phase }: FilmStripAnimationProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const reduceMotion = useReducedMotion();
  // Geometri yalnızca tarayıcıda çizilir; sunucu HTML'ine yük bindirmez
  const isClient = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );

  /** Tek şerit boyunca çizilmiş yay uzunluğu — ekranlar arasında korunur */
  const drawn = useMotionValue(0);
  const heldRef = useRef(0);

  const firstProgress = useTransform(drawn, (s) =>
    clamp01(s / GEOMETRY.firstRevealLength),
  );
  const secondProgress = useTransform(drawn, (s) =>
    clamp01((s - GEOMETRY.cleft) / (GEOMETRY.length - GEOMETRY.cleft)),
  );

  useEffect(() => {
    // Teşekkür ekranı şeridi olduğu yerde bırakır
    if (phase === "thank-you") return;

    const target = GEOMETRY.stops[phase];
    // Karşılamaya geri dönmek şeridi geri sarmaz
    if (phase === "welcome" && heldRef.current > target) return;

    // Süre, o an gerçekten çizilmiş noktadan hesaplanır; yarıda kesilen bir
    // çizim de aynı hızla kaldığı yerden devam eder.
    const distance = Math.abs(target - drawn.get());
    heldRef.current = target;

    if (reduceMotion) {
      drawn.set(target);
      return;
    }

    const controls = animate(drawn, target, {
      duration: Math.min(
        Math.max(
          distance / (phase === "welcome" ? DRAW_SPEED : CONTINUE_SPEED),
          MIN_DURATION,
        ),
        MAX_DURATION,
      ),
      ease: [0.42, 0, 0.2, 1],
    });

    return () => controls.stop();
  }, [phase, drawn, reduceMotion]);

  if (!isClient) return null;

  const firstMask = `${id}-film-a`;
  const secondMask = `${id}-film-b`;
  const maskBounds = {
    maskUnits: "userSpaceOnUse" as const,
    x: -80,
    y: 0,
    width: VIEW_W + 160,
    height: VIEW_H,
  };
  const revealStroke = {
    fill: "none",
    stroke: "#fff",
    strokeWidth: REVEAL_WIDTH,
    strokeLinecap: "butt" as const,
    strokeLinejoin: "round" as const,
  };

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      initial={false}
      animate={{ opacity: PHASE_OPACITY[phase] }}
      transition={{ duration: 0.55, ease: [0.4, 0, 0.2, 1] }}
    >
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="absolute bottom-0 left-1/2 h-auto w-full max-w-md -translate-x-1/2 overflow-visible"
        fill="none"
      >
        <defs>
          <mask id={firstMask} {...maskBounds}>
            <motion.path
              d={GEOMETRY.firstReveal}
              {...revealStroke}
              style={{ pathLength: firstProgress }}
            />
          </mask>
          <mask id={secondMask} {...maskBounds}>
            <motion.path
              d={GEOMETRY.secondReveal}
              {...revealStroke}
              style={{ pathLength: secondProgress }}
            />
            <path d={GEOMETRY.crossing} fill="#000" />
          </mask>
        </defs>

        {/* Gövde, boş kareler ve delikler tek şekildir; maske hepsini birlikte açar */}
        <path
          d={GEOMETRY.second}
          fill={FILM_COLOR}
          fillRule="evenodd"
          mask={`url(#${secondMask})`}
        />
        <path
          d={GEOMETRY.first}
          fill={FILM_COLOR}
          fillRule="evenodd"
          mask={`url(#${firstMask})`}
        />
      </svg>
    </motion.div>
  );
}
