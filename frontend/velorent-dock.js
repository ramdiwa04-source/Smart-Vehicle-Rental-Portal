(() => {
  // 5x5 LED Dot-Matrix Icon definitions (1 = lit pixel)
  const DOT_ICONS = {
    home: [
      [0, 0, 1, 0, 0],
      [0, 1, 1, 1, 0],
      [1, 1, 0, 1, 1],
      [0, 1, 0, 1, 0],
      [0, 1, 1, 1, 0],
    ],
    vehicles: [
      [0, 1, 1, 1, 0],
      [1, 0, 1, 0, 1],
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [0, 1, 0, 1, 0],
    ],
    search: [
      [0, 1, 1, 0, 0],
      [1, 0, 0, 1, 0],
      [1, 0, 0, 1, 0],
      [0, 1, 1, 0, 0],
      [0, 0, 0, 1, 1],
    ],
    bookings: [
      [0, 1, 0, 1, 0],
      [1, 1, 1, 1, 1],
      [1, 0, 1, 0, 1],
      [1, 1, 0, 1, 1],
      [1, 1, 1, 1, 1],
    ],
    profile: [
      [0, 1, 1, 1, 0],
      [0, 1, 1, 1, 0],
      [0, 0, 1, 0, 0],
      [0, 1, 1, 1, 0],
      [1, 1, 1, 1, 1],
    ],
  };

  const DEFAULT_TABS = [
    { id: 'home', label: 'Home', icon: 'home', href: './index.html#top' },
    { id: 'vehicles', label: 'Vehicles', icon: 'vehicles', href: './index.html#fleet' },
    { id: 'search', label: 'Search', icon: 'search', href: './index.html#search' },
    { id: 'bookings', label: 'Bookings', icon: 'bookings', href: './index.html#myBookings' },
    { id: 'profile', label: 'Profile', icon: 'profile', href: './login.html' },
  ];

  function buildDotIconSVG(iconKey) {
    const grid = DOT_ICONS[iconKey] || DOT_ICONS.home;
    let dots = '';
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        if (grid[r][c]) {
          dots += `<circle cx="${c * 4 + 2}" cy="${r * 4 + 2}" r="1.45" />`;
        } else {
          dots += `<circle class="dim-dot" cx="${c * 4 + 2}" cy="${r * 4 + 2}" r="0.72" />`;
        }
      }
    }
    return `<svg class="dot-icon" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">${dots}</svg>`;
  }

  const TEMPLATE = document.createElement('template');
  TEMPLATE.innerHTML = `
    <style>
      *, *::before, *::after {
        box-sizing: border-box;
      }

      :host {
        display: block;
        width: max-content;
        max-width: 100%;
        box-sizing: border-box;
        user-select: none;
        -webkit-user-select: none;
        touch-action: pan-y;
        font-family: 'DM Sans', system-ui, -apple-system, sans-serif;
        --lg-emerald: #34d399;
        --lg-emerald-bright: #7df0be;
        --lg-crimson: #A31C1B;
      }

      /* Apple-style Liquid Glass Outer Capsule */
      .bezel {
        position: relative;
        padding: 4px;
        border-radius: 999px;
        background:
          linear-gradient(180deg,
            rgba(255, 255, 255, 0.16) 0%,
            rgba(6, 17, 12, 0.42) 30%,
            rgba(23, 23, 23, 0.56) 100%);
        border: 1px solid rgba(255, 255, 255, 0.16);
        box-shadow:
          0 20px 50px rgba(0, 0, 0, 0.52),
          0 4px 16px rgba(6, 17, 12, 0.45),
          inset 0 1px 0 rgba(255, 255, 255, 0.36),
          inset 0 -1px 0 rgba(255, 255, 255, 0.06);
        backdrop-filter: blur(28px) saturate(185%);
        -webkit-backdrop-filter: blur(28px) saturate(185%);
        transition: box-shadow 0.35s ease, border-color 0.35s ease;
      }

      .bezel:hover {
        border-color: rgba(255, 255, 255, 0.24);
        box-shadow:
          0 24px 58px rgba(0, 0, 0, 0.58),
          0 6px 20px rgba(6, 17, 12, 0.52),
          inset 0 1px 0 rgba(255, 255, 255, 0.42),
          inset 0 -1px 0 rgba(52, 211, 153, 0.12);
      }

      /* Light Mode Liquid Crystal Glass */
      :host([data-theme="light"]) .bezel {
        background:
          linear-gradient(180deg,
            rgba(255, 255, 255, 0.72) 0%,
            rgba(232, 239, 235, 0.56) 100%);
        border: 1px solid rgba(6, 17, 12, 0.12);
        box-shadow:
          0 16px 40px rgba(6, 17, 12, 0.14),
          0 2px 8px rgba(6, 17, 12, 0.06),
          inset 0 1px 0 rgba(255, 255, 255, 0.92),
          inset 0 -1px 0 rgba(6, 17, 12, 0.06);
      }

      /* Delicate liquid top refraction highlight */
      .bezel::before {
        content: '';
        position: absolute;
        top: 1px;
        left: 10%;
        right: 10%;
        height: 1px;
        border-radius: 999px;
        pointer-events: none;
        background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.65), transparent);
      }

      .trough {
        position: relative;
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        align-items: center;
        padding: 4px;
        border-radius: 999px;
        background:
          linear-gradient(180deg, rgba(6, 17, 12, 0.52) 0%, rgba(23, 23, 23, 0.42) 100%);
        border: 1px solid rgba(255, 255, 255, 0.07);
        box-shadow:
          inset 0 2px 10px rgba(0, 0, 0, 0.42),
          inset 0 -1px 0 rgba(255, 255, 255, 0.08);
        overflow: hidden;
      }

      :host([data-theme="light"]) .trough {
        background: rgba(6, 17, 12, 0.06);
        border-color: rgba(6, 17, 12, 0.07);
        box-shadow: inset 0 2px 8px rgba(6, 17, 12, 0.08);
      }

      /* Subtle canvas liquid trail */
      .trail-canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 1;
      }

      /* Liquid Glass Floating Active Indicator */
      .lens {
        position: absolute;
        top: 4px;
        left: 4px;
        height: calc(100% - 8px);
        width: 80px;
        border-radius: 999px;
        z-index: 2;
        pointer-events: none;
        background:
          linear-gradient(180deg,
            rgba(255, 255, 255, 0.24) 0%,
            rgba(52, 211, 153, 0.16) 42%,
            rgba(6, 17, 12, 0.62) 100%);
        border: 1px solid rgba(255, 255, 255, 0.28);
        box-shadow:
          0 6px 20px rgba(0, 0, 0, 0.36),
          0 0 18px rgba(52, 211, 153, 0.22),
          inset 0 1px 1px rgba(255, 255, 255, 0.58),
          inset 0 -2px 10px rgba(52, 211, 153, 0.18);
        backdrop-filter: blur(18px) saturate(180%);
        -webkit-backdrop-filter: blur(18px) saturate(180%);
        transform: translate3d(0, 0, 0) scaleX(1) scaleY(1);
        transform-origin: center;
        will-change: transform, width;
      }

      :host([data-theme="light"]) .lens {
        background:
          linear-gradient(180deg,
            rgba(255, 255, 255, 0.94) 0%,
            rgba(229, 242, 236, 0.88) 100%);
        border: 1px solid rgba(6, 17, 12, 0.14);
        box-shadow:
          0 4px 16px rgba(6, 17, 12, 0.12),
          0 0 14px rgba(16, 185, 129, 0.16),
          inset 0 1px 0 rgba(255, 255, 255, 1);
      }

      /* Curved specular glass arc on lens */
      .lens::before {
        content: '';
        position: absolute;
        top: 2px;
        left: 14%;
        right: 14%;
        height: 44%;
        border-radius: 999px;
        background: linear-gradient(180deg, rgba(255, 255, 255, 0.34), transparent);
        pointer-events: none;
      }

      /* Crisp Crimson Red small active highlight pip */
      .lens::after {
        content: '';
        position: absolute;
        bottom: 3px;
        left: 50%;
        width: 18px;
        height: 2.5px;
        border-radius: 999px;
        transform: translateX(-50%);
        background: linear-gradient(90deg, #8b1615, #c92625, #8b1615);
        box-shadow: 0 0 8px rgba(163, 28, 27, 0.72);
      }

      /* Liquid ripple layer */
      .ripple {
        position: absolute;
        border-radius: 50%;
        pointer-events: none;
        z-index: 2;
        transform: translate(-50%, -50%) scale(0);
        background: radial-gradient(circle, rgba(110, 231, 183, 0.4) 0%, rgba(16, 185, 129, 0.14) 55%, transparent 72%);
        animation: liquidRipple 560ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }

      @keyframes liquidRipple {
        to {
          transform: translate(-50%, -50%) scale(2.6);
          opacity: 0;
        }
      }

      .tab {
        position: relative;
        z-index: 3;
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
        min-width: 72px;
        min-height: 46px;
        padding: 6px 12px;
        border: 0;
        border-radius: 999px;
        background: transparent;
        color: rgba(212, 224, 218, 0.72);
        font-family: inherit;
        font-size: 10px;
        font-weight: 600;
        letter-spacing: 0.35px;
        text-transform: uppercase;
        cursor: pointer;
        outline: none;
        white-space: nowrap;
        transition: color 0.28s cubic-bezier(0.22, 1, 0.36, 1);
        -webkit-tap-highlight-color: transparent;
      }

      :host([data-theme="light"]) .tab {
        color: rgba(23, 23, 23, 0.62);
      }

      .tab-inner {
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
        transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
        will-change: transform;
      }

      .tab:active .tab-inner {
        transform: scale(0.92);
      }

      .tab:hover {
        color: #f3f7f5;
      }

      :host([data-theme="light"]) .tab:hover {
        color: #06110C;
      }

      .tab:focus-visible {
        box-shadow: inset 0 0 0 2px rgba(110, 231, 183, 0.85);
      }

      .tab[aria-selected="true"] {
        color: #f2fff9;
        font-weight: 700;
      }

      :host([data-theme="light"]) .tab[aria-selected="true"] {
        color: #06110C;
      }

      .dot-icon {
        display: block;
        width: 19px;
        height: 19px;
        overflow: visible;
        transition:
          transform 0.36s cubic-bezier(0.34, 1.56, 0.64, 1),
          filter 0.3s ease;
      }

      .dot-icon circle {
        fill: rgba(190, 206, 198, 0.7);
        transition: fill 0.28s ease;
      }

      :host([data-theme="light"]) .dot-icon circle {
        fill: rgba(23, 23, 23, 0.45);
      }

      .dot-icon circle.dim-dot {
        fill: rgba(255, 255, 255, 0.06);
      }

      :host([data-theme="light"]) .dot-icon circle.dim-dot {
        fill: rgba(6, 17, 12, 0.06);
      }

      .tab:hover .dot-icon circle:not(.dim-dot) {
        fill: #d1fae5;
      }

      :host([data-theme="light"]) .tab:hover .dot-icon circle:not(.dim-dot) {
        fill: #0d4a2e;
      }

      .tab[aria-selected="true"] .dot-icon {
        transform: translateY(-1px) scale(1.1);
        filter: drop-shadow(0 0 6px rgba(52, 211, 153, 0.65));
      }

      .tab[aria-selected="true"] .dot-icon circle:not(.dim-dot) {
        fill: #7df0be;
      }

      :host([data-theme="light"]) .tab[aria-selected="true"] .dot-icon {
        filter: drop-shadow(0 0 4px rgba(16, 185, 129, 0.4));
      }

      :host([data-theme="light"]) .tab[aria-selected="true"] .dot-icon circle:not(.dim-dot) {
        fill: #0e5a38;
      }

      .tab[aria-selected="true"] .dot-icon circle.dim-dot {
        fill: rgba(163, 28, 27, 0.2);
      }

      /* Desktop horizontal inline capsule */
      @media (min-width: 769px) {
        .tab {
          min-width: auto;
          min-height: 40px;
          padding: 7px 16px;
          font-size: 11px;
        }
        .tab-inner {
          flex-direction: row;
          gap: 7px;
        }
        .dot-icon {
          width: 16px;
          height: 16px;
        }
        .tab[aria-selected="true"] .dot-icon {
          transform: scale(1.08);
        }
      }

      /* Mobile phones & narrow tablets (<= 768px) */
      @media (max-width: 768px) {
        :host {
          width: 100%;
          max-width: 100%;
        }
        .bezel {
          width: 100%;
          max-width: 100%;
          padding: 3px;
        }
        .trough {
          width: 100%;
          max-width: 100%;
          padding: 4px;
        }
        .tab {
          min-width: 0;
          width: 100%;
          min-height: 48px;
          padding: 5px 2px 7px;
          font-size: 9px;
          letter-spacing: 0.2px;
          overflow: hidden;
        }
        .dot-icon {
          width: 17px;
          height: 17px;
        }
      }

      @media (max-width: 360px) {
        .bezel {
          padding: 2.5px;
        }
        .trough {
          padding: 3px;
        }
        .tab {
          padding: 5px 1px 7px;
          font-size: 8px;
          letter-spacing: 0;
        }
        .dot-icon {
          width: 15px;
          height: 15px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .tab,
        .tab-inner,
        .dot-icon,
        .dot-icon circle,
        .bezel {
          transition: none !important;
        }
        .ripple {
          display: none !important;
        }
      }
    </style>

    <div class="bezel">
      <div class="trough" role="tablist" aria-label="VELORENT navigation dock" id="trough">
        <canvas class="trail-canvas" id="trailCanvas" aria-hidden="true"></canvas>
        <div class="lens" id="lens" aria-hidden="true"></div>
      </div>
    </div>
  `;

  class VelorentDock extends HTMLElement {
    static get observedAttributes() {
      return ['active', 'theme'];
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' }).appendChild(TEMPLATE.content.cloneNode(true));
      this._trough = this.shadowRoot.getElementById('trough');
      this._lens = this.shadowRoot.getElementById('lens');
      this._canvas = this.shadowRoot.getElementById('trailCanvas');
      this._ctx = this._canvas.getContext('2d');
      this._tabs = DEFAULT_TABS.slice();
      this._buttons = [];
      this._inners = [];
      this._activeIndex = 0;

      // Continuous spring-damper physics (60 FPS fluid re-targeting)
      this._posX = 0;
      this._velX = 0;
      this._targetX = 0;
      this._posW = 72;
      this._velW = 0;
      this._targetW = 72;
      this._lastFrame = 0;
      this._rafId = null;
      this._particles = [];

      // Touch drag state
      this._dragging = false;
      this._justDragged = false;
      this._dragStartX = 0;
      this._pointerId = null;

      this._reducedMotion = window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

      this._onResize = () => {
        this._syncCanvasSize();
        this._snapLens(this._activeIndex);
      };
      this._onPointerMove = this._handlePointerMove.bind(this);
      this._onPointerUp = this._handlePointerUp.bind(this);
      this._buildTabs();
    }

    _buildTabs() {
      this._buttons = this._tabs.map((tab, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tab';
        btn.setAttribute('role', 'tab');
        btn.dataset.id = tab.id;
        btn.dataset.index = String(idx);
        btn.setAttribute('aria-label', tab.label);
        btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
        btn.setAttribute('tabindex', idx === 0 ? '0' : '-1');

        const inner = document.createElement('span');
        inner.className = 'tab-inner';
        inner.innerHTML = `${buildDotIconSVG(tab.icon)}<span>${tab.label}</span>`;
        btn.appendChild(inner);
        this._inners.push(inner);

        btn.addEventListener('click', (e) => {
          if (this._justDragged) {
            e.preventDefault();
            return;
          }
          this._spawnRipple(btn, e);
          this._selectIndex(idx, true);
        });

        // Subtle magnetic hover on desktop pointers
        btn.addEventListener('pointermove', (e) => {
          if (e.pointerType !== 'mouse' || (this._reducedMotion && this._reducedMotion.matches)) return;
          const r = btn.getBoundingClientRect();
          const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
          const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
          inner.style.transform = `translate3d(${(dx * 3).toFixed(2)}px, ${(dy * 2).toFixed(2)}px, 0)`;
        });

        btn.addEventListener('pointerleave', () => {
          inner.style.transform = '';
        });

        btn.addEventListener('keydown', (e) => this._handleKeyDown(e, idx));
        this._trough.appendChild(btn);
        return btn;
      });
    }

    _spawnRipple(btn, event) {
      if (this._reducedMotion && this._reducedMotion.matches) return;
      const tRect = this._trough.getBoundingClientRect();
      const bRect = btn.getBoundingClientRect();
      const x = event.clientX ? event.clientX - tRect.left : bRect.left + bRect.width / 2 - tRect.left;
      const y = event.clientY ? event.clientY - tRect.top : bRect.top + bRect.height / 2 - tRect.top;
      const size = Math.max(bRect.width, bRect.height) * 0.9;

      const ripple = document.createElement('span');
      ripple.className = 'ripple';
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;
      this._trough.appendChild(ripple);
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
    }

    connectedCallback() {
      const initial = this.getAttribute('active');
      if (initial) {
        const found = this._tabs.findIndex((t) => t.id === initial);
        if (found >= 0) this._activeIndex = found;
      }
      this._updateTabStates(this._activeIndex);
      this._trough.addEventListener('pointerdown', this._handlePointerDown.bind(this));
      window.addEventListener('pointermove', this._onPointerMove);
      window.addEventListener('pointerup', this._onPointerUp);
      window.addEventListener('pointercancel', this._onPointerUp);
      window.addEventListener('resize', this._onResize);

      requestAnimationFrame(() => {
        this._syncCanvasSize();
        this._snapLens(this._activeIndex);
      });
    }

    disconnectedCallback() {
      if (this._rafId !== null) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      window.removeEventListener('pointermove', this._onPointerMove);
      window.removeEventListener('pointerup', this._onPointerUp);
      window.removeEventListener('pointercancel', this._onPointerUp);
      window.removeEventListener('resize', this._onResize);
    }

    attributeChangedCallback(name, _oldVal, newVal) {
      if (name === 'active' && newVal) {
        const found = this._tabs.findIndex((t) => t.id === newVal);
        if (found >= 0 && found !== this._activeIndex) {
          this._selectIndex(found, false);
        }
      }
      if (name === 'theme') {
        if (newVal === 'light') this.setAttribute('data-theme', 'light');
        else this.removeAttribute('data-theme');
      }
    }

    get active() {
      return this._tabs[this._activeIndex]?.id || 'home';
    }

    set active(id) {
      const idx = this._tabs.findIndex((t) => t.id === id);
      if (idx >= 0) this._selectIndex(idx, false);
    }

    _syncCanvasSize() {
      const rect = this._trough.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this._canvas.width = Math.round(rect.width * dpr);
      this._canvas.height = Math.round(rect.height * dpr);
      this._ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    _getTabMetrics(idx) {
      const tRect = this._trough.getBoundingClientRect();
      const bRect = this._buttons[idx]?.getBoundingClientRect();
      if (!tRect.width || !bRect) return { x: 0, w: 72 };
      return {
        x: bRect.left - tRect.left - 4,
        w: bRect.width,
      };
    }

    _snapLens(idx) {
      const { x, w } = this._getTabMetrics(idx);
      this._posX = this._targetX = x;
      this._posW = this._targetW = w;
      this._velX = 0;
      this._velW = 0;
      this._lens.style.width = `${w.toFixed(2)}px`;
      this._lens.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0) scaleX(1) scaleY(1)`;
    }

    _updateTabStates(idx) {
      this._buttons.forEach((btn, i) => {
        const selected = i === idx;
        btn.setAttribute('aria-selected', String(selected));
        btn.setAttribute('tabindex', selected ? '0' : '-1');
      });
    }

    _selectIndex(idx, emit) {
      this._activeIndex = idx;
      this._updateTabStates(idx);

      const target = this._getTabMetrics(idx);
      if (this._reducedMotion && this._reducedMotion.matches) {
        this._snapLens(idx);
      } else {
        this._targetX = target.x;
        this._targetW = target.w;
        this._ensureLoop();
      }

      if (emit) {
        const tab = this._tabs[idx];
        this.dispatchEvent(
          new CustomEvent('dock-select', {
            detail: { id: tab.id, href: tab.href, index: idx },
            bubbles: true,
            composed: true,
          })
        );
      }
    }

    _spawnTrailDots(cx, cy) {
      if (this._particles.length > 26) return;
      this._particles.push({
        x: cx + (Math.random() - 0.5) * 14,
        y: cy + (Math.random() - 0.5) * 14,
        life: 1,
        size: 1.2 + Math.random() * 1.1,
        crimson: Math.random() < 0.18,
      });
    }

    _ensureLoop() {
      if (this._rafId !== null) return;
      this._lastFrame = performance.now();
      const stiffness = 290;
      const damping = 26;

      const tick = (now) => {
        const dt = Math.min(0.032, Math.max(0.004, (now - this._lastFrame) / 1000));
        this._lastFrame = now;

        const tRect = this._trough.getBoundingClientRect();
        const ctx = this._ctx;
        ctx.clearRect(0, 0, tRect.width, tRect.height);

        // Damped spring integration for position and width
        const forceX = (this._targetX - this._posX) * stiffness;
        this._velX += (forceX - this._velX * damping) * dt;
        this._posX += this._velX * dt;

        const forceW = (this._targetW - this._posW) * stiffness;
        this._velW += (forceW - this._velW * damping) * dt;
        this._posW += this._velW * dt;

        // Subtle liquid droplet stretch proportional to velocity
        const speedNorm = Math.min(1, Math.abs(this._velX) / 900);
        const sx = 1 + speedNorm * 0.12;
        const sy = 1 - speedNorm * 0.06;

        this._lens.style.width = `${this._posW.toFixed(2)}px`;
        this._lens.style.transform = `translate3d(${this._posX.toFixed(2)}px, 0, 0) scaleX(${sx.toFixed(3)}) scaleY(${sy.toFixed(3)})`;

        if (speedNorm > 0.08) {
          this._spawnTrailDots(this._posX + this._posW / 2 + 4, tRect.height / 2);
        }

        let particlesAlive = false;
        for (let i = this._particles.length - 1; i >= 0; i--) {
          const pt = this._particles[i];
          pt.life -= dt * 2.4;
          if (pt.life <= 0) {
            this._particles.splice(i, 1);
            continue;
          }
          particlesAlive = true;
          ctx.fillStyle = pt.crimson
            ? `rgba(163, 28, 27, ${(pt.life * 0.48).toFixed(3)})`
            : `rgba(52, 211, 153, ${(pt.life * 0.44).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }

        const settled =
          Math.abs(this._targetX - this._posX) < 0.15 &&
          Math.abs(this._velX) < 0.5 &&
          Math.abs(this._targetW - this._posW) < 0.15 &&
          Math.abs(this._velW) < 0.5;

        if (!settled || particlesAlive) {
          this._rafId = requestAnimationFrame(tick);
        } else {
          this._rafId = null;
          this._snapLens(this._activeIndex);
        }
      };

      this._rafId = requestAnimationFrame(tick);
    }

    // Touch & pointer dragging across tabs
    _handlePointerDown(e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      this._dragging = true;
      this._justDragged = false;
      this._dragStartX = e.clientX;
      this._pointerId = e.pointerId;
    }

    _handlePointerMove(e) {
      if (!this._dragging || e.pointerId !== this._pointerId) return;
      if (Math.abs(e.clientX - this._dragStartX) < 6) return;
      this._justDragged = true;

      const tRect = this._trough.getBoundingClientRect();
      const relX = Math.max(0, Math.min(tRect.width - 10, e.clientX - tRect.left));
      const idx = Math.max(0, Math.min(this._tabs.length - 1, Math.floor((relX / tRect.width) * this._tabs.length)));
      if (idx !== this._activeIndex) {
        this._selectIndex(idx, false);
      }
    }

    _handlePointerUp(e) {
      if (!this._dragging || e.pointerId !== this._pointerId) return;
      this._dragging = false;
      this._pointerId = null;
      if (this._justDragged) {
        const tab = this._tabs[this._activeIndex];
        this.dispatchEvent(
          new CustomEvent('dock-select', {
            detail: { id: tab.id, href: tab.href, index: this._activeIndex },
            bubbles: true,
            composed: true,
          })
        );
        setTimeout(() => {
          this._justDragged = false;
        }, 60);
      }
    }

    _handleKeyDown(e, idx) {
      let next = idx;
      if (e.key === 'ArrowRight') next = (idx + 1) % this._tabs.length;
      else if (e.key === 'ArrowLeft') next = (idx - 1 + this._tabs.length) % this._tabs.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = this._tabs.length - 1;
      else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this._selectIndex(idx, true);
        return;
      } else {
        return;
      }
      e.preventDefault();
      this._buttons[next].focus();
      this._selectIndex(next, false);
    }
  }

  if (!customElements.get('velorent-dock')) {
    customElements.define('velorent-dock', VelorentDock);
  }
})();
