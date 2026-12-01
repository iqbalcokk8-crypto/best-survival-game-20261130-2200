// wraiths.js — mist wraiths: the night threat. They spawn from the fog,
// hunt the keeper, and melt in friendly light. Stronger every night.

function wraithWaveSize(night) { return Math.min(12, 2 + night); }
function wraithHp(night) { return 22 + night * 7; }
function wraithSpeed(night) { return 62 + night * 4; }

/** Spawn one wraith at the island edge, in the fog, away from the player. */
function spawnWraith(G, night) {
  var a = Math.random() * 6.2832, d = 0.92 + Math.random() * 0.06;
  var x = TIDE_WORLD.cx + Math.cos(a) * TIDE_WORLD.rx * d;
  var y = TIDE_WORLD.cy + Math.sin(a) * TIDE_WORLD.ry * d;
  var kind = Math.random();
  G.wraiths.push({
    x: x, y: y,
    hp: wraithHp(night), maxHp: wraithHp(night),
    speed: wraithSpeed(night) * (kind < 0.25 ? 1.35 : 1), // swift wraiths
    big: kind > 0.8, // brute wraiths: slower, tougher
    hitCd: 0, wobble: Math.random() * 6.28, flash: 0,
    dmg: kind > 0.8 ? 10 : 6
  });
  var last = G.wraiths[G.wraiths.length - 1];
  if (last.big) { last.hp *= 1.6; last.maxHp *= 1.6; last.speed *= 0.75; }
}

/** Start the night's wave: wraiths rise from the mist. */
function startNightWave(G) {
  var n = wraithWaveSize(G.night);
  G.wraithsToSpawn = n;
  G.spawnT = 0;
  G.toast('MALAM ' + G.night + ' — ' + n + ' mist wraith merayap dari kabut! Tetap dalam cahaya!', '#c9a7ff');
  sfxNight();
  audioAmbient(true);
}

/** Trickle-spawn the wave over the first seconds of the night. */
function updateWraithSpawns(G, dt) {
  if (G.wraithsToSpawn <= 0) return;
  G.spawnT -= dt;
  if (G.spawnT <= 0) {
    spawnWraith(G, G.night);
    G.wraithsToSpawn -= 1;
    G.spawnT = 1.4;
  }
}

function updateWraiths(G, dt) {
  var p = G.player;
  for (var i = G.wraiths.length - 1; i >= 0; i--) {
    var w = G.wraiths[i];
    w.hitCd -= dt; w.flash = Math.max(0, w.flash - dt * 4);
    var dx = p.x - w.x, dy = p.y - w.y, d = Math.hypot(dx, dy) || 1;
    // Wraiths slow down inside friendly light — light is safety.
    var inLight = lightAt(G, w.x, w.y);
    var sp = w.speed * (inLight ? 0.45 : 1);
    w.wobble += dt * 3;
    var wx = Math.cos(w.wobble) * 14, wy = Math.sin(w.wobble * 1.3) * 14;
    w.x += (dx / d) * sp * dt + wx * dt * 0.4;
    w.y += (dy / d) * sp * dt + wy * dt * 0.4;
    // Spike fence: touching spikes hurts and knocks back.
    for (var j = 0; j < G.structures.length; j++) {
      var s = G.structures[j];
      if (s.type === 'spikes' && Math.hypot(w.x - s.x, w.y - s.y) < 34) {
        w.hp -= 26; w.flash = 1;
        w.x += (w.x - s.x) / 34 * 26; w.y += (w.y - s.y) / 34 * 26;
        s.hp -= 1;
        spawnParticles(G, w.x, w.y, { n: 6, color: '#d8d3c3', speed: 80 });
        if (s.hp <= 0) { G.structures.splice(j, 1); G.toast('Spike fence hancur!', '#ff9a9a'); }
        if (w.hp <= 0) { killWraith(G, w); break; }
      }
    }
    if (w.hp <= 0) continue;
    // Contact attack on the keeper (1.3s cooldown so a swarm is survivable).
    if (d < 34 && w.hitCd <= 0) {
      w.hitCd = 1.3;
      hurtPlayer(G, w.dmg, w.x, w.y);
    }
  }
}

/** The keeper's lantern swing: hurts the nearest wraith in range. */
function playerAttack(G) {
  var p = G.player;
  if (G.attackCd > 0) return;
  G.attackCd = 0.45;
  p.swing = 1;
  var best = null, bestD = 130;
  for (var i = 0; i < G.wraiths.length; i++) {
    var w = G.wraiths[i], d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < bestD) { bestD = d; best = w; }
  }
  if (best) {
    var dmg = 26;
    best.hp -= dmg;
    best.flash = 1;
    var kx = (best.x - p.x) / (bestD || 1), ky = (best.y - p.y) / (bestD || 1);
    best.x += kx * 30; best.y += ky * 30;
    spawnParticles(G, best.x, best.y, { n: 12, color: '#c9a7ff', speed: 130 });
    spawnFloatText(G, best.x, best.y - 22, '-' + dmg, '#e8d5ff');
    sfxHit();
    addTrauma(G, 0.3);
    hitStop(G, 0.06);
    if (best.hp <= 0) killWraith(G, best);
    return 'wraith';
  }
  // No wraith: try gathering, else cooking, else a harmless swing.
  var node = nearestNode(G, G.mouseWorld.x, G.mouseWorld.y, 130);
  if (!node) node = nearestNode(G, p.x, p.y, 90);
  if (node) { gatherHit(G, node); return 'gather'; }
  tryCook(G);
  return 'swing';
}

function killWraith(G, w) {
  var idx = G.wraiths.indexOf(w);
  if (idx >= 0) G.wraiths.splice(idx, 1);
  spawnParticles(G, w.x, w.y, { n: 26, color: '#b48cff', speed: 150 });
  spawnParticles(G, w.x, w.y, { n: 10, color: '#ffffff', speed: 60 });
  spawnFloatText(G, w.x, w.y - 24, 'Wraith hancur!', '#c9a7ff');
  sfxWraithDie();
  addTrauma(G, 0.35);
  hitStop(G, 0.09);
  G.stats.kills += 1;
  // A slain wraith sometimes drops a glowcap — light rewards the brave.
  if (Math.random() < 0.4) {
    G.nodes.push({ type: 'glowcap', x: w.x, y: w.y, hp: 1, maxHp: 1, pop: 0 });
  }
}

/** Wraiths left tonight: alive + still to spawn. */
function wraithsLeft(G) { return G.wraiths.length + G.wraithsToSpawn; }

function drawWraiths(ctx, G, cam) {
  for (var i = 0; i < G.wraiths.length; i++) {
    var w = G.wraiths[i], sx = w.x - cam.x, sy = w.y - cam.y;
    if (sx < -80 || sx > 1360 || sy < -80 || sy > 800) continue;
    var bob = Math.sin(G.time * 4 + w.wobble) * 4;
    var r = w.big ? 26 : 18;
    // Misty body.
    ctx.fillStyle = w.flash > 0 ? 'rgba(255,220,220,0.85)' : 'rgba(178,156,255,0.75)';
    ctx.beginPath();
    ctx.arc(sx, sy + bob - 6, r, 0, 6.2832);
    ctx.arc(sx - r * 0.6, sy + bob + 6, r * 0.7, 0, 6.2832);
    ctx.arc(sx + r * 0.6, sy + bob + 6, r * 0.7, 0, 6.2832);
    ctx.fill();
    ctx.fillStyle = w.flash > 0 ? 'rgba(255,220,220,0.5)' : 'rgba(140,110,230,0.45)';
    ctx.beginPath();
    ctx.moveTo(sx - r, sy + bob + 8);
    ctx.quadraticCurveTo(sx - r * 0.5, sy + bob + 26 + Math.sin(G.time * 6 + i) * 5, sx, sy + bob + 12);
    ctx.quadraticCurveTo(sx + r * 0.5, sy + bob + 26 - Math.sin(G.time * 6 + i) * 5, sx + r, sy + bob + 8);
    ctx.closePath(); ctx.fill();
    // Glowing eyes.
    ctx.fillStyle = '#ff5a6e';
    ctx.beginPath(); ctx.arc(sx - 7, sy + bob - 10, 3.2, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 7, sy + bob - 10, 3.2, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(255,90,110,0.3)';
    ctx.beginPath(); ctx.arc(sx - 7, sy + bob - 10, 6, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 7, sy + bob - 10, 6, 0, 6.2832); ctx.fill();
    // HP bar.
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(sx - 18, sy + bob - r - 14, 36, 5);
    ctx.fillStyle = '#b48cff'; ctx.fillRect(sx - 18, sy + bob - r - 14, 36 * Math.max(0, w.hp / w.maxHp), 5);
  }
}
