/* =========================================================
   World: level, player, enemies, boss, physics, combat, render
   ========================================================= */

var LEVELS = {
  1: {
    name: 'القرية المحطمة',
    w: 2760,
    solids: [
      { x:-40,  y:186, w:590,  h:90 },
      { x:592,  y:186, w:452,  h:90 },
      { x:1086, y:186, w:344,  h:90 },
      { x:1550, y:186, w:542,  h:90 },
      { x:2092, y:186, w:664,  h:90 }
    ],
    plats: [
      { x:300,  y:134, w:80, h:10 },
      { x:690,  y:124, w:72, h:10 },
      { x:940,  y:92,  w:84, h:10 },
      { x:1240, y:124, w:92, h:10 },
      { x:1700, y:114, w:80, h:10 },
      { x:1960, y:144, w:72, h:10 }
    ],
    chests: [
      { x:344,  y:134, loot:{ gold:40, wood:15 } },
      { x:1276, y:124, loot:{ gold:30, iron:8 } },
      { x:2000, y:144, loot:{ gold:60, potion:1, wood:12 } }
    ],
    spawns: [
      { t:'skeleton', x:740 },
      { t:'goblin',   x:1160 },
      { t:'wolf',     x:1300 },
      { t:'skeleton', x:1680 },
      { t:'brute',    x:1800 },
      { t:'thrower',  x:1900 },
      { t:'goblin',   x:1900 },
      { t:'skeleton', x:726,  y:124 },
      { t:'goblin',   x:1286, y:124 }
    ],
    gate: { x:1372, y:186, w:44, h:132, leverX:982, leverY:92 },
    block: { x:1862, bruteX:1800, y:186 },
    decor: [
      { t:'wall', x:150 }, { t:'roof', x:240 }, { t:'wall', x:470 },
      { t:'roof', x:640 }, { t:'wall', x:860 }, { t:'roof', x:1180 },
      { t:'wall', x:1290 }, { t:'roof', x:1700 }, { t:'wall', x:1850 }
    ],
    nodes: [
      { t:'tree', x:210 }, { t:'tree', x:430 }, { t:'tree', x:505 },
      { t:'rock', x:660 }, { t:'tree', x:760 }, { t:'rock', x:900 },
      { t:'tree', x:1010 }, { t:'rock', x:1200 }, { t:'tree', x:1300 },
      { t:'tree', x:1600 }, { t:'rock', x:1620 }, { t:'tree', x:1750 },
      { t:'tree', x:1880 }, { t:'rock', x:2020 }, { t:'tree', x:2110 }
    ],
    startX: 140,
    bossX: 2560,
    arenaX: 2250
  }
};

var WORLD = {
  active: false,
  level: null,
  lv: null,
  player: null,
  enemies: [],
  chests: [],
  nodes: [],
  drops: [],
  parts: [],
  floats: [],
  shots: [],
  shocks: [],
  block: null,
  boss: null,
  cam: { x: 0, y: 0 },
  inBoss: false,
  bossDead: false,
  camLock: -1,
  time: 0,
  killsThisRun: 0,
  swingId: 0,
  shake: 0,
  lastSafe: { x: 60, y: 214 },
  gate: null
};

/* ---------- derived stats ---------- */
function playerMaxHp(){
  var b = S.buildings.barracks || 0;
  var c = S.buildings.castle || 0;
  return 100 + (S.player.level-1)*15 + b*15 + c*12;
}
function playerAtk(){
  var w = S.equip.weapon && ITEMS[S.equip.weapon] ? ITEMS[S.equip.weapon].atk : 0;
  var b = S.buildings.barracks || 0;
  var f = S.buildings.forge || 0;
  return 12 + (S.player.level-1)*2 + w + b*4 + f*5;
}
function playerDef(){
  var a = S.equip.armor && ITEMS[S.equip.armor] ? ITEMS[S.equip.armor].def : 0;
  return 2 + a;
}
function syncStats(){
  S.player.maxHp = playerMaxHp();
  S.player.atk = playerAtk();
  S.player.def = playerDef();
  if (S.player.hp > S.player.maxHp) S.player.hp = S.player.maxHp;
}
function xpNext(lv){ return 60 + (lv-1)*70; }

function gainXp(n){
  S.player.xp += n;
  var up = 0;
  while (S.player.xp >= xpNext(S.player.level)) {
    S.player.xp -= xpNext(S.player.level);
    S.player.level++;
    up++;
  }
  if (up > 0) {
    syncStats();
    S.player.hp = S.player.maxHp;
    sfx('level'); vibrate(60);
    toast('ارتفع مستواك إلى ' + ar(S.player.level) + '!');
    if (WORLD.player) WORLD.player.hp = S.player.hp;
  }
}

/* ---------- region lifecycle ---------- */
function startRegion(regionId){
  var data = LEVELS[regionId] || LEVELS[1];
  WORLD.level = data;
  WORLD.lv = JSON.parse(JSON.stringify({ w:data.w, solids:data.solids, plats:data.plats }));
  WORLD.enemies = []; WORLD.chests = []; WORLD.nodes = []; WORLD.drops = []; WORLD.parts = []; WORLD.floats = []; WORLD.shots = [];
  WORLD.boss = null; WORLD.inBoss = false; WORLD.bossDead = false; WORLD.camLock = -1;
  WORLD.shocks.length = 0;
  WORLD.block = data.block ? { x: data.block.x, y: data.block.y, active: true, fall: 0 } : null;
  WORLD.killsThisRun = 0; WORLD.time = 0; WORLD.shake = 0;

  syncStats();
  if (S.player.hp <= 0) S.player.hp = S.player.maxHp;
  WORLD.player = {
    x: data.startX, y: data.solids[0].y, vx:0, vy:0, w:12, h:26,
    facing: 1, onGround: true, anim:'idle', t:0,
    hp: S.player.hp, maxHp: S.player.maxHp,
    atkT: 0, atkCd: 0, atkPhase: 0, combo: 0, comboT: 0, hitIds: {}, animProg: 0,
    blocking: false, blockT: 0,
    dodgeT: 0, dodgeCd: 0,
    invuln: 0, hurtT: 0, dead: false, deadT: 0,
    coyote: 0, jumpBuf: 0, jumpHeld: false
  };
  WORLD.lastSafe = { x: data.startX, y: data.solids[0].y };

  data.spawns.forEach(function(sp){
    WORLD.enemies.push(makeEnemy(sp.t, sp.x, sp.y));
  });
  WORLD.decor = (data.decor || []).map(function(d){
    return { t:d.t, x:d.x, y:data.solids[0].y };
  });
  WORLD.gate = null;
  if (data.gate){
    WORLD.gate = { x:data.gate.x, y:data.gate.y, w:data.gate.w, h:data.gate.h,
      leverX:data.gate.leverX, leverY:data.gate.leverY, open:false, openT:0, hintT:0 };
  }
  (data.nodes || []).forEach(function(n){
    var gy = data.solids[0].y;
    for (var i=0;i<data.solids.length;i++){ var so = data.solids[i]; if (n.x >= so.x && n.x <= so.x+so.w) { gy = so.y; break; } }
    WORLD.nodes.push({ t:n.t, x:n.x, y:gy, hp: n.t === 'tree' ? 3 : 3, max:3, shake:0, done:false, hitBy:-1 });
  });
  data.chests.forEach(function(c){
    WORLD.chests.push({ x:c.x, y:c.y, opened:false, loot:c.loot });
  });
  VW = Math.round(VIEW_W / ZOOM); VH = Math.round(VIEW_H / ZOOM);
  WORLD.cam.x = clamp(WORLD.player.x - VW/2, 0, data.w - VW);
  WORLD.active = true;
  updateHUD();
}

function makeEnemy(type, x, y){
  var base = {
    skeleton: { hp:72, atk:10, speed:34, w:14, h:28, xp:28, gold:15, wood:3 },
    goblin:   { hp:54, atk:8,  speed:58, w:14, h:24, xp:22, gold:11, wood:4 },
    wolf:     { hp:64, atk:12, speed:44, w:34, h:24, xp:26, gold:17, wood:3 },
    brute:    { hp:78, atk:11, speed:26, w:20, h:32, xp:44, gold:26, wood:5 },
    thrower:  { hp:58, atk:11, speed:26, w:14, h:24, xp:32, gold:19, wood:3 }
  }[type];
  var look = type === 'brute' ? 'skeleton' : (type === 'thrower' ? 'goblin' : type);
  var ground = null;
  if (y != null){
    for (var i2=0;i2<WORLD.level.plats.length;i2++){
      var pl0 = WORLD.level.plats[i2];
      if (x >= pl0.x && x <= pl0.x + pl0.w && Math.abs(pl0.y - y) < 2){ ground = pl0; break; }
    }
  }
  if (!ground){
    for (var i=0;i<WORLD.level.solids.length;i++){
      var s = WORLD.level.solids[i];
      if (x >= s.x && x <= s.x + s.w) { ground = s; break; }
    }
  }
  if (!ground) ground = WORLD.level.solids[0];
  return {
    type: type, x: x, y: ground.y, vx:0, vy:0,
    w: base.w, h: base.h,
    look: look,
    hp: base.hp, maxHp: base.hp, atk: base.atk, speed: base.speed,
    xp: base.xp, gold: base.gold, wood: base.wood,
    facing: -1, anim:'walk', t: Math.random()*10,
    state:'patrol', cd: rnd(0.4,1.4), atkPhase: 0, hitBy: -1,
    hurtT: 0, dead: false, deadT: 0,
    ground: ground, homeX: x, aggro: false, chargeT: 0
  };
}

function makeBoss(x){
  var s = WORLD.level.solids[WORLD.level.solids.length-1];
  return {
    type:'boss', x:x, y:s.y, vx:0, vy:0, w:46, h:94, animProg:0,
    hp: 520, maxHp: 520, atk: 17,
    facing:-1, anim:'idle', t:0,
    state:'idle', stateT:0, atkPhase:0, hurtT:0, dead:false, deadT:0,
    phase:1, summoned:false, hitBy:-1, cd: 1.6
  };
}

/* ---------- helpers ---------- */
function solidsAt(x){
  var out = [];
  for (var i=0;i<WORLD.level.solids.length;i++){
    var s = WORLD.level.solids[i];
    if (x >= s.x - 6 && x <= s.x + s.w + 6) out.push(s);
  }
  return out;
}
function groundUnder(x, y){
  var best = null;
  var arr = WORLD.level.solids.concat(WORLD.level.plats);
  for (var i=0;i<arr.length;i++){
    var s = arr[i];
    if (x >= s.x && x <= s.x + s.w && s.y >= y - 2) {
      if (!best || s.y < best.y) best = s;
    }
  }
  return best;
}
function addParts(x, y, color, n, spd){
  for (var i=0;i<n;i++){
    WORLD.parts.push({ x:x, y:y, vx:rnd(-1,1)*(spd||60), vy:rnd(-1,0.2)*(spd||60),
      life: rnd(0.25,0.6), max:0.6, color: color, size: rndi(1,3) });
  }
}
function addFloat(x, y, text, color){
  WORLD.floats.push({ x:x, y:y, text:text, color:color||'#fff0b8', t:0, life:0.85 });
}

/* ---------- player ---------- */
function updatePlayer(dt){
  var p = WORLD.player;
  if (!p) return;

  if (p.dead) {
    p.deadT += dt;
    p.anim = 'dead';
    p.animProg = clamp(p.deadT / 0.8, 0, 1);
    if (p.deadT > 1.1 && !WORLD.deathShown) {
      WORLD.deathShown = true;
      onPlayerDeath();
    }
    return;
  }

  p.t += dt;
  if (p.invuln > 0) p.invuln -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;
  if (p.atkT > 0) { p.atkT -= dt; p.atkPhase = 1 - p.atkT / 0.26; }
  if (p.atkCd > 0) p.atkCd -= dt;
  if (p.comboT > 0) { p.comboT -= dt; if (p.comboT <= 0) p.combo = 0; }
  if (p.dodgeCd > 0) p.dodgeCd -= dt;

  /* dodge */
  if (IN.dodgeQ && p.dodgeCd <= 0 && p.dodgeT <= 0 && !p.blocking) {
    IN.dodgeQ = false;
    p.dodgeT = 0.26; p.dodgeCd = 0.72; p.invuln = Math.max(p.invuln, 0.3);
    p.vx = p.facing * 260;
    sfx('dodge'); addParts(p.x, p.y-14, '#8a9ab0', 6, 40);
  }
  if (p.dodgeT > 0) {
    p.dodgeT -= dt;
    p.vx *= 0.90;
    p.anim = 'dodge';
    p.x += p.vx * dt;
    collidePlayerX(p);
    p.x = clamp(p.x, 8, WORLD.level.w - 8);
    return;
  }

  /* block */
  p.blocking = IN.block && p.onGround && p.atkT <= 0;
  p.anim = p.blocking ? 'block' : p.anim;

  /* horizontal */
  var move = 0;
  if (IN.left) move -= 1;
  if (IN.right) move += 1;
  var speed = p.blocking ? 46 : 118;
  if (move !== 0) {
    p.facing = move;
    p.vx = move * speed;
    if (!p.blocking) p.anim = 'walk';
  } else {
    p.vx *= Math.pow(0.0016, dt);
    if (p.onGround && p.atkT <= 0 && !p.blocking) p.anim = 'idle';
  }

  /* jump */
  if (IN.jumpQ) { IN.jumpQ = false; p.jumpBuf = 0.12; }
  if (p.jumpBuf > 0) p.jumpBuf -= dt;
  if (p.onGround) p.coyote = 0.1; else if (p.coyote > 0) p.coyote -= dt;
  if (p.jumpBuf > 0 && p.coyote > 0 && !p.blocking) {
    p.vy = -268; p.onGround = false; p.coyote = 0; p.jumpBuf = 0;
    p.anim = 'jump'; sfx('jump');
  }

  /* attack */
  if (IN.atkQ) {
    IN.atkQ = false;
    if (p.atkT <= 0 && p.atkCd <= 0 && !p.blocking) {
      p.combo = (p.comboT > 0) ? (p.combo % 3) + 1 : 1;
      p.comboT = 0.62;
      p.atkT = 0.26; p.atkCd = 0.36; p.atkPhase = 0;
      WORLD.swingId++;
      p.hitIds = {};
      sfx('swing');
    }
  }

  /* gravity — a held jump rises under half gravity, a tap gets a short hop.
     Full hold apex: 268^2 / (2*330) = 108 units. Tap apex: 268^2 / 1280 = 56. */
  var gr = (p.vy < 0 && IN.jumpDown) ? 330 : 640;
  p.vy += gr * dt;
  if (p.vy > 640) p.vy = 640;

  /* integrate */
  p.x += p.vx * dt;
  collidePlayerX(p);
  var prevY = p.y;
  p.y += p.vy * dt;
  p.onGround = false;

  /* ground */
  var arr = WORLD.level.solids.concat(WORLD.level.plats);
  for (var i=0;i<arr.length;i++){
    var s = arr[i];
    if (p.vy >= 0 && prevY <= s.y + 1 && p.y >= s.y && p.x + 6 > s.x && p.x - 6 < s.x + s.w) {
      p.y = s.y; p.vy = 0; p.onGround = true;
      if (p.anim === 'jump' || p.anim === 'fall') p.anim = 'idle';
    }
  }
  if (p.onGround && !p.blocking && p.atkT <= 0 && Math.abs(p.vx) < 6) p.anim = 'idle';
  if (p.onGround && Math.abs(p.vx) > 6 && p.atkT <= 0 && !p.blocking) p.anim = 'walk';
  if (!p.onGround) { p.anim = p.vy < 0 ? 'jump' : 'fall'; }

  /* attack overrides anim */
  if (p.atkT > 0) p.anim = 'attack';

  /* bounds */
  p.x = clamp(p.x, 8, WORLD.level.w - 8);

  /* gate: opened only from the lever on the highest platform */
  var gt = WORLD.gate;
  if (gt){
    if (gt.open && gt.openT < 1) gt.openT = Math.min(1, gt.openT + dt*2.2);
    if (gt.hintT > 0) gt.hintT -= dt;
    if (!gt.open && Math.abs(p.x - gt.leverX) < 22 && Math.abs(p.y - gt.leverY) < 6){
      gt.open = true;
      sfx('chest');
      addFloat(gt.leverX, gt.leverY - 26, 'البوابة اتفتحت', '#ffd97a');
      toast('البوابة اتفتحت — الطريق للبوس بقى مفتوح');
      checkQuests();
    }
    if (!gt.open && gt.hintT <= 0 && Math.abs(p.x - gt.x) < 34 && p.onGround){
      toast('البوابة مقفولة — اسحب الرافعة فوق أعلى منصة');
      gt.hintT = 7;
    }
  }

  /* pit */
  if (p.y > 330) {
    hurtPlayer(14, 0);
    p.x = WORLD.lastSafe.x; p.y = WORLD.lastSafe.y - 1; p.vy = 0; p.vx = 0;
    p.invuln = 1.0;
  }
  if (p.onGround && p.y < 300){
    /* only remember a spot that is really on solid ground, at least 6 units in
       from every edge: a respawn point on a pit lip respawns you into the pit */
    for (var si = 0; si < WORLD.level.solids.length; si++){
      var sg = WORLD.level.solids[si];
      if (p.x >= sg.x + 6 && p.x <= sg.x + sg.w - 6 && Math.abs(p.y - sg.y) < 2){
        WORLD.lastSafe = { x: p.x, y: p.y };
        break;
      }
    }
  }

  /* animation progress for the sprite atlas */
  if (p.atkT > 0) p.animProg = p.atkPhase;
  else if (p.dodgeT > 0) p.animProg = clamp(1 - p.dodgeT/0.26, 0, 1);
  else if (p.hurtT > 0) p.animProg = clamp(1 - p.hurtT/0.30, 0, 1);
  else p.animProg = p.t;

  /* attack hitbox */
  if (p.atkT > 0 && p.atkPhase > 0.18 && p.atkPhase < 0.72) {
    var reach = 30, hy = p.y - 24, hh = 22;
    var hb = { x: p.facing > 0 ? p.x + 2 : p.x - 2 - reach, y: hy, w: reach, h: hh };
    var dmgMul = (p.combo === 3) ? 1.7 : 1;
    for (var e=0;e<WORLD.enemies.length;e++){
      var en = WORLD.enemies[e];
      if (en.dead || p.hitIds['e'+e]) continue;
      var eb = { x: en.x - en.w/2, y: en.y - en.h, w: en.w, h: en.h };
      if (rectHit(hb, eb)) {
        p.hitIds['e'+e] = 1;
        damageEnemy(en, Math.round(S.player.atk * dmgMul), p.facing);
      }
    }
    for (var n=0;n<WORLD.nodes.length;n++){
      var nd = WORLD.nodes[n];
      if (nd.done) continue;
      var nb = { x: nd.x - 11, y: nd.y - (nd.t === 'tree' ? 34 : 18), w: 22, h: (nd.t === 'tree' ? 34 : 18) };
      if (rectHit(hb, nb) && nd.hitBy !== WORLD.swingId) {
        nd.hitBy = WORLD.swingId;
        harvestNode(nd, p.facing);
      }
    }
    if (WORLD.boss && !WORLD.boss.dead && !p.hitIds['boss']) {
      var bb = { x: WORLD.boss.x - WORLD.boss.w/2, y: WORLD.boss.y - WORLD.boss.h, w: WORLD.boss.w, h: WORLD.boss.h };
      if (rectHit(hb, bb)) {
        p.hitIds['boss'] = 1;
        damageBoss(Math.round(S.player.atk * dmgMul), p.facing);
      }
    }
  }
}

function harvestNode(nd, dir){
  nd.hp--;
  nd.shake = 0.22;
  if (nd.t === 'tree') {
    var w = rndi(2,3);
    S.res.wood += w; S.counters.wood += w;
    addFloat(nd.x, nd.y - 30, '+' + ar(w) + ' خشب', '#d8b478');
    addParts(nd.x, nd.y - 20, '#8a5a2b', 8, 90);
    sfx('wood');
  } else {
    var i = rndi(1,2);
    S.res.iron += i; S.counters.iron += i;
    addFloat(nd.x, nd.y - 22, '+' + ar(i) + ' حديد', '#c3ccd6');
    addParts(nd.x, nd.y - 10, '#9aa4b0', 8, 90);
    sfx('iron');
  }
  vibrate(10);
  if (nd.hp <= 0) {
    nd.done = true;
    var bonus = nd.t === 'tree' ? 4 : 2;
    if (nd.t === 'tree') { S.res.wood += bonus; S.counters.wood += bonus; }
    else { S.res.iron += bonus; S.counters.iron += bonus; }
    addFloat(nd.x, nd.y - 34, '+' + ar(bonus) + ' إضافي', '#ffe9a8');
    addParts(nd.x, nd.y - 12, nd.t === 'tree' ? '#8a5a2b' : '#9aa4b0', 16, 140);
    sfx('chest');
  }
  checkQuests();
  updateHUD();
}

function collidePlayerX(p){
  var g = WORLD.gate;
  if (!g || g.open) return;
  if (p.y > g.y - g.h && p.y - p.h < g.y){
    if (p.x + 6 > g.x && p.x - 6 < g.x + g.w){
      if (p.x < g.x + g.w/2) p.x = g.x - 6; else p.x = g.x + g.w + 6;
      p.vx = 0;
    }
  }
}

function hurtPlayer(dmg, fromX){
  var p = WORLD.player;
  if (!p || p.dead || p.invuln > 0) return;
  var real = Math.max(1, dmg - S.player.def);
  if (p.blocking) {
    real = Math.max(1, Math.round(real * 0.3));
    sfx('block');
    addParts(p.x + p.facing*8, p.y-18, '#cfd8e4', 7, 70);
  } else {
    sfx('hurt');
    vibrate(35);
    addParts(p.x, p.y-16, '#c0392b', 8, 80);
  }
  S.player.hp = Math.max(0, S.player.hp - real);
  p.hp = S.player.hp;
  p.invuln = 0.62; p.hurtT = 0.3;
  if (fromX !== undefined) { p.vx = (p.x < fromX ? -1 : 1) * 90; }
  addFloat(p.x, p.y - 34, '−' + ar(real), '#ff8a7a');
  if (S.player.hp <= 0) {
    p.dead = true; p.deadT = 0; p.anim = 'dead';
    sfx('die');
  }
  updateHUD();
}

function damageEnemy(en, dmg, dir){
  en.hp -= dmg;
  en.hurtT = 0.18;
  en.aggro = true;
  en.vx = dir * 60;
  addFloat(en.x, en.y - en.h - 6, ar(dmg), '#ffe9a8');
  addParts(en.x, en.y - en.h*0.6, en.type === 'wolf' ? '#8a8a92' : (en.type === 'goblin' ? '#5fa04a' : '#e8e4d8'), 7, 90);
  sfx('hit');
  vibrate(12);
  if (en.hp <= 0) killEnemy(en);
}

function killEnemy(en){
  en.dead = true; en.deadT = 0; en.anim = 'dead';
  if (en.type === 'brute' && WORLD.block && WORLD.block.active){
    WORLD.block.active = false;
    WORLD.block.fall = 0.001;
    toast('الطريق اتفتح!');
    sfx('build');
    addParts(WORLD.block.x, WORLD.block.y - 20, '#6b6676', 26, 160);
    WORLD.shake = 0.3;
  }
  S.counters.kills++;
  WORLD.killsThisRun++;
  gainXp(en.xp);
  dropLoot(en);
  addParts(en.x, en.y - en.h*0.6, '#ffd97a', 10, 110);
  checkQuests();
  updateHUD();
}

function dropLoot(en){
  var n = rndi(1,2);
  for (var i=0;i<n;i++){
    WORLD.drops.push({ x: en.x + rnd(-8,8), y: en.y - 12, vy: -60, kind:'gold', amount: Math.round(en.gold/n), seed: Math.random()*10, t:0 });
  }
  WORLD.drops.push({ x: en.x + rnd(-10,10), y: en.y - 12, vy:-50, kind:'wood', amount: en.wood, seed: Math.random()*10, t:0 });
  if (Math.random() < 0.6) WORLD.drops.push({ x: en.x + rnd(-10,10), y: en.y - 12, vy:-50, kind:'iron', amount: rndi(1,2), seed: Math.random()*10, t:0 });
  if (Math.random() < 0.08) WORLD.drops.push({ x: en.x, y: en.y - 12, vy:-50, kind:'potion', amount: 1, seed: Math.random()*10, t:0 });
}

/* ---------- enemies ---------- */
function updateEnemies(dt){
  var p = WORLD.player;
  for (var i=0;i<WORLD.enemies.length;i++){
    var e = WORLD.enemies[i];
    e.t += dt;
    if (e.hurtT > 0) e.hurtT -= dt;
    if (e.dead) {
      e.deadT += dt;
      continue;
    }
    var dx = p.x - e.x, adx = Math.abs(dx);
    if (adx < 240) e.aggro = true;
    if (adx > 420) e.aggro = false;

    if (e.type === 'wolf') {
      updateWolf(e, dt, dx, adx);
    } else if (e.type === 'brute') {
      updateBrute(e, dt, dx, adx);
    } else if (e.type === 'thrower') {
      updateThrower(e, dt, dx, adx);
    } else {
      updateWalker(e, dt, dx, adx);
    }
    /* keep on ground segment */
    if (e.x < e.ground.x + 8) { e.x = e.ground.x + 8; e.facing = 1; }
    if (e.x > e.ground.x + e.ground.w - 8) { e.x = e.ground.x + e.ground.w - 8; e.facing = -1; }
    e.x = clamp(e.x, 6, WORLD.level.w - 6);
  }
}

function updateWalker(e, dt, dx, adx){
  var p = WORLD.player;
  e.atkPhase = clamp(e.atkPhase, 0, 1);
  if (e.state === 'attack') {
    e.atkPhase += dt / 0.24;
    e.anim = 'attack';
    if (e.atkPhase > 0.45 && !e.didHit) {
      e.didHit = true;
      var hb = { x: e.facing > 0 ? e.x : e.x - 30, y: e.y - e.h, w: 30, h: e.h };
      var pb = { x: p.x-7, y: p.y-p.h, w:14, h:p.h };
      if (rectHit(hb, pb)) hurtPlayer(e.atk, e.x);
    }
    if (e.atkPhase >= 1) { e.state = 'idle'; e.cd = e.type === 'goblin' ? 0.85 : 1.15; e.didHit = false; }
    return;
  }
  if (e.state === 'wind') {
    e.atkPhase += dt / 0.32;
    e.anim = 'wind';
    if (e.atkPhase >= 1) { e.state = 'attack'; e.atkPhase = 0; }
    return;
  }
  if (e.cd > 0) e.cd -= dt;

  if (e.aggro && adx < 34 && e.cd <= 0) {
    e.state = 'wind'; e.atkPhase = 0;
    e.facing = dx > 0 ? 1 : -1;
    return;
  }
  if (e.aggro && adx > 26) {
    e.facing = dx > 0 ? 1 : -1;
    e.x += e.facing * e.speed * dt;
    e.anim = 'walk';
  } else if (!e.aggro && Math.abs(e.x - e.homeX) > 60) {
    e.facing = e.x > e.homeX ? -1 : 1;
    e.x += e.facing * e.speed * 0.6 * dt;
    e.anim = 'walk';
  } else if (!e.aggro) {
    e.anim = 'idle';
  } else {
    e.anim = 'idle';
  }
}

/* the brute teaches the boss's slam: a long wind-up, then a shockwave that
   runs along the ground. Jumping clears it; standing still does not. */
function updateBrute(e, dt, dx, adx){
  var p = WORLD.player;
  e.facing = dx > 0 ? 1 : -1;
  if (e.state === 'wind'){
    e.windT -= dt;
    e.anim = 'wind';
    if (e.windT <= 0){ e.state = 'slam'; e.slamT = 0.34; e.didHit = false; }
    return;
  }
  if (e.state === 'slam'){
    e.slamT -= dt;
    e.anim = 'attack';
    e.atkPhase = clamp(1 - e.slamT / 0.34, 0, 1);
    if (!e.didHit && e.slamT <= 0.22){
      e.didHit = true;
      WORLD.shocks.push({ x: e.x, y: e.y, dir: e.facing, t: 0, life: 0.42, dmg: e.atk });
      WORLD.shake = 0.18;
      addParts(e.x + e.facing * 16, e.y - 4, '#8a7a5a', 16, 150);
      sfx('hit'); vibrate(30);
    }
    if (e.slamT <= 0){ e.state = 'rest'; e.restT = 0.7; }
    return;
  }
  if (e.state === 'rest'){
    e.restT -= dt;
    e.anim = 'idle';
    if (e.restT <= 0){ e.state = 'idle'; e.cd = 1.4; }
    return;
  }
  if (e.cd > 0) e.cd -= dt;
  if (e.aggro && adx < 96 && e.cd <= 0){
    e.state = 'wind'; e.windT = 0.75; e.didHit = false;
    sfx('windup');
    return;
  }
  if (e.aggro && adx > 62){
    e.x += e.facing * e.speed * dt;
    e.anim = 'walk';
  } else e.anim = 'idle';
}

/* the thrower teaches the boss's arc: it lobs a rock that lands where you were
   standing, so the answer is to move, not to block. */
function updateThrower(e, dt, dx, adx){
  var p = WORLD.player;
  e.facing = dx > 0 ? 1 : -1;
  if (e.cd > 0) e.cd -= dt;
  if (e.state === 'wind'){
    e.windT -= dt;
    e.anim = 'wind';
    if (e.windT <= 0){
      e.state = 'idle';
      var flight = 0.85;
      var vx = (p.x - e.x) / flight;
      WORLD.shots.push({ x: e.x + e.facing*10, y: e.y - 26, vx: vx, vy: -230, t:0, dmg: e.atk, rock: true });
      sfx('swing');
    }
    return;
  }
  if (e.aggro && adx < 300 && e.cd <= 0){
    e.state = 'wind'; e.windT = 0.5; e.cd = 2.3;
    return;
  }
  e.anim = 'idle';
}

function updateWolf(e, dt, dx, adx){
  var p = WORLD.player;
  if (e.state === 'wind') {
    e.chargeT -= dt;
    e.anim = 'idle';
    e.facing = dx > 0 ? 1 : -1;
    if (e.chargeT <= 0) { e.state = 'charge'; e.chargeT = 0.5; e.anim = 'charge'; sfx('swing'); }
    return;
  }
  if (e.state === 'charge') {
    e.chargeT -= dt;
    e.x += e.facing * 210 * dt;
    e.anim = 'charge';
    var pb = { x: p.x-7, y: p.y-p.h, w:14, h:p.h };
    var eb = { x: e.x - e.w/2, y: e.y - e.h, w: e.w, h: e.h };
    if (rectHit(pb, eb) && !e.didHit) { e.didHit = true; hurtPlayer(e.atk, e.x); }
    if (e.chargeT <= 0) { e.state = 'recover'; e.chargeT = 0.7; e.didHit = false; }
    return;
  }
  if (e.state === 'recover') {
    e.chargeT -= dt;
    e.anim = 'idle';
    if (e.chargeT <= 0) { e.state = 'idle'; e.cd = 1.1; }
    return;
  }
  if (e.cd > 0) e.cd -= dt;
  if (e.aggro && adx < 190 && e.cd <= 0) {
    e.state = 'wind'; e.chargeT = 0.45; e.didHit = false;
    e.facing = dx > 0 ? 1 : -1;
    return;
  }
  if (e.aggro && adx > 40) { e.facing = dx > 0 ? 1 : -1; e.x += e.facing * e.speed * dt; e.anim = 'walk'; }
  else e.anim = 'idle';
}

/* ---------- boss ---------- */
function updateBoss(dt){
  var b = WORLD.boss, p = WORLD.player;
  if (!b) return;
  b.t += dt;
  if (b.hurtT > 0) b.hurtT -= dt;
  if (b.dead) { b.deadT += dt; return; }
  var dx = p.x - b.x;
  b.facing = dx > 0 ? 1 : -1;
  if (b.hp < b.maxHp * 0.5 && b.phase === 1) {
    b.phase = 2;
    toast('أمير الجحيم غاضب!');
    sfx('boss');
  }
  b.stateT -= dt;
  switch(b.state){
    case 'idle':
      b.anim = 'walk';
      if (Math.abs(dx) > 46) b.x += b.facing * 34 * dt;
      if (b.stateT <= 0) {
        var r = Math.random();
        if (b.phase === 2 && !b.summoned && r < 0.35) { b.state = 'summon'; b.stateT = 0.7; b.anim='throw'; }
        else if (r < 0.55) { b.state = 'wind'; b.stateT = 0.7; b.anim='wind'; }
        else { b.state = 'throw'; b.stateT = 0.55; b.anim='throw'; }
      }
      break;
    case 'wind':
      b.anim = 'wind';
      if (b.stateT <= 0) { b.state = 'slam'; b.stateT = 0.3; b.atkPhase = 0; b.didHit = false; }
      break;
    case 'slam':
      b.anim = 'attack';
      b.atkPhase = 1 - b.stateT / 0.3;
      b.animProg = clamp(b.atkPhase, 0, 1);
      if (!b.didHit && b.atkPhase > 0.35) {
        b.didHit = true;
        var hb = { x: b.facing > 0 ? b.x - 6 : b.x - 76, y: b.y - 40, w: 82, h: 44 };
        var pb = { x: p.x-7, y: p.y-p.h, w:14, h:p.h };
        if (rectHit(hb, pb)) hurtPlayer(b.atk, b.x);
        WORLD.shake = 0.25;
        addParts(b.x + b.facing*40, b.y - 4, '#8a7a5a', 14, 150);
        sfx('hit'); vibrate(40);
      }
      if (b.stateT <= 0) { b.state = 'idle'; b.stateT = b.phase === 2 ? 1.0 : 1.6; }
      break;
    case 'throw':
      b.anim = 'throw';
      b.animProg = clamp(1 - b.stateT / 0.55, 0, 1);
      if (!b.didHit && b.stateT < 0.2) {
        b.didHit = true;
        WORLD.shots.push({ x: b.x + b.facing*20, y: b.y - 44, vx: b.facing*170, vy: -40, t:0, dmg: b.atk });
        sfx('swing');
      }
      if (b.stateT <= 0) { b.state = 'idle'; b.stateT = 1.3; b.didHit = false; }
      break;
    case 'summon':
      b.anim = 'throw';
      if (!b.didHit && b.stateT < 0.3) {
        b.didHit = true;
        b.summoned = true;
        for (var i=0;i<2;i++){
          var sx = b.x + (i === 0 ? -70 : 70);
          var en = makeEnemy('skeleton', sx);
          en.aggro = true;
          WORLD.enemies.push(en);
          addParts(sx, en.y - 10, '#e8e4d8', 12, 90);
        }
        toast('استدعى أمير الجحيم حرّاسه!');
      }
      if (b.stateT <= 0) { b.state = 'idle'; b.stateT = 1.2; b.didHit = false; }
      break;
  }
  b.x = clamp(b.x, WORLD.level.arenaX + 40, WORLD.level.w - 40);
  if (b.hp <= 0 && !b.dead) killBoss();
}

function damageBoss(dmg, dir){
  var b = WORLD.boss;
  if (!b || b.dead) return;
  b.hp -= dmg; b.hurtT = 0.16;
  addFloat(b.x, b.y - b.h - 10, ar(dmg), '#ffd97a');
  addParts(b.x, b.y - b.h*0.6, '#e8e4d8', 9, 110);
  sfx('hit'); vibrate(18);
  WORLD.shake = 0.12;
  updateHUD();
}

function killBoss(){
  var b = WORLD.boss;
  b.dead = true; b.deadT = 0; b.anim = 'dead';
  S.counters.boss = 1;
  WORLD.bossDead = true;
  gainXp(140);
  addParts(b.x, b.y - 40, '#ffd97a', 40, 200);
  sfx('win'); vibrate([40,60,40]);
  for (var i=0;i<6;i++){
    WORLD.drops.push({ x: b.x + rnd(-30,30), y: b.y - 20, vy:-90, kind:'gold', amount: 60, seed: Math.random()*10, t:0 });
  }
  S.flags.bossBeaten = true;
  checkQuests();
  saveNow(true);
  setTimeout(function(){ showWin(); }, 1400);
}

/* ---------- shockwaves (the brute's slam) ---------- */
function updateShocks(dt){
  var p = WORLD.player;
  for (var i=WORLD.shocks.length-1;i>=0;i--){
    var s = WORLD.shocks[i];
    s.t += dt;
    var x = s.x + s.dir * 190 * s.t;
    var hb = { x: x - 16, y: s.y - 18, w: 32, h: 18 };
    var pb = { x: p.x-7, y: p.y-p.h, w:14, h:p.h };
    if (!s.hit && rectHit(hb, pb) && p.y > s.y - 16){ s.hit = true; hurtPlayer(s.dmg, x); }
    if (s.t >= s.life) WORLD.shocks.splice(i,1);
  }
}

/* ---------- projectiles ---------- */
function updateShots(dt){
  var p = WORLD.player;
  for (var i=WORLD.shots.length-1;i>=0;i--){
    var s = WORLD.shots[i];
    s.t += dt;
    s.vy += 420 * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    var pb = { x: p.x-7, y: p.y-p.h, w:14, h:p.h };
    var sb = { x: s.x-5, y: s.y-5, w:10, h:10 };
    if (rectHit(pb, sb)) { hurtPlayer(s.dmg, s.x); WORLD.shots.splice(i,1); continue; }
    if (s.y > 260 || s.x < 0 || s.x > WORLD.level.w) WORLD.shots.splice(i,1);
  }
}

/* ---------- drops, chests, particles ---------- */
function updateDrops(dt){
  var p = WORLD.player;
  for (var i=WORLD.drops.length-1;i>=0;i--){
    var d = WORLD.drops[i];
    d.t += dt;
    d.vy = (d.vy || 0) + 500 * dt;
    d.y += d.vy * dt;
    var g = groundUnder(d.x, d.y - 6);
    if (g && d.y > g.y) { d.y = g.y; d.vy = 0; }
    var dd = dist(d.x, d.y, p.x, p.y - 14);
    if (dd < 54 && d.t > 0.18) {
      var sp = 220 * dt;
      d.x += (p.x - d.x) / (dd || 1) * sp * 2;
      d.y += (p.y - 14 - d.y) / (dd || 1) * sp * 2;
    }
    if (dd < 14 && d.t > 0.25) {
      collectDrop(d);
      WORLD.drops.splice(i,1);
    }
  }
}
function collectDrop(d){
  if (d.kind === 'gold') { S.res.gold += d.amount; S.counters.gold += d.amount; sfx('coin'); }
  else if (d.kind === 'wood') { S.res.wood += d.amount; S.counters.wood += d.amount; sfx('wood'); }
  else if (d.kind === 'iron') { S.res.iron += d.amount; S.counters.iron += d.amount; sfx('iron'); }
  else if (d.kind === 'potion') { addItem('potion', 1); sfx('chest'); }
  addFloat(d.x, d.y - 8, '+' + ar(d.amount), d.kind === 'gold' ? '#ffd97a' : (d.kind === 'wood' ? '#c8a06a' : '#c3ccd6'));
  checkQuests();
  updateHUD();
}

function updateChests(){
  var p = WORLD.player;
  for (var i=0;i<WORLD.chests.length;i++){
    var c = WORLD.chests[i];
    if (c.opened) continue;
    if (Math.abs(c.x - p.x) < 22 && Math.abs(c.y - p.y) < 40) {
      c.opened = true;
      S.counters.chests++;
      sfx('chest');
      var l = c.loot;
      if (l.gold) { S.res.gold += l.gold; S.counters.gold += l.gold; addFloat(c.x, c.y - 20, '+' + ar(l.gold) + ' ذهب', '#ffd97a'); }
      if (l.wood) { S.res.wood += l.wood; S.counters.wood += l.wood; }
      if (l.iron) { S.res.iron += l.iron; S.counters.iron += l.iron; }
      if (l.potion) addItem('potion', l.potion);
      addParts(c.x, c.y - 12, '#ffd97a', 18, 120);
      checkQuests();
      updateHUD();
    }
  }
}

function updateParts(dt){
  for (var i=WORLD.parts.length-1;i>=0;i--){
    var q = WORLD.parts[i];
    q.life -= dt;
    q.vy += 420 * dt;
    q.x += q.vx * dt; q.y += q.vy * dt;
    if (q.life <= 0) WORLD.parts.splice(i,1);
  }
  for (var j=WORLD.floats.length-1;j>=0;j--){
    var f = WORLD.floats[j];
    f.t += dt;
    f.y -= 26 * dt;
    if (f.t >= f.life) WORLD.floats.splice(j,1);
  }
}

/* ---------- camera & boss trigger ---------- */
function updateCamera(dt){
  var p = WORLD.player;
  var target = clamp(p.x - VW/2, 0, WORLD.level.w - VW);
  if (WORLD.camLock >= 0) target = WORLD.camLock;
  WORLD.cam.x += (target - WORLD.cam.x) * Math.min(1, dt*7);
  if (WORLD.shake > 0) WORLD.shake -= dt;
}

function blockLock(){
  var p = WORLD.player, b = WORLD.block;
  if (!b || !b.active) return;
  var wall = b.x - 12;
  if (p.x > wall) p.x = wall;
}

function arenaLock(){
  var p = WORLD.player;
  if (!WORLD.inBoss || WORLD.bossDead) return;
  var wall = WORLD.level.arenaX + 14;
  if (p.x < wall) p.x = wall;
}

function checkBossTrigger(){
  var p = WORLD.player;
  if (WORLD.boss || WORLD.bossDead) return;
  if (p.x > WORLD.level.arenaX) {
    WORLD.boss = makeBoss(WORLD.level.bossX);
    WORLD.inBoss = true;
    WORLD.camLock = WORLD.level.w - VW;
    $('bossWrap').classList.add('on');
    $('bossName').textContent = 'أمير الجحيم — زعيم المنطقة';
    toast('أمير الجحيم ينهض من تحت الأنقاض!', true);
    sfx('boss');
    vibrate([30,50,30]);
    playMusic('boss');
  }
}

/* ---------- render ---------- */
function render(){
  var g = ctx;
  g.save();
  g.clearRect(0,0,VIEW_W,VIEW_H);
  VW = Math.round(VIEW_W / ZOOM); VH = Math.round(VIEW_H / ZOOM);
  var cam = { x: Math.round(WORLD.cam.x), y: 0 };
  if (WORLD.shake > 0) {
    cam.x += rnd(-1,1)|0; cam.y = rnd(-1,1)|0;
  }

  /* --- screen-space parallax layers --- */
  drawSky(g, cam, WORLD.time);
  drawFar(g, cam);
  drawTrees(g, cam, WORLD.time);
  drawMotes(g, cam, WORLD.time);

  /* --- world space (zoomed) --- */
  g.save();
  g.scale(ZOOM, ZOOM);
  var camY = Math.round((VIEW_H * 0.69 / ZOOM - WORLD.level.solids[0].y) + cam.y);
  g.translate(-cam.x, camY);

  /* deep base under the whole level so pits never show sky */
  var gy = WORLD.level.solids[0].y;
  var ug = g.createLinearGradient(0, gy - 2, 0, gy + 100);
  ug.addColorStop(0, '#241708');
  ug.addColorStop(0.5, '#120c08');
  ug.addColorStop(1, '#060405');
  g.fillStyle = ug;
  g.fillRect(cam.x - 20, gy - 2, VW + 40, VH + 40);

  /* the ruined village reads as a skyline before it reads as stones */
  drawSkyline(g, cam.x, VW);

  for (var i=0;i<WORLD.level.solids.length;i++){
    var s = WORLD.level.solids[i];
    if (s.x + s.w < cam.x - 20 || s.x > cam.x + VW + 20) continue;
    drawGroundBlock(g, s.x, s.y, s.w, s.h, i*13);
    drawProps(g, s, i);
  }
  /* pits: walls, depth, rubble */
  var sds = WORLD.level.solids;
  for (var pi=0; pi<sds.length-1; pi++){
    var a0 = sds[pi], b0 = sds[pi+1];
    var px0 = a0.x + a0.w, px1 = b0.x;
    if (px1 <= px0) continue;
    if (px1 < cam.x - 40 || px0 > cam.x + VW + 40) continue;
    var pw = px1 - px0;
    /* carve the pit with ragged walls, not a clean rectangle */
    var steps = 18, stepH = 7;
    var jl = [], jr = [];
    for (var si = 0; si <= steps; si++){
      var hj1 = hash(pi*7.3 + si*3.7), hj2 = hash(pi*11.9 + si*5.3);
      /* walls lean inward as they go down, so the hole has a shape */
      jl.push(Math.round(px0 - 4 + si*2.6 + (hj1*2-1)*6));
      jr.push(Math.round(px1 + 4 - si*2.6 + (hj2*2-1)*6));
    }
    var pitPath = function(){
      g.beginPath();
      g.moveTo(jl[0], gy - 2);
      for (var s1 = 1; s1 <= steps; s1++) g.lineTo(jl[s1], gy + s1*stepH);
      g.lineTo(px0 - 6, gy + VIEW_H);
      g.lineTo(px1 + 6, gy + VIEW_H);
      for (var s2 = steps; s2 >= 0; s2--) g.lineTo(jr[s2], gy + s2*stepH);
      g.closePath();
    };
    pitPath();
    g.fillStyle = '#1b130b';
    g.fill();
    /* stepped depth bands with hard edges, plus block texture on the upper walls */
    g.save();
    pitPath(); g.clip();
    var bands = ['#33261a', '#281d13', '#1d150e', '#130e09', '#0a0706', '#040303'];
    for (var bi = 0; bi < bands.length; bi++){
      g.fillStyle = bands[bi];
      g.fillRect(px0 - 8, gy + bi*14, pw + 16, 14);
    }
    /* texture gets finer and darker as it descends: further away reads smaller */
    for (var ty2 = 0; ty2 < 92; ty2 += 2){
      var deep = ty2 / 92;
      var bw2 = deep > 0.42 ? 2 : 4;
      var bh2 = deep > 0.42 ? 2 : 3;
      for (var tx2 = px0 - 10; tx2 < px1 + 10; tx2 += bw2){
        var ht2 = ihash((tx2*73856093) ^ ((gy+ty2)*19349663) ^ (pi*83492791));
        if (ht2 > 0.54){
          var shade = 1 - deep;
          g.fillStyle = ht2 > 0.80 ? (shade > 0.5 ? '#463320' : '#241a11') : (shade > 0.5 ? '#291d12' : '#0f0a07');
          g.fillRect(tx2, gy + ty2, bw2, bh2);
        }
      }
    }
    /* strata: 1px lighter rock lines so the depth reads as rock, not a void */
    for (var st2 = 1; st2 < 6; st2++){
      g.fillStyle = 'rgba(126,98,64,' + (0.22 - st2*0.028).toFixed(3) + ')';
      g.fillRect(px0 - 8, gy + st2*14, pw + 16, 1);
    }
    /* a lit floor band at the base, so the hole has a bottom */
    g.fillStyle = '#3d2c1b'; g.fillRect(px0 - 10, gy + 80, pw + 20, 4);
    g.fillStyle = '#553f28'; g.fillRect(px0 - 10, gy + 80, pw + 20, 1);
    g.fillStyle = '#1c130c'; g.fillRect(px0 - 10, gy + 84, pw + 20, 18);
    /* the mouth goes dark fast, so the hole reads as depth and not as dirt */
    var mg = g.createLinearGradient(0, gy - 2, 0, gy + 26);
    mg.addColorStop(0, 'rgba(4,3,4,.74)');
    mg.addColorStop(0.45, 'rgba(6,4,5,.40)');
    mg.addColorStop(1, 'rgba(8,6,6,0)');
    g.fillStyle = mg;
    g.fillRect(px0 - 8, gy - 2, pw + 16, 28);
    /* and then it goes to nothing: past ~30 units the pit is black, so the eye
       reads "down and I cannot see how far" instead of a cross-section of dirt */
    var dg2 = g.createLinearGradient(0, gy + 8, 0, gy + 70);
    dg2.addColorStop(0, 'rgba(2,2,3,0)');
    dg2.addColorStop(0.40, 'rgba(2,2,3,.62)');
    dg2.addColorStop(0.72, 'rgba(1,1,2,.92)');
    dg2.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = dg2;
    g.fillRect(px0 - 10, gy + 8, pw + 20, 96);
    g.restore();
    /* the hole casts shadow outward onto the dirt and the grass at its rim */
    for (var rs = 0; rs < 4; rs++){
      g.fillStyle = 'rgba(0,0,0,' + (0.32 - rs*0.075).toFixed(3) + ')';
      g.fillRect(px0 - 4 - rs*4, gy, 4, 92);
      g.fillRect(px1 + rs*4, gy, 4, 92);
    }
    g.fillStyle = 'rgba(0,0,0,.30)';
    g.fillRect(px0 - 7, gy - 13, 7, 13);
    g.fillRect(px1, gy - 13, 7, 13);
    /* grass hanging over the lip, with its own shadow, so the edge is broken */
    for (var gh = 0; gh < 12; gh++){
      var hg3 = hash(pi*41 + gh*2.7);
      var oh = 2 + (hg3*4|0);
      var lx2 = px0 - 1 - (gh*3.1|0);
      var rx2 = px1 + 1 + (gh*2.7|0);
      if (lx2 < px0 - 34) lx2 = px0 - 34 + (hg3*30|0);
      if (rx2 > px1 + 34) rx2 = px1 + 34 - (hg3*26|0);
      g.fillStyle = '#35581d'; g.fillRect(lx2, gy - 2, oh, 3);
      g.fillStyle = '#22380d'; g.fillRect(lx2, gy + 1, oh, 2);
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(lx2, gy + 3, oh, 2);
      g.fillStyle = '#35581d'; g.fillRect(rx2 - oh, gy - 2, oh, 3);
      g.fillStyle = '#22380d'; g.fillRect(rx2 - oh, gy + 1, oh, 2);
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(rx2 - oh, gy + 3, oh, 2);
    }
    /* the lip: three hard shadow steps so the edge reads as a drop */
    g.fillStyle = 'rgba(0,0,0,.52)'; g.fillRect(px0 - 6, gy, pw + 12, 8);
    g.fillStyle = 'rgba(0,0,0,.30)'; g.fillRect(px0 - 6, gy + 8, pw + 12, 8);
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(px0 - 6, gy + 16, pw + 12, 8);
    /* dirt clods and hanging grass along both lips */
    for (var cb = 0; cb < 14; cb++){
      var hc = hash(pi*13 + cb*5.7);
      var side = (cb % 2) ? 1 : -1;
      var cw2 = 3 + (hc*6|0), ch2 = 2 + (hc*5|0);
      var cxx = side < 0 ? px0 - 2 - (hc*5|0) : px1 + 1 + (hc*3|0);
      var cyy = gy + 1 + hc*16;
      g.fillStyle = hc > 0.55 ? '#2b1f15' : '#1b1208';
      g.fillRect(cxx, cyy, cw2, ch2);
      if (hc > 0.68){ g.fillStyle = hc > 0.85 ? '#3f6a34' : '#2f4a1a'; g.fillRect(cxx, gy - 3 - (hc*3|0), 2, 4 + (hc*4|0)); }
    }
    /* rocks jutting out of the walls */
    for (var rk = 0; rk < 5; rk++){
      var hr2 = hash(pi*17 + rk*11);
      var ry2 = gy + 8 + hr2*70;
      var rwd = 4 + (hr2*6|0);
      var idx2 = Math.min(steps, Math.max(1, Math.round((ry2 - gy)/stepH)));
      g.fillStyle = '#2e2116';
      if (rk % 2 === 0) g.fillRect(jl[idx2], ry2, rwd, 3);
      else g.fillRect(jr[idx2] - rwd, ry2, rwd, 3);
      g.fillStyle = '#3d2d1e';
      if (rk % 2 === 0) g.fillRect(jl[idx2], ry2, rwd - 1, 1);
      else g.fillRect(jr[idx2] - rwd + 1, ry2, rwd - 1, 1);
    }
    /* rubble at the bottom */
    for (var rb = 0; rb < 5; rb++){
      var hb = hash(pi*31 + rb*7);
      var rw = 4 + (hb*7|0);
      g.fillStyle = hb > 0.5 ? '#120d08' : '#1a130b';
      g.fillRect(px0 + 3 + hb*(pw-14), gy + 84 - (hb*10|0), rw, 4);
    }
    /* the cut edge itself: a lit line along the very lip, so the grass ends on a
       blade of light instead of on a value change */
    g.fillStyle = '#9ad066';
    for (var lx = 0; lx < 9; lx++){
      var lh = hash(pi*23 + lx*3.1);
      g.fillRect(px0 - 1 - lx*3, gy - 3 - (lh*2|0), 3, 1);
      g.fillRect(px1 + 1 + lx*3, gy - 3 - (lh*2|0), 3, 1);
    }
    g.fillStyle = '#5d8f3a';
    for (var lx2 = 0; lx2 < 9; lx2++){
      var lh2 = hash(pi*29 + lx2*4.3);
      g.fillRect(px0 - 3 - lx2*3, gy - 2 - (lh2*2|0), 3, 1);
      g.fillRect(px1 + 3 + lx2*3, gy - 2 - (lh2*2|0), 3, 1);
    }
    /* clods breaking off the lip and falling into the dark */
    var ft = (Date.now()/1000) % 2.4;
    for (var fc = 0; fc < 3; fc++){
      var ph = (ft + fc*0.8) % 2.4;
      var hf2 = hash(pi*47 + fc*9.1);
      var fx = (fc % 2) ? px1 - 2 - hf2*10 : px0 + 1 + hf2*9;
      var fy = gy + 2 + ph*34;
      g.fillStyle = '#241a11';
      g.fillRect(Math.round(fx), Math.round(fy), 2, 2);
      g.fillStyle = 'rgba(0,0,0,.55)';
      g.fillRect(Math.round(fx) - 1, Math.round(fy) - 3, 4, 2);
    }
  }

  /* the rubble fall that closes the stretch */
  if (WORLD.block) drawBlock(g, cam.x, VW, WORLD.block);

  /* the boss courtyard */
  if (WORLD.level.arenaX){
    drawArena(g, cam.x, VW, WORLD.level.arenaX, WORLD.level.w, WORLD.inBoss && !WORLD.bossDead);
  }

  for (var j=0;j<WORLD.level.plats.length;j++){
    var pl = WORLD.level.plats[j];
    if (pl.x + pl.w < cam.x - 20 || pl.x > cam.x + VW + 20) continue;
    /* cast shadow on the ground below, so the platform is not a billboard */
    var under = null;
    for (var su=0; su<WORLD.level.solids.length; su++){
      var sd0 = WORLD.level.solids[su];
      if (pl.x >= sd0.x - 4 && pl.x + pl.w <= sd0.x + sd0.w + 4) { under = sd0; break; }
    }
    if (under){
      /* the ledge's shadow lands on the ground directly below it: a soft
         ellipse on the grass, wide enough to read at 800x360 */
      var scx = pl.x + pl.w/2;
      /* same soft ellipse the trees and actors use, so there is one shadow language */
      g.fillStyle = 'rgba(0,0,0,.30)';
      g.beginPath(); g.ellipse(scx, under.y + 5, pl.w*0.52, 5, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(0,0,0,.20)';
      g.beginPath(); g.ellipse(scx, under.y + 5, pl.w*0.40, 3, 0, 0, 7); g.fill();
    }
    drawPlatform(g, pl, under ? under.y : 0);
  }

  /* ruined village dressing */
  if (WORLD.decor){
    for (var dci=0; dci<WORLD.decor.length; dci++){
      var dc = WORLD.decor[dci];
      if (dc.x < cam.x - 60 || dc.x > cam.x + VW + 60) continue;
      drawRuin(g, dc);
    }
  }

  /* gate and its lever */
  if (WORLD.gate){
    drawGate(g, WORLD.gate);
    drawLever(g, WORLD.gate, WORLD.time);
  }

  /* resource nodes */
  for (var n2=0;n2<WORLD.nodes.length;n2++){
    var nd2 = WORLD.nodes[n2];
    if (nd2.x < cam.x - 50 || nd2.x > cam.x + VW + 50) continue;
    drawNode(g, nd2, WORLD.time);
  }

  /* chests */
  for (var c=0;c<WORLD.chests.length;c++){
    var ch = WORLD.chests[c];
    if (ch.x < cam.x - 40 || ch.x > cam.x + VW + 40) continue;
    drawChest(g, ch, WORLD.time);
  }

  /* drops */
  for (var dr=0;dr<WORLD.drops.length;dr++) drawPickup(g, WORLD.drops[dr], WORLD.time);

  /* enemies */
  for (var e=0;e<WORLD.enemies.length;e++){
    var en = WORLD.enemies[e];
    if (en.x < cam.x - 60 || en.x > cam.x + VW + 60) continue;
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.beginPath(); g.ellipse(en.x, en.y-1, en.w*0.7, 3, 0, 0, 7); g.fill();
    drawEnemy(g, en);
    if (!en.dead && en.hp < en.maxHp) {
      var bw = Math.round(en.w + 8);
      var bx0 = Math.round(en.x - bw/2);
      var by0 = Math.round(en.y - en.h - 10);
      g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(bx0 - 1, by0 - 1, bw + 2, 5);
      g.fillStyle = '#3a1512'; g.fillRect(bx0, by0, bw, 3);
      g.fillStyle = '#d2453a';
      g.fillRect(bx0, by0, Math.max(2, Math.round(bw * (en.hp/en.maxHp))), 3);
    }
  }

  /* the brute's ground slam: a wall of dust, not water. The leading face is
     built row by row so its silhouette is never a straight line, it holds its
     mass for most of the crossing and only then thins, and the trailing dust
     comes apart into separate masses with gaps instead of one clean shape. */
  for (var sk=0; sk<WORLD.shocks.length; sk++){
    var sw = WORLD.shocks[sk];
    var sx2 = sw.x + sw.dir * 190 * sw.t;
    var frac = sw.t / sw.life;
    /* hold the volume, then lose it: linear fade from the first frame is what
       made the middle of the crossing the emptiest frame */
    var fade2 = frac < 0.6 ? 1 : 1 - (frac - 0.6) / 0.4;
    var d = sw.dir;

    /* trailing dust: three separate masses, each fainter and lower than the
       one in front of it, each with its own broken edge and a gap between */
    for (var m=0; m<3; m++){
      var back = 16 + m*26;
      var hgt = 15 - m*3;
      var a = (0.30 - m*0.09) * fade2;
      if (a <= 0.02) continue;
      for (var row2=0; row2<hgt; row2++){
        var j2 = hash(sk*71 + m*29 + row2*5) * 7;
        var th2 = 6 + hash(sk*43 + m*17 + row2*11) * 9;
        var front = sx2 - d*(back + j2);
        g.fillStyle = 'rgba(214,200,168,' + a.toFixed(2) + ')';
        g.fillRect(Math.min(Math.round(front), Math.round(front - d*th2)), sw.y - 1 - row2, Math.round(th2), 1);
      }
    }

    /* the leading face, row by row: a ragged front edge with real mass
       behind it, never a straight line and never a dotted outline */
    for (var row=0; row<22; row++){
      var j = hash(sk*31 + row*7) * 6;
      var thick = 9 + hash(sk*17 + row*13) * 11;
      var top = row > 16 ? 0.55 : 1;
      g.fillStyle = 'rgba(222,208,176,' + ((0.88*top) * fade2).toFixed(2) + ')';
      g.fillRect(Math.min(Math.round(sx2 - d*j), Math.round(sx2 - d*j - thick)), sw.y - 1 - row, Math.round(thick), 1);
      g.fillStyle = 'rgba(250,244,222,' + ((0.95*top) * fade2).toFixed(2) + ')';
      g.fillRect(Math.round(sx2 - d*j) - (d > 0 ? 0 : 1), sw.y - 1 - row, 1, 1);
    }

    /* a dark under-edge so the wall separates from the grass */
    g.fillStyle = 'rgba(40,32,24,' + (0.45 * fade2).toFixed(2) + ')';
    g.fillRect(Math.min(sx2, sx2 - d*92), sw.y - 1, 92, 2);

    /* clumps breaking off the crest, thrown up and outward */
    for (var cl=0; cl<5; cl++){
      var hc = hash(sk*57 + cl*11);
      var rise = 4 + hc * 16 + (1 - fade2) * 10;
      var outx = 2 + hash(sk*23 + cl*5) * 14;
      var cw = 2 + Math.floor(hc * 3);
      g.fillStyle = 'rgba(236,226,196,' + (0.85*fade2).toFixed(2) + ')';
      g.fillRect(Math.round(sx2 + d*outx), Math.round(sw.y - 20 - rise), cw, cw);
    }
    /* fine grit in front */
    for (var sp=0; sp<6; sp++){
      var hsp = hash(sk*13 + sp*7);
      g.fillStyle = 'rgba(236,226,196,' + (0.7*fade2).toFixed(2) + ')';
      g.fillRect(Math.round(sx2 + d*(4 + hsp*16)), Math.round(sw.y - 4 - hsp*10), 2, 2);
    }
  }

  /* boss */
  if (WORLD.boss) {
    var b = WORLD.boss;
    g.fillStyle = 'rgba(0,0,0,.34)';
    g.beginPath(); g.ellipse(b.x, b.y-1, 30, 5, 0, 0, 7); g.fill();
    var bg = g.createRadialGradient(b.x, b.y-46, 6, b.x, b.y-46, 66);
    bg.addColorStop(0, 'rgba(190,40,40,' + (b.hurtT > 0 ? 0.34 : 0.20) + ')');
    bg.addColorStop(1, 'rgba(190,40,40,0)');
    g.fillStyle = bg;
    g.fillRect(b.x-70, b.y-116, 140, 140);
    drawBoss(g, b);
  }

  /* player */
  var p = WORLD.player;
  if (p) {
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.beginPath(); g.ellipse(p.x, p.y-1, 9, 3, 0, 0, 7); g.fill();
    if (p.invuln > 0 && Math.floor(p.invuln*20) % 2 === 0) g.globalAlpha = 0.55;
    drawHero(g, p.x, p.y, p);
    g.globalAlpha = 1;
  }

  /* projectiles */
  for (var s2=0;s2<WORLD.shots.length;s2++){
    var sh = WORLD.shots[s2];
    g.save(); g.translate(sh.x, sh.y); g.rotate(sh.t*10);
    P(g,-6,-2,12,4,'#e8e4d8'); P(g,-7,-4,4,4,'#d8d3c4'); P(g,3,-4,4,4,'#d8d3c4');
    g.restore();
  }

  /* particles */
  for (var q=0;q<WORLD.parts.length;q++){
    var pt = WORLD.parts[q];
    g.globalAlpha = clamp(pt.life/pt.max, 0, 1);
    g.fillStyle = pt.color;
    g.fillRect(pt.x|0, pt.y|0, pt.size, pt.size);
  }
  g.globalAlpha = 1;

  /* floaters: readable numbers, not floating specks */
  g.textAlign = 'center';
  g.lineJoin = 'round';
  for (var f=0;f<WORLD.floats.length;f++){
    var fl = WORLD.floats[f];
    var fa = clamp(1 - fl.t/fl.life, 0, 1);
    g.globalAlpha = Math.min(1, fa * 1.6);
    g.font = 'bold 13px Cairo, Tahoma, sans-serif';
    g.strokeStyle = 'rgba(8,5,4,.92)';
    g.lineWidth = 3.4;
    g.strokeText(fl.text, fl.x, fl.y);
    g.fillStyle = fl.color;
    g.fillText(fl.text, fl.x, fl.y);
  }
  g.globalAlpha = 1;
  g.lineWidth = 1;
  g.textAlign = 'left';

  g.restore();   /* end world space */

  /* --- screen-space overlays --- */
  drawFog(g, WORLD.time);

  var vg = g.createRadialGradient(VIEW_W/2, VIEW_H/2, VIEW_H*0.36, VIEW_W/2, VIEW_H/2, VIEW_H*0.88);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = vg; g.fillRect(0,0,VIEW_W,VIEW_H);

  if (WORLD.inBoss && !WORLD.bossDead) {
    g.fillStyle = 'rgba(180,30,30,' + (0.05 + 0.03*Math.sin(WORLD.time*3)).toFixed(3) + ')';
    g.fillRect(0,0,VIEW_W,VIEW_H);
  }
  g.restore();
}

/* ---------- main update ---------- */
function updateWorld(dt){
  if (!WORLD.active) return;
  WORLD.time += dt;
  updatePlayer(dt);
  blockLock();
  arenaLock();
  updateEnemies(dt);
  updateBoss(dt);
  updateShots(dt);
  updateShocks(dt);
  updateDrops(dt);
  updateChests();
  for (var nn=0;nn<WORLD.nodes.length;nn++){ if (WORLD.nodes[nn].shake > 0) WORLD.nodes[nn].shake -= dt; }
  updateParts(dt);
  checkBossTrigger();
  updateCamera(dt);
  /* cleanup dead enemies after animation */
  for (var i=WORLD.enemies.length-1;i>=0;i--){
    if (WORLD.enemies[i].dead && WORLD.enemies[i].deadT > 3) WORLD.enemies.splice(i,1);
  }
}
