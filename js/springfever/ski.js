// SpringFever — onglet « Ski de rando » : journées favorables sur les lieux CartoPy.
// Prévisions Open-Meteo (14 jours + 3 jours passés pour la neige fraîche).
import { loadPlaces } from '../places-store.js';
import { CATEGORIES } from '../cartopy-categories.js';

const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';
const MOUNTAIN_CATEGORIES = ['sommet', 'col', 'refuge', 'cabane', 'bivouac', 'parking'];
const DAY_START = 8; // créneau de sortie évalué : 8 h – 16 h (heure locale)
const DAY_END = 16;
const STORE_KEY = 'sf-ski-place';

export const SKI_DEFAULTS = {
  min_snow_cm: 30, // neige au sol à 8 h
  max_wind_kmh: 30, // vent moyen max dans la journée
  max_precip_mm: 1, // pluie/neige tombant pendant la sortie
  max_cloud_pct: 60, // nébulosité moyenne
  max_freezing_m: 2800, // isotherme 0 °C max (au-delà : neige vite lourde)
};

const $ = (id) => document.getElementById(id);

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function readStore() {
  try {
    return localStorage.getItem(STORE_KEY);
  } catch {
    return null;
  }
}

function writeStore(v) {
  try {
    localStorage.setItem(STORE_KEY, v);
  } catch {
    /* ignore */
  }
}

async function fetchSnowForecast(place) {
  const params = new URLSearchParams({
    latitude: place.lat,
    longitude: place.lon,
    hourly: 'snow_depth,snowfall,precipitation,wind_speed_10m,wind_gusts_10m,cloud_cover,freezing_level_height,temperature_2m',
    timezone: 'auto',
    wind_speed_unit: 'kmh',
    forecast_days: 14,
    past_days: 3,
  });
  // Altitude du lieu : température et neige ramenées à cette altitude plutôt qu'à celle de la maille.
  if (Number.isFinite(place.altitude)) params.set('elevation', Math.round(place.altitude));
  const res = await fetch(`${OPEN_METEO_URL}?${params}`);
  if (!res.ok) throw new Error(`Open-Meteo a répondu ${res.status}`);
  return res.json();
}

const sum = (a) => a.reduce((s, v) => s + v, 0);
const max = (a) => Math.max(...a);
const mean = (a) => sum(a) / a.length;
const known = (a) => a.filter((v) => v != null && Number.isFinite(v));

// Une entrée par jour à venir : mesures du créneau 8 h – 16 h et verdict.
export function evaluateDays(raw, criteria, todayIso) {
  const h = raw.hourly;
  const idx = new Map(h.time.map((t, i) => [t, i]));
  const days = [...new Set(h.time.map((t) => t.slice(0, 10)))].filter((d) => d >= todayIso);
  const out = [];
  for (const day of days) {
    const hours = [];
    for (let hr = DAY_START; hr <= DAY_END; hr++) {
      const i = idx.get(`${day}T${String(hr).padStart(2, '0')}:00`);
      if (i !== undefined) hours.push(i);
    }
    if (!hours.length) continue;
    const startI = hours[0];
    const pick = (key) => known(hours.map((i) => h[key]?.[i]));

    const depth = h.snow_depth?.[startI];
    const snowCm = depth == null ? null : Math.round(depth * 100);
    const fresh = known(h.snowfall?.slice(Math.max(0, startI - 72), startI) ?? []);
    const freshCm = fresh.length ? Math.round(sum(fresh)) : null;
    const wind = pick('wind_speed_10m');
    const gust = pick('wind_gusts_10m');
    const precip = pick('precipitation');
    const cloud = pick('cloud_cover');
    const freezing = pick('freezing_level_height');
    const temp = pick('temperature_2m');

    const m = {
      snowCm,
      freshCm,
      windMax: wind.length ? Math.round(max(wind)) : null,
      gustMax: gust.length ? Math.round(max(gust)) : null,
      precipMm: precip.length ? Math.round(sum(precip) * 10) / 10 : null,
      cloudPct: cloud.length ? Math.round(mean(cloud)) : null,
      freezingM: freezing.length ? Math.round(max(freezing) / 50) * 50 : null,
      tempMin: temp.length ? Math.round(Math.min(...temp)) : null,
    };

    // Un critère dont la donnée manque n'empêche pas le « go », mais il est signalé.
    const fails = [];
    const missing = [];
    const test = (value, ok, failLabel, dataLabel) => {
      if (value == null) missing.push(dataLabel);
      else if (!ok(value)) fails.push(failLabel);
    };
    test(m.snowCm, (v) => v >= criteria.min_snow_cm, 'neige insuffisante', 'neige au sol');
    test(m.windMax, (v) => v <= criteria.max_wind_kmh, 'vent', 'vent');
    test(m.precipMm, (v) => v <= criteria.max_precip_mm, 'précipitations', 'précipitations');
    test(m.cloudPct, (v) => v <= criteria.max_cloud_pct, 'nuages', 'nuages');
    test(m.freezingM, (v) => v <= criteria.max_freezing_m, 'isotherme haut', 'isotherme');

    out.push({ day, ...m, go: fails.length === 0, fails, missing });
  }
  return out;
}

function formatDay(isoDay) {
  return new Date(`${isoDay}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

function render(days) {
  const el = $('ski-results');
  if (!days.length) {
    el.innerHTML = '<p>Pas de prévisions disponibles.</p>';
    return;
  }
  const goCount = days.filter((d) => d.go).length;
  const val = (v, unit) => (v == null ? '?' : `${String(v).replace('.', ',')}${unit}`);
  el.innerHTML =
    `<p class="ski-summary">${goCount ? `${goCount} journée(s) favorable(s) sur ${days.length}` : `Aucune journée favorable dans les ${days.length} prochains jours.`}</p>` +
    days
      .map(
        (d) => `<div class="ski-day${d.go ? ' go' : ''}">
        <div class="ski-day-head"><strong>${escapeHtml(formatDay(d.day))}</strong>
          <span class="ski-verdict">${d.go ? 'GO' : escapeHtml(d.fails.join(', '))}</span></div>
        <div class="ski-stats">
          <span>Neige ${val(d.snowCm, ' cm')}</span>
          <span>Fraîche 72 h ${val(d.freshCm, ' cm')}</span>
          <span>Vent ${val(d.windMax, ' km/h')}${d.gustMax != null ? ` (raf. ${d.gustMax})` : ''}</span>
          <span>Précip. ${val(d.precipMm, ' mm')}</span>
          <span>Nuages ${val(d.cloudPct, ' %')}</span>
          <span>Iso 0 °C ${val(d.freezingM, ' m')}</span>
          <span>T min ${val(d.tempMin, ' °C')}</span>
        </div>
        ${d.missing.length ? `<div class="ski-missing">Donnée absente : ${escapeHtml(d.missing.join(', '))}</div>` : ''}
      </div>`
      )
      .join('');
}

function readCriteria() {
  const c = {};
  for (const k of Object.keys(SKI_DEFAULTS)) c[k] = Number($(`ski-${k}`).value);
  return c;
}

function todayLocalIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

let places = [];
let started = false;

async function loadForecast() {
  const place = places.find((p) => p.id === $('ski-place').value);
  if (!place) return;
  writeStore(place.id);
  $('ski-status').textContent = 'Chargement…';
  $('ski-results').innerHTML = '';
  try {
    const raw = await fetchSnowForecast(place);
    render(evaluateDays(raw, readCriteria(), todayLocalIso()));
    const alt = Number.isFinite(place.altitude) ? ` — prévisions à ${Math.round(place.altitude)} m` : '';
    $('ski-status').textContent = `${place.name}${alt}`;
  } catch (err) {
    $('ski-status').textContent = `Erreur : ${err.message}`;
  }
}

// Appelé à la première ouverture de l'onglet.
export async function startSki() {
  if (started) return;
  started = true;
  for (const [k, v] of Object.entries(SKI_DEFAULTS)) $(`ski-${k}`).value = v;
  $('ski-status').textContent = 'Chargement des lieux…';
  try {
    const data = await loadPlaces();
    places = data.points
      .filter((p) => MOUNTAIN_CATEGORIES.includes(p.category))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  } catch (err) {
    const login = err.code === 'auth' ? ' <a href="sorties.html">Se connecter</a>' : '';
    $('ski-status').innerHTML = `${escapeHtml(err.message)}${login}`;
    return;
  }
  if (!places.length) {
    $('ski-status').textContent = 'Aucun lieu de montagne dans CartoPy.';
    return;
  }
  $('ski-place').innerHTML = MOUNTAIN_CATEGORIES.map((cat) => {
    const list = places.filter((p) => p.category === cat);
    if (!list.length) return '';
    const opts = list
      .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}${Number.isFinite(p.altitude) ? ` (${Math.round(p.altitude)} m)` : ''}</option>`)
      .join('');
    return `<optgroup label="${escapeHtml(CATEGORIES[cat]?.label || cat)}">${opts}</optgroup>`;
  }).join('');
  const saved = readStore();
  const first = places.find((p) => p.id === saved) || places.find((p) => p.category === 'sommet') || places[0];
  $('ski-place').value = first.id;
  $('ski-place').addEventListener('change', loadForecast);
  $('ski-form').addEventListener('submit', (e) => {
    e.preventDefault();
    loadForecast();
  });
  await loadForecast();
}
