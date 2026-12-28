/* Mood Sky — Hand-drawn collage SVG art library (no pixel art, 100% code) */

(function () {
  'use strict';

  const WMO_INFO = {
    0: { label: 'Clear sky', kind: 'clear' },
    1: { label: 'Mainly clear', kind: 'partly' },
    2: { label: 'Partly cloudy', kind: 'partly' },
    3: { label: 'Overcast', kind: 'cloudy' },
    45: { label: 'Foggy', kind: 'fog' },
    48: { label: 'Rime fog', kind: 'fog' },
    51: { label: 'Light drizzle', kind: 'drizzle' },
    53: { label: 'Drizzle', kind: 'drizzle' },
    55: { label: 'Heavy drizzle', kind: 'rain' },
    56: { label: 'Freezing drizzle', kind: 'sleet' },
    57: { label: 'Heavy freezing drizzle', kind: 'sleet' },
    61: { label: 'Slight rain', kind: 'rain' },
    63: { label: 'Rain', kind: 'rain' },
    65: { label: 'Heavy rain', kind: 'heavy-rain' },
    66: { label: 'Freezing rain', kind: 'sleet' },
    67: { label: 'Heavy freezing rain', kind: 'sleet' },
    71: { label: 'Light snow', kind: 'snow' },
    73: { label: 'Snowfall', kind: 'snow' },
    75: { label: 'Heavy snow', kind: 'snow' },
    77: { label: 'Snow grains', kind: 'snow' },
    80: { label: 'Light showers', kind: 'rain' },
    81: { label: 'Rain showers', kind: 'rain' },
    82: { label: 'Violent showers', kind: 'heavy-rain' },
    85: { label: 'Snow showers', kind: 'snow' },
    86: { label: 'Heavy snow showers', kind: 'snow' },
    95: { label: 'Thunderstorm', kind: 'storm' },
    96: { label: 'Storm + hail', kind: 'storm' },
    99: { label: 'Severe storm', kind: 'storm' },
  };

  function getWmoInfo(code) {
    return WMO_INFO[code] || { label: 'Sky doing things', kind: 'partly' };
  }

  /* Deterministic pseudo-random helper so SVG art doesn't jitter weirdly on every minor update */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Build a ragged torn-paper polygon path */
  function tornCloudPath(cx, cy, w, h, seed) {
    const rng = mulberry32(seed);
    const pts = [];
    const bumps = 5;
    // Top puffy-but-cut-paper contour
    for (let i = 0; i <= bumps; i++) {
      const t = i / bumps;
      const x = cx - w / 2 + t * w;
      const arch = Math.sin(t * Math.PI);
      const bump = (i % 2 === 1 ? 0.24 : -0.05) + (rng() - 0.5) * 0.14;
      const y = cy + h * 0.18 - arch * h * 0.72 - bump * h * 0.45;
      pts.push([x + (rng() - 0.5) * 14, y]);
      if (i < bumps) {
        const mx = cx - w / 2 + (t + 0.5 / bumps) * w;
        const mArch = Math.sin((t + 0.5 / bumps) * Math.PI);
        const my = cy + h * 0.14 - mArch * h * 0.92 - rng() * h * 0.18;
        pts.push([mx + (rng() - 0.5) * 12, my]);
      }
    }
    // Torn jagged flat-ish bottom edge
    const bottomSteps = 9;
    for (let i = bottomSteps; i >= 0; i--) {
      const t = i / bottomSteps;
      const x = cx - w / 2 + t * w + (rng() - 0.5) * 6;
      const y = cy + h * 0.26 + (rng() - 0.5) * 12;
      pts.push([x, y]);
    }
    return 'M' + pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' L') + ' Z';
  }

  /* Hand-drawn wobbly star sparkle */
  function sparkle(x, y, r, fill, rot = 0) {
    const inner = r * 0.24;
    return `<path d="M0,${-r} Q${inner * 0.8},${-inner * 0.8} ${r},0 Q${inner * 0.8},${inner * 0.8} 0,${r} Q${-inner * 0.8},${inner * 0.8} ${-r},0 Q${-inner * 0.8},${-inner * 0.8} 0,${-r} Z" transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${rot})" fill="${fill}" />`;
  }

  /* Expressive Sun with a face (wiggly screen-print rays, moods!) */
  function renderSun({ cx, cy, r, mood, phase, uv }) {
    const rng = mulberry32(42);
    const rayCount = 15;
    let rays = '';
    for (let i = 0; i < rayCount; i++) {
      const a = (i / rayCount) * Math.PI * 2;
      const len = i % 2 === 0 ? r * (0.68 + rng() * 0.18) : r * (0.38 + rng() * 0.16);
      const spread = i % 2 === 0 ? 0.13 : 0.09;
      const x1 = cx + Math.cos(a - spread) * (r * 0.92);
      const y1 = cy + Math.sin(a - spread) * (r * 0.92);
      const x2 = cx + Math.cos(a + spread) * (r * 0.92);
      const y2 = cy + Math.sin(a + spread) * (r * 0.92);
      const tx = cx + Math.cos(a + (rng() - 0.5) * 0.07) * (r + len);
      const ty = cy + Math.sin(a + (rng() - 0.5) * 0.07) * (r + len);
      const fill = i % 3 === 0 ? '#FF2E93' : i % 3 === 1 ? '#C6F135' : '#FF6B2B';
      rays += `<path d="M${x1.toFixed(1)},${y1.toFixed(1)} L${tx.toFixed(1)},${ty.toFixed(1)} L${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${fill}" stroke="#2A1138" stroke-width="2.6" stroke-linejoin="round" />`;
    }

    const sunBodyFill = phase === 'dusk' ? '#FF5722' : phase === 'dawn' ? '#FF7A3D' : '#FFD23F';
    const cheekColor = '#FF2E93';
    let faceSvg = '';

    if (mood === 'sunglasses' || uv >= 7) {
      // Cool retro zine shades for scorching UV!
      faceSvg = `
        <g transform="translate(${cx},${cy}) rotate(-4)">
          <path d="M${-r * 0.62},${-r * 0.18} L${-r * 0.06},${-r * 0.18} L${-r * 0.12},${r * 0.18} Q${-r * 0.34},${r * 0.28} ${-r * 0.56},${r * 0.16} Z" fill="#1B4DFF" stroke="#2A1138" stroke-width="3.5" stroke-linejoin="round"/>
          <path d="M${r * 0.06},${-r * 0.18} L${r * 0.62},${-r * 0.18} L${r * 0.56},${r * 0.16} Q${r * 0.34},${r * 0.28} ${r * 0.12},${r * 0.18} Z" fill="#1B4DFF" stroke="#2A1138" stroke-width="3.5" stroke-linejoin="round"/>
          <line x1="${-r * 0.06}" y1="${-r * 0.12}" x2="${r * 0.06}" y2="${-r * 0.12}" stroke="#2A1138" stroke-width="4" stroke-linecap="round"/>
          <line x1="${-r * 0.62}" y1="${-r * 0.12}" x2="${-r * 0.88}" y2="${-r * 0.28}" stroke="#2A1138" stroke-width="3.5" stroke-linecap="round"/>
          <line x1="${r * 0.62}" y1="${-r * 0.12}" x2="${r * 0.88}" y2="${-r * 0.28}" stroke="#2A1138" stroke-width="3.5" stroke-linecap="round"/>
          <path d="M${-r * 0.45},${-r * 0.08} L${-r * 0.28},${r * 0.08}" stroke="#C6F135" stroke-width="3" stroke-linecap="round"/>
          <path d="M${r * 0.22},${-r * 0.08} L${r * 0.39},${r * 0.08}" stroke="#C6F135" stroke-width="3" stroke-linecap="round"/>
          <path d="M${-r * 0.24},${r * 0.42} Q0,${r * 0.68} ${r * 0.32},${r * 0.38}" fill="none" stroke="#2A1138" stroke-width="4.2" stroke-linecap="round"/>
          <ellipse cx="${-r * 0.56}" cy="${r * 0.34}" rx="${r * 0.14}" ry="${r * 0.09}" fill="${cheekColor}" opacity="0.65"/>
          <ellipse cx="${r * 0.56}" cy="${r * 0.32}" rx="${r * 0.14}" ry="${r * 0.09}" fill="${cheekColor}" opacity="0.65"/>
        </g>`;
    } else if (mood === 'grumpy') {
      // Squinting through clouds or smog
      faceSvg = `
        <g transform="translate(${cx},${cy}) rotate(5)">
          <path d="M${-r * 0.46},${-r * 0.22} L${-r * 0.16},${-r * 0.08}" stroke="#2A1138" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M${r * 0.46},${-r * 0.22} L${r * 0.16},${-r * 0.08}" stroke="#2A1138" stroke-width="4.5" stroke-linecap="round"/>
          <circle cx="${-r * 0.30}" cy="${r * 0.06}" r="${r * 0.09}" fill="#2A1138"/>
          <circle cx="${r * 0.30}" cy="${r * 0.06}" r="${r * 0.09}" fill="#2A1138"/>
          <path d="M${-r * 0.26},${r * 0.42} Q${-r * 0.08},${r * 0.26} ${r * 0.1},${r * 0.42} Q${r * 0.22},${r * 0.50} ${r * 0.30},${r * 0.38}" fill="none" stroke="#2A1138" stroke-width="4" stroke-linecap="round"/>
        </g>`;
    } else {
      // Classic mischievous smiling sun with wink or wide eyes
      const wink = phase === 'dawn' || phase === 'dusk';
      faceSvg = `
        <g transform="translate(${cx},${cy}) rotate(-6)">
          <g class="sun-eyes">
            ${wink
              ? `<path d="M${-r * 0.44},${-r * 0.06} Q${-r * 0.30},${-r * 0.26} ${-r * 0.14},${-r * 0.06}" fill="none" stroke="#2A1138" stroke-width="4.6" stroke-linecap="round"/>`
              : `<ellipse cx="${-r * 0.30}" cy="${-r * 0.06}" rx="${r * 0.11}" ry="${r * 0.16}" fill="#2A1138"/>
                 <circle cx="${-r * 0.33}" cy="${-r * 0.12}" r="${r * 0.04}" fill="#FFF"/>`
            }
            <ellipse cx="${r * 0.28}" cy="${-r * 0.04}" rx="${r * 0.11}" ry="${r * 0.16}" fill="#2A1138"/>
            <circle cx="${r * 0.25}" cy="${-r * 0.10}" r="${r * 0.04}" fill="#FFF"/>
          </g>
          <ellipse cx="${-r * 0.50}" cy="${r * 0.18}" rx="${r * 0.16}" ry="${r * 0.10}" fill="${cheekColor}" opacity="0.72"/>
          <ellipse cx="${r * 0.50}" cy="${r * 0.18}" rx="${r * 0.16}" ry="${r * 0.10}" fill="${cheekColor}" opacity="0.72"/>
          <path d="M${-r * 0.28},${r * 0.26} Q${-r * 0.02},${r * 0.62} ${r * 0.32},${r * 0.22}" fill="#FF2E93" stroke="#2A1138" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M${-r * 0.14},${r * 0.36} Q${0},${r * 0.44} ${r * 0.16},${r * 0.34}" fill="none" stroke="#FFF8EB" stroke-width="4.5" stroke-linecap="round"/>
        </g>`;
    }

    return `
      <g class="sky-celestial sky-sun" aria-hidden="true">
        <g class="sun-rays-spin" style="transform-origin:${cx}px ${cy}px;">
          ${rays}
        </g>
        <!-- Off-register screen-print shadows -->
        <circle cx="${cx + 9}" cy="${cy + 7}" r="${r}" fill="#1B4DFF" opacity="0.88"/>
        <circle cx="${cx - 7}" cy="${cy - 5}" r="${r}" fill="#FF2E93" opacity="0.7"/>
        <!-- Main sun disc -->
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="${sunBodyFill}" stroke="#2A1138" stroke-width="4"/>
        <circle cx="${cx}" cy="${cy}" r="${r * 0.89}" fill="url(#halftone-pink)" opacity="0.22"/>
        ${faceSvg}
      </g>`;
  }

  /* Expressive Moon with a face at night */
  function renderMoon({ cx, cy, r, kind }) {
    const sleepy = kind === 'clear' || kind === 'partly';
    return `
      <g class="sky-celestial sky-moon" aria-hidden="true">
        <circle cx="${cx}" cy="${cy}" r="${r * 1.48}" fill="#1B4DFF" opacity="0.22"/>
        <circle cx="${cx}" cy="${cy}" r="${r * 1.25}" fill="url(#halftone-lime)" opacity="0.26"/>
        <!-- Off-register pink crescent -->
        <circle cx="${cx + 9}" cy="${cy + 6}" r="${r}" fill="#FF2E93" opacity="0.8"/>
        <!-- Main moon body -->
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="#F6EED9" stroke="#180923" stroke-width="4"/>
        <circle cx="${cx}" cy="${cy}" r="${r * 0.9}" fill="url(#halftone-plum)" opacity="0.16"/>
        <!-- Cut-paper craters -->
        <circle cx="${cx - r * 0.45}" cy="${cy - r * 0.42}" r="${r * 0.14}" fill="#C9BCE0" opacity="0.7"/>
        <circle cx="${cx + r * 0.48}" cy="${cy + r * 0.34}" r="${r * 0.18}" fill="#C9BCE0" opacity="0.6"/>
        <circle cx="${cx + r * 0.42}" cy="${cy - r * 0.45}" r="${r * 0.08}" fill="#C9BCE0" opacity="0.65"/>
        <!-- Expressive sleepy moon face -->
        <g transform="translate(${cx - 2},${cy + 4}) rotate(-8)">
          ${sleepy
            ? `<path d="M${-r * 0.40},${-r * 0.04} Q${-r * 0.24},${r * 0.12} ${-r * 0.10},${-r * 0.04}" fill="none" stroke="#2A1138" stroke-width="4" stroke-linecap="round"/>
               <path d="M${r * 0.12},${-r * 0.04} Q${r * 0.28},${r * 0.12} ${r * 0.42},${-r * 0.04}" fill="none" stroke="#2A1138" stroke-width="4" stroke-linecap="round"/>`
            : `<circle cx="${-r * 0.26}" cy="${-r * 0.05}" r="${r * 0.09}" fill="#2A1138"/>
               <circle cx="${r * 0.26}" cy="${-r * 0.05}" r="${r * 0.09}" fill="#2A1138"/>`
          }
          <ellipse cx="${-r * 0.44}" cy="${r * 0.18}" rx="${r * 0.14}" ry="${r * 0.09}" fill="#FF2E93" opacity="0.58"/>
          <ellipse cx="${r * 0.44}" cy="${r * 0.18}" rx="${r * 0.14}" ry="${r * 0.09}" fill="#FF2E93" opacity="0.58"/>
          <path d="M${-r * 0.18},${r * 0.28} Q${r * 0.02},${r * 0.46} ${r * 0.22},${r * 0.25}" fill="none" stroke="#2A1138" stroke-width="4" stroke-linecap="round"/>
        </g>
        <!-- Lime night-doodle stars clinging around -->
        ${sparkle(cx - r * 1.18, cy - r * 0.72, 18, '#C6F135', 14)}
        ${sparkle(cx + r * 1.24, cy - r * 0.45, 13, '#FF2E93', -12)}
        ${sparkle(cx + r * 0.96, cy + r * 1.05, 15, '#FFD23F', 22)}
      </g>`;
  }

  /* Main Living Sky SVG Scene */
  function renderSkyScene({
    wmoCode = 0,
    isDay = true,
    phase = 'morning',
    cloudCover = 20,
    windSpeed = 10,
    uv = 0,
    aqi = null,
    hourProgress = 0.5, // 0..1 across day or night arc
    compact = false,    // lighter particle count on phones for 60fps
  }) {
    const info = getWmoInfo(wmoCode);
    const W = 1200;
    const H = 620;
    const isNight = phase === 'night' || !isDay;
    const rng = mulberry32(101 + wmoCode * 7);

    // Sunburst editorial backdrop behind celestial body
    const arcX = Math.max(180, Math.min(980, 160 + hourProgress * 820));
    const arcY = 235 - Math.sin(hourProgress * Math.PI) * 115;

    let bgBurst = '';
    if (!isNight) {
      for (let i = 0; i < 12; i++) {
        const ang1 = (i / 12) * Math.PI * 2;
        const ang2 = ang1 + Math.PI / 18;
        const R = 900;
        const x1 = arcX + Math.cos(ang1) * R;
        const y1 = arcY + Math.sin(ang1) * R;
        const x2 = arcX + Math.cos(ang2) * R;
        const y2 = arcY + Math.sin(ang2) * R;
        bgBurst += `<polygon points="${arcX.toFixed(0)},${arcY.toFixed(0)} ${x1.toFixed(0)},${y1.toFixed(0)} ${x2.toFixed(0)},${y2.toFixed(0)}" fill="${phase === 'dusk' ? '#FF2E93' : '#FF6B2B'}" opacity="${phase === 'morning' ? '0.09' : '0.11'}" />`;
      }
    }

    // Stars at night / dawn / dusk
    let stars = '';
    if (isNight || phase === 'dawn' || phase === 'dusk') {
      const count = isNight ? (compact ? 16 : 26) : (compact ? 6 : 9);
      for (let i = 0; i < count; i++) {
        const sx = 40 + rng() * (W - 80);
        const sy = 24 + rng() * 340;
        const sr = 3 + rng() * 9;
        const col = i % 4 === 0 ? '#C6F135' : i % 4 === 1 ? '#FF2E93' : i % 4 === 2 ? '#FF6B2B' : '#FFF8EB';
        stars += i % 3 === 0
          ? sparkle(sx, sy, sr * 1.4, col, Math.floor(rng() * 45))
          : `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${(sr * 0.45).toFixed(1)}" fill="${col}" opacity="${(0.55 + rng() * 0.45).toFixed(2)}"/>`;
      }
    }

    // Celestial body
    const mood = (info.kind === 'storm' || info.kind === 'heavy-rain' || (aqi !== null && aqi >= 151))
      ? 'grumpy'
      : uv >= 7
      ? 'sunglasses'
      : 'happy';
    const celestial = isNight
      ? renderMoon({ cx: arcX, cy: arcY, r: 70, kind: info.kind })
      : renderSun({ cx: arcX, cy: arcY, r: 74, mood, phase, uv });

    // Torn newsprint clouds scaled by real cloud cover & WMO code
    const minCloudsByKind = {
      clear: 0,
      partly: 2,
      cloudy: 4,
      fog: 3,
      drizzle: 3,
      rain: 4,
      'heavy-rain': 5,
      sleet: 4,
      snow: 4,
      storm: 5,
    };
    const maxClouds = compact ? 3 : 5;
    const desiredClouds = Math.min(
      maxClouds,
      Math.max(
        minCloudsByKind[info.kind] ?? 1,
        Math.round((cloudCover / 100) * 5)
      )
    );
    const cloudConfigs = [
      { cx: 240, cy: 170, w: 320, h: 135, seed: 11, cls: 'drift-slow', tint: '#FF6B2B' },
      { cx: 920, cy: 195, w: 360, h: 150, seed: 23, cls: 'drift-med', tint: '#1B4DFF' },
      { cx: 560, cy: 120, w: 300, h: 120, seed: 37, cls: 'drift-fast', tint: '#FF2E93' },
      { cx: 1080, cy: 310, w: 280, h: 115, seed: 51, cls: 'drift-slow', tint: '#C6F135' },
      { cx: 130, cy: 305, w: 270, h: 112, seed: 67, cls: 'drift-med', tint: '#1B4DFF' },
    ];
    const windSpeedFactor = Math.max(0.55, Math.min(2.4, 20 / Math.max(windSpeed, 6)));
    let clouds = '';
    for (let i = 0; i < desiredClouds; i++) {
      const c = cloudConfigs[i];
      const p = tornCloudPath(c.cx, c.cy, c.w, c.h, c.seed);
      const isDark = info.kind === 'storm' || info.kind === 'heavy-rain';
      const baseFill = isDark ? '#CFC5B8' : isNight ? '#EAE1D2' : '#F6F0E3';
      const newsOpacity = isDark ? 0.62 : 0.45;
      clouds += `
        <g class="sky-cloud ${c.cls}" style="--drift-dur:${(22 + i * 7) * windSpeedFactor}s;">
          <path d="${p}" transform="translate(10,9)" fill="${c.tint}" opacity="${isNight ? '0.68' : '0.82'}"/>
          <path d="${p}" fill="${baseFill}" stroke="#2A1138" stroke-width="3.2" stroke-linejoin="round"/>
          <path d="${p}" fill="url(#newsprint-pattern)" opacity="${newsOpacity}"/>
          <path d="${p}" fill="none" stroke="#2A1138" stroke-width="1.3" stroke-dasharray="10 7" transform="scale(0.95)" style="transform-origin:${c.cx}px ${c.cy}px;" opacity="0.45"/>
        </g>`;
    }

    // Fog / Haze torn tape ribbons
    let fogStrips = '';
    if (info.kind === 'fog' || (aqi !== null && aqi >= 151)) {
      const isSmog = aqi !== null && aqi >= 151 && info.kind !== 'fog';
      const col = isSmog ? '#695368' : '#E8E0D4';
      const strips = [
        { x: -30, y: 270, w: 680, h: 42, r: -1.8 },
        { x: 420, y: 345, w: 820, h: 46, r: 1.4 },
        { x: 100, y: 425, w: 940, h: 38, r: -0.9 },
      ];
      fogStrips = strips
        .map(
          (s, idx) =>
            `<rect class="fog-strip" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="4" transform="rotate(${s.r} ${s.x + s.w / 2} ${s.y})" fill="${col}" opacity="${isSmog ? 0.24 : 0.48}" stroke="#2A1138" stroke-width="1.5" stroke-dasharray="14 9" style="--fog-delay:${idx * -2}s;"/>`
        )
        .join('');
    }

    // Rain as inky brush strokes (fewer particles on phones for silky 60fps)
    let rain = '';
    if (['drizzle', 'rain', 'heavy-rain', 'storm', 'sleet'].includes(info.kind)) {
      const isHeavy = info.kind === 'heavy-rain' || info.kind === 'storm';
      const count = compact
        ? (isHeavy ? 18 : info.kind === 'drizzle' ? 10 : 14)
        : (isHeavy ? 36 : info.kind === 'drizzle' ? 15 : 24);
      const strokeColors = isNight
        ? ['#C6F135', '#FF2E93', '#7AA2FF', '#F6F0E3']
        : ['#1B4DFF', '#2A1138', '#FF2E93', '#1B4DFF'];
      let strokes = '';
      for (let i = 0; i < count; i++) {
        const x = -60 + rng() * (W + 140);
        const y = -80 + rng() * (H + 60);
        const len = 48 + rng() * 88;
        const w = 3.2 + rng() * 5.2;
        const col = strokeColors[i % strokeColors.length];
        const delay = (rng() * 1.4).toFixed(2);
        const dur = (info.kind === 'drizzle' ? 1.55 : 0.85 + rng() * 0.45).toFixed(2);
        strokes += `<path class="rain-stroke" style="--rain-delay:-${delay}s;--rain-dur:${dur}s;" d="M${x.toFixed(1)},${y.toFixed(1)} Q${(x - len * 0.14).toFixed(1)},${(y + len * 0.5).toFixed(1)} ${(x - len * 0.34).toFixed(1)},${(y + len).toFixed(1)} L${(x - len * 0.34 + w * 0.7).toFixed(1)},${(y + len + 4).toFixed(1)} Q${(x - len * 0.08 + w).toFixed(1)},${(y + len * 0.45).toFixed(1)} ${(x + w * 0.4).toFixed(1)},${y.toFixed(1)} Z" fill="${col}" opacity="0.82"/>`;
        if (!compact && i % 5 === 0) {
          strokes += `<circle cx="${(x - len * 0.38).toFixed(1)}" cy="${(y + len + 10).toFixed(1)}" r="${(2.5 + rng() * 3).toFixed(1)}" fill="${col}" opacity="0.55"/>`;
        }
      }
      rain = `<g class="sky-rain" aria-hidden="true">${strokes}</g>`;
    }

    // Snow as cut-paper confetti & hand-drawn asterisks
    // Outer <g transform="translate(fx,fy)"> avoids CSS @keyframes overwriting inline position!
    let snow = '';
    if (info.kind === 'snow' || info.kind === 'sleet') {
      const snowCount = compact ? 14 : 26;
      let flakes = '';
      for (let i = 0; i < snowCount; i++) {
        const fx = 24 + rng() * (W - 48);
        const fy = 18 + rng() * (H - 48);
        const sz = 6 + rng() * 11;
        const dur = (3.4 + rng() * 3.2).toFixed(2);
        const delay = (rng() * 3).toFixed(2);
        const rot = Math.floor(rng() * 60);
        const fill = i % 3 === 0 ? '#FFFDF7' : i % 3 === 1 ? '#C6F135' : '#96E6FF';
        if (i % 2 === 0) {
          flakes += `<g transform="translate(${fx.toFixed(1)},${fy.toFixed(1)}) rotate(${rot})">
            <g class="snow-flake" style="--snow-dur:${dur}s;--snow-delay:-${delay}s;">
              <line x1="${-sz}" y1="0" x2="${sz}" y2="0" stroke="${fill}" stroke-width="3" stroke-linecap="round"/>
              <line x1="0" y1="${-sz}" x2="0" y2="${sz}" stroke="${fill}" stroke-width="3" stroke-linecap="round"/>
              <line x1="${(-sz * 0.65).toFixed(1)}" y1="${(-sz * 0.65).toFixed(1)}" x2="${(sz * 0.65).toFixed(1)}" y2="${(sz * 0.65).toFixed(1)}" stroke="#2A1138" stroke-width="1.6" stroke-linecap="round"/>
              <line x1="${(sz * 0.65).toFixed(1)}" y1="${(-sz * 0.65).toFixed(1)}" x2="${(-sz * 0.65).toFixed(1)}" y2="${(sz * 0.65).toFixed(1)}" stroke="#2A1138" stroke-width="1.6" stroke-linecap="round"/>
            </g>
          </g>`;
        } else {
          flakes += `<g transform="translate(${fx.toFixed(1)},${fy.toFixed(1)})">
            <polygon class="snow-flake" style="--snow-dur:${dur}s;--snow-delay:-${delay}s;" points="0,${(-sz * 0.7).toFixed(1)} ${(sz * 0.8).toFixed(1)},${(-sz * 0.1).toFixed(1)} ${(sz * 0.35).toFixed(1)},${(sz * 0.75).toFixed(1)} ${(-sz * 0.65).toFixed(1)},${(sz * 0.45).toFixed(1)}" fill="${fill}" stroke="#2A1138" stroke-width="1.6"/>
          </g>`;
        }
      }
      snow = `<g class="sky-snow" aria-hidden="true">${flakes}</g>`;
    }

    // Lightning that literally RIPS the page open!
    let lightningRip = '';
    if (info.kind === 'storm') {
      lightningRip = `
        <g class="sky-lightning-rip" aria-hidden="true">
          <!-- Torn dark lip shadow behind rip -->
          <path d="M645,-10 L590,110 L655,155 L575,275 L640,320 L555,465 L610,500 L548,635 L620,635 L682,482 L618,438 L704,295 L638,248 L715,126 L652,92 L695,-10 Z" fill="#2A1138"/>
          <!-- Raw ripped core exposed in electric lime/white -->
          <path d="M658,-10 L608,108 L669,150 L593,270 L654,312 L572,460 L622,492 L565,635 L603,635 L664,485 L602,442 L687,298 L622,253 L698,132 L636,95 L680,-10 Z" fill="#C6F135"/>
          <!-- Center electric hot core -->
          <path d="M666,-10 L624,106 L678,148 L609,268 L663,308 L586,456 L632,488 L580,635 L589,635 L647,488 L588,445 L671,301 L610,256 L682,135 L623,98 L671,-10 Z" fill="#FFFDF7"/>
          <!-- Electric pink sparks jumping off the tear -->
          <path d="M598,185 L555,165 M700,220 L748,200 M578,380 L535,392 M672,385 L716,404" stroke="#FF2E93" stroke-width="5" stroke-linecap="round"/>
          ${sparkle(548, 160, 14, '#FF2E93', 20)}
          ${sparkle(752, 198, 12, '#FFD23F', -15)}
          ${sparkle(530, 398, 11, '#1B4DFF', 10)}
        </g>`;
    }

    // Playful editorial margin doodles (hand-drawn loops & arrows)
    const doodles = `
      <g class="sky-doodles" opacity="0.52" aria-hidden="true">
        <path d="M44,530 Q90,480 128,530 T205,522" fill="none" stroke="${isNight ? '#C6F135' : '#2A1138'}" stroke-width="3" stroke-linecap="round" stroke-dasharray="6 8"/>
        <circle cx="1140" cy="88" r="18" fill="none" stroke="${isNight ? '#FF2E93' : '#1B4DFF'}" stroke-width="3.5" stroke-dasharray="9 6"/>
        <path d="M1070,515 L1120,492 L1112,535 Z" fill="none" stroke="${isNight ? '#C6F135' : '#FF2E93'}" stroke-width="3" stroke-linejoin="round"/>
      </g>`;

    return `
      <svg class="sky-scene-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        ${bgBurst}
        ${stars}
        ${celestial}
        ${clouds}
        ${fogStrips}
        ${doodles}
        ${rain}
        ${snow}
        ${lightningRip}
      </svg>`;
  }

  /* Bespoke SVG decorations attached directly around/below the Hero Temperature numeral */
  function renderTempDecor(morph) {
    if (morph === 'melt') {
      return `
        <svg class="temp-decor temp-decor-melt" viewBox="0 0 380 86" preserveAspectRatio="none" aria-hidden="true">
          <path d="M28,0 Q34,38 22,52 Q12,64 26,68 Q42,64 36,44 Q34,26 48,0 Z" fill="currentColor"/>
          <path d="M88,0 Q94,24 84,34 Q74,44 88,47 Q100,44 96,26 Q94,14 106,0 Z" fill="#FF6B2B"/>
          <path d="M162,0 Q168,48 156,70 Q146,84 164,84 Q182,82 174,56 Q168,30 184,0 Z" fill="currentColor"/>
          <path d="M250,0 Q258,30 246,44 Q238,54 252,58 Q266,54 260,34 Q256,16 270,0 Z" fill="#FF2E93"/>
          <path d="M316,0 Q320,26 310,36 Q302,44 316,46 Q328,44 324,26 Q322,12 334,0 Z" fill="currentColor"/>
          <circle cx="164" cy="80" r="6" fill="#C6F135" opacity="0.65"/>
        </svg>`;
    }
    if (morph === 'drip') {
      return `
        <svg class="temp-decor temp-decor-drip" viewBox="0 0 380 96" preserveAspectRatio="none" aria-hidden="true">
          <path class="ink-drip d1" d="M40,0 L40,42 C40,60 22,68 38,84 C54,68 48,54 50,0 Z" fill="#1B4DFF" stroke="#2A1138" stroke-width="2.5"/>
          <path class="ink-drip d2" d="M128,0 L128,28 C128,42 114,48 128,60 C142,48 136,36 138,0 Z" fill="#2A1138"/>
          <path class="ink-drip d3" d="M210,0 L210,50 C210,70 192,76 208,94 C224,76 218,62 222,0 Z" fill="#FF2E93" stroke="#2A1138" stroke-width="2.5"/>
          <path class="ink-drip d4" d="M300,0 L300,32 C300,46 286,52 300,66 C314,52 308,40 310,0 Z" fill="#1B4DFF" stroke="#2A1138" stroke-width="2.2"/>
        </svg>`;
    }
    if (morph === 'shiver') {
      return `
        <svg class="temp-decor temp-decor-shiver" viewBox="0 0 380 76" preserveAspectRatio="none" aria-hidden="true">
          <polygon points="18,0 32,48 44,0" fill="#B6ECFF" stroke="#2A1138" stroke-width="2.6" stroke-linejoin="round"/>
          <polygon points="74,0 82,28 92,0" fill="#FFFDF7" stroke="#2A1138" stroke-width="2.2" stroke-linejoin="round"/>
          <polygon points="144,0 162,64 176,0" fill="#9EE6FF" stroke="#2A1138" stroke-width="2.6" stroke-linejoin="round"/>
          <polygon points="222,0 232,38 242,0" fill="#FFFDF7" stroke="#2A1138" stroke-width="2.4" stroke-linejoin="round"/>
          <polygon points="282,0 298,54 312,0" fill="#B6ECFF" stroke="#2A1138" stroke-width="2.6" stroke-linejoin="round"/>
          <polygon points="338,0 346,24 356,0" fill="#C6F135" stroke="#2A1138" stroke-width="2.2" stroke-linejoin="round"/>
        </svg>`;
    }
    if (morph === 'storm') {
      return `
        <svg class="temp-decor temp-decor-storm" viewBox="0 0 380 80" preserveAspectRatio="none" aria-hidden="true">
          <path d="M58,2 L32,36 L54,34 L28,74 L74,28 L52,30 L74,2 Z" fill="#C6F135" stroke="#2A1138" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M294,4 L274,34 L292,32 L272,68 L314,26 L296,28 L312,4 Z" fill="#FF2E93" stroke="#2A1138" stroke-width="2.6" stroke-linejoin="round"/>
        </svg>`;
    }
    if (morph === 'breeze') {
      return `
        <svg class="temp-decor temp-decor-breeze" viewBox="0 0 380 54" preserveAspectRatio="none" aria-hidden="true">
          <path d="M12,18 Q90,2 170,18 T300,14 C324,10 330,28 310,32" fill="none" stroke="#1B4DFF" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M48,38 Q128,28 210,38 T340,36" fill="none" stroke="#FF2E93" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="18 10"/>
        </svg>`;
    }
    return '';
  }

  /* US AQI Creature — cheerful in clean air, grumpy/smudgy/coughing as pollution climbs */
  function getAqiBand(usAqi) {
    if (usAqi === null || usAqi === undefined || Number.isNaN(Number(usAqi))) {
      return {
        key: 'unknown',
        label: 'Unavailable',
        short: 'NO DATA',
        color: '#CFC5B8',
        ink: '#2A1138',
        quip: "The air gremlin couldn't reach the sensor for this hour.",
        idx: -1,
      };
    }
    const v = Math.round(usAqi);
    if (v <= 50) {
      return {
        key: 'good',
        label: 'Good',
        short: 'FRESH',
        color: '#C6F135',
        ink: '#2A1138',
        quip: 'Crispy, sparkling, chew-it-for-fun clean air!',
        idx: 0,
      };
    }
    if (v <= 100) {
      return {
        key: 'moderate',
        label: 'Moderate',
        short: 'MOSTLY OK',
        color: '#FFD23F',
        ink: '#2A1138',
        quip: 'Pretty decent breeze — just a tiny side-eye of dust.',
        idx: 1,
      };
    }
    if (v <= 150) {
      return {
        key: 'sensitive',
        label: 'Sensitive Groups',
        short: 'GRUMPY',
        color: '#FF6B2B',
        ink: '#2A1138',
        quip: 'Getting hazy & cranky. Sensitive lungs, take it easy.',
        idx: 2,
      };
    }
    if (v <= 200) {
      return {
        key: 'unhealthy',
        label: 'Unhealthy',
        short: 'COUGHING',
        color: '#FF2E93',
        ink: '#FFF8EB',
        quip: 'Smudgy soup alert! Grab a mask before heading out.',
        idx: 3,
      };
    }
    if (v <= 300) {
      return {
        key: 'very-unhealthy',
        label: 'Very Unhealthy',
        short: 'HACKING',
        color: '#7A286B',
        ink: '#FFF8EB',
        quip: 'Major grime fest. Stay indoors & close the cracks.',
        idx: 4,
      };
    }
    return {
      key: 'hazardous',
      label: 'Hazardous',
      short: 'SMOGGED',
      color: '#2A1138',
      ink: '#C6F135',
      quip: 'Full gremlin meltdown. Indoor hangout strictly recommended.',
      idx: 5,
    };
  }

  function renderAqiCreature(usAqi) {
    const band = getAqiBand(usAqi);
    const W = 240;
    const H = 220;

    if (band.key === 'unknown') {
      return `
        <svg class="aqi-creature-svg is-unknown" viewBox="0 0 ${W} ${H}" aria-hidden="true">
          <path d="M55,155 Q42,102 72,68 Q112,34 162,62 Q198,95 184,152 Q170,185 120,185 Q72,185 55,155 Z" fill="#EFE6D0" stroke="#2A1138" stroke-width="4" stroke-dasharray="10 7"/>
          <text x="120" y="132" text-anchor="middle" font-family="Syne, sans-serif" font-weight="800" font-size="68" fill="#2A1138">?</text>
          <text x="120" y="164" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-weight="800" font-size="13" fill="#2A1138">NO SIGNAL</text>
        </svg>`;
    }

    if (band.idx === 0) {
      // Cheerful clean-air bouncy leaf-hat creature!
      return `
        <svg class="aqi-creature-svg mood-good" viewBox="0 0 ${W} ${H}" aria-hidden="true">
          <!-- Off-register print shadow -->
          <path d="M54,156 Q44,104 76,68 Q122,38 168,66 Q200,104 186,158 Q174,188 122,190 Q70,192 54,156 Z" transform="translate(8,7)" fill="#1B4DFF" opacity="0.72"/>
          <g class="creature-bob">
            <!-- Happy waving arms -->
            <path d="M58,128 Q26,104 34,76" fill="none" stroke="#2A1138" stroke-width="8" stroke-linecap="round"/>
            <path d="M182,126 Q212,100 202,72" fill="none" stroke="#2A1138" stroke-width="8" stroke-linecap="round"/>
            <!-- Feet -->
            <ellipse cx="94" cy="192" rx="18" ry="9" fill="#FF2E93" stroke="#2A1138" stroke-width="3.5"/>
            <ellipse cx="148" cy="192" rx="18" ry="9" fill="#FF2E93" stroke="#2A1138" stroke-width="3.5"/>
            <!-- Main blob body -->
            <path d="M54,156 Q44,104 76,68 Q122,38 168,66 Q200,104 186,158 Q174,188 122,190 Q70,192 54,156 Z" fill="#C6F135" stroke="#2A1138" stroke-width="4.2" stroke-linejoin="round"/>
            <path d="M62,148 Q56,112 80,82 Q118,54 156,78" fill="none" stroke="#FFFDF7" stroke-width="5" stroke-linecap="round" opacity="0.7"/>
            <!-- Leaf sprout on head -->
            <path d="M118,50 Q116,24 102,16" fill="none" stroke="#2A1138" stroke-width="4" stroke-linecap="round"/>
            <path d="M116,38 Q138,10 158,28 Q140,48 116,38 Z" fill="#1B4DFF" stroke="#2A1138" stroke-width="3"/>
            <path d="M114,34 Q90,12 78,30 Q94,48 114,34 Z" fill="#FF6B2B" stroke="#2A1138" stroke-width="3"/>
            <!-- Joyful eyes & cheeks -->
            <ellipse cx="98" cy="112" rx="9" ry="13" fill="#2A1138"/>
            <circle cx="95" cy="107" r="3.6" fill="#FFF"/>
            <ellipse cx="142" cy="112" rx="9" ry="13" fill="#2A1138"/>
            <circle cx="139" cy="107" r="3.6" fill="#FFF"/>
            <ellipse cx="78" cy="132" rx="14" ry="8" fill="#FF2E93" opacity="0.72"/>
            <ellipse cx="162" cy="132" rx="14" ry="8" fill="#FF2E93" opacity="0.72"/>
            <path d="M96,136 Q120,164 146,134" fill="#FF2E93" stroke="#2A1138" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
          ${sparkle(36, 44, 16, '#FF2E93', 18)}
          ${sparkle(204, 42, 14, '#FFD23F', -14)}
          ${sparkle(194, 152, 10, '#1B4DFF', 28)}
        </svg>`;
    }

    if (band.idx === 1) {
      // Moderate: chill but slightly suspicious side-eye
      return `
        <svg class="aqi-creature-svg mood-moderate" viewBox="0 0 ${W} ${H}" aria-hidden="true">
          <path d="M56,158 Q46,104 82,70 Q126,44 170,74 Q202,108 184,158 Q172,188 122,188 Q74,188 56,158 Z" transform="translate(8,7)" fill="#FF6B2B" opacity="0.68"/>
          <g class="creature-bob-slow">
            <path d="M62,138 Q36,132 38,154" fill="none" stroke="#2A1138" stroke-width="7.5" stroke-linecap="round"/>
            <path d="M180,136 Q204,132 204,154" fill="none" stroke="#2A1138" stroke-width="7.5" stroke-linecap="round"/>
            <ellipse cx="96" cy="190" rx="17" ry="8" fill="#1B4DFF" stroke="#2A1138" stroke-width="3.5"/>
            <ellipse cx="146" cy="190" rx="17" ry="8" fill="#1B4DFF" stroke="#2A1138" stroke-width="3.5"/>
            <path d="M56,158 Q46,104 82,70 Q126,44 170,74 Q202,108 184,158 Q172,188 122,188 Q74,188 56,158 Z" fill="#FFD23F" stroke="#2A1138" stroke-width="4.2" stroke-linejoin="round"/>
            <path d="M56,158 Q46,104 82,70 Q126,44 170,74 Q202,108 184,158 Q172,188 122,188 Q74,188 56,158 Z" fill="url(#halftone-plum)" opacity="0.08"/>
            <path d="M120,56 Q128,36 144,32" fill="none" stroke="#2A1138" stroke-width="4" stroke-linecap="round"/>
            <ellipse cx="150" cy="28" rx="12" ry="7" fill="#C6F135" stroke="#2A1138" stroke-width="2.5" transform="rotate(-24 150 28)"/>
            <!-- Side-eye expression -->
            <line x1="84" y1="98" x2="108" y2="102" stroke="#2A1138" stroke-width="4" stroke-linecap="round"/>
            <line x1="132" y1="96" x2="156" y2="90" stroke="#2A1138" stroke-width="4" stroke-linecap="round"/>
            <circle cx="102" cy="116" r="8" fill="#2A1138"/>
            <circle cx="146" cy="116" r="8" fill="#2A1138"/>
            <ellipse cx="78" cy="134" rx="11" ry="6" fill="#FF6B2B" opacity="0.65"/>
            <ellipse cx="162" cy="134" rx="11" ry="6" fill="#FF6B2B" opacity="0.65"/>
            <path d="M98,144 Q122,150 144,136" fill="none" stroke="#2A1138" stroke-width="4.2" stroke-linecap="round"/>
          </g>
          <!-- A couple tiny dust specks -->
          <circle cx="42" cy="70" r="5" fill="#9E8D8A" opacity="0.75"/>
          <circle cx="198" cy="64" r="7" fill="#9E8D8A" opacity="0.65"/>
          <circle cx="208" cy="88" r="3.5" fill="#2A1138" opacity="0.5"/>
        </svg>`;
    }

    if (band.idx === 2) {
      // Sensitive Groups: grumpy, smudgy halftone cheeks, crinkled brows
      return `
        <svg class="aqi-creature-svg mood-grumpy" viewBox="0 0 ${W} ${H}" aria-hidden="true">
          <!-- Smudge halo -->
          <ellipse cx="122" cy="126" rx="88" ry="74" fill="#6F5B69" opacity="0.22"/>
          <path d="M52,154 Q40,104 72,72 Q122,42 172,74 Q204,108 186,158 Q170,188 122,188 Q74,190 52,154 Z" transform="translate(8,7)" fill="#2A1138" opacity="0.7"/>
          <g class="creature-bob-slow">
            <path d="M58,140 Q32,126 30,148" fill="none" stroke="#2A1138" stroke-width="8" stroke-linecap="round"/>
            <path d="M180,136 Q196,120 186,144" fill="none" stroke="#2A1138" stroke-width="8" stroke-linecap="round"/>
            <ellipse cx="94" cy="190" rx="18" ry="9" fill="#2A1138"/>
            <ellipse cx="148" cy="190" rx="18" ry="9" fill="#2A1138"/>
            <path d="M52,154 Q40,104 72,72 Q122,42 172,74 Q204,108 186,158 Q170,188 122,188 Q74,190 52,154 Z" fill="#FF6B2B" stroke="#2A1138" stroke-width="4.2"/>
            <path d="M52,154 Q40,104 72,72 Q122,42 172,74 Q204,108 186,158 Q170,188 122,188 Q74,190 52,154 Z" fill="url(#halftone-plum)" opacity="0.24"/>
            <!-- Smudge patches -->
            <ellipse cx="82" cy="84" rx="18" ry="11" fill="#4E3B4A" opacity="0.35"/>
            <ellipse cx="164" cy="144" rx="22" ry="13" fill="#4E3B4A" opacity="0.35"/>
            <!-- Grumpy furrowed brows -->
            <path d="M78,98 L110,112" stroke="#2A1138" stroke-width="5.5" stroke-linecap="round"/>
            <path d="M164,98 L132,112" stroke="#2A1138" stroke-width="5.5" stroke-linecap="round"/>
            <ellipse cx="96" cy="122" rx="8" ry="7" fill="#2A1138"/>
            <ellipse cx="146" cy="122" rx="8" ry="7" fill="#2A1138"/>
            <!-- Wavy grumpy mouth -->
            <path d="M90,154 Q105,140 120,152 Q135,162 150,146" fill="none" stroke="#2A1138" stroke-width="4.5" stroke-linecap="round"/>
            <!-- Irritated comic tick mark -->
            <path d="M174,56 L186,42 M186,58 L198,52 M172,42 L176,30" stroke="#FF2E93" stroke-width="4" stroke-linecap="round"/>
          </g>
          <!-- Hazy floating puff -->
          <circle cx="38" cy="74" r="11" fill="#8C7680" opacity="0.55"/>
          <circle cx="52" cy="64" r="7" fill="#8C7680" opacity="0.5"/>
          <circle cx="204" cy="96" r="8" fill="#6F5B69" opacity="0.55"/>
        </svg>`;
    }

    // Unhealthy / Very Unhealthy / Hazardous: smudgy, coughing puff clouds!
    const severe = band.idx >= 4;
    const bodyFill = band.idx === 5 ? '#3C2A3E' : band.idx === 4 ? '#5D405C' : '#7D6575';
    const eyeCol = severe ? '#C6F135' : '#FFF8EB';
    return `
      <svg class="aqi-creature-svg mood-cough ${severe ? 'is-severe' : ''}" viewBox="0 0 ${W} ${H}" aria-hidden="true">
        <!-- Swirling grime cloud behind -->
        <circle cx="54" cy="122" r="34" fill="#4A3646" opacity="0.34"/>
        <circle cx="188" cy="116" r="38" fill="#4A3646" opacity="0.34"/>
        <circle cx="118" cy="64" r="32" fill="#4A3646" opacity="0.28"/>
        <g class="creature-cough">
          <!-- Ragged smudged blob body -->
          <path d="M46,154 L36,126 L54,96 L48,74 L84,60 L118,46 L156,62 L188,72 L184,104 L198,132 L182,162 L154,186 L116,192 L72,184 Z" transform="translate(8,6)" fill="#FF2E93" opacity="0.72"/>
          <path d="M46,154 L36,126 L54,96 L48,74 L84,60 L118,46 L156,62 L188,72 L184,104 L198,132 L182,162 L154,186 L116,192 L72,184 Z" fill="${bodyFill}" stroke="#190922" stroke-width="4.2" stroke-linejoin="round"/>
          <path d="M46,154 L36,126 L54,96 L48,74 L84,60 L118,46 L156,62 L188,72 L184,104 L198,132 L182,162 L154,186 L116,192 L72,184 Z" fill="url(#halftone-plum)" opacity="0.4"/>
          <!-- Smudge streaks -->
          <path d="M64,92 L92,84 M152,158 L176,144 M68,154 L88,166" stroke="#1F1222" stroke-width="6" stroke-linecap="round" opacity="0.45"/>
          <!-- Tired / X / dizzy eyes -->
          ${severe
            ? `<path d="M84,104 L106,126 M106,104 L84,126" stroke="${eyeCol}" stroke-width="5" stroke-linecap="round"/>
               <path d="M136,104 L158,126 M158,104 L136,126" stroke="${eyeCol}" stroke-width="5" stroke-linecap="round"/>`
            : `<path d="M80,104 L108,116 L80,126" fill="none" stroke="${eyeCol}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
               <path d="M160,104 L132,116 L160,126" fill="none" stroke="${eyeCol}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
          }
          <!-- Open coughing mouth -->
          <ellipse cx="122" cy="150" rx="18" ry="15" fill="#180923" stroke="#FF2E93" stroke-width="3.5"/>
          <path d="M112,158 Q122,148 132,158" fill="#FF2E93"/>
          <!-- Hand over mouth edge -->
          <ellipse cx="102" cy="156" rx="12" ry="9" fill="#4E3A4C" stroke="#180923" stroke-width="3" transform="rotate(-22 102 156)"/>
        </g>
        <!-- Animated coughing smog puffs -->
        <g class="cough-puff">
          <circle cx="164" cy="148" r="14" fill="#CFC5B8" stroke="#2A1138" stroke-width="2.5"/>
          <circle cx="188" cy="138" r="18" fill="#B6A8AC" stroke="#2A1138" stroke-width="2.5"/>
          <circle cx="212" cy="126" r="12" fill="#9E8D96" stroke="#2A1138" stroke-width="2.2"/>
          <text x="190" y="96" text-anchor="middle" font-family="Syne, sans-serif" font-weight="800" font-size="14" fill="#FF2E93" transform="rotate(-12 190 96)">COUGH!</text>
        </g>
        <!-- Grime dust specks -->
        <circle cx="30" cy="68" r="7" fill="#2A1138" opacity="0.6"/>
        <circle cx="54" cy="40" r="4" fill="#FF2E93" opacity="0.7"/>
        <circle cx="182" cy="40" r="6" fill="#2A1138" opacity="0.55"/>
        <path d="M22,102 Q30,90 42,102 T64,96" fill="none" stroke="#2A1138" stroke-width="2.5" stroke-linecap="round" opacity="0.5"/>
      </svg>`;
  }

  /* Compact bold hand-drawn weather icons for 24h ribbon & 7-day strip */
  function renderMiniWeatherIcon(wmoCode, isDay = true) {
    const info = getWmoInfo(wmoCode);
    const kind = info.kind;

    if (kind === 'clear') {
      if (!isDay) {
        return `<svg class="mini-icon" viewBox="0 0 40 40" aria-hidden="true">
          <path d="M25,8 A13,13 0 1,0 32,27 A10,10 0 1,1 25,8 Z" fill="#C6F135" stroke="#2A1138" stroke-width="2.5" stroke-linejoin="round"/>
          ${sparkle(28, 12, 4, '#FF2E93')}
        </svg>`;
      }
      return `<svg class="mini-icon" viewBox="0 0 40 40" aria-hidden="true">
        <g stroke="#2A1138" stroke-width="2.4" stroke-linecap="round">
          <line x1="20" y1="3" x2="20" y2="8"/><line x1="20" y1="32" x2="20" y2="37"/>
          <line x1="3" y1="20" x2="8" y2="20"/><line x1="32" y1="20" x2="37" y2="20"/>
          <line x1="8" y1="8" x2="11.5" y2="11.5"/><line x1="28.5" y1="28.5" x2="32" y2="32"/>
          <line x1="32" y1="8" x2="28.5" y2="11.5"/><line x1="11.5" y1="28.5" x2="8" y2="32"/>
        </g>
        <circle cx="20" cy="20" r="8.5" fill="#FF6B2B" stroke="#2A1138" stroke-width="2.5"/>
        <circle cx="17.5" cy="18.5" r="1.4" fill="#2A1138"/><circle cx="22.5" cy="18.5" r="1.4" fill="#2A1138"/>
        <path d="M17,22.5 Q20,25.5 23,22.5" fill="none" stroke="#2A1138" stroke-width="1.8" stroke-linecap="round"/>
      </svg>`;
    }

    if (kind === 'partly') {
      return `<svg class="mini-icon" viewBox="0 0 40 40" aria-hidden="true">
        ${isDay
          ? `<circle cx="14" cy="14" r="7.5" fill="#FFD23F" stroke="#2A1138" stroke-width="2.2"/>`
          : `<path d="M16,6 A8,8 0 1,0 22,19 A6,6 0 1,1 16,6 Z" fill="#C6F135" stroke="#2A1138" stroke-width="2"/>`
        }
        <path d="M10,29 L8,24 L13,20 L18,16 L25,18 L31,17 L34,24 L31,29 Z" fill="#F5EFE0" stroke="#2A1138" stroke-width="2.3" stroke-linejoin="round"/>
      </svg>`;
    }

    if (kind === 'cloudy' || kind === 'fog') {
      return `<svg class="mini-icon" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M7,27 L5,21 L12,16 L19,12 L27,15 L33,14 L36,21 L32,27 Z" fill="${kind === 'fog' ? '#D6CCC0' : '#E9E0CE'}" stroke="#2A1138" stroke-width="2.4" stroke-linejoin="round"/>
        ${kind === 'fog' ? `<line x1="7" y1="32" x2="31" y2="32" stroke="#2A1138" stroke-width="2.5" stroke-dasharray="5 3" stroke-linecap="round"/>` : `<path d="M11,23 L29,23" stroke="#1B4DFF" stroke-width="2" stroke-dasharray="4 3"/>`}
      </svg>`;
    }

    if (kind === 'drizzle' || kind === 'rain' || kind === 'heavy-rain') {
      const drops = kind === 'drizzle' ? 2 : kind === 'heavy-rain' ? 4 : 3;
      let dSvg = '';
      for (let i = 0; i < drops; i++) {
        const dx = 12 + i * (18 / drops);
        dSvg += `<line x1="${dx}" y1="26" x2="${dx - 4}" y2="${i % 2 === 0 ? 36 : 33}" stroke="${i % 2 === 0 ? '#1B4DFF' : '#FF2E93'}" stroke-width="2.8" stroke-linecap="round"/>`;
      }
      return `<svg class="mini-icon" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M7,23 L5,17 L12,12 L19,8 L27,11 L33,10 L35,17 L32,23 Z" fill="#C9C0B5" stroke="#2A1138" stroke-width="2.3" stroke-linejoin="round"/>
        ${dSvg}
      </svg>`;
    }

    if (kind === 'snow' || kind === 'sleet') {
      return `<svg class="mini-icon" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M7,22 L5,16 L12,11 L19,7 L27,10 L33,9 L35,16 L32,22 Z" fill="#EFE6D0" stroke="#2A1138" stroke-width="2.3" stroke-linejoin="round"/>
        <circle cx="12" cy="30" r="2.6" fill="#C6F135" stroke="#2A1138" stroke-width="1.5"/>
        <circle cx="21" cy="33" r="2.6" fill="#FFFFFF" stroke="#2A1138" stroke-width="1.5"/>
        <circle cx="29" cy="29" r="2.4" fill="#9EE6FF" stroke="#2A1138" stroke-width="1.5"/>
      </svg>`;
    }

    // Thunderstorm
    return `<svg class="mini-icon" viewBox="0 0 40 40" aria-hidden="true">
      <path d="M7,21 L5,15 L12,10 L19,6 L27,9 L33,8 L35,15 L32,21 Z" fill="#4E3B56" stroke="#2A1138" stroke-width="2.3" stroke-linejoin="round"/>
      <polygon points="22,19 14,29 20,29 16,38 28,25 22,25" fill="#C6F135" stroke="#2A1138" stroke-width="2" stroke-linejoin="round"/>
    </svg>`;
  }

  /* Custom front sticker screen-print artwork for the 5 peelable decals */
  function renderStickerArt(key) {
    const arts = {
      humidity: `<svg class="sticker-art" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M32,8 C32,8 12,30 12,42 C12,53 21,58 32,58 C43,58 52,53 52,42 C52,30 32,8 32,8 Z" fill="#1B4DFF" stroke="#2A1138" stroke-width="3.5" stroke-linejoin="round"/>
        <circle cx="25" cy="41" r="2.8" fill="#FFF"/>
        <circle cx="39" cy="41" r="2.8" fill="#FFF"/>
        <path d="M26,48 Q32,52 38,48" fill="none" stroke="#C6F135" stroke-width="3" stroke-linecap="round"/>
      </svg>`,
      wind: `<svg class="sticker-art" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M8,24 H40 C48,24 50,12 40,12 C34,12 32,16 33,19" fill="none" stroke="#2A1138" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M12,36 H50 C58,36 58,48 48,48 C43,48 40,45 41,42" fill="none" stroke="#FF2E93" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M6,48 H28" fill="none" stroke="#1B4DFF" stroke-width="4.5" stroke-linecap="round"/>
      </svg>`,
      uv: `<svg class="sticker-art" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="15" fill="#FF6B2B" stroke="#2A1138" stroke-width="3.5"/>
        <g stroke="#2A1138" stroke-width="3.8" stroke-linecap="round">
          <line x1="32" y1="6" x2="32" y2="12"/><line x1="32" y1="52" x2="32" y2="58"/>
          <line x1="6" y1="32" x2="12" y2="32"/><line x1="52" y1="32" x2="58" y2="32"/>
          <line x1="14" y1="14" x2="19" y2="19"/><line x1="45" y1="45" x2="50" y2="50"/>
          <line x1="50" y1="14" x2="45" y2="19"/><line x1="19" y1="45" x2="14" y2="50"/>
        </g>
        <path d="M24,29 L29,29 M35,29 L40,29" stroke="#2A1138" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M25,38 Q32,42 39,38" fill="none" stroke="#2A1138" stroke-width="3" stroke-linecap="round"/>
      </svg>`,
      pm25: `<svg class="sticker-art" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="22" cy="24" r="7" fill="#FF2E93" stroke="#2A1138" stroke-width="3"/>
        <circle cx="42" cy="20" r="5" fill="#C6F135" stroke="#2A1138" stroke-width="2.5"/>
        <circle cx="34" cy="40" r="9" fill="#2A1138"/>
        <circle cx="31" cy="38" r="2.2" fill="#FFF"/>
        <circle cx="48" cy="46" r="4" fill="#1B4DFF" stroke="#2A1138" stroke-width="2"/>
        <circle cx="15" cy="46" r="4.5" fill="#FF6B2B" stroke="#2A1138" stroke-width="2"/>
      </svg>`,
      pm10: `<svg class="sticker-art" viewBox="0 0 64 64" aria-hidden="true">
        <polygon points="16,18 32,12 40,26 24,34 12,28" fill="#FF6B2B" stroke="#2A1138" stroke-width="3" stroke-linejoin="round"/>
        <polygon points="36,34 52,30 56,46 42,54 30,46" fill="#C6F135" stroke="#2A1138" stroke-width="3" stroke-linejoin="round"/>
        <polygon points="14,42 26,38 28,52 16,56" fill="#1B4DFF" stroke="#2A1138" stroke-width="2.8" stroke-linejoin="round"/>
      </svg>`,
    };
    return arts[key] || '';
  }

  window.MoodSkyArt = {
    getWmoInfo,
    getAqiBand,
    renderSkyScene,
    renderTempDecor,
    renderAqiCreature,
    renderMiniWeatherIcon,
    renderStickerArt,
  };
})();
