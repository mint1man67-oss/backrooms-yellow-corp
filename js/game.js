// ------------------------------------------------------------------
// game.js — الرحلة كلها: المنيو، المقدمة، غرفة الانتظار، المراحل، الدورات،
// و النهايات.
//
// الرحلة دورات، كل دورة ١٠ مراحل. كل دورة ليها ثيم، و كل مرحلة بتتولد من
// بذرة الرحلة، فلو دخلت بنفس البذرة هتلاقي نفس المراحل بالظبط.
// ------------------------------------------------------------------

import * as THREE from 'three';
import { CELL, distanceField, wallAt } from './levels/common.js';
import { GENERATORS } from './levels/index.js';
import { RNG, levelSeed, seedFromText } from './rng.js';
import { store, writeSave, addMoney, noteBest } from './save.js';
import { t, setLang, applyI18n, getLang, isRTL, COMPANY_NAME } from './strings.js';
import { packForCycle, difficulty, levelName, multiplierFor, LEVELS_PER_CYCLE, ITEMS_PER_LEVEL, RUN_MIN_ITEMS, LOOT_TIERS } from './themes.js';
import { Monster, MONSTER_DEFS } from './monsters.js';
import { LootField } from './loot.js';
import { SHOP, SHOP_BY_ID, SHOP_ICON, SHOP_STATS, buyItem, canBuy, consume, ownedCount, hasPerm, mysteryBoxPrice } from './shop.js';
import { Lobby } from './lobby.js';
import { CREDITS } from './credits.js';
import { diffMods, DIFFICULTIES } from './themes.js';
import { pickPA, emailsUpTo, EMAILS } from './messages.js';
import { NOTES, SECRET_NOTE_IDS } from './notes.js';
import { ACHIEVEMENTS, ACH_BY_ID, checkAll } from './achievements.js';
import { EVENTS, pickEvent } from './events.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const GOD = params.has('god');
const FREEZE = params.has('freeze');
const NOLOCK = params.has('nolock');

import { MAX_HUNTING, AI_TICK, CATCH_GRACE, BOSS_HUNT_SEC } from './config.js';

export class Game {
  constructor({ scene, camera, renderer, world, player, audio, textures }) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.world = world;
    this.player = player;
    this.audio = audio;

    this.state = 'menu';
    this.lobby = new Lobby(scene, textures, audio);
    this.loot = new LootField(scene, world);
    this.monsters = [];

    this.seed = 0;
    this.seedText = '';
    this.cycle = 1;
    this.levelIndex = 0;       // 0..9
    this.pack = packForCycle(1);
    this.level = null;
    this.diff = null;

    this.phase = 'safe';
    this.phaseTime = 0;
    this.points = 0;
    this.items = 0;
    this.hasKey = false;
    this.battery = 100;
    this.shieldReady = false;
    this.graceTimer = 0;
    this.aiAcc = 0;
    this.noise = { x: 0, z: 0, ttl: 0, radius: 0 };
    this.decoyCooldown = 0;
    this.runCollected = 0;
    this.runRequired = 0;
    this.runValue = 0;
    this.runItems = 0;
    this.totals = { collected: 0, required: 0, value: 0, items: 0 };
    this.introStep = 0;
    this.readyState = false;
    this.previewLevel = null;
    this.tick = 0;
    this.paused = false;

    // أنظمة النسخة التانية
    this.mods = diffMods(store.difficulty);
    this.eventQueue = [];
    this.activeEvent = null;
    this.lockdownCells = [];
    this.fakeExit = null;
    this.inspection = null;
    this.darkOut = false;
    this.fogSurge = false;
    this.hideSpot = null;
    this.hidden = false;
    this.visited = new Set();
    this.minimapOn = false;
    this.shakeAmt = 0;
    this.cleanLevel = true;
    this.notesInLevel = [];
    this.boxBusy = false;

    this._wireUI();
    this._applySettings();
  }

  // ================================================================
  // التشغيل الأول
  // ================================================================
  async start() {
    await this.lobby.loadProps();
    this.lobby.build(store.cos);
    this.lobby.group.visible = false;

    this.buildCredits();
    setLang(store.lang);
    applyI18n();
    this.refreshMenu();

    if (params.has('autostart')) {
      // مدخل تجريبي: ?autostart=1&seed=N&cycle=2&level=4&lobby=1
      this.seedText = params.get('seed') || String((Math.random() * 4294967296) >>> 0);
      this.seed = seedFromText(this.seedText);
      this.cycle = Math.max(1, Number(params.get('cycle') || 1));
      this.levelIndex = Math.max(0, Math.min(9, Number(params.get('level') || 1) - 1));
      this.audio.init();
      this.audio.resume();
      if (params.has('lobby')) this.enterLobby();
      else this.beginLevel();
    } else {
      this.setState('menu');
      this.showMenuBackdrop();
    }
  }

  /** The menu and the lobby both look at the waiting room. */
  showMenuBackdrop() {
    this.world.disposeLevel();
    this.lobby.show(store.cos);
    this.camera.position.set(0.4, 1.7, 3.4);
    this.camera.rotation.set(-0.02, 0, 0, 'YXZ');
  }

  // ================================================================
  // حالة اللعبة و شاشاتها
  // ================================================================
  setState(next) {
    this.state = next;
    const show = (id, on) => $(id).classList.toggle('hidden', !on);
    show('menu', next === 'menu');
    show('settings', next === 'settings');
    show('help', next === 'help');
    show('intro', next === 'intro');
    show('lobby', next === 'lobby');
    show('hud', next === 'level' || next === 'paused');
    show('results', next === 'results');
    show('ending', next === 'ending');
    show('dead', next === 'dead');
    show('pause', next === 'paused');
    if (next !== 'level') $('titlecard').classList.add('hidden');
    if (next === 'menu' || next === 'lobby' || next === 'intro') {
      this.lobby.group.visible = true;
      if (this.lobby.avatar) this.lobby.avatar.visible = next === 'lobby';
      this.loot.clear();
      this.monsters.forEach((m) => m.deactivate());
    }
    if (next === 'menu' || next === 'intro') this.showMenuBackdrop();
  }

  // ================================================================
  // بداية الرحلة
  // ================================================================
  startRun(seedText, cycle = 1) {
    this.seedText = (seedText || '').trim();
    this.seed = this.seedText ? seedFromText(this.seedText) : ((Math.random() * 4294967296) >>> 0);
    if (!this.seedText) this.seedText = String(this.seed);
    this.cycle = cycle;
    this.levelIndex = 0;
    this.totals = { collected: 0, required: 0, value: 0, items: 0 };
    this.audio.init();
    this.audio.resume();
    this.introStep = 0;
    this.audio.flicker();
    this.setState('intro');
    this.showIntro();
  }

  showIntro() {
    this.introStep = 0;
    $('introText').textContent = t('intro.1', { company: COMPANY_NAME });
    applyI18n();
  }

  nextIntro() {
    if (this.introStep === 0) {
      this.introStep = 1;
      $('introText').textContent = t('intro.2', { company: COMPANY_NAME });
      this.audio.flicker();
      return;
    }
    // الشاشة التانية تخلص: نغمّق الشاشة و ننزل غرفة الانتظار
    this.audio.scare();
    setTimeout(() => {
      if (this.state !== 'intro') return;
      this.enterLobby();
    }, 550);
  }

  enterLobby() {
    this.pack = packForCycle(this.cycle);
    this.diff = difficulty(this.cycle, this.levelIndex + 1);
    this.readyState = false;
    this.doorOpening = 0;
    this.player.enabled = false;
    this.monsters.forEach((m) => m.deactivate());
    this.loot.clear();
    this.world.exitGroup && (this.world.exitGroup.visible = false);
    this.world.disposeLevel();
    this.lobby.show(store.cos);
    this.camera.position.set(0.4, 1.7, 3.4);
    this.camera.rotation.set(-0.02, 0, 0, 'YXZ');
    this.setState('lobby');
    this.renderLobbyPanel('cos');
    this.updateLobbyHeader();
    this.showIntercom();
    this.refreshSecretHint();
    $('readyBtn').textContent = t('lobby.ready');
    applyI18n();
  }

  readyUp() {
    if (this.state !== 'lobby') return;
    if (this.readyState) return;
    this.readyState = true;
    $('readyBtn').textContent = t('lobby.notReady');
    $('readyHint').textContent = t('lobby.waiting');
    this.audio.flicker();
    // الباب يفتح، و بعدها بنعدي منه
    this.doorOpening = 0;
    setTimeout(() => this.beginLevel(), 900);
  }

  // ================================================================
  // المراحل
  // ================================================================
  beginLevel() {
    const levelNumber = this.levelIndex + 1;
    this.pack = packForCycle(this.cycle);
    this.mods = diffMods(store.difficulty);
    this.diff = difficulty(this.cycle, levelNumber);
    this.diff.quota = Math.round(this.diff.quota * this.mods.quota);
    this.diff.monsters = Math.max(1, Math.min(8, this.diff.monsters + this.mods.monsters));
    this.diff.speedMult = +(this.diff.speedMult * this.mods.speed).toFixed(2);
    this.diff.safeSec = Math.max(6, Math.round(this.diff.safeSec * this.mods.safe));
    this.diff.dangerSec = Math.max(20, Math.round(this.diff.dangerSec * (2 - this.mods.safe)));
    // عدد الحاجات ثابت في كل المراحل: ١٠، و المفتاح واحد منهم
    this.diff.items = ITEMS_PER_LEVEL - 1;

    const rng = new RNG(levelSeed(this.seed, this.cycle * 100 + this.levelIndex));
    const genName = this.pack.generators[(rng.next() * this.pack.generators.length) | 0];
    const gen = GENERATORS.find((g) => g.name === genName) || GENERATORS[0];
    const size = Math.min(44, 22 + this.levelIndex * 2);
    const level = gen.generate(rng, this.levelIndex, size);

    const v = this.pack.visuals;
    level.index = this.levelIndex;
    level.generatorLabel = gen.label;
    level.theme = {
      id: this.pack.id,
      label: this.pack.name.en,
      wall: v.wall, floor: v.floor, ceiling: v.ceiling,
      fog: v.fog, ambient: v.ambient, light: v.light, water: v.water,
    };
    level.dark = !!v.dark;
    level.water = v.waterLevel || level.water || 0;
    level.lightScale = v.dark ? 0 : Math.max(0.4, 1 - this.levelIndex * 0.05);
    level.entityCount = this.diff.monsters;
    level.entitySpeed = this.diff.speedMult;
    level.pack = this.pack;
    level.levelName = levelName(this.pack, this.levelIndex, rng);

    this.level = level;
    this.world.setLevel(level);
    if (this.world.exitGroup) this.world.exitGroup.visible = false;

    this.player.reset(this.world.spawnWorldPos);
    this.player.yaw = this.openYaw(level, level.spawn.x, level.spawn.z);
    this.player.enabled = true;
    this.player.sensitivity = store.sensitivity;
    this.player.setFlashlight(level.dark);
    this.player.inWater = level.water > 0;
    this.player.speedScale = level.water > 0 && !hasPerm('boots') ? 0.72 : 1;
    this.audio.setTheme(level.theme);
    this.world.preloadAround(this.player.pos);

    // الحاجات + الوحوش + الورق + أماكن الاختباء
    this.loot.spawn(level, rng, this.diff.items, this.diff.itemScale || 1);
    this.placeMonsters(level);
    this.placeNotes(level, rng);
    this.placeWorkers(level);
    this.placeHidingSpots(level, rng);
    this.queueEvents();
    this.visited = new Set();
    this.darkOut = false;
    this.fogSurge = false;
    this.activeEvent = null;
    this.inspection = null;
    this.hidden = false;
    this.hideSpot = null;
    this.cleanLevel = true;

    // حالة الطور (أمان / مطاردة / خروج)
    this.phase = 'safe';
    this.phaseTime = this.diff.safeSec;
    this.points = 0;
    this.items = 0;
    this.hasKey = false;
    this.battery = 100;
    this.shieldReady = hasPerm('extra_life');
    this.graceTimer = 0;
    this.decoyCooldown = 0;
    this.runCollected = 0;
    this.runRequired = 0;

    if (this.bossRun) this.startBossFight(level);

    this.setState('level');
    this.updateHudStatic();
    this.showTitleCard();
    this.player.enabled = true;
    this.requestLock();
  }

  placeMonsters(level) {
    const roster = this.pack.monsters;
    const dist = distanceField(level, level.spawn);
    const far = [];
    for (let i = 0; i < dist.length; i++) {
      if (dist[i] >= 10) far.push([i % level.W, (i / level.W) | 0]);
    }
    const pick = () => (far.length ? far[(Math.random() * far.length) | 0] : [level.W - 2, level.H - 2]);

    this.disposeMonsters();
    for (let i = 0; i < level.entityCount; i++) {
      const type = roster[i % roster.length];
      const m = new Monster(this.scene, this.world, this.audio, type);
      m.onCatch((mon) => this.onCaught(mon));
      const [x, z] = pick();
      m.spawn(x, z, level.entitySpeed);
      m.deactivate();
      this.monsters.push(m);
    }
  }

  disposeMonsters() {
    for (const m of this.monsters) {
      this.scene.remove(m.group);
      m.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    this.monsters = [];
  }

  openYaw(level, x, z) {
    const dirs = [['N', 0, 0, -1], ['E', -Math.PI / 2, 1, 0], ['S', Math.PI, 0, 1], ['W', Math.PI / 2, -1, 0]];
    let best = 0, bestRun = -1;
    for (const [dir, yaw, dx, dz] of dirs) {
      let run = 0, cx = x, cz = z;
      while (run < 8 && !wallAt(level, cx, cz, dir)) { cx += dx; cz += dz; run++; }
      if (run > bestRun) { bestRun = run; best = yaw; }
    }
    return best;
  }

  showTitleCard() {
    const card = $('titlecard');
    $('tcName').textContent = t('level.title', { level: this.levelIndex + 1, name: this.level.levelName[isRTL() ? 'ar' : 'en'] });
    $('tcQuota').textContent = t('level.quota', { need: this.diff.quota }) + ' · ' + t('level.keyLine');
    card.classList.remove('hidden');
    card.style.animation = 'none';
    void card.offsetWidth;
    card.style.animation = '';
    clearTimeout(this._tcTimer);
    this._tcTimer = setTimeout(() => card.classList.add('hidden'), 3200);
  }

  startDanger() {
    this.phase = 'danger';
    this.phaseTime = this.diff.dangerSec;
    this.audio.scare();
    for (const m of this.monsters) {
      if (m.group.visible === false && !m.active) {
        const lv = this.level;
        const dist = distanceField(lv, lv.spawn);
        const far = [];
        for (let i = 0; i < dist.length; i++) if (dist[i] >= 10) far.push([i % lv.W, (i / lv.W) | 0]);
        const c = far.length ? far[(Math.random() * far.length) | 0] : [lv.W - 2, lv.H - 2];
        m.spawn(c[0], c[1], lv.entitySpeed);
      }
    }
    document.body.classList.add('danger');
    this.toast(t('hud.danger') + ' — ' + t('level.go'));
  }

  showExit() {
    this.phase = 'exit';
    this.phaseTime = 0;
    if (this.world.exitGroup) this.world.exitGroup.visible = true;
    this.audio.scare();
    this.toast(t('hud.exit'));
    document.body.classList.remove('danger');
  }

  // ================================================================
  // كل فريم
  // ================================================================
  update(dt) {
    this.tick += dt;
    if (this.state === 'menu' || this.state === 'settings') {
      this.lobby.update(dt);
      // حركة بطيئة في الأوضة عشان خلفية المنيو تبقى حية
      this.camera.position.x = 0.4 + Math.sin(this.tick * 0.12) * 0.6;
      this.camera.rotation.y = Math.sin(this.tick * 0.09) * 0.08;
      return;
    }
    if (this.state === 'lobby' || this.state === 'intro') {
      this.lobby.update(dt);
      if (this.doorOpening !== undefined && this.state === 'lobby' && this.readyState) {
        this.doorOpening += dt;
        this.lobby.openDoor(dt);
      }
      return;
    }
    if (this.state !== 'level' && this.state !== 'dead') return;

    // ---- جوه المرحلة ----
    this.player.update(dt);
    this.loot.update(dt, this.player.pos, (it) => this.collect(it));
    this.world.update(dt, this.player.pos);

    // البطارية
    if (this.player.flashOn) {
      const drain = hasPerm('bulb') ? 0.55 : 0.8;
      this.battery = Math.max(0, this.battery - dt * drain);
      if (this.battery <= 0 && this.player.flashOn) {
        this.player.setFlashlight(false);
        this.toast('battery empty');
      }
    }

    // الصوت اللي بتعمله خطواتك (الوحوش بتسمعه)
    this.noise.ttl = Math.max(0, this.noise.ttl - dt);
    this.decoyCooldown = Math.max(0, this.decoyCooldown - dt);
    this.graceTimer = Math.max(0, this.graceTimer - dt);

    // الأطوار
    if (this.phase === 'safe') {
      this.phaseTime -= dt;
      if (this.phaseTime <= 0) this.startDanger();
    } else if (this.phase === 'danger') {
      this.phaseTime -= dt;
      if (this.phaseTime <= 0) this.showExit();
    }

    // أنظمة النسخة التانية
    this.updateEvents(dt);
    this.updateHiding(dt);
    this.markVisited();
    this.updateCameraFeel(dt);

    // الوحوش: بتفكر ٥ مرات في الثانية، و بتمشي كل فريم
    this.aiAcc += dt;
    const thinking = this.aiAcc >= AI_TICK;
    if (thinking) this.aiAcc = 0;
    const ctx = {
      playerPos: this.player.pos,
      playerYaw: this.player.yaw,
      flashlightOn: this.player.flashOn,
      playerInWater: this.player.inWater,
      noise: this.noise,
      canHunt: (m) => this.monsters.filter((x) => x.hunting && x !== m).length < MAX_HUNTING,
    };
    let nearest = 99;
    for (const m of this.monsters) {
      if (!m.active) continue;
      if (thinking && !FREEZE) m.think(ctx);
      if (!FREEZE) m.step(dt, ctx);
      nearest = Math.min(nearest, m.distanceTo(this.player.pos));
    }
    const prox = Math.max(0, 1 - nearest / 16);
    $('vignette').style.opacity = (0.45 + prox * 0.5).toFixed(2);
    this.audio.setEntityProximity(prox * 0.9);

    // التأكد إن اللاعب وصل للباب
    if (this.phase === 'exit') {
      const d = this.world.exitDistance(this.player.pos);
      $('exitHint').classList.toggle('hidden', d > 16);
      if (d < 1.7) this.finishLevel();
    } else {
      $('exitHint').classList.add('hidden');
    }

    this.updateHud();
  }

  collect(it) {
    this.points += it.value;
    this.items += 1;
    this.runValue = (this.runValue || 0) + it.value;
    if (it.tier === 'key') this.hasKey = true;
    store.stats.itemsTotal += 1;
    this.audio.pickup();
    this.toast(`+${it.value} ${it.kind.name[isRTL() ? 'ar' : 'en']}`);
    $('keyLine').classList.toggle('hidden', !this.hasKey);
  }

  onCaught(mon) {
    if (this.state !== 'level' || GOD) return;
    if (this.graceTimer > 0) return;
    if (this.shieldReady) {
      this.shieldReady = false;
      this.graceTimer = CATCH_GRACE * 3;
      mon.deactivate();
      this.toast(t('hud.shield') + ' — used');
      this.audio.scare();
      return;
    }
    this.audio.scare();
    store.stats.deaths += 1;
    if (store.perms.squeaky) store.stats.squeakyCaught += 1;
    this.cleanLevel = false;
    this.checkAchievements();
    this.player.enabled = false;
    document.exitPointerLock?.();
    this.setState('dead');
  }

  finishLevel() {
    this.player.enabled = false;
    // مرحلة الزعيم مش بتتحسب في حصيلة الرحلة (مش مرحلة تجميع)
    if (!this.bossRun) {
      this.totals.collected += this.points;
      this.totals.required += this.diff.quota;
      this.totals.value += this.runValue || 0;
      this.totals.items += this.items;
    }
    noteBest(this.cycle, this.levelIndex + 1);
    store.stats.levelsFinished += 1;
    store.stats.maxCycle = Math.max(store.stats.maxCycle || 1, this.cycle);
    if (this.cleanLevel) store.stats.cleanLevels += 1;
    writeSave();
    this.checkAchievements();
    this.audio.flicker();

    if (this.levelIndex + 1 >= LEVELS_PER_CYCLE) {
      if (this.bossRun) {
        // خلصت مطاردة الزعيم → الرحلة خلصت
        this.bossRun = false;
        this.endCycle();
      } else if (this.totals.items < RUN_MIN_ITEMS) {
        // القاعدة: أقل من ٥٠ حاجة في آخر الرحلة = الوحوش بتموّتك
        this.runKilled();
      } else {
        this.startBoss();
      }
    } else {
      this.levelIndex += 1;
      this.enterLobby();
    }
  }

  // بعد المرحلة العاشرة: مرحلة الزعيم
  startBoss() {
    this.bossRun = true;
    this.levelIndex = LEVELS_PER_CYCLE;   // مرحلة ١١ = مرحلة الزعيم
    this.enterLobby();
  }

  // الزعيم: وحش واحد كبير، بيدخل عليك من أول لحظة، و الباب بيفتح بعد وقت
  startBossFight(level) {
    for (const m of this.monsters) m.deactivate();
    const boss = new Monster(this.scene, this.world, this.audio, 'heavy_brute');
    boss.onCatch((mon) => this.onCaught(mon));
    const dist = distanceField(level, level.spawn);
    let bx = level.W - 2, bz = level.H - 2, bestD = -1;
    for (let i = 0; i < dist.length; i++) {
      if (dist[i] > bestD) { bestD = dist[i]; bx = i % level.W; bz = (i / level.W) | 0; }
    }
    boss.spawn(bx, bz, level.entitySpeed * 1.15, true);
    boss.group.scale.setScalar(1.4);
    this.monsters.push(boss);
    this.boss = boss;
    this.phase = 'danger';
    this.phaseTime = BOSS_HUNT_SEC;
    document.body.classList.add('danger');
    this.audio.scare();
    this.toast(t('boss.intro'));
  }

  // نهاية الرحلة بموت: ما جمعتش ٥٠ حاجة، فالوحوش لحقتك
  runKilled() {
    this.player.enabled = false;
    document.exitPointerLock?.();
    const screen = $('dead');
    const title = screen.querySelector('h2');
    const body = screen.querySelector('p');
    if (title) title.setAttribute('data-i18n', 'dead.notEnough.title');
    if (body) body.setAttribute('data-i18n', 'dead.notEnough.body');
    this.deadItems = this.totals.items;
    applyI18n();
    this.audio.scare();
    this.setState('dead');
  }

  endCycle() {
    const required = this.totals.required || 1;
    const pct = Math.round((this.totals.collected / required) * 100);
    const mult = multiplierFor(pct);
    const bonus = Math.round(this.totals.value * mult * this.mods.coin);
    if (pct >= 50) addMoney(bonus);

    $('resTitle').textContent = t('results.title', { cycle: this.cycle });
    $('resItems').textContent = String(this.totals.items);
    $('resValue').textContent = String(this.totals.value);
    $('resPct').textContent = pct + t('unit.percent');
    $('resMult').textContent = '×' + mult.toFixed(1);
    $('resBonus').textContent = String(pct >= 50 ? bonus : 0);
    $('resTotal').textContent = String(store.money);
    $('perfectBadge').classList.toggle('hidden', pct < 100);
    $('nextCycleBtn').textContent = pct >= 50 ? t('results.next') : t('common.continue');
    this.setState('results');
    this.animateCounter($('resBonus'), pct >= 50 ? bonus : 0);
    this.animateCounter($('resTotal'), store.money);

    store.stats.cyclesFinished += 1;
    if (pct >= 100) store.stats.perfectRuns += 1;
    if (store.difficulty === 'nightmare') store.stats.nightmareCycles += 1;
    writeSave();
    this.checkAchievements();
    this.pendingEnding = pct >= 50 ? 'good' : 'bad';
    this.pendingPct = pct;
    this.pendingBonus = bonus;
    this.audio.flicker();
  }

  animateCounter(el, target) {
    const start = performance.now();
    const dur = 900;
    const step = () => {
      const k = Math.min(1, (performance.now() - start) / dur);
      el.textContent = String(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(step);
    };
    step();
  }

  showEnding() {
    const pct = this.pendingPct || 0;
    const good = this.pendingEnding === 'good';
    $('endTitle').textContent = t(good ? 'ending.good.title' : 'ending.bad.title');
    $('endBody').textContent = t(good ? 'ending.good.body' : 'ending.bad.body', { pct });
    $('endStats').textContent = t('ending.stats', {
      cycle: this.cycle,
      collected: this.totals.collected,
      required: this.totals.required,
    });
    $('endNextBtn').classList.toggle('hidden', !good);
    $('endAgainBtn').classList.toggle('hidden', good);
    this.setState('ending');
  }

  nextCycle() {
    this.cycle += 1;
    this.levelIndex = 0;
    this.totals = { collected: 0, required: 0, value: 0, items: 0 };
    writeSave();
    this.enterLobby();
  }

  // ================================================================
  // الشريط اللي فوق الشاشة (HUD)
  // ================================================================
  updateHudStatic() {
    $('hudCycle').textContent = t('hud.cycle', { cycle: this.cycle }) + ' · ' + t('diff.' + store.difficulty);
    $('hudLevel').textContent = this.bossRun ? t('hud.boss') : t('hud.level', { level: this.levelIndex + 1 });
    $('keyLine').classList.add('hidden');
    $('pointLine').textContent = t('hud.points', { have: this.points, need: this.diff.quota, unit: t('unit.points') });
    applyI18n();
  }

  updateHud() {
    const need = this.diff.quota;
    $('pointLine').textContent = t('hud.points', { have: this.points, need, unit: t('unit.points') });
    $('itemLine').textContent = t('hud.items', { n: this.items });
    const danger = this.phase === 'danger';
    const phaseEl = $('phaseLine');
    phaseEl.textContent = this.phase === 'safe' ? t('hud.safe') : this.phase === 'danger' ? t('hud.danger') : t('hud.exit');
    phaseEl.classList.toggle('danger', danger);
    $('phaseTimer').textContent = this.phase === 'exit' ? '—' : Math.max(0, Math.ceil(this.phaseTime)) + t('unit.sec');
    $('staminaBar').style.width = Math.max(0, Math.min(100, this.player.stamina)).toFixed(0) + '%';
    $('batteryBar').style.width = this.battery.toFixed(0) + '%';
    $('batteryBar').style.background = this.battery < 20 ? '#d1503f' : '';
  }

  toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.add('hidden'), 1600);
  }

  // ================================================================
  // واجهة غرفة الانتظار
  // ================================================================
  updateLobbyHeader() {
    $('lobbyProgress').textContent = t('lobby.cycleLevel', { cycle: this.cycle, level: this.levelIndex + 1, total: LEVELS_PER_CYCLE });
    $('moneyLine').textContent = t('lobby.money', { money: store.money, unit: t('unit.coins') });
    $('readyHint').textContent = t('lobby.waiting');
  }

  renderLobbyPanel(which) {
    const body = $('lobbyBody');
    body.innerHTML = '';
    $('tabCos').classList.toggle('on', which === 'cos');
    $('tabShop').classList.toggle('on', which === 'shop');
    $('lobby').classList.toggle('shopOpen', which === 'shop');
    // سطر الإنتركم و لوحة المتجر بيتخانقوا على نفس الشريط في شاشة
    // الموبايل، فالسطر بيتنحى و المتجر مفتوح
    if (which === 'shop') {
      const ic = $('intercom');
      if (ic) { ic.classList.add('hidden'); clearTimeout(this._paTimer); }
    }
    this.lobbyTab = which;

    if (which === 'cos') {
      const mk = (labelKey, node) => {
        const row = document.createElement('div');
        row.className = 'cosRow';
        const l = document.createElement('label');
        l.textContent = t(labelKey);
        row.append(l, node);
        body.appendChild(row);
        return row;
      };

      const suit = document.createElement('input');
      suit.type = 'color';
      suit.value = store.cos.suit;
      suit.addEventListener('input', () => {
        store.cos.suit = suit.value;
        writeSave();
        this.lobby.setCosmetics(store.cos);
      });
      mk('lobby.suit', suit);

      const hats = document.createElement('div');
      hats.className = 'chipRow';
      for (const hat of ['none', 'cap', 'helmet', 'party']) {
        const b = document.createElement('button');
        b.className = 'chip' + (store.cos.hat === hat ? ' on' : '');
        b.textContent = t('hat.' + hat);
        b.addEventListener('click', () => {
          store.cos.hat = hat;
          writeSave();
          this.lobby.setCosmetics(store.cos);
          this.renderLobbyPanel('cos');
        });
        hats.appendChild(b);
      }
      mk('lobby.hat', hats);

      const flash = document.createElement('input');
      flash.type = 'color';
      flash.value = store.cos.flash;
      flash.addEventListener('input', () => {
        store.cos.flash = flash.value;
        writeSave();
      });
      mk('lobby.flash', flash);

      const tag = document.createElement('input');
      tag.type = 'text';
      tag.maxLength = 14;
      tag.value = store.cos.tag || '';
      tag.placeholder = 'EMPLOYEE 001';
      tag.addEventListener('input', () => {
        store.cos.tag = tag.value.slice(0, 14);
        writeSave();
      });
      mk('lobby.tag', tag);

      // اللي بتملكه
      const kit = document.createElement('div');
      kit.className = 'small';
      const owned = Object.keys(store.owned).map((id) => {
        const it = SHOP_BY_ID[id];
        return it ? `${it.name[isRTL() ? 'ar' : 'en']} ×${store.owned[id]}` : null;
      }).filter(Boolean);
      const perms = Object.keys(store.perms).map((id) => {
        const it = SHOP_BY_ID[id];
        return it ? it.name[isRTL() ? 'ar' : 'en'] : null;
      }).filter(Boolean);
      kit.innerHTML = `<b>${t('lobby.inventory')}</b><br>${owned.concat(perms).join(' · ') || '—'}`;
      body.appendChild(kit);
    } else {
      this.renderShop(body);
    }
  }

  // ================================================================
  // المتجر (اتجاه C: متجر حقيقي مش ليستة تجارب)
  // ================================================================
  _shopCard(item, selected) {
    const lang = getLang();
    const card = document.createElement('button');
    card.className = 'shopCard' + (selected ? ' sel' : '');
    const owned = !!store.perms[item.id];
    const count = store.owned[item.id] || 0;
    const afford = store.money >= item.price;

    const ico = document.createElement('span');
    ico.className = 'ico';
    const file = SHOP_ICON[item.id] || 'box';
    ico.style.webkitMaskImage = `url(assets/icons/${file}.svg)`;
    ico.style.maskImage = `url(assets/icons/${file}.svg)`;

    const nm = document.createElement('span');
    nm.className = 'nm';
    nm.textContent = item.name[lang] || item.name.en;

    const pr = document.createElement('span');
    pr.className = 'pr' + (owned || afford ? '' : ' na');
    pr.textContent = String(item.price);

    const st = document.createElement('span');
    if (owned) {
      const isWorn = item.kind === 'cosmetic' && item.slot && store.cos[item.slot] === item.value;
      st.className = 'st ' + (isWorn ? 'eq' : 'own');
      st.textContent = isWorn ? t('shop.equipped') : t('shop.owned');
    } else if (count) {
      st.className = 'st own';
      st.textContent = `×${count}`;
    } else {
      st.className = 'st';
      st.textContent = '';
    }

    card.append(ico, nm, pr, st);
    card.addEventListener('click', () => {
      this.shopSel = item.id;
      // على الموبايل التفاصيل شاشة لوحدها: تختار غرض، تقراه، ترجع.
      this.shopDetailOpen = window.matchMedia('(max-width: 760px)').matches;
      this.renderLobbyPanel('shop');
    });
    return card;
  }

  _shopDetail(item) {
    const lang = getLang();
    const el = document.createElement('div');
    el.className = 'shopDetailIn';
    const owned = !!store.perms[item.id];
    const count = store.owned[item.id] || 0;

    const h = document.createElement('h3');
    h.textContent = item.name[lang] || item.name.en;
    const price = document.createElement('div');
    price.className = 'dprice';
    price.textContent = owned ? t('shop.owned') : `${item.price} ${t('shop.coins') || ''}`.trim();
    const desc = document.createElement('p');
    desc.className = 'dbody';
    desc.textContent = item.desc[lang] || item.desc.en;
    el.append(h, price, desc);

    const stats = SHOP_STATS[item.id] || [];
    if (stats.length) {
      const nums = document.createElement('div');
      nums.className = 'nums';
      for (const [label, value] of stats) {
        const row = document.createElement('div');
        const l = document.createElement('span');
        l.textContent = label[lang] || label.en;
        const v = document.createElement('b');
        v.textContent = (value && typeof value === 'object') ? (value[lang] || value.en) : value;
        row.append(l, v);
        nums.appendChild(row);
      }
      el.appendChild(nums);
    }

    const meta = document.createElement('p');
    meta.className = 'meta';
    if (item.kind === 'cosmetic') meta.textContent = t('shop.wornNotSpent');
    else if (item.kind === 'permanent') meta.textContent = t('shop.keptForever');
    else meta.textContent = t('shop.spentInRun');
    el.appendChild(meta);

    // إيه اللي هيتغير له بالعملات قبل ما يشتري
    if (!owned) {
      const after = document.createElement('div');
      after.className = 'nums after';
      const r1 = document.createElement('div');
      const l1 = document.createElement('span');
      l1.textContent = t('shop.balance');
      const v1 = document.createElement('b');
      v1.textContent = String(store.money);
      r1.append(l1, v1);
      const r2 = document.createElement('div');
      const l2 = document.createElement('span');
      l2.textContent = t('shop.afterBuy');
      const v2 = document.createElement('b');
      const left = store.money - item.price;
      v2.textContent = left >= 0 ? String(left) : t('shop.need', { n: -left });
      r2.append(l2, v2);
      after.append(r1, r2);
      el.appendChild(after);
    } else if (count) {
      const own = document.createElement('div');
      own.className = 'nums after';
      const r = document.createElement('div');
      const l = document.createElement('span');
      l.textContent = t('shop.youOwn');
      const v = document.createElement('b');
      v.textContent = String(count);
      r.append(l, v);
      own.appendChild(r);
      el.appendChild(own);
    }

    const btn = document.createElement('button');
    btn.className = 'buy' + (owned || !canBuy(item) ? ' off' : '');
    if (owned) {
      btn.textContent = t('shop.owned');
      btn.disabled = true;
    } else if (!canBuy(item)) {
      btn.textContent = t('shop.need', { n: item.price - store.money });
      btn.disabled = true;
    } else {
      btn.textContent = t('shop.buyPrice', { price: item.price, unit: t('unit.coins') });
      btn.addEventListener('click', () => {
        if (buyItem(item)) {
          this.audio.flicker();
          this.updateLobbyHeader();
          this.renderLobbyPanel('shop');
        } else {
          this.toast(t('shop.poor'));
        }
      });
    }
    el.appendChild(btn);
    return el;
  }

  renderShop(body) {
    const selId = this.shopSel && SHOP_BY_ID[this.shopSel] ? this.shopSel : SHOP[0].id;
    this.shopSel = selId;
    const phone = window.matchMedia('(max-width: 760px)').matches;

    // موبايل: غرض واحد في المرة، التفاصيل الأول، و الليستة ورا زرار رجوع
    if (phone && this.shopDetailOpen) {
      const one = document.createElement('div');
      one.className = 'shopOne';
      const back = document.createElement('button');
      back.className = 'ghost shopBack';
      back.textContent = '◂ ' + t('shop.backToList');
      back.addEventListener('click', () => {
        this.shopDetailOpen = false;
        this.renderLobbyPanel('shop');
      });
      one.appendChild(back);
      const item = SHOP_BY_ID[selId];
      if (item) one.appendChild(this._shopDetail(item));
      body.appendChild(one);
      return;
    }

    const wrap = document.createElement('div');
    wrap.className = 'shopWrap';
    const left = document.createElement('div');
    left.className = 'shopLeft';
    const detail = document.createElement('aside');
    detail.className = 'shopDetail';
    wrap.append(left, detail);
    body.appendChild(wrap);

    const sel = selId;

    const sections = [
      ['shop.sectConsumables', SHOP.filter((i) => i.kind === 'consumable')],
      ['shop.sectPermanent', SHOP.filter((i) => i.kind === 'permanent')],
      ['shop.sectCosmetic', SHOP.filter((i) => i.kind === 'cosmetic')],
    ];
    for (const [key, items] of sections) {
      const h = document.createElement('div');
      h.className = 'shopSect';
      h.textContent = t(key);
      left.appendChild(h);
      const grid = document.createElement('div');
      grid.className = 'shopGrid';
      for (const item of items) grid.appendChild(this._shopCard(item, item.id === sel));
      left.appendChild(grid);
    }

    // صندوق المفاجآت: بلوك لوحده، و صريح في اللي ممكن يديه
    const free = store.freeBoxCycle !== this.cycle;
    const boxPrice = mysteryBoxPrice(store.stats.boxesOpened, free);
    const box = document.createElement('div');
    box.className = 'shopBox';
    const txt = document.createElement('div');
    txt.className = 'txt';
    const bn = document.createElement('div');
    bn.className = 'bn';
    bn.textContent = t('shop.boxTitle');
    const bt = document.createElement('div');
    bt.className = 'bt';
    bt.textContent = t('shop.boxDesc');
    txt.append(bn, bt);
    const roll = document.createElement('button');
    roll.className = 'ghost boxRollBtn';
    roll.textContent = (free ? '0' : String(boxPrice)) + ' · ' + t('shop.boxRoll');
    roll.addEventListener('click', () => this.openMysteryBox());
    box.append(txt, roll);
    left.appendChild(box);

    const item = SHOP_BY_ID[sel];
    if (item) detail.appendChild(this._shopDetail(item));
  }

  // ================================================================
  // الإعدادات و المنيو
  // ================================================================
  refreshMenu() {
    $('bestLine').textContent = t('menu.best', { cycle: store.best.cycle, level: store.best.level });
    applyI18n();
  }

  // ================================================================
  // المساعدة / طريقة اللعب
  // ================================================================
  // السطور موجودة في strings.js بصيغة "عنوان|نص" عشان اللغتين يفضلوا في
  // ملف واحد؛ و الوحوش بتيجي من MONSTER_DEFS على طول، فالشاشة مستحيل
  // تختلف عن القواعد اللي اللعبة شغالة بيها فعلاً.
  _helpRow(label, text) {
    return `<b>${label}</b><span>${text}</span>`;
  }

  renderHelp() {
    const keys = $('helpKeys');
    keys.innerHTML = '';
    for (let i = 1; i <= 10; i++) {
      const raw = t(`help.c${i}`);
      if (!raw || raw.startsWith('help.')) break;
      const [label, text] = raw.split('|');
      const row = document.createElement('div');
      row.className = 'helpRow';
      row.innerHTML = this._helpRow(label, text || '');
      keys.appendChild(row);
    }
    const fill = (el, prefix, count) => {
      el.innerHTML = '';
      for (let i = 1; i <= count; i++) {
        const raw = t(`${prefix}${i}`);
        if (!raw || raw.startsWith(prefix)) break;
        const [lead, text] = raw.split('|');
        const li = document.createElement('li');
        li.innerHTML = `<b>${lead}</b> ${text || ''}`;
        el.appendChild(li);
      }
    };
    fill($('helpRun'), 'help.r', 8);
    fill($('helpAlive'), 'help.a', 8);
    const ents = $('helpEnts');
    ents.innerHTML = '';
    Object.keys(MONSTER_DEFS).forEach((id, i) => {
      const def = MONSTER_DEFS[id];
      const li = document.createElement('li');
      const num = String(i + 1).padStart(2, '0');
      li.innerHTML = `<b>${num} · ${def.name[getLang()] || def.name.en}</b><span>${def.hint[getLang()] || def.hint.en}</span>`;
      ents.appendChild(li);
    });
    this.setHelpPage(1);
  }

  setHelpPage(n) {
    this.helpPage = n;
    $('help').dataset.hpage = String(n);
    $('helpPageNum').textContent = t('help.page', { page: n });
    $('helpPrev').disabled = n === 1;
    $('helpNext').disabled = n === 2;
  }

  openHelp() {
    this.prevState = this.state;
    this.renderHelp();
    this.setState('help');
  }

  closeHelp() {
    this.setState('menu');
    this.refreshMenu();
  }

  // طبقة الفيلم (الحبيبات و الخطوط) كلها CSS، فالإعدادات بتعمل حاجة واحدة:
  // بتغيّر كلاس على <body>: fx-full / fx-reduced / fx-off لمستوى التأثير،
  // و quality-low بيخفف الحبيبات على الأجهزة الضعيفة.
  _applyFilmClasses() {
    const b = document.body.classList;
    b.toggle('fx-full', store.fx === 'full');
    b.toggle('fx-reduced', store.fx === 'reduced');
    b.toggle('fx-off', store.fx === 'off');
    b.toggle('quality-low', store.quality === 'low');
  }

  _applySettings() {
    this._applyFilmClasses();
    if (this.audio.master) this.audio.master.gain.value = store.volume * 0.9;
    this.player.sensitivity = 0.85 + store.sensitivity * 0.5;
    if (this.renderer) {
      const ratio = store.quality === 'low' ? 0.6 : store.quality === 'high' ? 1 : Math.min(window.devicePixelRatio || 1, 1);
      this.renderer.setPixelRatio(ratio);
    }
  }

  setQuality(q) {
    store.quality = q;
    writeSave();
    this._applySettings();
    if (this.onQuality) this.onQuality(q);
  }

  setLanguage(l) {
    store.lang = l;
    setLang(l);
    writeSave();
    applyI18n();
    this.refreshMenu();
    this.buildCredits();          // عناوين الأقسام حسب اللغة
    // اللوحات اللي بتتبني بالكود لازم تتبني تاني، مش بس العناصر اللي عليها
    // data-i18n، وإلا النصوص القديمة تفضل باللغة التانية
    this.updateLobbyHeader();
    this.renderLobbyPanel(this.lobbyTab || 'cos');
    if (this.level) { this.updateHudStatic(); this.updateHud(); }
  }

  // ================================================================
  // متفرقات
  // ================================================================
  requestLock() {
    if (document.body.classList.contains('touch')) return;   // مفيش قفل مؤشر على شاشة لمس
    if (NOLOCK) return;
    const canvas = $('scene');
    if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
  }

  pause() {
    if (this.state !== 'level') return;
    this.setState('paused');
    this.player.enabled = false;
    document.exitPointerLock?.();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.audio.resume();
    this.setState('level');
    this.player.enabled = true;
    this.requestLock();
  }

  quitToMenu() {
    this.player.enabled = false;
    document.exitPointerLock?.();
    this.monsters.forEach((m) => m.deactivate());
    this.loot.clear();
    this.world.disposeLevel();
    this.setState('menu');
    this.refreshMenu();
  }

  useDecoy() {
    if (this.state !== 'level' || this.decoyCooldown > 0) return;
    if (!consume('decoy')) { this.toast('no decoy'); return; }
    this.decoyCooldown = 1;
    const fx = Math.sin(this.player.yaw), fz = Math.cos(this.player.yaw);
    this.noise = { x: this.player.pos.x - fx * 6, z: this.player.pos.z - fz * 6, ttl: 12, radius: 18 };
    this.toast('decoy');
  }

  buildCredits() {
    const list = $('creditList');
    list.innerHTML = '';
    for (const group of CREDITS) {
      const div = document.createElement('div');
      div.className = 'creditGroup';
      const h = document.createElement('h3');
      h.textContent = group.group[isRTL() ? 'ar' : 'en'] || group.group.en;
      div.appendChild(h);
      for (const item of group.items) {
        const p = document.createElement('div');
        const name = item.url
          ? `<a href="${item.url}" target="_blank" rel="noopener">${item.name}</a>`
          : item.name;
        // الأسماء و المصادر بتفضل إنجليزي، عشان السطر يتقرا من الشمال
        // لليمين حتى جوه الصفحة العربية
        p.dir = 'ltr';
        p.innerHTML = `${name} — ${item.author} <span class="lic">[${item.licence}]</span>`;
        div.appendChild(p);
      }
      list.appendChild(div);
    }
  }

  // ================================================================
  // ربط الأزرار و المدخلات
  // ================================================================
  _wireUI() {
    // كل زرار في اللعبة بياخد نفس صوت الكليك المسجّل، من مكان واحد
    document.addEventListener('click', (e) => {
      if (e.target.closest && e.target.closest('button')) this.audio.uiClick();
    }, true);
    $('playBtn').addEventListener('click', () => this.startRun($('seedInput').value, 1));
    $('seedDice').addEventListener('click', () => {
      $('seedInput').value = String((Math.random() * 4294967296) >>> 0);
    });
    $('settingsBtn').addEventListener('click', () => {
      this.prevState = this.state;
      this.setState('settings');
      $('volRange').value = String(Math.round(store.volume * 100));
      $('sensRange').value = String(Math.round(store.sensitivity * 100));
      [...$('qualitySeg').children].forEach((b) => b.classList.toggle('on', b.dataset.q === store.quality));
      [...$('langSeg').children].forEach((b) => b.classList.toggle('on', b.dataset.l === store.lang));
    });
    $('settingsClose').addEventListener('click', () => {
      this.setState(this.prevState === 'menu' ? 'menu' : 'menu');
      this.refreshMenu();
    });
    $('volRange').addEventListener('input', (e) => {
      store.volume = Number(e.target.value) / 100;
      writeSave();
      if (this.audio.master) this.audio.master.gain.value = store.volume * 0.9;
    });
    $('sensRange').addEventListener('input', (e) => {
      store.sensitivity = Number(e.target.value) / 100;
      writeSave();
      this.player.sensitivity = 0.85 + store.sensitivity * 0.5;
    });
    $('qualitySeg').addEventListener('click', (e) => {
      const q = e.target.dataset && e.target.dataset.q;
      if (!q) return;
      [...$('qualitySeg').children].forEach((b) => b.classList.toggle('on', b === e.target));
      this.setQuality(q);
    });
    $('langSeg').addEventListener('click', (e) => {
      const l = e.target.dataset && e.target.dataset.l;
      if (!l) return;
      [...$('langSeg').children].forEach((b) => b.classList.toggle('on', b === e.target));
      this.setLanguage(l);
    });
    $('helpBtn').addEventListener('click', () => this.openHelp());
    $('helpClose').addEventListener('click', () => this.closeHelp());
    $('helpNext').addEventListener('click', () => this.setHelpPage(Math.min(2, (this.helpPage || 1) + 1)));
    $('helpPrev').addEventListener('click', () => this.setHelpPage(Math.max(1, (this.helpPage || 1) - 1)));
    $('langBtn').addEventListener('click', () => this.setLanguage(store.lang === 'ar' ? 'en' : 'ar'));
    $('creditsBtn').addEventListener('click', () => $('credits').classList.remove('hidden'));
    $('closeCredits').addEventListener('click', () => $('credits').classList.add('hidden'));

    $('intro').addEventListener('click', () => this.nextIntro());
    $('tabCos').addEventListener('click', () => this.renderLobbyPanel('cos'));
    $('tabShop').addEventListener('click', () => this.renderLobbyPanel('shop'));
    $('readyBtn').addEventListener('click', () => this.readyUp());

    $('nextCycleBtn').addEventListener('click', () => this.showEnding());
    $('endNextBtn').addEventListener('click', () => this.nextCycle());
    $('endAgainBtn').addEventListener('click', () => this.startRun('', 1));
    $('endMenuBtn').addEventListener('click', () => this.quitToMenu());
    $('deadRetry').addEventListener('click', () => {
      this.beginLevel();
    });
    $('resumeBtn').addEventListener('click', () => this.resume());
    $('quitBtn').addEventListener('click', () => this.quitToMenu());

    $('scene').addEventListener('click', () => { if (this.state === 'level') this.requestLock(); });
    document.addEventListener('pointerlockchange', () => {
      this.player.locked = document.pointerLockElement === $('scene');
      if (!this.player.locked && this.state === 'level' && !NOLOCK) this.pause();
    });

    window.addEventListener('keydown', (e) => {
      if (this.state === 'intro') { this.nextIntro(); return; }
      if (e.code === 'Escape') {
        if (this.state === 'level') this.pause();
        else if (this.state === 'paused') this.resume();
      }
      if (this.state === 'level' && e.code === 'KeyQ') this.useDecoy();
    });

    // الخطوات بتغذي دايرة الضوضاء اللي الوحوش بتسمعها
    this.player.onStep((hard) => {
      if (this.state !== 'level') return;
      const quiet = hasPerm('soles') ? 0.65 : 1;
      const loud = hasPerm('squeaky') ? 1.5 : 1;
      this.noise = {
        x: this.player.pos.x,
        z: this.player.pos.z,
        ttl: 1.2,
        radius: 9 * quiet * loud * (hard ? 1.4 : 1),
      };
    });
  }
}
