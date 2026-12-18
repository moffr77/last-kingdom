/* =========================================================
   SPRITE ATLAS — the single swap point for real art assets.
   Fill `src` with a data: URL (or leave null to keep the
   built-in procedural pixel art). Every actor draw function
   below checks the atlas first.
   anim format: [row, frames, fps, loop?]
   ========================================================= */
var SPRITES = {
  enabled: false,
  hero: { src: null, cell:[40,30], origin:[20,30], scale:1.5,
    anims:{
      idle:    { row:0,  frames:5,  fps:6,  loop:1 },
      walk:    { row:1,  frames:6,  fps:11, loop:1 },
      run:     { row:2,  frames:6,  fps:14, loop:1 },
      jump:    { row:3,  frames:4,  fps:9,  loop:0 },
      fall:    { row:4,  frames:4,  fps:9,  loop:1 },
      attack1: { row:5,  frames:10, fps:0,  loop:0 },
      attack2: { row:6,  frames:12, fps:0,  loop:0 },
      attack3: { row:7,  frames:8,  fps:0,  loop:0 },
      block:   { row:8,  frames:5,  fps:12, loop:0 },
      dodge:   { row:9,  frames:11, fps:0,  loop:0 },
      hurt:    { row:10, frames:6,  fps:0,  loop:0 },
      dead:    { row:11, frames:6,  fps:0,  loop:0 }
    } },
  skeleton: { src:(typeof GHOST_ATLAS !== 'undefined' ? GHOST_ATLAS : null), cell:[64,80], origin:[32,80], scale:0.80,
    filter:'brightness(1.55) saturate(1.1)', rim:'#0a0712', rimPx:1, rimAlpha:0.85,
    anims:{
      idle:   { row:0, frames:7, fps:7,  loop:1 },
      walk:   { row:0, frames:7, fps:9,  loop:1 },
      wind:   { row:2, frames:6, fps:10, loop:0 },
      attack: { row:2, frames:6, fps:12, loop:0 },
      dead:   { row:1, frames:7, fps:6,  loop:0 }
    } },
  goblin:   { src:(typeof BEAST_ATLAS !== 'undefined' ? BEAST_ATLAS : null), cell:[66,67], origin:[33,67], scale:0.82,
    filter:'brightness(1.5) saturate(1.05)', rim:'#0a0712', rimPx:1, rimAlpha:0.85,
    anims:{
      idle:   { row:0, frames:5, fps:7,  loop:1 },
      walk:   { row:0, frames:5, fps:10, loop:1 },
      wind:   { row:0, frames:5, fps:10, loop:1 },
      attack: { row:2, frames:4, fps:10, loop:0 },
      dead:   { row:1, frames:5, fps:6,  loop:0 }
    } },
  wolf: { src:(typeof WOLF_ATLAS !== 'undefined' ? WOLF_ATLAS : null), cell:[68,48], origin:[34,48], scale:1.02, filter:'brightness(1.6) saturate(1.1)', rim:'#0a0712', rimPx:1, rimAlpha:0.85,
    anims:{
      idle:   { row:0, frames:6,  fps:6,  loop:1 },
      walk:   { row:1, frames:12, fps:13, loop:1 },
      charge: { row:2, frames:5,  fps:14, loop:1 },
      jump:   { row:3, frames:6,  fps:10, loop:1 },
      dead:   { row:0, frames:6,  fps:5,  loop:0 }
    } },
  boss: { src:(typeof BOSS_ATLAS !== 'undefined' ? BOSS_ATLAS : null), cell:[192,176], origin:[96,176], scale:0.72,
    filter:'brightness(1.28) contrast(1.06) saturate(1.05)', rim:'#ff8a3a', rimPx:1, rimAlpha:0.3,
    anims:{
      idle:   { row:0, frames:6, fps:7, loop:1 },
      walk:   { row:0, frames:6, fps:7, loop:1 },
      wind:   { row:0, frames:6, fps:9, loop:1 },
      attack: { row:1, frames:8, fps:0, loop:0 },
      throw:  { row:1, frames:8, fps:0, loop:0 },
      dead:   { row:0, frames:6, fps:5, loop:0 }
    } }
};
var ATLAS_IMGS = {};

function atlasLoad(){
  var keys = Object.keys(SPRITES), pending = 0, ok = 0;
  keys.forEach(function(k){
    var d = SPRITES[k];
    if (!d || !d.src) return;
    pending++;
    var img = new Image();
    img.onload = function(){ ok++; ATLAS_IMGS[k] = img; if (ok === pending) SPRITES.enabled = true; };
    img.onerror = function(){ ok++; };
    img.src = d.src;
  });
  return pending;
}
function atlasReady(k){ return SPRITES.enabled && ATLAS_IMGS[k]; }

/* offscreen silhouette used for rim lights */
var _tintCv = null, _tintKey = '';
function tintFrame(img, sx, sy, sw, sh, color){
  var key = sx+'|'+sy+'|'+sw+'|'+sh+'|'+color;
  if (_tintCv && _tintKey === key) return _tintCv;
  if (!_tintCv) _tintCv = document.createElement('canvas');
  _tintCv.width = sw; _tintCv.height = sh;
  var c = _tintCv.getContext('2d');
  c.clearRect(0,0,sw,sh);
  c.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = color; c.fillRect(0,0,sw,sh);
  _tintKey = key;
  return _tintCv;
}

/* draw one atlas frame; returns true if drawn.
   phase: seconds for looping anims, 0..1 progress for one-shot anims */
function drawSheet(g, key, anim, phase, x, y, flip){
  var def = SPRITES[key], img = ATLAS_IMGS[key];
  if (!def || !img || !def.anims) return false;
  var a = def.anims[anim] || def.anims.idle;
  if (!a) return false;
  var frames = a.frames || 1, f;
  if (a.loop) {
    var fps = a.fps || 10;
    f = Math.floor((phase || 0) * fps) % frames;
  } else {
    f = Math.floor((phase || 0) * frames);
    if (f < 0) f = 0;
    if (f > frames - 1) f = frames - 1;
  }
  var cw = def.cell[0], ch = def.cell[1];
  var sc = def.scale || 1;
  g.save();
  g.translate(Math.round(x), Math.round(y));
  if (flip) g.scale(-1, 1);
  var ox = -Math.round(def.origin[0]*sc), oy = -Math.round(def.origin[1]*sc);
  var dw = Math.round(cw*sc), dh = Math.round(ch*sc);
  /* rim light: bright silhouette offsets behind the sprite */
  if (def.rim){
    var tc = tintFrame(img, f*cw, a.row*ch, cw, ch, def.rim);
    var rp = def.rimPx || 2;
    g.filter = 'none';
    g.globalAlpha = (def.rimAlpha === undefined ? 0.55 : def.rimAlpha);
    for (var dx=-1; dx<=1; dx++) for (var dy=-1; dy<=1; dy++){
      if (!dx && !dy) continue;
      g.drawImage(tc, ox + dx*rp, oy + dy*rp, dw, dh);
    }
    g.globalAlpha = 1;
  }
  if (def.filter) g.filter = def.filter;
  g.drawImage(img, f * cw, a.row * ch, cw, ch, ox, oy, dw, dh);
  g.restore();
  return true;
}

var PAL = {
  skin:'#f2c9a0', skinS:'#d5a271', hair:'#7a4a22', hairS:'#553216',
  tunic:'#2f4f96', tunicS:'#1f3568', cape:'#b02a3a', capeS:'#7d1a26',
  belt:'#e8b64c', boot:'#4a3620', bootS:'#2e200f',
  steel:'#cfd8e4', steelS:'#8e99a8', gold:'#e8b64c',
  bone:'#e8e4d8', boneS:'#b8b2a2', eye:'#e04a3a',
  gob:'#5fa04a', gobS:'#3d6e30', gobEye:'#f2e14a',
  fur:'#6a6a72', furS:'#454550'
};
function P(g,x,y,w,h,c){ g.fillStyle = c; g.fillRect(x|0, y|0, w|0, h|0); }
function hash(i){ var x = Math.sin(i*127.1 + 3.7)*43758.5453; return x - Math.floor(x); }
/* integer hash: no trig, so no moire banding at a fixed period across a surface */
function ihash(a){
  a = a|0;
  a = (a ^ 61) ^ (a >>> 16);
  a = (a + (a << 3)) | 0;
  a = a ^ (a >>> 4);
  a = Math.imul(a, 0x27d4eb2d);
  a = a ^ (a >>> 15);
  return (a >>> 0) / 4294967296;
}


/* ---------------- props: same keyline and tone discipline as the knight ---------------- */
var PROP_PAL = { k:'#141220',
  a:'#22401d', b:'#33582b', c:'#4a7a33',
  t:'#3a2718', T:'#6e4c2a', L:'#8a6238',
  d:'#4a4a44', m:'#6d6a63', l:'#8a877d', o:'#8a7a3a', O:'#d8c060',
  s:'#4e4c47', S:'#6d6a63', w:'#82807a' };
var TREE_MAP = ['...........k...........','.......kkkkakkkk.......','......kacabaaaaak......','.....kcccccbbbaaak.....','....kcccccccbbbaaak....','...kacccccccbbbbaaak...','..kacccccccccbbbbaaak..','..kabcccccccbbbbbacak..','.kaabcccccccbbbcbcccak.','kaabbbcccccbbccccccccak','aabbbbbbcbbbbcccccccbaa','aabbbbbbbbbbcccccccbbaa','abbbbbbbbbbbbcccccbbbba','aabbbbbbbbbbbcccccbbbaa','aabbbbbbbbbbbaaabbbbbaa','aaabbbbbbbbbbaaabbbbaaa','aaaaabaaaabaaaaaabaaaaa','kaaaaaaaaaaaaaaaaaaaaak','.kaaaaaaaaaaaaaaaaaaak.','..kkkakkktLattkkkakkk..','.....k..ktLTttk..k.....','........ktLTttk........','........ktLTttk........','........ktLTttk........','........ktLTttk........','........ktLTttk........','........ktLTttk........','........ktLTttk........','.........kkkkk.........'];
var ROCK_MAP = ['.............','.............','...kkkkkkk...','..kdddddddk..','.kdddddddddk.','.kddlllmmmdk.','kddmmmmoOoddk','kddmmOoOooddk','.kkkkkkkkkkk.'];
var TOMB_MAP = ['.......','..kkk..','.ksssk.','kswwSsk','kswwSsk','kswsSsk','kswsSsk','ksSSSsk','.kkkkk.'];
var PILLAR_MAP = ['kkkkkk','ssssss','ssssss','kswSSk','kswSSk','kswSSk','kswSSk','kswSSk','kswSSk','kswSSk','kssssk','kssssk','.kkkk.'];
var STUMP_MAP = ['..kkkkk..','.kttTttk.','ktLTttTtk','kkkkkkkkk'];
var RUBBLE_MAP = ['..kkkkk..','.kdmmmdk.','kdmlmmmdk','kkkkkkkkk'];
var PROP_CV = {};
function propCanvas(name, map){
  if (PROP_CV[name]) return PROP_CV[name];
  var w = map[0].length, h = map.length;
  var c = document.createElement('canvas'); c.width = w; c.height = h;
  var q = c.getContext('2d'); q.imageSmoothingEnabled = false;
  for (var y=0;y<h;y++){
    for (var x=0;x<w;x++){
      var ch = map[y].charAt(x);
      if (ch === '.') continue;
      var col = PROP_PAL[ch];
      if (!col) continue;
      q.fillStyle = col; q.fillRect(x, y, 1, 1);
    }
  }
  PROP_CV[name] = c;
  return c;
}
function drawProp(g, name, map, cx, by, S){
  var cv = propCanvas(name, map);
  var w = cv.width*S, h = cv.height*S;
  g.drawImage(cv, Math.round(cx - w/2), Math.round(by - h), w, h);
}

/* ---------------- hero ---------------- */
/* ---- the knight: hand-placed pixel map, five values + keyline ---- */
var HERO_PAL = { k:'#141220', r:'#a8322c', s:'#aab4c4', d:'#3d4553', g:'#d8a94e' };
var HERO_MAP = ['......kckhhhhk....','.....kckhhhhhk....','.....kckhkkkhk....','.......khhkkhk....','.......khhkksk....','......khhsssssk...','....khhhhsssshhhk.','..kgggk.khhcccsk..','..khcgk.khhcccsk..','..kgcgk.kddccchk..','..kgggk.kddcccsk..','..kgggk.kddcccsk..','..kgcgk.kgggkggk..','..kgcgk...........','...kck............','..................','..................','..................'];
var LEG_MAP = ['..kk.','.khs.','.khs.','.khs.','.kds.','.kdd.','..kk.'];
var SWORD_MAP = ['..ksk..','..ksk..','..ksk..','..ksk..','..ksk..','..ksk..','..ksk..','..ksk..','kgggggk','.kggk..','.kggk..','.kddk..','..kk...'];

function blitPix(g, map, ox, oy, sc){
  for (var y=0; y<map.length; y++){
    var row = map[y];
    for (var x=0; x<row.length; x++){
      var ch = row.charAt(x);
      if (ch === '.') continue;
      var col = HERO_PAL[ch];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(ox + x*sc, oy + y*sc, sc, sc);
    }
  }
}

/* sword built once at 1x so the rotated copy stays crisp */
var SWORD_CV = null;
function swordCanvas(){
  if (SWORD_CV) return SWORD_CV;
  var c = document.createElement('canvas');
  c.width = SWORD_MAP[0].length; c.height = SWORD_MAP.length;
  var q = c.getContext('2d');
  q.imageSmoothingEnabled = false;
  for (var y=0; y<SWORD_MAP.length; y++){
    for (var x=0; x<SWORD_MAP[y].length; x++){
      var ch = SWORD_MAP[y].charAt(x);
      if (ch === '.') continue;
      q.fillStyle = HERO_PAL[ch];
      q.fillRect(x, y, 1, 1);
    }
  }
  SWORD_CV = c;
  return c;
}

function drawHero(g, x, y, st){
  var f = st.facing >= 0 ? 1 : -1;
  var t = st.t, a = st.anim;
  var S = 2;                                   /* world px per sprite px */
  var MH = HERO_MAP.length;
  var bob = 0;
  if (a === 'idle') bob = Math.round(Math.sin(t*2.6));
  if (a === 'walk') bob = Math.round(Math.abs(Math.sin(t*9))*0.5);
  if (a === 'run')  bob = Math.round(Math.abs(Math.sin(t*13)));
  if (a === 'jump' || a === 'fall') bob = -1;
  if (a === 'dodge') bob = 1;

  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.scale(f, 1);

  var oy = -MH*S + bob*S;                      /* feet sit on y = 0 */
  var ox = -9*S;

  if (a === 'dead') {
    g.rotate(-1.35);
    blitPix(g, LEG_MAP, ox + 6*S, oy + 12*S, S);
    blitPix(g, LEG_MAP, ox + 10*S, oy + 12*S, S);
    blitPix(g, HERO_MAP, ox, oy, S);
    g.restore(); return;
  }

  /* legs: two separate sprites so the walk actually steps */
  var swing = 0, lift = 0;
  if (a === 'walk') swing = Math.round(Math.sin(t*9)*2);
  else if (a === 'run') swing = Math.round(Math.sin(t*13)*2);
  else if (a === 'jump' || a === 'fall') { swing = 1; lift = 1; }
  else if (a === 'dodge') { swing = 2; lift = 1; }
  if (Math.abs(swing) >= 2) lift = 1;
  blitPix(g, LEG_MAP, ox + 6*S + swing*S, oy + 12*S, S);
  blitPix(g, LEG_MAP, ox + 10*S - swing*S, oy + 12*S - lift*S, S);

  blitPix(g, HERO_MAP, ox, oy, S);

  /* sword: hilt in the right hand, blade clear of the shield */
  var ang = 0.38 + Math.sin(t*4)*0.05;
  if (a === 'attack') { var p = clamp(st.atkPhase, 0, 1); ang = -2.1 + p*3.0; }
  else if (a === 'block') ang = 1.05;
  else if (a === 'jump' || a === 'fall') ang = -0.55;

  g.save();
  g.translate(ox + 14*S, oy + 11*S);
  g.rotate(ang);
  g.drawImage(swordCanvas(), -2*S, -9*S, 7*S, 13*S);
  g.restore();

  g.restore();
}


function drawEnemy(g, e){
  var fade = 0;
  if (e.anim === 'dead' && e.deadT > 2.1) fade = Math.min(1, (e.deadT - 2.1) / 0.85);
  if (fade > 0){ g.save(); g.globalAlpha = 1 - fade; }
  if (atlasReady(e.look || e.type)) {
    var anim = e.anim, prog = e.t;
    if (e.type === 'wolf') {
      if (anim === 'wind') anim = 'idle';
      else if (anim === 'recover') anim = 'idle';
      else if (anim === 'charge') anim = 'charge';
      else if (anim === 'dead') anim = 'dead';
    } else if (anim === 'wind') anim = 'attack';
    if (anim === 'attack') prog = (e.anim === 'wind') ? 0 : (e.atkPhase || 0);
    if (anim === 'dead') prog = Math.min(1, (e.deadT || 0) / 0.75);
    if (drawSheet(g, e.look || e.type, anim, prog, e.x, e.y, e.facing < 0)) return;
  }
  g.save();
  g.translate(Math.round(e.x), Math.round(e.y));
  g.scale(e.facing >= 0 ? 1 : -1, 1);
  var t = e.t;
  var look = e.look || e.type;
  if (look === 'skeleton') drawSkeleton(g, e, t);
  else if (look === 'goblin') drawGoblin(g, e, t);
  else if (look === 'wolf') drawWolf(g, e, t);
  g.restore();
  if (fade > 0) g.restore();
}

function drawSkeleton(g, e, t){
  var a = e.anim, walk = (a==='walk') ? Math.sin(t*8) : 0;
  if (a === 'dead') { P(g,-9,-6,18,6,PAL.boneS); P(g,-13,-6,6,5,PAL.bone); P(g,2,-8,10,2,PAL.steelS); return; }
  var hip = -10;
  P(g,-4,hip,3,10-Math.max(0,walk*2),PAL.bone); P(g,1,hip,3,10-Math.max(0,-walk*2),PAL.bone);
  P(g,-5,-21,10,11,PAL.boneS);
  P(g,-4,-20,8,2,PAL.bone); P(g,-4,-17,8,1,PAL.bone); P(g,-4,-14,8,1,PAL.bone);
  P(g,-3,-25,7,5,PAL.bone);
  P(g,-2,-24,2,2,PAL.eye); P(g,1,-24,2,2,PAL.eye);
  P(g,-2,-22,5,1,PAL.boneS);
  g.save();
  g.translate(4,-19);
  var ang = (a==='attack') ? (-2.2 + clamp(e.atkPhase,0,1)*3.0) : (-0.35 + walk*0.15);
  g.rotate(ang);
  P(g,-1,0,3,8,PAL.bone);
  P(g,0,8,2,3,'#8a6a3a'); P(g,-2,10,6,1,'#6d7885'); P(g,0,11,2,12,PAL.steelS);
  g.restore();
  if (a === 'wind') { P(g,-1,-28,3,3,'#ff8a5a'); }
}

function drawGoblin(g, e, t){
  var a = e.anim, walk = (a==='walk') ? Math.sin(t*11) : 0;
  if (a === 'dead') { P(g,-8,-5,16,5,PAL.gobS); P(g,-12,-5,5,4,PAL.gob); return; }
  var hip = -8;
  P(g,-4,hip,3,8-Math.max(0,walk*2),PAL.gobS); P(g,1,hip,3,8-Math.max(0,-walk*2),PAL.gobS);
  P(g,-5,-17,10,10,PAL.gob);
  P(g,-5,-17,3,10,PAL.gobS);
  P(g,-5,-9,10,2,'#8a5a2b');
  P(g,-4,-22,8,6,PAL.gob);
  P(g,-7,-21,3,4,PAL.gob);
  P(g,4,-21,3,4,PAL.gob);
  P(g,-2,-20,2,2,PAL.gobEye); P(g,1,-20,2,2,PAL.gobEye);
  P(g,-2,-18,5,1,PAL.gobS);
  g.save();
  g.translate(4,-15);
  var ang = (a==='attack') ? (-2.0 + clamp(e.atkPhase,0,1)*2.8) : (-0.3 + walk*0.2);
  g.rotate(ang);
  P(g,-1,0,3,7,PAL.gob);
  P(g,-2,6,5,4,'#6a4a28'); P(g,-3,9,7,4,'#5a3a18'); P(g,-4,12,9,3,'#4a2f12');
  g.restore();
}

function drawWolf(g, e, t){
  var a = e.anim, walk = (a==='walk'||a==='charge') ? Math.sin(t*14) : Math.sin(t*3)*0.4;
  if (a === 'dead') { P(g,-14,-6,26,6,PAL.furS); P(g,8,-8,8,5,PAL.fur); return; }
  var by = -14 + Math.sin(t*3)*0.5;
  P(g,-12,by,24,10,PAL.fur);
  P(g,-12,by+7,24,3,PAL.furS);
  P(g,-10,by-2,18,3,PAL.fur);
  var l = walk*2.2;
  P(g,-11,by+10,3,5+Math.max(0,l),PAL.furS); P(g,-7,by+10,3,5+Math.max(0,-l),PAL.furS);
  P(g,5,by+10,3,5+Math.max(0,-l),PAL.furS); P(g,9,by+10,3,5+Math.max(0,l),PAL.furS);
  P(g,10,by-6,10,9,PAL.fur);
  P(g,18,by-3,5,5,PAL.furS);
  P(g,14,by-8,4,3,PAL.fur);
  P(g,20,by-3,2,2,'#1a1a1a');
  P(g,13,by-4,3,2,PAL.eye);
  P(g,13,by+2,8,1,'#e8e4d8');
  P(g,-16,by-2,6,3,PAL.fur); P(g,-19,by-6,5,4,PAL.furS);
}

/* ---------------- boss ---------------- */
function drawBoss(g, e){
  /* warm backlight so the dark silhouette separates from the night sky */
  var bx = e.x, by = e.y - 70;
  var rg = g.createRadialGradient(bx, by, 6, bx, by, 105);
  rg.addColorStop(0, 'rgba(255,120,50,.30)');
  rg.addColorStop(0.45, 'rgba(200,70,40,.14)');
  rg.addColorStop(1, 'rgba(120,30,20,0)');
  g.fillStyle = rg;
  g.beginPath(); g.arc(bx, by, 105, 0, 6.2832); g.fill();
  var hg = g.createRadialGradient(e.x, e.y - 112, 2, e.x, e.y - 112, 44);
  hg.addColorStop(0, 'rgba(110,225,255,.20)');
  hg.addColorStop(1, 'rgba(60,200,255,0)');
  g.fillStyle = hg;
  g.beginPath(); g.arc(e.x, e.y - 112, 44, 0, 6.2832); g.fill();
  /* contact shadow */
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.beginPath(); g.ellipse(e.x, e.y + 1, 46, 9, 0, 0, 6.2832); g.fill();
  if (atlasReady('boss')) {
    var bp = (e.anim === 'attack' || e.anim === 'throw') ? (e.animProg || 0) : e.t;
    if (drawSheet(g, 'boss', e.anim, bp, e.x, e.y, e.facing < 0)) return;
  }
  g.save();
  g.translate(Math.round(e.x), Math.round(e.y));
  g.scale(e.facing >= 0 ? 1 : -1, 1);
  var t = e.t;
  if (e.anim === 'dead') {
    P(g,-24,-14,48,14,PAL.boneS); P(g,-30,-16,14,12,PAL.bone);
    P(g,10,-22,26,4,PAL.steelS); g.restore(); return;
  }
  var walk = (e.anim === 'walk') ? Math.sin(t*5) : 0;
  var bob = Math.sin(t*2)*1;
  var yb = Math.round(bob);
  P(g,-20,-52+yb,16,44,'#3a1a4a');
  P(g,-22,-46+yb,10,36,'#2a1038');
  P(g,-10,-22,7,22-Math.max(0,walk*2),PAL.boneS);
  P(g,3,-22,7,22-Math.max(0,-walk*2),PAL.boneS);
  P(g,-11,-3,9,3,PAL.bone); P(g,2,-3,9,3,PAL.bone);
  P(g,-12,-30,24,10,PAL.bone);
  P(g,-13,-52+yb,26,24,PAL.boneS);
  for (var i=0;i<4;i++) P(g,-12,-49+yb+i*5,24,2,PAL.bone);
  P(g,-2,-52+yb,4,24,PAL.bone);
  P(g,-18,-52+yb,8,8,PAL.bone); P(g,10,-52+yb,8,8,PAL.bone);
  P(g,-10,-66+yb,20,14,PAL.bone);
  P(g,-7,-63+yb,5,5,'#12060a'); P(g,3,-63+yb,5,5,'#12060a');
  P(g,-6,-62+yb,3,3,'#ff4a2a'); P(g,4,-62+yb,3,3,'#ff4a2a');
  P(g,-4,-56+yb,9,2,PAL.boneS);
  for (var k=0;k<4;k++) P(g,-6+k*3,-55+yb,2,2,'#8a8070');
  P(g,-10,-70+yb,20,4,PAL.gold);
  P(g,-10,-74+yb,3,5,PAL.gold); P(g,-3,-76+yb,3,7,PAL.gold);
  P(g,4,-74+yb,3,5,PAL.gold); P(g,-2,-74+yb,2,2,'#ff5a4a');
  g.save();
  g.translate(14,-46+yb);
  var ang = -0.35;
  if (e.anim === 'wind') ang = -2.6;
  else if (e.anim === 'attack') ang = -2.6 + clamp(e.atkPhase,0,1)*3.4;
  else if (e.anim === 'throw') ang = -1.9;
  g.rotate(ang);
  P(g,-2,0,6,16,PAL.bone);
  P(g,-1,16,4,5,'#6d7885');
  P(g,-7,20,16,3,'#8a5a2b');
  P(g,-2,23,6,34,PAL.steelS);
  P(g,0,23,2,34,'#b5bfcd');
  g.restore();
  g.restore();
}

/* ---------------- environment ---------------- */
function drawSky(g, cam, t){
  var grd = g.createLinearGradient(0,0,0,VIEW_H);
  grd.addColorStop(0, '#140f2e');
  grd.addColorStop(0.34, '#2a1740');
  grd.addColorStop(0.6, '#5a2a44');
  grd.addColorStop(0.8, '#8a4636');
  grd.addColorStop(1, '#3a1c1c');
  g.fillStyle = grd; g.fillRect(0,0,VIEW_W,VIEW_H);
  for (var i=0;i<46;i++){
    var sx = (hash(i)*VIEW_W*2 - cam.x*0.05*ZOOM) % (VIEW_W+40);
    if (sx < -20) sx += VIEW_W+40;
    var sy = hash(i+90)*VIEW_H*0.5;
    var tw = 0.55 + 0.45*Math.sin(t*2 + i);
    g.fillStyle = 'rgba(255,240,210,' + (0.35*tw).toFixed(2) + ')';
    g.fillRect(sx|0, sy|0, 1, 1);
  }
  /* pixel-art clouds: stepped silhouette, two tone bands, low contrast */
  for (var c=0;c<3;c++){
    var cx = ((hash(c+11)*900 - cam.x*0.08*ZOOM - t*3) % 700 + 700) % 700 - 130;
    var cy = 30 + hash(c+21)*62;
    var cw = 52 + hash(c+31)*44;
    drawPixelCloud(g, cx, cy, cw, 0.11 + hash(c+41)*0.05);
  }
  var mx = 356 - cam.x*0.02*ZOOM, my = 46;
  var halo = g.createRadialGradient(mx,my,8,mx,my,54);
  halo.addColorStop(0,'rgba(255,232,180,0.30)');
  halo.addColorStop(0.45,'rgba(255,220,160,0.10)');
  halo.addColorStop(1,'rgba(255,220,160,0)');
  g.fillStyle = halo; g.fillRect(mx-56,my-56,112,112);
  g.fillStyle = '#f8ebc8';
  g.beginPath(); g.arc(mx,my,15,0,7); g.fill();
  g.fillStyle = '#e8d7ad';
  g.beginPath(); g.arc(mx-5,my-4,3.2,0,7); g.fill();
  g.beginPath(); g.arc(mx+6,my+5,2.2,0,7); g.fill();
  g.beginPath(); g.arc(mx+3,my-7,1.6,0,7); g.fill();
}

function drawPixelCloud(g, x, y, w, alpha){
  var rows = 4, rh = 4;
  var shape = [0.40, 0.74, 1.0, 0.80];
  var colA = 'rgba(146,112,154,' + alpha.toFixed(2) + ')';
  var colB = 'rgba(172,140,180,' + (alpha*1.3).toFixed(2) + ')';
  x = Math.round(x); y = Math.round(y);
  for (var r = 0; r < rows; r++){
    var rw = Math.round(w * shape[r] * (0.84 + hash(x*0.31 + r*1.7)*0.24));
    var ox = Math.round((w - rw) * (0.28 + hash(x*0.73 + r*2.1)*0.44));
    for (var b = 0; b < rw; b += 7){
      var bw = Math.min(7, rw - b);
      var jy = (hash(x*1.37 + b*0.71 + r*3.1) > 0.74) ? -1 : 0;
      g.fillStyle = (r === 0) ? colB : colA;
      g.fillRect(x + ox + b, y + r*rh + jy, bw, rh + 1);
    }
  }
}

function drawFar(g, cam){
  var ox = -cam.x*0.18*ZOOM;
  var horizon = VIEW_H*0.69;
  /* three real parallax planes (Nashki, CC0), duotoned so they stay quiet */
  var far = bgReady('far');
  if (far) bgTile(g, far, cam.x*0.07*ZOOM, horizon - 126, 132, 0.95);
  var mid = bgReady('mid');
  if (mid) bgTile(g, mid, cam.x*0.15*ZOOM, horizon - 98, 104, 0.95);

  /* ruined castle on the horizon */
  var kx = 150 - cam.x*0.13*ZOOM;
  g.fillStyle = '#241635';
  g.fillRect(kx-4, 96, 10, 60);            /* main keep */
  g.fillRect(kx-20, 112, 12, 44);
  g.fillRect(kx+14, 118, 11, 38);
  g.fillRect(kx-30, 130, 60, 26);          /* wall */
  g.fillRect(kx-32, 124, 6, 8);            /* crenellations */
  g.fillRect(kx-16, 104, 5, 8);
  g.fillRect(kx+2, 90, 5, 8);
  g.fillRect(kx+18, 110, 5, 8);
  /* stepped spire, solid so nothing reads as detached above it */
  g.fillRect(kx-2, 88, 6, 8);
  g.fillRect(kx-1, 84, 4, 4);
  /* lit windows sit inside the keep body */
  g.fillStyle = 'rgba(255,180,90,0.42)';
  g.fillRect(kx-1, 102, 2, 3);
  g.fillRect(kx-1, 116, 2, 3);
  g.fillRect(kx-16, 124, 2, 3);

  /* fog between the planes so depth reads without contrast */
  var fog = g.createLinearGradient(0, horizon - 70, 0, horizon - 6);
  fog.addColorStop(0, 'rgba(58,32,58,0)');
  fog.addColorStop(1, 'rgba(66,38,64,0.30)');
  g.fillStyle = fog; g.fillRect(0, horizon - 70, VIEW_W, 64);

  var near = bgReady('near');
  if (near) bgTile(g, near, cam.x*0.29*ZOOM, horizon - 56, 60, 0.96);
}

function drawTrees(g, cam, t){
  var ox = -cam.x*0.45*ZOOM;
  var baseY = 222;
  g.save();
  for (var i=0;i<16;i++){
    var bx = ox + i*68 + hash(i)*34;
    if (bx < -70 || bx > VIEW_W+70) continue;
    var kind = hash(i+41);
    var hgt = 54 + hash(i+7)*54;
    g.fillStyle = '#2b1c3e';
    if (kind > 0.55) {
      /* dead tree */
      g.fillRect(bx|0, (baseY-hgt)|0, 5, hgt|0);
      g.fillRect((bx-9)|0, (baseY-hgt+12)|0, 9, 2);
      g.fillRect((bx+5)|0, (baseY-hgt+22)|0, 10, 2);
      g.fillRect((bx-14)|0, (baseY-hgt+30)|0, 14, 2);
      g.fillRect((bx-9)|0, (baseY-hgt+8)|0, 2, 6);
      g.fillRect((bx+8)|0, (baseY-hgt+18)|0, 2, 6);
      g.fillStyle = '#33224a';
      g.beginPath(); g.arc(bx+2, baseY-hgt-3, 11 + hash(i+3)*6, 0, 7); g.fill();
    } else {
      /* conifer */
      var hh = hgt + 16;
      g.fillRect((bx+1)|0, (baseY-14)|0, 3, 14);
      for (var l=0;l<4;l++){
        var ly = baseY - 14 - l*(hh/5.2);
        var lw = (24 - l*5) * (0.8 + hash(i+l)*0.35);
        g.beginPath();
        g.moveTo(bx+2-lw, ly);
        g.lineTo(bx+2, ly - hh/4.4);
        g.lineTo(bx+2+lw, ly);
        g.closePath(); g.fill();
      }
    }
  }
  g.restore();
}

function drawFog(g, t){
  var grd = g.createLinearGradient(0, 150, 0, 230);
  grd.addColorStop(0, 'rgba(90,60,90,0)');
  grd.addColorStop(0.6, 'rgba(120,80,100,0.13)');
  grd.addColorStop(1, 'rgba(60,40,60,0)');
  g.fillStyle = grd; g.fillRect(0,150,VIEW_W,90);
}

var TILES_IMG = null, TILES_OK = false;
function tilesReady(){
  if (TILES_OK) return TILES_IMG;
  if (typeof TILES_ATLAS === 'undefined') return null;
  if (!TILES_IMG){ TILES_IMG = new Image(); TILES_IMG.src = TILES_ATLAS; TILES_IMG.onload = function(){ TILES_OK = true; }; }
  return TILES_OK ? TILES_IMG : null;
}

/* big parallax background strips (real art, duotoned to stay low-contrast) */
var BG_IMGS = {};
function bgReady(k){
  var c = null;
  if (k === 'far' && typeof BGFAR_ATLAS !== 'undefined') c = BGFAR_ATLAS;
  else if (k === 'mid' && typeof BGMID_ATLAS !== 'undefined') c = BGMID_ATLAS;
  else if (k === 'near' && typeof BGNEAR_ATLAS !== 'undefined') c = BGNEAR_ATLAS;
  if (!c) return null;
  if (BG_IMGS[k] === true) return BG_IMGS[k + 'img'];
  if (!BG_IMGS[k]) {
    var img = new Image();
    img.onload = function(){ BG_IMGS[k] = true; BG_IMGS[k + 'img'] = img; };
    img.src = c;
    BG_IMGS[k] = 'loading';
  }
  return null;
}
function bgTile(g, img, off, y, h, alpha){
  var w = Math.round(img.width * h / img.height);
  var span = w * 2;
  var x0 = -(((off % span) + span) % span);
  g.globalAlpha = alpha;
  var k = 0;
  for (var x = x0; x < VIEW_W + w; x += w, k++){
    if ((k & 1) === 0) g.drawImage(img, Math.round(x), Math.round(y), w, h);
    else { g.save(); g.translate(Math.round(x) + w, Math.round(y)); g.scale(-1, 1); g.drawImage(img, 0, 0, w, h); g.restore(); }
  }
  g.globalAlpha = 1;
}

/* calm, low-contrast ground: muted tiles + a real grass strip + depth fade.
   Rule: the ground must never out-contrast the player and enemies. */
function drawTiledGround(g, x, y, w, h, seed, img){
  /* ---- crisp pixel dirt: hard-edged 4x3 blocks, four tone steps, no alpha mush ---- */
  var DIRT = ['#4b3624', '#3f2d1d', '#33241a', '#5a4129'];
  var G = 15;                                  /* grass band height, world px */
  var dirtTop = y + G;
  var i2, bx, by, cx2;

  g.fillStyle = '#3f2d1d';
  g.fillRect(x, dirtTop, w, h - G);

  g.save();
  g.beginPath(); g.rect(x, dirtTop, w, h - G); g.clip();

  /* coarse plates first: big irregular patches at their own scale, so the eye
     cannot lock onto a repeating tile in the largest area of the frame */
  for (var cy = dirtTop - 8; cy < y + h + 8; cy += 19){
    for (var cx = x - 10; cx < x + w + 10; cx += 23){
      var hc = ihash((cx*1274126177) ^ (cy*2654435761) ^ (seed*40503));
      g.fillStyle = hc > 0.66 ? '#453120' : (hc > 0.33 ? '#3a2919' : '#302117');
      g.fillRect(cx + ((hc*7|0) - 3), cy + ((hc*5|0) - 2),
                 17 + (hc*13|0), 13 + (hc*11|0));
    }
  }
  /* then hard-edged blocks whose size and offset vary per cell, so no grid survives */
  for (by = dirtTop; by < y + h; by += 3){
    for (bx = x; bx < x + w; bx += 4){
      var hb = ihash((bx*73856093) ^ (by*19349663) ^ (seed*83492791));
      if (hb < 0.34) continue;
      var ci = hb > 0.92 ? 3 : (hb > 0.62 ? 0 : 1);
      var bw = 3 + (hb*4|0), bh = 2 + ((hb*997|0) % 3);
      g.fillStyle = DIRT[ci];
      g.fillRect(bx + ((hb*13|0) % 3) - 1, by + ((hb*29|0) % 3) - 1, bw, bh);
    }
  }
  g.restore();
  /* pebbles: 2x2 with a lit top pixel */
  for (var py = dirtTop + 7; py < y + h - 6; py += 11){
    for (var px = x + 3; px < x + w - 3; px += 13){
      var hp = ihash((px*2654435761) ^ (py*40503) ^ (seed*97531));
      if (hp < 0.64) continue;
      var sx2 = px + (hp*7|0), sy2 = py + (hp*5|0);
      if (sx2 > x + w - 4 || sy2 > y + h - 4) continue;
      g.fillStyle = '#6b4f33'; g.fillRect(sx2, sy2, 2, 2);
      g.fillStyle = '#7d5f3f'; g.fillRect(sx2, sy2, 2, 1);
    }
  }
  /* cracks: stepped diagonals, tapered, irregular spacing — nothing runs
     straight down, and no two are the same length */
  for (var rx = x + 4; rx < x + w - 6; rx += 11 + (ihash((rx*2654435761) ^ (seed*97)) * 15 | 0)){
    var hr = ihash((rx*374761393) ^ (seed*668265263));
    if (hr < 0.50) continue;
    var ry0 = dirtTop + 3 + (hr*24|0), rl = 4 + (hr*11|0);
    var cdir = hr > 0.5 ? 1 : -1;
    g.fillStyle = '#2a1c12';
    var ccx = rx, ccy = ry0;
    for (var cs = 0; cs < rl; cs++){
      g.fillRect(ccx, ccy, 1, 1);
      if (cs % 2 === 1) ccx += cdir;
      ccy++;
    }
    if (hr > 0.74){
      var bcx = rx + cdir*2, bcy = ry0 + 2;
      for (var bs = 0; bs < 4; bs++){ g.fillRect(bcx + bs*cdir, bcy + bs, 1, 1); }
    }
  }

  /* ---- grass: ragged pixel fringe, three tone bands, undulating soil line ---- */
  var n = Math.ceil(w / 2) + 1;
  var tops = [], bots = [];
  for (i2 = 0; i2 < n; i2++){
    var hg = ihash((i2*2654435761) ^ (seed*1103515245));
    var hg2 = ihash((i2*40503) ^ (seed*22695477));
    var fr = hg < 0.20 ? 0 : (hg < 0.54 ? 2 : (hg < 0.84 ? 3 : (hg < 0.96 ? 5 : 6)));
    if (hg2 > 0.93) fr += 2;
    tops.push(fr);
    bots.push(dirtTop + 1 + (ihash((i2*668265263) ^ (seed*374761393)) * 5 | 0));
  }
  for (i2 = 0; i2 < n; i2++){
    cx2 = x + i2*2;
    if (cx2 >= x + w) break;
    var cw3 = Math.min(2, x + w - cx2);
    var yTop = y - tops[i2], bot = bots[i2];
    var span = Math.max(4, bot - yTop);
    var h1 = Math.max(1, Math.round(span * 0.30));
    var h2 = Math.max(1, Math.round(span * 0.34));
    g.fillStyle = '#48732b'; g.fillRect(cx2, yTop, cw3, h1);
    g.fillStyle = '#35581d'; g.fillRect(cx2, yTop + h1, cw3, h2);
    g.fillStyle = '#22380d'; g.fillRect(cx2, yTop + h1 + h2, cw3, Math.max(1, bot - (yTop + h1 + h2)));
    /* clumps inside the band so it is not one flat fill */
    var hcl = ihash((i2*1274126177) ^ (seed*2654435761));
    if (hcl > 0.74){
      g.fillStyle = hcl > 0.9 ? '#2b4715' : '#3e6424';
      g.fillRect(cx2, yTop + h1 + 1, cw3, 3 + (hcl*4|0));
    }
  }
  /* dark soil lip under the grass so the boundary reads as an edge, not a line */
  for (i2 = 0; i2 < n; i2++){
    cx2 = x + i2*2;
    if (cx2 >= x + w) break;
    g.fillStyle = '#241708';
    g.fillRect(cx2, bots[i2], Math.min(2, x + w - cx2), 2);
  }
  /* scattered dark blades and a few light tips */
  for (var bx3 = x; bx3 < x + w; bx3 += 3){
    var hb2 = ihash((bx3*2246822519) ^ (seed*3266489917));
    if (hb2 > 0.76){ g.fillStyle = '#1e3309'; var bh2 = 2 + (hb2*4|0); g.fillRect(bx3, y - bh2, 1, bh2); }
    else if (hb2 < 0.13){ g.fillStyle = '#5b8a30'; g.fillRect(bx3, y - 2, 1, 2); }
  }

  /* ---- depth: the lower body sinks into black so the eye stays on the actors ---- */
  var dg = g.createLinearGradient(0, y + 96, 0, y + 190);
  dg.addColorStop(0, 'rgba(4,3,3,0)');
  dg.addColorStop(0.55, 'rgba(4,3,3,0.42)');
  dg.addColorStop(1, 'rgba(3,2,2,0.80)');
  g.fillStyle = dg;
  g.fillRect(x, y + 96, w, Math.max(0, h - 96));
}

/* ruined village skyline: broken rooflines and bell towers, drawn as one dark
   plane behind the ground line so the eye reads a settlement before it reads stones */
var SKYLINE = [
  { t:'roof', x:1088, w:76,  h:46 },
  { t:'hut',  x:1170, w:34,  h:26 },
  { t:'wall', x:1212, w:34,  h:34 },
  { t:'roof', x:1262, w:52,  h:36 },
  { t:'tower',x:1330, w:22,  h:78 },
  { t:'arch', x:1362, w:44,  h:54 },
  { t:'roof', x:1600, w:88,  h:54 },
  { t:'tower',x:1700, w:30,  h:124 },
  { t:'wall', x:1744, w:40,  h:30 },
  { t:'hut',  x:1800, w:40,  h:30 },
  { t:'roof', x:1862, w:70,  h:42 },
  { t:'arch', x:1946, w:48,  h:58 },
  { t:'tower',x:2028, w:26,  h:96 },
  { t:'wall', x:2072, w:46,  h:26 },
  { t:'hut',  x:2130, w:36,  h:24 },
  { t:'roof', x:2180, w:60,  h:38 }
];

function drawSkyline(g, camx, vw){
  var gy = 186;
  var BODY = '#1d1330', RIM = '#33244d', HOLE = '#0a0614';
  /* the street line: one low broken wall running the length of the village, so
     every shape above it belongs to the same place. It follows the ground, so it
     stops at every pit instead of bridging it. */
  var WALL_BODY = '#241c40', WALL_RIM = '#3d2f66';
  if (typeof WORLD !== 'undefined' && WORLD && WORLD.level && WORLD.level.solids){
    var segs = WORLD.level.solids;
    for (var si = 0; si < segs.length; si++){
      var sg = segs[si];
      if (sg.x + sg.w < camx - 40 || sg.x > camx + vw + 40) continue;
      for (var sx = sg.x; sx < sg.x + sg.w - 6; sx += 24){
        var sh = 15 + Math.round(hash(sx * 0.37) * 17);
        g.fillStyle = WALL_BODY;
        g.fillRect(sx, gy - sh, 26, sh);
        g.fillStyle = WALL_RIM;
        g.fillRect(sx, gy - sh, 26, 1);
        if (hash(sx * 0.91) > 0.78){
          g.fillStyle = HOLE;
          g.fillRect(sx + 7, gy - sh + 4, 6, 4);
        }
      }
    }
  }
  for (var i = 0; i < SKYLINE.length; i++){
    var v = SKYLINE[i];
    if (v.x + v.w < camx - 80 || v.x > camx + vw + 80) continue;
    var top = gy - v.h;
    g.fillStyle = BODY;
    if (v.t === 'hut'){
      /* a low cottage with the roof fallen in on one side */
      g.fillRect(v.x, top + 8, v.w, v.h - 8);
      g.beginPath();
      g.moveTo(v.x - 3, top + 9);
      g.lineTo(v.x + v.w * 0.45, top - 1);
      g.lineTo(v.x + v.w + 3, top + 11);
      g.lineTo(v.x + v.w + 3, top + 9);
      g.closePath();
      g.fill();
      g.fillStyle = RIM;
      g.fillRect(v.x - 3, top + 9, v.w * 0.45 + 3, 1);
      g.fillStyle = HOLE;
      g.fillRect(v.x + 8, top + 15, 6, 7);
    } else if (v.t === 'arch'){
      /* a ruined gateway: two piers and a broken span */
      g.fillRect(v.x, top + 12, 10, v.h - 12);
      g.fillRect(v.x + v.w - 10, top + 20, 10, v.h - 20);
      g.fillRect(v.x, top + 12, v.w, 8);
      g.fillStyle = HOLE;
      g.fillRect(v.x + 12, top + 20, v.w - 24, v.h - 20);
      g.fillStyle = RIM;
      g.fillRect(v.x, top + 12, v.w, 1);
    } else if (v.t === 'tower'){
      /* the shaft stops short and two unequal stubs carry the break */
      g.fillRect(v.x, top + 18, v.w, v.h - 18);
      g.fillRect(v.x - 3, top + 6, 12, v.h - 6);
      g.fillRect(v.x + v.w - 9, top + 26, 12, v.h - 26);
      /* the belfry opening, arched */
      g.fillStyle = HOLE;
      g.fillRect(v.x + 7, top + 22, v.w - 14, 22);
      g.fillRect(v.x + 9, top + 18, v.w - 18, 6);
      /* rim light down the lit side */
      g.fillStyle = RIM;
      g.fillRect(v.x - 3, top + 6, 1, v.h - 6);
      g.fillRect(v.x + v.w - 9, top + 26, 1, v.h - 26);
    } else if (v.t === 'roof'){
      /* a collapsed gable: long slope, short slope, ridge snapped in two */
      var mid = v.x + v.w * 0.52;
      var rh = 16;
      g.beginPath();
      g.moveTo(v.x, gy);
      g.lineTo(v.x, gy - v.h + rh);
      g.lineTo(mid - 7, gy - v.h);
      g.lineTo(mid + 3, gy - v.h + 6);
      g.lineTo(v.x + v.w, gy - v.h + rh + 2);
      g.lineTo(v.x + v.w, gy);
      g.closePath();
      g.fill();
      /* the broken ridge: sky showing through the gap */
      g.fillStyle = HOLE;
      g.fillRect(mid - 6, gy - v.h + 1, 7, 6);
      /* rim light on the two slopes */
      g.fillStyle = RIM;
      g.beginPath();
      g.moveTo(v.x, gy - v.h + rh);
      g.lineTo(mid - 7, gy - v.h);
      g.lineTo(mid + 3, gy - v.h + 6);
      g.lineTo(v.x + v.w, gy - v.h + rh + 2);
      g.lineTo(v.x + v.w, gy - v.h + rh + 3);
      g.lineTo(mid + 3, gy - v.h + 7);
      g.lineTo(mid - 7, gy - v.h + 1);
      g.lineTo(v.x, gy - v.h + rh + 1);
      g.closePath();
      g.fill();
      /* a rafter stub poking out of the break */
      g.fillStyle = BODY;
      g.fillRect(mid - 12, gy - v.h + 4, 5, 2);
    } else {
      /* a run of wall, stepped down at both ends */
      g.fillRect(v.x, top + 6, v.w, v.h - 6);
      g.fillRect(v.x - 5, gy - 11, 5, 11);
      g.fillRect(v.x + v.w, gy - 16, 5, 16);
      g.fillRect(v.x + 4, top, v.w - 12, 7);
      g.fillStyle = RIM;
      g.fillRect(v.x + 4, top, v.w - 12, 1);
    }
    if (v.t !== 'tower'){
      g.fillStyle = HOLE;
      g.fillRect(v.x + 9, top + 14, 5, 9);
      g.fillRect(v.x + v.w - 16, top + 11, 4, 7);
    }
  }
}

function drawGroundBlock(g, x, y, w, h, seed){
  var timg = tilesReady();
  if (timg){
    drawTiledGround(g, x, y, w, h, seed, timg);
    /* cliff faces on both ends */
    var fw2 = 10;
    var fl2 = g.createLinearGradient(x, 0, x+fw2, 0);
    fl2.addColorStop(0, 'rgba(10,7,5,.9)'); fl2.addColorStop(1, 'rgba(10,7,5,0)');
    g.fillStyle = fl2; g.fillRect(x, y, fw2, h);
    var fr2 = g.createLinearGradient(x+w, 0, x+w-fw2, 0);
    fr2.addColorStop(0, 'rgba(10,7,5,.9)'); fr2.addColorStop(1, 'rgba(10,7,5,0)');
    g.fillStyle = fr2; g.fillRect(x+w-fw2, y, fw2, h);
    return;
  }
  /* layered dirt body */
  g.fillStyle = '#4a3524'; g.fillRect(x, y, w, h);
  g.fillStyle = '#402d1d'; g.fillRect(x, y+14, w, h-14);
  g.fillStyle = '#382618'; g.fillRect(x, y+34, w, h-34);
  g.fillStyle = '#2f2013'; g.fillRect(x, y+58, w, h-58);
  /* rocky texture */
  for (var i=0;i<w;i+=11){
    var hh = hash(seed + i);
    g.fillStyle = hh > 0.5 ? '#54402b' : '#2a1d13';
    g.fillRect(x+i, y+8 + (hh*40|0), 4 + (hh*5|0), 2 + (hh*3|0));
  }
  for (var q=0;q<w;q+=23){
    var hq = hash(seed + q*2);
    if (hq > 0.4) { g.fillStyle = '#5e4830'; g.fillRect(x+q+4, y+18+(hq*34|0), 3, 2); }
  }
  /* roots / cracks */
  for (var r=0;r<w;r+=47){
    var hr = hash(seed + r*3);
    if (hr > 0.55) {
      g.fillStyle = '#241812';
      g.fillRect(x+r+6, y+6, 1, 8 + (hr*10|0));
      g.fillRect(x+r+7, y+13, 1, 5);
    }
  }
  /* grass cap (3 layers) */
  g.fillStyle = '#3f6b2c'; g.fillRect(x, y, w, 7);
  g.fillStyle = '#548c37'; g.fillRect(x, y, w, 4);
  g.fillStyle = '#6aa844'; g.fillRect(x, y, w, 2);
  g.fillStyle = '#8cc95c'; g.fillRect(x, y, w, 1);
  /* grass blades */
  for (var j=0;j<w;j+=3){
    var g2 = hash(seed + j*3);
    if (g2 > 0.38) {
      g.fillStyle = g2 > 0.8 ? '#8cc95c' : (g2 > 0.6 ? '#6aa844' : '#548c37');
      var gh = 2 + (g2*4|0);
      g.fillRect(x+j, y-gh, 1, gh);
      if (g2 > 0.92) g.fillRect(x+j+1, y-gh-2, 1, gh+2);
    }
  }
  /* cliff faces on both ends */
  var fw = 9;
  var fl = g.createLinearGradient(x, 0, x+fw, 0);
  fl.addColorStop(0, '#120b07'); fl.addColorStop(0.4, '#2a1c12'); fl.addColorStop(1, 'rgba(42,28,18,0)');
  g.fillStyle = fl; g.fillRect(x, y+2, fw, h-2);
  var fr = g.createLinearGradient(x+w, 0, x+w-fw, 0);
  fr.addColorStop(0, '#120b07'); fr.addColorStop(0.4, '#2a1c12'); fr.addColorStop(1, 'rgba(42,28,18,0)');
  g.fillStyle = fr; g.fillRect(x+w-fw, y+2, fw, h-2);
  for (var fs = y+10; fs < y+h-6; fs += 15){
    var hf = hash(x + fs);
    if (hf > 0.45){ g.fillStyle = 'rgba(74,53,32,.5)'; g.fillRect(x+2, fs, 3, 2); }
    if (hf < 0.55){ g.fillStyle = 'rgba(74,53,32,.5)'; g.fillRect(x+w-5, fs+6, 3, 2); }
  }
  /* bottom fade into the chasm */
  var fg = g.createLinearGradient(0, y+h-46, 0, y+h);
  fg.addColorStop(0, 'rgba(14,9,6,0)');
  fg.addColorStop(1, 'rgba(14,9,6,0.45)');
  g.fillStyle = fg;
  g.fillRect(x, y+h-46, w, 46);
}

/* the rubble fall that shuts the stretch until the brute is dead */
function drawBlock(g, camx, vw, b){
  if (!b || !b.active) return;
  if (b.x < camx - 80 || b.x > camx + vw + 80) return;
  var x = b.x, gy = b.y;
  var H = 78;
  /* a pile, not a column: wide at the base, narrow at the top, every course a
     different width and offset so nothing lines up */
  var courses = [
    { y: 0,   w: 46, o: -23, h: 9 },
    { y: 9,   w: 40, o: -20, h: 8 },
    { y: 17,  w: 44, o: -25, h: 9 },
    { y: 26,  w: 34, o: -15, h: 8 },
    { y: 34,  w: 36, o: -20, h: 9 },
    { y: 43,  w: 26, o: -10, h: 8 },
    { y: 51,  w: 24, o: -13, h: 8 },
    { y: 59,  w: 18, o: -7,  h: 9 },
    { y: 68,  w: 14, o: -5,  h: 10 }
  ];
  for (var i = 0; i < courses.length; i++){
    var c = courses[i];
    var cy = gy - H + c.y;
    var cx = x + c.o;
    g.fillStyle = '#141220';
    g.fillRect(cx - 1, cy - 1, c.w + 2, c.h + 2);
    g.fillStyle = (i % 2) ? '#4a4652' : '#3f3b49';
    g.fillRect(cx, cy, c.w, c.h);
    g.fillStyle = '#6b6676';
    g.fillRect(cx, cy, c.w, 1);
    g.fillStyle = '#2a2630';
    g.fillRect(cx, cy + c.h - 1, c.w, 1);
    /* a broken joint or two in each course */
    for (var j = 0; j < 2; j++){
      var hj = hash(i * 17 + j * 5.3);
      g.fillStyle = '#141220';
      g.fillRect(cx + 3 + Math.round(hj * (c.w - 8)), cy, 1, c.h);
    }
  }
  /* loose stones spilled in front of the pile, and one that has rolled clear */
  var spill = [[-30, 4, 7], [-24, 2, 5], [16, 3, 6], [24, 2, 4], [34, 4, 6], [-38, 2, 4]];
  for (var k = 0; k < spill.length; k++){
    var sp = spill[k];
    g.fillStyle = '#141220';
    g.fillRect(x + sp[0] - 1, gy - sp[1] - 1, sp[2] + 2, sp[1] + 2);
    g.fillStyle = k % 2 ? '#4a4652' : '#3f3b49';
    g.fillRect(x + sp[0], gy - sp[1], sp[2], sp[1]);
    g.fillStyle = '#6b6676';
    g.fillRect(x + sp[0], gy - sp[1], sp[2], 1);
  }
  /* a beam wedged across the top of the pile */
  g.save();
  g.translate(x, gy - H + 2);
  g.rotate(-0.18);
  g.fillStyle = '#141220'; g.fillRect(-16, -3, 34, 7);
  g.fillStyle = '#3a2718'; g.fillRect(-15, -2, 32, 5);
  g.fillStyle = '#573a20'; g.fillRect(-15, -2, 32, 1);
  g.restore();
  g.fillStyle = 'rgba(120,110,96,.18)';
  g.beginPath(); g.ellipse(x, gy - 2, 44, 7, 0, 0, 7); g.fill();
}

/* the boss courtyard: flagstones instead of grass, a threshold arch, torn
   banners, and a portcullis that drops once the fight starts */
function drawArena(g, camx, vw, ax, ex, locked){
  if (ex < camx - 60 || ax > camx + vw + 60) return;
  var gy = 186;
  var x0 = Math.max(ax, camx - 60), x1 = Math.min(ex, camx + vw + 60);
  /* flagstone floor over the grass */
  g.fillStyle = '#3b3844';
  g.fillRect(x0, gy - 6, x1 - x0, 26);
  g.fillStyle = '#4e4a5c';
  g.fillRect(x0, gy - 6, x1 - x0, 2);
  g.fillStyle = '#2b2833';
  g.fillRect(x0, gy + 16, x1 - x0, 4);
  for (var jx = ax; jx < ex; jx += 26){
    if (jx < x0 - 26 || jx > x1) continue;
    g.fillStyle = '#1d1a24';
    g.fillRect(jx, gy - 6, 2, 26);
    g.fillRect(jx + 13, gy - 3, 1, 6);
    g.fillRect(jx + 7, gy + 5, 1, 6);
  }
  /* threshold: two stone posts and a lintel */
  /* warm stone frame: the posts and the lintel are masonry, not iron */
  g.fillStyle = '#141220';
  g.fillRect(ax - 7, gy - 64, 14, 64);
  g.fillRect(ax - 7, gy - 74, 44, 12);
  g.fillStyle = '#5a4a3a';
  g.fillRect(ax - 6, gy - 63, 12, 63);
  g.fillStyle = '#7d6a52';
  g.fillRect(ax - 6, gy - 63, 2, 63);
  g.fillRect(ax - 6, gy - 73, 42, 10);
  g.fillStyle = '#8f7a5e';
  g.fillRect(ax - 6, gy - 73, 42, 2);
  g.fillStyle = '#3d3227';
  g.fillRect(ax - 6, gy - 66, 12, 2);
  g.fillRect(ax - 6, gy - 50, 12, 2);
  /* the portcullis: cool iron inside the warm frame, down while the prince lives */
  if (locked){
    g.fillStyle = '#0b0810';
    g.fillRect(ax + 2, gy - 62, 26, 62);
    for (var b2 = 0; b2 < 5; b2++){
      var bx2 = ax + 4 + b2 * 5;
      g.fillStyle = '#4e5866'; g.fillRect(bx2, gy - 62, 3, 62);
      g.fillStyle = '#8a94a6'; g.fillRect(bx2, gy - 62, 1, 62);
      g.fillStyle = '#2b323c'; g.fillRect(bx2 + 2, gy - 62, 1, 62);
    }
    g.fillStyle = '#6b7488';
    g.fillRect(ax + 2, gy - 44, 26, 3);
    g.fillRect(ax + 2, gy - 22, 26, 3);
  }
  /* torn banner, hung on the near post so it is never behind the bars */
  g.fillStyle = '#141220';
  g.fillRect(ax - 12, gy - 70, 11, 34);
  g.fillStyle = '#7c2620';
  g.fillRect(ax - 11, gy - 69, 9, 28);
  g.fillStyle = '#a8322c';
  g.fillRect(ax - 11, gy - 69, 3, 28);
  g.fillStyle = '#5c1a16';
  g.fillRect(ax - 11, gy - 45, 9, 3);
  g.fillStyle = '#0f0c16';
  g.fillRect(ax - 9, gy - 42, 5, 3);
  g.fillStyle = '#c9a24a';
  g.fillRect(ax - 9, gy - 60, 5, 5);
}

/* props standing on the ground */
function drawProps(g, s, idx){
  var step = 118;
  for (var k=0;k*step<s.w;k++){
    var h1 = hash(idx*37 + k*11);
    var px0 = s.x + 26 + k*step + h1*40;
    if (px0 > s.x + s.w - 18) continue;
    var type = Math.floor(hash(idx*53 + k*7) * 6);
    var y = s.y;
    if (type === 0) {
      /* gravestone */
      g.fillStyle = 'rgba(0,0,0,.44)'; g.beginPath(); g.ellipse(px0, y, 7, 2, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(0,0,0,.26)'; g.beginPath(); g.ellipse(px0, y, 9, 3.4, 0, 0, 7); g.fill();
      drawProp(g, 'tomb', TOMB_MAP, px0, y, 2);
    } else if (type === 1) {
      /* broken pillar */
      g.fillStyle = 'rgba(0,0,0,.44)'; g.beginPath(); g.ellipse(px0+1, y, 8, 2, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(0,0,0,.26)'; g.beginPath(); g.ellipse(px0+1, y, 10, 3.4, 0, 0, 7); g.fill();
      drawProp(g, 'pillar', PILLAR_MAP, px0+1, y, 2);
      drawProp(g, 'pillar', PILLAR_MAP, px0+13, y, 2);
    } else if (type === 2) {
      /* dead bush */
      g.strokeStyle = '#3a2a1c'; g.lineWidth = 1;
      for (var b=0;b<4;b++){
        g.beginPath(); g.moveTo(px0, y); g.lineTo(px0-6+b*4, y-6-hash(b+k)*6); g.stroke();
      }
    } else if (type === 3) {
      /* sword in the ground */
      g.fillStyle = '#8f9aa6'; g.fillRect(px0, y-16, 2, 16);
      g.fillStyle = '#e8b64c'; g.fillRect(px0-4, y-17, 10, 2);
      g.fillStyle = '#6b431e'; g.fillRect(px0, y-21, 2, 4);
      g.fillStyle = 'rgba(0,0,0,.42)'; g.beginPath(); g.ellipse(px0+1, y, 7, 2, 0, 0, 7); g.fill();
    } else if (type === 4) {
      /* bones */
      g.fillStyle = '#cfcabb'; g.fillRect(px0-6, y-3, 7, 2);
      g.fillRect(px0+1, y-5, 6, 2);
      g.fillStyle = '#e8e4d8'; g.fillRect(px0-7, y-4, 2, 4); g.fillRect(px0+5, y-6, 2, 4);
    } else {
      /* brazier with fire */
      g.fillStyle = '#3a2c22'; g.fillRect(px0-3, y-10, 6, 10);
      g.fillStyle = '#5a4632'; g.fillRect(px0-5, y-12, 10, 3);
      var fl = 2 + Math.sin(Date.now()/170 + k + idx)*1.4;
      g.fillStyle = '#e2622a'; g.beginPath(); g.arc(px0, y-14, 3+fl*0.4, 0, 7); g.fill();
      g.fillStyle = '#ffc46b'; g.beginPath(); g.arc(px0, y-15, 1.6+fl*0.25, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,170,80,.10)'; g.beginPath(); g.arc(px0, y-15, 16, 0, 7); g.fill();
    }
  }
}

/* floating motes for atmosphere */
function drawMotes(g, cam, t){
  for (var i=0;i<26;i++){
    var mx = ((hash(i)*1400 - cam.x*0.9*ZOOM - t*(6+hash(i+3)*10)) % 560 + 560) % 560 - 40;
    var my = 60 + hash(i+9)*150 + Math.sin(t*0.7 + i)*6;
    var a = 0.10 + 0.16*Math.abs(Math.sin(t*0.9 + i*1.7));
    g.fillStyle = 'rgba(255,214,140,' + a.toFixed(3) + ')';
    g.fillRect(mx|0, my|0, 1, 1);
  }
}

function drawPlatform(g, p, groundY){
  /* a solid floating ledge: real thickness, lit top, dark lip, short pegs */
  var th = 4;                                  /* slab thickness under the walk surface */
  /* short pegs: they stop well above the ground so this reads as a ledge, not a gate */
  g.fillStyle = '#141220';
  g.fillRect(p.x + 8,  p.y + p.h + th, 7, 8);
  g.fillRect(p.x + p.w - 15, p.y + p.h + th, 7, 8);
  g.fillStyle = '#4a3220';
  g.fillRect(p.x + 9,  p.y + p.h + th, 5, 7);
  g.fillRect(p.x + p.w - 14, p.y + p.h + th, 5, 7);
  g.fillStyle = '#2a1a0e';
  g.fillRect(p.x + 9,  p.y + p.h + th + 6, 5, 1);
  g.fillRect(p.x + p.w - 14, p.y + p.h + th + 6, 5, 1);

  /* keyline around the whole slab */
  g.fillStyle = '#141220';
  g.fillRect(p.x - 1, p.y - 1, p.w + 2, p.h + th + 1);
  /* underside thickness */
  g.fillStyle = '#3a2718'; g.fillRect(p.x, p.y + p.h, p.w, th);
  g.fillStyle = '#241708'; g.fillRect(p.x, p.y + p.h + th - 1, p.w, 1);
  /* body */
  g.fillStyle = '#6b4a2b'; g.fillRect(p.x, p.y, p.w, p.h);
  /* lit top edge: two bright lines so the walk surface catches light */
  g.fillStyle = '#8a6238'; g.fillRect(p.x, p.y, p.w, 3);
  g.fillStyle = '#c79a5e'; g.fillRect(p.x, p.y, p.w, 1);
  g.fillStyle = '#a67c4a'; g.fillRect(p.x, p.y + 1, p.w, 1);
  /* front lip: darker band at the bottom of the walk face */
  g.fillStyle = '#452e18'; g.fillRect(p.x, p.y + p.h - 2, p.w, 2);
  /* plank seams */
  for (var i = 0; i < p.w; i += 13){
    g.fillStyle = '#573a20'; g.fillRect(p.x + i, p.y + 3, 1, p.h - 4);
  }
  /* end caps */
  g.fillStyle = '#33200f';
  g.fillRect(p.x, p.y + 3, 1, p.h - 3); g.fillRect(p.x + p.w - 1, p.y + 3, 1, p.h - 3);
}

function drawRuin(g, d){
  var x = d.x, y = d.y;
  if (d.t === 'wall'){
    /* broken stone wall: courses of blocks, jagged top, keyline */
    var rows = [[0, 30, 6], [0, 30, 6], [0, 18, 6], [0, 22, 6], [6, 14, 6]];
    for (var r = 0; r < rows.length; r++){
      var oy = y - (r + 1) * 6;
      var bx = x + rows[r][0], bw = rows[r][1];
      g.fillStyle = '#141220'; g.fillRect(bx - 1, oy - 1, bw + 2, 8);
      g.fillStyle = '#4a4652'; g.fillRect(bx, oy, bw, 6);
      g.fillStyle = '#6b6676'; g.fillRect(bx, oy, bw, 1);
      g.fillStyle = '#2a2630'; g.fillRect(bx, oy + 5, bw, 1);
      for (var s2 = bx + 9; s2 < bx + bw; s2 += 11){
        g.fillStyle = '#141220'; g.fillRect(s2, oy, 1, 6);
      }
    }
    /* moss on the stumps */
    g.fillStyle = '#3f6b2c';
    g.fillRect(x + 1, y - 31, 26, 2);
    g.fillRect(x + 2, y - 33, 7, 2);
  } else if (d.t === 'roof'){
    /* collapsed roof: a fallen beam on a rubble pile */
    g.fillStyle = '#141220';
    g.fillRect(x - 2, y - 5, 34, 6);
    g.fillStyle = '#3a2718'; g.fillRect(x - 1, y - 4, 32, 4);
    g.fillStyle = '#573a20'; g.fillRect(x - 1, y - 4, 32, 1);
    for (var i = 0; i < 5; i++){
      var rx = x + 2 + i * 6, rh = 4 + (i % 3) * 3;
      g.fillStyle = '#141220'; g.fillRect(rx - 1, y - rh - 1, 7, rh + 1);
      g.fillStyle = '#4a4652'; g.fillRect(rx, y - rh, 5, rh);
      g.fillStyle = '#6b6676'; g.fillRect(rx, y - rh, 5, 1);
    }
    /* the beam itself, leaning */
    g.save();
    g.translate(x + 22, y - 4);
    g.rotate(-0.5);
    g.fillStyle = '#141220'; g.fillRect(-2, -20, 5, 22);
    g.fillStyle = '#5a3d22'; g.fillRect(-1, -20, 3, 21);
    g.fillStyle = '#7a5227'; g.fillRect(-1, -20, 1, 21);
    g.restore();
  }
}

function drawGate(g, gt){
  var x = gt.x, y = gt.y, w = gt.w, h = gt.h;
  var off = Math.round(gt.openT * (h + 6));
  /* dark interior first, so the gaps between the bars read as openings */
  g.fillStyle = '#0b0810';
  g.fillRect(x, y - h, w, h);
  g.save();
  g.beginPath(); g.rect(x, y - h, w, h); g.clip();
  /* portcullis: five bars with real gaps, steel well clear of the stone */
  for (var bx = x + 3; bx < x + w - 3; bx += 7){
    g.fillStyle = '#8a94a6'; g.fillRect(bx, y - h - off, 3, h);
    g.fillStyle = '#c2cad8'; g.fillRect(bx, y - h - off, 1, h);
    g.fillStyle = '#5a6474'; g.fillRect(bx + 2, y - h - off, 1, h);
  }
  g.fillStyle = '#7d8798'; g.fillRect(x + 1, y - h + 26 - off, w - 2, 5);
  g.fillStyle = '#b0b9c8'; g.fillRect(x + 1, y - h + 26 - off, w - 2, 1);
  g.fillStyle = '#7d8798'; g.fillRect(x + 1, y - 24 - off, w - 2, 5);
  g.fillStyle = '#b0b9c8'; g.fillRect(x + 1, y - 24 - off, w - 2, 1);
  /* spikes on the bottom rail */
  g.fillStyle = '#8a94a6';
  for (var sp = x + 3; sp < x + w - 3; sp += 7){
    g.fillRect(sp, y - off, 3, 4);
    g.fillRect(sp + 1, y + 4 - off, 1, 3);
  }
  g.restore();
  /* gatehouse: heavy pillars and a stepped arch, clearly a built frame */
  g.fillStyle = '#141220';
  g.fillRect(x - 13, y - h - 16, 13, h + 16);
  g.fillRect(x + w, y - h - 16, 13, h + 16);
  g.fillRect(x - 13, y - h - 22, w + 26, 22);
  g.fillStyle = '#4a4652';
  g.fillRect(x - 12, y - h - 15, 11, h + 15);
  g.fillRect(x + w + 1, y - h - 15, 11, h + 15);
  g.fillStyle = '#6b6676';
  g.fillRect(x - 12, y - h - 15, 3, h + 15);
  g.fillRect(x + w + 1, y - h - 15, 3, h + 15);
  g.fillStyle = '#2a2630';
  g.fillRect(x - 4, y - h - 15, 3, h + 15);
  g.fillRect(x + w + 1, y - h - 15, 3, h + 15);
  /* arch: three steps over the opening */
  g.fillStyle = '#4a4652';
  g.fillRect(x - 12, y - h - 21, w + 24, 20);
  g.fillStyle = '#6b6676'; g.fillRect(x - 12, y - h - 21, w + 24, 2);
  g.fillStyle = '#2a2630'; g.fillRect(x - 12, y - h - 3, w + 24, 2);
  g.fillStyle = '#3a3642';
  g.fillRect(x - 6, y - h - 8, w + 12, 8);
  g.fillRect(x - 2, y - h - 13, w + 4, 6);
  /* keystone */
  g.fillStyle = '#6b6676'; g.fillRect(x + w/2 - 3, y - h - 21, 6, 9);
  g.fillStyle = '#8a8496'; g.fillRect(x + w/2 - 3, y - h - 21, 6, 1);
  /* moss at the foot of each pillar */
  g.fillStyle = '#3f6b2c';
  g.fillRect(x - 12, y - 4, 11, 4); g.fillRect(x + w + 1, y - 4, 11, 4);
}

function drawLever(g, gt, t){
  var x = gt.leverX, y = gt.leverY;
  /* plinth: reads as a mechanism, not a crate */
  g.fillStyle = '#141220'; g.fillRect(x - 12, y - 11, 24, 11);
  g.fillStyle = '#4a4652'; g.fillRect(x - 11, y - 10, 22, 10);
  g.fillStyle = '#6b6676'; g.fillRect(x - 11, y - 10, 22, 2);
  g.fillStyle = '#2a2630'; g.fillRect(x - 11, y - 2, 22, 2);
  g.fillStyle = '#8a94a6'; g.fillRect(x - 4, y - 12, 8, 2);
  /* arm, thrown right once the gate is open */
  var ang = gt.open ? 0.95 : -0.95;
  var ax = Math.round(Math.sin(ang) * 22), ay = Math.round(Math.cos(ang) * 22);
  g.strokeStyle = '#141220'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x + ax, y - 11 - ay); g.stroke();
  g.strokeStyle = '#8a94a6'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x + ax, y - 11 - ay); g.stroke();
  /* handle */
  var hx2 = x + ax, hy2 = y - 11 - ay;
  g.fillStyle = '#141220'; g.fillRect(hx2 - 6, hy2 - 6, 12, 12);
  g.fillStyle = gt.open ? '#5fbf5a' : '#e8b64c'; g.fillRect(hx2 - 5, hy2 - 5, 10, 10);
  g.fillStyle = gt.open ? '#9fe89a' : '#ffe9a8'; g.fillRect(hx2 - 5, hy2 - 5, 10, 3);
  /* glow and a bobbing marker so it can be found from the ground */
  if (!gt.open){
    var pulse = 0.30 + 0.22*Math.sin(t*3);
    var gl = g.createRadialGradient(hx2, hy2, 2, hx2, hy2, 30);
    gl.addColorStop(0, 'rgba(255,214,110,' + pulse.toFixed(2) + ')');
    gl.addColorStop(1, 'rgba(255,214,110,0)');
    g.fillStyle = gl;
    g.fillRect(hx2 - 30, hy2 - 30, 60, 60);
    var bob = Math.round(Math.sin(t*2.4) * 4);
    var my = hy2 - 34 + bob;
    g.fillStyle = 'rgba(20,16,26,.55)';
    g.fillRect(hx2 - 7, my - 7, 14, 14);
    g.fillStyle = '#ffd66e';
    g.beginPath(); g.moveTo(hx2, my - 6); g.lineTo(hx2 + 6, my); g.lineTo(hx2, my + 6); g.lineTo(hx2 - 6, my); g.closePath(); g.fill();
    g.fillStyle = '#fff4c8';
    g.fillRect(hx2 - 2, my - 4, 3, 3);
  }
}

function drawChest(g, c, t){
  var open = c.opened;
  var y = c.y;
  if (open) {
    P(g,c.x-9,y-7,18,7,'#5a3a18');
    P(g,c.x-9,y-9,18,3,'#7a5227');
    P(g,c.x-2,y-9,4,3,PAL.gold);
  } else {
    P(g,c.x-9,y-11,18,11,'#7a5227');
    P(g,c.x-9,y-11,18,3,'#9c6d36');
    P(g,c.x-9,y-4,18,2,'#5a3a18');
    P(g,c.x-2,y-8,4,5,PAL.gold);
    P(g,c.x-1,y-7,2,2,'#fff0b8');
  }
  var gl = 0.25 + 0.2*Math.sin(t*3);
  if (!open) { g.fillStyle = 'rgba(255,220,120,'+gl.toFixed(2)+')'; g.fillRect(c.x-9,y-11,18,1); }
}

function drawPickup(g, d, t){
  var yy = d.y + Math.sin(t*6 + d.seed)*2;
  if (d.kind === 'gold') { P(g,d.x-4,yy-4,8,7,PAL.gold); P(g,d.x-3,yy-3,3,2,'#fff3c4'); P(g,d.x-4,yy+3,8,1,'#a97b1e'); }
  else if (d.kind === 'wood') { P(g,d.x-5,yy-3,10,6,'#8a5a2b'); P(g,d.x-5,yy-3,10,1,'#a9743c'); P(g,d.x-5,yy+2,10,1,'#6b431e'); }
  else if (d.kind === 'iron') { P(g,d.x-5,yy-3,10,6,'#9aa4b0'); P(g,d.x-4,yy-4,8,1,'#c3ccd6'); P(g,d.x-5,yy+2,10,1,'#6d7885'); }
  else if (d.kind === 'potion') { P(g,d.x-3,yy-5,6,4,'#3fa04a'); P(g,d.x-2,yy-6,4,1,'#c9d6df'); }
  else { P(g,d.x-4,yy-4,8,8,'#9a5fc0'); P(g,d.x-2,yy-3,3,3,'#d9b0f4'); }
}

/* ---------------- village scene ---------------- */
function drawVillageScene(g, w, h){
  var grd = g.createLinearGradient(0,0,0,h);
  grd.addColorStop(0,'#1a1230'); grd.addColorStop(0.5,'#3a1e34'); grd.addColorStop(1,'#20140f');
  g.fillStyle = grd; g.fillRect(0,0,w,h);
  g.fillStyle = 'rgba(255,235,190,.9)'; g.beginPath(); g.arc(w-58, 26, 11, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,235,190,.10)'; g.beginPath(); g.arc(w-58, 26, 22, 0, 7); g.fill();
  g.fillStyle = '#241a3a';
  g.beginPath(); g.moveTo(0, h*0.66);
  for (var i=0;i<=10;i++){ g.lineTo(i*w/10, h*0.66 - Math.sin(i*1.3)*12 - 4); }
  g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill();
  g.fillStyle = '#2e2018'; g.fillRect(0, h*0.78, w, h*0.22);
  g.fillStyle = '#3f6a33'; g.fillRect(0, h*0.78, w, 4);
  var spots = [
    { id:'castle',   x:w*0.5,  s:1.15 },
    { id:'sawmill',  x:w*0.16, s:0.9 },
    { id:'mine',     x:w*0.84, s:0.9 },
    { id:'barracks', x:w*0.32, s:0.85 },
    { id:'forge',    x:w*0.68, s:0.85 }
  ];
  for (var s=0;s<spots.length;s++){
    var sp = spots[s];
    var lv = S.buildings[sp.id] || 0;
    var timer = S.buildTimers[sp.id];
    drawBuilding(g, sp.id, sp.x, h*0.8, sp.s, lv, !!timer);
  }
  for (var k=0;k<6;k++){
    var tx = 30 + k*(w-60)/5;
    g.fillStyle = '#4a3520'; g.fillRect(tx-1, h*0.78-14, 2, 14);
    var fl = 2 + Math.sin(Date.now()/180 + k)*1.2;
    g.fillStyle = '#ffb347'; g.beginPath(); g.arc(tx, h*0.78-16, 3+fl*0.3, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,180,80,.16)'; g.beginPath(); g.arc(tx, h*0.78-16, 12, 0, 7); g.fill();
  }
}

function drawBuilding(g, id, cx, baseY, scale, lv, building){
  g.save();
  g.translate(cx, baseY);
  g.scale(scale, scale);
  if (lv <= 0 && !building) {
    g.fillStyle = '#2a1d14'; g.fillRect(-22,-6,44,6);
    g.fillStyle = '#3a2a1a';
    for (var i=0;i<5;i++){ g.fillRect(-20+i*9, -10 - (hash(i+id.length)*6|0), 5, 5); }
    g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(-22,-6,44,1);
    g.restore(); return;
  }
  var H = 22 + lv*7;
  if (id === 'castle'){
    g.fillStyle = '#6f7280'; g.fillRect(-26, -H, 52, H);
    g.fillStyle = '#8d8f9c'; g.fillRect(-26, -H, 52, 4);
    g.fillStyle = '#6f7280';
    g.fillRect(-32,-H-8,10,10); g.fillRect(-5,-H-14,10,16); g.fillRect(22,-H-8,10,10);
    g.fillStyle = '#8d8f9c';
    g.fillRect(-32,-H-10,10,3); g.fillRect(-5,-H-16,10,3); g.fillRect(22,-H-10,10,3);
    g.fillStyle = '#3a2a1a'; g.fillRect(-6,-14,12,14);
    g.fillStyle = '#e8b64c'; g.fillRect(-2,-H-14,4,4);
    for (var wq=0; wq<3; wq++){ g.fillStyle='#ffd97a'; g.fillRect(-20+wq*14, -H+8, 4, 5); }
  } else if (id === 'sawmill'){
    g.fillStyle = '#7a5227'; g.fillRect(-20,-H,40,H);
    g.fillStyle = '#9c6d36'; g.fillRect(-20,-H,40,3);
    g.fillStyle = '#5a3a18'; g.beginPath(); g.moveTo(-24,-H); g.lineTo(0,-H-14); g.lineTo(24,-H); g.closePath(); g.fill();
    g.fillStyle = '#c8b58a'; g.beginPath(); g.arc(0,-H+10, 8, 0, 7); g.fill();
    g.strokeStyle = '#5a3a18'; g.lineWidth = 1;
    for (var b=0;b<4;b++){ g.beginPath(); g.moveTo(0,-H+10); g.lineTo(Math.cos(b*1.57)*7, -H+10+Math.sin(b*1.57)*7); g.stroke(); }
  } else if (id === 'mine'){
    g.fillStyle = '#5b5248'; g.beginPath(); g.moveTo(-28,0); g.lineTo(-6,-H-6); g.lineTo(10,-H+4); g.lineTo(28,0); g.closePath(); g.fill();
    g.fillStyle = '#1a1410'; g.beginPath(); g.arc(0,-10, 11, Math.PI, 0); g.fill(); g.fillRect(-11,-10,22,10);
    g.fillStyle = '#8a6a3a'; g.fillRect(-13,-24,3,14); g.fillRect(10,-24,3,14); g.fillRect(-13,-25,26,3);
    g.fillStyle = '#c8a13a'; g.fillRect(-4,-8,3,3); g.fillRect(4,-6,2,2);
  } else if (id === 'barracks'){
    g.fillStyle = '#6e4a28'; g.fillRect(-24,-H,48,H);
    g.fillStyle = '#8d6438'; g.fillRect(-24,-H,48,3);
    g.fillStyle = '#8a3a2a'; g.beginPath(); g.moveTo(-26,-H); g.lineTo(0,-H-12); g.lineTo(26,-H); g.closePath(); g.fill();
    g.fillStyle = '#3a2512'; g.fillRect(-6,-14,12,14);
    g.fillStyle = '#e8b64c'; g.fillRect(-16,-H+8,4,4); g.fillRect(12,-H+8,4,4);
    g.fillStyle = '#6d7885'; g.fillRect(-20,-H+16,3,10); g.fillRect(17,-H+16,3,10);
  } else if (id === 'forge'){
    g.fillStyle = '#5a4a40'; g.fillRect(-22,-H,44,H);
    g.fillStyle = '#7a685c'; g.fillRect(-22,-H,44,3);
    g.fillStyle = '#3a2c24'; g.beginPath(); g.moveTo(-24,-H); g.lineTo(0,-H-11); g.lineTo(24,-H); g.closePath(); g.fill();
    g.fillStyle = '#8a2a1a'; g.fillRect(-9,-H+8,18,12);
    g.fillStyle = '#e2622a'; g.fillRect(-6,-H+10,12,8);
    g.fillStyle = '#ffb347'; g.fillRect(-3,-H+12,6,4);
    g.fillStyle = '#2a2018'; g.fillRect(10,-H-6,6,12);
  }
  for (var p=0;p<lv;p++){
    g.fillStyle = '#e8b64c'; g.fillRect(-lv*3 + p*6, 2, 4, 3);
  }
  if (building){
    g.fillStyle = 'rgba(255,220,120,.25)';
    g.fillRect(-28,-H-20,56,3);
  }
  g.restore();
}

/* ---------------- harvestable resource nodes ---------------- */
function drawNode(g, n, t){
  var sh = n.shake > 0 ? Math.sin(n.shake*60)*2 : 0;
  g.save();
  g.translate(Math.round(n.x + sh), Math.round(n.y));
  if (n.t === 'tree') {
    if (n.done) {
      g.fillStyle = 'rgba(0,0,0,.44)'; g.beginPath(); g.ellipse(0,1,10,3,0,0,7); g.fill();
      drawProp(g, 'stump', STUMP_MAP, 0, 0, 2);
      g.restore(); return;
    }
    g.fillStyle = 'rgba(0,0,0,.46)';
    g.beginPath(); g.ellipse(0,1,14,3.5,0,0,7); g.fill();
    g.fillStyle = 'rgba(0,0,0,.30)';
    g.beginPath(); g.ellipse(0,1,19,6,0,0,7); g.fill();
    drawProp(g, 'tree', TREE_MAP, 0, 0, 2);
    var dmg = 3 - n.hp;
    if (dmg > 0) {
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.fillRect(-6,-46,2,7); g.fillRect(2,-36,2,6); g.fillRect(-2,-26,2,5);
    }
  } else {
    if (n.done) {
      g.fillStyle = 'rgba(0,0,0,.44)'; g.beginPath(); g.ellipse(0,1,11,3,0,0,7); g.fill();
      drawProp(g, 'rubble', RUBBLE_MAP, 0, 0, 2);
      g.restore(); return;
    }
    g.fillStyle = 'rgba(0,0,0,.46)';
    g.beginPath(); g.ellipse(0,1,13,3.5,0,0,7); g.fill();
    g.fillStyle = 'rgba(0,0,0,.30)';
    g.beginPath(); g.ellipse(0,1,17,5.5,0,0,7); g.fill();
    drawProp(g, 'rock', ROCK_MAP, 0, 0, 2);
    var dmg2 = 3 - n.hp;
    if (dmg2 > 0) { g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(-3,-14,1,6); g.fillRect(2,-9,1,4); }
  }
  g.restore();
}
