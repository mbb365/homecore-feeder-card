// HomeCore Feeder: a card for a pet feeder (the Aqara Smart Pet Feeder C1 over Zigbee2MQTT, or anything shaped the
// same), in HomeCore's one shape: the head (an icon button, the name, a line under it, ⋯), the Space (the drawing:
// the pet by its feeder; tap the pet to feed), then the controls (the serving, the next meal). ⋯ or the next meal
// opens the popup: Meal times, Eaten (a fortnight of bars, the feed log, each day) and Settings (child lock, the
// feeder's light, the pet's name, its two photos, the MQTT topic).
//
//   type: custom:homecore-feeder-card
//   entity: button.kitchen_feeder_feed      # the Feed button (or the feed select); its siblings are found by name
//   pet: Vanya                               # optional; Settings can set it too
//   photo_hungry: /local/pets/milo-hungry.png   # optional: your own pet, cut out, hungry…
//   photo_fed: /local/pets/milo-fed.png         # …and fed (or choose both in Settings; those win)
//   topic: zigbee2mqtt/Kitchen feeder/set    # optional: where meal times go (default: the device's name)
//
// A feeder is `button.<x>_feed` or `select.<x>_feed` with `number.<x>_serving_size` beside it; also read when there:
// sensor feeding_source / feeding_size / portions_per_day / weight_per_day, select mode, number portion_weight,
// binary_sensor error, switch child_lock / led_indicator. Meal times live in the card (Home Assistant's user data,
// key `homecore_feeder`) because Zigbee2MQTT's schedule is write-only, and go to the device over MQTT when changed.
import css from './styles.css?inline';
import { createFeederArt } from './feeder-art.js';

const VERSION = '0.5.0';
const PREFS_KEY = 'homecore_feeder';
const FEED_SHOW = 7000; // the pet eats for this long after a feed
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cap = (s) => { const t = String(s ?? '').replace(/_/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1); };
const svg = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
const I = {
  cat: svg('M12,8L10.67,8.09C9.81,7.07 7.4,4.5 5,4.5C5,4.5 3.03,7.46 4.96,11.41C4.41,12.24 4.07,12.67 4,13.66L2.07,13.95L2.28,14.93L4.04,14.67L4.18,15.38L2.61,16.32L3.08,17.21L4.53,16.32C5.68,18.76 8.59,20 12,20C15.41,20 18.32,18.76 19.47,16.32L20.92,17.21L21.39,16.32L19.82,15.38L19.96,14.67L21.72,14.93L21.93,13.95L20,13.66C19.93,12.67 19.59,12.24 19.04,11.41C20.97,7.46 19,4.5 19,4.5C16.6,4.5 14.19,7.07 13.33,8.09L12,8M9,11A1,1 0 0,1 10,12A1,1 0 0,1 9,13A1,1 0 0,1 8,12A1,1 0 0,1 9,11M15,11A1,1 0 0,1 16,12A1,1 0 0,1 15,13A1,1 0 0,1 14,12A1,1 0 0,1 15,11M11,14H13L12.3,15.39C12.5,16.03 13.06,16.5 13.75,16.5A1.5,1.5 0 0,0 15.25,15H15.75A2,2 0 0,1 13.75,17C13,17 12.35,16.59 12,16V16H12C11.65,16.59 11,17 10.25,17A2,2 0 0,1 8.25,15H8.75A1.5,1.5 0 0,0 10.25,16.5C10.94,16.5 11.5,16.03 11.7,15.39L11,14Z'),
  clock: svg('M12,20A8,8 0 0,0 20,12A8,8 0 0,0 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22C6.47,22 2,17.5 2,12A10,10 0 0,1 12,2M12.5,7V12.25L17,14.92L16.25,16.15L11,13V7H12.5Z'),
  bars: svg('M22,21H2V3H4V19H6V10H10V19H12V6H16V19H18V14H22V21Z'),
  cog: svg('M12,15.5A3.5,3.5 0 0,1 8.5,12A3.5,3.5 0 0,1 12,8.5A3.5,3.5 0 0,1 15.5,12A3.5,3.5 0 0,1 12,15.5M19.43,12.97C19.47,12.65 19.5,12.33 19.5,12C19.5,11.67 19.47,11.34 19.43,11L21.54,9.37C21.73,9.22 21.78,8.95 21.66,8.73L19.66,5.27C19.54,5.05 19.27,4.96 19.05,5.05L16.56,6.05C16.04,5.66 15.5,5.32 14.87,5.07L14.5,2.42C14.46,2.18 14.25,2 14,2H10C9.75,2 9.54,2.18 9.5,2.42L9.13,5.07C8.5,5.32 7.96,5.66 7.44,6.05L4.95,5.05C4.73,4.96 4.46,5.05 4.34,5.27L2.34,8.73C2.21,8.95 2.27,9.22 2.46,9.37L4.57,11C4.53,11.34 4.5,11.67 4.5,12C4.5,12.33 4.53,12.65 4.57,12.97L2.46,14.63C2.27,14.78 2.21,15.05 2.34,15.27L4.34,18.73C4.46,18.95 4.73,19.03 4.95,18.95L7.44,17.94C7.96,18.34 8.5,18.68 9.13,18.93L9.5,21.58C9.54,21.82 9.75,22 10,22H14C14.25,22 14.46,21.82 14.5,21.58L14.87,18.93C15.5,18.67 16.04,18.34 16.56,17.94L19.05,18.95C19.27,19.03 19.54,18.95 19.66,18.73L21.66,15.27C21.78,15.05 21.73,14.78 21.54,14.63L19.43,12.97Z'),
  more: svg('M16,12A2,2 0 0,1 18,10A2,2 0 0,1 20,12A2,2 0 0,1 18,14A2,2 0 0,1 16,12M10,12A2,2 0 0,1 12,10A2,2 0 0,1 14,12A2,2 0 0,1 12,14A2,2 0 0,1 10,12M4,12A2,2 0 0,1 6,10A2,2 0 0,1 8,12A2,2 0 0,1 6,14A2,2 0 0,1 4,12Z'),
  tune: svg('M3,17V19H9V17H3M3,5V7H13V5H3M13,21V19H21V17H13V15H11V21H13M7,9V11H3V13H7V15H9V9H7M21,13V11H11V13H21M15,9H17V7H21V5H17V3H15V9Z'),
  pencil: svg('M20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18,2.9 17.35,2.9 16.96,3.29L15.12,5.12L18.87,8.87M3,17.25V21H6.75L17.81,9.93L14.06,6.18L3,17.25Z'),
  close: svg('M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z'),
  chevron: svg('M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z'),
  plus: svg('M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z'),
  minus: svg('M5 11h14v2H5z'),
};
const DAYS_WORDS = { everyday: 'Every day', workdays: 'Weekdays', weekend: 'Weekends' };
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const onDay = (days, day) => days === 'everyday' || (days === 'workdays' && day >= 1 && day <= 5) || (days === 'weekend' && (day === 0 || day === 6)) || String(days || '').split('-').includes(DAY_KEYS[day]);
const portionsWord = (n) => n + (n === 1 ? ' portion' : ' portions');
const startOfDay = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const clock = (t) => new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
const agoShort = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 120 ? m + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
const agoFigure = (t, ago = ' ago') => { if (!t) return 'Never'; const m = Math.round((Date.now() - t) / 60000); if (m < 1) return 'Just now'; if (m < 60) return m + ' min' + ago; if (m < 1440) { const h = Math.floor(m / 60), r = m % 60; return h + ' h' + (r ? ' ' + r + ' min' : '') + ago; } return Math.round(m / 1440) + ' d' + ago; };
// the Feed control: a button named feed, or a select with a START option (Zigbee2MQTT's way)
const isFeedId = (id, states) => (/^button\..*feed/.test(id) && !/feeding/.test(id)) || (id.startsWith('select.') && (/_feed$/.test(id) || (states[id]?.attributes?.options || []).includes('START')));
// the feeder's other parts, by the words in their entity ids (Zigbee2MQTT's and ZHA's)
const PARTS = { source: [/feeding_source/, 'sensor'], size: [/feeding_size/, 'sensor'], portions: [/portions_per_day|portions_dispensed/, 'sensor'], weight: [/weight_per_day|weight_dispensed/, 'sensor'], mode: [/mode/, 'select'], serving: [/serving/, 'number'], gram: [/portion_weight/, 'number'], error: [/error|problem/, 'binary_sensor'], lock: [/child_lock/, 'switch'], led: [/led|indicator/, 'switch'] };
// the entities of the device picked (or of the Feed entity's device, from the registry Home Assistant hands cards);
// without a registry, those whose ids start like the Feed entity's
function entitiesOf(hass, config) {
  const reg = hass?.entities || {}, states = hass?.states || {}, dev = config.device || (config.entity && reg[config.entity]?.device_id);
  if (dev) { const ids = Object.keys(reg).filter((id) => reg[id].device_id === dev && states[id]); if (ids.length) return ids; }
  if (!config.entity) return [];
  const b = config.entity.slice(config.entity.indexOf('.') + 1).replace(/_?feed$/, '');
  return Object.keys(states).filter((id) => id.slice(id.indexOf('.') + 1).startsWith(b));
}
function feederOf(hass, config) {
  const ids = entitiesOf(hass, config), states = hass?.states || {};
  const key = (config.entity && states[config.entity] && isFeedId(config.entity, states) ? config.entity : null) || ids.find((id) => isFeedId(id, states)) || null;
  const f = { key, device: config.device || (key && hass?.entities?.[key]?.device_id) || null };
  for (const [part, [re, domain]] of Object.entries(PARTS)) f[part] = ids.find((id) => id.startsWith(domain + '.') && id !== key && re.test(id.slice(id.indexOf('.') + 1))) || null;
  return f;
}
// the feeder's schedule, as Zigbee2MQTT writes it to the Lumi cluster's 0xFFF1: 00 02 <seq>, the attribute 0x080008C8
// big-endian, the length, then each meal as five hex bytes (days bits, hour, minute, portions, 0) joined by commas, and a 0
const DAY_BITS = { mon: 1, tue: 2, wed: 4, thu: 8, fri: 16, sat: 32, sun: 64 };
const daysByte = (days) => days === 'everyday' ? 0x7f : days === 'workdays' ? 0x1f : days === 'weekend' ? 0x60 : (String(days || '').split('-').reduce((b, d) => b | (DAY_BITS[d] || 0), 0) || 0x7f);
const hex2 = (n) => (n & 255).toString(16).padStart(2, '0');
function feederScheduleHex(meals) {
  const items = meals.map((m) => { const [h, mi] = m.time.split(':').map(Number); return [daysByte(m.days), h, mi, m.size, 0].map(hex2).join(''); }).join(',');
  const body = [...new TextEncoder().encode(items), 0];
  return [0, 2, Math.floor(Math.random() * 256), 0x08, 0x00, 0x08, 0xc8, body.length, ...body].map(hex2).join('');
}
// what the household shares (the schedule, the pet's name) lives in an input_text helper named after the feeder,
// `input_text.homecore_feeder_<feeder>`, which the card makes the first time an admin saves; everyone's card reads
// it. Packed to fit a helper's 255 characters: v1;pet=Vanya;m=07:00,2,e;m=18:30,3,k  (e every day, w weekdays, k weekends)
const slug = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
const DAY_CODES = { everyday: 'e', workdays: 'w', weekend: 'k' };
const DAY_WORDS = { e: 'everyday', w: 'workdays', k: 'weekend' };
function packShared(meals, pet) {
  const parts = ['v1'];
  if (pet) parts.push('pet=' + pet.replace(/[;,=]/g, ' ').slice(0, 24));
  for (const m of meals) parts.push('m=' + m.time + ',' + m.size + ',' + (DAY_CODES[m.days] || m.days));
  return parts.join(';').slice(0, 255);
}
function unpackShared(text) {
  if (!/^v1(;|$)/.test(String(text || ''))) return null;
  const out = { meals: [] };
  for (const part of String(text).split(';').slice(1)) {
    if (part.startsWith('pet=')) out.pet = part.slice(4);
    else if (part.startsWith('m=')) { const [time, size, days] = part.slice(2).split(','); if (/^\d\d:\d\d$/.test(time)) out.meals.push({ time, size: Math.max(1, Math.min(10, Number(size) || 1)), days: DAY_WORDS[days] || days || 'everyday' }); }
  }
  return out;
}
const PAGES = [['Control', I.tune], ['Scheduler', I.clock], ['Eaten', I.bars], ['Settings', I.cog]];
const pageTitle = (i) => '<h2 class="pageTitle">' + PAGES[i][0] + '</h2>';
const PART_WORDS = [['key', 'Feed'], ['serving', 'Serving size'], ['gram', 'Portion weight'], ['mode', 'Mode'], ['portions', 'Portions today'], ['weight', 'Weight today'], ['size', 'Last feeding size'], ['source', 'Last feeding source'], ['error', 'Error'], ['lock', 'Child lock'], ['led', 'Light']];
const feedIds = (hass) => Object.keys(hass?.states || {}).filter((id) => isFeedId(id, hass.states));

// Fonts declared inside a shadow root are ignored, so Inter and Geist are added to the page once
function loadFonts() {
  if (document.getElementById('homecore-fonts') || document.getElementById('homecore-feeder-fonts')) return;
  const link = document.createElement('link');
  link.id = 'homecore-feeder-fonts';
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700;900&family=Inter:wght@400;500;600;700;800;900&display=swap';
  document.head.appendChild(link);
}

class HomeCoreFeederCard extends HTMLElement {
  static getStubConfig(hass) {
    const key = feedIds(hass)[0], device = key && hass.entities?.[key]?.device_id;
    return device ? { device } : { entity: key || 'button.feeder_feed' };
  }
  static getConfigElement() { return document.createElement('homecore-feeder-card-editor'); }

  setConfig(config) {
    if (!config?.device && !config?.entity) throw new Error('Pick the feeder: device, or entity (its Feed button, like button.kitchen_feeder_feed)');
    this._config = { ...config };
    this._fc = null;
    if (this._root) this._render(true);
  }
  getCardSize() { return 6; }
  getGridOptions() { return { columns: 6, min_columns: 4, rows: 'auto' }; }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) { this._init(); return; }
    if (hass.states !== this._states) { this._states = hass.states; this._noteFeed(); this._render(); }
  }
  // Home Assistant moves cards about the page (sections, the editor); the drawing stays through that, only the clock stops
  connectedCallback() { if (this._root && !this._tick) { this._tick = setInterval(() => this._render(), 30000); this._render(); } }
  disconnectedCallback() { clearInterval(this._tick); this._tick = 0; }

  /* ------------------------------------------------------------------ the feeder's entities and figures */
  get key() { return this._f().key; }
  _st(id) { return this._states?.[id]; }
  _attr(id) { return this._st(id)?.attributes || {}; }
  _num(id, fallback) { const v = Number(this._st(id)?.state); return Number.isFinite(v) ? v : fallback; }
  _f() {
    const c = this._fc;
    if (c && c.states === this._states && c.config === this._config && c.reg === this._hass?.entities) return c.f;
    const f = feederOf(this._hass, this._config);
    this._fc = { states: this._states, config: this._config, reg: this._hass?.entities, f };
    return f;
  }
  get _pk() { return this.key || this._config.device || this._config.entity; }
  get _p() { return this._prefs.feeders?.[this._pk] || {}; }
  _setPrefs(patch) {
    this._prefs = { ...this._prefs, feeders: { ...(this._prefs.feeders || {}), [this._pk]: { ...this._p, ...patch } } };
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => { try { localStorage.setItem('homecore-feeder:' + PREFS_KEY, JSON.stringify(this._prefs)); } catch { /* fine */ } Promise.resolve().then(() => this._hass.callWS({ type: 'frontend/set_user_data', key: PREFS_KEY, value: this._prefs })).catch(() => {}); }, 400);
  }
  async _loadPrefs() {
    let v = null;
    try { v = (await this._hass.callWS({ type: 'frontend/get_user_data', key: PREFS_KEY }))?.value; } catch { /* not signed in as a user with data: the browser's copy */ }
    if (!v) { try { v = JSON.parse(localStorage.getItem('homecore-feeder:' + PREFS_KEY)); } catch { /* none */ } }
    this._prefs = v && typeof v === 'object' ? v : {};
    this._prefsReady = true;
    this._render(true);
  }
  _dev() { return this._hass?.devices?.[this._f().device]; }
  _name() { const d = this._dev(); return this._config.name || d?.name_by_user || d?.name || (this._attr(this.key).friendly_name || this.key || '').replace(/\s*feed$/i, '') || 'Feeder'; }
  _pet() { return this._shared()?.pet || this._p.pet || this._config.pet || this._attr(this.key).pet || 'Vanya'; }
  // the household's helper: read from its state; made (admins only) when first needed
  _sharedId() { const d = this._dev(); return 'input_text.homecore_feeder_' + (slug(d?.name_by_user || d?.name) || slug(this.key || this._config.entity || 'feeder')); }
  _shared() { const st = this._st(this._sharedId()); return st ? unpackShared(st.state) : null; }
  async _saveShared(patch) {
    const id = this._sharedId(), cur = this._shared() || {}, meals = patch.meals || cur.meals || this._p.meals || [], pet = 'pet' in patch ? patch.pet : cur.pet || this._p.pet;
    const value = packShared(meals, pet);
    if (!this._st(id)) {
      if (!this._hass.user?.is_admin) return false;
      const d = this._dev(), name = 'HomeCore feeder ' + (d?.name_by_user || d?.name || this._name());
      try { await this._hass.callWS({ type: 'input_text/create', name, max: 255, initial: value, icon: 'mdi:cat' }); } catch (e) { console.warn('homecore-feeder-card: no shared helper', e); return false; }
      return true;
    }
    await this._hass.callService('input_text', 'set_value', { entity_id: id, value });
    return true;
  }
  _serving() { const f = this._f(); return { n: Math.max(1, Math.round(this._num(f.serving, 1))), g: Math.max(1, Math.round(this._num(f.gram, 8))) }; }
  // when the pet was last fed: the button's last press, or the last time the day's portions went up
  _lastFed() {
    const f = this._f(), ts = [Date.parse(this._st(this.key)?.state), f.portions && this._num(f.portions, 0) > 0 ? Date.parse(this._st(f.portions).last_changed) : NaN].filter(Number.isFinite);
    return ts.length ? Math.max(...ts) : null;
  }
  _todayGrams() { const f = this._f(); return Math.round(f.weight ? this._num(f.weight, 0) : this._num(f.portions, 0) * this._serving().g); }
  _isFeeding() { return Date.now() - (this._feedingAt || 0) < FEED_SHOW; }
  _hours() { const t = this._lastFed(); return t ? (Date.now() - t) / 36e5 : Infinity; }
  _photos() {
    const p = this._p.photos || {}, c = this._config;
    const hungry = p.hungry || c.photo_hungry || '', fed = p.fed || c.photo_fed || '';
    return hungry || fed ? { hungry, fed } : null;
  }
  _view() {
    const t = this._lastFed(), h = this._hours(), alert = this._alert();
    return { pet: this._pet(), feeding: this._isFeeding(), fullness: t ? Math.max(0.08, Math.min(1, 1 - h / 7)) : 0.1, hunger: t ? Math.max(0, Math.min(1, h - 0.5)) : 1, rage: t ? Math.max(0, Math.min(1, h - 2)) : 0,
      hungry: alert?.kind === 'missed', fed: t ? agoFigure(t) : 'Not yet', today: this._todayGrams() + ' g', photos: this._photos() };
  }
  _meals() {
    const sched = this._attr(this.key).schedule;
    const list = this._shared()?.meals || this._p.meals || (Array.isArray(sched) ? sched : []).map((m) => ({ time: String(m.hour).padStart(2, '0') + ':' + String(m.minute).padStart(2, '0'), size: Number(m.size) || 1, days: m.days || 'everyday' }));
    return [...list].sort((a, b) => a.time.localeCompare(b.time));
  }
  _mealsSorted() { return this._meals(); }
  _nextMeal() {
    const meals = this._mealsSorted(), now = new Date();
    for (let d = 0; d < 8; d++) for (const m of meals) {
      if (!onDay(m.days, (now.getDay() + d) % 7)) continue;
      const [h, mi] = m.time.split(':').map(Number), at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, h, mi);
      if (at > now) return { ...m, at: +at, inDays: d };
    }
    return null;
  }
  _nextText() {
    const n = this._nextMeal();
    if (!n) return { label: 'Scheduler', text: 'No meals yet' };
    return { label: n.inDays === 0 ? 'Next meal' : n.inDays === 1 ? 'Next meal, tomorrow' : 'Next meal, ' + new Date(n.at).toLocaleDateString(undefined, { weekday: 'long' }), text: n.time + ' · ' + portionsWord(n.size) };
  }
  // something wrong: the feeder's own error, or a meal time gone by without a feed (20 minutes on, for up to 12 hours)
  _alert() {
    const f = this._f();
    if (f.error && this._st(f.error).state === 'on') return { kind: 'error', text: 'Feeder error' };
    const now = Date.now(), fed = this._lastFed() || 0, day = new Date();
    for (const back of [0, 1]) for (const m of this._mealsSorted()) {
      if (!onDay(m.days, (day.getDay() + 7 - back) % 7)) continue;
      const [h, mi] = m.time.split(':').map(Number), at = new Date(day.getFullYear(), day.getMonth(), day.getDate() - back, h, mi).getTime();
      if (now - at > 20 * 60000 && now - at < 12 * 3600000 && fed < at) return { kind: 'missed', text: 'Missed the ' + m.time + ' meal' };
    }
    return null;
  }
  _log() {
    const seen = new Set(), own = Array.isArray(this._attr(this.key).feeds) ? this._attr(this.key).feeds : [];
    return [...(this._p.log || []), ...own].filter((x) => x && Number.isFinite(x.at) && !seen.has(x.at) && seen.add(x.at)).sort((a, b) => b.at - a.at);
  }
  // a feed that just happened, here or anywhere: the drawing eats, the line says so for a moment, the log gets it
  _noteFeed() {
    const t = this._lastFed(), was = this._feedSeen;
    this._feedSeen = t;
    if (was === undefined || t == null || t === was || Date.now() - t > 60000) return;
    this._feedingAt = Date.now();
    const f = this._f();
    if (!this._log().some((x) => Math.abs(x.at - t) < 5000)) this._setPrefs({ log: [...(this._p.log || []), { at: t, portions: Math.round(this._num(f.size, this._serving().n)), by: this._st(f.source)?.state || 'button' }].slice(-60) });
    this._arts.forEach((a) => a.feed(this._serving().n));
    setTimeout(() => this._render(), FEED_SHOW + 50);
  }

  /* ------------------------------------------------------------------ doing things */
  _call(domain, service, data) { return Promise.resolve().then(() => this._hass.callService(domain, service, data)).catch((e) => console.warn('homecore-feeder-card', e)); }
  _feed() {
    if (this._isFeeding()) return;
    const key = this.key;
    if (key.startsWith('select.')) this._call('select', 'select_option', { entity_id: key, option: 'START' });
    else this._call('button', 'press', { entity_id: key });
  }
  _setServing(n) { const f = this._f(); if (f.serving) this._call('number', 'set_value', { entity_id: f.serving, value: Math.max(1, Math.min(10, n)) }); }
  // the meal times go to the device over MQTT (Zigbee2MQTT's schedule is write-only), at zigbee2mqtt/<device name>/set
  // unless Settings or the card's config name another topic
  _pushMeals(meals) {
    const list = [...meals].sort((a, b) => a.time.localeCompare(b.time));
    this._setPrefs({ meals: list });
    this._saveShared({ meals: list }).catch((e) => console.warn('homecore-feeder-card: shared save', e));
    const schedule = list.map((m) => { const [h, mi] = m.time.split(':').map(Number); return { days: m.days, hour: h, minute: mi, size: m.size }; });
    const dev = this._dev();
    const topic = this._p.topic || this._config.topic || 'zigbee2mqtt/' + (dev?.name_by_user || dev?.name || this._name()) + '/set';
    const way = this._scheduleWay();
    // the write's result shows on the Scheduler page, so a refusal is not silent
    const sent = way === 'mqtt' ? this._hass.callService('mqtt', 'publish', { topic, payload: JSON.stringify({ schedule }) })
      // ZHA has no schedule entity, so the frame goes to the feeder's Lumi cluster itself, as Zigbee2MQTT sends it
      : way === 'zha' ? this._hass.callService('zha', 'set_zigbee_cluster_attribute', { ieee: this._zhaIeee(), endpoint_id: 1, cluster_id: 0xFCC0, cluster_type: 'in', attribute: 0xFFF1, value: feederScheduleHex(list), manufacturer: 0x115F }) : null;
    if (sent) {
      this._wrote = { at: Date.now(), way, pending: true };
      Promise.resolve(sent).then(() => {
        this._wrote = { at: Date.now(), way, ok: true };
        // the feeder follows its schedule only in schedule mode; set once the schedule is really on it
        const f = this._f(), modeOpt = f.mode && (this._attr(f.mode).options || []).find((o) => /^schedule$/i.test(o));
        if (modeOpt && !/^schedule$/i.test(this._st(f.mode).state)) this._call('select', 'select_option', { entity_id: f.mode, option: modeOpt });
      }, (e) => { console.warn('homecore-feeder-card: schedule not written', e); this._wrote = { at: Date.now(), way, ok: false, error: e?.message || e?.body?.message || String(e) }; }).then(() => this._render(true));
    }
    this._render(true);
  }
  // how meal times reach the feeder: over MQTT on Zigbee2MQTT, as a raw attribute on ZHA, not at all elsewhere.
  // With no registry to tell, a set topic means MQTT
  _zhaIeee() { return (this._dev()?.identifiers || []).find((x) => x[0] === 'zha')?.[1] || null; }
  _scheduleWay() {
    const platform = this._hass?.entities?.[this.key]?.platform;
    if (platform === 'mqtt' || (!platform && (this._p.topic || this._config.topic))) return 'mqtt';
    if (platform === 'zha' && this._zhaIeee()) return 'zha';
    return null;
  }
  _setMeal(i, patch) { const meals = this._meals().map((m) => ({ ...m })); if (!meals[i]) return; meals[i] = { ...meals[i], ...patch }; this._pushMeals(meals); }
  // a photo chosen: shrunk to at most 480 tall (a cut-out PNG keeps its transparency) and kept with the card's prefs
  async _takePhoto(which, file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = url; });
      const s = Math.min(1, 480 / img.naturalHeight), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      this._setPrefs({ photos: { ...(this._p.photos || {}), [which]: c.toDataURL('image/png') } });
      this._render(true);
    } catch { /* not a picture */ } finally { URL.revokeObjectURL(url); }
  }

  /* ------------------------------------------------------------------ drawing the card */
  _init() {
    loadFonts();
    this._states = this._hass.states;
    this._prefs = {};
    this._arts = new Map();
    this._page = 0;
    const root = this._root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>' + css + '</style>' +
      '<section class="card"><header class="head"><button class="iconBtn" type="button" data-open="0" aria-label="More"></button><div class="words"><div class="name"></div><div class="meta"></div></div><button class="moreBtn" type="button" data-open="0" aria-label="More">' + I.more + '</button></header>' +
      '<div class="space"></div><div class="controls"></div></section>' +
      '<dialog class="sheet"><div class="sheetBox"><div class="sheetHead"><div class="iconBtn" aria-hidden="true">' + I.cat + '</div><div class="words"><div class="name"></div><div class="meta"></div></div><button class="moreBtn" type="button" data-close aria-label="Close">' + I.close + '</button></div>' +
      '<div class="pages" data-pages>' + PAGES.map(([name], i) => '<section class="page" aria-label="' + name + '">' + (i === 0 ? '<div class="space pop"></div>' : '') + '<div class="ctl" data-ctl="' + i + '"></div></section>').join('') + '</div>' +
      '<div class="pill" role="tablist" aria-label="Pages"><div class="mark" aria-hidden="true"></div>' + PAGES.map(([name, icon], i) => '<button type="button" role="tab" data-page="' + i + '" aria-label="' + name + '" title="' + name + '" aria-selected="' + (i === 0) + '">' + icon + '</button>').join('') + '</div></div></dialog>';
    this._el = { card: root.querySelector('.card'), icon: root.querySelector('.head .iconBtn'), name: root.querySelector('.head .name'), meta: root.querySelector('.head .meta'), space: root.querySelector('.space'), controls: root.querySelector('.controls'),
      sheet: root.querySelector('dialog'), sName: root.querySelector('.sheetHead .name'), sMeta: root.querySelector('.sheetHead .meta'), pill: root.querySelector('.pill'), mark: root.querySelector('.pill .mark'), track: root.querySelector('[data-pages]'), ctls: [...root.querySelectorAll('[data-ctl]')] };
    this._el.icon.innerHTML = I.cat;
    const art = createFeederArt({ onFeed: () => this._feed() });
    this._arts.set('card', art);
    this._el.space.appendChild(art.el);
    const popArt = createFeederArt({ onFeed: () => this._feed() });
    this._arts.set('pop', popArt);
    root.querySelector('.space.pop').appendChild(popArt.el);
    this._wire();
    this._feedSeen = this._lastFed();
    this._render(true);
    this._loadPrefs();
    if (this.isConnected) this._tick = setInterval(() => this._render(), 30000);
  }
  _wire() {
    const { sheet, track } = this._el;
    this._root.addEventListener('click', (ev) => {
      const open = ev.target.closest('[data-open]');
      if (open) { this._open(Number(open.dataset.open)); return; }
      if (ev.target.closest('[data-close]')) { sheet.close(); return; }
      const tab = ev.target.closest('[data-page]');
      if (tab) { this._go(Number(tab.dataset.page)); return; }
      const step = ev.target.closest('[data-serving]');
      if (step) { this._setServing(Number(step.dataset.serving)); return; }
      const act = ev.target.closest('[data-act]');
      if (act) { const [domain, service, id, data] = act.dataset.act.split('|'); this._call(domain, service, { entity_id: id, ...(data ? JSON.parse(data) : {}) }); return; }
      const meal = ev.target.closest('[data-meal]');
      if (meal) {
        const [what, i, v] = meal.dataset.meal.split('|'), meals = this._meals().map((m) => ({ ...m }));
        if (what === 'edit') { this._mealEdit = Number(i); this._mealAsk = null; this._renderSheet(); return; }
        if (what === 'done' || what === 'keep') { this._mealEdit = null; this._mealAsk = null; this._renderSheet(); return; }
        if (what === 'ask') { this._mealAsk = Number(i); this._mealEdit = null; this._renderSheet(); return; }
        if (what === 'add') { const time = meals.length ? '18:00' : '07:00'; meals.push({ time, size: this._serving().n, days: 'everyday' }); this._mealEdit = meals.filter((m) => m.time < time).length; this._mealAsk = null; }
        else if (what === 'del') { meals.splice(Number(i), 1); this._mealEdit = null; this._mealAsk = null; }
        else if (what === 'size') { if (!meals[Number(i)]) return; meals[Number(i)].size = Math.max(1, Math.min(10, Number(v))); }
        this._pushMeals(meals);
        return;
      }
      const remove = ev.target.closest('[data-photo-remove]');
      if (remove) { const photos = { ...(this._p.photos || {}) }; delete photos[remove.dataset.photoRemove]; this._setPrefs({ photos }); this._render(true); }
    });
    // the backdrop closes the popup
    sheet.addEventListener('click', (ev) => { if (ev.target === sheet) sheet.close(); });
    sheet.addEventListener('close', () => { this._mealEdit = null; this._mealAsk = null; this._render(); });
    let hold = 0, held = null;
    const endHold = () => { clearTimeout(hold); hold = 0; };
    track.addEventListener('pointerdown', (ev) => {
      const row = ev.target.closest('[data-meal-hold]');
      if (!row || ev.target.closest('button')) return;
      held = Number(row.dataset.mealHold);
      hold = setTimeout(() => { hold = 0; this._mealAsk = held; this._mealEdit = null; this._renderSheet(); try { navigator.vibrate?.(10); } catch { /* not allowed */ } }, 550);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((e) => track.addEventListener(e, endHold));
    track.addEventListener('pointermove', (ev) => { if (hold && ev.target.closest('[data-meal-hold]') == null) endHold(); });
    track.addEventListener('contextmenu', (ev) => { if (ev.target.closest('[data-meal-hold]')) ev.preventDefault(); });
    // a swipe (the track's own scroll) lands on a page: the pill follows
    track.addEventListener('scroll', () => { clearTimeout(this._scrollTimer); this._scrollTimer = setTimeout(() => { const page = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); if (page !== this._page) { this._page = page; this._markPage(); } }, 80); }, { passive: true });
    track.addEventListener('change', (ev) => {
      const t = ev.target;
      if (t.dataset.feedTime != null && /^\d\d:\d\d$/.test(t.value)) { const others = this._meals().filter((_, k) => k !== Number(t.dataset.feedTime)); this._mealEdit = others.filter((m) => m.time < t.value).length; this._setMeal(Number(t.dataset.feedTime), { time: t.value }); }
      else if (t.dataset.feedDaysOf != null) this._setMeal(Number(t.dataset.feedDaysOf), { days: t.value });
      else if (t.hasAttribute('data-feed-pet')) { const pet = t.value.trim() || undefined; this._setPrefs({ pet }); this._saveShared({ pet }).catch(() => {}); this._render(true); }
      else if (t.hasAttribute('data-feed-topic')) { this._setPrefs({ topic: t.value.trim() || undefined }); }
      else if (t.dataset.photo) this._takePhoto(t.dataset.photo, t.files?.[0]);
    });
  }
  _open(page) {
    const { sheet } = this._el;
    this._page = page;
    this._renderSheet();
    if (!sheet.open) sheet.showModal();
    requestAnimationFrame(() => { this._slide('instant'); this._markPage(false); });
  }
  _go(page) { this._page = Math.max(0, Math.min(PAGES.length - 1, page)); this._slide(); this._markPage(); }
  _slide(behavior) { const { track } = this._el; track.scrollTo({ left: this._page * track.clientWidth, behavior: behavior || (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth') }); }
  // the pill's mark springs from the last tab to this one, as HomeCore's tabs do; drawn fresh, it is just put there
  _markPage(spring = true) {
    const { pill, mark } = this._el, tabs = pill.querySelectorAll('[data-page]');
    tabs.forEach((b) => { const on = Number(b.dataset.page) === this._page; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    const on = tabs[this._page];
    if (!on) return;
    mark.style.transition = spring ? '' : 'none';
    mark.style.width = on.offsetWidth + 'px';
    mark.style.transform = 'translateX(' + (on.offsetLeft - 4) + 'px)';
    if (!spring) requestAnimationFrame(() => { mark.style.transition = ''; });
  }
  _line() {
    const t = this._lastFed(), bad = this._alert();
    return this._isFeeding() ? 'Feeding ' + this._pet() + '…' : bad ? bad.text + (t ? ' · fed ' + agoShort(t) : '') : (t ? 'Fed ' + agoShort(t) : 'Not fed yet') + ' · ' + this._todayGrams() + ' g today';
  }
  _render(full = false) {
    if (!this._root) return;
    if (!this.key) { this._el.name.textContent = this._name(); this._el.meta.textContent = this._config.device ? 'No Feed control found on this device' : 'Entity not found: ' + this._config.entity; return; }
    const { card, name, meta, controls } = this._el, f = this._f(), { n, g } = this._serving(), next = this._nextText();
    name.textContent = this._name();
    meta.textContent = this._line();
    card.classList.toggle('alert', Boolean(this._alert()));
    this._arts.forEach((a) => a.update(this._view()));
    const html = (f.serving ? '<div class="step" role="group" aria-label="Serving"><button type="button" data-serving="' + (n - 1) + '" aria-label="Fewer portions"' + (n <= 1 ? ' disabled' : '') + '>' + I.minus + '</button><output>' + n + ' × ' + g + ' g</output><button type="button" data-serving="' + (n + 1) + '" aria-label="More portions"' + (n >= 10 ? ' disabled' : '') + '>' + I.plus + '</button></div>' : '') +
      '<button class="next" type="button" data-open="1" aria-label="' + esc(next.label + ': ' + next.text) + '. Scheduler"><span class="nextIcon">' + I.clock + '</span><span class="nextWords"><span class="nextLabel">' + esc(next.label) + '</span><span class="nextText">' + esc(next.text) + '</span></span>' + I.chevron + '</button>';
    if (controls.innerHTML !== html) controls.innerHTML = html;
    if (this._el.sheet.open && (full || !this._el.track.querySelector(':focus'))) this._renderSheet();
  }
  _renderSheet() {
    const { sName, sMeta, ctls } = this._el, [ctl, meals_, eaten, settings] = ctls;
    sName.textContent = this._name();
    sMeta.textContent = this._line();
    const f = this._f(), pet = this._pet(), { n, g } = this._serving();
    const seg = (label, items) => '<div class="field"><div class="label">' + esc(label) + '</div><div class="seg" role="group" aria-label="' + esc(label) + '">' + items.map((it) => '<button type="button" data-act="' + esc(it.act) + '" aria-pressed="' + it.pressed + '">' + esc(it.label) + '</button>').join('') + '</div></div>';
    const act = (domain, service, id, data) => [domain, service, id, data ? JSON.stringify(data) : ''].join('|');
    const onOff = (id, label) => id && seg(label, [{ label: 'Off', act: act('switch', 'turn_off', id), pressed: this._st(id).state !== 'on' }, { label: 'On', act: act('switch', 'turn_on', id), pressed: this._st(id).state === 'on' }]);
    const next = this._nextText(), bad = this._alert();
    const servingField = f.serving ? '<div class="field"><div class="label">Serving</div><div class="step" role="group" aria-label="Serving"><button type="button" data-serving="' + (n - 1) + '" aria-label="Fewer portions"' + (n <= 1 ? ' disabled' : '') + '>' + I.minus + '</button><output>' + n + ' × ' + g + ' g</output><button type="button" data-serving="' + (n + 1) + '" aria-label="More portions"' + (n >= 10 ? ' disabled' : '') + '>' + I.plus + '</button></div></div>' : '';
    const alertNote = bad ? '<div class="note bad" role="status">' + esc(bad.kind === 'missed' ? pet + ' missed the ' + bad.text.slice(11) + '. Tap ' + pet + ' to feed.' : 'The feeder reports an error. Check it has food and nothing is stuck.') + '</div>' : '';
    ctl.innerHTML = alertNote + servingField +
      '<button class="next" type="button" data-page="1" aria-label="' + esc(next.label + ': ' + next.text) + '. Meal times"><span class="nextIcon">' + I.clock + '</span><span class="nextWords"><span class="nextLabel">' + esc(next.label) + '</span><span class="nextText">' + esc(next.text) + '</span></span>' + I.chevron + '</button>';
    {
      const meals = this._mealsSorted();
      const dayWords = (d) => DAYS_WORDS[d] || cap(d);
      const edit = (m, i) => '<div class="meal" role="group" aria-label="Meal ' + (i + 1) + '"><div class="mealTop"><input class="time" type="time" value="' + esc(m.time) + '" data-feed-time="' + i + '" aria-label="Meal ' + (i + 1) + ' time">' +
        '<select class="days" data-feed-days-of="' + i + '" aria-label="Meal ' + (i + 1) + ' days">' + Object.entries(DAYS_WORDS).map(([k, w]) => '<option value="' + k + '"' + (m.days === k ? ' selected' : '') + '>' + w + '</option>').join('') + (DAYS_WORDS[m.days] ? '' : '<option value="' + esc(m.days) + '" selected>' + esc(cap(m.days)) + '</option>') + '</select></div>' +
        '<div class="step" role="group" aria-label="Meal ' + (i + 1) + ' portions"><button type="button" data-meal="size|' + i + '|' + (m.size - 1) + '" aria-label="Fewer portions"' + (m.size <= 1 ? ' disabled' : '') + '>' + I.minus + '</button><output>' + m.size + ' × ' + g + ' g</output><button type="button" data-meal="size|' + i + '|' + (m.size + 1) + '" aria-label="More portions"' + (m.size >= 10 ? ' disabled' : '') + '>' + I.plus + '</button></div>' +
        '<div class="mealActs"><button class="danger" type="button" data-meal="ask|' + i + '">Remove</button><button type="button" data-meal="done">Done</button></div></div>';
      const ask = (m, i) => '<div class="meal mealAsk" role="group" aria-label="Remove meal ' + (i + 1) + '"><div class="mealWords"><div class="mealTime">' + esc(m.time) + '</div><div class="mealMeta">Remove this meal?</div></div>' +
        '<div class="mealActs"><button type="button" data-meal="keep">Keep</button><button class="danger" type="button" data-meal="del|' + i + '">Remove</button></div></div>';
      const row = (m, i) => (this._mealEdit === i ? edit(m, i) : this._mealAsk === i ? ask(m, i) :
        '<div class="mealRow" data-meal-hold="' + i + '" role="group" aria-label="Meal ' + (i + 1) + ', hold to remove"><div class="mealWords"><div class="mealTime">' + esc(m.time) + '</div><div class="mealMeta">' + esc(dayWords(m.days) + ' · ' + portionsWord(m.size) + ' · ' + m.size * g + ' g') + '</div></div>' +
        '<button class="mealEdit" type="button" data-meal="edit|' + i + '" aria-label="Edit meal ' + (i + 1) + '">' + I.pencil + '</button></div>');
      const portions = meals.reduce((sum, m) => sum + m.size, 0);
      const note = meals.length ? 'On the schedule ' + pet + ' gets ' + (meals.every((m) => m.days === 'everyday') ? '' : 'up to ') + portionsWord(portions) + ' a day, ' + portions * g + ' g.' : 'No meal times yet: ' + pet + ' is fed by hand until you add one.';
      meals_.innerHTML = pageTitle(1) + meals.map(row).join('') + '<button class="link" type="button" data-meal="add"><span>Add a meal time</span>' + I.plus + '</button>' +
        (this._wrote ? '<div class="note' + (this._wrote.ok === false ? ' bad' : '') + '" role="status">' + esc(this._wrote.pending ? 'Sending the schedule to the feeder…' : this._wrote.ok ? 'Schedule sent to the feeder at ' + clock(this._wrote.at) + (this._wrote.way === 'zha' ? ' over ZHA.' : ' over MQTT.') : 'The feeder did not take the schedule: ' + this._wrote.error) + '</div>' : '') +
        '<div class="note">' + esc(note) + (this._scheduleWay() ? '' : ' These meal times stay in the card as reminders (a missed meal shows as an alert); over ' + esc(({ zha: 'ZHA', mqtt: 'Zigbee2MQTT', matter: 'Matter', aqara: 'Aqara' })[this._hass?.entities?.[this.key]?.platform] || cap(this._hass?.entities?.[this.key]?.platform || 'this integration')) + ' the feeder\'s own schedule is not set from here.') + '</div>';
    }
    {
      const BY = { schedule: 'Schedule', manual: 'Button on the feeder', remote: 'App', button: 'Here' };
      const dayWord = (t) => { const d0 = startOfDay(Date.now()), d = startOfDay(t); return d === d0 ? 'Today' : d === d0 - 864e5 ? 'Yesterday' : new Date(t).toLocaleDateString(undefined, { weekday: 'long' }); };
      const feeds = this._log().slice(0, 8);
      eaten.innerHTML = pageTitle(2) + '<div class="graphSpace"><div class="groupName">Eaten each day</div><svg class="graph" role="img" aria-label="' + esc(pet) + ', eaten each day"></svg></div>' +
        (feeds.length ? '<div class="groupName">Feeds</div><div class="rows">' + feeds.map((x) => '<div class="row"><span>' + esc(dayWord(x.at) + ' ' + clock(x.at)) + '</span><span>' + esc(portionsWord(x.portions) + ' · ' + (BY[x.by] || cap(x.by))) + '</span></div>').join('') + '</div>' : '') +
        '<div class="groupName">Each day</div><div class="rows" data-days></div>';
      this._drawDays(eaten.querySelector('svg.graph'), eaten.querySelector('[data-days]'));
    }
    {
      const photos = this._p.photos || {}, cfg = this._config;
      const pic = (which, label, url) => '<div class="photo"><div class="label">' + label + '</div><div class="pic">' + (url ? '<img src="' + esc(url) + '" alt="">' : '<span>Vanya</span>') + '</div><div class="acts"><label>Choose<input type="file" accept="image/*" data-photo="' + which + '"></label>' + (photos[which] ? '<button class="remove" type="button" data-photo-remove="' + which + '">Remove</button>' : '') + '</div></div>';
      settings.innerHTML = pageTitle(3) + onOff(f.lock, 'Child lock') + onOff(f.led, 'Light on the feeder') +
        '<div class="field"><div class="label">Pet</div><input class="text" type="text" maxlength="24" autocomplete="off" value="' + esc(pet) + '" data-feed-pet aria-label="Pet name" placeholder="Name"></div>' +
        '<div class="field"><div class="label">Your pet\'s photos</div><div class="photos">' + pic('hungry', 'Hungry', photos.hungry || cfg.photo_hungry) + pic('fed', 'Fed', photos.fed || cfg.photo_fed) + '</div>' +
        '<div class="note">Two pictures of your pet, cut out from their background (an iPhone can lift the subject from a photo: hold it, then Copy). The hungry one shows until they have eaten, the fed one after. Without them the card shows Vanya.</div></div>' +
        '<div class="note">' + esc(this._st(this._sharedId()) ? 'The schedule and the pet\'s name are shared by everyone in this home, kept in ' + this._sharedId() + '.' : this._hass?.user?.is_admin ? 'Saving a meal makes ' + this._sharedId() + ', a helper everyone\'s card shares.' : 'Until an administrator saves a meal here, this card keeps its meal times to your own user.') + '</div>' +
        '<div class="field"><div class="label">On the feeder</div><div class="rows">' + PART_WORDS.map(([part, word]) => '<div class="row"><span>' + word + '</span><span' + (f[part] ? '' : ' class="dim"') + '>' + esc(f[part] || 'not found') + '</span></div>').join('') + '</div></div>' +
        '<div class="field"><div class="label">MQTT topic for meal times</div><input class="text" type="text" autocomplete="off" value="' + esc(this._p.topic || cfg.topic || '') + '" data-feed-topic aria-label="MQTT topic" placeholder="zigbee2mqtt/' + esc(this._name()) + '/set"></div>';
    }
  }
  // a fortnight of what was eaten: each day's top of the weight and portions sensors (they count up through the day)
  // from the recorder, today's from the sensors themselves
  async _days() {
    const f = this._f(), today = startOfDay(Date.now()), c = this._daysCache;
    if (c && Date.now() - c.at < 5 * 60000) return c.rows;
    const ids = [f.weight, f.portions].filter(Boolean), byDay = {};
    if (ids.length) {
      const res = await Promise.resolve().then(() => this._hass.callWS({ type: 'recorder/statistics_during_period', start_time: new Date(today - 13 * 864e5).toISOString(), statistic_ids: ids, period: 'day', types: ['max'] })).catch(() => null);
      const take = (id, k) => (res?.[id] || []).forEach((r) => { (byDay[startOfDay(r.start)] ||= {})[k] = Number(r.max) || 0; });
      if (f.weight) take(f.weight, 'g');
      if (f.portions) take(f.portions, 'portions');
    }
    byDay[today] = { g: Math.max(byDay[today]?.g || 0, this._todayGrams()), portions: Math.max(byDay[today]?.portions || 0, this._num(f.portions, 0)) };
    const rows = [...Array(14)].map((_, i) => { const day = today - (13 - i) * 864e5; return { day, g: byDay[day]?.g || 0, portions: byDay[day]?.portions || 0 }; });
    this._daysCache = { at: Date.now(), rows };
    return rows;
  }
  async _drawDays(svgEl, list) {
    const rows = await this._days();
    if (!svgEl.isConnected) return;
    const W = Math.max(200, svgEl.clientWidth || 376), H = Math.max(80, svgEl.clientHeight || 150), top = 18, base = H - 18, slot = W / rows.length, bw = Math.min(28, slot * 0.6);
    const max = Math.max(1, ...rows.map((r) => r.g)), y = (v) => base - (v / max) * (base - top), last = rows.length - 1;
    const before = rows.slice(0, -1).filter((r) => r.g > 0), avg = before.length ? before.reduce((sum, r) => sum + r.g, 0) / before.length : 0;
    svgEl.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svgEl.innerHTML = [top, (top + base) / 2, base].map((ly) => '<line x1="0" x2="' + W + '" y1="' + ly + '" y2="' + ly + '" stroke="var(--line)" stroke-width="1"/>').join('') +
      rows.map((r, i) => (r.g > 0 ? '<rect x="' + (i * slot + (slot - bw) / 2).toFixed(1) + '" y="' + y(r.g).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + (base - y(r.g)).toFixed(1) + '" rx="3" fill="' + (i === last ? 'var(--primary)' : 'var(--text)') + '"/>' : '')).join('') +
      rows.map((r, i) => '<text x="' + (i * slot + slot / 2).toFixed(1) + '" y="' + (H - 3) + '" text-anchor="middle">' + new Date(r.day).toLocaleDateString(undefined, { weekday: 'narrow' }) + '</text>').join('') +
      '<text x="0" y="11">Today ' + rows[last].g + ' g' + (avg ? ' · ' + Math.round(avg) + ' g a day before' : '') + '</text>';
    if (list) list.innerHTML = [...rows].reverse().slice(0, 7).map((r, i) => '<div class="row"><span>' + (i === 0 ? 'Today' : i === 1 ? 'Yesterday' : new Date(r.day).toLocaleDateString(undefined, { weekday: 'long' })) + '</span><span>' + (r.portions ? portionsWord(r.portions) + ' · ' : '') + Math.round(r.g) + ' g</span></div>').join('');
  }
}

// the card editor: Home Assistant's own device picker (ha-form), the pet's name, the photos' addresses, the topic;
// plain fields where ha-form is not around (the dev page)
const FIELDS = [
  ['device', 'Feeder', 'Pick the feeder device; the card finds its Feed, serving, sensors and switches itself.', { device: { entity: [{ domain: ['button', 'select'] }] } }],
  ['entity', 'Or its Feed control', 'Only if the device picker does not list it: the Feed button or select.', { entity: { domain: ['button', 'select'] } }],
  ['name', 'Name', '', { text: {} }],
  ['pet', 'Pet', '', { text: {} }],
  ['photo_hungry', 'Photo when hungry', 'A cut-out picture under /local/…, or choose photos in the card\'s Settings.', { text: {} }],
  ['photo_fed', 'Photo when fed', '', { text: {} }],
  ['topic', 'MQTT topic for meal times', 'Default: zigbee2mqtt/<device name>/set', { text: {} }],
];
class HomeCoreFeederCardEditor extends HTMLElement {
  setConfig(config) { this._config = { ...config }; if (this._form) this._form.data = this._config; else this._draw(); }
  set hass(hass) { this._hass = hass; if (this._form) this._form.hass = hass; else this._draw(); }
  _emit(next) {
    for (const k of Object.keys(next)) if (next[k] === '' || next[k] == null) delete next[k];
    this._config = next;
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: next }, bubbles: true, composed: true }));
  }
  async _draw() {
    if (!this._config || !this._hass || this._drawing) return;
    this._drawing = true;
    if (!customElements.get('ha-form') && window.loadCardHelpers) {
      try { const helpers = await window.loadCardHelpers(); const el = helpers.createCardElement({ type: 'entities', entities: [] }); await el.constructor.getConfigElement(); } catch { /* then the plain fields */ }
    }
    if (customElements.get('ha-form')) {
      const form = this._form = document.createElement('ha-form');
      form.hass = this._hass;
      form.data = this._config;
      form.schema = FIELDS.map(([name, , , selector]) => ({ name, selector }));
      form.computeLabel = (f) => FIELDS.find((x) => x[0] === f.name)?.[1] || f.name;
      form.computeHelper = (f) => FIELDS.find((x) => x[0] === f.name)?.[2] || '';
      form.addEventListener('value-changed', (ev) => { ev.stopPropagation(); this._emit({ type: this._config.type, ...ev.detail.value }); });
      this.replaceChildren(form);
      return;
    }
    const field = ([key, label, help]) => '<label style="display:block;margin:0 0 12px"><div style="font:500 13px/18px system-ui;margin-bottom:4px">' + label + '</div><input data-key="' + key + '" value="' + esc(this._config[key] || '') + '" placeholder="' + esc(help) + '" style="width:100%;box-sizing:border-box;height:40px;padding:0 12px;border:1px solid var(--divider-color,#888);border-radius:10px;background:transparent;color:inherit;font:14px system-ui"></label>';
    this.innerHTML = '<div style="padding:4px 0">' + FIELDS.map(field).join('') + '</div>';
    this.querySelectorAll('input').forEach((inp) => inp.addEventListener('change', () => this._emit({ ...this._config, [inp.dataset.key]: inp.value.trim() })));
  }
}

if (!customElements.get('homecore-feeder-card')) {
  customElements.define('homecore-feeder-card', HomeCoreFeederCard);
  customElements.define('homecore-feeder-card-editor', HomeCoreFeederCardEditor);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: 'homecore-feeder-card', name: 'HomeCore Feeder', description: 'A pet feeder in HomeCore\'s shape: tap the pet to feed, meal times, what was eaten.', preview: false });
  console.info('%c HOMECORE FEEDER %c ' + VERSION + ' ', 'background:#3aaee8;color:#090909;font-weight:700', '');
}
