// ------------------------------------------------------------------
// game-extras.js — the second layer of systems, installed onto Game.
//
// Intercom + terminal + journal + achievements + mystery box,
// random events, hiding spots, the map device, camera feel, and the
// secret-ending hook. Kept in its own file so game.js stays readable.
// ------------------------------------------------------------------

import * as THREE from 'three';
import { CELL, wallAt } from './levels/common.js';
import { store, writeSave, addMoney } from './save.js';
import { t, applyI18n, isRTL } from './strings.js';
import { pickPA, emailsUpTo } from './messages.js';
import { NOTES, SECRET_NOTE_IDS } from './notes.js';
import { ACHIEVEMENTS, ACH_BY_ID, checkAll } from './achievements.js';
import { pickEvent, EVENTS } from './events.js';
import { SHOP_BY_ID, hasPerm, buyItem, canBuy } from './shop.js';
import { diffMods } from './themes.js';
import { addWorker } from './chars.js';
import { loadPAVoice, playPA } from './pavoice.js';

const $ = (id) => document.getElementById(id);

export function installExtras(Game) {
  Object.assign(Game.prototype, {

    // ============================================================
    // intercom + terminal + journal + achievements
    // ============================================================
    showIntercom() {
      const levelNumber = this.levelIndex + 1;
      const msg = pickPA(this.cycle, levelNumber, Math.random, this._lastPA);
      if (!msg) return;
      this._lastPA = msg.id;
      const box = $('intercom');
      $('intercomText').textContent = msg.text[isRTL() ? 'ar' : 'en'].split('{company}').join('Yellow Corp');
      // the recorded manager voice takes over as soon as its manifest is in;
      // its line is the subtitle, and the subtitle stays if the audio is off
      const token = (this._paToken = (this._paToken || 0) + 1);
      loadPAVoice().then(() => {
        if (token !== this._paToken) return;          // a newer line took over
        const clip = playPA(levelNumber);
        if (clip) $('intercomText').textContent = clip.text;
      });
      box.classList.remove('hidden');
      this.audio.flicker();
      clearTimeout(this._paTimer);
      this._paTimer = setTimeout(() => box.classList.add('hidden'), 7000);
    },

    refreshSecretHint() {
      let btn = $('secretBtn');
      const unlocked = store.secretUnlocked;
      if (unlocked && !btn) {
        btn = document.createElement('button');
        btn.id = 'secretBtn';
        btn.className = 'ghost tiny secretBtn';
        btn.textContent = t('secret.door');
        btn.addEventListener('click', () => this.startSecretEnding());
        document.querySelector('.lobbyExtra').appendChild(btn);
      } else if (!unlocked && btn) {
        btn.remove();
      }
    },

    openOverlay(title, nodes) {
      $('overlayTitle').textContent = title;
      const body = $('overlayBody');
      body.innerHTML = '';
      const list = document.createElement('div');
      list.className = 'overlayList';
      for (const n of nodes) list.appendChild(n);
      body.appendChild(list);
      $('overlay').classList.remove('hidden');
    },

    closeOverlay() { $('overlay').classList.add('hidden'); },

    openTerminal() {
      const nodes = [];
      const mails = emailsUpTo(this.levelIndex + 1);
      for (const m of mails) {
        const d = document.createElement('div');
        d.className = 'ovItem' + (store.emails.includes(m.id) ? ' got' : '');
        const b = document.createElement('b');
        b.textContent = m.subject[isRTL() ? 'ar' : 'en'];
        const sp = document.createElement('span');
        sp.textContent = m.body[isRTL() ? 'ar' : 'en'];
        d.append(b, sp);
        d.addEventListener('click', () => {
          if (!store.emails.includes(m.id)) store.emails.push(m.id);
          store.stats.emailsRead = store.emails.length;
          writeSave();
          this.checkAchievements();
          d.classList.add('got');
        });
        nodes.push(d);
      }
      if (!nodes.length) {
        const d = document.createElement('div');
        d.className = 'ovItem';
        d.innerHTML = '<span>—</span>';
        nodes.push(d);
      }
      this.openOverlay(t('lobby.terminal'), nodes);
    },

    openJournal() {
      const nodes = [];
      for (const n of NOTES) {
        const found = store.notes.includes(n.id);
        const d = document.createElement('div');
        d.className = 'ovItem' + (found ? ' got' : ' locked');
        const b = document.createElement('b');
        b.textContent = found ? n.title[isRTL() ? 'ar' : 'en'] : '???';
        const sp = document.createElement('span');
        sp.textContent = found ? n.text[isRTL() ? 'ar' : 'en'] : t('journal.locked');
        d.append(b, sp);
        nodes.push(d);
      }
      this.openOverlay(t('menu.journal'), nodes);
    },

    openAchievements() {
      const nodes = [];
      for (const a of ACHIEVEMENTS) {
        const got = !!store.ach[a.id];
        const d = document.createElement('div');
        d.className = 'ovItem' + (got ? ' got' : a.hidden && !got ? ' locked' : '');
        const b = document.createElement('b');
        b.textContent = got || !a.hidden ? a.name[isRTL() ? 'ar' : 'en'] : '???';
        const sp = document.createElement('span');
        sp.textContent = (got || !a.hidden ? a.desc[isRTL() ? 'ar' : 'en'] : '???') + '  (+' + a.coins + ')';
        d.append(b, sp);
        nodes.push(d);
      }
      this.openOverlay(t('menu.achievements'), nodes);
    },

    checkAchievements() {
      store.stats.money = store.money;
      store.stats.maxCycle = Math.max(store.stats.maxCycle || 1, this.cycle);
      store.stats.secretNotesFound = SECRET_NOTE_IDS.filter((id) => store.notes.includes(id)).length;
      store.stats.notesFound = store.notes.length;
      store.stats.emailsRead = store.emails.length;
      store.stats.secretUnlocked = store.secretUnlocked ? 1 : 0;
      const fresh = checkAll(store.stats, store.ach);
      if (!fresh.length) { writeSave(); return; }
      for (const a of fresh) {
        store.ach[a.id] = true;
        addMoney(a.coins);
        this.achToast(a);
      }
      writeSave();
      if (this.state === 'lobby') { this.updateLobbyHeader(); this.renderLobbyPanel(this.lobbyTab || 'cos'); }
    },

    achToast(a) {
      const el = $('achToast');
      el.innerHTML = '';
      const b = document.createElement('b');
      b.textContent = a.name[isRTL() ? 'ar' : 'en'];
      const s = document.createElement('div');
      s.className = 'small';
      s.textContent = a.desc[isRTL() ? 'ar' : 'en'] + ' (+' + a.coins + ')';
      el.append(b, s);
      el.classList.remove('hidden');
      clearTimeout(this._achTimer);
      this._achTimer = setTimeout(() => el.classList.add('hidden'), 4200);
    },

    // ============================================================
    // mystery box
    // ============================================================
    openMysteryBox() {
      if (this.boxBusy) return;
      const free = store.freeBoxCycle !== this.cycle;
      const price = 800 + (store.stats.boxesOpened || 0) * 250;
      if (!free) {
        if (store.money < price) { this.toast(t('shop.poor')); return; }
        addMoney(-price);
      }
      store.freeBoxCycle = this.cycle;
      store.stats.boxesOpened = (store.stats.boxesOpened || 0) + 1;
      this.boxBusy = true;
      $('boxReveal').classList.remove('hidden');
      const roll = $('boxRoll');
      roll.className = 'boxRoll';
      roll.textContent = '?';
      $('boxResult').textContent = '';
      const started = performance.now();
      const spin = setInterval(() => { roll.textContent = '?♦?'.slice((Math.random() * 3) | 0, 3); }, 90);
      setTimeout(() => {
        clearInterval(spin);
        roll.classList.add('done');
        const reward = this.rollBox();
        roll.textContent = reward.icon;
        roll.className = 'boxRoll done rare-' + reward.rarity;
        $('boxResult').textContent = reward.label;
        this.boxBusy = false;
        writeSave();
        this.updateLobbyHeader();
        this.renderLobbyPanel(this.lobbyTab || 'cos');
        this.checkAchievements();
      }, 1400);
    },

    rollBox() {
      const r = Math.random();
      const pick = (arr) => arr[(Math.random() * arr.length) | 0];
      const cosmetics = ['hat_cap', 'hat_party', 'hat_helmet', 'horn', 'squeaky', 'mustache', 'dance'];
      const consumables = ['battery', 'almond_water', 'decoy', 'glowstick'];
      if (r < 0.6) {
        if (Math.random() < 0.4) {
          const coins = 150 + ((Math.random() * 250) | 0);
          addMoney(coins);
          return { rarity: 'common', icon: '◉', label: '+' + coins + ' ' + t('lobby.money', { money: '' }).trim() };
        }
        const id = pick(cosmetics);
        if (store.perms[id]) { addMoney(300); return { rarity: 'common', icon: '◉', label: '+300 (duplicate)' }; }
        store.perms[id] = true;
        return { rarity: 'common', icon: '◉', label: SHOP_BY_ID[id].name[isRTL() ? 'ar' : 'en'] };
      }
      if (r < 0.85) {
        const id = pick(consumables);
        store.owned[id] = (store.owned[id] || 0) + 1;
        return { rarity: 'uncommon', icon: '◈', label: SHOP_BY_ID[id].name[isRTL() ? 'ar' : 'en'] };
      }
      if (r < 0.97) {
        if (Math.random() < 0.5) {
          store.owned.shield = (store.owned.shield || 0) + 1;
          return { rarity: 'rare', icon: '◆', label: SHOP_BY_ID.shield.name[isRTL() ? 'ar' : 'en'] };
        }
        const coins = 900 + ((Math.random() * 900) | 0);
        addMoney(coins);
        return { rarity: 'rare', icon: '◆', label: '+' + coins };
      }
      if (Math.random() < 0.75) {
        const perms = ['carry', 'soles', 'boots', 'bulb'];
        const id = pick(perms.filter((p) => !store.perms[p]).length ? perms.filter((p) => !store.perms[p]) : perms);
        store.perms[id] = true;
        return { rarity: 'legendary', icon: '★', label: SHOP_BY_ID[id].name[isRTL() ? 'ar' : 'en'] };
      }
      addMoney(1500);
      return { rarity: 'legendary', icon: '★', label: '+1500' };
    },

    // ============================================================
    // random events
    // ============================================================
    queueEvents() {
      this.eventQueue = [];
      const chance = 0.5 * this.mods.events + (this.cycle - 1) * 0.1;
      const count = Math.random() < chance ? 2 : 1;
      const used = [];
      const total = this.diff.safeSec + this.diff.dangerSec;
      for (let i = 0; i < count; i++) {
        const ev = pickEvent(this.cycle, used);
        if (!ev) break;
        used.push(ev.id);
        this.eventQueue.push({ ev, t: 6 + Math.random() * Math.max(4, total - 12) });
      }
      this.eventQueue.sort((a, b) => a.t - b.t);
    },

    updateEvents(dt) {
      if (this.eventQueue.length) {
        this.eventQueue[0].t -= dt;
        if (this.eventQueue[0].t <= 0) {
          const { ev } = this.eventQueue.shift();
          this.startEvent(ev);
        }
      }
      if (this.activeEvent) {
        this.activeEvent.t -= dt;
        if (this.activeEvent.t <= 0) this.endEvent();
      }
      if (this.inspection) {
        const p = this.player.pos;
        this.inspection.t -= dt;
        const moved = Math.hypot(p.x - this.inspection.x, p.z - this.inspection.z);
        if (moved > 1.2) {
          const fine = Math.min(store.money, 200);
          addMoney(-fine);
          this.toast(t('event.inspectionFail', { n: fine }));
          this.inspection = null;
        } else if (this.inspection.t <= 0) {
          this.inspection = null;
          store.stats.eventsSurvived += 1;
          this.toast(t('event.inspectionPass'));
          this.checkAchievements();
        }
      }
      if (this.fakeExit) {
        const d = Math.hypot(this.fakeExit.position.x - this.player.pos.x, this.fakeExit.position.z - this.player.pos.z);
        if (d < 1.8) {
          this.clearFakeExit();
          this.player.pos.set(this.world.spawnWorldPos.x, 1.62, this.world.spawnWorldPos.z);
          this.player.syncCamera();
          this.battery = Math.max(0, this.battery - 25);
          this.shake(0.8);
          this.toast(t('event.fakeExit'));
        }
      }
    },

    startEvent(ev) {
      if (!ev) return;
      this.activeEvent = { ev, t: ev.duration || 1 };
      this.toast(ev.message[isRTL() ? 'ar' : 'en']);
      this.audio.flicker();
      try { ev.start && ev.start(this); } catch (e) { console.warn('[event]', ev.id, e.message); }
    },

    endEvent() {
      const ev = this.activeEvent && this.activeEvent.ev;
      if (ev && ev.end) { try { ev.end(this); } catch (e) { /* ignore */ } }
      this.activeEvent = null;
      store.stats.eventsSurvived += 1;
      this.checkAchievements();
    },

    setDarkOut(on) {
      this.darkOut = on;
      for (const l of this.world.lightPool || []) l.intensity = on ? 0 : (l.userData.base || l.intensity);
      if (this.world.ambient) this.world.ambient.intensity = on ? 0.25 : this.world.ambient.intensity;
    },

    setFogSurge(on) {
      this.fogSurge = on;
      if (!this.scene.fog) return;
      this.scene.fog.density = on ? Math.min(0.14, this.level.theme.fog.density * 2.2) : this.level.theme.fog.density;
    },

    setEdge(x, z, dir, value) {
      const lv = this.level;
      if (dir === 'E' && x < lv.W - 1) lv.E[z * lv.W + x] = value;
      if (dir === 'W' && x > 0) lv.E[z * lv.W + (x - 1)] = value;
      if (dir === 'S' && z < lv.H - 1) lv.S[z * lv.W + x] = value;
      if (dir === 'N' && z > 0) lv.S[(z - 1) * lv.W + x] = value;
      const cx = Math.floor(x / 8), cz = Math.floor(z / 8);
      this.world.disposeChunk(cx + ',' + cz);
      this.world.buildChunk(cx, cz);
    },

    spawnFakeExit() {
      this.clearFakeExit();
      const lv = this.level;
      const cx = 2 + ((Math.random() * (lv.W - 4)) | 0);
      const cz = 2 + ((Math.random() * (lv.H - 4)) | 0);
      const g = new THREE.Group();
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.12),
        new THREE.MeshBasicMaterial({ color: 0x8ef0a0 }));
      door.position.y = 1.05;
      g.add(door);
      g.position.set(cx * CELL + CELL / 2, 0, cz * CELL + CELL / 2);
      this.scene.add(g);
      this.fakeExit = g;
    },

    clearFakeExit() {
      if (this.fakeExit) {
        this.scene.remove(this.fakeExit);
        this.fakeExit.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
        this.fakeExit = null;
      }
    },

    startInspection(secs) {
      this.inspection = { t: secs, x: this.player.pos.x, z: this.player.pos.z };
    },

    swapItems() {
      let n = 0;
      for (const it of this.loot.items) {
        if (it.taken) continue;
        if (Math.random() < 0.5) { it.value = 1; it.kind = { id: 'trash', name: { en: 'Trash', ar: 'زبالة' }, color: 0x777777 }; it.tier = 'common'; n++; }
      }
      this.loot._refreshColors();
      this.toast(t('event.swap', { n }));
    },

    shake(amount) { this.shakeAmt = Math.min(1.2, this.shakeAmt + amount); },

    // ============================================================
    // notes
    // ============================================================
    placeNotes(level, rng) {
      this.notesInLevel = [];
      // one note, sometimes two, well away from the spawn
      const count = rng.next() < 0.35 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const remaining = NOTES.filter((n) => !this.notesInLevel.some((x) => x.note.id === n.id));
        if (!remaining.length) break;
        const note = remaining[(rng.next() * remaining.length) | 0];
        const cx = 2 + ((rng.next() * (level.W - 4)) | 0);
        const cz = 2 + ((rng.next() * (level.H - 4)) | 0);
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.44),
          new THREE.MeshBasicMaterial({ color: 0xf3e9c8, side: THREE.DoubleSide }));
        mesh.position.set(cx * CELL + CELL / 2, 0.9, cz * CELL + CELL / 2);
        mesh.rotation.x = -Math.PI / 2.6;
        this.scene.add(mesh);
        this.notesInLevel.push({ note, mesh });
      }
    },

    checkNotes() {
      if (!this.notesInLevel.length) return;
      for (const entry of this.notesInLevel) {
        if (entry.read) continue;
        const d = Math.hypot(entry.mesh.position.x - this.player.pos.x, entry.mesh.position.z - this.player.pos.z);
        if (d < 1.4) {
          entry.read = true;
          this.scene.remove(entry.mesh);
          if (!store.notes.includes(entry.note.id)) store.notes.push(entry.note.id);
          store.stats.notesFound = store.notes.length;
          const secrets = SECRET_NOTE_IDS.filter((id) => store.notes.includes(id)).length;
          store.stats.secretNotesFound = secrets;
          if (secrets >= SECRET_NOTE_IDS.length && !store.secretUnlocked) {
            store.secretUnlocked = true;
            this.toast(t('secret.unlocked'));
          }
          writeSave();
          this.readNote(entry.note);
          this.checkAchievements();
        }
      }
    },

    readNote(note) {
      $('noteTitle').textContent = note.title[isRTL() ? 'ar' : 'en'];
      $('noteText').textContent = note.text[isRTL() ? 'ar' : 'en'];
      $('noteCard').classList.remove('hidden');
      this.audio.flicker();
    },

    // ============================================================
    // hiding spots
    // ============================================================
    placeHidingSpots(level, rng) {
      this.hideSpots = [];
      const n = 4 + ((rng.next() * 3) | 0);
      const mat = new THREE.MeshStandardMaterial({ color: 0x2b3326, roughness: 0.85, metalness: 0.15 });
      const OPEN = [['E', 1, 0], ['W', -1, 0], ['S', 0, 1], ['N', 0, -1]];
      for (let i = 0; i < n; i++) {
        const cx = 2 + ((rng.next() * (level.W - 4)) | 0);
        const cz = 2 + ((rng.next() * (level.H - 4)) | 0);
        // face the open side of the cell: the locker's door looks at the corridor
        const open = OPEN.filter(([dir]) => !wallAt(level, cx, cz, dir));
        const pick = open.length ? open[(rng.next() * open.length) | 0] : ['E', 1, 0];
        const yaw = Math.atan2(-pick[1], -pick[2]);   // face away from the back wall
        const g = new THREE.Group();
        const W = 0.9, H = 2.0, D = 0.6, t = 0.05;
        const panel = (w, h, d, x, y, z) => {
          const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
          m.position.set(x, y, z);
          g.add(m);
        };
        panel(W, H, t, 0, 0, -D / 2);            // back
        panel(t, H, D, -W / 2, 0, 0);            // left
        panel(t, H, D, W / 2, 0, 0);             // right
        panel(W, t, D, 0, H / 2, 0);             // top
        panel(W, t, D, 0, -H / 2, 0);            // floor
        g.position.set(cx * CELL + CELL / 2, 1.0, cz * CELL + CELL / 2);
        g.rotation.y = yaw;
        this.scene.add(g);
        this.hideSpots.push({ x: g.position.x, z: g.position.z, yaw, mesh: g });
      }
    },

    placeWorkers(level) {
      // company staff standing in the level: one waiting by the exit door,
      // one near the spawn. They are scenery, not a threat.
      if (!this.workerGroup) {
        this.workerGroup = new THREE.Group();
        this.scene.add(this.workerGroup);
      }
      this.workerGroup.clear();
      const e = level.exit || { x: level.W - 2, z: level.H - 2 };
      addWorker(this.workerGroup, e.x * CELL + CELL / 2 + 0.9, e.z * CELL + CELL / 2, Math.PI);
      const s = level.spawn || { x: 1, z: 1 };
      addWorker(this.workerGroup, s.x * CELL + CELL / 2 - 1.2, s.z * CELL + CELL * 1.5, 0.4, 'lowpoly');
    },

    nearestHideSpot() {
      let best = null, bestD = 2.4;
      for (const s of this.hideSpots || []) {
        const d = Math.hypot(s.x - this.player.pos.x, s.z - this.player.pos.z);
        if (d < bestD) { bestD = d; best = s; }
      }
      return best;
    },

    tryHide() {
      if (this.state !== 'level') return;
      if (this.hidden) { this.exitHide(false); this.audio.door(true); return; }
      const spot = this.nearestHideSpot();
      if (!spot) return;
      this.hidden = true;
      this.hideSpot = spot;
      this.audio.door(false);                    // the locker door shuts
      this.player.enabled = false;
      this.player.pitch = 0;
      this.player.yaw = spot.yaw;                 // look out through the door
      this.hideBaseYaw = spot.yaw;
      this.player.pos.set(spot.x, 1.42, spot.z);
      this.player.syncCamera();
      if (!this.hideLight) {
        this.hideLight = new THREE.PointLight(0xffe6b8, 0.9, 7, 2);
        this.camera.add(this.hideLight);
        if (!this.camera.parent) this.scene.add(this.camera);
      }
      this.hideLight.intensity = 0.9;
      $('hideMask').classList.remove('hidden');
      // monsters that can see you right now know where you went
      this.hideSeenBy = (this.monsters || []).filter((m) => m.active &&
        m.distanceTo(this.player.pos) < m.def.sight &&
        this.world.lineOfSight(m.pos.x, m.pos.z, this.player.pos.x, this.player.pos.z));
      store.stats.hidesTotal += 1;
      writeSave();
      this.toast(t('hide.inside'));
    },

    exitHide(forced) {
      if (!this.hidden) return;
      this.hidden = false;
      this.player.enabled = true;
      if (this.hideLight) this.hideLight.intensity = 0;
      $('hideMask').classList.add('hidden');
      if (forced) this.toast(t('hide.opened'));
      if (this.hideSeenBy && this.hideSeenBy.length) {
        for (const m of this.hideSeenBy) { m.hunting = true; m.huntTimer = 8; }
      }
      this.hideSeenBy = [];
    },

    updateHiding(dt) {
      const prompt = $('hidePrompt');
      if (this.state !== 'level') { prompt.classList.add('hidden'); return; }
      if (this.hidden) {
        // narrow slit view, limited look, stamina drains
        this.player.stamina = Math.max(0, this.player.stamina - dt * 7);
        const lim = 0.34;
        let dy = this.player.yaw - this.hideBaseYaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        if (Math.abs(dy) > lim) this.player.yaw = this.hideBaseYaw + Math.sign(dy) * lim;
        this.player.syncCamera();
        // a monster that saw you enter comes and opens it
        if (this.hideSeenBy && this.hideSeenBy.length) {
          for (const m of this.hideSeenBy) {
            if (m.distanceTo(this.player.pos) < 2.2) { this.exitHide(true); break; }
          }
        } else if (this.player.stamina <= 0) {
          this.exitHide(true);
        }
        // monsters that did not see you walk past without noticing
        for (const m of this.monsters) {
          if (!m.active || (this.hideSeenBy || []).includes(m)) continue;
          const d = m.distanceTo(this.player.pos);
          if (d < 4 && m.hunting) { m.hunting = false; m.path = []; store.stats.hidesPassed += 1; }
        }
        prompt.textContent = t('hide.promptOut');
        prompt.classList.remove('hidden');
      } else {
        const spot = this.nearestHideSpot();
        if (spot) {
          prompt.textContent = t('hide.promptIn');
          prompt.classList.remove('hidden');
        } else prompt.classList.add('hidden');
      }
      this.checkNotes();
    },

    // ============================================================
    // map device
    // ============================================================
    toggleMinimap() {
      this.minimapOn = !this.minimapOn;
      $('minimap').classList.toggle('hidden', !this.minimapOn);
      if (this.minimapOn) this.drawMinimap();
    },

    markVisited() {
      const lv = this.level;
      if (!lv) return;
      const cx = Math.floor(this.player.pos.x / CELL), cz = Math.floor(this.player.pos.z / CELL);
      for (let dz = -3; dz <= 3; dz++) {
        for (let dx = -3; dx <= 3; dx++) {
          if (dx * dx + dz * dz > 10) continue;
          const x = cx + dx, z = cz + dz;
          if (x < 0 || z < 0 || x >= lv.W || z >= lv.H) continue;
          this.visited.add(x + ',' + z);
        }
      }
      if (this.minimapOn && (this.tick % 0.2) < 0.05) this.drawMinimap();
    },

    drawMinimap() {
      const cv = $('minimap');
      if (!cv || !this.level) return;
      const ctx = cv.getContext('2d');
      const lv = this.level;
      const size = cv.width;
      const scale = size / Math.max(lv.W, lv.H);
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = 'rgba(4,8,4,0.9)';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = 'rgba(120, 200, 140, 0.35)';
      for (const key of this.visited) {
        const [x, z] = key.split(',').map(Number);
        ctx.fillRect(x * scale, z * scale, Math.max(1, scale - 0.5), Math.max(1, scale - 0.5));
      }
      // player arrow
      const px = (this.player.pos.x / CELL) * scale;
      const pz = (this.player.pos.z / CELL) * scale;
      ctx.save();
      ctx.translate(px, pz);
      ctx.rotate(-this.player.yaw);
      ctx.fillStyle = '#e8d27a';
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(3.4, 4);
      ctx.lineTo(-3.4, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // exit marker only once the door exists
      if (this.phase === 'exit' && this.world.level) {
        const ex = (this.world.level.exit.x + 0.5) * scale;
        const ez = (this.world.level.exit.z + 0.5) * scale;
        const blink = (Math.sin(performance.now() / 220) + 1) / 2;
        ctx.fillStyle = 'rgba(142,240,160,' + (0.35 + blink * 0.65) + ')';
        ctx.beginPath();
        ctx.arc(ex, ez, 3 + blink * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(142,240,160,0.25)';
      ctx.strokeRect(0.5, 0.5, size - 1, size - 1);
    },

    // ============================================================
    // camera feel
    // ============================================================
    updateCameraFeel(dt) {
      const fx = store.fx || 'full';
      const sprinting = this.player.isSprinting && this.player.enabled;
      const targetFov = this.hidden ? 52 : 74 + (sprinting ? 5 : 0) - (this.minimapOn ? 3 : 0);
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 4);
      this.camera.updateProjectionMatrix();
      if (fx !== 'off' && this.shakeAmt > 0.001) {
        const a = this.shakeAmt * (fx === 'reduced' ? 0.012 : 0.03);
        this.camera.rotation.z = Math.sin(performance.now() * 0.05) * a;
        this.camera.rotation.x += Math.sin(performance.now() * 0.071) * a * 0.6;
        this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.6);
      } else {
        this.camera.rotation.z = 0;
      }
      const grain = fx === 'off' ? 0 : (this.phase === 'danger' ? 0.34 : 0.16) * (fx === 'reduced' ? 0.45 : 1);
      $('fxOverlay').style.opacity = grain.toFixed(2);
      $('vignette').style.opacity = fx === 'off' ? '0.3' : (this.phase === 'danger' ? '0.85' : '0.55');
    },

    // ============================================================
    // secret ending: the door that is not on the plan
    // Five beats, then a choice. Both choices are real endings; neither
    // drops the player back into the loop without telling them why.
    // ============================================================
    startSecretEnding() {
      this.player.enabled = false;
      $('overlay').classList.add('hidden');
      const panel = $('ending').querySelector('.panel');
      panel.classList.add('secretScene');
      $('endTitle').textContent = t('secret.title');
      const body = $('endBody');
      body.innerHTML = '';
      $('endStats').textContent = '';
      $('endNextBtn').classList.add('hidden');
      $('endAgainBtn').classList.add('hidden');
      $('endMenuBtn').classList.add('hidden');
      const row = panel.querySelector('.row2');
      row.innerHTML = '';
      this.setState('ending');
      this.audio.scare();

      const beats = ['secret.p1', 'secret.p2', 'secret.p3', 'secret.p4', 'secret.p5'];
      let i = 0;
      clearTimeout(this._secretTimer);
      const advance = () => {
        if (i >= beats.length) { this.secretChoice(panel, row); return; }
        const p = document.createElement('p');
        p.className = 'beat';
        p.textContent = t(beats[i++]);
        body.appendChild(p);
        requestAnimationFrame(() => p.classList.add('in'));
        this._secretTimer = setTimeout(advance, 2600);
      };
      this._secretAdvance = () => { clearTimeout(this._secretTimer); advance(); };
      $('ending').addEventListener('click', this._secretAdvance);
      advance();
    },

    secretChoice(panel, row) {
      const self = this;
      const finish = (kind) => {
        $('ending').removeEventListener('click', this._secretAdvance);
        clearTimeout(this._secretTimer);
        const body = $('endBody');
        body.innerHTML = '';
        const p = document.createElement('p');
        p.className = 'beat in';
        p.textContent = t(kind === 'out' ? 'secret.out' : 'secret.stay');
        body.appendChild(p);
        $('endStats').textContent = t('secret.stats', {
          notes: store.notes.length,
          total: NOTES.length,
          cycles: store.stats.cyclesFinished || 0,
        });
        store.stats.secretUnlocked = 1;
        store.stats.secretEndings = (store.stats.secretEndings || 0) + 1;
        writeSave();
        row.innerHTML = '';
        const back = document.createElement('button');
        back.className = 'primary';
        back.textContent = t('ending.menu');
        back.addEventListener('click', () => self.quitToMenu());
        row.appendChild(back);
      };
      row.innerHTML = '';
      const out = document.createElement('button');
      out.className = 'primary';
      out.textContent = t('secret.choiceOut');
      out.addEventListener('click', (e) => { e.stopPropagation(); finish('out'); });
      const stay = document.createElement('button');
      stay.className = 'ghost';
      stay.textContent = t('secret.choiceStay');
      stay.addEventListener('click', (e) => { e.stopPropagation(); finish('stay'); });
      row.append(out, stay);
    },

    // ============================================================
    // difficulty switch
    // ============================================================
    setDifficulty(key) {
      store.difficulty = key;
      this.mods = diffMods(key);
      writeSave();
    },
  });

  // ---- wire the new buttons once, from main.js
  Game.prototype.wireExtras = function wireExtras() {
    const self = this;
    $('diffSeg').addEventListener('click', (e) => {
      const d = e.target.dataset && e.target.dataset.d;
      if (!d) return;
      [...$('diffSeg').children].forEach((b) => b.classList.toggle('on', b === e.target));
      self.setDifficulty(d);
      self.refreshMenu();
    });
    $('fxSeg').addEventListener('click', (e) => {
      const f = e.target.dataset && e.target.dataset.fx;
      if (!f) return;
      [...$('fxSeg').children].forEach((b) => b.classList.toggle('on', b === e.target));
      store.fx = f;
      writeSave();
    });
    $('journalBtn').addEventListener('click', () => self.openJournal());
    $('achBtn').addEventListener('click', () => self.openAchievements());
    $('journalBtnLobby').addEventListener('click', () => self.openJournal());
    $('terminalBtn').addEventListener('click', () => self.openTerminal());
    $('boxBtn').addEventListener('click', () => self.openMysteryBox());
    $('overlayClose').addEventListener('click', () => self.closeOverlay());
    $('noteClose').addEventListener('click', () => $('noteCard').classList.add('hidden'));
    $('boxClose').addEventListener('click', () => $('boxReveal').classList.add('hidden'));

    window.addEventListener('keydown', (e) => {
      if (self.state === 'level') {
        if (e.code === 'KeyE') { self.tryHide(); e.preventDefault(); }
        if (e.code === 'KeyM') { self.toggleMinimap(); e.preventDefault(); }
        if (e.code === 'KeyV') { self.toast('♪'); }
        // debug helpers
        if (e.code === 'F1') self.startEvent(EVENTS[(Math.random() * EVENTS.length) | 0]);
        if (e.code === 'F2') { store.secretUnlocked = true; self.refreshSecretHint(); self.toast('secret unlocked'); }
        if (e.code === 'F3') { store.money += 5000; writeSave(); self.updateLobbyHeader(); }
      }
    });
  };
}
