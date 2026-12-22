// 60 FPS Walkable HD-2D City Engine — WASD / Arrows / Click-to-Walk, Companion Followers, Depth-Sorted Sprites & Proximity Interact

import { WORLD_SHOPS } from './data/worldData.js';
import { sfx } from './sfx.js';

const CITY_CONFIGS = {
  banaue_aerie: {
    bgUrl: './assets/city_banaue.jpg',
    spawn: { x: 34, y: 72 },
    bounds: { minX: 7, maxX: 90, minY: 32, maxY: 88 },
    ambient: 'morning',
    hasEagle: true,
    glows: [
      { x: 42, y: 34, r: 90, color: 'rgba(255, 224, 130, 0.22)' },
      { x: 58, y: 46, r: 85, color: 'rgba(255, 168, 72, 0.24)' },
      { x: 14, y: 45, r: 72, color: 'rgba(130, 245, 232, 0.18)' },
    ],
    strollers: [
      { spriteKey: 'elowen', x1: 18, y1: 68, x2: 46, y2: 76, speed: 4.5, lines: ['Quiet morning above the clouds!', 'Mina has fresh Triad cards today.', 'Haribon is soaring high!'] },
      { spriteKey: 'soldier', x1: 52, y1: 64, x2: 74, y2: 68, speed: 5.2, lines: ['Keeping watch on the South Arch.', 'Stay sharp near the bridge!', 'The Aerie stands with you, Tala!'] },
    ],
  },
  port_solis: {
    bgUrl: './assets/city_solis.jpg',
    spawn: { x: 40, y: 74 },
    bounds: { minX: 8, maxX: 92, minY: 40, maxY: 89 },
    ambient: 'golden',
    hasEagle: false,
    glows: [
      { x: 18, y: 46, r: 105, color: 'rgba(255, 214, 108, 0.26)' },
      { x: 68, y: 44, r: 95, color: 'rgba(255, 138, 62, 0.26)' },
      { x: 50, y: 40, r: 88, color: 'rgba(110, 238, 224, 0.18)' },
    ],
    strollers: [
      { spriteKey: 'enemy_archer', x1: 22, y1: 64, x2: 48, y2: 68, speed: 5.0, lines: ['Gilded Lantern Cup is heating up!', 'Ever played Same + Combo?', 'Watch out for Dorian’s deck!'] },
      { spriteKey: 'soldier', x1: 58, y1: 72, x2: 78, y2: 74, speed: 4.4, lines: ['Corsair Brass is taxing the piers!', 'Master Ren’s +3 anvil works wonders.', 'Airships inbound from Aurelia!'] },
    ],
  },
  watchtower_outpost: {
    bgUrl: './assets/city_watchtower.jpg',
    spawn: { x: 26, y: 72 },
    bounds: { minX: 8, maxX: 92, minY: 25, maxY: 88 },
    ambient: 'dusk',
    hasEagle: false,
    glows: [
      { x: 64, y: 24, r: 115, color: 'rgba(104, 244, 255, 0.30)' },
      { x: 48, y: 58, r: 85, color: 'rgba(255, 158, 72, 0.24)' },
      { x: 82, y: 60, r: 80, color: 'rgba(255, 198, 96, 0.20)' },
    ],
    strollers: [
      { spriteKey: 'soldier', x1: 24, y1: 76, x2: 62, y2: 74, speed: 4.8, lines: ['The Sky-Anchor hums louder at dusk.', 'Arch-Mage Ignis sighted on Ashen Ridge!', 'Lucian’s lance saved half the ridge.'] },
    ],
  },
  observatory_quarter: {
    bgUrl: './assets/city_observatory.jpg',
    spawn: { x: 34, y: 72 },
    bounds: { minX: 10, maxX: 90, minY: 40, maxY: 88 },
    ambient: 'dawn',
    hasEagle: false,
    glows: [
      { x: 56, y: 66, r: 100, color: 'rgba(255, 224, 128, 0.26)' },
      { x: 40, y: 50, r: 95, color: 'rgba(128, 196, 255, 0.24)' },
      { x: 76, y: 42, r: 105, color: 'rgba(255, 232, 160, 0.22)' },
    ],
    strollers: [
      { spriteKey: 'enemy_mage', x1: 22, y1: 74, x2: 52, y2: 78, speed: 4.0, lines: ['The brass astrolabe predicts dawn.', 'Circle of Four meets tonight!', 'Corvus knows every flaw in the Citadel.'] },
    ],
  },
  mist_hollow: {
    bgUrl: './assets/city_mist_hollow.jpg',
    spawn: { x: 42, y: 70 },
    bounds: { minX: 10, maxX: 92, minY: 42, maxY: 86 },
    ambient: 'mist',
    hasEagle: true,
    glows: [
      { x: 16, y: 52, r: 100, color: 'rgba(255, 236, 152, 0.28)' },
      { x: 67, y: 45, r: 110, color: 'rgba(130, 248, 232, 0.26)' },
      { x: 36, y: 46, r: 96, color: 'rgba(255, 224, 130, 0.24)' },
    ],
    strollers: [],
  },
};

const COMPANION_BANTER = {
  kaelen: ['Stay sharp—and keep your coin close.', 'Think anyone here plays high-stakes Triad?', 'Good wind for a sky-ship today!'],
  astrid: ['The people here deserve peace, Tala.', 'My shield stands ready beside you.', 'Let us check on the guards too.'],
  lucian: ['Quiet towns make me twitchy.', 'Notice the high vantage points around here?', 'Let’s move before dusk hits.'],
  elowen: ['The lantern light feels warm here.', 'Remember to stock up on herbs and wards.', 'What a lovely breeze!'],
  corvus: ['Hmm… faint Sky-Anchor resonance nearby.', 'Do not linger too long, Falconer.', 'Check the stalls for rare runes.'],
  vaan: ['Whoa—look at this place! Treasure’s gotta be close!', 'Bet I can beat anyone here at Triad!', 'Hey Tala, race you to the pier!'],
};

const imageCache = new Map();
function getCachedBgImage(url) {
  if (imageCache.has(url)) return imageCache.get(url);
  const img = new Image();
  img.src = url;
  imageCache.set(url, img);
  return img;
}

export class CityWalkEngine {
  constructor({ canvas, game, city, onInteractSpot, onInteractSecret, onOpenMap, isPaused }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.city = city;
    this.cfg = CITY_CONFIGS[city.id] || CITY_CONFIGS.banaue_aerie;
    this.onInteractSpot = onInteractSpot;
    this.onInteractSecret = onInteractSecret;
    this.onOpenMap = onOpenMap;
    this.isPaused = isPaused;

    this.bgImg = getCachedBgImage(this.cfg.bgUrl);

    // Player (Tala) position in normalized 0..100 stage coordinates
    // Persist last position per city during session so closing a shop keeps Tala right outside the door!
    const savedPos = game.__cityPosCache?.[city.id];
    this.player = {
      x: savedPos ? savedPos.x : this.cfg.spawn.x,
      y: savedPos ? savedPos.y : this.cfg.spawn.y,
      facing: 'right',
      facingScale: 1,
      moving: false,
      sprinting: false,
      walkCycle: 0,
      stepCooldown: 0,
      afterimageCooldown: 0,
      squashX: 1,
      squashY: 1,
      wasAirborne: false,
    };

    // Silky 2.5D camera parallax offset (overscales painted backdrop slightly)
    this.panX = 0;
    this.panY = 0;

    // Sprint ghost afterimages, NPC greeting hops & companion banter
    this.afterimages = [];
    this.npcAnimState = new Map();
    this.companionBanter = { timer: 4.5, vis: 0, heroId: null, line: '' };

    // Breadcrumb trail for up to 2 companion followers (e.g. Kaelen & Astrid!)
    this.trail = [];
    for (let i = 0; i < 48; i++) {
      this.trail.push({ x: this.player.x - i * 0.14, y: this.player.y, facing: 'right' });
    }

    // Click-to-walk target + pending arrival interaction
    this.walkTarget = null; // { x, y, spot?, secret? }
    this.clickRipples = [];
    this.dustPuffs = [];
    this.ambientMotes = this.createAmbientMotes(this.cfg.ambient);
    this.hoverPos = null;
    this.strollers = (this.cfg.strollers || []).map((st, idx) => ({
      ...st,
      x: st.x1 + (st.x2 - st.x1) * (0.3 + idx * 0.25),
      y: st.y1 + (st.y2 - st.y1) * (0.3 + idx * 0.25),
      dir: idx % 2 === 0 ? 1 : -1,
      walkPhase: idx * 2.1,
      chatTimer: 3.5 + idx * 4.0,
      chatLine: '',
      chatVis: 0,
    }));
    this.eagle = this.cfg.hasEagle
      ? { x: -12, y: 15, speed: 9.5, cooldown: 2.0, active: false }
      : null;

    this.keys = new Set();
    this.nearestTarget = null; // { kind: 'spot'|'secret', data, dist, x, y, label }
    this.hoveredTarget = null;

    this.rafId = null;
    this.lastTime = performance.now();
    this.elapsed = 0;
    this.destroyed = false;

    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handleResize = this.handleResize.bind(this);

    this.bindEvents();
    this.resize();
    this.loop(performance.now());
  }

  createAmbientMotes(theme) {
    const motes = [];
    const count = theme === 'mist' ? 28 : 22;
    for (let i = 0; i < count; i++) {
      motes.push({
        x: Math.random() * 100,
        y: Math.random() * 92,
        vx: (Math.random() - 0.5) * (theme === 'morning' ? 3.5 : 2.2),
        vy: theme === 'dusk' ? -(2.4 + Math.random() * 3.5) : (Math.random() - 0.5) * 1.4,
        size: 2 + Math.random() * 3.2,
        phase: Math.random() * Math.PI * 2,
        color:
          theme === 'dusk'
            ? i % 2 === 0 ? '#ffb84d' : '#ff6b3d'
            : theme === 'dawn'
            ? i % 2 === 0 ? '#ffe68a' : '#8ad4ff'
            : theme === 'mist'
            ? i % 2 === 0 ? '#fff5c4' : '#9cf7e8'
            : i % 3 === 0 ? '#fff8cc' : '#ffffff',
      });
    }
    return motes;
  }

  bindEvents() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
  }

  destroy() {
    this.destroyed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('resize', this.handleResize);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.savePosition();
  }

  savePosition() {
    if (!this.game.__cityPosCache) this.game.__cityPosCache = {};
    this.game.__cityPosCache[this.city.id] = { x: this.player.x, y: this.player.y };
  }

  resize() {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    if (!rect || rect.width < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = rect.width;
    this.h = rect.height;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  handleResize() {
    this.resize();
  }

  getActiveInteractables() {
    const camp = this.game.campaign;
    const list = [];

    for (const sp of this.city.spots) {
      if (sp.isHiddenUntil && !sp.isHiddenUntil(camp)) continue;
      list.push({
        kind: 'spot',
        id: sp.id,
        x: sp.x,
        y: sp.y,
        data: sp,
        locked: sp.isUnlocked ? !sp.isUnlocked(camp) : false,
      });
    }

    const sec = this.city.secretSpot;
    if (sec && !camp.world.discoveredSecrets.includes(sec.id)) {
      list.push({
        kind: 'secret',
        id: sec.id,
        x: sec.x,
        y: sec.y,
        data: sec,
        locked: false,
      });
    }
    return list;
  }

  // Convert pointer event into 0..100 stage coordinates
  pointerToStage(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    return { x, y };
  }

  pickInteractableAt(sx, sy) {
    const items = this.getActiveInteractables();
    let best = null;
    let bestDist = 7.2; // generous clickable radius around NPCs / shops / sparkles
    for (const it of items) {
      const d = Math.hypot((it.x - sx) * 1.15, (it.y - sy) * 0.9);
      if (d < bestDist) {
        bestDist = d;
        best = it;
      }
    }
    return best;
  }

  handlePointerMove(e) {
    if (this.isPaused()) return;
    const { x, y } = this.pointerToStage(e);
    this.hoverPos = { x, y };
    this.hoveredTarget = this.pickInteractableAt(x, y);
    this.canvas.style.cursor = this.hoveredTarget ? 'pointer' : 'crosshair';
  }

  handlePointerDown(e) {
    if (this.isPaused() || e.button !== 0) return;
    const { x, y } = this.pointerToStage(e);
    const hit = this.pickInteractableAt(x, y);

    if (hit) {
      const dist = Math.hypot(hit.x - this.player.x, (hit.y - this.player.y) * 1.3);
      if (dist < 10.5) {
        // Already close -> interact immediately!
        this.walkTarget = null;
        this.triggerTarget(hit);
      } else {
        // Walk smoothly up to the NPC / Shop / Secret and interact on arrival!
        const stopX = hit.x + (this.player.x < hit.x ? -4.5 : 4.5);
        const stopY = Math.max(this.cfg.bounds.minY, Math.min(this.cfg.bounds.maxY, hit.y + 3.5));
        this.walkTarget = { x: stopX, y: stopY, arriveTarget: hit };
        this.clickRipples.push({ x: hit.x, y: hit.y, r: 4, life: 0, color: '#ffe066' });
      }
      return;
    }

    // Clicked open ground -> walk Tala straight there!
    const clampedX = Math.max(this.cfg.bounds.minX, Math.min(this.cfg.bounds.maxX, x));
    const clampedY = Math.max(this.cfg.bounds.minY, Math.min(this.cfg.bounds.maxY, y));
    this.walkTarget = { x: clampedX, y: clampedY, arriveTarget: null };
    this.clickRipples.push({ x: clampedX, y: clampedY, r: 4, life: 0, color: '#5ef0e0' });
  }

  handleKeyDown(e) {
    if (e.key === 'Escape' && this.isPaused()) {
      const closeBtn = document.getElementById('btn-close-world-modal');
      if (closeBtn) {
        e.preventDefault();
        closeBtn.click();
      }
      return;
    }
    if (this.isPaused()) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) {
      if (k.startsWith('arrow')) e.preventDefault();
      this.keys.add(k);
      this.walkTarget = null; // manual WASD overrides click-to-walk immediately!
    } else if (k === 'e' || k === ' ' || k === 'enter') {
      if (this.nearestTarget) {
        e.preventDefault();
        this.keys.clear();
        this.triggerTarget(this.nearestTarget);
      }
    } else if (k === 'm') {
      e.preventDefault();
      this.keys.clear();
      this.savePosition();
      this.onOpenMap();
    }
  }

  handleKeyUp(e) {
    this.keys.delete(e.key.toLowerCase());
  }

  triggerTarget(target) {
    this.keys.clear();
    this.savePosition();
    if (target.kind === 'spot') {
      this.onInteractSpot(target.data);
    } else if (target.kind === 'secret') {
      this.onInteractSecret(this.city.id);
    }
  }

  // =========================================================================
  // 60 FPS SIMULATION UPDATE
  // =========================================================================
  update(dt) {
    this.elapsed += dt;

    // Animate ambient particles even while paused behind frosted modals
    for (const m of this.ambientMotes) {
      m.x += m.vx * dt + Math.sin(this.elapsed * 1.4 + m.phase) * 0.6 * dt;
      m.y += m.vy * dt;
      if (m.x < -2) m.x = 102;
      if (m.x > 102) m.x = -2;
      if (m.y < -2) m.y = 94;
      if (m.y > 95) m.y = -2;
    }

    // Animate soaring Haribon eagle across upper sunlit skies
    if (this.eagle) {
      if (this.eagle.active) {
        this.eagle.x += this.eagle.speed * dt;
        this.eagle.y = 14 + Math.sin(this.elapsed * 1.1) * 3.2;
        if (this.eagle.x > 112) {
          this.eagle.active = false;
          this.eagle.cooldown = 7 + Math.random() * 6;
        }
      } else {
        this.eagle.cooldown -= dt;
        if (this.eagle.cooldown <= 0) {
          this.eagle.active = true;
          this.eagle.x = -10;
        }
      }
    }

    // Animate living strolling townsfolk with occasional cozy chatter bubbles
    for (const st of this.strollers) {
      const tx = st.dir > 0 ? st.x2 : st.x1;
      const ty = st.dir > 0 ? st.y2 : st.y1;
      const ddx = tx - st.x;
      const ddy = ty - st.y;
      const dist = Math.hypot(ddx, ddy);
      if (dist < 1.2) {
        st.dir *= -1;
      } else {
        st.x += (ddx / dist) * st.speed * dt;
        st.y += (ddy / dist) * st.speed * 0.7 * dt;
      }
      st.walkPhase += dt * 7.5;
      st.chatTimer -= dt;
      if (st.chatVis > 0) st.chatVis = Math.max(0, st.chatVis - dt);
      if (st.chatTimer <= 0 && st.lines.length > 0) {
        st.chatLine = st.lines[Math.floor(Math.random() * st.lines.length)];
        st.chatVis = 3.8;
        st.chatTimer = 9 + Math.random() * 6;
      }
    }

    for (let i = this.clickRipples.length - 1; i >= 0; i--) {
      this.clickRipples[i].life += dt;
      if (this.clickRipples[i].life > 0.55) this.clickRipples.splice(i, 1);
    }
    for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
      const p = this.dustPuffs[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life > 0.42) this.dustPuffs.splice(i, 1);
    }

    // Fade sprint ghost afterimages smoothly
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life += dt;
      if (this.afterimages[i].life > 0.28) this.afterimages.splice(i, 1);
    }

    // Decay NPC greeting hops
    for (const st of this.npcAnimState.values()) {
      if (st.hopTimer > 0) st.hopTimer = Math.max(0, st.hopTimer - dt);
    }

    // Gentle 2.5D parallax camera tracking Tala's normalized stage position
    const targetPanX = ((this.player.x - 50) / 50) * -22;
    const targetPanY = ((this.player.y - 60) / 40) * -12;
    this.panX += (targetPanX - this.panX) * Math.min(1, dt * 4.5);
    this.panY += (targetPanY - this.panY) * Math.min(1, dt * 4.5);

    // Smooth turn-flip scale & squash-and-stretch spring recovery
    const targetFacingScale = this.player.facing === 'right' ? 1 : -1;
    this.player.facingScale += (targetFacingScale - this.player.facingScale) * Math.min(1, dt * 16);
    this.player.squashX += (1 - this.player.squashX) * Math.min(1, dt * 12);
    this.player.squashY += (1 - this.player.squashY) * Math.min(1, dt * 12);

    // Occasional friendly companion town banter bubbles
    if (this.companionBanter.vis > 0) {
      this.companionBanter.vis = Math.max(0, this.companionBanter.vis - dt);
    } else if (!this.isPaused()) {
      this.companionBanter.timer -= dt;
      if (this.companionBanter.timer <= 0) {
        const itemsNow = this.getActiveInteractables();
        const stationaryNow = new Set(
          itemsNow.filter((i) => i.kind === 'spot' && i.data.kind === 'npc').map((i) => i.data.spriteKey)
        );
        const activeFollowers = this.game.campaign.unlockedHeroes
          .filter((hid) => hid !== 'tala' && !stationaryNow.has(hid))
          .slice(0, 2);
        if (activeFollowers.length > 0) {
          const picked = activeFollowers[Math.floor(Math.random() * activeFollowers.length)];
          const pool = COMPANION_BANTER[picked];
          if (pool && pool.length) {
            this.companionBanter.heroId = picked;
            this.companionBanter.line = pool[Math.floor(Math.random() * pool.length)];
            this.companionBanter.vis = 3.8;
          }
        }
        this.companionBanter.timer = 9.5 + Math.random() * 6.5;
      }
    }

    if (this.isPaused()) {
      this.keys.clear();
      this.player.moving = false;
      return;
    }

    let dx = 0;
    let dy = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) dy -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) dy += 1;

    const sprinting = this.keys.has('shift');
    const speedX = sprinting ? 31 : 21;
    const speedY = sprinting ? 24 : 16;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
      this.player.x = Math.max(this.cfg.bounds.minX, Math.min(this.cfg.bounds.maxX, this.player.x + dx * speedX * dt));
      this.player.y = Math.max(this.cfg.bounds.minY, Math.min(this.cfg.bounds.maxY, this.player.y + dy * speedY * dt));
      if (Math.abs(dx) > 0.05) this.player.facing = dx >= 0 ? 'right' : 'left';
      this.player.moving = true;
      this.player.sprinting = sprinting;
    } else if (this.walkTarget) {
      const tx = this.walkTarget.x - this.player.x;
      const ty = this.walkTarget.y - this.player.y;
      const dist = Math.hypot(tx, ty);
      if (dist < 1.3) {
        const arrive = this.walkTarget.arriveTarget;
        this.walkTarget = null;
        this.player.moving = false;
        if (arrive) {
          this.triggerTarget(arrive);
          return;
        }
      } else {
        const vx = (tx / dist) * 24;
        const vy = (ty / dist) * 19;
        this.player.x = Math.max(this.cfg.bounds.minX, Math.min(this.cfg.bounds.maxX, this.player.x + vx * dt));
        this.player.y = Math.max(this.cfg.bounds.minY, Math.min(this.cfg.bounds.maxY, this.player.y + vy * dt));
        if (Math.abs(tx) > 0.2) this.player.facing = tx >= 0 ? 'right' : 'left';
        this.player.moving = true;
        this.player.sprinting = false;
      }
    } else {
      this.player.moving = false;
      this.player.sprinting = false;
    }

    if (this.player.moving) {
      const prevSin = Math.abs(Math.sin(this.player.walkCycle));
      this.player.walkCycle += dt * (this.player.sprinting ? 14.5 : 10.2);
      const curSin = Math.abs(Math.sin(this.player.walkCycle));

      // Detect foot-plant touchdown for tactile squash-and-stretch bounce!
      if (prevSin > 0.25 && curSin <= 0.25) {
        this.player.squashX = this.player.sprinting ? 1.13 : 1.07;
        this.player.squashY = this.player.sprinting ? 0.89 : 0.94;
      } else if (curSin > 0.85) {
        this.player.squashX = 0.95;
        this.player.squashY = 1.06;
      }

      // Translucent turquoise sprint afterimages when holding Shift!
      if (this.player.sprinting) {
        this.player.afterimageCooldown -= dt;
        if (this.player.afterimageCooldown <= 0) {
          this.player.afterimageCooldown = 0.065;
          this.afterimages.push({
            x: this.player.x,
            y: this.player.y,
            facing: this.player.facing,
            bounce: curSin * 8,
            life: 0,
          });
        }
      }

      this.player.stepCooldown -= dt;
      if (this.player.stepCooldown <= 0) {
        this.player.stepCooldown = this.player.sprinting ? 0.19 : 0.28;
        sfx.step();
        this.dustPuffs.push({
          x: this.player.x + (Math.random() - 0.5) * 1.2,
          y: this.player.y + 0.5,
          vx: (this.player.facing === 'right' ? -1 : 1) * (this.player.sprinting ? 3.2 : 1.8 + Math.random() * 1.4),
          vy: -1.4 - Math.random() * 1.2,
          size: (this.player.sprinting ? 4.2 : 3) + Math.random() * 2.5,
          life: 0,
        });
      }
      // Record trail breadcrumb for companion followers when player actually moves
      const head = this.trail[0];
      if (!head || Math.hypot(this.player.x - head.x, this.player.y - head.y) > 0.65) {
        this.trail.unshift({ x: this.player.x, y: this.player.y, facing: this.player.facing });
        if (this.trail.length > 56) this.trail.pop();
      }
      this.savePosition();
    }

    // Find closest nearby interactable for floating [E] prompt & trigger NPC greeting hops!
    const items = this.getActiveInteractables();
    let best = null;
    let bestD = 11.2;
    for (const it of items) {
      const d = Math.hypot((it.x - this.player.x) * 1.0, (it.y - this.player.y) * 1.25);
      if (it.kind === 'spot' && it.data.kind === 'npc') {
        let st = this.npcAnimState.get(it.id);
        if (!st) {
          st = { wasNear: false, hopTimer: 0 };
          this.npcAnimState.set(it.id, st);
        }
        const nearNow = d < 12.5;
        if (nearNow && !st.wasNear) {
          st.hopTimer = 0.38;
        }
        st.wasNear = nearNow;
      }
      if (d < bestD) {
        bestD = d;
        best = it;
      }
    }
    this.nearestTarget = best;
  }

  // =========================================================================
  // 2.5D DEPTH-SORTED HD-2D CANVAS RENDERER
  // =========================================================================
  depthScaleAt(yNorm) {
    const t = Math.max(0, Math.min(1, (yNorm - 28) / 60));
    return 0.72 + t * 0.48;
  }

  drawSpriteCharacter(
    spriteKey,
    xNorm,
    yNorm,
    facing,
    {
      bounce = 0,
      lean = 0,
      ringColor = null,
      scaleMult = 1.0,
      squashX = 1.0,
      squashY = 1.0,
      turnWidth = 1.0,
      alpha = 1.0,
      label = '',
      sub = '',
      tag = null,
      emote = null,
    } = {}
  ) {
    const ctx = this.ctx;
    const px = (xNorm / 100) * this.w;
    const py = (yNorm / 100) * this.h;
    const dScale = this.depthScaleAt(yNorm) * scaleMult;
    const spriteSize = Math.round(74 * dScale);

    // 1. Grounded contact shadow (shrinks subtly while jumping/bouncing!)
    ctx.save();
    ctx.globalAlpha = alpha;
    const shadowShrink = Math.max(0.72, 1 - bounce * 0.028);
    if (alpha > 0.7) {
      ctx.fillStyle = 'rgba(12, 16, 26, 0.42)';
      ctx.beginPath();
      ctx.ellipse(px, py, spriteSize * 0.32 * shadowShrink, spriteSize * 0.11 * shadowShrink, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Optional glowing selection / player ground ring
    if (ringColor) {
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(px, py, spriteSize * 0.38, spriteSize * 0.14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2. Crisp HD-2D sprite from spriteBank with smooth turn-flip & squash/stretch!
    const bank = this.game.spriteBank;
    const tex = bank?.[spriteKey]?.[facing]?.idle0;
    const img = tex?.image;
    if (img) {
      ctx.imageSmoothingEnabled = false;
      ctx.translate(px, py - bounce * dScale);
      if (lean) ctx.rotate(lean);
      const sx = Math.max(0.28, Math.abs(turnWidth)) * squashX;
      ctx.scale(sx, squashY);
      ctx.drawImage(img, -spriteSize * 0.5, -spriteSize * 0.92, spriteSize, spriteSize);
    }
    ctx.restore();

    // 2b. Floating animated JRPG emote bubble (greeting / quest / triad / discovery)
    if (emote) {
      const bob = Math.sin(this.elapsed * 6.5) * 3;
      const ex = px + spriteSize * 0.36;
      const ey = py - spriteSize * 0.9 - bounce * dScale + bob;
      ctx.save();
      ctx.fillStyle = 'rgba(14, 22, 38, 0.92)';
      ctx.strokeStyle = '#ffe478';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ex, ey, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff9df';
      ctx.fillText(emote, ex, ey + 0.5);
      ctx.restore();
    }

    // 3. Crisp floating tag + nameplate (for NPCs)
    if (label) {
      this.drawWorldPlate(px, py - spriteSize * 0.95, label, sub, tag);
    }
  }

  drawWorldBeacon(it) {
    const ctx = this.ctx;
    const px = (it.x / 100) * this.w;
    const py = (it.y / 100) * this.h;
    const dScale = this.depthScaleAt(it.y);
    const sp = it.data;
    const isNear = this.nearestTarget?.id === it.id || this.hoveredTarget?.id === it.id;

    let color = '#6bc4ff';
    let emoji = '⚒';
    let tag = null;
    const camp = this.game.campaign;

    if (sp.kind === 'shop') {
      const shop = WORLD_SHOPS[sp.shopId];
      emoji = shop?.kind === 'card' ? '🃏' : shop?.kind === 'secret' ? '🗝' : shop?.kind === 'specialty' ? '✦' : '⚒';
      color = shop?.kind === 'secret' ? '#c084fc' : shop?.kind === 'card' ? '#5ef0e0' : '#6bc4ff';
      tag = it.locked
        ? { text: '🔒 LOCKED', bg: '#1e293b', fg: '#cbd5e1' }
        : shop?.kind === 'secret'
        ? { text: 'SECRET', bg: '#9333ea', fg: '#ffffff' }
        : { text: shop?.kindLabel?.toUpperCase() || 'SHOP', bg: '#2563eb', fg: '#ffffff' };
    } else if (sp.kind === 'battle') {
      emoji = '⚔';
      color = '#ff6b5e';
      const cleared = camp.completedChapters.includes(sp.chapterId);
      tag = it.locked
        ? { text: '🔒 LOCKED', bg: '#1e293b', fg: '#cbd5e1' }
        : cleared
        ? { text: '✓ REPLAY', bg: '#14532d', fg: '#96f7c2' }
        : { text: '⚔ BATTLE', bg: '#dc2626', fg: '#ffffff' };
    } else if (sp.kind === 'tournament') {
      emoji = '🏆';
      color = '#ffe066';
      const won = camp.world.tournamentsWon.includes(sp.tournamentId);
      tag = { text: won ? '🏆 WON' : '🏆 CUP', bg: '#eab308', fg: '#1f140a' };
    }

    // Glowing doorway floor rune ring
    const pulse = 0.8 + Math.sin(this.elapsed * 3.5 + it.x) * 0.2;
    ctx.save();
    ctx.strokeStyle = isNear ? '#ffe478' : color;
    ctx.lineWidth = isNear ? 3 : 2;
    ctx.globalAlpha = it.locked ? 0.45 : 0.82 * pulse;
    ctx.beginPath();
    ctx.ellipse(px, py, 22 * dScale, 8 * dScale, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Floating gilded circular medallion sign
    const floatY = py - 24 * dScale + Math.sin(this.elapsed * 2.6 + it.x) * 3;
    ctx.globalAlpha = it.locked ? 0.68 : 1;
    ctx.fillStyle = 'rgba(14, 21, 36, 0.9)';
    ctx.beginPath();
    ctx.arc(px, floatY, 17 * dScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isNear ? '#ffe478' : color;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.font = `${Math.round(16 * dScale)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(emoji, px, floatY + 1);
    ctx.restore();

    this.drawWorldPlate(px, floatY - 19 * dScale, sp.name, sp.role, tag);
  }

  drawSecretSparkle(it) {
    const ctx = this.ctx;
    const px = (it.x / 100) * this.w;
    const py = (it.y / 100) * this.h;
    const pulse = 0.78 + Math.sin(this.elapsed * 4.2) * 0.28;
    const isNear = this.nearestTarget?.id === it.id || this.hoveredTarget?.id === it.id;

    ctx.save();
    const grad = ctx.createRadialGradient(px, py, 2, px, py, 24 * pulse);
    grad.addColorStop(0, 'rgba(255, 245, 165, 0.95)');
    grad.addColorStop(0.5, 'rgba(255, 210, 82, 0.35)');
    grad.addColorStop(1, 'rgba(255, 210, 82, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, 24 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `bold ${isNear ? 22 : 18}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fffbe6';
    ctx.fillText('✦', px, py);

    this.drawPill(px, py + 18, 'Inspect?', 'rgba(14, 20, 34, 0.88)', '#ffe38e', '#dfb35a');
    ctx.restore();
  }

  drawWorldPlate(x, topY, title, sub, tag) {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = '700 11.5px Inter, system-ui, sans-serif';
    const tw = ctx.measureText(title).width;
    ctx.font = '500 9.5px Inter, system-ui, sans-serif';
    const sw = sub ? ctx.measureText(sub).width : 0;
    const boxW = Math.max(tw, sw) + 18;
    const boxH = sub ? 28 : 19;
    const bx = x - boxW / 2;
    const by = topY - boxH - 4;

    ctx.fillStyle = 'rgba(12, 18, 30, 0.86)';
    ctx.strokeStyle = 'rgba(223, 179, 90, 0.55)';
    ctx.lineWidth = 1;
    this.roundRect(bx, by, boxW, boxH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '700 11px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#fff6e0';
    ctx.fillText(title, x, by + 3);
    if (sub) {
      ctx.font = '500 9.5px Inter, system-ui, sans-serif';
      ctx.fillStyle = 'rgba(226, 218, 198, 0.78)';
      ctx.fillText(sub, x, by + 16);
    }

    if (tag) {
      this.drawPill(x, by - 9, tag.text, tag.bg, tag.fg);
    }
    ctx.restore();
  }

  drawPill(cx, cy, text, bg, fg, border = null) {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = '800 9.5px Inter, system-ui, sans-serif';
    const w = ctx.measureText(text).width + 14;
    const h = 16;
    ctx.fillStyle = bg;
    this.roundRect(cx - w / 2, cy - h / 2, w, h, 8);
    ctx.fill();
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy + 0.5);
    ctx.restore();
  }

  roundRect(x, y, w, h, r) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  getNpcTag(sp) {
    const camp = this.game.campaign;
    if (
      sp.recruitHeroId &&
      !camp.unlockedHeroes.includes(sp.recruitHeroId) &&
      (!sp.recruitRequires || sp.recruitRequires(camp))
    ) {
      return { text: '! JOIN', bg: '#ffe066', fg: '#1f140a' };
    }
    if (
      sp.questId &&
      !camp.world.activeQuests.includes(sp.questId) &&
      !camp.world.completedQuests.includes(sp.questId)
    ) {
      return { text: '! QUEST', bg: '#ffe066', fg: '#1f140a' };
    }
    const canDuel = sp.challengerId && (!sp.challengerRequires || sp.challengerRequires(camp));
    if (canDuel && !camp.triad.beatenChallengers.includes(sp.challengerId)) {
      return { text: '🃏 DUEL', bg: '#49e3d4', fg: '#082422' };
    }
    if (sp.challengerId && camp.triad.beatenChallengers.includes(sp.challengerId)) {
      return { text: '✓ TRIAD', bg: '#14532d', fg: '#96f7c2' };
    }
    return null;
  }

  render() {
    const ctx = this.ctx;
    if (!this.w || !this.h) return;
    ctx.clearRect(0, 0, this.w, this.h);

    // 1. Hand-painted storybook city backdrop with subtle 2.5D parallax camera pan (overscaled 5% for edge-free glide!)
    if (this.bgImg && this.bgImg.complete && this.bgImg.naturalWidth > 0) {
      const imgAspect = this.bgImg.naturalWidth / this.bgImg.naturalHeight;
      const cvsAspect = this.w / this.h;
      const overscan = 1.06;
      let dw, dh, dx, dy;
      if (cvsAspect > imgAspect) {
        dw = this.w * overscan;
        dh = dw / imgAspect;
        dx = (this.w - dw) / 2 + this.panX;
        dy = (this.h - dh) / 2 + this.panY;
      } else {
        dh = this.h * overscan;
        dw = dh * imgAspect;
        dx = (this.w - dw) / 2 + this.panX;
        dy = (this.h - dh) / 2 + this.panY;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.bgImg, dx, dy, dw, dh);
    }

    // 1a. Warm drifting diagonal sunlit shafts (God Rays) in morning/golden/dawn towns!
    if (this.cfg.ambient === 'morning' || this.cfg.ambient === 'golden' || this.cfg.ambient === 'dawn') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const rayColor =
        this.cfg.ambient === 'golden'
          ? 'rgba(255, 212, 128, 0.085)'
          : this.cfg.ambient === 'dawn'
          ? 'rgba(218, 224, 255, 0.075)'
          : 'rgba(255, 245, 198, 0.075)';
      for (let r = 0; r < 3; r++) {
        const drift = Math.sin(this.elapsed * 0.35 + r * 2.1) * 28;
        const rx = this.w * (0.2 + r * 0.28) + drift + this.panX * 0.6;
        const grad = ctx.createLinearGradient(rx, 0, rx - 150, this.h * 0.85);
        grad.addColorStop(0, rayColor);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(rx - 36, 0);
        ctx.lineTo(rx + 68, 0);
        ctx.lineTo(rx - 90, this.h * 0.88);
        ctx.lineTo(rx - 195, this.h * 0.88);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Subtle atmospheric framing vignette so HUD & sprites pop cleanly
    const vig = ctx.createLinearGradient(0, 0, 0, this.h);
    vig.addColorStop(0, 'rgba(10, 16, 30, 0.36)');
    vig.addColorStop(0.22, 'rgba(10, 16, 30, 0.02)');
    vig.addColorStop(0.84, 'rgba(10, 16, 30, 0.05)');
    vig.addColorStop(1, 'rgba(10, 16, 30, 0.44)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.w, this.h);

    // 1b. Warm additive lantern, hearth & Sky-Anchor crystal glow halos
    if (this.cfg.glows?.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.cfg.glows.length; i++) {
        const g = this.cfg.glows[i];
        const pulse = 0.85 + Math.sin(this.elapsed * 2.4 + i * 1.7) * 0.15;
        const gx = (g.x / 100) * this.w;
        const gy = (g.y / 100) * this.h;
        const rad = g.r * pulse;
        const grad = ctx.createRadialGradient(gx, gy, 4, gx, gy, rad);
        grad.addColorStop(0, g.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(gx, gy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 1c. Periodic soaring Haribon eagle silhouette across the sunlit sky!
    if (this.eagle?.active) {
      const ex = (this.eagle.x / 100) * this.w;
      const ey = (this.eagle.y / 100) * this.h;
      const flap = Math.sin(this.elapsed * 7.5) * 6;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.strokeStyle = 'rgba(26, 34, 48, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-16, flap);
      ctx.quadraticCurveTo(-7, -7, 0, 0);
      ctx.quadraticCurveTo(7, -7, 16, flap);
      ctx.stroke();
      ctx.restore();
    }

    // 1d. Subtle hover waypoint ring on walkable ground
    if (this.hoverPos && !this.hoveredTarget && !this.isPaused()) {
      const hx = Math.max(this.cfg.bounds.minX, Math.min(this.cfg.bounds.maxX, this.hoverPos.x));
      const hy = Math.max(this.cfg.bounds.minY, Math.min(this.cfg.bounds.maxY, this.hoverPos.y));
      ctx.save();
      ctx.strokeStyle = 'rgba(94, 240, 224, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse((hx / 100) * this.w, (hy / 100) * this.h, 13, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Click-to-walk ripples on ground
    for (const rp of this.clickRipples) {
      const t = rp.life / 0.55;
      const rx = (rp.x / 100) * this.w;
      const ry = (rp.y / 100) * this.h;
      ctx.save();
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = 1 - t;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(rx, ry, 8 + t * 24, 3 + t * 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Footstep dust puffs
    for (const d of this.dustPuffs) {
      const k = 1 - d.life / 0.42;
      ctx.save();
      ctx.fillStyle = `rgba(248, 240, 215, ${k * 0.65})`;
      ctx.beginPath();
      ctx.arc((d.x / 100) * this.w, (d.y / 100) * this.h, d.size * (0.6 + (1 - k) * 0.7), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Assemble ALL depth-sorted entities (NPCs, Shops/Gates, Secrets, Companion Followers, and Tala!)
    const drawables = [];
    const items = this.getActiveInteractables();
    const camp = this.game.campaign;

    for (const it of items) {
      if (it.kind === 'secret') {
        drawables.push({ y: it.y, draw: () => this.drawSecretSparkle(it) });
      } else if (it.data.kind === 'npc') {
        const sp = it.data;
        const isNear = this.nearestTarget?.id === it.id || this.hoveredTarget?.id === it.id;
        // Turn gently toward Tala when she walks close & do a joyful greeting hop!
        const facing = Math.abs(this.player.x - it.x) < 22 ? (this.player.x >= it.x ? 'right' : 'left') : 'left';
        const idleBreath = Math.sin(this.elapsed * 3.1 + it.x) * 1.4;
        const animSt = this.npcAnimState.get(it.id);
        const hopLift = animSt && animSt.hopTimer > 0 ? Math.sin((animSt.hopTimer / 0.38) * Math.PI) * 11 : 0;
        const tag = this.getNpcTag(sp);
        const npcEmote = isNear
          ? tag?.text?.includes('JOIN') || tag?.text?.includes('QUEST')
            ? '❗'
            : tag?.text?.includes('DUEL')
            ? '🃏'
            : '💬'
          : null;
        drawables.push({
          y: it.y,
          draw: () =>
            this.drawSpriteCharacter(sp.spriteKey, it.x, it.y, facing, {
              bounce: Math.max(0, idleBreath) + hopLift,
              squashX: hopLift > 2 ? 0.94 : 1 + Math.sin(this.elapsed * 3.1 + it.x) * 0.015,
              squashY: hopLift > 2 ? 1.07 : 1 - Math.sin(this.elapsed * 3.1 + it.x) * 0.015,
              ringColor: isNear ? '#ffe478' : 'rgba(223, 179, 90, 0.35)',
              label: sp.name,
              sub: sp.role,
              tag,
              emote: npcEmote,
            }),
        });
      } else {
        drawables.push({ y: it.y, draw: () => this.drawWorldBeacon(it) });
      }
    }

    // Strolling ambient townsfolk (adds rich living-world energy!)
    for (const st of this.strollers) {
      const bounce = Math.abs(Math.sin(st.walkPhase)) * 3.5;
      drawables.push({
        y: st.y,
        draw: () => {
          this.drawSpriteCharacter(st.spriteKey, st.x, st.y, st.dir >= 0 ? 'right' : 'left', {
            bounce,
            scaleMult: 0.84,
          });
          if (st.chatVis > 0 && st.chatLine) {
            const sx = (st.x / 100) * this.w;
            const sy = (st.y / 100) * this.h - 68 * this.depthScaleAt(st.y);
            ctx.save();
            ctx.globalAlpha = Math.min(1, st.chatVis * 1.4) * 0.92;
            this.drawPill(sx, sy, `“${st.chatLine}”`, 'rgba(14, 22, 38, 0.82)', '#e8eef8', 'rgba(223, 179, 90, 0.45)');
            ctx.restore();
          }
        },
      });
    }

    // Companion followers (up to 2 recruited allies walking behind Tala!)
    // Skip any hero who is currently standing as a stationary NPC in this same city so we don't duplicate them!
    const stationarySprites = new Set(
      items.filter((i) => i.kind === 'spot' && i.data.kind === 'npc').map((i) => i.data.spriteKey)
    );
    const followers = camp.unlockedHeroes
      .filter((hid) => hid !== 'tala' && !stationarySprites.has(hid))
      .slice(0, 2);

    followers.forEach((hid, idx) => {
      const sampleIdx = Math.min(this.trail.length - 1, (idx + 1) * 14);
      const pt = this.trail[sampleIdx] || { x: this.player.x - 5 * (idx + 1), y: this.player.y, facing: this.player.facing };
      const stride = this.player.moving ? Math.abs(Math.sin(this.player.walkCycle - (idx + 1) * 1.1)) : 0;
      const bounce = this.player.moving
        ? stride * (this.player.sprinting ? 6.8 : 5)
        : Math.max(0, Math.sin(this.elapsed * 3.2 + idx * 1.8)) * 1.1;
      const fLean = this.player.moving ? (pt.facing === 'right' ? 0.045 : -0.045) : 0;
      drawables.push({
        y: pt.y,
        draw: () => {
          this.drawSpriteCharacter(hid, pt.x, pt.y, pt.facing, {
            bounce,
            lean: fLean,
            squashX: stride > 0.8 ? 0.96 : 1.02,
            squashY: stride > 0.8 ? 1.05 : 0.98,
            scaleMult: 0.94,
          });
          // Cozy companion town banter bubble!
          if (this.companionBanter.vis > 0 && this.companionBanter.heroId === hid && this.companionBanter.line) {
            const cx = (pt.x / 100) * this.w;
            const cy = (pt.y / 100) * this.h - 74 * this.depthScaleAt(pt.y);
            ctx.save();
            ctx.globalAlpha = Math.min(1, this.companionBanter.vis * 1.4) * 0.94;
            this.drawPill(
              Math.max(110, Math.min(this.w - 110, cx)),
              Math.max(66, cy),
              `“${this.companionBanter.line}”`,
              'rgba(16, 26, 44, 0.88)',
              '#ffe9a6',
              'rgba(94, 240, 224, 0.55)'
            );
            ctx.restore();
          }
        },
      });
    });

    // Sprint ghost afterimages (translucent turquoise speed trail behind Tala!)
    for (const ghost of this.afterimages) {
      const k = 1 - ghost.life / 0.28;
      drawables.push({
        y: ghost.y - 0.02,
        draw: () =>
          this.drawSpriteCharacter('tala', ghost.x, ghost.y, ghost.facing, {
            bounce: ghost.bounce,
            scaleMult: 1.02,
            alpha: k * 0.34,
          }),
      });
    }

    // Tala (Player!) with smooth turn-flip width, squash-and-stretch stride, wind-sway & discovery emote!
    const pBounce = this.player.moving
      ? Math.abs(Math.sin(this.player.walkCycle)) * (this.player.sprinting ? 8.5 : 5.5)
      : Math.max(0, Math.sin(this.elapsed * 3.6)) * 1.4;
    const pLean = this.player.moving
      ? this.player.facing === 'right'
        ? this.player.sprinting ? 0.095 : 0.05
        : this.player.sprinting ? -0.095 : -0.05
      : Math.sin(this.elapsed * 1.9) * 0.015;
    const nearSecret = this.nearestTarget?.kind === 'secret';
    drawables.push({
      y: this.player.y,
      draw: () =>
        this.drawSpriteCharacter('tala', this.player.x, this.player.y, this.player.facing, {
          bounce: pBounce,
          lean: pLean,
          squashX: this.player.squashX,
          squashY: this.player.squashY,
          turnWidth: this.player.facingScale,
          ringColor: this.player.sprinting ? '#ffe478' : '#5ef0e0',
          scaleMult: 1.04,
          emote: nearSecret ? '✦' : null,
        }),
    });

    // Depth-sort by Y coordinate so foreground characters overlap background cleanly!
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    // 5. Ambient floating particles (butterflies / embers / petals / starlight)
    for (const m of this.ambientMotes) {
      ctx.save();
      ctx.fillStyle = m.color;
      ctx.globalAlpha = 0.55 + Math.sin(this.elapsed * 3 + m.phase) * 0.35;
      ctx.beginPath();
      ctx.arc((m.x / 100) * this.w, (m.y / 100) * this.h, m.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Floating Proximity Interact Prompt ("[E] Talk to Kaelen Vance") right above Tala!
    if (this.nearestTarget && !this.isPaused()) {
      const nt = this.nearestTarget;
      const actionVerb =
        nt.kind === 'secret'
          ? `Inspect ${nt.data.name}`
          : nt.data.kind === 'npc'
          ? `Talk to ${nt.data.name}`
          : nt.data.kind === 'shop'
          ? `Enter ${nt.data.name}`
          : nt.data.kind === 'battle'
          ? `March to ${nt.data.name}`
          : `Enter ${nt.data.name}`;
      const promptText = `[E] ${actionVerb}`;
      const px = (this.player.x / 100) * this.w;
      const py = (this.player.y / 100) * this.h - 84 * this.depthScaleAt(this.player.y);
      this.drawPill(
        Math.max(115, Math.min(this.w - 115, px)),
        Math.max(76, py),
        promptText,
        'rgba(14, 22, 38, 0.94)',
        '#ffe478',
        '#dfb35a'
      );
    }
  }

  loop(now) {
    if (this.destroyed) return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.update(dt);
    this.render();
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }
}
