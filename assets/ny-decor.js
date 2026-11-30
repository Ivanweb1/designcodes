/*!
 * Universal New Year Decor v2 (ny-decor.js)
 * Zero-dependency, Shadow-DOM isolated interactive holiday effects for any website.
 *
 * Includes 11 modular effects:
 *   WOW:     wipe (frosty window), domPhysics (tangerines/snowballs bouncing on real buttons),
 *            lantern (cozy winter spotlight), aurora (northern lights + constellations),
 *            hunt (catch 3 tangerines mini-game -> promo code + 3D confetti)
 *   CLASSIC: garland (physics string under header), frost (melting ice corners),
 *            snow (6-ray snowflakes + blowable drifts), sparkler (cursor trail + CTA burst),
 *            scroll (comet progress bar), globe (snow globe gift card)
 */
(function () {
  'use strict';

  if (window.__NY_DECOR_LOADED__) return;
  window.__NY_DECOR_LOADED__ = true;

  const currentScript = document.currentScript || document.querySelector('script[src*="ny-decor"]');
  const attr = (name, fallback) =>
    (currentScript && currentScript.getAttribute('data-' + name)) || fallback;

  // Auto-disable after data-until date (YYYY-MM-DD)
  const untilStr = attr('until', '');
  const forcePanel = attr('panel', 'false') === 'true';
  if (untilStr && !forcePanel) {
    const untilDate = new Date(untilStr + 'T23:59:59');
    if (!isNaN(untilDate.getTime()) && Date.now() > untilDate.getTime()) {
      return;
    }
  }

  const STORAGE_KEY = 'ny_decor_state_v3';

  const EMPTY_EFFECTS = {
    wipe: false,
    domPhysics: false,
    lantern: false,
    aurora: false,
    hunt: false,
    garland: false,
    frost: false,
    snow: false,
    sparkler: false,
    scroll: false,
    globe: false
  };

  const PRESETS = {
    wow: {
      label: '🔥 Вау-набор',
      effects: { ...EMPTY_EFFECTS, aurora: true, domPhysics: true, sparkler: true }
    },
    wipe: {
      label: '🧊 Окно',
      effects: { ...EMPTY_EFFECTS, wipe: true, frost: true, snow: true }
    },
    lantern: {
      label: '🏮 Фонарик',
      effects: { ...EMPTY_EFFECTS, lantern: true, snow: true }
    },
    hunt: {
      label: '🎯 Охота',
      effects: { ...EMPTY_EFFECTS, hunt: true, garland: true, sparkler: true }
    },
    minimal: {
      label: '✨ Минимал',
      effects: { ...EMPTY_EFFECTS, aurora: true, sparkler: true, scroll: true }
    },
    off: {
      label: 'Выкл',
      effects: { ...EMPTY_EFFECTS }
    }
  };

  function hexToRgbStr(hex) {
    if (!hex) return null;
    const h = hex.trim().replace('#', '');
    if (h.length === 3) {
      const r = parseInt(h[0] + h[0], 16);
      const g = parseInt(h[1] + h[1], 16);
      const b = parseInt(h[2] + h[2], 16);
      return isNaN(r) ? null : `${r}, ${g}, ${b}`;
    }
    if (h.length === 6) {
      const r = parseInt(h.slice(0, 2), 16);
      const g = parseInt(h.slice(2, 4), 16);
      const b = parseInt(h.slice(4, 6), 16);
      return isNaN(r) ? null : `${r}, ${g}, ${b}`;
    }
    return null;
  }

  function detectBrandAccent() {
    try {
      const rootStyle = getComputedStyle(document.documentElement);
      for (const v of ['--accent', '--primary', '--color-accent', '--brand', '--color-primary']) {
        const val = rootStyle.getPropertyValue(v).trim();
        if (val && val.startsWith('#')) {
          const rgb = hexToRgbStr(val);
          if (rgb) return { core: val, rgb };
        }
      }
    } catch (_) {}
    return { core: '#F0441C', rgb: '240, 68, 28' };
  }

  function getGarlandPalette(name) {
    if (name === 'warm') {
      return [
        { core: '#F59E0B', rgb: '245, 158, 11' },
        { core: '#FBBF24', rgb: '251, 191, 36' },
        { core: '#FDE68A', rgb: '253, 230, 138' },
        { core: '#FB923C', rgb: '251, 146, 60' }
      ];
    }
    if (name === 'brand') {
      const accent = detectBrandAccent();
      return [
        accent,
        { core: '#FBBF24', rgb: '251, 191, 36' },
        { core: '#FDE68A', rgb: '253, 230, 138' },
        accent,
        { core: '#F59E0B', rgb: '245, 158, 11' }
      ];
    }
    return [
      { core: '#F0441C', rgb: '240, 68, 28' },
      { core: '#F59E0B', rgb: '245, 158, 11' },
      { core: '#10B981', rgb: '16, 185, 129' },
      { core: '#3B82F6', rgb: '59, 130, 246' },
      { core: '#EC4899', rgb: '236, 72, 153' }
    ];
  }

  function detectTheme() {
    const forced = attr('theme', 'auto');
    if (forced === 'light' || forced === 'dark') return forced;
    try {
      const bg = getComputedStyle(document.body).backgroundColor || getComputedStyle(document.documentElement).backgroundColor;
      const m = bg && bg.match(/\d+/g);
      if (m && m.length >= 3) {
        const a = m.length >= 4 ? parseFloat(m[3]) : 1;
        if (a === 0) return 'light';
        const lum = (0.299 * +m[0] + 0.587 * +m[1] + 0.114 * +m[2]) / 255;
        return lum < 0.5 ? 'dark' : 'light';
      }
    } catch (_) {}
    return 'light';
  }

  function loadInitialState() {
    const defaultPreset = attr('preset', 'wow');
    const base = PRESETS[defaultPreset] ? { ...PRESETS[defaultPreset].effects } : { ...PRESETS.wow.effects };

    const customEffects = attr('effects', '');
    if (customEffects) {
      Object.keys(base).forEach(k => (base[k] = false));
      customEffects.split(',').map(s => s.trim()).forEach(k => {
        if (k in base) base[k] = true;
      });
    }

    const state = {
      effects: base,
      palette: attr('palette', 'warm'),
      sound: attr('sound', 'off') === 'on',
      collapsed: false
    };

    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && saved.effects) {
        Object.keys(state.effects).forEach(k => {
          if (typeof saved.effects[k] === 'boolean') state.effects[k] = saved.effects[k];
        });
        if (saved.palette && ['warm', 'brand', 'classic'].includes(saved.palette)) state.palette = saved.palette;
        if (typeof saved.sound === 'boolean') state.sound = saved.sound;
        if (typeof saved.collapsed === 'boolean') state.collapsed = saved.collapsed;
      }
    } catch (_) {}

    if (!forcePanel && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      state.effects.snow = false;
      state.effects.sparkler = false;
      state.effects.domPhysics = false;
    }

    return state;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        effects: state.effects,
        palette: state.palette,
        sound: state.sound,
        collapsed: state.collapsed
      }));
    } catch (_) {}
  }

  const state = loadInitialState();
  let theme = 'light';

  // --- Synthesized Web Audio (zero mp3 files) ---
  let audioCtx = null;
  function playChime(freq, duration = 0.45, gainVal = 0.06) {
    if (!state.sound) return;
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = new AC();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const osc2 = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + duration + 0.02);
      osc2.stop(now + duration + 0.02);
    } catch (_) {}
  }

  function playVictoryFanfare() {
    if (!state.sound) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => playChime(f, 0.55, 0.07), i * 90);
    });
  }

  const CHIME_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

  // --- Global mouse & viewport state ---
  let W = window.innerWidth;
  let H = window.innerHeight;
  let DPR = Math.min(window.devicePixelRatio || 1, 2);
  const mouse = { x: W * 0.5, y: H * 0.5, px: W * 0.5, py: H * 0.5, vx: 0, vy: 0, speed: 0, active: false };

  window.addEventListener('mousemove', (e) => {
    mouse.px = mouse.active ? mouse.x : e.clientX;
    mouse.py = mouse.active ? mouse.y : e.clientY;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.vx = mouse.x - mouse.px;
    mouse.vy = mouse.y - mouse.py;
    mouse.speed = Math.hypot(mouse.vx, mouse.vy);
    mouse.active = true;
    onMouseMoveEffects(e);
  }, { passive: true });

  window.addEventListener('mouseleave', () => {
    mouse.active = false;
  });

  window.addEventListener('click', (e) => {
    onClickEffects(e);
  }, { passive: true });

  // --- Main Canvas Layer (fixed, pointer-events: none) ---
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    zIndex: '2147483640'
  });
  const ctx = canvas.getContext('2d');

  // Offscreen Frost & Wipe Canvases
  const frostCanvas = document.createElement('canvas');
  const frostCtx = frostCanvas.getContext('2d');
  let frostNeedsRebuild = true;

  const wipeCanvas = document.createElement('canvas');
  const wipeCtx = wipeCanvas.getContext('2d');

  function resizeCanvases() {
    W = window.innerWidth;
    H = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2);

    [canvas, frostCanvas, wipeCanvas].forEach((c) => {
      c.width = Math.round(W * DPR);
      c.height = Math.round(H * DPR);
      c.getContext('2d').setTransform(DPR, 0, 0, DPR, 0, 0);
    });

    frostNeedsRebuild = true;
    if (state.effects.wipe && wipeAlpha > 0.05) initWipeFrost();
    initGarland();
    initSnowDriftBins();
    initConstellations();
    refreshDomColliders();
  }

  function detectHeaderBottom() {
    const pos = attr('garland-pos', 'under-header');
    if (pos === 'top') return 0;
    try {
      const candidates = document.querySelectorAll('header, .header, [role="banner"], .site-header, .t-header');
      for (const el of candidates) {
        const rect = el.getBoundingClientRect();
        if (rect.width > W * 0.5 && rect.height >= 36 && rect.height <= 140 && rect.top <= 12 && rect.bottom > 20) {
          return Math.round(rect.bottom);
        }
      }
    } catch (_) {}
    return 0;
  }

  // =========================================================================
  // 3D CONFETTI SYSTEM (used by Hunt mini-game + celebrations)
  // =========================================================================
  const confetti = [];
  const CONFETTI_COLORS = ['#F0441C', '#FBBF24', '#10B981', '#3B82F6', '#EC4899', '#A855F7', '#FDE68A'];

  function spawnConfetti(x, y, count = 45, spread = 1) {
    for (let i = 0; i < count; i++) {
      if (confetti.length > 320) break;
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4 * spread;
      const speed = 4 + Math.random() * 9;
      confetti.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        tilt: Math.random() * Math.PI * 2,
        vTilt: 0.1 + Math.random() * 0.18,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        life: 1
      });
    }
  }

  function updateConfetti() {
    if (!confetti.length) return;
    ctx.save();
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.x += c.vx;
      c.y += c.vy;
      c.vy += 0.22;
      c.vx *= 0.985;
      c.rot += c.vRot;
      c.tilt += c.vTilt;
      c.life -= 0.008;
      if (c.life <= 0 || c.y > H + 30) {
        confetti.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.scale(1, Math.cos(c.tilt));
      ctx.globalAlpha = Math.min(1, c.life * 1.5);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
      ctx.restore();
    }
    ctx.restore();
  }

  // =========================================================================
  // NEW WOW 1: WIPE FROSTY WINDOW («Протри замёрзшее окно»)
  // =========================================================================
  let wipeAlpha = 0;
  let wipeStartedAt = 0;
  let wipeStrokes = 0;

  function initWipeFrost() {
    wipeCtx.clearRect(0, 0, W, H);
    // Frosted window haze (translucent so site is recognizable underneath)
    const grad = wipeCtx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.15, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    grad.addColorStop(0, 'rgba(225, 240, 252, 0.58)');
    grad.addColorStop(0.65, 'rgba(205, 228, 246, 0.74)');
    grad.addColorStop(1, 'rgba(182, 214, 238, 0.86)');
    wipeCtx.fillStyle = grad;
    wipeCtx.fillRect(0, 0, W, H);

    // Delicate crystalline frost texture across the pane
    wipeCtx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    wipeCtx.lineCap = 'round';
    for (let i = 0; i < 48; i++) {
      const cx = Math.random() * W;
      const cy = Math.random() * H;
      const r = 10 + Math.random() * 28;
      wipeCtx.lineWidth = 0.8 + Math.random() * 0.8;
      drawFrostStar(wipeCtx, cx, cy, r);
    }

    // Subtle hint text in center
    wipeCtx.save();
    wipeCtx.font = '500 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    wipeCtx.textAlign = 'center';
    wipeCtx.fillStyle = 'rgba(28, 52, 78, 0.65)';
    wipeCtx.fillText('❄️ Проведите курсором, чтобы протереть окно', W * 0.5, H * 0.5);
    wipeCtx.restore();

    wipeAlpha = 1;
    wipeStartedAt = performance.now();
    wipeStrokes = 0;
  }

  function wipeWindowAt(x, y) {
    if (!state.effects.wipe || wipeAlpha <= 0.02) return;
    wipeCtx.save();
    wipeCtx.globalCompositeOperation = 'destination-out';
    const r = 64 + Math.min(28, mouse.speed * 0.8);
    const g = wipeCtx.createRadialGradient(x, y, r * 0.2, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.85)');
    g.addColorStop(0.65, 'rgba(0,0,0,0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    wipeCtx.fillStyle = g;
    wipeCtx.beginPath();
    wipeCtx.arc(x, y, r, 0, Math.PI * 2);
    wipeCtx.fill();
    wipeCtx.restore();

    wipeStrokes++;
    if (Math.random() < 0.4) {
      spawnSparks(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 30, 1, '#BAE6FD');
    }
  }

  function updateWipeWindow(time) {
    if (!state.effects.wipe || wipeAlpha <= 0.01) return;
    const elapsed = time - wipeStartedAt;
    // Gently auto-thaw after 5.5s or once user has wiped plenty
    if (elapsed > 5500 || wipeStrokes > 140) {
      wipeAlpha = Math.max(0, wipeAlpha - 0.012);
    }
    ctx.save();
    ctx.globalAlpha = wipeAlpha;
    ctx.drawImage(wipeCanvas, 0, 0, W, H);
    ctx.restore();
  }

  // =========================================================================
  // NEW WOW 2: DOM-PHYSICS (Tangerines & snowballs colliding with real buttons!)
  // =========================================================================
  let domColliders = [];
  const physBodies = [];
  let lastColliderScan = 0;
  let lastBodySpawn = 0;

  function refreshDomColliders() {
    if (!state.effects.domPhysics) {
      domColliders = [];
      return;
    }
    const found = [];
    try {
      const els = document.querySelectorAll('button, a, [role="button"], .btn, input[type="submit"], .service-row, .card');
      for (const el of els) {
        if (uiHost && uiHost.contains(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.width >= 85 && r.width <= W * 0.65 && r.height >= 32 && r.height <= 120 && r.top > 75 && r.bottom < H - 10) {
          // Avoid duplicate overlapping rects
          const dup = found.some(f => Math.abs(f.top - r.top) < 12 && Math.abs(f.left - r.left) < 20);
          if (!dup) {
            found.push({
              left: r.left,
              right: r.right,
              top: r.top,
              bottom: r.bottom,
              width: r.width,
              snowCap: 0
            });
          }
          if (found.length >= 16) break;
        }
      }
    } catch (_) {}
    domColliders = found;
  }

  function spawnPhysBody() {
    if (physBodies.length >= 22) return;
    const isTangerine = Math.random() < 0.55;
    const r = isTangerine ? 10 + Math.random() * 4 : 7 + Math.random() * 3.5;
    // Aim near one of the real DOM buttons if available!
    let startX = 40 + Math.random() * (W - 80);
    if (domColliders.length && Math.random() < 0.78) {
      const target = domColliders[Math.floor(Math.random() * domColliders.length)];
      startX = target.left + 14 + Math.random() * Math.max(10, target.width - 28);
    }
    physBodies.push({
      x: startX,
      y: detectHeaderBottom() - 10,
      vx: (Math.random() - 0.5) * 1.8,
      vy: 0.5 + Math.random() * 1.2,
      r,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.08,
      kind: isTangerine ? 'tangerine' : 'snowball',
      restTicks: 0,
      life: 1
    });
  }

  function updateDomPhysics(time) {
    if (!state.effects.domPhysics) return;
    if (time - lastColliderScan > 900) {
      lastColliderScan = time;
      refreshDomColliders();
    }
    if (time - lastBodySpawn > 650) {
      lastBodySpawn = time;
      spawnPhysBody();
    }

    ctx.save();

    // Draw subtle snow caps on top of real buttons/cards
    for (const c of domColliders) {
      if (c.snowCap > 0.5) {
        // Shake off snow if cursor hovers the button
        if (mouse.active && mouse.x >= c.left && mouse.x <= c.right && mouse.y >= c.top - 14 && mouse.y <= c.bottom) {
          c.snowCap = Math.max(0, c.snowCap - 0.6);
        }
        const capH = Math.min(7, c.snowCap);
        ctx.beginPath();
        ctx.moveTo(c.left + 10, c.top + 1);
        ctx.quadraticCurveTo(c.left + c.width * 0.25, c.top - capH, c.left + c.width * 0.5, c.top - capH * 0.8);
        ctx.quadraticCurveTo(c.left + c.width * 0.75, c.top - capH * 1.1, c.right - 10, c.top + 1);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.strokeStyle = 'rgba(155, 195, 230, 0.55)';
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
      }
    }

    // Update & draw bouncing tangerines & snowballs
    for (let i = physBodies.length - 1; i >= 0; i--) {
      const b = physBodies[i];
      b.vy += 0.24; // gravity
      b.x += b.vx;
      b.y += b.vy;
      b.rot += b.vx * 0.06 + b.vRot;

      // Kick with mouse cursor!
      if (mouse.active) {
        const dx = b.x - mouse.x;
        const dy = b.y - mouse.y;
        const dist = Math.hypot(dx, dy);
        if (dist < b.r + 28 && dist > 0.1) {
          const push = (1 - dist / (b.r + 28)) * 6.5;
          b.vx += (dx / dist) * push + mouse.vx * 0.22;
          b.vy += (dy / dist) * push - 2.2;
          b.restTicks = 0;
        }
      }

      // Collide with real DOM elements!
      let landed = false;
      for (const c of domColliders) {
        if (b.x + b.r * 0.5 > c.left && b.x - b.r * 0.5 < c.right) {
          // Landing on top edge of button/card
          if (b.vy > 0 && b.y + b.r >= c.top && b.y + b.r - b.vy <= c.top + 14) {
            b.y = c.top - b.r;
            if (Math.abs(b.vy) > 1.8) {
              b.vy = -b.vy * 0.48;
              b.vx += (Math.random() - 0.5) * 1.4;
              if (b.kind === 'snowball') c.snowCap = Math.min(7, c.snowCap + 1.8);
            } else {
              b.vy = 0;
              b.vx *= 0.93;
              landed = true;
            }
          }
        }
      }

      // Viewport floor
      if (b.y + b.r >= H - 4) {
        b.y = H - 4 - b.r;
        if (Math.abs(b.vy) > 1.6) {
          b.vy = -b.vy * 0.45;
          b.vx *= 0.88;
        } else {
          b.vy = 0;
          b.vx *= 0.92;
          landed = true;
        }
      }

      if (landed && Math.abs(b.vx) < 0.25) {
        b.restTicks++;
        if (b.restTicks > 220) b.life -= 0.025;
      }

      if (b.life <= 0 || b.x < -40 || b.x > W + 40) {
        physBodies.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = b.life;
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);

      if (b.kind === 'tangerine') {
        // Juicy vector tangerine with tiny green leaf!
        const g = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.3, b.r * 0.15, 0, 0, b.r);
        g.addColorStop(0, '#FDBA74');
        g.addColorStop(0.45, '#F97316');
        g.addColorStop(1, '#C2410C');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, b.r, b.r * 0.92, 0, 0, Math.PI * 2);
        ctx.fill();

        // Tiny green leaf on top
        ctx.fillStyle = '#16A34A';
        ctx.beginPath();
        ctx.ellipse(2.5, -b.r * 0.88, 4.2, 2.0, -0.45, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Fluffy snowball
        const g = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.3, 1, 0, 0, b.r);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.7, '#E0F2FE');
        g.addColorStop(1, '#93C5FD');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    ctx.restore();
  }

  // =========================================================================
  // NEW WOW 3: COZY WINTER LANTERN («Зимний фонарик»)
  // =========================================================================
  const lanternPos = { x: W * 0.5, y: H * 0.5 };
  const fireflies = Array.from({ length: 28 }, () => ({
    x: Math.random() * 1600,
    y: Math.random() * 900,
    phase: Math.random() * Math.PI * 2,
    r: 1.5 + Math.random() * 2.2
  }));

  function updateLantern(time) {
    if (!state.effects.lantern) return;
    const tx = mouse.active ? mouse.x : W * 0.5;
    const ty = mouse.active ? mouse.y : H * 0.45;
    lanternPos.x += (tx - lanternPos.x) * 0.14;
    lanternPos.y += (ty - lanternPos.y) * 0.14;

    const flicker = Math.sin(time * 0.007) * 6 + Math.sin(time * 0.019) * 3;
    const radius = 230 + flicker;

    ctx.save();
    // Midnight cozy twilight veil with clear warm lantern hole
    const maskGrad = ctx.createRadialGradient(lanternPos.x, lanternPos.y, 40, lanternPos.x, lanternPos.y, radius * 1.45);
    maskGrad.addColorStop(0, 'rgba(255, 224, 150, 0.08)');
    maskGrad.addColorStop(0.45, 'rgba(251, 191, 36, 0.05)');
    maskGrad.addColorStop(0.75, 'rgba(12, 20, 38, 0.56)');
    maskGrad.addColorStop(1, 'rgba(8, 14, 28, 0.78)');
    ctx.fillStyle = maskGrad;
    ctx.fillRect(0, 0, W, H);

    // Warm golden dust motes illuminated inside the lantern beam
    for (const f of fireflies) {
      f.phase += 0.015;
      const fx = (f.x + Math.sin(f.phase) * 28) % W;
      const fy = (f.y + Math.cos(f.phase * 0.8) * 22) % H;
      const d = Math.hypot(fx - lanternPos.x, fy - lanternPos.y);
      if (d < radius) {
        const a = (1 - d / radius) * (0.55 + 0.45 * Math.sin(f.phase * 2));
        ctx.fillStyle = `rgba(253, 230, 138, ${a})`;
        ctx.beginPath();
        ctx.arc(fx, fy, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // =========================================================================
  // NEW WOW 4: NORTHERN LIGHTS (AURORA) + MAGNETIC CONSTELLATIONS
  // =========================================================================
  let stars = [];
  function initConstellations() {
    const count = Math.max(24, Math.min(44, Math.floor((W * H) / 34000)));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      r: 1.4 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2
    }));
  }

  function updateAurora(time) {
    if (!state.effects.aurora) return;
    if (!stars.length) initConstellations();

    const topY = detectHeaderBottom();
    const isLight = theme === 'light';
    const mxNorm = (mouse.x / Math.max(1, W) - 0.5) * 2;

    ctx.save();
    // 1) Flowing Aurora Borealis ribbons right below the header
    const ribbons = [
      { c1: 'rgba(16, 185, 129, 0.22)', c2: 'rgba(56, 189, 248, 0.16)', amp: 24, freq: 0.0028, speed: 0.0008, h: 110 },
      { c1: 'rgba(99, 102, 241, 0.18)', c2: 'rgba(236, 72, 153, 0.14)', amp: 18, freq: 0.0036, speed: -0.001, h: 85 }
    ];

    ribbons.forEach((rb, idx) => {
      const grad = ctx.createLinearGradient(0, topY, W, topY + rb.h);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      grad.addColorStop(0.25, rb.c1);
      grad.addColorStop(0.7, rb.c2);
      grad.addColorStop(1, 'rgba(168, 85, 247, 0)');

      ctx.beginPath();
      ctx.moveTo(0, topY);
      for (let x = 0; x <= W; x += 28) {
        const wave =
          Math.sin(x * rb.freq + time * rb.speed + idx * 1.8 + mxNorm * 1.2) * rb.amp +
          Math.cos(x * rb.freq * 0.5 - time * rb.speed * 0.7) * (rb.amp * 0.6);
        ctx.lineTo(x, topY + rb.h * 0.55 + wave);
      }
      ctx.lineTo(W, topY);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    });

    // 2) Geometric Winter Constellations (magnetically link to cursor)
    const lineRgb = isLight ? '79, 114, 158' : '186, 230, 253';
    const starColor = isLight ? 'rgba(65, 105, 155, 0.55)' : 'rgba(224, 242, 254, 0.75)';

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.x += s.vx;
      s.y += s.vy;
      if (s.x < 0) s.x = W;
      if (s.x > W) s.x = 0;
      if (s.y < topY) s.y = H;
      if (s.y > H) s.y = topY;

      // Connect nearby stars
      for (let j = i + 1; j < stars.length; j++) {
        const o = stars[j];
        const d = Math.hypot(s.x - o.x, s.y - o.y);
        if (d < 135) {
          ctx.strokeStyle = `rgba(${lineRgb}, ${(1 - d / 135) * (isLight ? 0.22 : 0.32)})`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(o.x, o.y);
          ctx.stroke();
        }
      }

      // Connect to mouse cursor!
      if (mouse.active) {
        const dm = Math.hypot(s.x - mouse.x, s.y - mouse.y);
        if (dm < 170) {
          ctx.strokeStyle = `rgba(240, 68, 28, ${(1 - dm / 170) * 0.38})`;
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.stroke();
        }
      }

      const twinkle = 0.65 + 0.35 * Math.sin(time * 0.003 + s.phase);
      ctx.fillStyle = starColor;
      ctx.globalAlpha = twinkle;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  // =========================================================================
  // NEW WOW 5: TANGERINE HUNT MINI-GAME («Поймай 3 мандарина -> подарок»)
  // =========================================================================
  const HUNT_GOAL = 3;
  let huntScore = 0;
  let huntTarget = null;
  let huntNextSpawn = 0;

  function resetHunt() {
    huntScore = 0;
    huntTarget = null;
    huntNextSpawn = performance.now() + 500;
    syncHuntUI();
  }

  function spawnHuntTarget() {
    const fromLeft = Math.random() < 0.5;
    const topY = detectHeaderBottom() + 70;
    huntTarget = {
      x: fromLeft ? -28 : W + 28,
      y: topY + Math.random() * Math.max(120, H - topY - 180),
      vx: (fromLeft ? 1 : -1) * (2.2 + Math.random() * 1.6),
      vy: -1.8 - Math.random() * 1.4,
      r: 22,
      rot: 0,
      kind: Math.random() < 0.7 ? '🍊' : '⭐',
      pulse: 0
    };
  }

  function updateHunt(time) {
    if (!state.effects.hunt || huntScore >= HUNT_GOAL) return;

    if (!huntTarget && time > huntNextSpawn) {
      spawnHuntTarget();
    }
    if (!huntTarget) return;

    const t = huntTarget;
    t.pulse += 0.08;
    t.x += t.vx;
    t.y += t.vy;
    t.vy += 0.025; // gentle floaty arc
    t.rot += t.vx * 0.03;

    // Bounce gently off top/bottom bounds so it stays catchable
    const minY = detectHeaderBottom() + 40;
    if (t.y < minY) { t.y = minY; t.vy = Math.abs(t.vy) * 0.8; }
    if (t.y > H - 90) { t.y = H - 90; t.vy = -Math.abs(t.vy) * 0.9 - 1.2; }

    // Off screen -> schedule next
    if (t.x < -60 || t.x > W + 60) {
      huntTarget = null;
      huntNextSpawn = time + 1800;
      return;
    }

    // Draw glowing catchable target
    ctx.save();
    ctx.translate(t.x, t.y);
    const haloR = t.r + 14 + Math.sin(t.pulse) * 5;
    const g = ctx.createRadialGradient(0, 0, 6, 0, 0, haloR);
    g.addColorStop(0, 'rgba(251, 191, 36, 0.45)');
    g.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(t.rot);
    ctx.font = '34px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t.kind, 0, 2);
    ctx.restore();
  }

  function handleHuntClick(x, y) {
    if (!state.effects.hunt || !huntTarget || huntScore >= HUNT_GOAL) return false;
    const d = Math.hypot(huntTarget.x - x, huntTarget.y - y);
    if (d <= huntTarget.r + 22) {
      huntScore++;
      spawnConfetti(huntTarget.x, huntTarget.y, 48, 1.1);
      spawnSparks(huntTarget.x, huntTarget.y, 20, '#FBBF24');
      huntTarget = null;
      huntNextSpawn = performance.now() + 1400;

      if (huntScore >= HUNT_GOAL) {
        playVictoryFanfare();
        spawnConfetti(W * 0.25, H * 0.75, 65, 1);
        spawnConfetti(W * 0.75, H * 0.75, 65, 1);
        openGiftModal();
      } else {
        playChime(CHIME_NOTES[huntScore + 2], 0.5, 0.08);
      }
      syncHuntUI();
      return true;
    }
    return false;
  }

  // =========================================================================
  // CLASSIC 1: PHYSICS GARLAND (Auto-attaches under <header>)
  // =========================================================================
  let garlandNodes = [];
  let garlandLastChime = 0;
  let garlandAnchorY = 0;

  function applyGarlandPalette() {
    const pal = getGarlandPalette(state.palette);
    for (let i = 0; i < garlandNodes.length; i++) {
      garlandNodes[i].color = pal[i % pal.length];
    }
  }

  function initGarland() {
    garlandAnchorY = detectHeaderBottom();
    const pal = getGarlandPalette(state.palette);
    const count = Math.max(12, Math.min(26, Math.floor(W / 68)));
    garlandNodes = [];
    const swags = Math.max(2, Math.round(W / 440));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const x = t * W;
      const swagPhase = Math.sin(t * Math.PI * swags);
      const sag = Math.abs(swagPhase) * 10;
      const baseY = garlandAnchorY + sag;
      const isPin = i === 0 || i === count || (Math.abs(swagPhase) < 0.08 && i > 0 && i < count);
      garlandNodes.push({
        x, y: baseY,
        bx: x, sag,
        vx: 0, vy: 0,
        pinned: isPin,
        hasBulb: i > 0 && i < count && !isPin,
        color: pal[i % pal.length],
        phase: Math.random() * Math.PI * 2,
        boost: 0,
        lit: true,
        angle: 0,
        vAngle: 0
      });
    }
  }

  function updateGarland(time) {
    if (!state.effects.garland) return;
    const nodes = garlandNodes;
    const n = nodes.length;
    if (!n) return;

    const targetAnchor = detectHeaderBottom();
    garlandAnchorY += (targetAnchor - garlandAnchorY) * 0.35;

    for (let i = 0; i < n; i++) {
      const p = nodes[i];
      const targetY = garlandAnchorY + p.sag;
      if (p.pinned) {
        p.x = p.bx;
        p.y = targetY;
        continue;
      }

      const kBase = 0.052;
      p.vx += (p.bx - p.x) * kBase;
      p.vy += (targetY - p.y) * kBase;

      if (i > 0) {
        p.vx += (nodes[i - 1].x - p.x) * 0.035;
        p.vy += (nodes[i - 1].y - p.y) * 0.09;
      }
      if (i < n - 1) {
        p.vx += (nodes[i + 1].x - p.x) * 0.035;
        p.vy += (nodes[i + 1].y - p.y) * 0.09;
      }

      if (mouse.active && Math.abs(mouse.y - (p.y + 7)) < 54) {
        const dx = p.x - mouse.x;
        const dy = p.y + 7 - mouse.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 54 && mouse.speed > 1.5) {
          const force = (1 - dist / 54) * Math.min(mouse.speed, 22) * 0.2;
          p.vx += (mouse.vx / (mouse.speed || 1)) * force;
          p.vy += (mouse.vy / (mouse.speed || 1)) * force + 0.4;
          p.vAngle += (mouse.vx * 0.008);
          p.boost = Math.min(1, p.boost + 0.65);

          if (time - garlandLastChime > 95 && p.hasBulb) {
            garlandLastChime = time;
            playChime(CHIME_NOTES[i % CHIME_NOTES.length], 0.4, 0.045);
          }
        }
      }

      p.vx *= 0.91;
      p.vy *= 0.91;
      p.x += p.vx;
      p.y += p.vy;

      p.vAngle += -p.angle * 0.12 + p.vx * 0.012;
      p.vAngle *= 0.90;
      p.angle += p.vAngle;

      if (p.boost > 0) p.boost = Math.max(0, p.boost - 0.025);
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(nodes[0].x, nodes[0].y);
    for (let i = 1; i < n - 1; i++) {
      const xc = (nodes[i].x + nodes[i + 1].x) * 0.5;
      const yc = (nodes[i].y + nodes[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(nodes[i].x, nodes[i].y, xc, yc);
    }
    ctx.lineTo(nodes[n - 1].x, nodes[n - 1].y);
    ctx.strokeStyle = theme === 'dark' ? 'rgba(255,255,255,0.28)' : 'rgba(20,20,18,0.24)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    for (let i = 0; i < n; i++) {
      const p = nodes[i];
      if (!p.hasBulb) continue;

      const twinkle = 0.68 + 0.32 * Math.sin(time * 0.0028 + p.phase);
      const intensity = p.lit ? Math.min(1.35, twinkle + p.boost * 0.65) : 0.12;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.max(-0.85, Math.min(0.85, p.angle)));

      if (p.lit) {
        const radius = 12 + intensity * 8;
        const glowAlpha = theme === 'dark' ? 0.45 : 0.25;
        const grad = ctx.createRadialGradient(0, 7.5, 1.5, 0, 7.5, radius);
        grad.addColorStop(0, `rgba(${p.color.rgb}, ${glowAlpha * intensity})`);
        grad.addColorStop(0.55, `rgba(${p.color.rgb}, ${glowAlpha * 0.35 * intensity})`);
        grad.addColorStop(1, `rgba(${p.color.rgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 7.5, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = theme === 'dark' ? '#666' : '#3A3A36';
      ctx.fillRect(-2, -0.5, 4, 3.4);

      ctx.beginPath();
      ctx.moveTo(-1.8, 2.8);
      ctx.bezierCurveTo(-4.6, 5.5, -4.3, 11.4, 0, 12.6);
      ctx.bezierCurveTo(4.3, 11.4, 4.6, 5.5, 1.8, 2.8);
      ctx.closePath();
      ctx.fillStyle = p.lit ? p.color.core : (theme === 'dark' ? '#3A3A3A' : '#CBC9C2');
      ctx.globalAlpha = p.lit ? Math.min(1, 0.8 + intensity * 0.2) : 0.55;
      ctx.fill();

      ctx.globalAlpha = p.lit ? 0.8 : 0.28;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(-1.2, 6.8, 0.9, 2.0, -0.22, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
    ctx.restore();
  }

  function handleGarlandClick(x, y) {
    if (!state.effects.garland || Math.abs(y - (garlandAnchorY + 12)) > 60) return;
    for (let i = 0; i < garlandNodes.length; i++) {
      const p = garlandNodes[i];
      if (!p.hasBulb) continue;
      if (Math.hypot(p.x - x, p.y + 7 - y) < 22) {
        p.lit = !p.lit;
        p.boost = 1;
        p.vy += 5;
        p.vAngle += (Math.random() - 0.5) * 0.45;
        playChime(CHIME_NOTES[(i + 2) % CHIME_NOTES.length], 0.55, 0.08);
        spawnSparks(p.x, p.y + 7, 14, p.color.core);
        break;
      }
    }
  }

  // =========================================================================
  // CLASSIC 2: FROST CORNERS
  // =========================================================================
  function drawFrostStar(c, x, y, r) {
    c.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    c.stroke();
  }

  function drawIceBranch(c, x, y, len, angle, depth) {
    if (depth <= 0 || len < 4) return;
    const x2 = x + Math.cos(angle) * len;
    const y2 = y + Math.sin(angle) * len;

    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x2, y2);
    c.lineWidth = Math.max(0.55, depth * 0.48);
    c.stroke();

    if (depth === 1) drawFrostStar(c, x2, y2, 3.2);

    const subLen = len * 0.6;
    drawIceBranch(c, x2, y2, subLen, angle + 0.5, depth - 1);
    drawIceBranch(c, x2, y2, subLen, angle - 0.5, depth - 1);
    if (depth >= 3) {
      const mx = x + (x2 - x) * 0.55;
      const my = y + (y2 - y) * 0.55;
      drawIceBranch(c, mx, my, subLen * 0.68, angle + 0.72, depth - 2);
      drawIceBranch(c, mx, my, subLen * 0.68, angle - 0.72, depth - 2);
    }
  }

  function buildFrostCanvas() {
    frostCtx.clearRect(0, 0, W, H);
    const topY = detectHeaderBottom();
    const sizeTop = Math.min(W, H) * 0.16;
    const sizeBot = Math.min(W, H) * 0.24;

    const corners = [
      { x: 0, y: topY, size: sizeTop, baseAngles: [0.3, 0.75, 1.18] },
      { x: W, y: topY, size: sizeTop, baseAngles: [Math.PI - 0.3, Math.PI - 0.75, Math.PI - 1.18] },
      { x: 0, y: H, size: sizeBot, baseAngles: [-0.22, -0.58, -0.95, -1.32] },
      { x: W, y: H, size: sizeBot, baseAngles: [Math.PI + 0.22, Math.PI + 0.58, Math.PI + 0.95, Math.PI + 1.32] }
    ];

    const frostTint = theme === 'dark' ? 'rgba(186, 230, 253, 0.20)' : 'rgba(140, 188, 226, 0.24)';
    const crystalStroke = theme === 'dark' ? 'rgba(224, 242, 254, 0.42)' : 'rgba(112, 165, 208, 0.38)';
    const crystalHighlight = theme === 'dark' ? 'rgba(255, 255, 255, 0.55)' : 'rgba(255, 255, 255, 0.88)';

    frostCtx.save();
    frostCtx.beginPath();
    frostCtx.rect(0, topY, W, H - topY);
    frostCtx.clip();

    corners.forEach((corner) => {
      const grad = frostCtx.createRadialGradient(corner.x, corner.y, 2, corner.x, corner.y, corner.size * 1.15);
      grad.addColorStop(0, frostTint);
      grad.addColorStop(0.55, theme === 'dark' ? 'rgba(186,230,253,0.06)' : 'rgba(165,205,235,0.08)');
      grad.addColorStop(1, 'rgba(165,205,235,0)');
      frostCtx.fillStyle = grad;
      frostCtx.beginPath();
      frostCtx.arc(corner.x, corner.y, corner.size * 1.15, 0, Math.PI * 2);
      frostCtx.fill();

      frostCtx.lineCap = 'round';
      frostCtx.strokeStyle = crystalStroke;
      corner.baseAngles.forEach((a, idx) => {
        const len = corner.size * (0.32 + (idx % 2) * 0.14);
        drawIceBranch(frostCtx, corner.x, corner.y, len, a, 3);
      });

      frostCtx.strokeStyle = crystalHighlight;
      corner.baseAngles.slice(0, 3).forEach((a) => {
        drawIceBranch(frostCtx, corner.x, corner.y, corner.size * 0.24, a + 0.05, 2);
      });
    });

    frostCtx.restore();
    frostNeedsRebuild = false;
  }

  function meltFrostAt(x, y) {
    if (!state.effects.frost) return;
    const topY = detectHeaderBottom();
    const edgeMargin = Math.min(W, H) * 0.3;
    const nearCorner =
      (x < edgeMargin || x > W - edgeMargin) &&
      ((y >= topY && y < topY + edgeMargin) || y > H - edgeMargin);
    if (!nearCorner) return;

    frostCtx.save();
    frostCtx.globalCompositeOperation = 'destination-out';
    const r = 46;
    const g = frostCtx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    frostCtx.fillStyle = g;
    frostCtx.beginPath();
    frostCtx.arc(x, y, r, 0, Math.PI * 2);
    frostCtx.fill();
    frostCtx.restore();
  }

  let lastFrostRefreeze = 0;
  function updateFrost(time) {
    if (!state.effects.frost) return;
    if (frostNeedsRebuild) buildFrostCanvas();
    if (time - lastFrostRefreeze > 15000) {
      lastFrostRefreeze = time;
      frostCtx.save();
      frostCtx.globalAlpha = 0.22;
      buildFrostCanvas();
      frostCtx.restore();
    }
    ctx.drawImage(frostCanvas, 0, 0, W, H);
  }

  // =========================================================================
  // CLASSIC 3: CRYSTALLINE 6-RAY SNOWFLAKES + BLOWABLE SNOWDRIFTS
  // =========================================================================
  const SNOW_COUNT = 75;
  const snowflakes = [];
  const DRIFT_BIN_W = 14;
  let driftBins = [];
  const blownFlakes = [];
  let snowSprites = [];

  function buildSnowSprites() {
    const isLight = theme === 'light';
    const strokeMain = isLight ? 'rgba(108, 152, 194, 0.78)' : 'rgba(240, 248, 255, 0.92)';
    const coreColor = isLight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 1)';
    const bokehRgb = isLight ? '130, 175, 215' : '240, 248, 255';

    const s0 = document.createElement('canvas');
    s0.width = 32; s0.height = 32;
    const c0 = s0.getContext('2d');
    c0.translate(16, 16);
    c0.strokeStyle = strokeMain;
    c0.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      c0.save();
      c0.rotate((k * Math.PI) / 3);
      c0.lineWidth = 1.5;
      c0.beginPath();
      c0.moveTo(0, 0); c0.lineTo(0, -12);
      c0.stroke();
      c0.lineWidth = 1.15;
      c0.beginPath();
      c0.moveTo(0, -6.5); c0.lineTo(-3.2, -9.2);
      c0.moveTo(0, -6.5); c0.lineTo(3.2, -9.2);
      c0.moveTo(0, -10); c0.lineTo(-2.0, -11.8);
      c0.moveTo(0, -10); c0.lineTo(2.0, -11.8);
      c0.stroke();
      c0.restore();
    }
    c0.fillStyle = coreColor;
    c0.beginPath();
    c0.arc(0, 0, 2.1, 0, Math.PI * 2);
    c0.fill();

    const s1 = document.createElement('canvas');
    s1.width = 24; s1.height = 24;
    const c1 = s1.getContext('2d');
    c1.translate(12, 12);
    c1.strokeStyle = strokeMain;
    c1.lineCap = 'round';
    c1.lineWidth = 1.5;
    for (let k = 0; k < 6; k++) {
      c1.save();
      c1.rotate((k * Math.PI) / 3);
      c1.beginPath();
      c1.moveTo(0, 0); c1.lineTo(0, -8.5);
      c1.moveTo(0, -5); c1.lineTo(-2.4, -7.2);
      c1.moveTo(0, -5); c1.lineTo(2.4, -7.2);
      c1.stroke();
      c1.restore();
    }
    c1.fillStyle = coreColor;
    c1.beginPath();
    c1.arc(0, 0, 1.5, 0, Math.PI * 2);
    c1.fill();

    const s2 = document.createElement('canvas');
    s2.width = 20; s2.height = 20;
    const c2 = s2.getContext('2d');
    const g = c2.createRadialGradient(10, 10, 1, 10, 10, 9);
    g.addColorStop(0, coreColor);
    g.addColorStop(0.5, `rgba(${bokehRgb}, ${isLight ? 0.55 : 0.7})`);
    g.addColorStop(1, `rgba(${bokehRgb}, 0)`);
    c2.fillStyle = g;
    c2.beginPath();
    c2.arc(10, 10, 9, 0, Math.PI * 2);
    c2.fill();

    snowSprites = [s0, s1, s2];
  }

  function initSnowDriftBins() {
    const count = Math.ceil(W / DRIFT_BIN_W) + 2;
    driftBins = new Array(count).fill(0).map((_, i) =>
      14 + Math.sin(i * 0.16) * 4.5 + Math.cos(i * 0.07) * 3.5
    );
  }

  function initSnowflakes() {
    snowflakes.length = 0;
    for (let i = 0; i < SNOW_COUNT; i++) snowflakes.push(createSnowflake(Math.random() * H));
  }

  function createSnowflake(startY = -14) {
    const roll = Math.random();
    const spriteIdx = roll < 0.22 ? 0 : roll < 0.48 ? 1 : 2;
    const size = spriteIdx === 0 ? 11 + Math.random() * 8 : spriteIdx === 1 ? 8 + Math.random() * 6 : 5 + Math.random() * 6;
    return {
      x: Math.random() * W,
      y: startY,
      size,
      spriteIdx,
      vy: 0.42 + (size / 14) * 0.75 + Math.random() * 0.3,
      vx: (Math.random() - 0.5) * 0.35,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.012 + Math.random() * 0.018,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.018,
      alpha: 0.52 + Math.random() * 0.4
    };
  }

  function blowSnowAt(x, y) {
    if (!state.effects.snow) return;
    if (y > H - 85) {
      const centerBin = Math.floor(x / DRIFT_BIN_W);
      for (let b = centerBin - 4; b <= centerBin + 4; b++) {
        if (b >= 0 && b < driftBins.length && driftBins[b] > 1.5) {
          const dist = Math.abs(b - centerBin);
          const taken = Math.min(driftBins[b], (5 - dist) * 1.8);
          driftBins[b] = Math.max(0, driftBins[b] - taken);
          if (taken > 0.4 && blownFlakes.length < 180) {
            for (let k = 0; k < 2; k++) {
              blownFlakes.push({
                x: b * DRIFT_BIN_W + Math.random() * DRIFT_BIN_W,
                y: H - driftBins[b] - Math.random() * 6,
                vx: (mouse.vx * 0.35) + (Math.random() - 0.5) * 4.8,
                vy: -2.4 - Math.random() * 4.0,
                size: 5 + Math.random() * 6,
                life: 1
              });
            }
          }
        }
      }
    }
  }

  function updateSnow() {
    if (!state.effects.snow) return;
    if (!snowSprites.length) buildSnowSprites();
    if (!snowflakes.length) initSnowflakes();

    const isLight = theme === 'light';
    ctx.save();

    for (let i = 0; i < snowflakes.length; i++) {
      const f = snowflakes[i];
      f.wobble += f.wobbleSpeed;
      f.rot += f.rotSpeed;
      f.x += f.vx + Math.sin(f.wobble) * 0.55;
      f.y += f.vy;

      if (mouse.active) {
        const dx = f.x - mouse.x;
        const dy = f.y - mouse.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 6400 && d2 > 1) {
          const d = Math.sqrt(d2);
          const push = (1 - d / 80) * 1.8;
          f.x += (dx / d) * push + mouse.vx * 0.08;
          f.y += (dy / d) * push;
        }
      }

      if (f.x < -16) f.x = W + 16;
      if (f.x > W + 16) f.x = -16;

      const bin = Math.max(0, Math.min(driftBins.length - 1, Math.floor(f.x / DRIFT_BIN_W)));
      const groundY = H - (driftBins[bin] || 0);

      if (f.y >= groundY) {
        if (driftBins[bin] < 38) {
          driftBins[bin] += f.size * 0.06;
          if (bin > 0) driftBins[bin - 1] += f.size * 0.025;
          if (bin < driftBins.length - 1) driftBins[bin + 1] += f.size * 0.025;
        }
        snowflakes[i] = createSnowflake(-14);
        continue;
      }

      const sprite = snowSprites[f.spriteIdx];
      ctx.save();
      ctx.globalAlpha = f.alpha;
      ctx.translate(f.x, f.y);
      if (f.spriteIdx !== 2) ctx.rotate(f.rot);
      ctx.drawImage(sprite, -f.size * 0.5, -f.size * 0.5, f.size, f.size);
      ctx.restore();
    }

    for (let i = 1; i < driftBins.length - 1; i++) {
      driftBins[i] = driftBins[i] * 0.992 + (driftBins[i - 1] + driftBins[i + 1]) * 0.004;
    }

    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let i = 0; i < driftBins.length; i++) {
      const x = i * DRIFT_BIN_W;
      const y = H - (driftBins[i] * 0.85 + 5 + Math.sin(i * 0.11 + 1.4) * 3.5);
      if (i === 0) ctx.lineTo(x, y);
      else {
        const px = (i - 1) * DRIFT_BIN_W;
        const py = H - (driftBins[i - 1] * 0.85 + 5 + Math.sin((i - 1) * 0.11 + 1.4) * 3.5);
        ctx.quadraticCurveTo(px, py, (px + x) * 0.5, (py + y) * 0.5);
      }
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = isLight ? 'rgba(182, 212, 238, 0.45)' : 'rgba(148, 163, 184, 0.28)';
    ctx.fill();

    ctx.shadowBlur = isLight ? 12 : 8;
    ctx.shadowColor = isLight ? 'rgba(65, 110, 155, 0.24)' : 'rgba(186, 230, 253, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let i = 0; i < driftBins.length; i++) {
      const x = i * DRIFT_BIN_W;
      const y = H - driftBins[i];
      if (i === 0) ctx.lineTo(x, y);
      else {
        const px = (i - 1) * DRIFT_BIN_W;
        const py = H - driftBins[i - 1];
        ctx.quadraticCurveTo(px, py, (px + x) * 0.5, (py + y) * 0.5);
      }
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    const driftGrad = ctx.createLinearGradient(0, H - 38, 0, H);
    if (isLight) {
      driftGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      driftGrad.addColorStop(1, 'rgba(216, 233, 248, 0.96)');
    } else {
      driftGrad.addColorStop(0, 'rgba(241, 245, 249, 0.94)');
      driftGrad.addColorStop(1, 'rgba(203, 213, 225, 0.92)');
    }
    ctx.fillStyle = driftGrad;
    ctx.fill();
    ctx.strokeStyle = isLight ? 'rgba(140, 185, 224, 0.65)' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.shadowBlur = 0;
    const bokehSprite = snowSprites[2];
    for (let i = blownFlakes.length - 1; i >= 0; i--) {
      const b = blownFlakes[i];
      b.x += b.vx; b.y += b.vy;
      b.vy += 0.12; b.vx *= 0.97;
      b.life -= 0.024;
      if (b.life <= 0) { blownFlakes.splice(i, 1); continue; }
      ctx.globalAlpha = b.life * 0.9;
      const s = b.size * (0.5 + b.life * 0.5);
      ctx.drawImage(bokehSprite, b.x - s * 0.5, b.y - s * 0.5, s, s);
    }

    ctx.restore();
  }

  // =========================================================================
  // CLASSIC 4 & 5: SPARKLER + SCROLL COMET
  // =========================================================================
  const sparks = [];
  const SPARK_COLORS = ['#F59E0B', '#F0441C', '#FBBF24', '#FDE68A', '#FB7185'];

  function spawnSparks(x, y, count, forcedColor) {
    for (let i = 0; i < count; i++) {
      if (sparks.length > 260) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 4.2;
      sparks.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.1,
        size: 1.5 + Math.random() * 2.5,
        life: 1,
        decay: 0.022 + Math.random() * 0.02,
        color: forcedColor || SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)]
      });
    }
  }

  function updateSparks() {
    if (!sparks.length) return;
    ctx.save();
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx; s.y += s.vy;
      s.vy += 0.09; s.vx *= 0.97;
      s.life -= s.decay;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.globalAlpha = s.life;
      ctx.fillStyle = s.color;
      const r = s.size * (0.4 + s.life * 0.8);
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - r * 1.8);
      ctx.lineTo(s.x + r * 0.45, s.y - r * 0.45);
      ctx.lineTo(s.x + r * 1.8, s.y);
      ctx.lineTo(s.x + r * 0.45, s.y + r * 0.45);
      ctx.lineTo(s.x, s.y + r * 1.8);
      ctx.lineTo(s.x - r * 0.45, s.y + r * 0.45);
      ctx.lineTo(s.x - r * 1.8, s.y);
      ctx.lineTo(s.x - r * 0.45, s.y - r * 0.45);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  let scrollProgress = 0;
  let smoothScroll = 0;

  function updateScrollProgress() {
    const doc = document.documentElement;
    const max = Math.max(1, doc.scrollHeight - window.innerHeight);
    scrollProgress = Math.max(0, Math.min(1, window.scrollY / max));
  }
  window.addEventListener('scroll', () => {
    updateScrollProgress();
    if (state.effects.domPhysics) refreshDomColliders();
  }, { passive: true });

  function drawScrollComet(time) {
    if (!state.effects.scroll) return;
    smoothScroll += (scrollProgress - smoothScroll) * 0.18;
    const tipX = Math.max(12, smoothScroll * W);

    ctx.save();
    const grad = ctx.createLinearGradient(0, 0, tipX, 0);
    grad.addColorStop(0, 'rgba(240, 68, 28, 0.25)');
    grad.addColorStop(0.7, '#F0441C');
    grad.addColorStop(1, '#FBBF24');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, tipX, 3);

    const pulse = 5 + Math.sin(time * 0.008) * 1.5;
    const halo = ctx.createRadialGradient(tipX, 2, 1, tipX, 2, pulse * 3);
    halo.addColorStop(0, 'rgba(251, 191, 36, 0.85)');
    halo.addColorStop(0.5, 'rgba(240, 68, 28, 0.35)');
    halo.addColorStop(1, 'rgba(240, 68, 28, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(tipX, 2, pulse * 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(tipX, 2, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // --- Mouse & Click dispatchers ---
  function onMouseMoveEffects(e) {
    wipeWindowAt(e.clientX, e.clientY);
    meltFrostAt(e.clientX, e.clientY);
    blowSnowAt(e.clientX, e.clientY);
    if (state.effects.sparkler && mouse.speed > 5) {
      const n = Math.min(3, Math.floor(mouse.speed / 10));
      spawnSparks(e.clientX, e.clientY, n);
    }
  }

  function onClickEffects(e) {
    if (uiHost && e.composedPath().includes(uiHost)) return;

    if (handleHuntClick(e.clientX, e.clientY)) return;
    handleGarlandClick(e.clientX, e.clientY);

    if (state.effects.sparkler) {
      const isCTA = e.target && e.target.closest && e.target.closest('a, button, input[type="submit"], [role="button"]');
      spawnSparks(e.clientX, e.clientY, isCTA ? 22 : 10);
      if (isCTA) {
        playChime(CHIME_NOTES[Math.floor(Math.random() * CHIME_NOTES.length)], 0.45, 0.05);
      }
    }
  }

  // =========================================================================
  // SHADOW DOM UI: SWITCHER PANEL + HUNT BADGE + GIFT CARD
  // =========================================================================
  const uiHost = document.createElement('div');
  uiHost.id = 'ny-decor-ui-host';
  Object.assign(uiHost.style, {
    position: 'fixed',
    inset: '0',
    pointerEvents: 'none',
    zIndex: '2147483647'
  });
  const shadow = uiHost.attachShadow({ mode: 'open' });

  const PROMO_CODE = attr('promo', 'NEWYEAR2027');
  const GREETING_TEXT = attr('greeting', 'С наступающим Новым годом! Пусть в новом году проекты запускаются легко, а задачи решаются красиво.');

  function getDaysUntilNewYear() {
    const now = new Date();
    const nextYear = now.getMonth() === 0 && now.getDate() <= 7 ? now.getFullYear() : now.getFullYear() + 1;
    const target = new Date(nextYear, 0, 1, 0, 0, 0);
    const diff = Math.max(0, target - now);
    return { year: nextYear, days: Math.ceil(diff / (1000 * 60 * 60 * 24)) };
  }

  function buildEmbedCode() {
    const active = Object.keys(state.effects).filter(k => state.effects[k]);
    const parts = [`src="assets/ny-decor.js"`];
    if (active.length) parts.push(`data-effects="${active.join(',')}"`);
    else parts.push(`data-preset="off"`);
    if (state.effects.garland) parts.push(`data-palette="${state.palette}"`);
    if (state.sound) parts.push(`data-sound="on"`);
    parts.push(`data-until="2027-01-15"`);
    return `<script ${parts.join(' ')}></script>`;
  }

  function openGiftModal() {
    const card = shadow.getElementById('huntWinModal');
    if (card) card.classList.add('open');
  }

  function syncHuntUI() {
    const pill = shadow.getElementById('huntPill');
    const scoreEl = shadow.getElementById('huntScoreVal');
    if (pill) pill.classList.toggle('hidden', !state.effects.hunt);
    if (scoreEl) scoreEl.textContent = `${huntScore} / ${HUNT_GOAL}`;
  }

  function renderShadowUI() {
    const ny = getDaysUntilNewYear();
    shadow.innerHTML = `
      <style>
        :host { all: initial; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif; }
        * { box-sizing: border-box; }

        .panel-wrap {
          position: fixed;
          right: 18px;
          bottom: 18px;
          pointer-events: auto;
          z-index: 10;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 10px;
        }
        .fab-row {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .fab-toggle {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          height: 40px;
          padding: 0 14px;
          border-radius: 999px;
          border: 1px solid rgba(255,255,255,0.22);
          background: rgba(17, 17, 16, 0.88);
          color: #F8F7F4;
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
          box-shadow: 0 8px 28px rgba(0,0,0,0.22);
          transition: transform .18s ease, background .18s ease;
        }
        .fab-toggle:hover { transform: translateY(-1px); background: rgba(17,17,16,0.96); }
        .fab-dot {
          width: 7px; height: 7px; border-radius: 50%;
          background: #F0441C;
          box-shadow: 0 0 8px #F0441C;
        }
        .fab-dot.off { background: #666; box-shadow: none; }

        /* Hunt score pill (top-center below header) */
        .hunt-pill {
          position: fixed;
          left: 50%;
          bottom: 20px;
          transform: translateX(-50%);
          pointer-events: auto;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 14px;
          border-radius: 999px;
          background: rgba(18, 18, 17, 0.9);
          color: #F4F3EF;
          border: 1px solid rgba(251, 191, 36, 0.45);
          backdrop-filter: blur(14px);
          font-size: 12.5px;
          font-weight: 500;
          box-shadow: 0 10px 30px rgba(0,0,0,0.25);
        }
        .hunt-pill.hidden { display: none; }
        .hunt-score { color: #FBBF24; font-weight: 700; }

        /* Hunt Win Modal */
        .win-modal {
          position: fixed;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%) scale(0.95);
          width: min(340px, calc(100vw - 32px));
          padding: 22px;
          border-radius: 20px;
          background: rgba(18, 18, 17, 0.96);
          color: #F4F3EF;
          border: 1px solid rgba(251, 191, 36, 0.45);
          backdrop-filter: blur(20px);
          box-shadow: 0 28px 64px rgba(0,0,0,0.45);
          pointer-events: auto;
          text-align: center;
          display: none;
          z-index: 30;
        }
        .win-modal.open { display: block; animation: ny-pop .25s ease forwards; }
        .win-title { font-size: 18px; font-weight: 700; margin: 0 0 8px; }
        .win-desc { font-size: 13px; color: rgba(244,243,239,0.78); margin: 0 0 14px; line-height: 1.45; }
        .win-actions { display: flex; gap: 8px; margin-top: 12px; }

        .panel {
          width: 326px;
          max-height: calc(100vh - 88px);
          overflow-y: auto;
          background: rgba(18, 18, 17, 0.93);
          color: #F4F3EF;
          border: 1px solid rgba(255,255,255,0.14);
          border-radius: 16px;
          padding: 14px;
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
          box-shadow: 0 18px 48px rgba(0,0,0,0.34);
          font-size: 13px;
          line-height: 1.35;
        }
        .panel.hidden { display: none; }

        .panel-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 10px;
          padding-bottom: 10px;
          border-bottom: 1px solid rgba(255,255,255,0.1);
        }
        .panel-title { font-weight: 600; font-size: 13px; display: flex; align-items: center; gap: 6px; }
        .icon-btn {
          background: rgba(255,255,255,0.08);
          border: 0;
          color: #E5E4DF;
          width: 28px; height: 28px;
          border-radius: 8px;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 13px;
          transition: background .15s;
        }
        .icon-btn:hover { background: rgba(255,255,255,0.16); }
        .icon-btn.active { background: #F0441C; color: #fff; }
        .head-actions { display: flex; gap: 6px; }

        .sec-label {
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: rgba(244,243,239,0.5);
          margin: 11px 0 6px;
        }
        .presets, .palettes {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 5px;
        }
        .preset-btn, .pal-btn {
          padding: 6px 5px;
          border-radius: 8px;
          border: 1px solid rgba(255,255,255,0.12);
          background: rgba(255,255,255,0.05);
          color: #E5E4DF;
          font-size: 11.5px;
          font-weight: 500;
          cursor: pointer;
          transition: all .15s;
        }
        .preset-btn:hover, .pal-btn:hover { background: rgba(255,255,255,0.12); border-color: rgba(255,255,255,0.25); }
        .preset-btn.active, .pal-btn.active { background: #F0441C; border-color: #F0441C; color: #fff; }

        .toggles { display: flex; flex-direction: column; gap: 4px; }
        .toggle-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 6px 8px;
          border-radius: 9px;
          background: rgba(255,255,255,0.04);
          cursor: pointer;
          user-select: none;
          transition: background .15s;
        }
        .toggle-row:hover { background: rgba(255,255,255,0.09); }
        .toggle-meta { display: flex; flex-direction: column; padding-right: 8px; }
        .toggle-name { font-size: 12px; font-weight: 500; color: #F4F3EF; }
        .toggle-hint { font-size: 10px; color: rgba(244,243,239,0.52); }

        .switch {
          position: relative;
          width: 32px; height: 18px;
          border-radius: 999px;
          background: rgba(255,255,255,0.18);
          transition: background .18s;
          flex: none;
        }
        .switch::after {
          content: "";
          position: absolute;
          top: 2px; left: 2px;
          width: 14px; height: 14px;
          border-radius: 50%;
          background: #fff;
          transition: transform .18s;
        }
        .toggle-row.on .switch { background: #F0441C; }
        .toggle-row.on .switch::after { transform: translateX(14px); }

        .classic-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 5px;
        }
        .chip-toggle {
          padding: 6px 8px;
          border-radius: 8px;
          border: 1px solid rgba(255,255,255,0.1);
          background: rgba(255,255,255,0.04);
          color: rgba(244,243,239,0.75);
          font-size: 11.5px;
          font-weight: 500;
          cursor: pointer;
          text-align: left;
          transition: all .15s;
        }
        .chip-toggle:hover { background: rgba(255,255,255,0.1); }
        .chip-toggle.on {
          background: rgba(240, 68, 28, 0.22);
          border-color: rgba(240, 68, 28, 0.75);
          color: #fff;
        }

        .panel-foot {
          margin-top: 12px;
          padding-top: 10px;
          border-top: 1px solid rgba(255,255,255,0.1);
          display: flex;
          gap: 6px;
        }
        .copy-btn {
          flex: 1;
          padding: 8px 10px;
          border-radius: 9px;
          border: 1px solid rgba(255,255,255,0.16);
          background: rgba(255,255,255,0.08);
          color: #fff;
          font-size: 12px;
          font-weight: 500;
          cursor: pointer;
          transition: background .15s;
        }
        .copy-btn:hover { background: rgba(255,255,255,0.16); }
        .copy-btn.copied { background: #10B981; border-color: #10B981; }

        /* Snow Globe Widget */
        .globe-wrap { position: relative; pointer-events: auto; }
        .globe-wrap.hidden { display: none; }
        .globe-standalone { position: fixed; right: 20px; bottom: 20px; pointer-events: auto; z-index: 9; }
        .globe-btn {
          width: 44px; height: 44px;
          border-radius: 50%;
          border: 1.5px solid rgba(255,255,255,0.65);
          background: radial-gradient(circle at 35% 30%, #ffffff 0%, #e0f2fe 48%, #93c5fd 100%);
          box-shadow: 0 8px 22px rgba(15, 23, 42, 0.2), inset 0 -5px 10px rgba(59, 130, 246, 0.22);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 20px;
          transition: transform .22s cubic-bezier(.34,1.56,.64,1);
        }
        .globe-btn:hover { transform: scale(1.08) rotate(-6deg); }
        .globe-btn.shake { animation: ny-shake 0.45s ease; }
        @keyframes ny-shake {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(-14deg) scale(1.08); }
          50% { transform: rotate(12deg) scale(1.08); }
          75% { transform: rotate(-8deg); }
        }
        .globe-card {
          position: absolute;
          right: 0;
          bottom: 54px;
          width: 284px;
          padding: 16px;
          border-radius: 16px;
          background: rgba(18, 18, 17, 0.94);
          color: #F4F3EF;
          border: 1px solid rgba(255,255,255,0.16);
          backdrop-filter: blur(18px);
          box-shadow: 0 20px 44px rgba(0,0,0,0.32);
          display: none;
        }
        .globe-card.open { display: block; animation: ny-pop .22s ease; }
        @keyframes ny-pop {
          from { opacity: 0; transform: translate(-50%, -48%) scale(0.95); }
          to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
        }
        .globe-card.open { animation: ny-card-pop .2s ease; }
        @keyframes ny-card-pop {
          from { opacity: 0; transform: translateY(8px) scale(0.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .globe-badge {
          display: inline-block;
          font-size: 10.5px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #FBBF24;
          margin-bottom: 6px;
        }
        .globe-text { margin: 0 0 12px; font-size: 13px; line-height: 1.45; color: rgba(244,243,239,0.88); }
        .promo-box {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 9px 12px;
          border-radius: 10px;
          background: rgba(255,255,255,0.08);
          border: 1px dashed rgba(251, 191, 36, 0.55);
          cursor: pointer;
        }
        .promo-code {
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 13px;
          font-weight: 600;
          letter-spacing: 0.08em;
          color: #FDE68A;
        }
        .promo-copy { font-size: 11px; color: rgba(255,255,255,0.7); }
      </style>

      <!-- Hunt score pill -->
      <div class="hunt-pill ${state.effects.hunt ? '' : 'hidden'}" id="huntPill">
        <span>🍊 Поймайте 3 мандарина:</span>
        <span class="hunt-score" id="huntScoreVal">${huntScore} / ${HUNT_GOAL}</span>
      </div>

      <!-- Hunt Win Modal -->
      <div class="win-modal" id="huntWinModal">
        <div style="font-size:34px;margin-bottom:6px;">🎉</div>
        <h3 class="win-title">Подарок ваш!</h3>
        <p class="win-desc">${GREETING_TEXT}</p>
        <div class="promo-box" id="winPromoBox">
          <span class="promo-code">${PROMO_CODE}</span>
          <span class="promo-copy" id="winPromoLabel">Скопировать</span>
        </div>
        <div class="win-actions">
          <button class="copy-btn" id="huntReplayBtn">🍊 Сыграть ещё</button>
          <button class="copy-btn" id="huntCloseBtn">Закрыть</button>
        </div>
      </div>

      ${forcePanel ? `
      <div class="panel-wrap">
        <div class="panel ${state.collapsed ? 'hidden' : ''}" id="panelBox">
          <div class="panel-head">
            <div class="panel-title">❄️ Новогодний декор v2</div>
            <div class="head-actions">
              <button class="icon-btn ${state.sound ? 'active' : ''}" id="soundBtn" title="Звук (Web Audio)">${state.sound ? '🔊' : '🔇'}</button>
              <button class="icon-btn" id="closePanelBtn" title="Свернуть">✕</button>
            </div>
          </div>

          <div class="sec-label">Быстрые пресеты</div>
          <div class="presets">
            ${Object.entries(PRESETS).map(([key, p]) => `
              <button class="preset-btn" data-preset="${key}">${p.label}</button>
            `).join('')}
          </div>

          <div class="sec-label">🔥 Новые вау-эффекты</div>
          <div class="toggles">
            ${[
              ['wipe', '🧊 Протри замёрзшее окно', 'Морозная вуаль — протирается курсором'],
              ['domPhysics', '🍊 Физика на кнопках', 'Мандарины и снежки прыгают по кнопкам'],
              ['lantern', '🏮 Зимний фонарик', 'Тёплый луч света в зимних сумерках'],
              ['aurora', '🌌 Северное сияние', 'Aurora + созвездия, тянутся к мышке'],
              ['hunt', '🎯 Охота за подарком', 'Поймай 3 мандарина → конфетти + промокод']
            ].map(([key, name, hint]) => `
              <div class="toggle-row ${state.effects[key] ? 'on' : ''}" data-effect="${key}">
                <div class="toggle-meta">
                  <span class="toggle-name">${name}</span>
                  <span class="toggle-hint">${hint}</span>
                </div>
                <div class="switch"></div>
              </div>
            `).join('')}
          </div>

          <div class="sec-label">🎄 Классика</div>
          <div class="classic-grid">
            ${[
              ['garland', '💡 Гирлянда'],
              ['frost', '❄️ Морозные углы'],
              ['snow', '🌨️ Снег + сугробы'],
              ['sparkler', '✨ Искры'],
              ['scroll', '🛷 Скролл'],
              ['globe', '🔮 Снежный шар']
            ].map(([key, label]) => `
              <button class="chip-toggle ${state.effects[key] ? 'on' : ''}" data-effect="${key}">${label}</button>
            `).join('')}
          </div>

          <div class="sec-label">Палитра гирлянды</div>
          <div class="palettes">
            <button class="pal-btn" data-pal="warm">Тёплый</button>
            <button class="pal-btn" data-pal="brand">В тон сайта</button>
            <button class="pal-btn" data-pal="classic">Классика</button>
          </div>

          <div class="panel-foot">
            <button class="copy-btn" id="copyCodeBtn">📋 Код вставки</button>
            <button class="copy-btn" id="confettiBtn" style="flex:0 0 auto;" title="Запустить салют конфетти">🎉</button>
          </div>
        </div>

        <div class="fab-row">
          <div class="globe-wrap ${state.effects.globe ? '' : 'hidden'}" id="globeWrap">
            <div class="globe-card" id="globeCard">
              <div class="globe-badge">🎄 До ${ny.year} года — ${ny.days} дн.</div>
              <p class="globe-text">${GREETING_TEXT}</p>
              <div class="promo-box" id="promoBox">
                <span class="promo-code">${PROMO_CODE}</span>
                <span class="promo-copy" id="promoCopyLabel">Скопировать</span>
              </div>
            </div>
            <button class="globe-btn" id="globeBtn" title="Новогодний сюрприз">🎄</button>
          </div>

          <button class="fab-toggle" id="fabToggle">
            <span class="fab-dot ${Object.values(state.effects).some(Boolean) ? '' : 'off'}" id="fabDot"></span>
            <span>Декор</span>
          </button>
        </div>
      </div>
      ` : `
      <div class="globe-standalone globe-wrap ${state.effects.globe ? '' : 'hidden'}" id="globeWrap">
        <div class="globe-card" id="globeCard">
          <div class="globe-badge">🎄 До ${ny.year} года — ${ny.days} дн.</div>
          <p class="globe-text">${GREETING_TEXT}</p>
          <div class="promo-box" id="promoBox">
            <span class="promo-code">${PROMO_CODE}</span>
            <span class="promo-copy" id="promoCopyLabel">Скопировать</span>
          </div>
        </div>
        <button class="globe-btn" id="globeBtn" title="Новогодний сюрприз">🎄</button>
      </div>
      `}
    `;

    bindShadowEvents();
    syncPanelUI();
  }

  function syncPanelUI() {
    const globeWrap = shadow.getElementById('globeWrap');
    if (globeWrap) globeWrap.classList.toggle('hidden', !state.effects.globe);

    const panelBox = shadow.getElementById('panelBox');
    if (panelBox) panelBox.classList.toggle('hidden', state.collapsed);

    const fabDot = shadow.getElementById('fabDot');
    if (fabDot) fabDot.classList.toggle('off', !Object.values(state.effects).some(Boolean));

    const soundBtn = shadow.getElementById('soundBtn');
    if (soundBtn) {
      soundBtn.classList.toggle('active', state.sound);
      soundBtn.textContent = state.sound ? '🔊' : '🔇';
    }

    shadow.querySelectorAll('[data-effect]').forEach((el) => {
      const k = el.getAttribute('data-effect');
      el.classList.toggle('on', !!state.effects[k]);
    });

    shadow.querySelectorAll('.preset-btn').forEach((btn) => {
      const k = btn.getAttribute('data-preset');
      const p = PRESETS[k];
      const matches = p && Object.keys(p.effects).every(ek => !!p.effects[ek] === !!state.effects[ek]);
      btn.classList.toggle('active', matches);
    });

    shadow.querySelectorAll('.pal-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-pal') === state.palette);
    });

    syncHuntUI();
  }

  function activateEffectSideEffects(key) {
    if (key === 'wipe' && state.effects.wipe) initWipeFrost();
    if (key === 'frost' && state.effects.frost) frostNeedsRebuild = true;
    if (key === 'domPhysics' && state.effects.domPhysics) {
      refreshDomColliders();
      for (let i = 0; i < 6; i++) spawnPhysBody();
    }
    if (key === 'hunt' && state.effects.hunt) resetHunt();
  }

  function bindShadowEvents() {
    const fab = shadow.getElementById('fabToggle');
    const closeBtn = shadow.getElementById('closePanelBtn');
    const soundBtn = shadow.getElementById('soundBtn');
    const copyBtn = shadow.getElementById('copyCodeBtn');
    const confettiBtn = shadow.getElementById('confettiBtn');

    if (fab) fab.addEventListener('click', () => { state.collapsed = !state.collapsed; saveState(); syncPanelUI(); });
    if (closeBtn) closeBtn.addEventListener('click', () => { state.collapsed = true; saveState(); syncPanelUI(); });
    if (soundBtn) {
      soundBtn.addEventListener('click', () => {
        state.sound = !state.sound;
        if (state.sound) playChime(783.99, 0.35, 0.06);
        saveState();
        syncPanelUI();
      });
    }
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        navigator.clipboard?.writeText(buildEmbedCode()).catch(() => {});
        copyBtn.textContent = '✓ Скопировано!';
        copyBtn.classList.add('copied');
        setTimeout(() => { copyBtn.textContent = '📋 Код вставки'; copyBtn.classList.remove('copied'); }, 1800);
      });
    }
    if (confettiBtn) {
      confettiBtn.addEventListener('click', () => {
        spawnConfetti(W * 0.3, H * 0.8, 55, 1);
        spawnConfetti(W * 0.7, H * 0.8, 55, 1);
        playVictoryFanfare();
      });
    }

    shadow.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.getAttribute('data-preset');
        if (!PRESETS[k]) return;
        state.effects = { ...PRESETS[k].effects };
        Object.keys(state.effects).forEach(activateEffectSideEffects);
        saveState();
        syncPanelUI();
      });
    });

    shadow.querySelectorAll('.pal-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.palette = btn.getAttribute('data-pal');
        applyGarlandPalette();
        saveState();
        syncPanelUI();
      });
    });

    shadow.querySelectorAll('[data-effect]').forEach((el) => {
      el.addEventListener('click', () => {
        const k = el.getAttribute('data-effect');
        state.effects[k] = !state.effects[k];
        activateEffectSideEffects(k);
        saveState();
        syncPanelUI();
      });
    });

    // Globe widget
    const globeBtn = shadow.getElementById('globeBtn');
    const globeCard = shadow.getElementById('globeCard');
    const promoBox = shadow.getElementById('promoBox');
    const promoCopyLabel = shadow.getElementById('promoCopyLabel');

    if (globeBtn && globeCard) {
      globeBtn.addEventListener('click', () => {
        globeBtn.classList.remove('shake');
        void globeBtn.offsetWidth;
        globeBtn.classList.add('shake');
        const opening = !globeCard.classList.contains('open');
        globeCard.classList.toggle('open', opening);
        if (opening) {
          const rect = globeBtn.getBoundingClientRect();
          spawnSparks(rect.left + rect.width / 2, rect.top + rect.height / 2, 20);
          playChime(880, 0.5, 0.06);
        }
      });
    }
    if (promoBox && promoCopyLabel) {
      promoBox.addEventListener('click', () => {
        navigator.clipboard?.writeText(PROMO_CODE).catch(() => {});
        promoCopyLabel.textContent = 'Скопировано ✓';
        setTimeout(() => (promoCopyLabel.textContent = 'Скопировать'), 1800);
      });
    }

    // Hunt win modal
    const winModal = shadow.getElementById('huntWinModal');
    const winPromoBox = shadow.getElementById('winPromoBox');
    const winPromoLabel = shadow.getElementById('winPromoLabel');
    const huntReplayBtn = shadow.getElementById('huntReplayBtn');
    const huntCloseBtn = shadow.getElementById('huntCloseBtn');

    if (winPromoBox && winPromoLabel) {
      winPromoBox.addEventListener('click', () => {
        navigator.clipboard?.writeText(PROMO_CODE).catch(() => {});
        winPromoLabel.textContent = 'Скопировано ✓';
        setTimeout(() => (winPromoLabel.textContent = 'Скопировать'), 1800);
      });
    }
    if (huntReplayBtn && winModal) {
      huntReplayBtn.addEventListener('click', () => {
        winModal.classList.remove('open');
        resetHunt();
      });
    }
    if (huntCloseBtn && winModal) {
      huntCloseBtn.addEventListener('click', () => winModal.classList.remove('open'));
    }
  }

  // =========================================================================
  // ANIMATION LOOP & MOUNTING
  // =========================================================================
  let rafId = null;

  function loop(time) {
    ctx.clearRect(0, 0, W, H);

    const anyCanvas =
      Object.values(state.effects).some(Boolean) ||
      sparks.length > 0 ||
      confetti.length > 0;

    if (anyCanvas) {
      updateAurora(time);
      updateFrost(time);
      updateSnow();
      updateDomPhysics(time);
      updateGarland(time);
      updateHunt(time);
      updateLantern(time);
      updateWipeWindow(time);
      drawScrollComet(time);
      updateSparks();
      updateConfetti();
    }

    rafId = requestAnimationFrame(loop);
  }

  function mount() {
    theme = detectTheme();
    document.body.appendChild(canvas);
    document.body.appendChild(uiHost);
    buildSnowSprites();
    resizeCanvases();
    updateScrollProgress();
    initSnowflakes();
    renderShadowUI();

    Object.keys(state.effects).forEach(activateEffectSideEffects);

    window.addEventListener('resize', resizeCanvases, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!rafId) {
        rafId = requestAnimationFrame(loop);
      }
    });

    rafId = requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
