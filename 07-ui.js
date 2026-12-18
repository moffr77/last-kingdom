/* =========================================================
   UI: HUD, village, map, inventory, quests, settings, boot
   ========================================================= */

var ctx = null;
var QNOTIFIED = {};

/* ---------------- icon hydration ---------------- */
function hydrateIcons(root){
  root = root || document;
  var els = root.querySelectorAll('i.ico[data-ico]');
  for (var i=0;i<els.length;i++){
    var el = els[i];
    if (el.getAttribute('data-done') === '1') continue;
    el.setAttribute('data-done','1');
    el.innerHTML = '';
    el.appendChild(iconCanvas(el.getAttribute('data-ico'), 16));
  }
}

/* ---------------- resources / HUD ---------------- */
function chipHTML(){ return ''; }
function buildChips(container){
  container.innerHTML = '';
  ['gold','wood','iron'].forEach(function(k){
    var wrap = document.createElement('div');
    wrap.className = 'resChip';
    var cv = iconCanvas(k, 16);
    cv.setAttribute('data-res', k);
    wrap.appendChild(cv);
    var sp = document.createElement('span');
    sp.setAttribute('data-val', k);
    sp.textContent = '0';
    wrap.appendChild(sp);
    container.appendChild(wrap);
  });
  refreshChips(container);
}
function refreshChips(container){
  if (!container) return;
  ['gold','wood','iron'].forEach(function(k){
    var sp = container.querySelector('[data-val="' + k + '"]');
    if (sp) sp.textContent = arN(Math.floor(S.res[k]));
  });
}
function updateHUD(){
  if (!S) return;
  var hp = Math.max(0, Math.round(S.player.hp));
  var mx = S.player.maxHp;
  var pct = mx > 0 ? clamp(hp/mx, 0, 1) : 0;
  if ($('hpBar')) $('hpBar').style.width = (pct*100).toFixed(1) + '%';
  if ($('hpTxt')) $('hpTxt').textContent = ar(hp) + ' / ' + ar(mx);
  if ($('lvTxt')) $('lvTxt').textContent = 'المستوى ' + ar(S.player.level);
  var need = xpNext(S.player.level);
  var xpPct = need > 0 ? clamp(S.player.xp / need, 0, 1) : 0;
  if ($('xpBar')) $('xpBar').style.width = (xpPct*100).toFixed(1) + '%';
  if ($('lvTxt')) $('lvTxt').title = ar(S.player.xp) + ' / ' + ar(need);
  refreshChips($('resTop'));
  refreshChips($('vilRes'));
  refreshChips($('mapRes'));
  var q = curQuest();
  if ($('questHint')) {
    if (q) {
      var pr = questProgress(q);
      $('questHint').textContent = 'المهمة: ' + q.title + ' — ' + ar(pr) + '/' + ar(q.goal);
      $('questHint').style.display = 'block';
    } else {
      $('questHint').textContent = 'أكملت كل مهام النسخة الأولى';
      $('questHint').style.display = 'block';
    }
  }
  if (WORLD.boss && !WORLD.boss.dead) {
    $('bossBar').style.width = clamp(WORLD.boss.hp/WORLD.boss.maxHp,0,1)*100 + '%';
  }
}

/* ---------------- items ---------------- */
function addItem(id, n){
  if (!ITEMS[id]) return;
  S.inv[id] = (S.inv[id] || 0) + n;
  if (S.inv[id] <= 0) delete S.inv[id];
}
function itemCount(id){ return S.inv[id] || 0; }

/* ---------------- quests ---------------- */
function checkQuests(){
  var q = curQuest();
  if (!q) return;
  if (questReady(q) && !QNOTIFIED[q.id]) {
    QNOTIFIED[q.id] = true;
    sfx('quest');
    toast('مهمة مكتملة: ' + q.title + ' — استلم مكافأتك');
  }
}
function claimQuest(){
  var q = curQuest();
  if (!q || !questReady(q)) return;
  S.quests.claimed.push(q.id);
  S.quests.i++;
  var r = q.reward || {};
  if (r.gold) { S.res.gold += r.gold; S.counters.gold += r.gold; }
  if (r.xp) gainXp(r.xp);
  if (r.item) addItem(r.item, 1);
  sfx('quest'); vibrate(30);
  toast('استلمت مكافأة «' + q.title + '»');
  saveNow(true);
  renderQuests(); renderVillage(); updateHUD(); renderInventory();
}

/* ---------------- production & building timers ---------------- */
var PROD = {
  castle: { res:'gold', per:10, rate:2 },
  sawmill:{ res:'wood', per:8,  rate:1 },
  mine:   { res:'iron', per:12, rate:1 }
};
function accrueOffline(){
  var t = nowMs();
  var dt = (t - (S.prod.t || t)) / 1000;
  if (dt <= 0) return 0;
  dt = Math.min(dt, 8*3600);
  var gained = {};
  Object.keys(PROD).forEach(function(id){
    var lv = S.buildings[id] || 0;
    if (lv <= 0) return;
    var p = PROD[id];
    var add = p.rate * lv * dt / p.per;
    S.res[p.res] += add;
    gained[p.res] = (gained[p.res] || 0) + add;
  });
  S.prod.t = t;
  var total = 0;
  Object.keys(gained).forEach(function(k){ total += gained[k]; });
  if (total > 1) {
    var parts = [];
    if (gained.gold) parts.push(arN(Math.floor(gained.gold)) + ' ذهب');
    if (gained.wood) parts.push(arN(Math.floor(gained.wood)) + ' خشب');
    if (gained.iron) parts.push(arN(Math.floor(gained.iron)) + ' حديد');
    setTimeout(function(){ toast('مبانيك أنتجت أثناء غيابك: ' + parts.join('، ')); }, 900);
  }
  return total;
}
function tickProduction(){
  var t = nowMs();
  var dt = (t - (S.prod.t || t)) / 1000;
  if (dt < 0.4) return;
  dt = Math.min(dt, 60);
  S.prod.t = t;
  Object.keys(PROD).forEach(function(id){
    var lv = S.buildings[id] || 0;
    if (lv <= 0) return;
    var p = PROD[id];
    S.res[p.res] += p.rate * lv * dt / p.per;
  });
}
function tickBuildTimers(){
  var changed = false;
  Object.keys(S.buildTimers || {}).forEach(function(id){
    var tm = S.buildTimers[id];
    if (!tm) return;
    if (nowMs() >= tm.until) {
      S.buildings[id] = tm.to;
      delete S.buildTimers[id];
      changed = true;
      syncStats();
      sfx('level'); vibrate(40);
      var B = null;
      for (var i=0;i<BUILDINGS.length;i++) if (BUILDINGS[i].id === id) B = BUILDINGS[i];
      toast((B ? B.name : id) + ' اكتمل — المستوى ' + ar(tm.to));
      checkQuests();
      saveNow(true);
    }
  });
  if (changed) { renderVillage(); updateHUD(); }
}

/* ---------------- village ---------------- */
function canPay(c){ return S.res.gold >= (c.gold||0) && S.res.wood >= (c.wood||0) && S.res.iron >= (c.iron||0); }
function pay(c){
  S.res.gold -= (c.gold||0); S.res.wood -= (c.wood||0); S.res.iron -= (c.iron||0);
}
function costLine(c){
  var out = [];
  function part(v, name, icon){
    if (!v) return;
    var ok = S.res[name] >= v;
    out.push('<span class="' + (ok?'':'no') + '">' + ar(v) + ' ' + ({gold:'ذهب',wood:'خشب',iron:'حديد'})[name] + '</span>');
  }
  part(c.gold,'gold'); part(c.wood,'wood'); part(c.iron,'iron');
  return out.length ? out.join(' · ') : 'مجاني';
}

function renderVillage(){
  var grid = $('buildGrid');
  if (!grid) return;
  grid.innerHTML = '';
  BUILDINGS.forEach(function(B){
    var lv = S.buildings[B.id] || 0;
    var timer = S.buildTimers[B.id];
    var unlocked = B.req();
    var card = document.createElement('div');
    card.className = 'bcard panel' + (unlocked ? '' : ' locked');
    card.setAttribute('data-b', B.id);

    var ico = document.createElement('div');
    ico.className = 'bico';
    ico.appendChild(iconCanvas(B.icon, 32));
    card.appendChild(ico);

    var info = document.createElement('div');
    info.className = 'binfo';
    var name = document.createElement('div');
    name.className = 'bname';
    name.innerHTML = B.name + ' <span class="blvl">' + (lv > 0 ? 'المستوى ' + ar(lv) + '/' + ar(B.max) : 'غير مبني') + '</span>';
    info.appendChild(name);

    var desc = document.createElement('div');
    desc.className = 'bdesc';
    desc.textContent = B.desc(lv);
    info.appendChild(desc);

    if (!unlocked) {
      var lock = document.createElement('div');
      lock.className = 'bcost';
      lock.innerHTML = 'مقفول — ' + B.reqTxt();
      info.appendChild(lock);
    } else if (lv >= B.max) {
      var maxd = document.createElement('div');
      maxd.className = 'bcost';
      maxd.textContent = 'أقصى مستوى';
      info.appendChild(maxd);
    } else if (timer) {
      var pr = document.createElement('div');
      pr.className = 'bprog';
      var left = Math.max(0, Math.ceil((timer.until - nowMs())/1000));
      pr.innerHTML = '<i style="width:' + (100 - (left/timer.dur*100)).toFixed(0) + '%"></i>';
      info.appendChild(pr);
      var tl = document.createElement('div');
      tl.className = 'bcost';
      tl.setAttribute('data-timer', B.id);
      tl.textContent = 'قيد الإنشاء… ' + ar(left) + ' ث';
      info.appendChild(tl);
    } else {
      var cost = B.costs[lv];
      var cl = document.createElement('div');
      cl.className = 'bcost';
      cl.innerHTML = costLine(cost);
      info.appendChild(cl);
      var btn = document.createElement('button');
      btn.className = 'btn small bbtn' + (canPay(cost) ? '' : ' off');
      btn.innerHTML = '<i class="ico" data-ico="hammer"></i><span>' + (lv === 0 ? 'ابنِ' : 'طوّر') + '</span>';
      hydrateIcons(btn);
      btn.setAttribute('data-up', B.id);
      btn.addEventListener('click', function(){ upgradeBuilding(B.id); });
      info.appendChild(btn);
    }
    card.appendChild(info);
    grid.appendChild(card);
  });
}

function upgradeBuilding(id){
  var B = null;
  for (var i=0;i<BUILDINGS.length;i++) if (BUILDINGS[i].id === id) B = BUILDINGS[i];
  if (!B) return;
  var lv = S.buildings[id] || 0;
  if (lv >= B.max) return;
  if (S.buildTimers[id]) { toast('البناء جارٍ بالفعل'); return; }
  if (!B.req()) { toast(B.reqTxt()); return; }
  var cost = B.costs[lv];
  if (!canPay(cost)) { toast('الموارد غير كافية'); sfx('hurt'); return; }
  pay(cost);
  S.buildTimers[id] = { until: nowMs() + B.time[lv]*1000, to: lv+1, dur: B.time[lv]*1000 };
  sfx('build'); vibrate(25);
  toast('بدأ بناء ' + B.name);
  saveNow(true);
  renderVillage(); updateHUD();
}

function drawVillage(){
  var cv = $('vilCanvas');
  if (!cv) return;
  var box = cv.parentNode;
  var cw = box.clientWidth || 480, chh = box.clientHeight || 150;
  if (cw < 10 || chh < 10) return;
  var w = 480;
  var h = Math.max(90, Math.round(w * chh / cw));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  var g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  drawVillageScene(g, w, h);
}

/* ---------------- map ---------------- */
function renderMap(){
  var grid = $('mapGrid');
  if (!grid) return;
  grid.innerHTML = '';
  REGIONS.forEach(function(R){
    var card = document.createElement('div');
    card.className = 'rcard panel' + (R.open ? '' : ' locked');
    var num = document.createElement('div');
    num.className = 'rnum';
    num.textContent = ar(R.id);
    card.appendChild(num);
    var nm = document.createElement('div');
    nm.className = 'rname';
    nm.textContent = R.name;
    card.appendChild(nm);
    var tag = document.createElement('div');
    tag.className = 'rtag ' + (R.open ? 'open' : 'lock');
    tag.textContent = R.open ? 'مفتوحة' : 'مقفولة';
    card.appendChild(tag);
    var ds = document.createElement('div');
    ds.className = 'bdesc';
    ds.textContent = R.desc;
    card.appendChild(ds);
    if (R.open) {
      var b = document.createElement('button');
      b.className = 'btn small';
      b.innerHTML = '<i class="ico" data-ico="sword"></i><span>ادخل المنطقة</span>';
      hydrateIcons(b);
      b.addEventListener('click', function(){ enterRegion(R.id); });
      card.appendChild(b);
    } else {
      var b2 = document.createElement('button');
      b2.className = 'btn small off';
      b2.disabled = true;
      b2.innerHTML = '<i class="ico" data-ico="lock"></i><span>تُفتح في تحديث قادم</span>';
      hydrateIcons(b2);
      card.appendChild(b2);
    }
    grid.appendChild(card);
  });
}

function enterRegion(id){
  if (id !== 1) return;
  auResume();
  startRegion(id);
  WORLD.deathShown = false;
  closeAllModals();
  show('play');
  toast('المنطقة: ' + LEVELS[id].name);
}

/* ---------------- inventory ---------------- */
var INV_TAB = 'all';
function renderInventory(){
  var tabs = $('invTabs');
  if (!tabs) return;
  var defs = [ ['all','الكل'], ['weapon','أسلحة'], ['armor','دروع'], ['potion','جرعات'], ['mat','مواد'] ];
  tabs.innerHTML = '';
  defs.forEach(function(d){
    var t = document.createElement('div');
    t.className = 'tab' + (INV_TAB === d[0] ? ' on' : '');
    t.textContent = d[1];
    t.addEventListener('click', function(){ INV_TAB = d[0]; renderInventory(); });
    tabs.appendChild(t);
  });

  var grid = $('invGrid');
  grid.innerHTML = '';
  var ids = Object.keys(S.inv).filter(function(id){ return S.inv[id] > 0; });
  ids.sort(function(a,b){
    var A = ITEMS[a] || {}, B = ITEMS[b] || {};
    return (B.rarity||1) - (A.rarity||1);
  });
  if (INV_TAB !== 'all') ids = ids.filter(function(id){ return ITEMS[id] && ITEMS[id].type === INV_TAB; });

  if (!ids.length) {
    var e = document.createElement('div');
    e.className = 'emptyNote';
    e.textContent = 'لا يوجد شيء هنا بعد. اذهب للاستكشاف واجمع الغنائم.';
    grid.appendChild(e);
  }

  ids.forEach(function(id){
    var it = ITEMS[id];
    if (!it) return;
    var row = document.createElement('div');
    row.className = 'item r' + (it.rarity || 1);
    row.appendChild(iconCanvas(it.icon, 24));

    var info = document.createElement('div');
    var nm = document.createElement('div');
    nm.className = 'inm';
    nm.textContent = it.name + (S.inv[id] > 1 ? ' ×' + ar(S.inv[id]) : '');
    info.appendChild(nm);
    var sub = document.createElement('div');
    sub.className = 'isub';
    var bits = [];
    bits.push(RARITY_NAME[it.rarity || 1]);
    if (it.atk) bits.push('هجوم +' + ar(it.atk));
    if (it.def) bits.push('دفاع +' + ar(it.def));
    if (it.heal) bits.push('شفاء ' + ar(it.heal));
    sub.textContent = bits.join(' · ');
    info.appendChild(sub);
    if (S.equip.weapon === id || S.equip.armor === id) {
      var tg = document.createElement('span');
      tg.className = 'equippedTag';
      tg.textContent = 'مجهّز';
      info.appendChild(tg);
    }
    row.appendChild(info);

    var act = document.createElement('div');
    act.className = 'iact';
    if (it.type === 'weapon' || it.type === 'armor') {
      var equipped = (S.equip.weapon === id || S.equip.armor === id);
      var b = document.createElement('button');
      b.className = 'btn small';
      b.textContent = equipped ? 'إزالة' : 'تجهيز';
      b.addEventListener('click', function(){
        if (it.type === 'weapon') S.equip.weapon = equipped ? null : id;
        else S.equip.armor = equipped ? null : id;
        syncStats(); updateHUD(); renderInventory(); sfx('tap'); saveNow(true);
      });
      act.appendChild(b);
    } else if (it.type === 'potion') {
      var b2 = document.createElement('button');
      b2.className = 'btn small';
      b2.textContent = 'استخدم';
      b2.addEventListener('click', function(){ usePotion(); renderInventory(); });
      act.appendChild(b2);
    } else if (it.type === 'mat') {
      var val = id === 'gem' ? 60 : 6;
      var b3 = document.createElement('button');
      b3.className = 'btn small';
      b3.textContent = 'بيع بـ' + ar(val);
      b3.addEventListener('click', function(){
        if (itemCount(id) <= 0) return;
        addItem(id, -1);
        S.res.gold += val; S.counters.gold += val;
        sfx('coin'); updateHUD(); renderInventory(); saveNow(true);
      });
      act.appendChild(b3);
    }
    row.appendChild(act);
    grid.appendChild(row);
  });

  var foot = $('invFoot');
  if (foot) {
    foot.textContent = 'الهجوم: ' + ar(S.player.atk) + ' · الدفاع: ' + ar(S.player.def) + ' · الصحة: ' + ar(S.player.maxHp);
  }
}
function usePotion(){
  if (itemCount('potion') <= 0) { toast('لا توجد جرعات'); return; }
  if (S.player.hp >= S.player.maxHp) { toast('صحتك كاملة'); return; }
  addItem('potion', -1);
  S.player.hp = Math.min(S.player.maxHp, S.player.hp + 45);
  if (WORLD.player) WORLD.player.hp = S.player.hp;
  sfx('chest'); vibrate(20);
  toast('استخدمت جرعة شفاء');
  updateHUD();
  saveNow(true);
}

/* ---------------- quests UI ---------------- */
function renderQuests(){
  var box = $('questList');
  if (!box) return;
  box.innerHTML = '';
  QUESTS.forEach(function(q, idx){
    var done = S.quests.claimed.indexOf(q.id) >= 0;
    var active = idx === S.quests.i;
    if (idx > S.quests.i) return;
    var row = document.createElement('div');
    row.className = 'qrow' + (done ? ' done' : '');
    var title = document.createElement('div');
    title.className = 'qtitle';
    title.innerHTML = '<span>' + q.title + '</span><span class="dim" style="font-size:1.7vmin">' + (done ? 'مكتملة' : 'جارية') + '</span>';
    row.appendChild(title);
    var desc = document.createElement('div');
    desc.className = 'qdesc';
    desc.textContent = q.desc;
    row.appendChild(desc);
    var pr = questProgress(q);
    var bar = document.createElement('div');
    bar.className = 'qbar';
    bar.innerHTML = '<i style="width:' + (pr/q.goal*100).toFixed(0) + '%"></i>';
    row.appendChild(bar);
    var foot = document.createElement('div');
    foot.className = 'qfoot';
    var rw = [];
    if (q.reward.gold) rw.push(ar(q.reward.gold) + ' ذهب');
    if (q.reward.xp) rw.push(ar(q.reward.xp) + ' خبرة');
    if (q.reward.item && ITEMS[q.reward.item]) rw.push(ITEMS[q.reward.item].name);
    foot.innerHTML = '<span>' + ar(pr) + ' / ' + ar(q.goal) + '</span><span class="qrew">المكافأة: ' + rw.join(' · ') + '</span>';
    row.appendChild(foot);
    if (active && !done) {
      var b = document.createElement('button');
      b.className = 'btn small' + (questReady(q) ? ' primary' : ' off');
      b.style.width = '100%';
      b.style.marginTop = '0.8vmin';
      b.innerHTML = questReady(q) ? '<i class="ico" data-ico="gift"></i><span>استلم المكافأة</span>' : '<span>لم تكتمل بعد</span>';
      hydrateIcons(b);
      if (questReady(q)) b.addEventListener('click', claimQuest);
      row.appendChild(b);
    }
    box.appendChild(row);
  });
}

/* ---------------- settings ---------------- */
function renderSettings(){
  if ($('setMusic')) $('setMusic').value = S.settings.music;
  if ($('setSfx')) $('setSfx').value = S.settings.sfx;
  if ($('setCtrl')) $('setCtrl').value = S.settings.ctrl;
  var sw = $('setVib');
  if (sw) { if (S.settings.vib) sw.classList.add('on'); else sw.classList.remove('on'); }
  applyCtrl();
}
function applyCtrl(){
  var k = (S.settings.ctrl || 100) / 100;
  if ($('acts')) { $('acts').style.transformOrigin = 'bottom right'; $('acts').style.transform = 'scale(' + k + ')'; }
  if ($('pad')) { $('pad').style.transformOrigin = 'bottom left'; $('pad').style.transform = 'scale(' + k + ')'; }
}

/* ---------------- game flow ---------------- */
function onPlayerDeath(){
  S.counters.deaths++;
  saveNow(true);
  openModal('mDeath');
  $('deathTxt').textContent = 'سقطت في ' + LEVELS[S.region].name + '. الموارد التي جمعتها محفوظة.';
}
function showWin(){
  openModal('mWin');
  $('winTxt').textContent = 'سقط أمير الجحيم. أكملت النسخة الأولى من آخر مملكة.';
}
function pauseGame(){
  if (GAME.mode !== 'play') return;
  GAME.paused = true;
  openModal('mPause');
}
function togglePause(){
  if (GAME.paused) { GAME.paused = false; closeModal('mPause'); }
  else pauseGame();
}
function goVillage(){
  closeAllModals();
  GAME.paused = false;
  syncStats();
  S.player.hp = S.player.maxHp;
  if (WORLD.player) WORLD.player.hp = S.player.hp;
  WORLD.active = false;
  saveNow(true);
  renderVillage(); updateHUD(); drawVillage();
  show('village');
}
function goMap(){
  renderMap(); updateHUD();
  show('map');
}
function respawnRegion(){
  closeAllModals();
  GAME.paused = false;
  syncStats();
  S.player.hp = S.player.maxHp;
  startRegion(S.region);
  WORLD.deathShown = false;
  show('play');
}

/* ---------------- guide ---------------- */
function renderGuide(){
  var b = $('guideBody');
  if (!b) return;
  b.innerHTML =
    '<p><b>الهدف:</b> أنت آخر أمير من عائلة المملكة. أعد بناء قريتك، وقاتل وحوش ملك الظلام، واستعد عرشك.</p>' +
    '<p><b>التحكم:</b> السهمان يمينًا ويسارًا للحركة، وزر <b>هجوم</b> للسيف (اضغط ثلاث مرات متتابعة لهجوم مركّب أقوى)، وزر <b>قفز</b> للقفز، و<b>دفاع</b> للتصدي (يقلل الضرر 70٪)، و<b>مراوغة</b> للانطلاق السريع بمناعة لحظية.</p>' +
    '<p><b>الموارد:</b> الذهب والخشب والحديد. تسقط من الأعداء والصناديق، وتنتجها مبانيك تلقائيًا حتى وأنت خارج اللعبة.</p>' +
    '<p><b>القرية:</b> ابنِ وطوّر خمسة مبانٍ: القلعة، المنشرة، منجم الحديد، الثكنات، الحدادة. كل مستوى يزيد قوتك أو إنتاجك.</p>' +
    '<p><b>المهام:</b> قائمة المهام تقودك خطوة بخطوة. استلم مكافأة كل مهمة من زر الاستلام.</p>' +
    '<p><b>الحفظ:</b> تقدمك يُحفظ تلقائيًا، ويمكنك الحفظ يدويًا من زر الحفظ في القرية أو من الإعدادات.</p>' +
    '<p><b>بدون إنترنت:</b> اللعبة تعمل بالكامل بدون أي اتصال، ولا تحتوي على مشتريات حقيقية أو إعلانات.</p>';
}

/* ---------------- wiring ---------------- */
function wireUI(){
  /* splash */
  bindTap($('btnStart'), function(){
    auInit(); auResume();
    renderVillage(); updateHUD(); drawVillage();
    goVillage();
    if (!S.flags.guideSeen) {
      S.flags.guideSeen = true;
      setTimeout(function(){ renderGuide(); openModal('mGuide'); }, 60);
    }
  });
  bindTap($('btnContinue'), function(){
    auInit(); auResume();
    renderVillage(); updateHUD(); drawVillage();
    goVillage();
  });
  bindTap($('btnGuide'), function(){ auInit(); renderGuide(); openModal('mGuide'); });
  bindTap($('btnSettings'), function(){ auInit(); renderSettings(); openModal('mSettings'); });

  /* village */
  bindTap($('vilInv'), function(){ renderInventory(); openModal('mInv'); });
  bindTap($('vilQuests'), function(){ renderQuests(); openModal('mQuests'); });
  bindTap($('vilSettings'), function(){ renderSettings(); openModal('mSettings'); });
  bindTap($('vilMap'), function(){ goMap(); });
  bindTap($('vilSave'), function(){ saveNow(false); });

  /* map */
  bindTap($('mapBack'), function(){ goVillage(); });

  /* play HUD */
  bindTap($('btnPause'), function(){ pauseGame(); });
  bindTap($('pResume'), function(){ GAME.paused = false; closeModal('mPause'); });
  bindTap($('pInv'), function(){ renderInventory(); openModal('mInv'); });
  bindTap($('pQuests'), function(){ renderQuests(); openModal('mQuests'); });
  bindTap($('pSettings'), function(){ renderSettings(); openModal('mSettings'); });
  bindTap($('pVillage'), function(){ goVillage(); });

  /* death / win */
  bindTap($('dRetry'), function(){ respawnRegion(); });
  bindTap($('dVillage'), function(){ goVillage(); });
  bindTap($('wVillage'), function(){ goVillage(); });
  bindTap($('wAgain'), function(){ respawnRegion(); });

  /* modal close buttons */
  document.querySelectorAll('[data-close]').forEach(function(el){
    el.addEventListener('click', function(){ closeModal(el.getAttribute('data-close')); });
  });
  document.querySelectorAll('.modal').forEach(function(m){
    m.addEventListener('pointerdown', function(ev){
      if (ev.target === m && m.id !== 'mDeath' && m.id !== 'mWin' && m.id !== 'mConfirm') closeModal(m.id);
    });
  });

  /* settings */
  if ($('setMusic')) $('setMusic').addEventListener('input', function(){
    S.settings.music = +this.value; applyVolumes(); saveNow(true);
  });
  if ($('setSfx')) $('setSfx').addEventListener('input', function(){
    S.settings.sfx = +this.value; applyVolumes(); sfx('tap'); saveNow(true);
  });
  if ($('setCtrl')) $('setCtrl').addEventListener('input', function(){
    S.settings.ctrl = +this.value; applyCtrl(); saveNow(true);
  });
  if ($('setVib')) $('setVib').addEventListener('click', function(){
    S.settings.vib = !S.settings.vib;
    this.classList.toggle('on', S.settings.vib);
    if (S.settings.vib) vibrate(30);
    saveNow(true);
  });
  if ($('setSaveNow')) $('setSaveNow').addEventListener('click', function(){ saveNow(false); });
  if ($('setReset')) $('setReset').addEventListener('click', function(){
    $('cfTitle').textContent = 'حذف التقدم؟';
    $('cfBody').textContent = 'سيُحذف كل شيء: المباني والموارد والمهام. لا يمكن التراجع.';
    openModal('mConfirm');
  });
  if ($('cfNo')) $('cfNo').addEventListener('click', function(){ closeModal('mConfirm'); });
  if ($('cfYes')) $('cfYes').addEventListener('click', function(){
    resetGame();
    closeAllModals();
    QNOTIFIED = {};
    renderSettings(); renderVillage(); updateHUD(); drawVillage();
    goVillage();
    toast('بدأت رحلة جديدة');
  });
}

/* ---------------- main loop ---------------- */
function frame(ts){
  requestAnimationFrame(frame);
  if (!GAME.last) GAME.last = ts;
  var dt = (ts - GAME.last) / 1000;
  GAME.last = ts;
  if (dt > 0.06) dt = 0.06;
  if (dt < 0) dt = 0;
  if (window.__LK_SPEED) dt *= window.__LK_SPEED;

  if (GAME.mode === 'play') {
    if (!GAME.paused) updateWorld(dt);
    render();
    if (WORLD.player) {
      S.player.hp = WORLD.player.hp;
      if ($('hpBar')) $('hpBar').style.width = clamp(S.player.hp/S.player.maxHp,0,1)*100 + '%';
      if ($('hpTxt')) $('hpTxt').textContent = ar(Math.max(0,Math.round(S.player.hp))) + ' / ' + ar(S.player.maxHp);
      refreshChips($('resTop'));
      if (WORLD.boss && !WORLD.boss.dead && $('bossBar')) {
        $('bossBar').style.width = clamp(WORLD.boss.hp/WORLD.boss.maxHp,0,1)*100 + '%';
      }
    }
  } else if (GAME.mode === 'village') {
    drawVillage();
    if (Math.floor(ts/500) !== frame._vTick) { frame._vTick = Math.floor(ts/500); refreshChips($('vilRes')); }
  }
}

/* ---------------- hardware back button (Android) ---------------- */
window.__lkBack = function(){
  var open = document.querySelector('.modal.on');
  if (open && open.id !== 'mDeath' && open.id !== 'mWin' && open.id !== 'mConfirm') {
    closeModal(open.id);
    if (open.id === 'mPause') GAME.paused = false;
    return true;
  }
  if (GAME.mode === 'play') {
    if (GAME.paused) { GAME.paused = false; closeModal('mPause'); }
    else pauseGame();
    return true;
  }
  if (GAME.mode === 'map') { goVillage(); return true; }
  if (GAME.mode === 'village') { WORLD.active = false; saveNow(true); show('splash'); playMusic('menu'); return true; }
  return false;
};
window.__lkSaveNow = function(){ saveNow(true); };

/* ---------------- boot ---------------- */
function boot(){
  /* one source for the version string: a stale copy on the splash or in
     settings tells the player a number that is not the build they hold */
  try {
    var sf = document.getElementById('splashFoot');
    if (sf) sf.textContent = 'النسخة ' + LK_VERSION + ' · تعمل بدون إنترنت';
    var sv = document.getElementById('setVersion');
    if (sv) sv.textContent = 'آخر مملكة — النسخة ' + LK_VERSION;
  } catch (e) {}
  var cv = $('game');
  cv.width = VIEW_W; cv.height = VIEW_H;
  ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  loadGame();
  syncStats();
  if (!S.player.hp || S.player.hp <= 0) S.player.hp = S.player.maxHp;
  S.region = 1;

  var img = new Image();
  img.onload = function(){ $('splashBg').style.backgroundImage = 'url(' + BANNER_DATA + ')'; };
  img.onerror = function(){};
  img.src = BANNER_DATA;

  layout();
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', function(){ setTimeout(layout, 180); });

  initInput();
  atlasLoad();
  hydrateIcons(document);
  wireUI();
  buildChips($('resTop'));
  buildChips($('vilRes'));
  buildChips($('mapRes'));
  renderSettings();
  renderVillage();
  renderMap();
  renderQuests();
  updateHUD();

  accrueOffline();
  S.prod.t = nowMs();

  setInterval(function(){
    tickBuildTimers();
    if (GAME.mode === 'play' || GAME.mode === 'village' || GAME.mode === 'map') tickProduction();
    refreshChips($('resTop'));
    if (GAME.mode === 'village') refreshChips($('vilRes'));
    if (GAME.mode === 'village') {
      var cards = document.querySelectorAll('[data-timer]');
      for (var i=0;i<cards.length;i++){
        var id = cards[i].getAttribute('data-timer');
        var tm = S.buildTimers[id];
        if (!tm) continue;
        var left = Math.max(0, Math.ceil((tm.until - nowMs())/1000));
        cards[i].textContent = 'قيد الإنشاء… ' + ar(left) + ' ث';
      }
    }
  }, 1000);

  setInterval(function(){ if (S) saveNow(true); }, 20000);
  window.addEventListener('beforeunload', function(){ saveNow(true); });
  document.addEventListener('visibilitychange', function(){
    if (document.hidden) saveNow(true);
  });

  show('splash');
  playMusic('menu');
  requestAnimationFrame(frame);

  /* test / automation hook */
  window.__LK = {
    state: function(){ return S; },
    world: function(){ return WORLD; },
    mode: function(){ return GAME.mode; },
    screen: function(n){ show(n); },
    enter: function(){ enterRegion(1); },
    give: function(g,w,i){ S.res.gold += g||0; S.res.wood += w||0; S.res.iron += i||0; updateHUD(); },
    upgrade: function(id){ upgradeBuilding(id); },
    finishBuilds: function(){
      Object.keys(S.buildTimers).forEach(function(id){
        S.buildTimers[id].until = nowMs() - 1;
      });
      tickBuildTimers();
    },
    setSpeed: function(n){ window.__LK_SPEED = n || 1; },
    player: function(){ var p = WORLD.player; return p ? {x:p.x, y:p.y, hp:p.hp, anim:p.anim, onGround:p.onGround} : null; },
    enemies: function(){ return WORLD.enemies.filter(function(e){ return !e.dead; }).map(function(e){ return {x:e.x, y:e.y, hp:e.hp, type:e.type, st:e.state}; }); },
    boss: function(){ return WORLD.boss ? {x:WORLD.boss.x, hp:WORLD.boss.hp, dead:WORLD.boss.dead} : null; },
    solids: function(){ return WORLD.level ? WORLD.level.solids : null; },
    nodes: function(){ return WORLD.nodes.filter(function(n){ return !n.done; }).map(function(n){ return {t:n.t, x:n.x, y:n.y, hp:n.hp}; }); },
    potion: function(){ usePotion(); },
    kill: function(){ for (var i=0;i<WORLD.enemies.length;i++){ var e=WORLD.enemies[i]; if(!e.dead){ e.hp=1; damageEnemy(e, 5, 1);} } },
    hurt: function(n){ hurtPlayer(n, WORLD.player ? WORLD.player.x + 10 : 0); },
    save: function(){ return saveNow(true); },
    version: '1.0'
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
