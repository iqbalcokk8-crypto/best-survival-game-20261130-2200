// world.js — TIDELIGHT island map, day/night cycle and weather.
// One job: the island, its places, the clock, and the sky. No gameplay rules here.

var TIDE_WORLD = { w: 2600, h: 1800, cx: 1300, cy: 900, rx: 1150, ry: 780 };
var DAY_LEN = 80;    // seconds of daylight per day
var NIGHT_LEN = 55;  // seconds of night per night
var TOTAL_NIGHTS = 7;

/** Deterministic seeded RNG (mulberry32) so the island is the same every run. */
function mulberry32(seed) {
  var a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ellipse distance from island centre: <0.82 grass, <1.0 beach, >=1.0 water. */
function islandDist(x, y) {
  var dx = (x - TIDE_WORLD.cx) / TIDE_WORLD.rx;
  var dy = (y - TIDE_WORLD.cy) / TIDE_WORLD.ry;
  return Math.sqrt(dx * dx + dy * dy);
}

function isLand(x, y) { return islandDist(x, y) < 1.0; }
function isBeach(x, y) { var d = islandDist(x, y); return d >= 0.82 && d < 1.0; }

/** Build the island: trees, rocks, flowers, and the ruined lighthouse. */
function buildIsland() {
  var rnd = mulberry32(20261130);
  var trees = [], rocks = [], flowers = [], i, x, y, d;
  for (i = 0; i < 150; i++) {
    x = 250 + rnd() * 2100; y = 250 + rnd() * 1300; d = islandDist(x, y);
    if (d < 0.78 && Math.hypot(x - 1300, y - 620) > 130) {
      trees.push({ x: x, y: y, r: 16 + rnd() * 10, hue: 100 + rnd() * 40, sway: rnd() * 6.28 });
    }
  }
  for (i = 0; i < 46; i++) {
    x = 200 + rnd() * 2200; y = 200 + rnd() * 1400; d = islandDist(x, y);
    if (d < 0.97) rocks.push({ x: x, y: y, r: 10 + rnd() * 16 });
  }
  for (i = 0; i < 90; i++) {
    x = 250 + rnd() * 2100; y = 250 + rnd() * 1300; d = islandDist(x, y);
    if (d < 0.8) flowers.push({ x: x, y: y, c: ['#e78fb3', '#f2d06b', '#9ecbff'][i % 3] });
  }
  return {
    trees: trees, rocks: rocks, flowers: flowers,
    lighthouse: { x: 1300, y: 620, r: 46 },
    dock: { x: 1300, y: 1640 }
  };
}

/** Daylight factor 0..1: 1 full day, 0 deep night. Drives sky, light and danger. */
function daylightFactor(G) {
  if (G.phase === 'day') {
    var p = G.phaseT / DAY_LEN;
    if (p < 0.08) return 0.25 + p * 8;       // dawn
    if (p > 0.82) return 1 - (p - 0.82) / 0.18 * 0.85; // dusk
    return 1;
  }
  var q = G.phaseT / NIGHT_LEN;
  if (q > 0.9) return (q - 0.9) / 0.1 * 0.3; // pre-dawn glow
  return 0;
}

/** Human clock label for the HUD: day 06:00..19:00, night 19:00..06:00. */
function clockLabel(G) {
  var h, m;
  if (G.phase === 'day') { var t = 6 + (G.phaseT / DAY_LEN) * 13; h = Math.floor(t); m = Math.floor((t - h) * 60); }
  else { var u = 19 + (G.phaseT / NIGHT_LEN) * 11; if (u >= 24) u -= 24; h = Math.floor(u); m = Math.floor((u - h) * 60); }
  return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
}

/** Pick the next weather event: fog, rain, or clear skies. */
function rollWeather(G) {
  var r = Math.random();
  if (r < 0.3) { G.weather = 'fog'; G.weatherT = 18; G.toast('Kabut tebal merayap — jarak pandang menyusut.', '#cfd8ff'); }
  else if (r < 0.55) { G.weather = 'rain'; G.weatherT = 14; G.toast('Hujan turun di pulau — api campfire meredup.', '#9ecbff'); }
  else { G.weather = 'clear'; G.weatherT = 25 + Math.random() * 20; }
}

/** Advance the clock; returns 'night' when dusk falls, 'dawn' at a new day, 'win' at dawn of day 8. */
function advanceClock(G, dt) {
  G.phaseT += dt;
  G.weatherT -= dt;
  if (G.weatherT <= 0) rollWeather(G);
  if (G.phase === 'day' && G.phaseT >= DAY_LEN) {
    G.phase = 'night'; G.phaseT = 0;
    G.night = G.day;
    return 'night';
  }
  if (G.phase === 'night' && G.phaseT >= NIGHT_LEN) {
    G.day += 1;
    if (G.day > TOTAL_NIGHTS) return 'win';
    G.phase = 'day'; G.phaseT = 0;
    return 'dawn';
  }
  return null;
}

/** Draw the island ground, water, trees, rocks and the ruined lighthouse. */
function drawWorld(ctx, G, cam) {
  var W = TIDE_WORLD, i, t;
  // Sea.
  var sea = ctx.createLinearGradient(0, 0, 0, 720);
  sea.addColorStop(0, '#0e3a5c'); sea.addColorStop(1, '#082a44');
  ctx.fillStyle = sea; ctx.fillRect(0, 0, 1280, 720);
  // Animated wave rings around the island.
  ctx.strokeStyle = 'rgba(180,220,255,0.18)'; ctx.lineWidth = 2;
  for (i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(W.cx - cam.x, W.cy - cam.y, (W.rx + 26 + i * 34 + (G.time * 12) % 34), (W.ry + 18 + i * 24 + (G.time * 9) % 24), 0, 0, 6.2832);
    ctx.stroke();
  }
  // Beach ring then grass.
  ctx.fillStyle = '#d9c08a';
  ctx.beginPath(); ctx.ellipse(W.cx - cam.x, W.cy - cam.y, W.rx, W.ry, 0, 0, 6.2832); ctx.fill();
  ctx.fillStyle = '#5d8a4a';
  ctx.beginPath(); ctx.ellipse(W.cx - cam.x, W.cy - cam.y, W.rx * 0.82, W.ry * 0.82, 0, 0, 6.2832); ctx.fill();
  // Grass mottling.
  ctx.fillStyle = 'rgba(40,90,40,0.25)';
  for (i = 0; i < 60; i++) {
    var gx = ((i * 397) % 2400) + 100, gy = ((i * 211) % 1500) + 150;
    if (islandDist(gx, gy) < 0.8) { ctx.beginPath(); ctx.arc(gx - cam.x, gy - cam.y, 26 + (i % 5) * 8, 0, 6.2832); ctx.fill(); }
  }
  // Flowers.
  for (i = 0; i < G.island.flowers.length; i++) {
    var f = G.island.flowers[i];
    ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(f.x - cam.x, f.y - cam.y, 3, 0, 6.2832); ctx.fill();
  }
  // Rocks.
  for (i = 0; i < G.island.rocks.length; i++) {
    var r = G.island.rocks[i];
    ctx.fillStyle = '#8a8f96'; ctx.beginPath(); ctx.arc(r.x - cam.x, r.y - cam.y, r.r, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(r.x - cam.x - r.r * 0.3, r.y - cam.y - r.r * 0.3, r.r * 0.45, 0, 6.2832); ctx.fill();
  }
  // Trees (trunk + swaying canopy).
  for (i = 0; i < G.island.trees.length; i++) {
    var tr = G.island.trees[i];
    var sway = Math.sin(G.time * 1.2 + tr.sway) * 2;
    ctx.fillStyle = '#6b4a2f'; ctx.fillRect(tr.x - cam.x - 3, tr.y - cam.y, 6, 14);
    ctx.fillStyle = 'hsl(' + tr.hue + ',45%,32%)';
    ctx.beginPath(); ctx.arc(tr.x - cam.x + sway, tr.y - cam.y - 8, tr.r, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'hsl(' + tr.hue + ',50%,40%)';
    ctx.beginPath(); ctx.arc(tr.x - cam.x + sway - 4, tr.y - cam.y - 14, tr.r * 0.6, 0, 6.2832); ctx.fill();
  }
  // Ruined lighthouse: broken tower, warm broken lamp, rotating beam at night.
  var lh = G.island.lighthouse, lx = lh.x - cam.x, ly = lh.y - cam.y;
  ctx.fillStyle = '#3a3f4a';
  ctx.beginPath(); ctx.moveTo(lx - 34, ly + 40); ctx.lineTo(lx - 20, ly - 70); ctx.lineTo(lx + 20, ly - 70); ctx.lineTo(lx + 34, ly + 40); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c94f4f'; ctx.fillRect(lx - 26, ly - 30, 52, 14);
  ctx.fillStyle = '#c94f4f'; ctx.fillRect(lx - 22, ly + 8, 44, 12);
  ctx.fillStyle = '#2c2f38'; ctx.fillRect(lx - 24, ly - 88, 48, 20); // broken lamp room
  ctx.fillStyle = G.phase === 'night' ? '#ffd76b' : '#8a7a55';
  ctx.beginPath(); ctx.arc(lx, ly - 78, 9, 0, 6.2832); ctx.fill();
  if (G.phase === 'night') {
    var ang = G.time * 0.5;
    var grad = ctx.createLinearGradient(lx, ly - 78, lx + Math.cos(ang) * 320, ly - 78 + Math.sin(ang) * 320);
    grad.addColorStop(0, 'rgba(255,215,107,0.20)'); grad.addColorStop(1, 'rgba(255,215,107,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(lx, ly - 78);
    ctx.lineTo(lx + Math.cos(ang - 0.16) * 320, ly - 78 + Math.sin(ang - 0.16) * 320);
    ctx.lineTo(lx + Math.cos(ang + 0.16) * 320, ly - 78 + Math.sin(ang + 0.16) * 320);
    ctx.closePath(); ctx.fill();
  }
  // Wooden dock at the south shore.
  ctx.fillStyle = '#7a5c38';
  ctx.fillRect(G.island.dock.x - cam.x - 40, G.island.dock.y - cam.y - 8, 80, 16);
  ctx.fillStyle = '#8a6c44';
  ctx.fillRect(G.island.dock.x - cam.x - 40, G.island.dock.y - cam.y - 26, 80, 18);
  // Day/night sky tint over everything (drawn last by main, here only the sun/moon).
  var dl = daylightFactor(G);
  if (dl > 0.55) {
    var sunP = G.phase === 'day' ? G.phaseT / DAY_LEN : 0;
    var sx = 90 + sunP * 1100, sy = 120 - Math.sin(sunP * 3.1416) * 70;
    ctx.fillStyle = '#ffd76b'; ctx.beginPath(); ctx.arc(sx, sy, 26, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(255,215,107,0.35)'; ctx.beginPath(); ctx.arc(sx, sy, 40, 0, 6.2832); ctx.fill();
  } else if (G.phase === 'night') {
    var mx = 1100 - (G.phaseT / NIGHT_LEN) * 900, my = 90 - Math.sin((G.phaseT / NIGHT_LEN) * 3.1416) * 40;
    ctx.fillStyle = '#e8ecf5'; ctx.beginPath(); ctx.arc(mx, my, 20, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#c8cede'; ctx.beginPath(); ctx.arc(mx - 6, my - 4, 5, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 7, my + 6, 4, 0, 6.2832); ctx.fill();
  }
  void t;
}
