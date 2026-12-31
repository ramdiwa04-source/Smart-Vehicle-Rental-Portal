(() => {
  const TEMPLATE = document.createElement('template');
  TEMPLATE.innerHTML = `
    <style>
      :host {
        display: inline-block;
        width: var(--avt-width, 360px);
        max-width: 100%;
        aspect-ratio: 360 / 220;
        cursor: pointer;
        user-select: none;
        -webkit-user-select: none;
        touch-action: manipulation;
        outline: none;
        position: relative;
        vertical-align: middle;
        -webkit-tap-highlight-color: transparent;
      }

      :host(:focus-visible) .stage {
        outline: 2px solid #39ff88;
        outline-offset: 4px;
        border-radius: 90px;
      }

      .stage {
        position: relative;
        width: 100%;
        height: 100%;
        display: block;
        border-radius: 90px;
        transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), filter 0.35s ease;
      }

      :host(:hover) .stage {
        transform: translateY(-2px) scale(1.03);
      }

      :host(:active) .stage {
        transform: translateY(0) scale(0.985);
      }

      svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
      }

      .ring-cw {
        transform-origin: 95px 110px;
        animation: spinCW 24s linear infinite;
      }

      .ring-ccw {
        transform-origin: 95px 110px;
        animation: spinCCW 15s linear infinite;
      }

      .ring-fast {
        transform-origin: 95px 110px;
        animation: spinCW 9s linear infinite;
      }

      .rune-a { animation: runeFloatA 4.1s ease-in-out infinite; }
      .rune-b { animation: runeFloatB 5.2s ease-in-out infinite; }
      .rune-c { animation: runeFloatC 4.6s ease-in-out infinite; }
      .rift-arc { animation: riftPulse 2.3s ease-in-out infinite; }
      .rift-fork { animation: forkFlash 3.2s ease-in-out infinite; }
      .spark-rise-1 { animation: sparkRise 3.1s ease-out infinite; }
      .spark-rise-2 { animation: sparkRise 3.9s 1.1s ease-out infinite; }
      .spark-rise-3 { animation: sparkRise 2.8s 0.5s ease-out infinite; }
      .eye-blaze { animation: eyePulse 2.2s ease-in-out infinite; }
      .sheen-bar { animation: sheenSweep 5.2s ease-in-out infinite; }
      .doom-breath { animation: doomBreath 3.5s ease-in-out infinite; }
      .gold-ember { animation: emberGlow 3.2s ease-in-out infinite; }

      @keyframes spinCW { to { transform: rotate(360deg); } }
      @keyframes spinCCW { to { transform: rotate(-360deg); } }

      @keyframes runeFloatA {
        0%, 100% { transform: translate(0, 0) rotate(0deg); opacity: 0.78; }
        50% { transform: translate(2px, -6px) rotate(10deg); opacity: 1; }
      }

      @keyframes runeFloatB {
        0%, 100% { transform: translate(0, 0) rotate(0deg); opacity: 0.68; }
        50% { transform: translate(-3px, 5px) rotate(-11deg); opacity: 1; }
      }

      @keyframes runeFloatC {
        0%, 100% { transform: translate(0, 0) rotate(0deg); opacity: 0.72; }
        50% { transform: translate(3px, 4px) rotate(7deg); opacity: 1; }
      }

      @keyframes riftPulse {
        0%, 100% { opacity: 0.9; stroke-width: 2.8; }
        18% { opacity: 1; stroke-width: 3.7; }
        42% { opacity: 0.72; stroke-width: 2.2; }
        68% { opacity: 1; stroke-width: 3.9; }
      }

      @keyframes forkFlash {
        0%, 100% { opacity: 0.35; }
        20% { opacity: 0.95; }
        34% { opacity: 0.25; }
        72% { opacity: 0.88; }
        84% { opacity: 0.3; }
      }

      @keyframes sparkRise {
        0% { transform: translateY(0) scale(1); opacity: 0; }
        20% { opacity: 0.95; }
        100% { transform: translateY(-28px) scale(0.35); opacity: 0; }
      }

      @keyframes eyePulse {
        0%, 100% { opacity: 0.9; }
        50% { opacity: 1; }
      }

      @keyframes sheenSweep {
        0%, 24% { transform: translateX(-350px) skewX(-22deg); opacity: 0; }
        38% { opacity: 0.48; }
        58% { transform: translateX(350px) skewX(-22deg); opacity: 0; }
        100% { transform: translateX(350px) skewX(-22deg); opacity: 0; }
      }

      @keyframes doomBreath {
        0%, 100% { opacity: 0.56; }
        50% { opacity: 0.96; }
      }

      @keyframes emberGlow {
        0%, 100% { opacity: 0.45; }
        50% { opacity: 0.95; }
      }

      @media (prefers-reduced-motion: reduce) {
        .ring-cw, .ring-ccw, .ring-fast,
        .rune-a, .rune-b, .rune-c,
        .rift-arc, .rift-fork,
        .spark-rise-1, .spark-rise-2, .spark-rise-3,
        .eye-blaze, .sheen-bar, .doom-breath, .gold-ember {
          animation: none !important;
        }
        .stage { transition: none !important; }
      }
    </style>

    <div class="stage">
      <svg viewBox="0 0 360 220" width="360" height="220" aria-hidden="true">
        <defs>
          <!-- Deep cinematic bezel drop shadow -->
          <filter id="bezelShadow" x="-18%" y="-25%" width="136%" height="160%">
            <feDropShadow dx="0" dy="14" stdDeviation="13" flood-color="#000000" flood-opacity="0.78" />
          </filter>

          <!-- Subtle brushed-metal grain texture -->
          <filter id="brushedMetal" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9 0.08" numOctaves="2" seed="7" result="noise" />
            <feColorMatrix type="matrix"
              values="0 0 0 0 0.78
                      0 0 0 0 0.80
                      0 0 0 0 0.82
                      0 0 0 0.09 0" in="noise" result="grain" />
            <feComposite in="grain" in2="SourceGraphic" operator="atop" />
          </filter>

          <filter id="goldGlow" x="-45%" y="-45%" width="190%" height="190%">
            <feGaussianBlur stdDeviation="4.2" result="b1" />
            <feGaussianBlur stdDeviation="1.4" result="b2" />
            <feMerge>
              <feMergeNode in="b1" />
              <feMergeNode in="b2" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="emeraldBloom" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6.5" result="b1" />
            <feGaussianBlur stdDeviation="2.1" result="b2" />
            <feMerge>
              <feMergeNode in="b1" />
              <feMergeNode in="b2" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="eyeBlazeFilter" x="-90%" y="-90%" width="280%" height="280%">
            <feGaussianBlur stdDeviation="4.8" result="b1" />
            <feGaussianBlur stdDeviation="1.6" result="b2" />
            <feMerge>
              <feMergeNode in="b1" />
              <feMergeNode in="b2" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <!-- Real-Time Specular Gooey Liquid-Chrome Metaball Filter -->
          <filter id="liquidChromeGoo" x="-18%" y="-28%" width="136%" height="156%" color-interpolation-filters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="blur" />
            <feColorMatrix in="blur" mode="matrix"
              values="1 0 0 0 0
                      0 1 0 0 0
                      0 0 1 0 0
                      0 0 0 24 -9.5"
              result="goo" />
            <feGaussianBlur in="goo" stdDeviation="2.2" result="gooSmooth" />
            <feSpecularLighting in="gooSmooth" surfaceScale="5" specularConstant="1.15" specularExponent="24" lighting-color="#f8fafc" result="spec">
              <fePointLight x="180" y="55" z="140" />
            </feSpecularLighting>
            <feComposite in="spec" in2="goo" operator="in" result="specOut" />
            <feComposite in="SourceGraphic" in2="goo" operator="over" result="base" />
            <feBlend in="specOut" in2="base" mode="screen" />
          </filter>

          <!-- Clip paths -->
          <clipPath id="windowClip">
            <rect x="30" y="45" width="300" height="130" rx="65" ry="65" />
          </clipPath>
          <clipPath id="sphereClip">
            <circle cx="0" cy="0" r="55.5" />
          </clipPath>
          <clipPath id="maskClip">
            <path d="M -27 -21 L 0 -31 L 27 -21 L 31 5 L 22 36 L 0 45 L -22 36 L -31 5 Z" />
          </clipPath>

          <!-- OFF: Burnished Latverian Gold & Obsidian Bezel Gradients -->
          <linearGradient id="goldOuterRim" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fff0c4" />
            <stop offset="16%" stop-color="#d8a23c" />
            <stop offset="34%" stop-color="#4e3711" />
            <stop offset="52%" stop-color="#19130b" />
            <stop offset="70%" stop-color="#eac46c" />
            <stop offset="86%" stop-color="#8c6018" />
            <stop offset="100%" stop-color="#22190c" />
          </linearGradient>

          <linearGradient id="goldRecess" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#0b0906" />
            <stop offset="50%" stop-color="#2c2010" />
            <stop offset="100%" stop-color="#7c571c" />
          </linearGradient>

          <linearGradient id="goldInnerLip" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#f9df9d" />
            <stop offset="48%" stop-color="#8e621c" />
            <stop offset="100%" stop-color="#241908" />
          </linearGradient>

          <!-- ON: Cold Riveted Gunmetal Steel Armor Bezel Gradients -->
          <linearGradient id="steelOuterRim" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#9aa3ab" />
            <stop offset="18%" stop-color="#4a5259" />
            <stop offset="38%" stop-color="#1c2024" />
            <stop offset="58%" stop-color="#3c444a" />
            <stop offset="78%" stop-color="#6c757d" />
            <stop offset="100%" stop-color="#161a1e" />
          </linearGradient>

          <linearGradient id="steelRecess" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#090c0e" />
            <stop offset="55%" stop-color="#1e2429" />
            <stop offset="100%" stop-color="#3d454c" />
          </linearGradient>

          <linearGradient id="steelInnerLip" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#707982" />
            <stop offset="45%" stop-color="#262c31" />
            <stop offset="100%" stop-color="#0e1215" />
          </linearGradient>

          <radialGradient id="rivetMetal" cx="32%" cy="28%" r="68%">
            <stop offset="0%" stop-color="#f1f5f9" />
            <stop offset="38%" stop-color="#8e979f" />
            <stop offset="75%" stop-color="#32383e" />
            <stop offset="100%" stop-color="#0f1316" />
          </radialGradient>

          <!-- Window Backgrounds -->
          <radialGradient id="latveriaWindow" cx="26%" cy="52%" r="76%">
            <stop offset="0%" stop-color="#47310f" />
            <stop offset="38%" stop-color="#1a1207" />
            <stop offset="80%" stop-color="#080604" />
            <stop offset="100%" stop-color="#030201" />
          </radialGradient>

          <radialGradient id="doomWindow" cx="72%" cy="48%" r="78%">
            <stop offset="0%" stop-color="#145836" />
            <stop offset="36%" stop-color="#062214" />
            <stop offset="76%" stop-color="#020c07" />
            <stop offset="100%" stop-color="#010402" />
          </radialGradient>

          <!-- Outer Stage Auras -->
          <radialGradient id="goldAura" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#f8d882" stop-opacity="0.7" />
            <stop offset="52%" stop-color="#c9902a" stop-opacity="0.28" />
            <stop offset="100%" stop-color="#c9902a" stop-opacity="0" />
          </radialGradient>

          <radialGradient id="emeraldAura" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#39ff88" stop-opacity="0.72" />
            <stop offset="48%" stop-color="#0ea65b" stop-opacity="0.3" />
            <stop offset="100%" stop-color="#052e16" stop-opacity="0" />
          </radialGradient>

          <!-- Photorealistic Liquid-Chrome Environment-Map Sphere -->
          <linearGradient id="chromeEnvMap" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ffffff" />
            <stop offset="18%" stop-color="#e2e8f0" />
            <stop offset="34%" stop-color="#8b95a5" />
            <stop offset="46%" stop-color="#191e27" />
            <stop offset="52%" stop-color="#0d1117" />
            <stop offset="58%" stop-color="#5d6878" />
            <stop offset="70%" stop-color="#b8c4d4" />
            <stop offset="84%" stop-color="#4e4026" />
            <stop offset="100%" stop-color="#f2c96b" />
          </linearGradient>

          <radialGradient id="chromeSphereShade" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.45" />
            <stop offset="38%" stop-color="#94a3b8" stop-opacity="0" />
            <stop offset="72%" stop-color="#0b0e14" stop-opacity="0.48" />
            <stop offset="100%" stop-color="#000000" stop-opacity="0.82" />
          </radialGradient>

          <radialGradient id="goldRimBounce" cx="62%" cy="86%" r="58%">
            <stop offset="0%" stop-color="#ffe194" stop-opacity="0.85" />
            <stop offset="45%" stop-color="#c9932c" stop-opacity="0.28" />
            <stop offset="100%" stop-color="#c9932c" stop-opacity="0" />
          </radialGradient>

          <linearGradient id="chromeBand" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#f8fafc" />
            <stop offset="32%" stop-color="#94a3b8" />
            <stop offset="55%" stop-color="#1f2530" />
            <stop offset="78%" stop-color="#dce4ef" />
            <stop offset="100%" stop-color="#64748b" />
          </linearGradient>

          <!-- Doctor Doom Hood & Forged-Iron Monarch Armor Gradients -->
          <linearGradient id="doomHoodOuter" x1="15%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stop-color="#2a8654" />
            <stop offset="28%" stop-color="#134e30" />
            <stop offset="68%" stop-color="#082416" />
            <stop offset="100%" stop-color="#030f09" />
          </linearGradient>

          <linearGradient id="doomHoodInner" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#04140c" />
            <stop offset="55%" stop-color="#010503" />
            <stop offset="100%" stop-color="#062113" />
          </linearGradient>

          <linearGradient id="doomHoodRim" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#58ff9f" stop-opacity="0.95" />
            <stop offset="40%" stop-color="#167a46" />
            <stop offset="100%" stop-color="#04140c" />
          </linearGradient>

          <linearGradient id="forgedIronBase" x1="18%" y1="0%" x2="84%" y2="100%">
            <stop offset="0%" stop-color="#dce3e9" />
            <stop offset="22%" stop-color="#9ca6af" />
            <stop offset="48%" stop-color="#505a63" />
            <stop offset="72%" stop-color="#7c8791" />
            <stop offset="100%" stop-color="#23292f" />
          </linearGradient>

          <linearGradient id="forgedIronLeft" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#e5ebf0" stop-opacity="0.45" />
            <stop offset="100%" stop-color="#252c33" stop-opacity="0.35" />
          </linearGradient>

          <linearGradient id="forgedIronRight" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#20262c" stop-opacity="0.2" />
            <stop offset="100%" stop-color="#0b0f12" stop-opacity="0.58" />
          </linearGradient>

          <radialGradient id="eyeSpill" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#4dff94" stop-opacity="0.62" />
            <stop offset="100%" stop-color="#4dff94" stop-opacity="0" />
          </radialGradient>

          <linearGradient id="claspGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fff0bc" />
            <stop offset="50%" stop-color="#b88424" />
            <stop offset="100%" stop-color="#3c2808" />
          </linearGradient>

          <linearGradient id="riftCore" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#059669" stop-opacity="0.05" />
            <stop offset="22%" stop-color="#39ff88" />
            <stop offset="55%" stop-color="#eafff2" />
            <stop offset="82%" stop-color="#39ff88" />
            <stop offset="100%" stop-color="#10b981" stop-opacity="0.18" />
          </linearGradient>

          <linearGradient id="sheenGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0" />
            <stop offset="50%" stop-color="#ffffff" stop-opacity="0.34" />
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
          </linearGradient>
        </defs>

        <!-- Outer Atmospheric Lighting -->
        <ellipse id="auraGoldOuter" cx="95" cy="110" rx="116" ry="76" fill="url(#goldAura)" opacity="0.72" />
        <ellipse id="auraDoomOuter" class="doom-breath" cx="265" cy="110" rx="128" ry="84" fill="url(#emeraldAura)" opacity="0" />

        <!-- BEZEL: Exact 330 x 160 px at (15, 30) -->
        <g filter="url(#bezelShadow)">
          <!-- OFF: Burnished Latverian Gold & Obsidian Bezel -->
          <g id="bezelGold" opacity="1">
            <rect x="15" y="30" width="330" height="160" rx="80" ry="80" fill="url(#goldOuterRim)" filter="url(#brushedMetal)" />
            <rect x="21" y="36" width="318" height="148" rx="74" ry="74" fill="url(#goldRecess)" />
            <rect x="27" y="42" width="306" height="136" rx="68" ry="68" fill="#090705" stroke="url(#goldInnerLip)" stroke-width="2" />
            <!-- Engraved Latverian bezel tick marks -->
            <g stroke="#f0c869" stroke-width="1.2" stroke-linecap="round" opacity="0.58">
              <line x1="120" y1="33" x2="120" y2="39" />
              <line x1="150" y1="33" x2="150" y2="38" />
              <line x1="180" y1="32.5" x2="180" y2="40" />
              <line x1="210" y1="33" x2="210" y2="38" />
              <line x1="240" y1="33" x2="240" y2="39" />
              <line x1="120" y1="181" x2="120" y2="187" />
              <line x1="180" y1="180" x2="180" y2="187.5" />
              <line x1="240" y1="181" x2="240" y2="187" />
            </g>
            <!-- Top specular chrome-gold ridge -->
            <path d="M 88 32.5 H 272" stroke="#fff6d6" stroke-width="1.8" stroke-linecap="round" opacity="0.72" />
          </g>

          <!-- ON: Cold Riveted Gunmetal Steel Armor Bezel -->
          <g id="bezelSteel" opacity="0">
            <rect x="15" y="30" width="330" height="160" rx="80" ry="80" fill="url(#steelOuterRim)" filter="url(#brushedMetal)" />
            <rect x="21" y="36" width="318" height="148" rx="74" ry="74" fill="url(#steelRecess)" />
            <rect x="27" y="42" width="306" height="136" rx="68" ry="68" fill="#090d0f" stroke="url(#steelInnerLip)" stroke-width="2" />
            <!-- Emerald energy seepage along inner armor seam -->
            <rect x="29" y="44" width="302" height="132" rx="66" ry="66" fill="none" stroke="#2eff84" stroke-width="1.2" opacity="0.42" />
            <!-- Armor plate seam cuts -->
            <g stroke="#0b0e11" stroke-width="1.5" opacity="0.85">
              <line x1="138" y1="30" x2="141" y2="42" />
              <line x1="222" y1="30" x2="219" y2="42" />
              <line x1="138" y1="178" x2="141" y2="190" />
              <line x1="222" y1="178" x2="219" y2="190" />
            </g>
            <!-- 12 Machined countersunk gunmetal rivets -->
            <g>
              <g transform="translate(88, 37.5)"><circle r="4.2" fill="#0c1012"/><circle r="3.1" fill="url(#rivetMetal)"/><line x1="-1.6" y1="-1" x2="1.6" y2="1" stroke="#181e22" stroke-width="0.9"/></g>
              <g transform="translate(124, 36)"><circle r="3.8" fill="#0c1012"/><circle r="2.7" fill="url(#rivetMetal)"/><line x1="-1.4" y1="0.8" x2="1.4" y2="-0.8" stroke="#181e22" stroke-width="0.8"/></g>
              <g transform="translate(180, 35.5)"><circle r="4.4" fill="#0c1012"/><circle r="3.2" fill="url(#rivetMetal)"/><line x1="-1.7" y1="0" x2="1.7" y2="0" stroke="#181e22" stroke-width="0.9"/></g>
              <g transform="translate(236, 36)"><circle r="3.8" fill="#0c1012"/><circle r="2.7" fill="url(#rivetMetal)"/><line x1="-1.4" y1="-0.8" x2="1.4" y2="0.8" stroke="#181e22" stroke-width="0.8"/></g>
              <g transform="translate(272, 37.5)"><circle r="4.2" fill="#0c1012"/><circle r="3.1" fill="url(#rivetMetal)"/><line x1="-1.5" y1="1" x2="1.5" y2="-1" stroke="#181e22" stroke-width="0.9"/></g>
              <g transform="translate(88, 182.5)"><circle r="4.2" fill="#0c1012"/><circle r="3.1" fill="url(#rivetMetal)"/><line x1="-1.5" y1="1" x2="1.5" y2="-1" stroke="#181e22" stroke-width="0.9"/></g>
              <g transform="translate(124, 184)"><circle r="3.8" fill="#0c1012"/><circle r="2.7" fill="url(#rivetMetal)"/></g>
              <g transform="translate(180, 184.5)"><circle r="4.4" fill="#0c1012"/><circle r="3.2" fill="url(#rivetMetal)"/><line x1="0" y1="-1.7" x2="0" y2="1.7" stroke="#181e22" stroke-width="0.9"/></g>
              <g transform="translate(236, 184)"><circle r="3.8" fill="#0c1012"/><circle r="2.7" fill="url(#rivetMetal)"/></g>
              <g transform="translate(272, 182.5)"><circle r="4.2" fill="#0c1012"/><circle r="3.1" fill="url(#rivetMetal)"/><line x1="-1.6" y1="-1" x2="1.6" y2="1" stroke="#181e22" stroke-width="0.9"/></g>
              <g transform="translate(21, 110)"><circle r="4.4" fill="#0c1012"/><circle r="3.2" fill="url(#rivetMetal)"/><line x1="-1.5" y1="1" x2="1.5" y2="-1" stroke="#181e22" stroke-width="0.9"/></g>
              <g transform="translate(339, 110)"><circle r="4.4" fill="#0c1012"/><circle r="3.2" fill="url(#rivetMetal)"/><line x1="-1.5" y1="-1" x2="1.5" y2="1" stroke="#181e22" stroke-width="0.9"/></g>
            </g>
            <path d="M 88 32.5 H 272" stroke="#dce5ec" stroke-width="1.3" stroke-linecap="round" opacity="0.45" />
          </g>
        </g>

        <!-- WINDOW: Exact 300 x 130 px at (30, 45) -->
        <g clip-path="url(#windowClip)">
          <rect x="30" y="45" width="300" height="130" rx="65" ry="65" fill="url(#latveriaWindow)" />
          <rect id="doomBgLayer" x="30" y="45" width="300" height="130" rx="65" ry="65" fill="url(#doomWindow)" opacity="0" />

          <!-- OFF: Intricate Latverian Arcane Astrolabe Rings -->
          <g id="arcaneRings" opacity="1">
            <!-- Warm floor caustic pool under mercury sphere -->
            <ellipse cx="95" cy="158" rx="52" ry="11" fill="#f3c558" opacity="0.32" filter="url(#goldGlow)" />
            <g class="ring-cw">
              <circle cx="95" cy="110" r="62" fill="none" stroke="#e9bd5c" stroke-width="1.2" stroke-dasharray="14 6 2 6" opacity="0.72" />
              <circle cx="95" cy="110" r="59" fill="none" stroke="#a67723" stroke-width="0.8" opacity="0.45" />
              <path d="M 95 45 L 98 51 L 95 57 L 92 51 Z M 95 163 L 98 169 L 95 175 L 92 169 Z" fill="#ffe296" opacity="0.75" />
            </g>
            <g class="ring-ccw" filter="url(#goldGlow)">
              <circle cx="95" cy="110" r="50" fill="none" stroke="#ffe49e" stroke-width="1.15" stroke-dasharray="3 6 10 6" opacity="0.82" />
              <polygon points="95,62 136,134 54,134" fill="none" stroke="#f0c869" stroke-width="0.8" opacity="0.38" />
              <polygon points="95,158 136,86 54,86" fill="none" stroke="#f0c869" stroke-width="0.8" opacity="0.38" />
            </g>
            <!-- Faint golden drifting embers on right side of OFF window -->
            <g fill="#f9dc8e">
              <circle class="gold-ember" cx="215" cy="78" r="1.4" />
              <circle class="gold-ember" cx="268" cy="136" r="1.2" style="animation-delay:-1.2s" />
              <circle class="gold-ember" cx="294" cy="86" r="1.6" style="animation-delay:-2s" />
            </g>
          </g>

          <!-- ON: Jagged Explosive Emerald Doomsday Incursion Rift -->
          <g id="doomRift" opacity="0">
            <!-- Outer atmospheric emerald tear bloom -->
            <path d="M 32 114 L 74 96 L 106 118 L 146 78 L 176 122 L 210 86 L 246 116 L 290 98 L 328 112"
              fill="none" stroke="#059669" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" opacity="0.45" filter="url(#emeraldBloom)" />
            <!-- Secondary jagged dark void fracture -->
            <path d="M 32 114 L 74 96 L 106 118 L 146 78 L 176 122 L 210 86 L 246 116 L 290 98 L 328 112"
              fill="none" stroke="#011209" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.82" />
            <!-- White-hot electric plasma core -->
            <path class="rift-arc" d="M 32 114 L 74 96 L 106 118 L 146 78 L 176 122 L 210 86 L 246 116 L 290 98 L 328 112"
              fill="none" stroke="url(#riftCore)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" filter="url(#emeraldBloom)" />
            <!-- Branching lightning forks -->
            <g class="rift-fork" fill="none" stroke="#9cffc4" stroke-linecap="round" filter="url(#emeraldBloom)">
              <path d="M 106 118 L 118 142 L 128 156" stroke-width="1.4" />
              <path d="M 146 78 L 136 60 L 144 48" stroke-width="1.5" />
              <path d="M 176 122 L 188 144 L 182 162" stroke-width="1.3" />
              <path d="M 210 86 L 198 64 L 208 52" stroke-width="1.4" />
              <path d="M 74 96 L 62 76" stroke-width="1.1" />
            </g>
            <!-- Rising emerald rift sparks -->
            <g fill="#caffdf">
              <circle class="spark-rise-1" cx="96" cy="130" r="1.8" />
              <circle class="spark-rise-2" cx="158" cy="134" r="1.5" />
              <circle class="spark-rise-3" cx="192" cy="126" r="2" />
            </g>
          </g>

          <!-- ON: Detailed Floating Animated Hexagonal Runes -->
          <g id="doomRunes" opacity="0" fill="none" stroke="#53ff9c" filter="url(#emeraldBloom)">
            <g class="rune-a">
              <polygon points="154,62 166,55 178,62 178,76 166,83 154,76" stroke-width="1.4" fill="rgba(16,185,129,0.1)" />
              <path d="M 166 59 L 166 79 M 159 66 L 173 72 M 173 66 L 159 72" stroke-width="0.95" opacity="0.85" />
            </g>
            <g class="rune-b">
              <polygon points="122,126 132,120 142,126 142,138 132,144 122,138" stroke-width="1.3" fill="rgba(16,185,129,0.08)" />
              <polygon points="132,125 137,134 127,134" stroke-width="0.9" />
              <circle cx="132" cy="132" r="1.6" fill="#9cffc4" />
            </g>
            <g class="rune-c">
              <polygon points="182,128 192,122 202,128 202,140 192,146 182,140" stroke-width="1.3" fill="rgba(16,185,129,0.1)" />
              <path d="M 192 125 L 196 134 L 192 143 L 188 134 Z" stroke-width="0.95" />
            </g>
            <g class="rune-b">
              <polygon points="88,72 97,67 106,72 106,82 97,87 88,82" stroke-width="1.15" opacity="0.72" />
              <line x1="97" y1="70" x2="97" y2="84" stroke-width="0.9" opacity="0.7" />
            </g>
            <g class="rune-c">
              <polygon points="56,124 64,119 72,124 72,134 64,139 56,134" stroke-width="1.1" opacity="0.6" />
              <circle cx="64" cy="129" r="2" stroke-width="0.8" opacity="0.65" />
            </g>
            <g class="rune-a">
              <polygon points="118,54 124,50 130,54 130,61 124,65 118,61" stroke-width="1" opacity="0.65" />
            </g>
          </g>

          <!-- Real-Time Specular Gooey Liquid-Chrome Metaball Tendrils -->
          <g id="metaballGroup" filter="url(#liquidChromeGoo)" opacity="0">
            <circle id="metaA" cx="95" cy="110" r="38" fill="url(#chromeBand)" />
            <circle id="metaB" cx="95" cy="110" r="26" fill="url(#chromeBand)" />
            <circle id="metaC" cx="95" cy="110" r="20" fill="url(#chromeBand)" />
            <circle id="metaD" cx="95" cy="110" r="24" fill="url(#chromeBand)" />
            <circle id="metaE" cx="95" cy="110" r="18" fill="url(#chromeBand)" />
            <circle id="metaF" cx="95" cy="110" r="38" fill="url(#chromeBand)" />
          </g>

          <!-- Sweeping Glass Sheen -->
          <rect class="sheen-bar" x="150" y="38" width="46" height="150" fill="url(#sheenGrad)" opacity="0.35" />

          <!-- Recessed Window Inner Shadow Rim -->
          <rect x="30" y="45" width="300" height="130" rx="65" ry="65" fill="none" stroke="#000000" stroke-width="5.5" opacity="0.62" />
        </g>

        <!-- KNOB GROUP: 112px diameter (r=56), OFF cx=95, ON cx=265 -->
        <g id="knob" transform="translate(95, 110)">
          <ellipse cx="0" cy="49" rx="44" ry="10" fill="#000000" opacity="0.62" />

          <!-- OFF: Photorealistic Liquid-Chrome Mercury Sphere -->
          <g id="mercuryKnob" opacity="1">
            <g clip-path="url(#sphereClip)">
              <!-- Environment-mapped chrome reflection -->
              <circle cx="0" cy="0" r="56" fill="url(#chromeEnvMap)" />
              <!-- Horizon distortion wave -->
              <path d="M -60 -2 C -32 -14 -8 10 22 -4 C 38 -11 50 -6 62 0 L 62 12 C 38 18 14 2 -16 14 C -36 22 -52 10 -60 8 Z"
                fill="#11161f" opacity="0.68" />
              <path d="M -56 14 C -28 2 0 22 30 8 C 44 2 52 8 58 10" fill="none" stroke="#f8fafc" stroke-width="2.4" opacity="0.52" />
              <!-- Spherical darkening & golden floor bounce -->
              <circle cx="0" cy="0" r="56" fill="url(#chromeSphereShade)" />
              <circle cx="0" cy="0" r="56" fill="url(#goldRimBounce)" />
              <!-- Crisp overhead studio softbox reflection -->
              <path d="M -30 -30 C -14 -44 12 -44 24 -30 C 16 -22 -8 -20 -24 -24 Z" fill="#ffffff" opacity="0.72" />
              <ellipse cx="-24" cy="-16" rx="9" ry="5" fill="#ffffff" opacity="0.88" transform="rotate(-32 -24 -16)" />
              <circle cx="-12" cy="-28" r="3" fill="#ffffff" opacity="0.95" />
              <!-- Bottom sharp crescent specular -->
              <path d="M -34 32 Q 0 54 34 32" fill="none" stroke="#ffe49e" stroke-width="3.2" stroke-linecap="round" opacity="0.72" filter="url(#goldGlow)" />
            </g>
            <!-- Outer metallic bevel rim -->
            <circle cx="0" cy="0" r="55.2" fill="none" stroke="#f7df9d" stroke-width="1.5" opacity="0.85" />
            <circle cx="0" cy="0" r="53.6" fill="none" stroke="#1e222a" stroke-width="0.9" opacity="0.5" />
          </g>

          <!-- ON: Sculptural Doctor Doom Hooded Forged-Iron Monarch Mask -->
          <g id="doomKnob" opacity="0">
            <!-- Emerald-lined circular sovereign housing -->
            <circle cx="0" cy="0" r="56" fill="#06160e" stroke="url(#doomHoodRim)" stroke-width="2.3" />
            <circle cx="0" cy="0" r="52.5" fill="none" stroke="#39ff88" stroke-width="0.8" opacity="0.32" />

            <!-- Heavy Draped Sovereign Hood & Peak Cowl -->
            <path d="M -47 36 C -52 10 -48 -30 -22 -49 C -10 -56 10 -56 22 -49 C 48 -30 52 10 47 36 L 34 49 L -34 49 Z"
              fill="url(#doomHoodOuter)" stroke="#2fd079" stroke-width="1.2" stroke-opacity="0.62" />
            <!-- Sculpted outer cowl folds -->
            <path d="M -44 18 C -42 -12 -32 -36 -14 -48 M 44 18 C 42 -12 32 -36 14 -48"
              fill="none" stroke="#48ff99" stroke-width="1.15" opacity="0.38" />
            <path d="M -39 36 C -42 12 -38 -16 -24 -36 M 39 36 C 42 12 38 -16 24 -36"
              fill="none" stroke="#030d08" stroke-width="3.2" opacity="0.65" />
            <!-- Deep interior hood cavern -->
            <path d="M -34 32 C -38 2 -34 -26 -14 -40 L 0 -43 L 14 -40 C 34 -26 38 2 34 32 L 24 44 L -24 44 Z"
              fill="url(#doomHoodInner)" />

            <!-- Hood Peak Shadow Point Overhang -->
            <path d="M -28 -25 Q 0 -42 28 -25 Q 0 -30 -28 -25 Z" fill="#175c38" opacity="0.8" />

            <!-- Sculpted Forged-Iron Monarch Faceplate -->
            <g>
              <path d="M -27 -21 L 0 -31 L 27 -21 L 31 5 L 22 36 L 0 45 L -22 36 L -31 5 Z"
                fill="url(#forgedIronBase)" stroke="#13191d" stroke-width="1.6" stroke-linejoin="round" />

              <!-- Brushed armor grain + asymmetric side shading inside mask -->
              <g clip-path="url(#maskClip)">
                <rect x="-32" y="-32" width="32" height="80" fill="url(#forgedIronLeft)" />
                <rect x="0" y="-32" width="32" height="80" fill="url(#forgedIronRight)" />
                <rect x="-32" y="-32" width="64" height="80" fill="transparent" filter="url(#brushedMetal)" opacity="0.8" />
                <!-- Emerald eye bounce light spilling onto cheekbones -->
                <ellipse cx="-14" cy="4" rx="14" ry="9" fill="url(#eyeSpill)" />
                <ellipse cx="14" cy="4" rx="14" ry="9" fill="url(#eyeSpill)" />
              </g>

              <!-- Forehead crown bevel & center keel -->
              <path d="M 0 -31 L 0 -5" stroke="#eef3f7" stroke-width="1.2" opacity="0.48" />
              <path d="M -27 -21 L 0 -14 L 27 -21" fill="none" stroke="#181f24" stroke-width="1.1" opacity="0.65" />

              <!-- Heavy angry overhanging brow ridge -->
              <path d="M -29 -10 L 0 -2 L 29 -10 L 26 -3 L 0 4 L -26 -3 Z"
                fill="#1f262c" stroke="#0d1215" stroke-width="1" />
              <path d="M -28 -10.5 L 0 -2.5 L 28 -10.5" fill="none" stroke="#e4ebf0" stroke-width="1.4" opacity="0.68" />

              <!-- Sharp cheekbones & vertical nose bridge -->
              <path d="M -27 8 L -11 16 L -14 34 M 27 8 L 11 16 L 14 34"
                fill="none" stroke="#222a31" stroke-width="1.5" stroke-linecap="round" />
              <path d="M -4 -1 L 4 -1 L 6 14 L 0 16 L -6 14 Z"
                fill="#69747d" stroke="#1d2429" stroke-width="1.1" />
              <line x1="0" y1="0" x2="0" y2="14" stroke="#e2e9ef" stroke-width="1" opacity="0.6" />

              <!-- Deep recessed curved vertical mouth grille -->
              <path d="M -16 17 Q 0 15 16 17 L 14 34 Q 0 38 -14 34 Z"
                fill="#141a1e" stroke="#7d8992" stroke-width="1" />
              <g stroke="#050809" stroke-width="2.2" stroke-linecap="round">
                <line x1="-11" y1="19" x2="-10" y2="32" />
                <line x1="-6.5" y1="18.5" x2="-6" y2="33.5" />
                <line x1="-2" y1="18.2" x2="-2" y2="34.5" />
                <line x1="2" y1="18.2" x2="2" y2="34.5" />
                <line x1="6.5" y1="18.5" x2="6" y2="33.5" />
                <line x1="11" y1="19" x2="10" y2="32" />
              </g>
              <line x1="-13" y1="25.5" x2="13" y2="25.5" stroke="#5d6972" stroke-width="0.7" opacity="0.6" />

              <!-- Temple & jaw plate rivets -->
              <g fill="#e1e8ed" stroke="#141a1e" stroke-width="0.6">
                <circle cx="-23" cy="-16" r="1.5" />
                <circle cx="23" cy="-16" r="1.5" />
                <circle cx="-23" cy="7" r="1.6" />
                <circle cx="23" cy="7" r="1.6" />
                <circle cx="-17" cy="30" r="1.6" />
                <circle cx="17" cy="30" r="1.6" />
              </g>

              <!-- Recessed dark eye sockets -->
              <path d="M -24 -6 L -5 -1 L -7 6 L -22 3 Z" fill="#041008" />
              <path d="M 24 -6 L 5 -1 L 7 6 L 22 3 Z" fill="#041008" />

              <!-- Blazing Glowing Emerald Eyes -->
              <g class="eye-blaze" filter="url(#eyeBlazeFilter)">
                <path d="M -22 -4.5 L -6.5 -0.2 L -8 4.4 L -20.5 1.4 Z" fill="#3cff8e" />
                <path d="M 22 -4.5 L 6.5 -0.2 L 8 4.4 L 20.5 1.4 Z" fill="#3cff8e" />
                <path d="M -19 -2.2 L -8.5 0.6" stroke="#f2fff7" stroke-width="1.5" stroke-linecap="round" />
                <path d="M 19 -2.2 L 8.5 0.6" stroke="#f2fff7" stroke-width="1.5" stroke-linecap="round" />
              </g>
            </g>

            <!-- Ornate twin gilded cloak clasp medallions -->
            <g>
              <circle cx="-33" cy="40" r="4.8" fill="url(#claspGold)" stroke="#1b1407" stroke-width="1" />
              <circle cx="-33" cy="40" r="2.2" fill="none" stroke="#fff3c4" stroke-width="0.7" opacity="0.7" />
              <circle cx="33" cy="40" r="4.8" fill="url(#claspGold)" stroke="#1b1407" stroke-width="1" />
              <circle cx="33" cy="40" r="2.2" fill="none" stroke="#fff3c4" stroke-width="0.7" opacity="0.7" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  `;

  const OFF_X = 95;
  const ON_X = 265;
  const DURATION_MS = 780;

  function easeInOutQuart(t) {
    return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
  }

  class AvtDoctorDoom extends HTMLElement {
    static get observedAttributes() {
      return ['checked'];
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' }).appendChild(TEMPLATE.content.cloneNode(true));
      this._checked = false;
      this._progress = 0;
      this._startProgress = 0;
      this._targetProgress = 0;
      this._animStart = 0;
      this._rafId = null;
      this._reducedMotion = window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

      this._onClick = this._handleClick.bind(this);
      this._onKeyDown = this._handleKeyDown.bind(this);
      this._onMotionChange = () => this._render(this._progress);

      const get = (id) => this.shadowRoot.getElementById(id);
      this._refs = {
        knob: get('knob'),
        mercuryKnob: get('mercuryKnob'),
        doomKnob: get('doomKnob'),
        bezelGold: get('bezelGold'),
        bezelSteel: get('bezelSteel'),
        doomBgLayer: get('doomBgLayer'),
        arcaneRings: get('arcaneRings'),
        doomRift: get('doomRift'),
        doomRunes: get('doomRunes'),
        auraGoldOuter: get('auraGoldOuter'),
        auraDoomOuter: get('auraDoomOuter'),
        metaballGroup: get('metaballGroup'),
        metaA: get('metaA'),
        metaB: get('metaB'),
        metaC: get('metaC'),
        metaD: get('metaD'),
        metaE: get('metaE'),
        metaF: get('metaF'),
      };
    }

    connectedCallback() {
      if (!this.hasAttribute('role')) this.setAttribute('role', 'switch');
      if (!this.hasAttribute('tabindex')) this.setAttribute('tabindex', '0');
      if (!this.hasAttribute('aria-label')) {
        this.setAttribute('aria-label', 'Toggle Doctor Doom Dark Mode');
      }

      this._checked = this.hasAttribute('checked');
      this._progress = this._checked ? 1 : 0;
      this._targetProgress = this._progress;
      this.setAttribute('aria-checked', String(this._checked));
      this._render(this._progress);

      this.addEventListener('click', this._onClick);
      this.addEventListener('keydown', this._onKeyDown);
      if (this._reducedMotion && this._reducedMotion.addEventListener) {
        this._reducedMotion.addEventListener('change', this._onMotionChange);
      }
    }

    disconnectedCallback() {
      this._cancelAnim();
      this.removeEventListener('click', this._onClick);
      this.removeEventListener('keydown', this._onKeyDown);
      if (this._reducedMotion && this._reducedMotion.removeEventListener) {
        this._reducedMotion.removeEventListener('change', this._onMotionChange);
      }
    }

    attributeChangedCallback(name, _oldVal, newVal) {
      if (name === 'checked') {
        const next = newVal !== null;
        if (next !== this._checked) {
          this._checked = next;
          this.setAttribute('aria-checked', String(next));
          this._animateTo(next ? 1 : 0);
        }
      }
    }

    get checked() {
      return this._checked;
    }

    set checked(val) {
      const next = Boolean(val);
      if (next === this._checked) return;
      this._checked = next;
      if (next) this.setAttribute('checked', '');
      else this.removeAttribute('checked');
      this.setAttribute('aria-checked', String(next));
      this._animateTo(next ? 1 : 0);
    }

    _handleClick() {
      this.checked = !this.checked;
      this.dispatchEvent(
        new CustomEvent('change', {
          detail: { checked: this._checked },
          bubbles: true,
          composed: true,
        })
      );
    }

    _handleKeyDown(e) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        this._handleClick();
      }
    }

    _cancelAnim() {
      if (this._rafId !== null) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
    }

    _animateTo(target) {
      this._cancelAnim();
      if (this._reducedMotion && this._reducedMotion.matches) {
        this._progress = target;
        this._render(target);
        return;
      }
      this._startProgress = this._progress;
      this._targetProgress = target;
      this._animStart = performance.now();

      const step = (now) => {
        const elapsed = now - this._animStart;
        const raw = Math.min(1, elapsed / DURATION_MS);
        const eased = easeInOutQuart(raw);
        this._progress = this._startProgress + (this._targetProgress - this._startProgress) * eased;
        this._render(this._progress);

        if (raw < 1) {
          this._rafId = requestAnimationFrame(step);
        } else {
          this._rafId = null;
          this._progress = this._targetProgress;
          this._render(this._progress);
        }
      };

      this._rafId = requestAnimationFrame(step);
    }

    _render(p) {
      const r = this._refs;
      const x = OFF_X + (ON_X - OFF_X) * p;
      const inv = 1 - p;

      r.knob.setAttribute('transform', `translate(${x.toFixed(2)}, 110)`);
      // Sharper dramatic visual split between Mercury Sphere and Doctor Doom Mask
      const mercOpacity = Math.max(0, Math.min(1, (0.58 - p) / 0.58));
      const doomOpacity = Math.max(0, Math.min(1, (p - 0.36) / 0.64));
      r.mercuryKnob.setAttribute('opacity', mercOpacity.toFixed(3));
      r.doomKnob.setAttribute('opacity', doomOpacity.toFixed(3));

      r.bezelGold.setAttribute('opacity', inv.toFixed(3));
      r.bezelSteel.setAttribute('opacity', p.toFixed(3));
      r.doomBgLayer.setAttribute('opacity', p.toFixed(3));
      r.arcaneRings.setAttribute('opacity', Math.max(0, (0.7 - p) / 0.7).toFixed(3));
      r.doomRift.setAttribute('opacity', Math.max(0, (p - 0.1) / 0.9).toFixed(3));
      r.doomRunes.setAttribute('opacity', Math.max(0, (p - 0.22) / 0.78).toFixed(3));

      r.auraGoldOuter.setAttribute('opacity', (inv * 0.72).toFixed(3));
      r.auraDoomOuter.setAttribute('opacity', (p * 0.85).toFixed(3));

      // Flowing 6-node liquid-chrome metaball tendril bridge
      const midArc = Math.sin(p * Math.PI);
      const reduced = this._reducedMotion && this._reducedMotion.matches;
      if (!reduced && midArc > 0.015) {
        r.metaballGroup.setAttribute('opacity', Math.min(1, midArc * 1.55).toFixed(3));
        const lead = OFF_X + (ON_X - OFF_X) * Math.min(1, p * 1.16);
        const trail = OFF_X + (ON_X - OFF_X) * Math.max(0, (p - 0.2) / 0.8);
        const span = lead - trail;
        const wave = Math.sin(p * Math.PI * 2.5);

        r.metaA.setAttribute('cx', trail.toFixed(1));
        r.metaA.setAttribute('r', (35 - midArc * 11).toFixed(1));

        r.metaB.setAttribute('cx', (trail + span * 0.22).toFixed(1));
        r.metaB.setAttribute('cy', (110 - wave * 11).toFixed(1));
        r.metaB.setAttribute('r', (24 + midArc * 7).toFixed(1));

        r.metaC.setAttribute('cx', (trail + span * 0.44).toFixed(1));
        r.metaC.setAttribute('cy', (110 + wave * 9).toFixed(1));
        r.metaC.setAttribute('r', (19 + midArc * 8).toFixed(1));

        r.metaD.setAttribute('cx', (trail + span * 0.65).toFixed(1));
        r.metaD.setAttribute('cy', (110 - wave * 8).toFixed(1));
        r.metaD.setAttribute('r', (22 + midArc * 6).toFixed(1));

        r.metaE.setAttribute('cx', (trail + span * 0.82).toFixed(1));
        r.metaE.setAttribute('cy', (110 + wave * 6).toFixed(1));
        r.metaE.setAttribute('r', (18 + midArc * 6).toFixed(1));

        r.metaF.setAttribute('cx', lead.toFixed(1));
        r.metaF.setAttribute('r', (35 + midArc * 5).toFixed(1));
      } else {
        r.metaballGroup.setAttribute('opacity', '0');
      }
    }
  }

  if (!customElements.get('avt-doctordoom')) {
    customElements.define('avt-doctordoom', AvtDoctorDoom);
  }
})();
