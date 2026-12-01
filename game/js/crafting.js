// crafting.js — build menu, structures (campfire, lantern ward, spike fence,
// cook pot) and cooking. Gathering leads to crafting that answers the night.

var BUILD_DEFS = [
  { key: '1', type: 'campfire', name: 'Campfire', cost: { wood: 3, flint: 1 },
    desc: 'Api + cahaya besar. Masak stew (E).' },
  { key: '2', type: 'ward', name: 'Lantern Ward', cost: { wood: 2, glowcap: 2 },
    desc: 'Cahaya pelindung, lukai wraith.' },
  { key: '3', type: 'spikes', name: 'Spike Fence', cost: { wood: 3 },
    desc: 'Pagar duri: lukai wraith yang lewat.' },
  { key: '4', type: 'pot', name: 'Cook Pot', cost: { wood: 2, flint: 1 },
    desc: 'Stew lezat: +45 hunger, +10 HP.' }
];

function canAfford(G, cost) {
  for (var k in cost) if ((G.inv[k] || 0) < cost[k]) return false;
  return true;
}

function payCost(G, cost) {
  for (var k in cost) G.inv[k] -= cost[k];
}

function costText(cost) {
  var parts = [];
  for (var k in cost) parts.push(cost[k] + ' ' + k);
  return parts.join(' + ');
}

/** Ghost placement validity: on land, not on a tree/rock/lighthouse, near player. */
function ghostValid(G, x, y) {
  if (!isLand(x, y)) return false;
  if (Math.hypot(x - G.player.x, y - G.player.y) > 170) return false;
  if (Math.hypot(x - G.island.lighthouse.x, y - G.island.lighthouse.y) < 80) return false;
  for (var i = 0; i < G.island.trees.length; i++) {
    if (Math.hypot(x - G.island.trees[i].x, y - G.island.trees[i].y) < 30) return false;
  }
  for (var j = 0; j < G.structures.length; j++) {
    if (Math.hypot(x - G.structures[j].x, y - G.structures[j].y) < 46) return false;
  }
  return true;
}

function placeStructure(G, def, x, y) {
  if (!canAfford(G, def.cost)) { G.toast('Kurang bahan: ' + costText(def.cost), '#ff9a9a'); return false; }
  if (!ghostValid(G, x, y)) { G.toast('Tidak bisa dibangun di sini.', '#ff9a9a'); return false; }
  payCost(G, def.cost);
  G.structures.push({ type: def.type, x: x, y: y, hp: def.type === 'spikes' ? 3 : 999, anim: 0 });
  spawnParticles(G, x, y, { n: 16, color: '#ffd76b', speed: 90 });
  spawnFloatText(G, x, y - 24, def.name + ' dibangun!', '#ffe9a8');
  sfxCraft();
  addTrauma(G, 0.12);
  G.stats.built += 1;
  return true;
}

/** Cook 1 berry into 1 stew at a campfire or cook pot. */
function tryCook(G) {
  if ((G.inv.berry || 0) < 1) { G.toast('Butuh 1 berry untuk memasak.', '#ff9a9a'); return; }
  var near = null;
  for (var i = 0; i < G.structures.length; i++) {
    var s = G.structures[i];
    if ((s.type === 'campfire' || s.type === 'pot') && Math.hypot(s.x - G.player.x, s.y - G.player.y) < 110) { near = s; break; }
  }
  if (!near) { G.toast('Berdiri di dekat campfire atau cook pot untuk memasak.', '#ff9a9a'); return; }
  G.inv.berry -= 1;
  G.inv.stew = (G.inv.stew || 0) + 1;
  if (near.type === 'pot') G.player.hp = Math.min(100, G.player.hp + 10);
  spawnParticles(G, near.x, near.y - 10, { n: 12, color: '#ff9a3c', speed: 60, up: 40 });
  spawnFloatText(G, G.player.x, G.player.y - 30, '+1 Stew' + (near.type === 'pot' ? '  +10 HP' : ''), '#ffb36b');
  sfxCook();
  G.stats.cooked += 1;
}

/** Ward light hurts wraiths; spikes hurt on touch; campfire light is safe ground. */
function structureEffects(G, dt) {
  for (var i = 0; i < G.structures.length; i++) {
    var s = G.structures[i];
    s.anim += dt;
    if (s.type === 'ward') {
      for (var j = 0; j < G.wraiths.length; j++) {
        var w = G.wraiths[j];
        if (Math.hypot(w.x - s.x, w.y - s.y) < 150) {
          w.hp -= 6 * dt;
          if (Math.random() < dt * 6) spawnParticles(G, w.x, w.y, { n: 2, color: '#8fe3ff', speed: 40 });
          if (w.hp <= 0) killWraith(G, w);
        }
      }
    }
  }
}

/** Is (x,y) inside any friendly light? Standing in light heals a little at night. */
function lightAt(G, x, y) {
  var r = lanternRadius(G);
  if (Math.hypot(x - G.player.x, y - G.player.y) < r) return true;
  for (var i = 0; i < G.structures.length; i++) {
    var s = G.structures[i];
    var lr = s.type === 'campfire' ? 180 : s.type === 'ward' ? 150 : 0;
    if (lr > 0 && Math.hypot(x - s.x, y - s.y) < lr) return true;
  }
  if (Math.hypot(x - G.island.lighthouse.x, y - G.island.lighthouse.y) < 90) return true;
  return false;
}

function drawStructures(ctx, G, cam) {
  for (var i = 0; i < G.structures.length; i++) {
    var s = G.structures[i], sx = s.x - cam.x, sy = s.y - cam.y;
    if (sx < -120 || sx > 1400 || sy < -120 || sy > 840) continue;
    if (s.type === 'campfire') {
      ctx.fillStyle = '#7a7d84';
      ctx.beginPath(); ctx.arc(sx - 12, sy + 8, 7, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + 12, sy + 8, 7, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(sx, sy + 10, 7, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx - 14, sy + 4); ctx.lineTo(sx + 14, sy - 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sx + 14, sy + 4); ctx.lineTo(sx - 14, sy - 4); ctx.stroke();
      var fl = 1 + Math.sin(s.anim * 9) * 0.18;
      ctx.fillStyle = '#ff7a2e';
      ctx.beginPath(); ctx.moveTo(sx, sy - 26 * fl); ctx.quadraticCurveTo(sx + 12, sy - 6, sx, sy + 4); ctx.quadraticCurveTo(sx - 12, sy - 6, sx, sy - 26 * fl); ctx.fill();
      ctx.fillStyle = '#ffd76b';
      ctx.beginPath(); ctx.moveTo(sx, sy - 16 * fl); ctx.quadraticCurveTo(sx + 7, sy - 2, sx, sy + 4); ctx.quadraticCurveTo(sx - 7, sy - 2, sx, sy - 16 * fl); ctx.fill();
    } else if (s.type === 'ward') {
      ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx, sy + 14); ctx.lineTo(sx, sy - 14); ctx.stroke();
      var glow = 0.5 + Math.sin(s.anim * 3) * 0.2;
      ctx.fillStyle = 'rgba(143,227,255,' + glow * 0.4 + ')';
      ctx.beginPath(); ctx.arc(sx, sy - 22, 26, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#2e4a5a'; ctx.fillRect(sx - 9, sy - 32, 18, 16);
      ctx.fillStyle = '#8fe3ff'; ctx.beginPath(); ctx.arc(sx, sy - 24, 6, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = '#8fe3ff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(sx, sy - 8, 20, 0, 6.2832); ctx.stroke();
    } else if (s.type === 'spikes') {
      ctx.fillStyle = '#7a5c38'; ctx.fillRect(sx - 22, sy + 8, 44, 8);
      ctx.fillStyle = '#d8d3c3';
      for (var k = -2; k <= 2; k++) {
        ctx.beginPath(); ctx.moveTo(sx + k * 9 - 5, sy + 8); ctx.lineTo(sx + k * 9, sy - 12); ctx.lineTo(sx + k * 9 + 5, sy + 8); ctx.closePath(); ctx.fill();
      }
      if (s.hp <= 1) { ctx.fillStyle = 'rgba(255,80,80,0.5)'; ctx.fillRect(sx - 22, sy - 16, 44, 3); }
    } else if (s.type === 'pot') {
      ctx.fillStyle = '#3a3f4a';
      ctx.beginPath(); ctx.arc(sx, sy + 2, 15, 0, 3.1416); ctx.fill();
      ctx.fillRect(sx - 15, sy - 4, 30, 8);
      ctx.fillStyle = '#c96b2e';
      ctx.beginPath(); ctx.arc(sx, sy - 4, 11, 0, 3.1416); ctx.fill();
      ctx.fillStyle = 'rgba(255,180,90,0.7)';
      ctx.beginPath(); ctx.arc(sx - 4, sy - 6, 2.5, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + 5, sy - 7, 2, 0, 6.2832); ctx.fill();
    }
  }
}

/** Build ghost preview following the mouse when a build is selected. */
function drawBuildGhost(ctx, G, cam) {
  if (!G.buildSel) return;
  var def = BUILD_DEFS[G.buildSel - 1];
  var wx = G.mouse.x + cam.x, wy = G.mouse.y + cam.y;
  var ok = ghostValid(G, wx, wy) && canAfford(G, def.cost);
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = ok ? '#7dffb0' : '#ff6b6b';
  ctx.beginPath(); ctx.arc(wx - cam.x, wy - cam.y, 26, 0, 6.2832); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(def.name + ' — ' + costText(def.cost), wx - cam.x, wy - cam.y - 34);
  ctx.textAlign = 'left';
}
