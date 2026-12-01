// main.js — TIDELIGHT loop, state, input, camera, lighting and debug scenes.
// The game starts here: title -> playing -> paused -> won/lost.

var G = null;
var canvas, ctx, lightCanvas, lightCtx;

function newGame() {
  return {
    screen: 'title', // title | playing | paused | over
    time: 0, phase: 'day', phaseT: 0, day: 1, night: 0,
    weather: 'clear', weatherT: 30,
    player: newPlayer(),
    island: buildIsland(),
    nodes: [], structures: [], wraiths: [],
    wraithsToSpawn: 0, spawnT: 0,
    inv: { wood: 0, glowcap: 0, flint: 0, berry: 0, stew: 0 },
    oil: 100, hunger: 100,
    particles: [], floatTexts: [], toasts: [],
    trauma: 0, shakeT: 0, hitStopT: 0, hitStopId: 0,
    flashRed: 0, emberT: 0, attackCd: 0,
    keys: {}, mouse: { x: 640, y: 360 }, mouseWorld: { x: 1300, y: 1060 },
    buildOpen: false, buildSel: 0,
    stats: { kills: 0, built: 0, cooked: 0, gathered: 0 },
    over: null, cam: { x: 660, y: 700 }
  };
}

function toast(G, text, color) {
  G.toasts.push({ text: text, color: color || '#ffe9a8', life: 4 });
  if (G.toasts.length > 3) G.toasts.shift();
}
G = newGame();
G.toast = function (text, color) { toast(G, text, color); };
G.nodes = spawnNodes(G);

/** Debug scenes for screenshots (?scene=day|dusk|night|dawn). Harmless: without
    the param the game starts normally on the title screen, day 1 morning. */
function applyDebugScene(G, scene) {
  G.screen = 'playing';
  audioResume();
  if (scene === 'day') {
    G.phase = 'day'; G.phaseT = 26; G.day = 1;
    G.player.x = 1150; G.player.y = 1150;
    G.inv = { wood: 4, glowcap: 3, flint: 2, berry: 2, stew: 0 };
    G.nodes.push({ type: 'driftwood', x: 1210, y: 1200, hp: 2, maxHp: 2, pop: 0 });
    G.nodes.push({ type: 'glowcap', x: 1100, y: 1090, hp: 1, maxHp: 1, pop: 0 });
    G.toast('Siang hari — kumpulkan driftwood & glowcap!', '#ffe9a8');
  } else if (scene === 'dusk') {
    G.phase = 'day'; G.phaseT = DAY_LEN - 8; G.day = 2;
    G.player.x = 1300; G.player.y = 1000;
    G.inv = { wood: 6, glowcap: 4, flint: 3, berry: 3, stew: 1 };
    G.structures.push({ type: 'campfire', x: 1360, y: 980, hp: 999, anim: 0 });
    G.structures.push({ type: 'ward', x: 1240, y: 960, hp: 999, anim: 0 });
    G.buildOpen = true; G.buildSel = 2;
    G.toast('Senja — bangun lantern ward sebelum malam!', '#ffe9a8');
  } else if (scene === 'night') {
    G.phase = 'night'; G.phaseT = 12; G.day = 3; G.night = 3;
    G.player.x = 1300; G.player.y = 1000;
    G.player.hp = 78; G.hunger = 65; G.oil = 62;
    G.inv = { wood: 5, glowcap: 4, flint: 2, berry: 4, stew: 2 };
    G.structures.push({ type: 'campfire', x: 1380, y: 960, hp: 999, anim: 0 });
    G.structures.push({ type: 'ward', x: 1230, y: 950, hp: 999, anim: 0 });
    G.structures.push({ type: 'spikes', x: 1300, y: 900, hp: 3, anim: 0 });
    for (var i = 0; i < 5; i++) spawnWraith(G, 3);
    G.wraiths[0].x = 1420; G.wraiths[0].y = 1060;
    G.wraiths[1].x = 1180; G.wraiths[1].y = 1090;
    G.wraiths[2].x = 1360; G.wraiths[2].y = 1140;
    G.wraiths[3].x = 1240; G.wraiths[3].y = 880;
    G.wraiths[4].x = 1470; G.wraiths[4].y = 940;
    G.toast('MALAM 3 — wraith menyerang! Tetap dalam cahaya!', '#c9a7ff');
  } else if (scene === 'dawn') {
    G.phase = 'day'; G.phaseT = 3; G.day = 4;
    G.player.x = 1330; G.player.y = 1010;
    G.player.hp = 88; G.hunger = 58; G.oil = 74;
    G.inv = { wood: 8, glowcap: 5, flint: 3, berry: 6, stew: 3 };
    G.structures.push({ type: 'campfire', x: 1390, y: 990, hp: 999, anim: 0 });
    G.structures.push({ type: 'pot', x: 1445, y: 1045, hp: 999, anim: 0 });
    G.structures.push({ type: 'ward', x: 1250, y: 1010, hp: 999, anim: 0 });
    G.toast('Fajar hari ke-4 — masak stew di campfire.', '#ffe9a8');
  }
  updateCamera(G);
}

function updateCamera(G) {
  var tx = G.player.x - 640, ty = G.player.y - 360;
  tx = Math.max(-80, Math.min(TIDE_WORLD.w - 1200, tx));
  ty = Math.max(-80, Math.min(TIDE_WORLD.h - 640, ty));
  G.cam.x += (tx - G.cam.x) * 0.12;
  G.cam.y += (ty - G.cam.y) * 0.12;
}

function startGame() {
  G = newGame();
  G.toast = function (text, color) { toast(G, text, color); };
  G.nodes = spawnNodes(G);
  G.screen = 'playing';
  audioResume();
  G.toast('Hari 1 — kumpulkan kayu, glowcap & berry sebelum malam.', '#ffe9a8');
}

function step(dt) {
  G.time += dt;
  G.flashRed = Math.max(0, G.flashRed - dt * 1.6);
  for (var i = G.toasts.length - 1; i >= 0; i--) {
    G.toasts[i].life -= dt;
    if (G.toasts[i].life <= 0) G.toasts.splice(i, 1);
  }
  if (G.screen !== 'playing') return;
  // Hit-stop: world runs slow, shake decays in real time.
  var worldDt = dt;
  if (G.hitStopT > 0) { G.hitStopT -= dt; worldDt = dt * 0.12; }
  var tick = advanceClock(G, worldDt);
  if (tick === 'night') startNightWave(G);
  if (tick === 'dawn') { dawnRespawn(G); sfxDawn(); audioAmbient(false); G.toast('Fajar hari ke-' + G.day + ' — kamu selamat semalam lagi.', '#7dffb0'); }
  if (tick === 'win') {
    G.over = { win: true, reason: '' };
    G.screen = 'over'; sfxWin(); audioAmbient(false);
    return;
  }
  updatePlayer(G, worldDt);
  updateWraithSpawns(G, worldDt);
  updateWraiths(G, worldDt);
  structureEffects(G, worldDt);
  ambientParticles(G, worldDt);
  updateParticles(G, worldDt);
  updateCamera(G);
  if (G.over) { G.screen = 'over'; audioAmbient(false); }
}

/** Night darkness with holes cut for every light source; fog/rain on top. */
function drawLighting(ctx, G, cam) {
  var dl = daylightFactor(G);
  var dark = G.phase === 'day' ? (1 - dl) * 0.5 : 0.82;
  if (dark <= 0.02 && G.weather !== 'fog') return;
  lightCtx.clearRect(0, 0, 1280, 720);
  lightCtx.globalCompositeOperation = 'source-over';
  lightCtx.fillStyle = 'rgba(5,10,30,' + dark + ')';
  lightCtx.fillRect(0, 0, 1280, 720);
  lightCtx.globalCompositeOperation = 'destination-out';
  function hole(x, y, r) {
    var g = lightCtx.createRadialGradient(x, y, r * 0.15, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.75, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lightCtx.fillStyle = g;
    lightCtx.beginPath(); lightCtx.arc(x, y, r, 0, 6.2832); lightCtx.fill();
  }
  hole(G.player.x - cam.x, G.player.y - cam.y, lanternRadius(G));
  for (var i = 0; i < G.structures.length; i++) {
    var s = G.structures[i];
    if (s.type === 'campfire') hole(s.x - cam.x, s.y - cam.y, 180);
    if (s.type === 'ward') hole(s.x - cam.x, s.y - cam.y, 150);
  }
  hole(G.island.lighthouse.x - cam.x, G.island.lighthouse.y - cam.y, 110);
  for (var j = 0; j < G.nodes.length; j++) {
    var n = G.nodes[j];
    if (n.type === 'glowcap') hole(n.x - cam.x, n.y - cam.y, 34);
  }
  ctx.drawImage(lightCanvas, 0, 0);
  if (G.weather === 'fog') {
    ctx.fillStyle = 'rgba(190,200,220,0.10)';
    ctx.fillRect(0, 0, 1280, 720);
  }
  if (G.weather === 'rain') {
    ctx.strokeStyle = 'rgba(160,190,255,0.35)'; ctx.lineWidth = 1;
    for (var k = 0; k < 60; k++) {
      var rx = ((k * 173 + G.time * 420) % 1400) - 60, ry = ((k * 97 + G.time * 700) % 800) - 40;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 6, ry + 16); ctx.stroke();
    }
  }
}

function render() {
  var sh = shakeOffset(G, 1 / 60);
  var cam = { x: G.cam.x + sh.x, y: G.cam.y + sh.y };
  ctx.clearRect(0, 0, 1280, 720);
  drawWorld(ctx, G, cam);
  drawNodes(ctx, G, cam);
  drawStructures(ctx, G, cam);
  drawWraiths(ctx, G, cam);
  drawPlayer(ctx, G, cam);
  drawParticles(ctx, cam, G);
  drawBuildGhost(ctx, G, cam);
  drawLighting(ctx, G, cam);
  if (G.screen === 'playing' || G.screen === 'paused' || G.screen === 'over') drawHUD(ctx, G);
  if (G.screen === 'title') drawTitle(ctx, G);
  if (G.screen === 'paused') drawPause(ctx, G);
  if (G.screen === 'over' && G.over) drawEnd(ctx, G);
}

function screenPos(e) {
  var r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (1280 / r.width), y: (e.clientY - r.top) * (720 / r.height) };
}

function onClick(e) {
  audioResume();
  var pos = screenPos(e);
  G.mouse.x = pos.x; G.mouse.y = pos.y;
  G.mouseWorld.x = pos.x + G.cam.x; G.mouseWorld.y = pos.y + G.cam.y;
  if (G.screen === 'title') { startGame(); return; }
  if (G.screen === 'over') { startGame(); return; }
  if (G.screen === 'paused') { G.screen = 'playing'; return; }
  // Mute button.
  if (pos.x >= 1216 && pos.x <= 1264 && pos.y >= 76 && pos.y <= 106) {
    audioToggleMute();
    G.toast(TIDE_AUDIO.muted ? 'Suara dimatikan.' : 'Suara dinyalakan.', '#cfd8ff');
    return;
  }
  // Inventory click: eat berry/stew.
  var slotW = 62, gap = 8, totalW = 8 * slotW + 7 * gap;
  var x0 = (1280 - totalW) / 2, y0 = 720 - 78;
  if (pos.y >= y0 && pos.y <= y0 + slotW && pos.x >= x0 && pos.x <= x0 + totalW) {
    var idx = Math.floor((pos.x - x0) / (slotW + gap));
    if (idx >= 0 && idx < 8) {
      var s = INV_SLOTS[idx];
      if (s.item === 'berry' || s.item === 'stew') eatItem(G, s.item);
    }
    return;
  }
  // Build placement.
  if (G.buildSel > 0) {
    var def = BUILD_DEFS[G.buildSel - 1];
    if (placeStructure(G, def, G.mouseWorld.x, G.mouseWorld.y)) G.buildSel = 0;
    return;
  }
  playerAttack(G);
}

function onKey(e) {
  var k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(k) >= 0) e.preventDefault();
  audioResume();
  G.keys[k] = true;
  if (k === 'escape') {
    if (G.screen === 'playing') G.screen = 'paused';
    else if (G.screen === 'paused') G.screen = 'playing';
    return;
  }
  if (G.screen !== 'playing') return;
  if (k === 'b') { G.buildOpen = !G.buildOpen; if (!G.buildOpen) G.buildSel = 0; }
  if (k >= '1' && k <= '4') {
    var n = parseInt(k, 10);
    G.buildSel = G.buildSel === n ? 0 : n;
    G.buildOpen = true;
  }
  if (k === 'e') {
    var node = nearestNode(G, G.player.x, G.player.y, 95);
    if (node) gatherHit(G, node);
    else tryCook(G);
  }
  if (k === 'm') audioToggleMute();
  if (k === 'q') eatItem(G, 'berry');
  if (k === 'f') eatItem(G, 'stew');
}

function onMouseMove(e) {
  var pos = screenPos(e);
  G.mouse.x = pos.x; G.mouse.y = pos.y;
  G.mouseWorld.x = pos.x + G.cam.x; G.mouseWorld.y = pos.y + G.cam.y;
}

var lastT = 0;
function loop(t) {
  var dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
  lastT = t;
  step(dt);
  render();
  requestAnimationFrame(loop);
}

function init() {
  canvas = document.getElementById('game');
  ctx = canvas.getContext('2d');
  lightCanvas = document.createElement('canvas');
  lightCanvas.width = 1280; lightCanvas.height = 720;
  lightCtx = lightCanvas.getContext('2d');
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('mousemove', onMouseMove);
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', function (e) { G.keys[e.key.toLowerCase()] = false; });
  var params = new URLSearchParams(window.location.search);
  var scene = params.get('scene');
  if (scene) applyDebugScene(G, scene);
  updateCamera(G);
  window.__TIDELIGHT__ = { state: function () { return G; }, version: '1.0.0' };
  window.__tidelightReady = true;
  requestAnimationFrame(loop);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
