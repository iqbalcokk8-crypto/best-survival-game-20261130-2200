// player.js — the lighthouse keeper: movement, lantern oil, hunger, damage.
// Light is life: the lantern's radius shrinks as oil runs out.

/** Lantern light radius: shrinks as oil drains. Oil 0 = a dying ember. */
function lanternRadius(G) {
  return 55 + (G.oil / 100) * 125;
}

function newPlayer() {
  return {
    x: 1300, y: 1060, vx: 0, vy: 0, speed: 215,
    hp: 100, dir: 1, moving: false, swing: 0,
    stepT: 0, eatCd: 0
  };
}

function updatePlayer(G, dt) {
  var p = G.player;
  p.swing = Math.max(0, p.swing - dt * 4);
  p.eatCd -= dt; p.attackCd = Math.max(0, (G.attackCd || 0) - dt); G.attackCd = p.attackCd;
  var mx = 0, my = 0;
  if (G.keys['arrowleft'] || G.keys['a']) mx -= 1;
  if (G.keys['arrowright'] || G.keys['d']) mx += 1;
  if (G.keys['arrowup'] || G.keys['w']) my -= 1;
  if (G.keys['arrowdown'] || G.keys['s']) my += 1;
  var len = Math.hypot(mx, my);
  p.moving = len > 0;
  if (len > 0) {
    mx /= len; my /= len;
    p.dir = mx !== 0 ? (mx > 0 ? 1 : -1) : p.dir;
    var nx = p.x + mx * p.speed * dt, ny = p.y + my * p.speed * dt;
    if (!collides(G, nx, p.y)) p.x = nx;
    if (!collides(G, p.x, ny)) p.y = ny;
    p.stepT -= dt;
    if (p.stepT <= 0) { p.stepT = 0.34; spawnParticles(G, p.x, p.y + 16, { n: 1, color: 'rgba(255,255,255,0.5)', speed: 12, size: 2, life: 0.3 }); }
  }
  // Hunger drains; starvation hurts.
  var drain = G.phase === 'night' ? 0.55 : 0.34;
  G.hunger = Math.max(0, G.hunger - drain * dt);
  if (G.hunger <= 0) {
    p.hp -= 2.2 * dt;
    if (Math.random() < dt * 0.5) G.toast('Kamu kelaparan! Makan berry atau stew.', '#ff9a9a');
  }
  // Lantern oil burns at night; the dark drains health outside light.
  if (G.phase === 'night') {
    G.oil = Math.max(0, G.oil - 0.85 * dt);
    if (!lightAt(G, p.x, p.y)) {
      p.hp -= 1.6 * dt;
      if (Math.random() < dt * 0.4) spawnParticles(G, p.x, p.y - 10, { n: 1, color: '#8a7bd8', speed: 20, size: 2, life: 0.5 });
    } else if (G.oil > 5) {
      p.hp = Math.min(100, p.hp + 1.1 * dt); // light heals a little
    }
    if (G.oil <= 0 && Math.random() < dt * 0.5) G.toast('Minyak lentera HABIS! Cari glowcap — cahayamu sekarat.', '#ff9a9a');
  }
  if (p.hp <= 0) G.over = { win: false, reason: G.hunger <= 0 ? 'Kelaparan di pulau yang sunyi.' : 'Kegelapan menelan sang keeper.' };
}

/** Circle collision vs water edge, trees, rocks and the lighthouse. */
function collides(G, x, y) {
  if (!isLand(x, y)) return true;
  if (Math.hypot(x - G.island.lighthouse.x, y - G.island.lighthouse.y) < G.island.lighthouse.r + 10) return true;
  for (var i = 0; i < G.island.trees.length; i++) {
    var t = G.island.trees[i];
    if (Math.hypot(x - t.x, y - t.y) < 14) return true;
  }
  for (var j = 0; j < G.island.rocks.length; j++) {
    var r = G.island.rocks[j];
    if (Math.hypot(x - r.x, y - r.y) < r.r * 0.8) return true;
  }
  for (var k = 0; k < G.structures.length; k++) {
    var s = G.structures[k];
    if (s.type === 'campfire' || s.type === 'pot') {
      if (Math.hypot(x - s.x, y - s.y) < 22) return true;
    }
  }
  return false;
}

/** Damage the keeper: red flash, shake, floating number, hurt sound. */
function hurtPlayer(G, dmg, fromX, fromY) {
  var p = G.player;
  p.hp -= dmg;
  G.flashRed = 0.55;
  addTrauma(G, 0.45);
  spawnFloatText(G, p.x, p.y - 30, '-' + dmg + ' HP', '#ff6b6b');
  spawnParticles(G, p.x, p.y, { n: 10, color: '#ff6b6b', speed: 120 });
  sfxHurt();
  var dx = p.x - fromX, dy = p.y - fromY, d = Math.hypot(dx, dy) || 1;
  var nx = p.x + (dx / d) * 22, ny = p.y + (dy / d) * 22;
  if (!collides(G, nx, ny)) { p.x = nx; p.y = ny; }
  if (p.hp <= 0) G.over = { win: false, reason: 'Seorang mist wraith menyentuhmu dalam gelap.' };
}

/** Eat from the inventory: berry +12 hunger, stew +45 hunger. */
function eatItem(G, item) {
  var p = G.player;
  if (p.eatCd > 0) return;
  if (item === 'berry' && (G.inv.berry || 0) > 0) {
    G.inv.berry -= 1; G.hunger = Math.min(100, G.hunger + 12);
    p.eatCd = 0.4; spawnFloatText(G, p.x, p.y - 30, '+12 Hunger', '#ffb3c2'); sfxPickup();
  } else if (item === 'stew' && (G.inv.stew || 0) > 0) {
    G.inv.stew -= 1; G.hunger = Math.min(100, G.hunger + 45);
    p.eatCd = 0.4; spawnFloatText(G, p.x, p.y - 30, '+45 Hunger', '#ffb36b'); sfxCook();
  }
}

function drawPlayer(ctx, G, cam) {
  var p = G.player, sx = p.x - cam.x, sy = p.y - cam.y;
  var bob = p.moving ? Math.sin(G.time * 11) * 2.5 : Math.sin(G.time * 2) * 1;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 18, 14, 5, 0, 0, 6.2832); ctx.fill();
  // Cloak.
  ctx.fillStyle = '#3e5c8a';
  ctx.beginPath(); ctx.moveTo(sx - 12, sy + 16); ctx.lineTo(sx - 9, sy - 6 + bob * 0.3); ctx.lineTo(sx + 9, sy - 6 + bob * 0.3); ctx.lineTo(sx + 12, sy + 16); ctx.closePath(); ctx.fill();
  // Belt + satchel.
  ctx.fillStyle = '#6b4a2f'; ctx.fillRect(sx - 9, sy + 4, 18, 4);
  ctx.fillStyle = '#8a6a3e'; ctx.fillRect(sx + 8, sy + 2, 8, 9);
  // Head + hood.
  ctx.fillStyle = '#f2c89b'; ctx.beginPath(); ctx.arc(sx, sy - 12 + bob * 0.3, 9, 0, 6.2832); ctx.fill();
  ctx.fillStyle = '#2e4a6b';
  ctx.beginPath(); ctx.arc(sx, sy - 14 + bob * 0.3, 10, 3.1416, 0); ctx.fill();
  ctx.fillRect(sx - 10, sy - 16 + bob * 0.3, 20, 4);
  // Beard.
  ctx.fillStyle = '#d8d3c3';
  ctx.beginPath(); ctx.arc(sx, sy - 5 + bob * 0.3, 5, 0, 3.1416); ctx.fill();
  // Lantern arm: swings when attacking.
  var armA = -0.5 * p.dir + (p.swing > 0 ? -p.swing * 1.6 * p.dir : 0);
  var lx = sx + Math.cos(armA) * 20 * p.dir, ly = sy + 2 + Math.sin(armA) * 14 + bob * 0.3;
  ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx + 6 * p.dir, sy - 2); ctx.lineTo(lx, ly); ctx.stroke();
  // Lantern glow + lamp.
  var lr = lanternRadius(G);
  var glowR = 10 + Math.min(14, lr / 14);
  ctx.fillStyle = 'rgba(255,215,107,0.35)';
  ctx.beginPath(); ctx.arc(lx, ly, glowR + 6, 0, 6.2832); ctx.fill();
  ctx.fillStyle = '#2e2a26'; ctx.fillRect(lx - 5, ly - 8, 10, 14);
  ctx.fillStyle = G.oil > 5 ? '#ffd76b' : '#5a4a30';
  ctx.beginPath(); ctx.arc(lx, ly - 1, 4, 0, 6.2832); ctx.fill();
  // Swing arc flash.
  if (p.swing > 0.55) {
    ctx.strokeStyle = 'rgba(255,215,107,' + (p.swing - 0.55) * 1.6 + ')';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(sx, sy, 46, -0.9 * p.dir, 0.9 * p.dir); ctx.stroke();
  }
}
