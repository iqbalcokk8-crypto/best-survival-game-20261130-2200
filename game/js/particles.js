// particles.js — juice: trauma shake, hit-stop, particles, floating damage numbers.
// Visual feedback only; it never moves bodies or changes simulation results.

/** Trauma-based screen shake: shake = trauma^2, decays in real time. */
function addTrauma(G, amount) {
  G.trauma = Math.min(1, G.trauma + amount);
}

function shakeOffset(G, realDt) {
  if (G.trauma <= 0) return { x: 0, y: 0 };
  G.trauma = Math.max(0, G.trauma - 1.3 * realDt);
  var s = G.trauma * G.trauma;
  G.shakeT += realDt * 30;
  return {
    x: 13 * s * Math.sin(G.shakeT * 1.7),
    y: 9 * s * Math.sin(G.shakeT * 2.3)
  };
}

/** Hit-stop: freeze the world briefly (real-time restore, newest call wins). */
function hitStop(G, duration) {
  G.hitStopT = Math.max(G.hitStopT, duration);
  G.hitStopId += 1;
}

function spawnParticles(G, x, y, opts) {
  var n = opts.n || 8, i, a, sp;
  for (i = 0; i < n; i++) {
    a = Math.random() * 6.2832; sp = (opts.speed || 60) * (0.4 + Math.random() * 0.8);
    G.particles.push({
      x: x, y: y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.up || 0),
      life: 0.35 + Math.random() * (opts.life || 0.4),
      maxLife: 0.75, size: 2 + Math.random() * (opts.size || 3),
      color: opts.color || '#ffd76b', grav: opts.grav || 0, fade: true
    });
  }
}

function spawnFloatText(G, x, y, text, color) {
  G.floatTexts.push({ x: x, y: y, text: text, color: color || '#fff', life: 1.0 });
}

function updateParticles(G, dt) {
  var i, p;
  for (i = G.particles.length - 1; i >= 0; i--) {
    p = G.particles[i];
    p.life -= dt;
    if (p.life <= 0) { G.particles.splice(i, 1); continue; }
    p.vy += p.grav * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.98; p.vy *= 0.98;
  }
  for (i = G.floatTexts.length - 1; i >= 0; i--) {
    var f = G.floatTexts[i];
    f.life -= dt; f.y -= 34 * dt;
    if (f.life <= 0) G.floatTexts.splice(i, 1);
  }
}

/** Campfire embers + glowcap sparkles, spawned every frame while visible. */
function ambientParticles(G, dt) {
  G.emberT -= dt;
  if (G.emberT > 0) return;
  G.emberT = 0.12;
  var s;
  for (var i = 0; i < G.structures.length; i++) {
    s = G.structures[i];
    if (s.type === 'campfire') {
      G.particles.push({
        x: s.x + (Math.random() - 0.5) * 22, y: s.y - 6,
        vx: (Math.random() - 0.5) * 12, vy: -34 - Math.random() * 26,
        life: 0.6 + Math.random() * 0.5, maxLife: 1.1,
        size: 2 + Math.random() * 2.5, color: Math.random() < 0.5 ? '#ff9a3c' : '#ffd76b',
        grav: -30, fade: true
      });
    }
    if (s.type === 'ward') {
      G.particles.push({
        x: s.x + (Math.random() - 0.5) * 60, y: s.y + (Math.random() - 0.5) * 60,
        vx: 0, vy: -12, life: 0.9, maxLife: 0.9,
        size: 1.5 + Math.random() * 1.5, color: '#8fe3ff', grav: 0, fade: true
      });
    }
  }
  if (G.phase === 'night' || daylightFactor(G) < 0.6) {
    for (var j = 0; j < G.nodes.length; j++) {
      var nd = G.nodes[j];
      if (nd.type === 'glowcap' && Math.random() < 0.25) {
        G.particles.push({
          x: nd.x + (Math.random() - 0.5) * 16, y: nd.y + (Math.random() - 0.5) * 10,
          vx: 0, vy: -8, life: 0.8, maxLife: 0.8,
          size: 2, color: '#7dffb0', grav: 0, fade: true
        });
      }
    }
  }
}

function drawParticles(ctx, cam, G) {
  var i, p;
  for (i = 0; i < G.particles.length; i++) {
    p = G.particles[i];
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / (p.maxLife || 0.75)));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x - cam.x, p.y - cam.y, p.size, 0, 6.2832); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  for (i = 0; i < G.floatTexts.length; i++) {
    var f = G.floatTexts[i];
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}
