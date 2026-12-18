/* =========================================================
   Data: items, buildings, quests, regions, pixel icons
   ========================================================= */

var ITEMS = {
  sword_rusty: { name:'سيف صدئ',      type:'weapon', rarity:1, atk:6,  icon:'sword',  desc:'سيف الجد المكسور. يفي بالغرض… بالكاد.' },
  sword_guard: { name:'سيف الحارس',   type:'weapon', rarity:2, atk:14, icon:'sword',  desc:'سيف جنود المملكة القدامى.' },
  sword_dawn:  { name:'سيف الفجر',    type:'weapon', rarity:4, atk:26, icon:'sword2', desc:'نصل ذهبي لا ينكسر.' },
  shield_wood: { name:'درع خشبي',     type:'armor',  rarity:1, def:2,  icon:'shield', desc:'ألواح خشب مربوطة بحبال.' },
  armor_guard: { name:'درع الحارس',   type:'armor',  rarity:2, def:5,  icon:'shield2',desc:'حديد سميك يحمي الصدر.' },
  armor_dawn:  { name:'درع الفجر',    type:'armor',  rarity:3, def:9,  icon:'shield2',desc:'درع مرصّع بالذهب.' },
  potion:      { name:'جرعة شفاء',    type:'potion', rarity:1, heal:45, icon:'potion', desc:'تعيد 45 نقطة صحة.' },
  gem:         { name:'جوهرة سحرية',  type:'mat',    rarity:3, icon:'gem',  desc:'تُباع بذهب كثير.' },
  bone:        { name:'عظمة',         type:'mat',    rarity:1, icon:'bone', desc:'بقايا هياكل. تباع بذهب.' }
};

var RARITY_NAME = { 1:'عادي', 2:'نادر', 3:'ملحمي', 4:'أسطوري' };
var ITEM_ORDER = ['sword_rusty','sword_guard','sword_dawn','shield_wood','armor_guard','armor_dawn','potion','gem','bone'];

/* ---------------- buildings ---------------- */
/* costs[lv] = cost to go from lv to lv+1 ; time[lv] = seconds */
var BUILDINGS = [
  { id:'castle', name:'القلعة الرئيسية', icon:'castle', max:3,
    desc: function(l){ return 'مركز المملكة. الصحة القصوى +' + ar(l*12) + ' والذهب +' + ar(l*2) + ' كل 10 ثوانٍ.'; },
    costs:[{gold:120,wood:50,iron:0},{gold:320,wood:110,iron:50}],
    time:[10,22],
    req: function(){ return true; },
    reqTxt: function(){ return ''; } },

  { id:'sawmill', name:'المنشرة', icon:'sawmill', max:3,
    desc: function(l){ return l===0 ? 'تنتج الخشب تلقائيًا من أشجار الغابة.' : 'تنتج ' + ar(l) + ' خشب كل 12 ثانية (سعة ' + ar(l*40) + ').'; },
    costs:[{gold:40,wood:0,iron:0},{gold:110,wood:30,iron:0},{gold:240,wood:80,iron:15}],
    time:[8,16,26],
    req: function(){ return true; },
    reqTxt: function(){ return ''; } },

  { id:'mine', name:'منجم الحديد', icon:'mine', max:3,
    desc: function(l){ return l===0 ? 'يفتح مناجم الحديد في التلال.' : 'ينتج ' + ar(l) + ' حديد كل 16 ثانية (سعة ' + ar(l*30) + ').'; },
    costs:[{gold:90,wood:40,iron:0},{gold:200,wood:70,iron:20},{gold:380,wood:120,iron:60}],
    time:[12,20,30],
    req: function(){ return S.buildings.sawmill >= 1; },
    reqTxt: function(){ return 'ابْنِ المنشرة أولًا'; } },

  { id:'barracks', name:'الثكنات', icon:'barracks', max:3,
    desc: function(l){ return l===0 ? 'تدريب الجنود وزيادة قوة البطل.' : 'قوة الهجوم +' + ar(l*4) + ' والصحة القصوى +' + ar(l*15) + '.'; },
    costs:[{gold:150,wood:60,iron:30},{gold:320,wood:100,iron:70},{gold:600,wood:160,iron:120}],
    time:[16,26,36],
    req: function(){ return S.quests.claimed.indexOf('q3') >= 0; },
    reqTxt: function(){ return 'أكمل مهمة «منجم الحديد»'; } },

  { id:'forge', name:'الحدادة', icon:'forge', max:3,
    desc: function(l){ return l===0 ? 'تصنع وتطوّر الأسلحة.' : 'قوة الهجوم +' + ar(l*5) + ' وتفتح تحسين السيف.'; },
    costs:[{gold:200,wood:50,iron:50},{gold:420,wood:90,iron:100},{gold:760,wood:140,iron:160}],
    time:[18,28,40],
    req: function(){ return S.quests.claimed.indexOf('q4') >= 0; },
    reqTxt: function(){ return 'أكمل مهمة «الثكنات»'; } }
];

/* ---------------- quests ---------------- */
var QUESTS = [
  { id:'q1', title:'أول خطوة', desc:'اقتل 3 أعداء في القرية المحطمة.', metric:'kills', goal:3,
    reward:{ gold:60, xp:25, item:'potion' }, hint:'اذهب للاستكشاف واقتل 3 أعداء' },
  { id:'q2', title:'خشب للبناء', desc:'اجمع 20 خشبًا من الغابة.', metric:'wood', goal:20,
    reward:{ gold:80, xp:30, item:'shield_wood' }, hint:'اجمع 20 خشبًا' },
  { id:'q3', title:'المنشرة', desc:'ابنِ المنشرة في قريتك.', metric:'b_sawmill', goal:1,
    reward:{ gold:120, xp:40 }, hint:'ابنِ المنشرة من القرية' },
  { id:'q4', title:'منجم الحديد', desc:'اجمع 10 حديد وابنِ المنجم.', metric:'b_mine', goal:1,
    reward:{ gold:160, xp:50, item:'armor_guard' }, hint:'ابنِ منجم الحديد' },
  { id:'q5', title:'الثكنات', desc:'ابنِ الثكنات لتقوية جيشك.', metric:'b_barracks', goal:1,
    reward:{ gold:220, xp:60, item:'sword_guard' }, hint:'ابنِ الثكنات' },
  { id:'q6', title:'قلب الغابة', desc:'اهزم أمير الجحيم في آخر المنطقة.', metric:'boss', goal:1,
    reward:{ gold:400, xp:120, item:'sword_dawn' }, hint:'اهزم أمير الجحيم' },
  { id:'q7', title:'مملكة قائمة', desc:'طوّر القلعة إلى المستوى 2.', metric:'castleLv', goal:2,
    reward:{ gold:500, xp:100, item:'armor_dawn' }, hint:'طوّر القلعة للمستوى 2' }
];

function questMetric(m){
  switch(m){
    case 'kills': return S.counters.kills;
    case 'wood': return S.counters.wood;
    case 'iron': return S.counters.iron;
    case 'b_sawmill': return S.buildings.sawmill;
    case 'b_mine': return S.buildings.mine;
    case 'b_barracks': return S.buildings.barracks;
    case 'boss': return S.counters.boss;
    case 'castleLv': return S.buildings.castle;
    default: return 0;
  }
}
function curQuest(){ return S.quests.i < QUESTS.length ? QUESTS[S.quests.i] : null; }
function questProgress(q){ return clamp(questMetric(q.metric), 0, q.goal); }
function questReady(q){ return questMetric(q.metric) >= q.goal; }

/* ---------------- regions ---------------- */
var REGIONS = [
  { id:1, name:'القرية المحطمة', open:true,  desc:'حيث سقطت القلعة. هياكل عظمية وعفاريت تنتشر هنا.' },
  { id:2, name:'الغابة الخضراء', open:false, desc:'أشجار كثيفة وذئاب جائعة.' },
  { id:3, name:'غابة الوحوش',    open:false, desc:'وحوش أقوى تحرس ممرات ضيقة.' },
  { id:4, name:'مناجم الحديد',   open:false, desc:'أنفاق مظلمة وحديد لا ينضب.' },
  { id:5, name:'الكهوف المظلمة', open:false, desc:'لا ضوء فيها إلا عيون الوحوش.' },
  { id:6, name:'الجبال الثلجية', open:false, desc:'برد قاتل وعمالقة من حجر.' },
  { id:7, name:'الصحراء القديمة',open:false, desc:'رمال دفنت ممالك كاملة.' },
  { id:8, name:'قلعة العفاريت',  open:false, desc:'ملك العفاريت ينتظر.' },
  { id:9, name:'أراضي العمالقة', open:false, desc:'خطواتهم تهز الأرض.' },
  { id:10,name:'أرض التنانين',   open:false, desc:'تنين ناري يحرس الكنوز.' },
  { id:11,name:'قلعة الظلام',    open:false, desc:'ملك الظلام نفسه. النهاية.' }
];

/* ---------------- pixel icons (16x16 grid) ---------------- */
function px(g, x, y, w, h, c){ g.fillStyle = c; g.fillRect(x, y, w, h); }

function drawIcon(g, name, size){
  size = size || 16;
  g.save();
  g.imageSmoothingEnabled = false;
  var k = size / 16;
  g.scale(k, k);
  g.clearRect(0,0,16,16);
  switch(name){
    case 'gold':
      px(g,5,4,6,2,'#f7d97a'); px(g,4,6,8,5,'#e8b64c'); px(g,5,11,6,2,'#c08a25');
      px(g,6,6,2,2,'#fff3c4'); px(g,7,13,2,1,'#8a6018');
      break;
    case 'wood':
      px(g,2,5,12,4,'#8a5a2b'); px(g,2,5,12,1,'#a9743c'); px(g,2,8,12,1,'#6b431e');
      px(g,10,3,4,4,'#8a5a2b'); px(g,10,3,4,1,'#a9743c');
      px(g,3,10,9,3,'#6b431e'); px(g,3,10,9,1,'#8a5a2b');
      break;
    case 'iron':
      px(g,3,7,10,5,'#9aa4b0'); px(g,4,6,8,1,'#c3ccd6'); px(g,3,11,10,1,'#6d7885');
      px(g,5,8,2,2,'#e2e8ef'); px(g,9,9,2,1,'#7f8a97');
      break;
    case 'castle':
      px(g,3,6,10,8,'#8d8f9c'); px(g,3,6,10,1,'#b5b7c2');
      px(g,2,3,2,4,'#8d8f9c'); px(g,7,2,2,5,'#8d8f9c'); px(g,12,3,2,4,'#8d8f9c');
      px(g,7,2,2,1,'#c8a13a'); px(g,6,9,4,5,'#4a3320'); px(g,9,9,1,5,'#2c1d10');
      px(g,5,8,1,1,'#f2d67a'); px(g,10,8,1,1,'#f2d67a');
      break;
    case 'sawmill':
      px(g,3,8,10,6,'#7a5227'); px(g,3,8,10,1,'#9c6d36');
      px(g,2,6,12,2,'#5a3a18'); px(g,7,2,2,6,'#c8b58a');
      px(g,3,13,10,1,'#4a2f12'); px(g,11,9,2,4,'#c8b58a');
      break;
    case 'mine':
      px(g,2,11,12,3,'#6b6156'); px(g,4,8,8,3,'#7d7267'); px(g,6,5,4,3,'#8d8277');
      px(g,7,4,2,2,'#2a2018'); px(g,2,13,12,1,'#4a423a');
      px(g,11,6,1,3,'#c8a13a'); px(g,9,6,1,3,'#c8a13a');
      break;
    case 'barracks':
      px(g,2,7,12,7,'#6e4a28'); px(g,2,7,12,1,'#8d6438');
      px(g,1,4,14,3,'#8a3a2a'); px(g,7,1,2,3,'#c8a13a');
      px(g,6,9,4,5,'#3a2512');
      px(g,3,9,2,2,'#c8a13a'); px(g,11,9,2,2,'#c8a13a');
      break;
    case 'forge':
      px(g,3,9,10,5,'#5a4a40'); px(g,3,9,10,1,'#7a685c');
      px(g,5,6,6,3,'#8a2a1a'); px(g,6,5,4,2,'#e2622a'); px(g,7,4,2,2,'#ffb347');
      px(g,2,7,2,2,'#3a2c24'); px(g,12,7,2,2,'#3a2c24');
      break;
    case 'sword2':
      px(g,11,2,2,2,'#ffe9a8'); px(g,10,3,2,2,'#ffd970'); px(g,9,4,2,2,'#ffe9a8');
      px(g,8,5,2,2,'#ffd970'); px(g,7,6,2,2,'#ffe9a8'); px(g,6,7,2,2,'#e8b64c');
      px(g,4,9,4,2,'#c8a13a'); px(g,5,11,2,3,'#7d1a26'); px(g,3,8,2,2,'#c8a13a');
      break;
    case 'shield':
      px(g,3,3,10,7,'#8a5a2b'); px(g,4,10,8,2,'#6b431e'); px(g,5,12,6,1,'#5a3616');
      px(g,3,3,10,1,'#a9743c'); px(g,7,5,2,6,'#5a3616');
      break;
    case 'shield2':
      px(g,3,3,10,7,'#9aa4b0'); px(g,4,10,8,2,'#6d7885'); px(g,5,12,6,1,'#5a6572');
      px(g,3,3,10,1,'#c3ccd6'); px(g,7,5,2,6,'#e8b64c'); px(g,5,7,6,1,'#e8b64c');
      break;
    case 'potion':
      px(g,6,2,4,2,'#8a5a2b'); px(g,5,4,6,2,'#c9d6df');
      px(g,4,6,8,7,'#3fa04a'); px(g,5,7,6,4,'#5fd06a'); px(g,4,13,8,1,'#2a6a32');
      px(g,6,8,1,2,'#c9f0cf');
      break;
    case 'gem':
      px(g,7,2,2,1,'#c9a0f0'); px(g,5,3,6,2,'#9a5fc0'); px(g,4,5,8,3,'#b47ad8');
      px(g,5,8,6,2,'#8a4ab0'); px(g,6,10,4,2,'#6a2a90'); px(g,7,12,2,1,'#5a1a80');
      px(g,6,4,1,2,'#e8d0ff');
      break;
    case 'bone':
      px(g,3,4,3,3,'#e8e4d8'); px(g,10,4,3,3,'#e8e4d8');
      px(g,5,6,6,3,'#d8d3c4'); px(g,3,9,3,3,'#e8e4d8'); px(g,10,9,3,3,'#e8e4d8');
      break;
    case 'xp':
      px(g,7,2,2,12,'#7ec86a'); px(g,2,7,12,2,'#7ec86a');
      px(g,4,4,2,2,'#a8e898'); px(g,10,10,2,2,'#a8e898');
      break;
    case 'boss':
      px(g,3,6,10,8,'#e8e4d8'); px(g,4,4,8,2,'#d8d3c4');
      px(g,5,8,2,2,'#e04a3a'); px(g,9,8,2,2,'#e04a3a');
      px(g,6,12,4,1,'#b8b2a2'); px(g,4,2,2,2,'#e8b64c'); px(g,7,1,2,3,'#e8b64c'); px(g,10,2,2,2,'#e8b64c');
      break;
    case 'jump':
      /* head at the top, shaft below, ground bar at the very bottom */
      px(g,7,2,2,1,'#e8d9a8'); px(g,6,3,4,1,'#e8d9a8');
      px(g,5,4,6,1,'#e8d9a8'); px(g,4,5,8,1,'#e8d9a8');
      px(g,7,6,2,6,'#e8d9a8');
      px(g,4,12,8,2,'#8a6a3a');
      break;
    case 'dodge':
      /* one sweeping shape: a double chevron arrowing right, nothing else */
      px(g,2,3,2,2,'#5f93c4'); px(g,4,5,2,2,'#5f93c4'); px(g,6,7,2,2,'#5f93c4');
      px(g,4,9,2,2,'#5f93c4'); px(g,2,11,2,2,'#5f93c4');
      px(g,7,3,2,2,'#cfe8ff'); px(g,9,5,2,2,'#cfe8ff'); px(g,11,7,2,2,'#cfe8ff');
      px(g,9,9,2,2,'#cfe8ff'); px(g,7,11,2,2,'#cfe8ff');
      px(g,0,7,1,2,'#8fd0ff');
      break;
    case 'scroll':
      px(g,3,3,10,11,'#e8dcc0'); px(g,3,2,10,2,'#c8b58a'); px(g,3,13,10,2,'#c8b58a');
      px(g,5,6,6,1,'#8a7048'); px(g,5,8,6,1,'#8a7048'); px(g,5,10,4,1,'#8a7048');
      break;
    case 'bag':
      px(g,3,6,10,8,'#8a5a2b'); px(g,3,6,10,1,'#a9743c');
      px(g,5,3,6,3,'#6b431e'); px(g,4,9,3,3,'#5a3616'); px(g,7,9,5,1,'#e8b64c');
      break;
    case 'gear':
      px(g,6,2,4,2,'#c9d0d8'); px(g,6,12,4,2,'#c9d0d8'); px(g,2,6,2,4,'#c9d0d8'); px(g,12,6,2,4,'#c9d0d8');
      px(g,4,4,8,8,'#aab4bf'); px(g,6,6,4,4,'#2a2018'); px(g,3,3,2,2,'#c9d0d8'); px(g,11,3,2,2,'#c9d0d8');
      px(g,3,11,2,2,'#c9d0d8'); px(g,11,11,2,2,'#c9d0d8');
      break;
    case 'map':
      px(g,2,3,12,10,'#e8dcc0'); px(g,2,3,12,1,'#c8b58a');
      px(g,5,4,1,8,'#a89878'); px(g,10,4,1,8,'#a89878');
      px(g,7,7,2,2,'#c0392b');
      break;
    case 'house':
      px(g,3,7,10,7,'#8a5a2b'); px(g,2,7,12,2,'#6b431e');
      px(g,1,6,14,2,'#8a3a2a'); px(g,7,1,2,3,'#c8a13a');
      px(g,6,9,4,5,'#3a2512'); px(g,4,9,2,2,'#ffd97a'); px(g,10,9,2,2,'#ffd97a');
      break;
    case 'save':
      px(g,2,2,12,12,'#5a6572'); px(g,2,2,12,2,'#7d8896');
      px(g,5,2,6,5,'#c3ccd6'); px(g,6,3,4,3,'#5a6572');
      px(g,4,9,8,5,'#e8e4d8');
      break;
    case 'trash':
      px(g,3,4,10,2,'#aab4bf'); px(g,6,2,4,2,'#aab4bf');
      px(g,4,6,8,8,'#8a5a2b'); px(g,6,7,1,6,'#5a3616'); px(g,9,7,1,6,'#5a3616');
      break;
    case 'hammer':
      px(g,3,2,8,5,'#9aa4b0'); px(g,3,2,8,1,'#c3ccd6');
      px(g,6,7,3,8,'#8a5a2b');
      break;
    case 'gift':
      px(g,2,6,12,8,'#8a2a3a'); px(g,2,6,12,2,'#c0392b');
      px(g,7,6,2,8,'#e8b64c'); px(g,2,9,12,1,'#e8b64c');
      px(g,4,3,3,3,'#e8b64c'); px(g,9,3,3,3,'#e8b64c');
      break;
    case 'lock':
      px(g,3,7,10,7,'#8a6a3a'); px(g,3,7,10,1,'#a9884f');
      px(g,5,3,6,4,'#c9d0d8'); px(g,6,4,4,3,'#1a1410'); px(g,7,9,2,3,'#1a1410');
      break;
    case 'check':
      px(g,3,8,2,2,'#7ec86a'); px(g,5,10,2,2,'#7ec86a'); px(g,7,8,2,2,'#7ec86a');
      px(g,9,6,2,2,'#7ec86a'); px(g,11,4,2,2,'#7ec86a');
      break;
    case 'book':
      px(g,2,3,12,10,'#8a3a2a'); px(g,3,4,10,8,'#e8dcc0');
      px(g,7,4,1,8,'#c8b58a'); px(g,4,6,2,1,'#a89878'); px(g,9,6,2,1,'#a89878');
      break;
    case 'play':
      px(g,5,3,3,10,'#e8d9a8'); px(g,8,5,2,6,'#e8d9a8'); px(g,10,7,2,2,'#e8d9a8');
      break;
    case 'pause':
      px(g,4,3,3,10,'#e8d9a8'); px(g,9,3,3,10,'#e8d9a8');
      break;
    case 'retry':
      px(g,4,4,8,2,'#8fd0ff'); px(g,3,6,2,4,'#8fd0ff'); px(g,4,10,8,2,'#8fd0ff');
      px(g,11,8,2,2,'#8fd0ff'); px(g,9,2,2,2,'#8fd0ff');
      break;
    case 'sword':
      px(g,11,2,2,2,'#cfd8e4'); px(g,10,3,2,2,'#cfd8e4'); px(g,9,4,2,2,'#cfd8e4');
      px(g,8,5,2,2,'#cfd8e4'); px(g,7,6,2,2,'#cfd8e4'); px(g,6,7,2,2,'#b5bfcd');
      px(g,4,9,4,2,'#e8b64c'); px(g,5,11,2,3,'#6b431e'); px(g,3,8,2,2,'#e8b64c');
      break;
    default:
      px(g,4,4,8,8,'#8a6a3a');
  }
  g.restore();
}
function iconCanvas(name, size){
  var c = document.createElement('canvas');
  c.width = size; c.height = size;
  var g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  drawIcon(g, name, size);
  return c;
}
