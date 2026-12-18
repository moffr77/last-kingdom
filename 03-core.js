/* =========================================================
   آخر مملكة — LAST KINGDOM
   Core: helpers, state, save, audio, input, layout, screens
   ========================================================= */
'use strict';

var AR_D = '0123456789';
var LK_VERSION = '1.12.2';
/* digits are Latin everywhere: the Arabic-Indic zero renders as a dot at HUD
   size and two in a row read as one, so 100 reads as 10 */
function ar(n){
  var v = (typeof n === 'number') ? (Math.round(n * 100) / 100) : n;
  var s = String(v);
  var parts = s.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
}
function arN(n){
  var s = String(Math.floor(Math.abs(n)));
  s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (n < 0 ? '−' : '') + ar(s);
}
function $(id){ return document.getElementById(id); }
function clamp(v,a,b){ return v<a?a:(v>b?b:v); }
function rnd(a,b){ return a + Math.random()*(b-a); }
function rndi(a,b){ return Math.floor(a + Math.random()*(b-a+1)); }
function pick(arr){ return arr[Math.floor(Math.random()*arr.length)]; }
function nowMs(){ return Date.now(); }
function dist(ax,ay,bx,by){ var dx=ax-bx, dy=ay-by; return Math.sqrt(dx*dx+dy*dy); }
function rectHit(a,b){ return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y; }
function toast(msg, bossStyle){
  var t = $('toast'); if(!t) return;
  if (bossStyle) t.classList.add('boss'); else t.classList.remove('boss');
  t.textContent = msg; t.style.opacity = '1';
  clearTimeout(toast._t);
  toast._t = setTimeout(function(){ t.style.opacity='0'; }, 1900);
}

/* ---------------- layout ---------------- */
var VIEW_W = 480, VIEW_H = 270;
var ZOOM = 2;              /* camera zoom: integer so world px land on whole screen px */
var VW = 300, VH = 169;    /* visible world units (VIEW_W/ZOOM) */
function layout(){
  var stage = $('stage');
  stage.style.width = '100%';
  stage.style.height = '100%';

  /* one canvas pixel per screen pixel: no upscaling, so every edge stays sharp */
  var bw = stage.clientWidth || window.innerWidth;
  var bh = stage.clientHeight || window.innerHeight;
  VIEW_W = clamp(Math.round(bw), 400, 1920);
  VIEW_H = clamp(Math.round(bh), 270, 1080);
  /* integer zoom only: keeps every world pixel on whole screen pixels */
  ZOOM = (VIEW_H >= 560) ? 3 : 2;
  var cv = $('game');
  if (cv && (cv.width !== VIEW_W || cv.height !== VIEW_H)) {
    cv.width = VIEW_W; cv.height = VIEW_H;
    if (ctx) ctx.imageSmoothingEnabled = false;
  }
  VW = Math.round(VIEW_W / ZOOM);
  VH = Math.round(VIEW_H / ZOOM);
  if (WORLD.level) {
    WORLD.cam.x = clamp(WORLD.cam.x, 0, Math.max(0, WORLD.level.w - VW));
  }

  var portrait = window.innerHeight > window.innerWidth * 1.02;
  var touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  var warn = $('rotateWarn');
  if (portrait && touch) { warn.style.display = 'flex'; } else { warn.style.display = 'none'; }
}

/* ---------------- persistent state ---------------- */
var SAVE_KEY = 'lk_save_v1';
var SAVE_BK  = 'lk_save_v1_backup';
var S = null;

function newState(){
  var t = nowMs();
  return {
    v: 1,
    createdAt: t,
    updatedAt: t,
    player: { level:1, xp:0, hp:100, maxHp:100, atk:12, def:2 },
    res: { gold: 20, wood: 0, iron: 0 },
    inv: { sword_rusty:1, potion:2 },
    equip: { weapon:'sword_rusty', armor:null },
    buildings: { castle:1, sawmill:0, mine:0, barracks:0, forge:0 },
    buildTimers: {},
    prod: { t: t },
    quests: { i: 0, claimed: [] },
    counters: { kills:0, wood:0, iron:0, gold:0, boss:0, chests:0, deaths:0, regions:1 },
    region: 1,
    settings: { music:55, sfx:65, vib:true, ctrl:100 },
    flags: { guideSeen:false, bossBeaten:false }
  };
}

function isValidSave(o){
  if (!o || typeof o !== 'object') return false;
  if (!o.player || typeof o.player.maxHp !== 'number') return false;
  if (!o.res || typeof o.res.gold !== 'number') return false;
  if (!o.buildings || typeof o.buildings.castle !== 'number') return false;
  if (!o.inv || typeof o.inv !== 'object') return false;
  if (!o.quests || typeof o.quests.i !== 'number') return false;
  return true;
}

function readRaw(){
  var raw = null;
  if (window.LKNative && window.LKNative.load) {
    try { raw = window.LKNative.load(); } catch(e) {}
  }
  if (!raw) { try { raw = localStorage.getItem(SAVE_KEY); } catch(e) {} }
  return raw;
}
function readBackup(){
  try { return localStorage.getItem(SAVE_BK); } catch(e) { return null; }
}

function loadGame(){
  var raw = readRaw(), o = null;
  if (raw) { try { o = JSON.parse(raw); } catch(e) { o = null; } }
  if (!isValidSave(o)) {
    var bk = readBackup();
    if (bk) { try { var b = JSON.parse(bk); if (isValidSave(b)) o = b; } catch(e) {} }
  }
  if (!isValidSave(o)) { S = newState(); return false; }
  S = migrate(o);
  return true;
}

function migrate(o){
  var base = newState();
  for (var k in base) { if (!(k in o)) o[k] = base[k]; }
  for (var k2 in base.player) { if (!(k2 in o.player)) o.player[k2] = base.player[k2]; }
  for (var k3 in base.res) { if (!(k3 in o.res)) o.res[k3] = base.res[k3]; }
  for (var k4 in base.buildings) { if (!(k4 in o.buildings)) o.buildings[k4] = base.buildings[k4]; }
  for (var k5 in base.settings) { if (!(k5 in o.settings)) o.settings[k5] = base.settings[k5]; }
  for (var k6 in base.counters) { if (!(k6 in o.counters)) o.counters[k6] = base.counters[k6]; }
  o.v = 1;
  return o;
}

function saveNow(silent){
  if (!S) return false;
  S.updatedAt = nowMs();
  var json;
  try { json = JSON.stringify(S); } catch(e) { return false; }
  var ok = false;
  try {
    var prev = localStorage.getItem(SAVE_KEY);
    if (prev) localStorage.setItem(SAVE_BK, prev);
    localStorage.setItem(SAVE_KEY, json);
    ok = true;
  } catch(e) {}
  if (window.LKNative && window.LKNative.save) {
    try { window.LKNative.save(json); ok = true; } catch(e) {}
  }
  if (!silent && ok) toast('تم حفظ التقدم');
  return ok;
}

function resetGame(){
  S = newState();
  try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(SAVE_BK); } catch(e) {}
  if (window.LKNative && window.LKNative.save) { try { window.LKNative.save(JSON.stringify(S)); } catch(e) {} }
  saveNow(true);
}

/* ---------------- audio (procedural, no assets) ---------------- */
var AU = {
  ctx: null, master: null, musicGain: null, sfxGain: null,
  track: null, step: 0, timer: null, started: false,
  tracks: {
    menu:   { bpm: 92,  wave:'triangle', notes:[0,3,7,3, 5,3,0,-2, 0,3,7,10, 7,5,3,0], bass:[0,0,-5,-5], vol:0.5 },
    village:{ bpm: 84,  wave:'sine',     notes:[0,4,7,4, 5,7,9,7, 4,2,0,2, 4,5,4,0], bass:[0,-3,-5,-3], vol:0.45 },
    battle: { bpm: 132, wave:'square',   notes:[0,0,7,5, 3,3,10,7, 0,0,7,5, 12,10,7,3], bass:[0,0,-2,-2], vol:0.34 },
    boss:   { bpm: 148, wave:'sawtooth', notes:[0,-1,0,3, 0,-1,5,3, 0,-1,0,6, 5,3,0,-1], bass:[0,-4,-6,-4], vol:0.3 }
  }
};
function auInit(){
  if (AU.ctx) return;
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    AU.ctx = new AC();
    AU.master = AU.ctx.createGain();
    AU.master.gain.value = 0.9;
    AU.master.connect(AU.ctx.destination);
    AU.musicGain = AU.ctx.createGain();
    AU.sfxGain = AU.ctx.createGain();
    AU.musicGain.connect(AU.master);
    AU.sfxGain.connect(AU.master);
    AU.started = true;
    applyVolumes();
  } catch(e) { AU.ctx = null; }
}
function applyVolumes(){
  if (!AU.ctx) return;
  var m = (S ? S.settings.music : 55) / 100;
  var s = (S ? S.settings.sfx : 65) / 100;
  AU.musicGain.gain.value = m * 0.5;
  AU.sfxGain.gain.value = s * 0.8;
}
function auResume(){
  if (AU.ctx && AU.ctx.state === 'suspended') { AU.ctx.resume(); }
}
function midi(semi){ return 220 * Math.pow(2, semi/12); }

function playMusic(name){
  if (!AU.ctx) return;
  if (AU.track === name) return;
  AU.track = name; AU.step = 0;
  if (AU.timer) { clearInterval(AU.timer); AU.timer = null; }
  var tr = AU.tracks[name];
  if (!tr) return;
  var beat = 60000 / tr.bpm / 2;
  AU.timer = setInterval(function(){
    if (!AU.ctx || AU.ctx.state !== 'running') return;
    var t = AU.ctx.currentTime;
    var n = tr.notes[AU.step % tr.notes.length];
    tone(midi(n), 0.16, tr.wave, 0.11 * tr.vol * 2, t, AU.musicGain);
    if (AU.step % 8 === 0) {
      var b = tr.bass[(AU.step/8) % tr.bass.length];
      tone(midi(b - 24), 0.5, 'triangle', 0.16 * tr.vol * 2, t, AU.musicGain);
    }
    AU.step++;
  }, beat);
}
function stopMusic(){
  if (AU.timer) { clearInterval(AU.timer); AU.timer = null; }
  AU.track = null;
}
function tone(freq, dur, wave, gain, at, dest){
  if (!AU.ctx) return;
  var o = AU.ctx.createOscillator();
  var g = AU.ctx.createGain();
  o.type = wave || 'square';
  o.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g); g.connect(dest || AU.sfxGain);
  o.start(at); o.stop(at + dur + 0.02);
}
function noiseBurst(dur, gain, filterHz){
  if (!AU.ctx) return;
  var t = AU.ctx.currentTime;
  var len = Math.floor(AU.ctx.sampleRate * dur);
  var buf = AU.ctx.createBuffer(1, len, AU.ctx.sampleRate);
  var d = buf.getChannelData(0);
  for (var i=0;i<len;i++) d[i] = (Math.random()*2-1) * (1 - i/len);
  var src = AU.ctx.createBufferSource(); src.buffer = buf;
  var bp = AU.ctx.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value = filterHz || 1400; bp.Q.value = 0.8;
  var g = AU.ctx.createGain(); g.gain.value = gain;
  src.connect(bp); bp.connect(g); g.connect(AU.sfxGain);
  src.start(t);
}
function sfx(name){
  if (!AU.ctx || AU.ctx.state !== 'running') return;
  var t = AU.ctx.currentTime;
  switch(name){
    case 'swing':  noiseBurst(0.12, 0.22, 2200); tone(520, 0.07, 'square', 0.06, t); break;
    case 'hit':    noiseBurst(0.09, 0.3, 700); tone(150, 0.12, 'square', 0.14, t); break;
    case 'hurt':   tone(220, 0.16, 'sawtooth', 0.16, t); tone(140, 0.2, 'square', 0.1, t+0.03); break;
    case 'jump':   tone(420, 0.1, 'triangle', 0.1, t); tone(620, 0.08, 'triangle', 0.07, t+0.05); break;
    case 'coin':   tone(880, 0.07, 'square', 0.1, t); tone(1320, 0.1, 'square', 0.09, t+0.06); break;
    case 'wood':   tone(300, 0.08, 'triangle', 0.12, t); break;
    case 'iron':   tone(660, 0.06, 'square', 0.1, t); tone(500, 0.09, 'square', 0.08, t+0.05); break;
    case 'windup': tone(180, 0.1, 'sawtooth', 0.10, t); tone(150, 0.22, 'sawtooth', 0.08, t+0.1); break;
    case 'build':  tone(330, 0.1, 'square', 0.12, t); tone(440, 0.1, 'square', 0.12, t+0.1); tone(660, 0.16, 'square', 0.12, t+0.2); break;
    case 'level':  [523,659,784,1046].forEach(function(f,i){ tone(f, 0.18, 'triangle', 0.13, t+i*0.09); }); break;
    case 'quest':  [659,880,1046].forEach(function(f,i){ tone(f, 0.16, 'square', 0.1, t+i*0.08); }); break;
    case 'chest':  tone(440, 0.1, 'triangle', 0.12, t); tone(700, 0.14, 'triangle', 0.1, t+0.08); break;
    case 'dodge':  noiseBurst(0.16, 0.14, 900); break;
    case 'block':  noiseBurst(0.1, 0.26, 3200); tone(900, 0.06, 'square', 0.06, t); break;
    case 'boss':   tone(110, 0.7, 'sawtooth', 0.2, t); tone(82, 0.9, 'sawtooth', 0.16, t+0.1); break;
    case 'die':    [330,262,196,147].forEach(function(f,i){ tone(f, 0.3, 'triangle', 0.12, t+i*0.13); }); break;
    case 'win':    [523,659,784,1046,1318].forEach(function(f,i){ tone(f, 0.3, 'square', 0.12, t+i*0.12); }); break;
    case 'tap':    tone(700, 0.04, 'square', 0.05, t); break;
  }
}
function vibrate(ms){
  if (!S || !S.settings.vib) return;
  if (window.LKNative && window.LKNative.vibrate) { try { window.LKNative.vibrate(ms|0); return; } catch(e) {} }
  if (navigator.vibrate) { try { navigator.vibrate(ms|0); } catch(e) {} }
}

/* ---------------- input ---------------- */
var IN = { left:false, right:false, block:false, jumpQ:false, jumpDown:false, atkQ:false, dodgeQ:false, held:{atk:false} };
function bindHold(el, on, off){
  var down = function(ev){ ev.preventDefault(); el.classList.add('act'); on(); };
  var up = function(ev){ if(ev) ev.preventDefault(); el.classList.remove('act'); if(off) off(); };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
  el.addEventListener('contextmenu', function(e){ e.preventDefault(); });
}
function bindTap(el, fn){
  el.addEventListener('pointerdown', function(ev){ ev.preventDefault(); el.classList.add('act'); });
  el.addEventListener('pointerup', function(ev){ ev.preventDefault(); el.classList.remove('act'); fn(ev); });
  el.addEventListener('pointercancel', function(){ el.classList.remove('act'); });
  el.addEventListener('contextmenu', function(e){ e.preventDefault(); });
}
function initInput(){
  bindHold($('padL'), function(){ IN.left = true; }, function(){ IN.left = false; });
  bindHold($('padR'), function(){ IN.right = true; }, function(){ IN.right = false; });
  bindHold($('bBlock'), function(){ IN.block = true; }, function(){ IN.block = false; });
  bindHold($('bAtk'), function(){ IN.atkQ = true; }, function(){});
  bindHold($('bJump'), function(){ IN.jumpQ = true; IN.jumpDown = true; }, function(){ IN.jumpDown = false; });
  bindHold($('bDodge'), function(){ IN.dodgeQ = true; }, function(){});

  window.addEventListener('keydown', function(e){
    if (e.repeat) return;
    switch(e.code){
      case 'ArrowLeft': case 'KeyA': IN.left = true; break;
      case 'ArrowRight': case 'KeyD': IN.right = true; break;
      case 'ArrowUp': case 'KeyW': case 'Space': IN.jumpQ = true; IN.jumpDown = true; break;
      case 'KeyJ': case 'KeyZ': IN.atkQ = true; break;
      case 'KeyK': case 'KeyX': IN.dodgeQ = true; break;
      case 'KeyL': case 'KeyC': IN.block = true; break;
      case 'Escape': case 'KeyP': if (GAME.mode === 'play') togglePause(); break;
    }
  });
  window.addEventListener('keyup', function(e){
    switch(e.code){
      case 'ArrowLeft': case 'KeyA': IN.left = false; break;
      case 'ArrowRight': case 'KeyD': IN.right = false; break;
      case 'ArrowUp': case 'KeyW': case 'Space': IN.jumpDown = false; break;
      case 'KeyL': case 'KeyC': IN.block = false; break;
    }
  });
  document.addEventListener('visibilitychange', function(){
    if (document.hidden && GAME.mode === 'play') { pauseGame(); }
  });
  window.addEventListener('blur', function(){
    IN.left = IN.right = IN.block = false; IN.jumpDown = false;
  });
}

/* ---------------- screens ---------------- */
var GAME = { mode:'splash', raf:0, last:0 };
function show(name){
  ['splash','map','village','play'].forEach(function(s){
    var el = $(s); if (!el) return;
    if (s === name) el.classList.add('on'); else el.classList.remove('on');
  });
  GAME.mode = name;
  if (name === 'play') { playMusic(WORLD.inBoss ? 'boss' : 'battle'); }
  else if (name === 'village') { playMusic('village'); }
  else if (name === 'splash') { playMusic('menu'); }
  else if (name === 'map') { playMusic('menu'); }
}
function openModal(id){ $(id).classList.add('on'); }
function closeModal(id){ $(id).classList.remove('on'); }
function closeAllModals(){
  ['mInv','mQuests','mPause','mSettings','mGuide','mDeath','mWin','mConfirm'].forEach(function(m){ closeModal(m); });
}
