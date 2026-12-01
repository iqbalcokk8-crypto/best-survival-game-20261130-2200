// hud.js — HUD, inventory, build menu, toasts, title/pause/end screens.
// All HUD is drawn on the canvas in the same art as the world.

var INV_SLOTS = [
  { item: 'wood', name: 'Wood', color: '#b08954', icon: '🪵' },
  { item: 'glowcap', name: 'Glowcap', color: '#7dffb0', icon: '🍄' },
  { item: 'flint', name: 'Flint', color: '#c8ccd2', icon: '🪨' },
  { item: 'berry', name: 'Berry', color: '#e0587a', icon: '🫐' },
  { item: 'stew', name: 'Stew', color: '#ffb36b', icon: '🍲' },
  { item: null, name: '—', color: '#555', icon: '' },
  { item: null, name: '—', color: '#555', icon: '' },
  { item: null, name: '—', color: '#555', icon: '' }
];

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6); ctx.fill();
  ctx.fillStyle = '#222';
  roundRect(ctx, x, y, w, h, 5); ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, Math.max(0, w * Math.max(0, Math.min(1, frac))), h, 5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function drawHUD(ctx, G) {
  var p = G.player;
  // Top-left vitals.
  bar(ctx, 16, 14, 220, 18, p.hp / 100, p.hp > 30 ? '#e05252' : '#ff2222', '❤ HP ' + Math.ceil(p.hp));
  bar(ctx, 16, 40, 220, 18, G.hunger / 100, '#e08a3c', '🍖 Hunger ' + Math.ceil(G.hunger));
  bar(ctx, 16, 66, 220, 18, G.oil / 100, '#ffd76b', '🏮 Oil ' + Math.ceil(G.oil) + '%');
  // Top-centre clock.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 480, 10, 320, 58, 10); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 20px Georgia, serif'; ctx.textAlign = 'center';
  var phaseName = G.phase === 'day' ? '☀️ DAY ' + G.day : '🌙 NIGHT ' + G.night;
  ctx.fillText(phaseName + '  ·  ' + clockLabel(G), 640, 34);
  ctx.fillStyle = '#cfd8ff'; ctx.font = '14px Georgia, serif';
  ctx.fillText('Survive 7 nights — dawn of Day 8 wins', 640, 56);
  // Day progress arc: sun/moon track.
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(500, 62, 280, 3);
  ctx.fillStyle = '#ffd76b';
  var prog = G.phase === 'day' ? G.phaseT / DAY_LEN : G.phaseT / NIGHT_LEN;
  ctx.fillRect(500, 62, 280 * prog, 3);
  // Top-right: wraiths + mute.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 1050, 10, 214, 58, 10); ctx.fill();
  ctx.fillStyle = '#c9a7ff'; ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('👻 Wraiths: ' + (G.phase === 'night' ? wraithsLeft(G) : '—'), 1064, 34);
  ctx.fillStyle = '#cfd8ff'; ctx.font = '13px Georgia, serif';
  ctx.fillText(G.phase === 'night' ? 'Tetap dalam cahaya!' : 'Siang: kumpulkan & bangun', 1064, 56);
  // Mute button.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 1216, 76, 48, 30, 8); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '15px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(TIDE_AUDIO.muted ? '🔇' : '🔊', 1240, 97);
  ctx.textAlign = 'left';
  // Bottom inventory: 8 slots.
  var slotW = 62, gap = 8, totalW = 8 * slotW + 7 * gap;
  var x0 = (1280 - totalW) / 2, y0 = 720 - 78;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, x0 - 10, y0 - 26, totalW + 20, 92, 10); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('INVENTORY — klik berry/stew untuk makan  ·  B: menu bangun  ·  E: masak/interaksi', 640, y0 - 10);
  for (var i = 0; i < 8; i++) {
    var s = INV_SLOTS[i], x = x0 + i * (slotW + gap);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(ctx, x, y0, slotW, slotW, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
    roundRect(ctx, x, y0, slotW, slotW, 8); ctx.stroke();
    if (s.item) {
      var n = G.inv[s.item] || 0;
      ctx.fillStyle = s.color; ctx.font = '22px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText(s.icon, x + slotW / 2, y0 + 30);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px Georgia, serif';
      ctx.fillText(s.name, x + slotW / 2, y0 + 48);
      ctx.fillStyle = n > 0 ? '#ffe9a8' : '#888'; ctx.font = 'bold 15px Georgia, serif';
      ctx.fillText('×' + n, x + slotW / 2, y0 + 62);
      if ((s.item === 'berry' || s.item === 'stew') && n > 0) {
        ctx.fillStyle = '#7dffb0'; ctx.font = '10px Georgia, serif';
        ctx.fillText('klik: makan', x + slotW / 2, y0 + 74);
      }
    } else {
      ctx.fillStyle = '#666'; ctx.font = '13px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('·', x + slotW / 2, y0 + 34);
    }
  }
  ctx.textAlign = 'left';
  // Controls hint, bottom-left.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, 12, 640, 250, 62, 8); ctx.fill();
  ctx.fillStyle = '#dfe6ff'; ctx.font = '12px Georgia, serif';
  ctx.fillText('WASD/←↑→↓ gerak  ·  Klik: kumpul/serang', 22, 658);
  ctx.fillText('E interaksi/masak  ·  1-4 pilih bangun', 22, 676);
  ctx.fillText('B menu bangun  ·  M suara  ·  Esc jeda', 22, 694);
  // Toasts.
  ctx.textAlign = 'center';
  for (var t = 0; t < G.toasts.length; t++) {
    var toast = G.toasts[t];
    ctx.globalAlpha = Math.min(1, toast.life);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    var tw = ctx.measureText(toast.text).width + 28;
    roundRect(ctx, 640 - tw / 2, 84 + t * 30, tw, 24, 8); ctx.fill();
    ctx.fillStyle = toast.color || '#ffe9a8'; ctx.font = '14px Georgia, serif';
    ctx.fillText(toast.text, 640, 101 + t * 30);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  // Build menu panel.
  if (G.buildOpen) drawBuildMenu(ctx, G);
  // Red damage flash.
  if (G.flashRed > 0) {
    ctx.fillStyle = 'rgba(255,30,30,' + (G.flashRed * 0.45) + ')';
    ctx.fillRect(0, 0, 1280, 720);
  }
  // Low-oil vignette warning at night.
  if (G.phase === 'night' && G.oil < 20) {
    ctx.fillStyle = 'rgba(255,60,60,' + (0.06 + 0.04 * Math.sin(G.time * 5)) + ')';
    ctx.fillRect(0, 0, 1280, 720);
  }
}

function drawBuildMenu(ctx, G) {
  var x = 1000, y = 120, w = 264, h = 52 + BUILD_DEFS.length * 62;
  ctx.fillStyle = 'rgba(10,16,32,0.88)';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = '#ffd76b'; ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('🔨 BUILD  (B tutup, 1-4 pilih)', x + 14, y + 24);
  for (var i = 0; i < BUILD_DEFS.length; i++) {
    var d = BUILD_DEFS[i], by = y + 34 + i * 62;
    var sel = G.buildSel === i + 1;
    ctx.fillStyle = sel ? 'rgba(255,215,107,0.25)' : 'rgba(255,255,255,0.06)';
    roundRect(ctx, x + 8, by, w - 16, 54, 8); ctx.fill();
    ctx.fillStyle = canAfford(G, d.cost) ? '#7dffb0' : '#ff9a9a';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText('[' + d.key + '] ' + d.name, x + 18, by + 18);
    ctx.fillStyle = '#cfd8ff'; ctx.font = '12px Georgia, serif';
    ctx.fillText(costText(d.cost), x + 18, by + 36);
    ctx.fillStyle = '#9aa4c0'; ctx.font = '11px Georgia, serif';
    ctx.fillText(d.desc, x + 18, by + 50);
  }
  ctx.fillStyle = '#9aa4c0'; ctx.font = '12px Georgia, serif';
  ctx.fillText('Klik tanah di dekatmu untuk membangun.', x + 14, y + h - 8);
}

function drawTitle(ctx, G) {
  ctx.fillStyle = 'rgba(6,12,28,0.72)'; ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76b'; ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('TIDELIGHT', 640, 150);
  ctx.fillStyle = '#e8ecf5'; ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('7 malam di pulau mercusuar tenggelam', 640, 190);
  ctx.fillStyle = '#cfd8ff'; ctx.font = '16px Georgia, serif';
  ctx.fillText('Kamu sang keeper terakhir. Mercusuar rusak, kabut naik, dan mist wraith', 640, 240);
  ctx.fillText('hanya takut pada satu hal: CAHAYA. Bakar minyak untuk melihat — atau', 640, 264);
  ctx.fillText('simpan untuk malam. Kumpulkan glowcap di siang hari, bangun api, dan', 640, 288);
  ctx.fillText('bertahanlah sampai fajar hari ke-8.', 640, 312);
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('WASD gerak  ·  Klik kumpul / serang / bangun  ·  E masak  ·  B menu bangun  ·  1-4 pilih', 640, 360);
  ctx.fillText('Makan dari inventory (klik berry/stew)  ·  M suara  ·  Esc jeda', 640, 386);
  ctx.fillStyle = '#7dffb0'; ctx.font = 'bold 24px Georgia, serif';
  var pulse = 0.7 + Math.sin(G.time * 3) * 0.3;
  ctx.globalAlpha = pulse;
  ctx.fillText('— KLIK UNTUK MULAI —', 640, 450);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#9aa4c0'; ctx.font = '13px Georgia, serif';
  ctx.fillText('Tahan 7 malam. Cahaya adalah nyawa.', 640, 500);
  ctx.textAlign = 'left';
}

function drawPause(ctx, G) {
  ctx.fillStyle = 'rgba(6,12,28,0.6)'; ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('JEDA', 640, 330);
  ctx.fillStyle = '#cfd8ff'; ctx.font = '18px Georgia, serif';
  ctx.fillText('Tekan Esc atau klik untuk lanjut.', 640, 372);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, G) {
  ctx.fillStyle = G.over.win ? 'rgba(20,40,20,0.78)' : 'rgba(30,8,16,0.78)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = G.over.win ? '#7dffb0' : '#ff9a9a';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(G.over.win ? 'FAJAR HARI KE-8' : 'PULAU MENELANMU', 640, 300);
  ctx.fillStyle = '#e8ecf5'; ctx.font = '20px Georgia, serif';
  ctx.fillText(G.over.win ? 'Kamu bertahan 7 malam. Lentera masih menyala. Kamu pulang.' : G.over.reason, 640, 350);
  ctx.fillStyle = '#ffe9a8'; ctx.font = '17px Georgia, serif';
  ctx.fillText('Malam dicapai: ' + G.day + '  ·  Wraith dihancurkan: ' + G.stats.kills +
    '  ·  Dibangun: ' + G.stats.built + '  ·  Dimasak: ' + G.stats.cooked, 640, 400);
  ctx.fillStyle = '#9aa4c0'; ctx.font = '15px Georgia, serif';
  ctx.fillText('Klik untuk main lagi.', 640, 450);
  ctx.textAlign = 'left';
}
