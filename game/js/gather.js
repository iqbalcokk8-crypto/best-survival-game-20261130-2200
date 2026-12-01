// gather.js — driftwood, glowcap, flint and berry nodes: spawn, draw, gather.
// Gathering feeds crafting; glowcap also feeds the lantern's oil.

var NODE_DEFS = {
  driftwood: { label: 'Driftwood', item: 'wood', hits: 2, color: '#b08954', glow: null },
  glowcap:   { label: 'Glowcap',   item: 'glowcap', hits: 1, color: '#7dffb0', glow: '#7dffb0' },
  flint:     { label: 'Flint',     item: 'flint', hits: 2, color: '#9aa0a8', glow: null },
  berry:     { label: 'Berry Bush', item: 'berry', hits: 3, color: '#c94f6d', glow: null }
};

function spawnNodes(G) {
  var rnd = mulberry32(777), nodes = [], i, x, y, d, t, placed;
  function tryPlace(type, ok) {
    for (var k = 0; k < 60; k++) {
      x = 200 + rnd() * 2200; y = 200 + rnd() * 1400; d = islandDist(x, y);
      if (ok(d) && Math.hypot(x - 1300, y - 620) > 110) {
        nodes.push({ type: type, x: x, y: y, hp: NODE_DEFS[type].hits, maxHp: NODE_DEFS[type].hits, pop: 0 });
        return;
      }
    }
  }
  for (i = 0; i < 14; i++) tryPlace('driftwood', function (d) { return d >= 0.84 && d < 0.99; });
  for (i = 0; i < 12; i++) tryPlace('glowcap', function (d) { return d < 0.7; });
  for (i = 0; i < 10; i++) tryPlace('flint', function (d) { return d < 0.95; });
  for (i = 0; i < 10; i++) tryPlace('berry', function (d) { return d < 0.78; });
  return nodes;
}

/** At dawn, the tide washes up fresh driftwood and glowcaps regrow. */
function dawnRespawn(G) {
  var rnd = Math.random, added = 0, i, x, y, d;
  for (i = 0; i < 4; i++) {
    x = 200 + rnd() * 2200; y = 200 + rnd() * 1400; d = islandDist(x, y);
    if (d >= 0.84 && d < 0.99) { G.nodes.push({ type: 'driftwood', x: x, y: y, hp: 2, maxHp: 2, pop: 0 }); added++; }
  }
  for (i = 0; i < 3; i++) {
    x = 300 + rnd() * 2000; y = 300 + rnd() * 1200; d = islandDist(x, y);
    if (d < 0.7) { G.nodes.push({ type: 'glowcap', x: x, y: y, hp: 1, maxHp: 1, pop: 0 }); added++; }
  }
  if (added > 0) G.toast('Fajar: ' + added + ' sumber baru muncul di pulau.', '#ffe9a8');
}

/** Nearest gatherable node within range of (x, y). */
function nearestNode(G, x, y, range) {
  var best = null, bestD = range;
  for (var i = 0; i < G.nodes.length; i++) {
    var n = G.nodes[i], d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

/** One gather hit: yields 1 item, pops the node (squash & stretch), sparkles. */
function gatherHit(G, node) {
  var def = NODE_DEFS[node.type];
  node.hp -= 1;
  node.pop = 1; // squash & stretch timer
  G.inv[def.item] = (G.inv[def.item] || 0) + 1;
  if (node.type === 'glowcap') {
    G.oil = Math.min(100, G.oil + 18);
    spawnFloatText(G, node.x, node.y - 20, '+1 Glowcap  +18 oil', '#7dffb0');
  } else {
    spawnFloatText(G, node.x, node.y - 20, '+1 ' + def.label, '#ffe9a8');
  }
  spawnParticles(G, node.x, node.y, { n: 8, color: def.color, speed: 70 });
  sfxPickup();
  addTrauma(G, 0.08);
  if (node.hp <= 0) {
    var idx = G.nodes.indexOf(node);
    if (idx >= 0) G.nodes.splice(idx, 1);
    spawnParticles(G, node.x, node.y, { n: 14, color: def.color, speed: 110 });
  }
}

function drawNodes(ctx, G, cam) {
  for (var i = 0; i < G.nodes.length; i++) {
    var n = G.nodes[i], def = NODE_DEFS[n.type];
    var sx = n.x - cam.x, sy = n.y - cam.y;
    if (sx < -60 || sx > 1340 || sy < -60 || sy > 780) continue;
    if (n.pop > 0) n.pop = Math.max(0, n.pop - 0.06);
    var popScale = 1 + Math.sin(n.pop * 3.1416) * 0.3; // squash & stretch pop
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(popScale, 2 - popScale > 0.4 ? 1 / popScale : 1);
    if (n.type === 'driftwood') {
      ctx.strokeStyle = '#8a6a3e'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-16, 6); ctx.lineTo(16, -6); ctx.stroke();
      ctx.strokeStyle = '#b08954'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-12, 10); ctx.lineTo(12, -2); ctx.stroke();
    } else if (n.type === 'glowcap') {
      var pulse = 0.7 + Math.sin(G.time * 3 + n.x) * 0.3;
      ctx.fillStyle = 'rgba(125,255,176,' + (0.25 * pulse) + ')';
      ctx.beginPath(); ctx.arc(0, 0, 22 * pulse, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#7dffb0';
      ctx.beginPath(); ctx.arc(-6, 2, 6, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(5, -2, 7, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#2e8a5a';
      ctx.fillRect(-2, 4, 4, 8);
    } else if (n.type === 'flint') {
      ctx.fillStyle = '#7d838c';
      ctx.beginPath(); ctx.moveTo(-10, 6); ctx.lineTo(-4, -9); ctx.lineTo(8, -6); ctx.lineTo(11, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c8ccd2';
      ctx.beginPath(); ctx.moveTo(-4, -9); ctx.lineTo(2, -2); ctx.lineTo(-2, 2); ctx.closePath(); ctx.fill();
    } else if (n.type === 'berry') {
      ctx.fillStyle = '#3f7a3a';
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(-9, 4, 10, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(9, 4, 10, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#e0587a';
      ctx.beginPath(); ctx.arc(-6, -4, 3.5, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(4, -6, 3.5, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(8, 3, 3.5, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
    // HP pips for multi-hit nodes.
    if (n.maxHp > 1) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(sx - 12, sy - 26, 24, 4);
      ctx.fillStyle = '#ffd76b'; ctx.fillRect(sx - 12, sy - 26, 24 * (n.hp / n.maxHp), 4);
    }
  }
}
