import {
  BRAND,
  ClickRing,
  Cursor,
  FocusBox,
  KineticWords,
  NauticalGrid,
  STAGE_H,
  STAGE_W,
  TimberWindow,
  accelExit,
  easeIO,
  env,
  expoOut,
  lerp,
  progress
} from './filmPrimitives';

/* ============================================================================
 * SCENE 1: INTRO / HOOK (0.0s - 6.4s)
 * Classic aquatic tycoon desire + friction pills stripped away
 * ============================================================================ */
export function IntroScene({ t }: { t: number }) {
  if (t > 6.5) return null;
  const exitK = accelExit(progress(t, 5.75, 0.65));
  const camY = lerp(0, -40, exitK);
  const camScale = lerp(1, 0.96, exitK);
  const alpha = 1 - exitK;

  const frictionItems = [
    { label: 'Popup ads', x: 80, y: 508, strikeAt: 2.3 },
    { label: 'Forced accounts', x: 300, y: 508, strikeAt: 2.75 },
    { label: '2 GB downloads', x: 564, y: 508, strikeAt: 3.2 }
  ];

  const triad = [
    { src: '/assets/spr_salmon.webp', x: 924, y: 184, delay: 0.55, size: 96 },
    { src: '/assets/spr_boat.webp', x: 1052, y: 296, delay: 0.72, size: 112 },
    { src: '/assets/spr_dolphin.webp', x: 940, y: 408, delay: 0.88, size: 108 }
  ];

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        opacity: alpha,
        transform: `translate3d(0, ${camY.toFixed(1)}px, 0) scale(${camScale.toFixed(4)})`,
        transformOrigin: 'center center',
        willChange: 'transform, opacity'
      }}
    >
      <div style={{ position: 'absolute', left: 80, top: 140, width: 780 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '6px 12px',
            borderRadius: 8,
            background: '#3d2105',
            color: BRAND.gold,
            fontFamily: BRAND.fontMono,
            fontSize: 12,
            fontWeight: 500,
            marginBottom: 20,
            opacity: expoOut(progress(t, 0.1, 0.45)),
            transform: `translate3d(0, ${((1 - expoOut(progress(t, 0.1, 0.45))) * 12).toFixed(1)}px, 0)`
          }}
        >
          Open-source browser arcade
        </div>

        <KineticWords
          t={t}
          start={0.25}
          words={['Classic', 'aquatic', 'tycoon.', 'Zero', 'ads.', 'Zero', 'downloads.']}
          highlightWords={['aquatic', 'Zero']}
          accent={BRAND.lagoon}
          fontSize={60}
          maxWidth={780}
        />

        <p
          style={{
            marginTop: 20,
            fontSize: 20,
            lineHeight: 1.5,
            fontWeight: 500,
            color: BRAND.inkSecondary,
            maxWidth: 620,
            opacity: expoOut(progress(t, 1.35, 0.5)),
            transform: `translate3d(0, ${((1 - expoOut(progress(t, 1.35, 0.5))) * 12).toFixed(1)}px, 0)`
          }}
        >
          Before bloated launchers and paywalls took over, raising fish and chaining coastal factories was pure 60fps flow.
        </p>
      </div>

      {/* Floating 3D Maritime Sprite Triad — GPU translate3d bobbing only */}
      {triad.map((item, i) => {
        const p = expoOut(progress(t, item.delay, 0.55));
        const bob = Math.sin(t * 2.6 + i * 1.9) * 8;
        const rot = Math.cos(t * 1.8 + i) * 4;
        return (
          <div
            key={item.src}
            style={{
              position: 'absolute',
              left: item.x,
              top: item.y,
              width: item.size + 28,
              height: item.size + 28,
              borderRadius: 24,
              background: 'linear-gradient(145deg, #ffffff 0%, #f7e7c4 100%)',
              border: `2px solid ${BRAND.parchmentBorder}`,
              boxShadow: '0 16px 32px rgba(38,20,3,0.16)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: p,
              backfaceVisibility: 'hidden',
              transform: `translate3d(0, ${bob.toFixed(2)}px, 0) rotateY(${(-12 + rot).toFixed(2)}deg) rotateX(6deg) scale(${lerp(0.92, 1, p).toFixed(4)})`,
              willChange: 'transform, opacity'
            }}
          >
            <img
              src={item.src}
              alt=""
              style={{ width: item.size, height: item.size, objectFit: 'contain' }}
            />
          </div>
        );
      })}

      {/* Friction pills crossed out cleanly */}
      {frictionItems.map((f) => {
        const enter = expoOut(progress(t, f.strikeAt - 0.6, 0.35));
        const strike = expoOut(progress(t, f.strikeAt, 0.32));
        return (
          <div
            key={f.label}
            style={{
              position: 'absolute',
              left: f.x,
              top: f.y,
              padding: '10px 20px',
              borderRadius: 12,
              background: '#ffffff',
              border: `2px solid ${strike > 0.3 ? BRAND.danger : BRAND.parchmentBorder}`,
              color: strike > 0.3 ? '#991b1b' : BRAND.inkPrimary,
              fontWeight: 600,
              fontSize: 16,
              opacity: enter * lerp(1, 0.56, strike),
              transform: `translate3d(0, ${((1 - enter) * 16).toFixed(1)}px, 0) scale(${lerp(1, 0.94, strike).toFixed(4)})`,
              willChange: 'transform, opacity'
            }}
          >
            <span>{f.label}</span>
            <span
              style={{
                position: 'absolute',
                left: 14,
                right: 14,
                top: '50%',
                height: 2.5,
                background: BRAND.danger,
                transformOrigin: 'left center',
                transform: `scaleX(${strike.toFixed(4)})`
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

/* ============================================================================
 * SCENE 2 & 3 CARRIED STAGE: LAGOON POND -> SPLIT-STAGE ECONOMY (5.8s - 21.8s)
 * GPU-composited carried 3D TimberWindow (zero width/height/left/top animation)
 * ============================================================================ */
export function PondAndEconomyScene({ t }: { t: number }) {
  if (t < 5.7 || t > 22.0) return null;

  const enterK = expoOut(progress(t, 5.85, 0.72));
  const splitK = easeIO(progress(t, 13.5, 0.85));
  const exitK = accelExit(progress(t, 21.1, 0.6));

  /* Fixed base 960x520 window at (160, 112), carried solely via GPU transform */
  const winDx = lerp(0, -112, splitK);
  const winDy = lerp(48, 0, enterK) + lerp(0, 16, splitK);
  const winScale = lerp(0.94, 1, enterK) * lerp(1, 0.645, splitK);
  const rotY = lerp(0, 11, splitK) + Math.sin(t * 0.9) * 1.1;
  const rotX = lerp(4, 2.5, splitK);

  /* Live pond simulation figures */
  const coinBase = 250 + Math.round(expoOut(progress(t, 8.4, 2.2)) * 340);
  const coinSplit = coinBase + Math.round(expoOut(progress(t, 14.4, 4.4)) * 3010);
  const frenzyPct = Math.min(100, Math.round(45 + expoOut(progress(t, 14.8, 2.8)) * 55));
  const frenzyActive = t >= 17.75;

  /* Cursor path in Scene 2: glides to Red Caviar -> clicks READY Refinery */
  const curToRefinery = easeIO(progress(t, 8.9, 1.55));
  const cursorX = lerp(560, 290, curToRefinery);
  const cursorY = lerp(390, 245, curToRefinery);
  const cursorVisible = env(t, 8.0, 0.3, 12.6, 0.4);
  const clickPressed = t >= 10.55 && t <= 10.78;
  const focusReady = env(t, 9.8, 0.35, 13.2, 0.35);

  /* Scene 3 right-hand economy panel entrance */
  const rightPanelK = expoOut(progress(t, 13.85, 0.65));
  const chainProgress = expoOut(progress(t, 14.2, 2.4));

  /* Floating 3D circular loupe magnifier on the Frenzy gauge (16.5s - 20.8s) */
  const loupeEnv = env(t, 16.5, 0.45, 20.6, 0.45);

  const factories = [
    { name: 'Red Caviar', value: '$45', color: '#ea580c' },
    { name: 'Refinery', value: '$110', color: '#0284c7' },
    { name: 'Salting Plant', value: '$210', color: '#15803d' },
    { name: 'Jewelry', value: '$2,400', color: '#b45309' },
    { name: 'Sushi & Relics', value: '$3,600', color: '#0369a1' }
  ];

  /* GPU-composited swimming offsets (px) */
  const salmonDx = Math.sin(t * 1.4) * 92;
  const salmonDy = Math.cos(t * 1.8) * 28;
  const sturgeonDx = Math.cos(t * 1.2) * 102;
  const sturgeonDy = Math.sin(t * 1.5) * 24;
  const sharkDx = -Math.sin(t * 1.1) * 76;
  const sharkDy = Math.cos(t * 1.4) * 22;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        opacity: enterK * (1 - exitK),
        willChange: 'opacity'
      }}
    >
      {/* Scene 2 Caption Banner above pond (slides out as Scene 3 splits) */}
      <div
        style={{
          position: 'absolute',
          top: 68,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          opacity: (1 - splitK) * expoOut(progress(t, 6.2, 0.5)),
          transform: `translate3d(0, ${lerp(12, -16, splitK).toFixed(1)}px, 0)`,
          willChange: 'transform, opacity'
        }}
      >
        <span
          style={{
            fontFamily: BRAND.fontDisplay,
            fontSize: 24,
            fontWeight: 600,
            color: BRAND.inkPrimary
          }}
        >
          36 Campaign Islands — 6 Acts — Swipe to Collect &amp; Cage Bears
        </span>
      </div>

      {/* Carried 3D Lagoon Timber Window (GPU-composited transform only) */}
      <TimberWindow
        title="Island 12 — Coral Archipelago"
        badge={frenzyActive ? '2x Golden Fever' : `Coins $${coinSplit.toLocaleString('en-US')}`}
        specularK={splitK}
        style={{
          position: 'absolute',
          left: 160,
          top: 112,
          width: 960,
          height: 520,
          transform: `translate3d(${winDx.toFixed(1)}px, ${winDy.toFixed(1)}px, 0) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) scale(${winScale.toFixed(4)})`,
          transformOrigin: 'left center',
          willChange: 'transform'
        }}
      >
        <div
          style={{
            position: 'relative',
            width: 960,
            height: 480,
            overflow: 'hidden',
            background: '#082f4e'
          }}
        >
          {/* Real pond_bg.webp artwork */}
          <img
            src="/assets/pond_bg.webp"
            alt=""
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(${(1.03 + Math.sin(t * 0.7) * 0.014).toFixed(4)})`,
              willChange: 'transform'
            }}
          />

          {/* Golden Fever warm aura */}
          {frenzyActive ? (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                background: 'radial-gradient(circle at center, rgba(253,224,71,0.28) 0%, rgba(245,158,11,0.05) 70%)',
                opacity: 0.72 + Math.sin(t * 5) * 0.18
              }}
            />
          ) : null}

          {/* Swimming Salmon, Sturgeon & Shark sprites — GPU translate3d only */}
          <img
            src="/assets/spr_salmon.webp"
            alt=""
            style={{
              position: 'absolute',
              left: 344,
              top: 212,
              width: 68,
              height: 68,
              objectFit: 'contain',
              transform: `translate3d(${salmonDx.toFixed(1)}px, ${salmonDy.toFixed(1)}px, 0)`,
              willChange: 'transform'
            }}
          />
          <img
            src="/assets/spr_sturgeon.webp"
            alt=""
            style={{
              position: 'absolute',
              left: 528,
              top: 256,
              width: 78,
              height: 78,
              objectFit: 'contain',
              transform: `translate3d(${sturgeonDx.toFixed(1)}px, ${sturgeonDy.toFixed(1)}px, 0)`,
              willChange: 'transform'
            }}
          />
          <img
            src="/assets/spr_shark.webp"
            alt=""
            style={{
              position: 'absolute',
              left: 596,
              top: 152,
              width: 76,
              height: 76,
              objectFit: 'contain',
              transform: `translate3d(${sharkDx.toFixed(1)}px, ${sharkDy.toFixed(1)}px, 0)`,
              willChange: 'transform'
            }}
          />

          {/* Shore Factory with Parent-Relative FocusBox */}
          <div
            style={{
              position: 'absolute',
              left: 152,
              top: 124,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center'
            }}
          >
            <div style={{ position: 'relative' }}>
              <span
                style={{
                  display: 'inline-block',
                  padding: '4px 12px',
                  borderRadius: 9999,
                  background: '#15803d',
                  border: '1.5px solid #4ade80',
                  color: '#dcfce7',
                  fontSize: 12,
                  fontWeight: 600,
                  whiteSpace: 'nowrap'
                }}
              >
                Ready: Refinery Lv.2
              </span>
              <FocusBox active={focusReady} roundedFull color={BRAND.gold} label="Tap to craft" />
            </div>
            <img
              src="/assets/spr_factory.webp"
              alt=""
              style={{
                width: 82,
                height: 82,
                objectFit: 'contain',
                marginTop: 4,
                transform: `translate3d(0, ${(t >= 10.6 ? Math.sin(t * 14) * 3 : 0).toFixed(1)}px, 0)`
              }}
            />
          </div>

          {/* Caged Bear */}
          <img
            src="/assets/spr_bear_caged.webp"
            alt=""
            style={{
              position: 'absolute',
              right: 152,
              top: 132,
              width: 66,
              height: 66,
              objectFit: 'contain',
              opacity: expoOut(progress(t, 7.2, 0.5))
            }}
          />

          {/* Bottom Dock Mini-HUD inside Window */}
          <div
            style={{
              position: 'absolute',
              left: 16,
              right: 16,
              bottom: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 16px',
              borderRadius: 12,
              background: 'rgba(38, 20, 3, 0.9)',
              border: '2px solid #8c5d25',
              color: '#fff9eb',
              fontSize: 13,
              fontWeight: 600
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <img src="/assets/spr_boat.webp" alt="" style={{ width: 34, height: 26, objectFit: 'contain' }} />
              <span>Speedboat Lv.5 (+40% VIP)</span>
            </div>

            {/* 2x Golden Fever Frenzy Gauge */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  position: 'relative',
                  width: 152,
                  height: 24,
                  borderRadius: 9999,
                  background: '#0f172a',
                  border: `1.5px solid ${frenzyActive ? BRAND.gold : '#38bdf8'}`,
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: frenzyActive
                      ? 'linear-gradient(90deg, #f59e0b, #fde047)'
                      : 'linear-gradient(90deg, #0284c7, #38bdf8)',
                    transformOrigin: 'left center',
                    transform: `scaleX(${(frenzyPct / 100).toFixed(4)})`
                  }}
                />
                <span style={{ position: 'relative', zIndex: 2, fontSize: 11, fontWeight: 600, color: frenzyActive ? '#261403' : '#ffffff' }}>
                  {frenzyActive ? 'Fever 2x active' : `Frenzy ${frenzyPct}%`}
                </span>
              </div>
              <img src="/assets/spr_heli.webp" alt="" style={{ width: 34, height: 26, objectFit: 'contain' }} />
            </div>
          </div>

          <ClickRing t={t} triggerAt={10.6} x={215} y={136} size={152} color={BRAND.gold} />
          <Cursor x={cursorX} y={cursorY} pressed={clickPressed} opacity={cursorVisible} />
        </div>
      </TimberWindow>

      {/* Scene 3 Right-Hand Production Chain & SVG Bezier Trails */}
      {splitK > 0.02 ? (
        <div
          style={{
            position: 'absolute',
            left: 696,
            top: 96,
            width: 536,
            opacity: rightPanelK * (1 - exitK),
            transform: `translate3d(${((1 - rightPanelK) * 44).toFixed(1)}px, 0, 0)`,
            willChange: 'transform, opacity'
          }}
        >
          <KineticWords
            t={t}
            start={13.95}
            words={['Chain', '7', 'shore', 'factories']}
            highlightWords={['7', 'factories']}
            accent={BRAND.emerald}
            fontSize={42}
            maxWidth={520}
          />

          {/* Rolling Revenue Counter Card */}
          <div
            style={{
              marginTop: 16,
              padding: '16px 20px',
              borderRadius: 16,
              background: '#ffffff',
              border: `2px solid ${BRAND.parchmentBorder}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              boxShadow: '0 12px 24px rgba(38,20,3,0.10)'
            }}
          >
            <div>
              <div style={{ fontSize: 12, fontFamily: BRAND.fontMono, fontWeight: 500, color: BRAND.inkSecondary }}>
                Cargo manifest value
              </div>
              <div
                style={{
                  fontFamily: BRAND.fontDisplay,
                  fontSize: 34,
                  fontWeight: 600,
                  color: BRAND.emerald,
                  fontVariantNumeric: 'tabular-nums'
                }}
              >
                ${coinSplit.toLocaleString('en-US')}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 12, fontFamily: BRAND.fontMono, fontWeight: 500, color: BRAND.lagoon }}>
                Fleet upgrades
              </div>
              <div style={{ fontSize: 16, fontWeight: 600, color: BRAND.inkPrimary }}>
                Boat &amp; Heli Lv.5
              </div>
            </div>
          </div>

          {/* Animated SVG Bezier Data Trail + 5-Stage Factory Ladder */}
          <div style={{ position: 'relative', marginTop: 16, padding: 16, borderRadius: 16, background: '#fffdf7', border: `2px solid ${BRAND.parchmentBorder}` }}>
            <svg width="500" height="44" viewBox="0 0 500 44" aria-hidden="true" style={{ display: 'block', marginBottom: 8 }}>
              <path
                d="M 18 28 C 120 4, 210 42, 310 18 C 390 4, 445 32, 482 14"
                fill="none"
                stroke="rgba(140,93,37,0.20)"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M 18 28 C 120 4, 210 42, 310 18 C 390 4, 445 32, 482 14"
                fill="none"
                stroke={BRAND.lagoonBright}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="520"
                strokeDashoffset={(520 * (1 - chainProgress)).toFixed(1)}
              />
            </svg>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
              {factories.map((f, idx) => {
                const p = expoOut(progress(t, 14.35 + idx * 0.14, 0.4));
                return (
                  <div
                    key={f.name}
                    style={{
                      padding: '8px 6px',
                      borderRadius: 10,
                      background: '#ffffff',
                      border: `1.5px solid ${f.color}`,
                      textAlign: 'center',
                      opacity: p,
                      transform: `translate3d(0, ${((1 - p) * 14).toFixed(1)}px, 0)`,
                      willChange: 'transform, opacity'
                    }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 600, color: BRAND.inkPrimary }}>{f.name}</div>
                    <div style={{ fontSize: 12, fontFamily: BRAND.fontMono, fontWeight: 500, color: f.color, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>
                      {f.value}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Floating 3D Circular Loupe Magnifier with Specular Rim & Crosshair Reticle */}
          {loupeEnv > 0.01 ? (
            <div
              style={{
                position: 'absolute',
                right: 12,
                bottom: -44,
                width: 140,
                height: 140,
                borderRadius: 9999,
                background: 'radial-gradient(circle at 35% 30%, #0a4d8f 0%, #041527 85%)',
                border: `4px solid ${BRAND.gold}`,
                boxShadow: '0 20px 36px rgba(4,21,39,0.45), inset 0 2px 10px rgba(255,255,255,0.38)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: loupeEnv,
                backfaceVisibility: 'hidden',
                transform: `translate3d(0, ${((1 - loupeEnv) * 16 + Math.sin(t * 3) * 4).toFixed(1)}px, 30px) scale(${lerp(0.92, 1, loupeEnv).toFixed(4)})`,
                willChange: 'transform, opacity',
                zIndex: 40
              }}
            >
              <svg
                width="132"
                height="132"
                viewBox="0 0 132 132"
                aria-hidden="true"
                style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.28 }}
              >
                <line x1="66" y1="10" x2="66" y2="26" stroke="#fde047" strokeWidth="1.5" />
                <line x1="66" y1="106" x2="66" y2="122" stroke="#fde047" strokeWidth="1.5" />
                <line x1="10" y1="66" x2="26" y2="66" stroke="#fde047" strokeWidth="1.5" />
                <line x1="106" y1="66" x2="122" y2="66" stroke="#fde047" strokeWidth="1.5" />
              </svg>
              <span style={{ fontSize: 10, fontFamily: BRAND.fontMono, color: '#7dd3fc', fontWeight: 500 }}>2.3x loupe</span>
              <span style={{ fontFamily: BRAND.fontDisplay, fontSize: 28, fontWeight: 600, color: BRAND.gold, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}>
                2.2x
              </span>
              <span style={{ fontSize: 11, color: '#fff9eb', fontWeight: 600 }}>+$25 / drop</span>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/* ============================================================================
 * SCENE 4: NIGHT PLATE — BIOLUMINESCENT DEEP LAGOON & ENGINE (21.1s - 29.0s)
 * Clip-path wipe + rim glow + 3D wave cards + syntax code focus band
 * ============================================================================ */
export function NightPlateScene({ t }: { t: number }) {
  if (t < 21.1 || t > 29.1) return null;

  const wipeIn = easeIO(progress(t, 21.15, 0.78));
  const wipeOut = easeIO(progress(t, 28.15, 0.78));
  const topClip = (1 - wipeIn) * 100;
  const botClip = wipeOut * 100;

  const stats = [
    { k: '0', label: 'Backend servers', sub: '100% static Vercel Edge' },
    { k: '0', label: 'Analytics & ads', sub: 'Zero cookies or trackers' },
    { k: '604 KB', label: 'WebP assets', sub: 'Instant cold-start LCP' },
    { k: '60 Hz', label: 'Fixed timestep', sub: 'Deterministic physics' }
  ];

  const codePulse = 0.22 + 0.14 * (0.5 + 0.5 * Math.sin(t * 4.5));

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: `radial-gradient(circle at 72% 46%, #0b4a73 0%, ${BRAND.nightDeep} 68%)`,
        clipPath: `inset(${topClip.toFixed(2)}% 0% ${botClip.toFixed(2)}% 0%)`,
        willChange: 'clip-path',
        zIndex: 30,
        overflow: 'hidden'
      }}
    >
      <NauticalGrid t={t} dark />

      {/* Colored Rim-Light Glow behind focal code card */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          right: 60,
          top: 120,
          width: 480,
          height: 480,
          borderRadius: 9999,
          background: 'radial-gradient(circle, rgba(56,189,248,0.26) 0%, rgba(253,224,71,0.08) 45%, transparent 72%)',
          pointerEvents: 'none'
        }}
      />

      <div style={{ position: 'absolute', left: 72, top: 108, width: 608 }}>
        <div
          style={{
            display: 'inline-block',
            padding: '4px 12px',
            borderRadius: 8,
            background: 'rgba(56,189,248,0.14)',
            border: '1px solid rgba(56,189,248,0.4)',
            color: '#7dd3fc',
            fontFamily: BRAND.fontMono,
            fontSize: 12,
            fontWeight: 500,
            marginBottom: 16
          }}
        >
          Bioluminescent architecture
        </div>

        <KineticWords
          t={t}
          start={21.75}
          words={['Pure', 'Canvas.', 'Lazy', 'Three.js.', 'Offline', 'Saves.']}
          color="#fff9eb"
          highlightWords={['Three.js.', 'Offline']}
          accent={BRAND.nightCyan}
          fontSize={52}
          maxWidth={592}
        />

        {/* Staggered 3D Wave-Lift Telemetry Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16, marginTop: 28 }}>
          {stats.map((s, idx) => {
            const p = expoOut(progress(t, 22.4 + idx * 0.14, 0.45));
            const waveZ = Math.sin(t * 2.2 - idx * 0.8) * 6;
            return (
              <div
                key={s.label}
                style={{
                  padding: '16px 20px',
                  borderRadius: 16,
                  background: 'rgba(8, 47, 78, 0.78)',
                  border: '1.5px solid rgba(56,189,248,0.30)',
                  opacity: p,
                  backfaceVisibility: 'hidden',
                  transform: `translate3d(0, ${((1 - p) * 16 + waveZ * 0.4).toFixed(1)}px, ${waveZ.toFixed(1)}px) rotateX(${(waveZ * 0.5).toFixed(2)}deg)`,
                  willChange: 'transform, opacity'
                }}
              >
                <div style={{ fontFamily: BRAND.fontDisplay, fontSize: 30, fontWeight: 600, color: BRAND.gold, fontVariantNumeric: 'tabular-nums' }}>
                  {s.k}
                </div>
                <div style={{ fontSize: 15, fontWeight: 600, color: '#ffffff', marginTop: 4 }}>{s.label}</div>
                <div style={{ fontSize: 12, color: '#bae6fd', marginTop: 2 }}>{s.sub}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right-hand Syntax-Highlighted Engine Card with Pulsing Focus Band */}
      <div
        style={{
          position: 'absolute',
          right: 68,
          top: 156,
          width: 492,
          borderRadius: 16,
          background: 'rgba(4, 21, 39, 0.92)',
          border: '2px solid rgba(56,189,248,0.38)',
          boxShadow: '0 24px 48px rgba(0,0,0,0.52)',
          padding: 20,
          fontFamily: BRAND.fontMono,
          fontSize: 13.5,
          lineHeight: 1.72,
          color: '#e0f2fe',
          backfaceVisibility: 'hidden',
          transform: `rotateY(-8deg) rotateX(4deg) translate3d(0, ${((1 - expoOut(progress(t, 22.1, 0.55))) * 24).toFixed(1)}px, 0)`,
          opacity: expoOut(progress(t, 22.1, 0.55)),
          willChange: 'transform, opacity'
        }}
      >
        <div style={{ fontSize: 11, color: '#7dd3fc', marginBottom: 12 }}>src/game.js — deterministic 60Hz loop</div>
        <div><span style={{ color: '#94a3b8' }}>// Zero backend, portable UTF-8 Base64 saves</span></div>
        <div
          style={{
            margin: '4px -10px',
            padding: '2px 10px',
            borderRadius: 8,
            background: `rgba(56, 189, 248, ${codePulse.toFixed(3)})`,
            borderLeft: `3px solid ${BRAND.gold}`
          }}
        >
          <span style={{ color: '#38bdf8' }}>const</span> FIXED_DT = <span style={{ color: '#fde047' }}>1 / 60</span>;
        </div>
        <div><span style={{ color: '#38bdf8' }}>const</span> bundle = <span style={{ color: '#4ade80' }}>encodeSaveBundle</span>(profile);</div>
        <div><span style={{ color: '#38bdf8' }}>const</span> clean = <span style={{ color: '#4ade80' }}>sanitizeSession</span>(snap, data);</div>
        <div><span style={{ color: '#38bdf8' }}>if</span> (backdrop.<span style={{ color: '#4ade80' }}>isActive</span>()) backdrop.<span style={{ color: '#4ade80' }}>render</span>(dt);</div>
      </div>
    </div>
  );
}

/* ============================================================================
 * SCENE 5: OUTRO PAYOFF (28.2s - 34.0s)
 * Sunlit parchment crest + GPU shockwave ring + CTA
 * ============================================================================ */
export function OutroScene({ t }: { t: number }) {
  if (t < 28.2) return null;
  const enterK = expoOut(progress(t, 28.55, 0.65));
  const floatY = Math.sin(t * 2.4) * 5;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: enterK,
        zIndex: 20
      }}
    >
      <ClickRing t={t} triggerAt={28.65} x={STAGE_W / 2} y={STAGE_H / 2 - 20} size={180} color={BRAND.lagoonBright} />

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          marginBottom: 20,
          transform: `translate3d(0, ${floatY.toFixed(2)}px, 0)`,
          willChange: 'transform'
        }}
      >
        <img src="/assets/spr_salmon.webp" alt="" style={{ width: 64, height: 64, objectFit: 'contain' }} />
        <img src="/assets/spr_boat.webp" alt="" style={{ width: 84, height: 64, objectFit: 'contain' }} />
        <img src="/assets/spr_dolphin.webp" alt="" style={{ width: 68, height: 68, objectFit: 'contain' }} />
      </div>

      <KineticWords
        t={t}
        start={28.75}
        words={['Lagoon', 'Frenzy:', 'Gone', 'Fishing']}
        highlightWords={['Lagoon', 'Fishing']}
        accent={BRAND.lagoon}
        fontSize={64}
        align="center"
        maxWidth={960}
      />

      <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
        {['36 Islands', '7 Shore Factories', 'Zero Ads', 'MIT Open Source'].map((chip, i) => {
          const p = expoOut(progress(t, 29.4 + i * 0.1, 0.35));
          return (
            <span
              key={chip}
              style={{
                padding: '8px 16px',
                borderRadius: 10,
                background: '#ffffff',
                border: `2px solid ${BRAND.parchmentBorder}`,
                color: BRAND.inkPrimary,
                fontSize: 14,
                fontWeight: 600,
                opacity: p,
                transform: `translate3d(0, ${((1 - p) * 12).toFixed(1)}px, 0)`,
                willChange: 'transform, opacity'
              }}
            >
              {chip}
            </span>
          );
        })}
      </div>

      <div
        style={{
          marginTop: 28,
          padding: '14px 32px',
          borderRadius: 14,
          background: 'linear-gradient(180deg, #16a34a 0%, #15803d 55%, #166534 100%)',
          border: '2px solid #d49746',
          boxShadow: '0 14px 28px rgba(38,20,3,0.24)',
          color: '#ffffff',
          fontFamily: BRAND.fontDisplay,
          fontSize: 22,
          fontWeight: 600,
          opacity: expoOut(progress(t, 29.9, 0.45)),
          transform: `scale(${lerp(0.94, 1, expoOut(progress(t, 29.9, 0.45))).toFixed(4)})`
        }}
      >
        Play Free in Your Browser — github.com/avartan007
      </div>
    </div>
  );
}
