// audio.js — WebAudio oscillator sounds only. No audio files, no network.
// Every sound is a tiny synth blip so the game stays fully offline.

var TIDE_AUDIO = { ctx: null, muted: false, ambient: null, ambientGain: null };

function audioInit() {
  if (TIDE_AUDIO.ctx) return;
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    TIDE_AUDIO.ctx = new AC();
  } catch (e) { TIDE_AUDIO.ctx = null; }
}

function audioResume() {
  audioInit();
  if (TIDE_AUDIO.ctx && TIDE_AUDIO.ctx.state === 'suspended') {
    TIDE_AUDIO.ctx.resume().catch(function () {});
  }
}

/** One oscillator blip: freq slides to freq2 over dur seconds. */
function audioBlip(freq, freq2, dur, type, vol) {
  if (TIDE_AUDIO.muted || !TIDE_AUDIO.ctx) return;
  try {
    var ctx = TIDE_AUDIO.ctx, t = ctx.currentTime;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (freq2 && freq2 !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(1, freq2), t + dur);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  } catch (e) {}
}

function sfxPickup() { audioBlip(660, 990, 0.12, 'sine', 0.14); }
function sfxHit() { audioBlip(180, 70, 0.16, 'square', 0.16); audioBlip(90, 50, 0.2, 'triangle', 0.14); }
function sfxWraithDie() { audioBlip(420, 60, 0.35, 'sawtooth', 0.12); }
function sfxCraft() { audioBlip(523, 523, 0.09, 'sine', 0.13); setTimeout(function () { audioBlip(784, 784, 0.12, 'sine', 0.13); }, 90); }
function sfxCook() { audioBlip(392, 587, 0.18, 'triangle', 0.12); }
function sfxHurt() { audioBlip(220, 110, 0.22, 'sawtooth', 0.16); }
function sfxNight() { audioBlip(196, 147, 0.6, 'sine', 0.1); }
function sfxDawn() { audioBlip(262, 392, 0.5, 'sine', 0.1); setTimeout(function () { audioBlip(392, 523, 0.5, 'sine', 0.1); }, 200); }
function sfxWin() { [523, 659, 784, 1047].forEach(function (f, i) { setTimeout(function () { audioBlip(f, f, 0.3, 'sine', 0.13); }, i * 160); }); }

/** Low night drone that starts at dusk and stops at dawn. */
function audioAmbient(on) {
  if (!TIDE_AUDIO.ctx || TIDE_AUDIO.muted) return;
  try {
    if (on && !TIDE_AUDIO.ambient) {
      var ctx = TIDE_AUDIO.ctx;
      var o = ctx.createOscillator(), g = ctx.createGain(), o2 = ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = 55;
      o2.type = 'sine'; o2.frequency.value = 55.7;
      g.gain.value = 0.035;
      o.connect(g); o2.connect(g); g.connect(ctx.destination);
      o.start(); o2.start();
      TIDE_AUDIO.ambient = [o, o2]; TIDE_AUDIO.ambientGain = g;
    } else if (!on && TIDE_AUDIO.ambient) {
      TIDE_AUDIO.ambient.forEach(function (o) { try { o.stop(); } catch (e) {} });
      TIDE_AUDIO.ambient = null;
    }
  } catch (e) {}
}

function audioToggleMute() {
  TIDE_AUDIO.muted = !TIDE_AUDIO.muted;
  if (TIDE_AUDIO.muted) audioAmbient(false);
  return TIDE_AUDIO.muted;
}
