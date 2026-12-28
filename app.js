/* Mood Sky — Live Open-Meteo Weather, Geocoding & AQI Controller */

(function () {
  'use strict';

  const STORAGE_KEY_CITY = 'moodsky.city.v1';
  const STORAGE_KEY_UNIT = 'moodsky.unit.v1';

  const DEFAULT_CITY = {
    name: 'New Delhi',
    admin1: 'Delhi',
    country: 'India',
    latitude: 28.6139,
    longitude: 77.2090,
  };

  const API_FORECAST = 'https://api.open-meteo.com/v1/forecast';
  const API_AQI = 'https://air-quality-api.open-meteo.com/v1/air-quality';
  const API_GEO = 'https://geocoding-api.open-meteo.com/v1/search';

  const Art = window.MoodSkyArt;

  const state = {
    city: loadSavedCity() || DEFAULT_CITY,
    unit: loadSavedUnit() || 'C',
    hours: [],        // next 24 aligned hourly objects
    daily: [],        // 7 daily objects
    timezone: 'UTC',
    fetchedAt: null,
    selectedHourIdx: 0,
    selectedDayIdx: 0,
    peeled: {
      humidity: false,
      wind: false,
      uv: false,
      pm25: false,
      pm10: false,
    },
    searchResults: [],
    activeSearchIdx: -1,
    isLoading: false,
    searchAbort: null,
    dataAbort: null,
    draggingRibbon: false,
    searchCache: new Map(),
    lastSkyKey: '',
    lastAqiKey: '',
    lastMorphKey: '',
    ribbonRaf: 0,
    pendingClientX: 0,
    loadingCaptionTimer: 0,
    loadingCaptionSwapTimer: 0,
    loadingCaptionIdx: 0,
    isMobile: window.matchMedia('(max-width: 640px)').matches,
    prefersReducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  };

  /* ---------- DOM cache ---------- */
  const el = {
    html: document.documentElement,
    phaseStamp: document.getElementById('phase-stamp'),
    searchInput: document.getElementById('city-search'),
    searchClear: document.getElementById('search-clear'),
    searchDropdown: document.getElementById('search-results'),
    locateBtn: document.getElementById('locate-btn'),
    unitToggle: document.getElementById('unit-toggle'),
    loadingPoster: document.getElementById('loading-poster'),
    loadingCaption: document.getElementById('loading-caption'),
    loadingSub: document.getElementById('loading-sub'),
    errorPoster: document.getElementById('error-poster'),
    errorTitle: document.getElementById('error-title'),
    errorMessage: document.getElementById('error-message'),
    retryBtn: document.getElementById('retry-btn'),
    errorLocateBtn: document.getElementById('error-locate-btn'),
    posterCanvas: document.getElementById('poster-canvas'),
    heroStage: document.querySelector('.hero-stage'),
    skySceneLayer: document.getElementById('sky-scene-layer'),
    cityName: document.getElementById('city-name'),
    cityRegion: document.getElementById('city-region'),
    localTimeStamp: document.getElementById('local-time-stamp'),
    heroTempDisplay: document.getElementById('hero-temp-display'),
    tempGhostBlue: document.getElementById('temp-ghost-blue'),
    tempGhostPink: document.getElementById('temp-ghost-pink'),
    tempHeroNumber: document.getElementById('temp-hero-number'),
    tempHeroUnit: document.getElementById('temp-hero-unit'),
    tempDecorLayer: document.getElementById('temp-decor-layer'),
    conditionBadge: document.getElementById('condition-badge'),
    feelsBadge: document.getElementById('feels-badge'),
    morphBadge: document.getElementById('morph-badge'),
    wittyTip: document.getElementById('witty-tip'),
    airAlertNote: document.getElementById('air-alert-note'),
    airAlertText: document.getElementById('air-alert-text'),
    aqiMoodStamp: document.getElementById('aqi-mood-stamp'),
    aqiCreatureSlot: document.getElementById('aqi-creature-slot'),
    aqiNumber: document.getElementById('aqi-number'),
    aqiCategory: document.getElementById('aqi-category'),
    aqiQuip: document.getElementById('aqi-quip'),
    aqiScaleBar: document.querySelector('.aqi-scale-bar'),
    aqiMarker: document.getElementById('aqi-marker'),
    ribbonTrack: document.getElementById('ribbon-track'),
    ribbonSparkline: document.getElementById('ribbon-sparkline'),
    ribbonHours: document.getElementById('ribbon-hours'),
    ribbonPlayhead: document.getElementById('ribbon-playhead'),
    playheadFlag: document.getElementById('playhead-flag'),
    snapNowBtn: document.getElementById('snap-now-btn'),
    peelAllBtn: document.getElementById('peel-all-btn'),
    forecastList: document.getElementById('forecast-list'),
    dayDetailPanel: document.getElementById('day-detail-panel'),
    lastUpdatedNote: document.getElementById('last-updated-note'),
  };

  /* ---------- Storage helpers ---------- */
  function loadSavedCity() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CITY);
      if (!raw) return null;
      const c = JSON.parse(raw);
      if (typeof c.latitude === 'number' && typeof c.longitude === 'number' && c.name) return c;
    } catch (_) {}
    return null;
  }

  function saveCity(city) {
    try {
      localStorage.setItem(STORAGE_KEY_CITY, JSON.stringify(city));
    } catch (_) {}
  }

  function loadSavedUnit() {
    try {
      const u = localStorage.getItem(STORAGE_KEY_UNIT);
      return u === 'F' ? 'F' : 'C';
    } catch (_) {
      return 'C';
    }
  }

  function saveUnit(u) {
    try {
      localStorage.setItem(STORAGE_KEY_UNIT, u);
    } catch (_) {}
  }

  /* ---------- Formatting & unit helpers ---------- */
  function fmtTemp(cVal) {
    if (cVal === null || cVal === undefined || Number.isNaN(cVal)) return '—';
    return Math.round(state.unit === 'F' ? cVal * 9 / 5 + 32 : cVal);
  }

  function fmtWind(kmhVal) {
    if (kmhVal === null || kmhVal === undefined || Number.isNaN(kmhVal)) return '—';
    if (state.unit === 'F') return `${Math.round(kmhVal * 0.621371)} mph`;
    return `${Math.round(kmhVal)} km/h`;
  }

  function degToCompass(deg) {
    if (deg === null || deg === undefined || Number.isNaN(deg)) return '';
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
  }

  function parseIsoMinutes(isoStr) {
    // Expects "YYYY-MM-DDTHH:MM" (Open-Meteo local timezone strings)
    if (!isoStr || isoStr.length < 16) return 0;
    const h = Number(isoStr.slice(11, 13));
    const m = Number(isoStr.slice(14, 16));
    return h * 60 + m;
  }

  function formatHourShort(isoStr) {
    if (!isoStr || isoStr.length < 16) return '—';
    const h = Number(isoStr.slice(11, 13));
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}${ampm}`;
  }

  function formatTimeFull(isoStr) {
    if (!isoStr || isoStr.length < 16) return '—';
    const h = Number(isoStr.slice(11, 13));
    const m = isoStr.slice(14, 16);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${m} ${ampm}`;
  }

  function formatDayLabel(isoDate, idx) {
    if (idx === 0) return 'TODAY';
    if (!isoDate) return '—';
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }).toUpperCase();
  }

  function formatDatePretty(isoDate) {
    if (!isoDate) return '';
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  }

  function uvLabel(uv) {
    if (uv === null || uv === undefined) return 'no data';
    if (uv < 3) return 'chill rays';
    if (uv < 6) return 'moderate';
    if (uv < 8) return 'high — hat!';
    if (uv < 11) return 'very high!';
    return 'fry zone!';
  }

  function humidityLabel(h) {
    if (h === null || h === undefined) return 'no data';
    if (h < 30) return 'crispy dry';
    if (h < 55) return 'just right';
    if (h < 75) return 'sticky-ish';
    return 'soup air!';
  }

  /* Compute time-of-day phase & sun/moon arc progress using actual sunrise/sunset */
  function computePhase(isoTime, sunriseIso, sunsetIso) {
    const mins = parseIsoMinutes(isoTime);
    const sr = sunriseIso ? parseIsoMinutes(sunriseIso) : 6 * 60 + 15;
    const ss = sunsetIso ? parseIsoMinutes(sunsetIso) : 18 * 60 + 15;

    let phase = 'night';
    let progress = 0.5;

    if (mins >= sr - 45 && mins < sr + 70) {
      phase = 'dawn';
      progress = Math.max(0.05, Math.min(0.24, (mins - (sr - 45)) / 115 * 0.22 + 0.04));
    } else if (mins >= sr + 70 && mins < 12 * 60) {
      phase = 'morning';
      progress = 0.2 + ((mins - (sr + 70)) / Math.max(60, 12 * 60 - (sr + 70))) * 0.3;
    } else if (mins >= 12 * 60 && mins < ss - 75) {
      phase = 'afternoon';
      progress = 0.5 + ((mins - 12 * 60) / Math.max(60, (ss - 75) - 12 * 60)) * 0.3;
    } else if (mins >= ss - 75 && mins <= ss + 45) {
      phase = 'dusk';
      progress = 0.8 + ((mins - (ss - 75)) / 120) * 0.16;
    } else {
      phase = 'night';
      const nightLen = 1440 - (ss - sr);
      const elapsed = mins > ss ? mins - ss : mins + (1440 - ss);
      progress = Math.max(0.08, Math.min(0.92, elapsed / Math.max(240, nightLen)));
    }

    return { phase, progress };
  }

  /* Expressive typography morph mode driven by actual weather */
  function computeHeroMorph(hour) {
    const info = Art.getWmoInfo(hour.weatherCode);
    if (info.kind === 'storm') return { morph: 'storm', badge: '⚡ cracking the page' };
    if (['drizzle', 'rain', 'heavy-rain'].includes(info.kind)) return { morph: 'drip', badge: '💧 dripping wet' };
    if (['snow', 'sleet'].includes(info.kind) || hour.temp <= 10) return { morph: 'shiver', badge: '❄ brrr, shivering' };
    if (hour.temp >= 29) return { morph: 'melt', badge: '🔥 melting mode' };
    if (hour.windSpeed >= 28) return { morph: 'breeze', badge: '💨 leaning into gusts' };
    return { morph: 'calm', badge: '' };
  }

  /* Delhi check — ensures Delhi memes appear ONLY for Delhi! */
  function isDelhiCity(city) {
    if (!city) return false;
    const hay = `${city.name || ''} ${city.admin1 || ''}`.toLowerCase();
    if (hay.includes('delhi')) return true;
    // Catch coordinates strictly inside NCT of Delhi (e.g. via geolocation)
    const lat = Number(city.latitude);
    const lon = Number(city.longitude);
    return lat >= 28.40 && lat <= 28.90 && lon >= 76.84 && lon <= 77.35;
  }

  /* Short, funny weather note matching live weather (Delhi memes strictly for Delhi) */
  function buildWittyTip(hour) {
    const info = Art.getWmoInfo(hour.weatherCode);
    const aqi = hour.usAqi;
    const isNight = hour.phase === 'night';
    const delhi = isDelhiCity(state.city);

    // 1. Delhi-only meme notes matched honestly to live conditions
    if (delhi) {
      if (hour.temp >= 44) {
        return "45°C? This isn't a city, it's an air fryer.";
      }
      if (hour.temp >= 37) {
        return `${fmtTemp(hour.temp)}°${state.unit}? This isn't a city, it's an air fryer.`;
      }
      if (['heavy-rain', 'rain', 'storm'].includes(info.kind)) {
        return 'Delhi rain: just looking like a wow.';
      }
      if (info.kind === 'drizzle') {
        return 'Pakora weather confirmed.';
      }
      if (info.kind === 'fog' || (aqi !== null && aqi >= 220 && hour.cloudCover >= 50)) {
        return 'India Gate has left the group.';
      }
      if (hour.temp <= 12) {
        return 'Rajai se bahar aana is an achievement.';
      }
      if (hour.temp >= 18 && hour.temp <= 27 && ['clear', 'partly'].includes(info.kind)) {
        return "Delhi weather so nice, it's suspicious.";
      }
      if (hour.precipProb >= 55) {
        return 'Pakora weather confirmed.';
      }
      return isNight
        ? 'Delhi evening vibe: light layer on, chai optional (not really).'
        : 'Classic Delhi sky doing its own plot twist today.';
    }

    // 2. Non-Delhi cities: short, funny, city-agnostic weather notes
    if (info.kind === 'storm') {
      return 'Sky is auditioning for an action movie. Stay dry & inside.';
    }
    if (['heavy-rain', 'rain'].includes(info.kind)) {
      return hour.windSpeed >= 24
        ? 'Sideways rain! Umbrellas are surrendering — wear a hood.'
        : 'Official puddle-dodging hours. White shoes stay home.';
    }
    if (info.kind === 'drizzle') {
      return 'Sneaky mist-rain that ambushes glasses. Hood over umbrella.';
    }
    if (info.kind === 'snow' || info.kind === 'sleet') {
      return 'Free sky confetti! Grippy boots & cozy layers on.';
    }
    if (info.kind === 'fog') {
      return 'Clouds forgot to stay upstairs. Bright jacket & slow commute.';
    }
    if (!isNight && hour.uv >= 8) {
      return `UV is ${hour.uv.toFixed(1)} — crispy skin warning. SPF & shades now.`;
    }
    if (hour.temp >= 37) {
      return `${fmtTemp(hour.temp)}°${state.unit} outside? Straight-up air-fryer mode. Hydrate!`;
    }
    if (hour.temp >= 31 && hour.humidity >= 65) {
      return 'Free sauna unlocked. Light fabrics & cold drinks required.';
    }
    if (hour.temp <= 4) {
      return 'Leaving the blanket deserves a medal right now.';
    }
    if (hour.temp <= 11) {
      return 'Crisp chill out there — layer up like a chic onion.';
    }
    if (hour.windSpeed >= 30) {
      return `Gusts at ${fmtWind(hour.windSpeed)} — hats are officially flight risks.`;
    }
    if (hour.precipProb >= 55) {
      return `${hour.precipProb}% rain chance. Carry a tiny umbrella to scare the clouds.`;
    }
    if (hour.temp >= 18 && hour.temp <= 26 && ['clear', 'partly'].includes(info.kind)) {
      return 'Main-character weather unlocked. Go touch some sunlight!';
    }
    return isNight
      ? 'Calm night press. Easy breeze for a quiet wind-down.'
      : 'Chill sky, zero drama. Easy layers and you are golden.';
  }

  /* Separate poor-air alert note (displayed independently from weather note) */
  function buildAirAlertNote(hour) {
    const aqi = hour.usAqi;
    if (aqi === null || aqi === undefined || aqi < 101) return '';
    if (aqi <= 150) return 'Mask on for long walks — the air is getting sketchy.';
    if (aqi <= 200) return 'Mask on. This is not a fashion suggestion.';
    if (aqi <= 300) return 'Mask on. This is not a fashion suggestion. Windows shut too.';
    return 'Mask on. This is not a fashion suggestion. Seriously, stay indoors.';
  }

  /* ---------- Network fetch helper with timeout ---------- */
  async function fetchJson(url, signal) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    if (signal) {
      signal.addEventListener('abort', () => controller.abort(), { once: true });
    }
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  /* ---------- Fetch live weather + AQI from Open-Meteo ---------- */
  async function loadCityWeather(city) {
    if (state.dataAbort) state.dataAbort.abort();
    const abort = new AbortController();
    state.dataAbort = abort;
    state.isLoading = true;
    state.city = city;
    saveCity(city);

    showLoading(`Pulling live skies for ${city.name}…`);

    const lat = city.latitude.toFixed(4);
    const lon = city.longitude.toFixed(4);

    const weatherUrl = `${API_FORECAST}?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m&hourly=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,uv_index,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max&timezone=auto&forecast_days=7`;
    const aqiUrl = `${API_AQI}?latitude=${lat}&longitude=${lon}&hourly=pm10,pm2_5,us_aqi,european_aqi&timezone=auto&forecast_days=2`;

    try {
      const [weatherData, aqiResult] = await Promise.all([
        fetchJson(weatherUrl, abort.signal),
        fetchJson(aqiUrl, abort.signal).catch(() => null), // If AQI endpoint hiccups, keep real weather & mark AQI unavailable
      ]);

      if (abort.signal.aborted) return;

      processOpenMeteoData(weatherData, aqiResult);
      state.isLoading = false;
      state.selectedHourIdx = 0;
      state.selectedDayIdx = 0;
      state.fetchedAt = new Date();
      // Reset SVG memoization keys so fresh city data always paints cleanly
      state.lastSkyKey = '';
      state.lastAqiKey = '';
      state.lastMorphKey = '';

      hideStatusPosters();
      renderAll();
    } catch (err) {
      if (abort.signal.aborted) return;
      state.isLoading = false;
      showError(
        'Sky press jammed.',
        `Could not load live Open-Meteo data for ${city.name}. Check your internet connection or try another city.`
      );
      console.error('Mood Sky fetch error:', err);
    }
  }

  /* Align Open-Meteo weather & AQI arrays by exact local hour string */
  function processOpenMeteoData(weather, aqi) {
    state.timezone = weather.timezone || 'local';

    const wH = weather.hourly;
    const wD = weather.daily;

    // Build AQI lookup map by "YYYY-MM-DDTHH:00"
    const aqiMap = new Map();
    if (aqi && aqi.hourly && Array.isArray(aqi.hourly.time)) {
      const ah = aqi.hourly;
      for (let i = 0; i < ah.time.length; i++) {
        aqiMap.set(ah.time[i].slice(0, 13), {
          usAqi: ah.us_aqi ? ah.us_aqi[i] : null,
          pm25: ah.pm2_5 ? ah.pm2_5[i] : null,
          pm10: ah.pm10 ? ah.pm10[i] : null,
        });
      }
    }

    // Build sunrise/sunset lookup by "YYYY-MM-DD"
    const sunMap = new Map();
    const dailyList = [];
    for (let i = 0; i < wD.time.length; i++) {
      sunMap.set(wD.time[i], {
        sunrise: wD.sunrise[i],
        sunset: wD.sunset[i],
      });
      dailyList.push({
        date: wD.time[i],
        weatherCode: wD.weather_code[i],
        tMin: wD.temperature_2m_min[i],
        tMax: wD.temperature_2m_max[i],
        precipProb: wD.precipitation_probability_max[i],
        sunrise: wD.sunrise[i],
        sunset: wD.sunset[i],
        uvMax: wD.uv_index_max[i],
      });
    }
    state.daily = dailyList;

    // Locate the current hour index in weather.hourly matching weather.current.time
    const curPrefix = (weather.current && weather.current.time)
      ? weather.current.time.slice(0, 13)
      : wH.time[0].slice(0, 13);
    let startIdx = wH.time.findIndex((t) => t.slice(0, 13) === curPrefix);
    if (startIdx < 0) startIdx = 0;

    const hours = [];
    for (let offset = 0; offset < 24; offset++) {
      const i = startIdx + offset;
      if (i >= wH.time.length) break;
      const iso = wH.time[i];
      const dateKey = iso.slice(0, 10);
      const sun = sunMap.get(dateKey) || {};
      const aqiEntry = aqiMap.get(iso.slice(0, 13)) || { usAqi: null, pm25: null, pm10: null };
      const { phase, progress } = computePhase(
        offset === 0 && weather.current ? weather.current.time : iso,
        sun.sunrise,
        sun.sunset
      );

      // Use exact `current` values for hour 0 so live readings match the present minute!
      const isNow = offset === 0 && weather.current;
      hours.push({
        offset,
        iso: isNow ? weather.current.time : iso,
        temp: isNow ? weather.current.temperature_2m : wH.temperature_2m[i],
        feelsLike: isNow ? weather.current.apparent_temperature : wH.apparent_temperature[i],
        humidity: isNow ? weather.current.relative_humidity_2m : wH.relative_humidity_2m[i],
        precipProb: wH.precipitation_probability ? (wH.precipitation_probability[i] ?? 0) : 0,
        precip: isNow ? weather.current.precipitation : (wH.precipitation[i] ?? 0),
        weatherCode: isNow ? weather.current.weather_code : wH.weather_code[i],
        cloudCover: isNow ? weather.current.cloud_cover : (wH.cloud_cover[i] ?? 0),
        windSpeed: isNow ? weather.current.wind_speed_10m : (wH.wind_speed_10m[i] ?? 0),
        windDir: isNow ? weather.current.wind_direction_10m : (wH.wind_direction_10m[i] ?? 0),
        uv: wH.uv_index ? (wH.uv_index[i] ?? 0) : 0,
        isDay: isNow ? Boolean(weather.current.is_day) : Boolean(wH.is_day[i]),
        usAqi: aqiEntry.usAqi,
        pm25: aqiEntry.pm25,
        pm10: aqiEntry.pm10,
        phase,
        hourProgress: progress,
      });
    }
    state.hours = hours;
  }

  /* ---------- UI state visibility & rotating funky loading captions ---------- */
  function getLoadingCaptions(city) {
    const delhi = isDelhiCity(city);
    const name = (city && city.name) ? city.name : 'the sky';
    return [
      'Asking the clouds...',
      delhi ? "Sniffing Delhi's air..." : `Sniffing ${name}'s air...`,
      'Bribing the sun...',
      delhi ? 'Checking if India Gate is visible...' : 'Inking the live forecast...',
    ];
  }

  function stopLoadingCaptions() {
    if (state.loadingCaptionTimer) {
      clearInterval(state.loadingCaptionTimer);
      state.loadingCaptionTimer = 0;
    }
    if (state.loadingCaptionSwapTimer) {
      clearTimeout(state.loadingCaptionSwapTimer);
      state.loadingCaptionSwapTimer = 0;
    }
    if (el.loadingCaption) el.loadingCaption.classList.remove('is-swapping');
  }

  function showLoading(subText) {
    stopLoadingCaptions();
    const captions = getLoadingCaptions(state.city);
    state.loadingCaptionIdx = 0;
    if (el.loadingCaption) {
      el.loadingCaption.textContent = captions[0];
    }
    el.loadingSub.textContent = subText || 'Fetching live weather & air quality from Open-Meteo.';
    el.loadingPoster.hidden = false;
    el.errorPoster.hidden = true;
    el.posterCanvas.hidden = true;

    // Rotate captions while loading (never delays hiding when live data arrives!)
    if (!state.prefersReducedMotion) {
      state.loadingCaptionTimer = setInterval(() => {
        if (document.hidden || el.loadingPoster.hidden || !el.loadingCaption) return;
        state.loadingCaptionIdx = (state.loadingCaptionIdx + 1) % captions.length;
        el.loadingCaption.classList.add('is-swapping');
        state.loadingCaptionSwapTimer = setTimeout(() => {
          if (!el.loadingPoster.hidden && el.loadingCaption) {
            el.loadingCaption.textContent = captions[state.loadingCaptionIdx];
            el.loadingCaption.classList.remove('is-swapping');
          }
        }, 180);
      }, 1350);
    }
  }

  function showError(title, msg) {
    stopLoadingCaptions();
    el.errorTitle.textContent = title;
    el.errorMessage.textContent = msg;
    el.loadingPoster.hidden = true;
    el.posterCanvas.hidden = true;
    el.errorPoster.hidden = false;
  }

  function hideStatusPosters() {
    stopLoadingCaptions();
    el.loadingPoster.hidden = true;
    el.errorPoster.hidden = true;
    el.posterCanvas.hidden = false;
  }

  /* ---------- Master Render ---------- */
  function renderAll() {
    if (!state.hours.length) return;
    syncUnitButton();
    renderSelectedHour();
    renderRibbon();
    renderForecast();
    if (state.fetchedAt) {
      el.lastUpdatedNote.textContent = `· Loaded live at ${state.fetchedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
    }
  }

  function syncUnitButton() {
    el.unitToggle.setAttribute('aria-pressed', state.unit === 'F' ? 'true' : 'false');
    el.tempHeroUnit.textContent = `°${state.unit}`;
  }

  /* Render everything reactive to the selected hour on the 24h ribbon */
  function renderSelectedHour() {
    const h = state.hours[state.selectedHourIdx] || state.hours[0];
    if (!h) return;

    // 1. Shift time-of-day poster palette!
    el.html.setAttribute('data-phase', h.phase);
    el.phaseStamp.textContent = h.phase.toUpperCase();

    // 2. City & timestamp
    el.cityName.textContent = state.city.name;
    const regionParts = [state.city.admin1, state.city.country].filter(Boolean);
    el.cityRegion.textContent = regionParts.join(', ') || `${state.city.latitude.toFixed(2)}°, ${state.city.longitude.toFixed(2)}°`;
    const timeLabel = formatTimeFull(h.iso);
    el.localTimeStamp.textContent = h.offset === 0 ? `NOW · ${timeLabel}` : `+${h.offset}h · ${timeLabel}`;
    el.localTimeStamp.setAttribute('datetime', h.iso);

    // 3. Living Sky SVG scene (memoized so scrubbing smoothly doesn't thrash unchanged SVG!)
    const info = Art.getWmoInfo(h.weatherCode);
    el.heroStage.classList.toggle('is-storm', info.kind === 'storm');
    const skyKey = `${h.weatherCode}|${h.isDay}|${h.phase}|${Math.round(h.cloudCover / 15)}|${Math.round(h.windSpeed / 10)}|${h.uv >= 7}|${h.usAqi !== null && h.usAqi >= 151}|${Math.round(h.hourProgress * 20)}|${state.isMobile}`;
    if (skyKey !== state.lastSkyKey) {
      state.lastSkyKey = skyKey;
      el.skySceneLayer.innerHTML = Art.renderSkyScene({
        wmoCode: h.weatherCode,
        isDay: h.isDay,
        phase: h.phase,
        cloudCover: h.cloudCover,
        windSpeed: h.windSpeed,
        uv: h.uv,
        aqi: h.usAqi,
        hourProgress: h.hourProgress,
        compact: state.isMobile,
      });
    }

    // 4. Huge expressive hero temperature + shape morph
    const tempDisplay = String(fmtTemp(h.temp));
    const { morph, badge } = computeHeroMorph(h);
    el.heroTempDisplay.setAttribute('data-morph', morph);
    el.tempHeroNumber.textContent = tempDisplay;
    el.tempGhostBlue.textContent = tempDisplay;
    el.tempGhostPink.textContent = tempDisplay;
    el.tempHeroUnit.textContent = `°${state.unit}`;
    if (morph !== state.lastMorphKey) {
      state.lastMorphKey = morph;
      el.tempDecorLayer.innerHTML = Art.renderTempDecor(morph);
    }

    // Condition badges (tighter spacing when calm & no hanging drips/icicles)
    const condRow = el.conditionBadge.parentElement;
    if (condRow) condRow.classList.toggle('is-calm', morph === 'calm');
    el.conditionBadge.textContent = info.label;
    el.feelsBadge.textContent = `Feels like ${fmtTemp(h.feelsLike)}°${state.unit}`;
    el.morphBadge.textContent = badge;

    // 5. Short funny weather note + separate poor-air alert note
    el.wittyTip.textContent = buildWittyTip(h);
    const airNote = buildAirAlertNote(h);
    if (airNote) {
      el.airAlertText.textContent = airNote;
      el.airAlertNote.hidden = false;
    } else {
      el.airAlertNote.hidden = true;
      el.airAlertText.textContent = '';
    }

    // 6. AQI Creature & US AQI scale marker (memoized by mood band!)
    const band = Art.getAqiBand(h.usAqi);
    el.aqiMoodStamp.textContent = band.short;
    el.aqiMoodStamp.style.background = band.color;
    el.aqiMoodStamp.style.color = band.ink;
    if (band.key !== state.lastAqiKey) {
      state.lastAqiKey = band.key;
      el.aqiCreatureSlot.innerHTML = Art.renderAqiCreature(h.usAqi);
    }
    el.aqiNumber.textContent = h.usAqi !== null && h.usAqi !== undefined ? Math.round(h.usAqi) : '—';
    el.aqiCategory.textContent = band.label;
    el.aqiQuip.textContent = band.quip;

    updateAqiMarker(h.usAqi);

    // 7. Peelable sticker values (updated live as you scrub!)
    document.getElementById('val-humidity').textContent = h.humidity !== null ? `${Math.round(h.humidity)}%` : '—';
    document.getElementById('sub-humidity').textContent = humidityLabel(h.humidity);

    document.getElementById('val-wind').textContent = fmtWind(h.windSpeed);
    document.getElementById('sub-wind').textContent = h.windDir !== null ? `from ${degToCompass(h.windDir)}` : 'breeze';

    document.getElementById('val-uv').textContent = h.uv !== null ? h.uv.toFixed(1) : '—';
    document.getElementById('sub-uv').textContent = uvLabel(h.uv);

    document.getElementById('val-pm25').textContent = h.pm25 !== null && h.pm25 !== undefined ? h.pm25.toFixed(1) : '—';
    document.getElementById('sub-pm25').textContent = h.pm25 !== null && h.pm25 !== undefined ? 'µg/m³ · fine' : 'unavailable';

    document.getElementById('val-pm10').textContent = h.pm10 !== null && h.pm10 !== undefined ? h.pm10.toFixed(1) : '—';
    document.getElementById('sub-pm10').textContent = h.pm10 !== null && h.pm10 !== undefined ? 'µg/m³ · coarse' : 'unavailable';

    // 8. Sync ribbon playhead & aria attributes
    updateRibbonHighlight();
  }

  /* ---------- 24-hour draggable ribbon ---------- */
  function renderRibbon() {
    const hours = state.hours;
    if (!hours.length) return;

    // Sparkline SVG
    const temps = hours.map((h) => h.temp);
    const minT = Math.min(...temps);
    const maxT = Math.max(...temps);
    const span = Math.max(1, maxT - minT);
    const W = 1200;
    const step = W / hours.length;
    const pts = hours.map((h, i) => {
      const x = step * i + step / 2;
      const y = 50 - ((h.temp - minT) / span) * 34;
      return [x, y];
    });
    const dLine = 'M' + pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' L');
    const dArea = `${dLine} L${pts[pts.length - 1][0].toFixed(1)},62 L${pts[0][0].toFixed(1)},62 Z`;
    const dots = pts
      .filter((_, i) => i % 2 === 0 || i === state.selectedHourIdx)
      .map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4.2" fill="#FF2E93" stroke="#2A1138" stroke-width="2" />`)
      .join('');
    el.ribbonSparkline.innerHTML = `
      <path d="${dArea}" fill="#FF6B2B" opacity="0.22" />
      <path d="${dLine}" fill="none" stroke="#2A1138" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
      ${dots}`;

    // 24 hour cells
    el.ribbonHours.innerHTML = hours
      .map((h, i) => `
        <div class="ribbon-hour ${i === state.selectedHourIdx ? 'is-selected' : ''}" data-idx="${i}" data-phase="${h.phase}">
          ${Art.renderMiniWeatherIcon(h.weatherCode, h.isDay)}
          <span class="ribbon-temp">${fmtTemp(h.temp)}°</span>
          <span class="ribbon-time">${i === 0 ? 'NOW' : formatHourShort(h.iso)}</span>
          <span class="ribbon-rain-dot">${h.precipProb >= 20 ? `${h.precipProb}%` : ''}</span>
        </div>`)
      .join('');

    updateRibbonHighlight();
  }

  /* GPU-composited US AQI scale pointer */
  function updateAqiMarker(usAqi) {
    if (usAqi === null || usAqi === undefined) {
      el.aqiMarker.classList.add('is-hidden');
      return;
    }
    el.aqiMarker.classList.remove('is-hidden');
    const v = Math.max(0, Math.min(500, usAqi));
    let frac = 0;
    if (v <= 50) frac = (v / 50) * (1 / 6.4);
    else if (v <= 100) frac = (1 + (v - 50) / 50) / 6.4;
    else if (v <= 150) frac = (2 + (v - 100) / 50) / 6.4;
    else if (v <= 200) frac = (3 + (v - 150) / 50) / 6.4;
    else if (v <= 300) frac = (4 + ((v - 200) / 100) * 1.2) / 6.4;
    else frac = (5.2 + ((v - 300) / 200) * 1.2) / 6.4;
    const barW = el.aqiScaleBar ? el.aqiScaleBar.clientWidth : 280;
    el.aqiMarker.style.transform = `translate3d(${(frac * barW).toFixed(1)}px, 0, 0) translateX(-50%)`;
  }

  function updateRibbonHighlight() {
    const n = state.hours.length || 1;
    const idx = Math.max(0, Math.min(n - 1, state.selectedHourIdx));
    const h = state.hours[idx];
    if (!h) return;

    const cells = el.ribbonHours.querySelectorAll('.ribbon-hour');
    cells.forEach((cell, i) => cell.classList.toggle('is-selected', i === idx));

    const totalW = el.ribbonHours.scrollWidth || 1120;
    const slotW = totalW / n;
    const px = slotW * idx + slotW / 2;
    el.ribbonPlayhead.style.transform = `translate3d(${px.toFixed(1)}px, 0, 0)`;
    el.playheadFlag.textContent = idx === 0 ? 'NOW' : formatHourShort(h.iso);

    el.ribbonTrack.setAttribute('aria-valuenow', String(idx));
    el.ribbonTrack.setAttribute('aria-valuemax', String(n - 1));
    el.ribbonTrack.setAttribute(
      'aria-valuetext',
      `${idx === 0 ? 'Current hour' : formatTimeFull(h.iso)}, ${fmtTemp(h.temp)} degrees ${state.unit}, ${Art.getWmoInfo(h.weatherCode).label}`
    );

    // Keep playhead scrolled nicely into view on narrow screens (only when not actively dragging!)
    if (!state.draggingRibbon) {
      const visibleW = el.ribbonTrack.clientWidth;
      if (totalW > visibleW) {
        const targetLeft = px - visibleW / 2;
        el.ribbonTrack.scrollLeft = Math.max(0, Math.min(totalW - visibleW, targetLeft));
      }
    }
  }

  function selectHourByPointer(clientX) {
    state.pendingClientX = clientX;
    if (state.ribbonRaf) return;
    state.ribbonRaf = requestAnimationFrame(() => {
      state.ribbonRaf = 0;
      const rect = el.ribbonHours.getBoundingClientRect();
      const relX = state.pendingClientX - rect.left;
      const frac = Math.max(0, Math.min(0.999, relX / Math.max(1, rect.width)));
      const nextIdx = Math.floor(frac * state.hours.length);
      if (nextIdx !== state.selectedHourIdx) {
        state.selectedHourIdx = nextIdx;
        renderSelectedHour();
      }
    });
  }

  /* ---------- 7-Day Forecast ticket ---------- */
  function renderForecast() {
    if (!state.daily.length) return;
    const weekMin = Math.min(...state.daily.map((d) => d.tMin));
    const weekMax = Math.max(...state.daily.map((d) => d.tMax));
    const span = Math.max(1, weekMax - weekMin);

    el.forecastList.innerHTML = state.daily
      .map((d, i) => {
        const leftPct = ((d.tMin - weekMin) / span) * 100;
        const widthPct = Math.max(8, ((d.tMax - d.tMin) / span) * 100);
        const expanded = i === state.selectedDayIdx;
        return `
          <li>
            <button type="button" class="forecast-row-btn" data-day-idx="${i}" aria-expanded="${expanded}">
              <span class="day-label">${formatDayLabel(d.date, i)}</span>
              ${Art.renderMiniWeatherIcon(d.weatherCode, true)}
              <span class="day-rain">${d.precipProb >= 15 ? `💧${d.precipProb}%` : ''}</span>
              <span class="range-track" aria-hidden="true">
                <span class="range-fill" style="left:${leftPct.toFixed(1)}%;width:${widthPct.toFixed(1)}%;"></span>
              </span>
              <span class="day-temps"><span class="low">${fmtTemp(d.tMin)}°</span> / <span class="high">${fmtTemp(d.tMax)}°</span></span>
            </button>
          </li>`;
      })
      .join('');

    renderDayDetail();
  }

  function renderDayDetail() {
    const d = state.daily[state.selectedDayIdx];
    if (!d) {
      el.dayDetailPanel.hidden = true;
      return;
    }
    const info = Art.getWmoInfo(d.weatherCode);
    el.dayDetailPanel.hidden = false;
    el.dayDetailPanel.innerHTML = `
      <div class="day-detail-head">${formatDatePretty(d.date)} · ${info.label}</div>
      <div class="day-detail-grid">
        <div>☀ Sunrise: <strong>${formatTimeFull(d.sunrise)}</strong></div>
        <div>☾ Sunset: <strong>${formatTimeFull(d.sunset)}</strong></div>
        <div>⚡ Max UV: <strong>${d.uvMax !== null ? d.uvMax.toFixed(1) : '—'}</strong></div>
        <div>💧 Rain odds: <strong>${d.precipProb ?? 0}%</strong></div>
      </div>`;
  }

  /* ---------- Stickers init & toggle ---------- */
  function initStickers() {
    ['humidity', 'wind', 'uv', 'pm25', 'pm10'].forEach((key) => {
      const slot = document.getElementById(`art-${key}`);
      if (slot) slot.innerHTML = Art.renderStickerArt(key);
    });

    document.querySelectorAll('.sticker').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.sticker;
        state.peeled[key] = !state.peeled[key];
        btn.classList.toggle('is-peeled', state.peeled[key]);
        btn.setAttribute('aria-pressed', String(state.peeled[key]));
        syncPeelAllButton();
      });
    });

    el.peelAllBtn.addEventListener('click', () => {
      const anyUnpeeled = Object.values(state.peeled).some((v) => !v);
      Object.keys(state.peeled).forEach((key) => {
        state.peeled[key] = anyUnpeeled;
        const btn = document.querySelector(`.sticker[data-sticker="${key}"]`);
        if (btn) {
          btn.classList.toggle('is-peeled', anyUnpeeled);
          btn.setAttribute('aria-pressed', String(anyUnpeeled));
        }
      });
      syncPeelAllButton();
    });
  }

  function syncPeelAllButton() {
    const allPeeled = Object.values(state.peeled).every(Boolean);
    el.peelAllBtn.textContent = allPeeled ? 'RESTICK ALL' : 'PEEL ALL';
    el.peelAllBtn.setAttribute('aria-pressed', String(allPeeled));
  }

  /* ---------- City search (Open-Meteo Geocoding API) ---------- */
  let searchTimer = null;

  function closeSearchDropdown() {
    el.searchDropdown.hidden = true;
    el.searchInput.setAttribute('aria-expanded', 'false');
    state.activeSearchIdx = -1;
  }

  function renderSearchDropdown(results, message) {
    el.searchDropdown.hidden = false;
    el.searchInput.setAttribute('aria-expanded', 'true');
    if (message) {
      el.searchDropdown.innerHTML = `<li class="search-status-row">${message}</li>`;
      return;
    }
    el.searchDropdown.innerHTML = results
      .map((r, i) => {
        const meta = [r.admin1, r.country].filter(Boolean).join(', ');
        return `
          <li class="search-option ${i === state.activeSearchIdx ? 'is-active' : ''}" role="option" data-search-idx="${i}" aria-selected="${i === state.activeSearchIdx}">
            <span class="search-option-name">${escapeHtml(r.name)}</span>
            <span class="search-option-meta">${escapeHtml(meta)}</span>
          </li>`;
      })
      .join('');
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[ch]));
  }

  async function runGeoSearch(query) {
    const cacheKey = query.toLowerCase();
    if (state.searchCache.has(cacheKey)) {
      const cached = state.searchCache.get(cacheKey);
      state.searchResults = cached;
      state.activeSearchIdx = cached.length ? 0 : -1;
      renderSearchDropdown(cached, cached.length ? null : 'No cities matched that spelling.');
      return;
    }
    if (state.searchAbort) state.searchAbort.abort();
    const abort = new AbortController();
    state.searchAbort = abort;

    renderSearchDropdown([], 'Searching the atlas…');
    try {
      const data = await fetchJson(
        `${API_GEO}?name=${encodeURIComponent(query)}&count=6&language=en&format=json`,
        abort.signal
      );
      if (abort.signal.aborted) return;
      const results = (data && Array.isArray(data.results)) ? data.results : [];
      state.searchCache.set(cacheKey, results);
      state.searchResults = results;
      state.activeSearchIdx = results.length ? 0 : -1;
      if (!results.length) {
        renderSearchDropdown([], 'No cities matched that spelling.');
      } else {
        renderSearchDropdown(results);
      }
    } catch (err) {
      if (abort.signal.aborted) return;
      renderSearchDropdown([], 'Search hiccupped — try again.');
    }
  }

  function chooseSearchResult(idx) {
    const r = state.searchResults[idx];
    if (!r) return;
    closeSearchDropdown();
    el.searchInput.value = r.name;
    el.searchClear.hidden = false;
    loadCityWeather({
      name: r.name,
      admin1: r.admin1 || '',
      country: r.country || '',
      latitude: r.latitude,
      longitude: r.longitude,
    });
  }

  /* ---------- Current location ---------- */
  function useCurrentLocation() {
    if (!navigator.geolocation) {
      showError('Location unavailable', 'Your browser does not support geolocation. Search a city name instead!');
      return;
    }
    showLoading('Finding your spot under the sky…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        loadCityWeather({
          name: 'Your Location',
          admin1: `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`,
          country: `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`,
          latitude: lat,
          longitude: lon,
        });
      },
      (err) => {
        // Restore poster if we already had valid live data, else show clear error
        if (state.hours.length) {
          hideStatusPosters();
          el.wittyTip.textContent = err.code === 1
            ? 'Location permission denied — no worries, search any city up top!'
            : "Couldn't pin down GPS right now. Try searching a city instead!";
        } else {
          showError(
            'Location blocked.',
            err.code === 1
              ? 'Permission to read your location was denied. Search a city name or retry with the default city.'
              : 'Could not read your device location. Try searching a city name above.'
          );
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }

  /* ---------- Wire all event listeners ---------- */
  function bindEvents() {
    // Unit toggle (°C / °F)
    el.unitToggle.addEventListener('click', () => {
      state.unit = state.unit === 'C' ? 'F' : 'C';
      saveUnit(state.unit);
      renderAll();
    });

    // Geolocation buttons
    el.locateBtn.addEventListener('click', useCurrentLocation);
    el.errorLocateBtn.addEventListener('click', useCurrentLocation);
    el.retryBtn.addEventListener('click', () => loadCityWeather(state.city));

    // Snap back to live hour 0
    el.snapNowBtn.addEventListener('click', () => {
      state.selectedHourIdx = 0;
      renderSelectedHour();
    });

    // 24-hour ribbon drag, click & keyboard scrub
    el.ribbonTrack.addEventListener('pointerdown', (e) => {
      state.draggingRibbon = true;
      el.ribbonTrack.setPointerCapture(e.pointerId);
      selectHourByPointer(e.clientX);
    });
    el.ribbonTrack.addEventListener('pointermove', (e) => {
      if (!state.draggingRibbon) return;
      selectHourByPointer(e.clientX);
    });
    el.ribbonTrack.addEventListener('pointerup', (e) => {
      state.draggingRibbon = false;
      try { el.ribbonTrack.releasePointerCapture(e.pointerId); } catch (_) {}
    });
    el.ribbonTrack.addEventListener('pointercancel', () => {
      state.draggingRibbon = false;
    });
    el.ribbonTrack.addEventListener('keydown', (e) => {
      if (!state.hours.length) return;
      let next = state.selectedHourIdx;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next += 1;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next -= 1;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = state.hours.length - 1;
      else return;
      e.preventDefault();
      state.selectedHourIdx = Math.max(0, Math.min(state.hours.length - 1, next));
      renderSelectedHour();
    });

    // 7-day forecast interactive ticket selection
    el.forecastList.addEventListener('click', (e) => {
      const btn = e.target.closest('.forecast-row-btn');
      if (!btn) return;
      state.selectedDayIdx = Number(btn.dataset.dayIdx);
      renderForecast();
    });

    // City search input + debounce + keyboard nav
    el.searchInput.addEventListener('input', () => {
      const q = el.searchInput.value.trim();
      el.searchClear.hidden = !q;
      clearTimeout(searchTimer);
      if (q.length < 2) {
        closeSearchDropdown();
        return;
      }
      searchTimer = setTimeout(() => runGeoSearch(q), 300);
    });

    el.searchInput.addEventListener('keydown', (e) => {
      if (el.searchDropdown.hidden || !state.searchResults.length) {
        if (e.key === 'Enter') {
          const q = el.searchInput.value.trim();
          if (q.length >= 2) {
            e.preventDefault();
            clearTimeout(searchTimer);
            runGeoSearch(q);
          }
        } else if (e.key === 'Escape') {
          closeSearchDropdown();
        }
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        state.activeSearchIdx = (state.activeSearchIdx + 1) % state.searchResults.length;
        renderSearchDropdown(state.searchResults);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        state.activeSearchIdx = (state.activeSearchIdx - 1 + state.searchResults.length) % state.searchResults.length;
        renderSearchDropdown(state.searchResults);
      } else if (e.key === 'Enter' && state.activeSearchIdx >= 0) {
        e.preventDefault();
        chooseSearchResult(state.activeSearchIdx);
      } else if (e.key === 'Escape') {
        closeSearchDropdown();
      }
    });

    el.searchClear.addEventListener('click', () => {
      el.searchInput.value = '';
      el.searchClear.hidden = true;
      closeSearchDropdown();
      el.searchInput.focus();
    });

    el.searchDropdown.addEventListener('click', (e) => {
      const opt = e.target.closest('.search-option');
      if (!opt) return;
      chooseSearchResult(Number(opt.dataset.searchIdx));
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-wrap')) closeSearchDropdown();
    });

    // Keep ribbon playhead, AQI marker, and mobile particle density synced cleanly on resize
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const nowMobile = window.matchMedia('(max-width: 640px)').matches;
        const densityChanged = nowMobile !== state.isMobile;
        state.isMobile = nowMobile;
        if (state.hours.length) {
          updateRibbonHighlight();
          const h = state.hours[state.selectedHourIdx] || state.hours[0];
          updateAqiMarker(h.usAqi);
          if (densityChanged) {
            state.lastSkyKey = '';
            renderSelectedHour();
          }
        }
      }, 120);
    });

    // Pause all CSS animations when the browser tab is hidden (zero wasted CPU/battery)
    const syncTabVisibility = () => {
      el.html.classList.toggle('is-tab-hidden', document.hidden);
    };
    document.addEventListener('visibilitychange', syncTabVisibility);
    syncTabVisibility();
  }

  /* ---------- Boot ---------- */
  initStickers();
  bindEvents();
  syncUnitButton();
  loadCityWeather(state.city);
})();
