import React, { memo } from 'react';

export const FILM_DURATION = 34.0;
export const STAGE_W = 1280;
export const STAGE_H = 720;

/* Website-adapted Maritime Timber & Lagoon Design Tokens (from src/styles.css) */
export const BRAND = {
  parchmentTop: '#fff9eb',
  parchmentBot: '#f3dfb1',
  parchmentBorder: '#8c5d25',
  inkPrimary: '#261403',
  inkSecondary: '#5a340b',
  woodLight: '#b87a35',
  woodMid: '#8c5319',
  woodDark: '#5e340b',
  woodBorder: '#4a2805',
  lagoon: '#0369a1',
  lagoonBright: '#0284c7',
  emerald: '#15803d',
  emeraldBright: '#16a34a',
  gold: '#fde047',
  amber: '#b45309',
  danger: '#b91c1c',
  nightDeep: '#041527',
  nightLagoon: '#082f4e',
  nightCyan: '#38bdf8',
  fontDisplay: "'Fredoka', 'Nunito', -apple-system, BlinkMacSystemFont, sans-serif",
  fontUi: "'Nunito', -apple-system, BlinkMacSystemFont, sans-serif",
  fontMono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
} as const;

export const clamp01 = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x);

export const progress = (t: number, start: number, dur: number): number =>
  clamp01((t - start) / Math.max(0.0001, dur));

/* Asymmetric landing curve: rapid entry, silky deceleration */
export const expoOut = (x: number): number => {
  const c = clamp01(x);
  return c === 0 ? 0 : c === 1 ? 1 : 1 - Math.pow(2, -10 * c);
};

/* Asymmetric exit curve: accelerating departure */
export const accelExit = (x: number): number => {
  const c = clamp01(x);
  return c * c;
};

/* Smooth camera glide (power3.inOut) */
export const easeIO = (x: number): number => {
  const c = clamp01(x);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};

export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/* Scene envelope: smooth enter + smooth exit */
export const env = (
  t: number,
  inStart: number,
  inDur: number,
  outStart: number,
  outDur: number
): number => {
  const enter = expoOut(progress(t, inStart, inDur));
  const exit = 1 - accelExit(progress(t, outStart, outDur));
  return clamp01(enter * exit);
};

/* Crisp 16px line icon set (1.75 stroke, aria-hidden) */
export function PlayIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7 5.2v13.6a1 1 0 0 0 1.52.85l10.88-6.8a1 1 0 0 0 0-1.7L8.52 4.35A1 1 0 0 0 7 5.2Z" />
    </svg>
  );
}

export function PauseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="5" width="4.5" height="14" rx="1.2" />
      <rect x="13.5" y="5" width="4.5" height="14" rx="1.2" />
    </svg>
  );
}

export function VolumeOnIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5L6 9H3v6h3l5 4V5z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.5 6a8.5 8.5 0 0 1 0 12" />
    </svg>
  );
}

export function VolumeOffIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5L6 9H3v6h3l5 4V5z" />
      <path d="M22 9l-6 6" />
      <path d="M16 9l6 6" />
    </svg>
  );
}

export function FullscreenIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 3H4v4" />
      <path d="M16 3h4v4" />
      <path d="M20 16v4h-4" />
      <path d="M4 16v4h4" />
    </svg>
  );
}

export function CompassIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fde047" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5" fill="#fde047" stroke="none" />
    </svg>
  );
}

/* Zero-cost GPU-cached micro-grain (never uses SVG feTurbulence) */
export const FilmGrain = memo(function FilmGrain({ dark = false }: { dark?: boolean }) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 60,
        opacity: dark ? 0.05 : 0.035,
        backgroundImage:
          'radial-gradient(rgba(38,20,3,0.42) 0.55px, transparent 0.55px), radial-gradient(rgba(255,249,235,0.42) 0.55px, transparent 0.55px)',
        backgroundSize: '4px 4px, 6px 6px',
        backgroundPosition: '0 0, 2px 3px'
      }}
    />
  );
});

/* Architectural nautical corner registration marks */
export const RegistrationMarks = memo(function RegistrationMarks({ dark = false }: { dark?: boolean }) {
  const stroke = dark ? 'rgba(125,211,252,0.26)' : 'rgba(90,52,11,0.22)';
  const corners: Array<[number, number]> = [
    [24, 24],
    [STAGE_W - 24, 24],
    [24, STAGE_H - 24],
    [STAGE_W - 24, STAGE_H - 24]
  ];
  return (
    <svg
      width={STAGE_W}
      height={STAGE_H}
      viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 55 }}
    >
      {corners.map(([cx, cy], idx) => (
        <g key={idx} stroke={stroke} strokeWidth="1.25">
          <line x1={cx - 8} y1={cy} x2={cx + 8} y2={cy} />
          <line x1={cx} y1={cy - 8} x2={cx} y2={cy + 8} />
        </g>
      ))}
    </svg>
  );
});

/* GPU-composited drifting architectural nautical grid */
export function NauticalGrid({ t, dark = false }: { t: number; dark?: boolean }) {
  const dx = -((t * 14) % 48);
  const dy = -((t * 9) % 48);
  const lineColor = dark ? 'rgba(56,189,248,0.08)' : 'rgba(140,93,37,0.09)';
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: -64,
        pointerEvents: 'none',
        backgroundImage: `linear-gradient(to right, ${lineColor} 1px, transparent 1px), linear-gradient(to bottom, ${lineColor} 1px, transparent 1px)`,
        backgroundSize: '48px 48px',
        transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`,
        willChange: 'transform'
      }}
    />
  );
}

/* Word-by-word kinetic rise typography with dashed italic keyword accent */
export function KineticWords({
  t,
  start,
  words,
  stagger = 0.065,
  fontSize = 54,
  color = BRAND.inkPrimary,
  highlightWords = [],
  accent = BRAND.lagoon,
  align = 'left',
  maxWidth = 980
}: {
  t: number;
  start: number;
  words: string[];
  stagger?: number;
  fontSize?: number;
  color?: string;
  highlightWords?: string[];
  accent?: string;
  align?: 'left' | 'center';
  maxWidth?: number;
}) {
  const hlSet = new Set(highlightWords.map((w) => w.toLowerCase()));
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: align === 'center' ? 'center' : 'flex-start',
        gap: `${Math.round(fontSize * 0.2)}px ${Math.round(fontSize * 0.24)}px`,
        maxWidth,
        fontFamily: BRAND.fontDisplay,
        fontWeight: 600,
        fontSize,
        lineHeight: 1.08,
        letterSpacing: '-0.02em',
        color
      }}
    >
      {words.map((word, idx) => {
        const p = expoOut(progress(t, start + idx * stagger, 0.42));
        const clean = word.replace(/[^a-z0-9-]/gi, '').toLowerCase();
        const isHL = hlSet.has(clean);
        return (
          <span
            key={`${word}-${idx}`}
            style={{
              display: 'inline-block',
              opacity: p,
              transform: `translate3d(0, ${(1 - p) * 20}px, 0) scale(${lerp(0.95, 1, p)})`,
              color: isHL ? accent : color,
              fontStyle: isHL ? 'italic' : 'normal',
              padding: isHL ? '0 10px 2px' : '0',
              borderRadius: isHL ? 10 : 0,
              border: isHL ? `2px dashed ${accent}` : '2px solid transparent',
              background: isHL ? `${accent}14` : 'transparent',
              willChange: 'transform, opacity'
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
}

/* Parent-relative FocusBox — mounts inside target's relative wrapper (inset: -6px) */
export function FocusBox({
  active,
  roundedFull = false,
  color = BRAND.gold,
  label
}: {
  active: number;
  roundedFull?: boolean;
  color?: string;
  label?: string;
}) {
  if (active <= 0.01) return null;
  const p = expoOut(active);
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: -6,
        borderRadius: roundedFull ? 9999 : 14,
        border: `2.5px solid ${color}`,
        boxShadow: `0 0 0 3px ${color}30`,
        opacity: p,
        transform: `scale(${lerp(1.06, 1, p)})`,
        pointerEvents: 'none',
        zIndex: 25
      }}
    >
      {label ? (
        <span
          style={{
            position: 'absolute',
            top: -24,
            right: 4,
            fontSize: 11,
            fontFamily: BRAND.fontMono,
            fontWeight: 500,
            padding: '2px 8px',
            borderRadius: 8,
            background: BRAND.inkPrimary,
            color,
            border: `1px solid ${color}`,
            whiteSpace: 'nowrap'
          }}
        >
          {label}
        </span>
      ) : null}
    </div>
  );
}

/* GPU-composited expanding shockwave ClickRing (zero width/height/left/top animation) */
export function ClickRing({
  t,
  triggerAt,
  x,
  y,
  size = 120,
  color = BRAND.gold
}: {
  t: number;
  triggerAt: number;
  x: number;
  y: number;
  size?: number;
  color?: string;
}) {
  const p = progress(t, triggerAt, 0.58);
  if (p <= 0 || p >= 1) return null;
  const eased = expoOut(p);
  const scale = lerp(0.24, 1, eased);
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: x - size / 2,
        top: y - size / 2,
        width: size,
        height: size,
        borderRadius: 9999,
        border: `3px solid ${color}`,
        opacity: (1 - eased) * 0.9,
        transform: `scale(${scale.toFixed(4)})`,
        willChange: 'transform, opacity',
        pointerEvents: 'none',
        zIndex: 45
      }}
    />
  );
}

/* Crisp vector pointer cursor */
export function Cursor({
  x,
  y,
  pressed = false,
  opacity = 1
}: {
  x: number;
  y: number;
  pressed?: boolean;
  opacity?: number;
}) {
  if (opacity <= 0.01) return null;
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${pressed ? 0.9 : 1})`,
        opacity,
        pointerEvents: 'none',
        zIndex: 50,
        filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.4))',
        willChange: 'transform'
      }}
    >
      <path
        d="M5 3.5L22 14.2L13.8 16.4L10.3 24.2L5 3.5Z"
        fill="#fff9eb"
        stroke="#261403"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* Persistent Top Stage HUD + Animated Stepper Pill (contrast-locked to wipe band) */
const BEATS = [
  { id: '01', label: 'Hook', start: 0 },
  { id: '02', label: 'Lagoon', start: 6.0 },
  { id: '03', label: 'Chains', start: 13.6 },
  { id: '04', label: 'Engine', start: 21.2 },
  { id: '05', label: 'Launch', start: 28.2 }
];

export function StageHUD({ t, dark }: { t: number; dark: boolean }) {
  const activeIdx = BEATS.reduce((acc, b, idx) => (t >= b.start ? idx : acc), 0);
  const textCol = dark ? '#fff9eb' : BRAND.inkPrimary;
  const mutedCol = dark ? 'rgba(224,242,254,0.72)' : 'rgba(90,52,11,0.76)';
  const pillBg = dark ? 'rgba(8,47,78,0.92)' : 'rgba(255,249,235,0.94)';
  const pillBorder = dark ? 'rgba(56,189,248,0.34)' : 'rgba(140,93,37,0.32)';

  return (
    <div
      style={{
        position: 'absolute',
        top: 20,
        left: 36,
        right: 36,
        height: 36,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        zIndex: 52,
        pointerEvents: 'none',
        fontFamily: BRAND.fontMono,
        fontSize: 12,
        fontWeight: 500,
        color: textCol
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: 9999,
            background: dark ? BRAND.nightCyan : BRAND.emeraldBright
          }}
        />
        <span>Lagoon Frenzy: Gone Fishing</span>
        <span style={{ color: mutedCol }}>v2.1 MIT</span>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: 4,
          borderRadius: 9999,
          background: pillBg,
          border: `1px solid ${pillBorder}`
        }}
      >
        {BEATS.map((b, idx) => {
          const isActive = idx === activeIdx;
          return (
            <span
              key={b.id}
              style={{
                padding: '4px 10px',
                borderRadius: 9999,
                background: isActive ? (dark ? BRAND.nightCyan : BRAND.lagoon) : 'transparent',
                color: isActive ? (dark ? BRAND.nightDeep : '#ffffff') : mutedCol,
                fontSize: 11,
                fontWeight: isActive ? 600 : 500
              }}
            >
              {b.id} {b.label}
            </span>
          );
        })}
      </div>

      <div style={{ color: mutedCol, fontVariantNumeric: 'tabular-nums' }}>
        {t.toFixed(1).padStart(4, '0')}s / {FILM_DURATION.toFixed(1)}s
      </div>
    </div>
  );
}

/* Maritime Timber 3D Window Chrome with Compass Emblem & Optional Specular Sweep */
export function TimberWindow({
  title,
  badge,
  specularK = 0,
  children,
  style
}: {
  title: string;
  badge?: string;
  specularK?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}) {
  return (
    <div
      style={{
        borderRadius: 20,
        background: `linear-gradient(180deg, ${BRAND.woodLight} 0%, ${BRAND.woodMid} 52%, ${BRAND.woodDark} 100%)`,
        border: `3px solid ${BRAND.woodBorder}`,
        boxShadow: '0 24px 48px rgba(4, 21, 39, 0.42), inset 0 1px 1px rgba(255,255,255,0.32)',
        overflow: 'hidden',
        backfaceVisibility: 'hidden',
        ...style
      }}
    >
      <div
        style={{
          height: 40,
          padding: '0 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: `2px solid ${BRAND.woodBorder}`,
          color: '#fff9eb',
          fontSize: 13,
          fontWeight: 600
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CompassIcon />
          <span style={{ fontFamily: BRAND.fontDisplay }}>{title}</span>
        </div>
        {badge ? (
          <span
            style={{
              padding: '3px 10px',
              borderRadius: 8,
              background: '#3d2105',
              border: '1px solid #d49746',
              color: '#ffef7a',
              fontSize: 11,
              fontFamily: BRAND.fontMono,
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            {badge}
          </span>
        ) : null}
      </div>

      <div style={{ position: 'relative' }}>
        {children}
        {specularK > 0.01 && specularK < 0.99 ? (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              background:
                'linear-gradient(112deg, transparent 36%, rgba(255,249,235,0.22) 50%, transparent 64%)',
              transform: `translate3d(${lerp(-100, 100, specularK).toFixed(1)}%, 0, 0)`,
              willChange: 'transform',
              zIndex: 48
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
