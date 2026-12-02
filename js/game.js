// 關卡本體：彥棠的照片是一張超大地圖，蚊子一開始只看得到一小角，
// 要飛過去找到彥棠的身體部位，停在區塊上吸血。左上角有小地圖。
const Game = (() => {
  const $ = id => document.getElementById(id);
  const canvas = $("canvas"), ctx = canvas.getContext("2d");

  const W = 720;                       // 畫面寬度（遊戲座標），整體等比縮放
  let H = 1280;                        // 畫面高度，隨手機長寬比加長 (1280~1560)
  const MAP_W = 2200;                  // 地圖寬度：照片放大成這麼寬，畫面只看得到約 1/3
  const HERO = 178, SPEED = 640;
  const MINI_W = 150;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pick = list => list[Math.floor(Math.random() * list.length)];

  let G = null, handlers = {};
  const view = { s: 1, ox: 0, oy: 0, dpr: 1, w: W, h: H };
  const input = { pointer: null, lastX: 0, lastY: 0, dx: 0, dy: 0, suck: false, keys: new Set(), mouse: { x: 0, y: 0, on: false }, mouseDown: false };

  // ───────── 開始 ─────────
  function start(levelIndex, heroIndex) {
    resize();
    const L = CONFIG.levels[levelIndex], hero = CONFIG.heroes[heroIndex];
    const stats = { ...CONFIG.base, ...hero.stats };
    const img = Art.img(L.image);
    const iw = img ? img.naturalWidth : 1000, ih = img ? img.naturalHeight : 1400;
    const mapW = MAP_W, mapH = Math.round(MAP_W * ih / iw);
    G = {
      levelIndex, heroIndex, L, hero, stats, mapW, mapH,
      zones: L.zones.map(z => ({
        ...z, blood: 100, itch: 0, swollen: 0, slapping: false,
        x: z.rect[0] * mapW, y: z.rect[1] * mapH, w: z.rect[2] * mapW, h: z.rect[3] * mapH
      })),
      x: L.start[0] * mapW, y: L.start[1] * mapH, hp: stats.hp, blood: 0, ult: 0, time: 0,
      cam: { x: 0, y: 0 },
      items: [], dangers: [], parts: [], texts: [], ripples: [], bites: [],
      bag: [], hazardT: 4,
      hot: null, hotLeft: 0, hotT: 4,
      cur: null, sucking: null, depth: 0, bitten: false, gain: 0, textT: 0, rippleT: 0, poisonT: 0,
      invincible: 0, dizzy: 0, stuck: 0, greet: 0, interrupted: 0,
      shake: 0, freeze: 0, flash: 0,
      phase: "play", phaseT: 0, summoned: 0, deadT: 0,
      hurts: 0, bestDepth: 0,
      paused: true
    };
    snapCamera();
    makeMini();
    releaseInput();
    closeGreeting();
    $("cutin").classList.add("hidden");
    $("say").className = "";
    updateButtons();
    dialog(L.name, `${L.brief}\n\n【${hero.name}】${hero.perk}`, [["出發！", resume]]);
  }

  // ───────── 對話框 ─────────
  function resume() {
    $("dialog").classList.add("hidden");
    releaseInput();
    if (G) G.paused = false;
  }
  function dialog(title, body, buttons) {
    if (G) G.paused = true;
    releaseInput();
    $("dialog-title").textContent = title;
    $("dialog-body").textContent = body;
    $("dialog-buttons").replaceChildren(...buttons.map(([label, fn], i) => {
      const b = document.createElement("button");
      b.className = i === 0 ? "btn primary" : "btn";
      b.textContent = label;
      b.addEventListener("click", fn);
      return b;
    }));
    $("dialog").classList.remove("hidden");
  }
  function pause() {
    if (!G || G.paused || G.phase !== "play") return;
    dialog("暫停", "", [["繼續", resume], ["重新挑戰", () => start(G.levelIndex, G.heroIndex)], ["回首頁", leave]]);
  }
  function leave() {
    $("dialog").classList.add("hidden");
    closeGreeting();
    G = null;
    handlers.onHome();
  }

  // ───────── 鏡頭與小地圖 ─────────
  function camTarget() {
    return {
      x: clamp(G.x - W / 2, 0, Math.max(0, G.mapW - W)),
      y: clamp(G.y - H * 0.46, 0, Math.max(0, G.mapH - H))
    };
  }
  function snapCamera() { Object.assign(G.cam, camTarget()); }
  function followCamera(dt) {
    const t = camTarget(), k = 1 - Math.pow(0.0005, dt);
    G.cam.x += (t.x - G.cam.x) * k;
    G.cam.y += (t.y - G.cam.y) * k;
  }

  // 小地圖：整張照片縮圖，只有飛過的地方會亮起來（探索迷霧）
  function makeMini() {
    const w = MINI_W, h = Math.round(w * G.mapH / G.mapW);
    const mk = () => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
    const thumb = mk(), mask = mk(), reveal = mk();
    const img = Art.img(G.L.image);
    if (img) thumb.getContext("2d").drawImage(img, 0, 0, w, h);
    G.mini = { w, h, thumb, mask, reveal };
    exploreMini();
  }
  function exploreMini() {
    const m = G.mini, sx = m.w / G.mapW, sy = m.h / G.mapH, c = m.mask.getContext("2d");
    c.fillStyle = "#fff";
    c.fillRect(G.cam.x * sx, G.cam.y * sy, W * sx, H * sy);
  }

  // ───────── 提示效果 ─────────
  function text(x, y, str, color = "#fff", size = 34, life = 1) {
    G.texts.push({ x, y, str, color, size, life, max: life, tilt: rand(-0.1, 0.1) });
  }
  function burst(x, y, color, n, speed = 300) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(speed * 0.3, speed);
      G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(3, 10), life: rand(0.4, 0.9), color, drag: true });
    }
  }

  // ───────── 長輩圖：蓋住畫面，要自己按 ✕ ─────────
  function showGreeting() {
    const g = pick(CONFIG.jokes.greeting), card = $("greeting");
    $("greet-icon").textContent = g.icon;
    $("greet-title").textContent = g.title;
    $("greet-sub").textContent = g.sub;
    card.style.left = rand(8, 28) + "%";
    card.style.top = rand(24, 44) + "%";
    card.style.rotate = rand(-8, 8) + "deg";
    card.classList.remove("hidden");
    G.greet = 5;
  }
  function closeGreeting() {
    $("greeting").classList.add("hidden");
    if (G) G.greet = 0;
  }
  function shareGreeting() {
    if (!G || G.paused || G.phase !== "play" || G.greet <= 0) return;
    closeGreeting();
    spawnHazard("slipper");
  }

  // ───────── 干擾 ─────────
  function nextHazard() {
    if (!G.bag.length) G.bag = [...G.L.hazards].sort(() => Math.random() - 0.5);
    return G.bag.shift();
  }

  function spawnHazard(type = nextHazard()) {
    if (CONFIG.dangers[type]) {
      const time = CONFIG.dangers[type].time;
      G.dangers.push({ type, x: G.x, y: G.y, warn: time, total: time, active: 0.35, done: false });
      return;
    }
    if (type === "greeting") return showGreeting();
    const left = Math.random() < 0.5;
    const it = { type, x: left ? G.cam.x - 90 : G.cam.x + W + 90, y: G.cam.y + rand(180, H - 320), vx: 0, vy: 0, r: 50, t: 0 };
    if (type === "frog") { it.vx = left ? 230 : -230; it.vy = -200; }
    else if (type === "bird") {
      const aim = Math.atan2(G.y - it.y, G.x - it.x) + rand(-0.2, 0.2);
      it.vx = Math.cos(aim) * 430; it.vy = Math.sin(aim) * 430; it.r = 44;
    }
    G.items.push(it);
  }

  function updateItems(dt) {
    const c = G.cam;
    G.items = G.items.filter(it => {
      it.t += dt;
      if (it.type === "frog") {                          // 一跳一跳
        it.vy += 520 * dt;
        if (it.y > G.y + 40 && it.vy > 0 && it.t < 3.5) it.vy = -rand(300, 420);
      }
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      if (Math.hypot(G.x - it.x, G.y - it.y) < it.r + 22 && G.invincible <= 0) {
        const lost = Math.min(G.blood, 8);
        G.blood -= lost;
        G.invincible = 0.9;
        G.interrupted = 0.5;
        G.shake = 0.25;
        if (lost > 0) text(G.x, G.y - 90, `-${Math.round(lost)}%`, "#ea80fc", 40, 1);
        burst(G.x, G.y, "#ff1744", 18);
        return false;
      }
      const off = it.x < c.x - 260 || it.x > c.x + W + 260 || it.y < c.y - 260 || it.y > c.y + H + 260;
      return it.t < 9 && !(off && it.t > 1.5);
    });
  }

  const inRect = (z, x, y, pad = 0) => x >= z.x - pad && x <= z.x + z.w + pad && y >= z.y - pad && y <= z.y + z.h + pad;

  function updateDangers(dt) {
    G.dangers = G.dangers.filter(d => {
      if (d.warn > 0) { d.warn -= dt; return true; }
      d.active -= dt;
      if (!d.done) {
        d.done = true;
        G.shake = Math.max(G.shake, 0.22);
        const hit =
          d.type === "slap" ? inRect(d.zone, G.x, G.y, 34) :
          d.type === "slipper" ? Math.hypot(G.x - d.x, G.y - d.y) < 110 :
          d.type === "meeting" ? Math.hypot(G.x - d.x, G.y - d.y) < 150 :
          Math.abs(G.x - d.x) < (d.type === "sigh" ? 150 : 115);
        if (d.type === "slap") { d.zone.itch = 25; d.zone.swollen = 3.5; d.zone.slapping = false; }
        if (hit && G.invincible <= 0) {
          if (d.type === "meeting") { G.stuck = 1.8; }
          else hurt(d.type);
        }
      }
      return d.active > 0;
    });
  }

  function hurt(cause) {
    if (G.invincible > 0 || G.phase !== "play") return;
    G.hp--;
    G.hurts++;
    G.invincible = 1.4;
    G.interrupted = 0.6;
    G.shake = 0.4;
    G.flash = 0.35;
    burst(G.x, G.y, "#ff1744", 24);
    if (G.hp <= 0) die(cause);
  }

  function die(cause) {
    G.phase = "dead";
    G.sucking = null;
    releaseInput();
    closeGreeting();
    updateButtons();
    const run = G;
    setTimeout(() => {
      if (G !== run) return;
      dialog("任務失敗", CONFIG.deaths[cause] || "", [["再試一次", () => start(run.levelIndex, run.heroIndex)], ["回首頁", leave]]);
    }, 1400);
  }

  // ───────── 吸血 ─────────
  const holding = () => input.suck || input.mouseDown || input.keys.has(" ");
  function zoneAt(x, y) {
    let best = null;                                   // 重疊時取面積較小的
    for (const z of G.zones) if (inRect(z, x, y, 10) && (!best || z.w * z.h < best.w * best.h)) best = z;
    return best;
  }
  const depthBonus = () => 1 + Math.min(0.6, G.depth * 0.22);

  function addBlood(amount) {
    const before = G.blood;
    G.blood = Math.min(100, G.blood + amount);
    G.gain += G.blood - before;
    if (G.phase === "play") G.ult = Math.min(100, G.ult + amount * 1.9 * G.stats.ultGain);
  }

  // 血滴從皮膚往口器流、波紋往內收
  function suckEffects(dt, x, y, color) {
    if ((G.rippleT -= dt) <= 0) { G.ripples.push({ x, y, t: 0, color }); G.rippleT = 0.18; }
    for (let i = 0; i < 2; i++) {
      const a = rand(0, Math.PI * 2), d = rand(70, 170), life = rand(0.3, 0.55);
      G.parts.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: -Math.cos(a) * d / life, vy: -Math.sin(a) * d / life, r: rand(3, 9), life, color });
    }
  }

  function stopSuck() { G.cur = null; G.sucking = null; G.depth = 0; G.bitten = false; G.poisonT = 0; }

  function updateSuck(dt) {
    const zone = zoneAt(G.x, G.y);
    if (!holding() || !zone || G.stuck > 0 || G.interrupted > 0 || zone.swollen > 0 || (!zone.poison && !zone.neutral && zone.blood <= 0)) return stopSuck();
    if (G.cur !== zone) { stopSuck(); G.cur = zone; }
    G.sucking = zone;
    G.depth += dt;

    if (zone.neutral) {                                // 路人與道具：沒有血
      suckEffects(dt, G.x, G.y, "#b0bec5");
      return;
    }
    if (zone.poison) {                                 // 不能吸的地方
      suckEffects(dt, G.x, G.y, "#76ff03");
      if ((G.poisonT += dt) > 0.45) {
        G.dizzy = 2.2;
        G.poisonT = -0.5;
        G.invincible = 0;
        hurt("poison");
      }
      return;
    }

    const grade = CONFIG.grades[zone.grade], hot = G.hot === zone ? 2 : 1;
    const color = hot > 1 ? "#ffd54f" : G.L.color;
    suckEffects(dt, G.x, G.y, color);
    G.bestDepth = Math.max(G.bestDepth, depthBonus());
    addBlood(grade.gain * hot * depthBonus() * G.stats.power * dt);
    zone.blood = Math.max(0, zone.blood - grade.gain * 4.8 * dt);
    zone.itch = Math.min(100, zone.itch + grade.itch * G.stats.itch * dt);

    if (!G.bitten && G.depth > 0.7) {                  // 吸久了留下蚊子包
      G.bitten = true;
      G.bites.push({ x: G.x + rand(-6, 6), y: G.y + rand(-6, 6), r: rand(20, 30), t: 0 });
      if (G.bites.length > 40) G.bites.shift();
    }
    if ((G.textT -= dt) <= 0 && G.gain >= 1) {
      text(G.x + rand(-60, 60), G.y - 120, `+${Math.round(G.gain)}%`, hot > 1 ? "#ffd54f" : "#fff", hot > 1 ? 48 : 36, 0.8);
      G.gain = 0;
      G.textT = 0.4;
    }
    if (zone.itch >= 100 && !zone.slapping) {
      zone.slapping = true;
      const time = CONFIG.dangers.slap.time;
      G.dangers.push({ type: "slap", zone, x: zone.x + zone.w / 2, y: zone.y + zone.h / 2, warn: time, total: time, active: 0.35, done: false });
    }
  }

  function updateZones(dt) {
    for (const z of G.zones) {
      z.swollen = Math.max(0, z.swollen - dt);
      if (z !== G.sucking) {
        z.itch = Math.max(0, z.itch - 9 * dt);
        z.blood = Math.min(100, z.blood + 4.5 * dt);
      }
    }
    // 金色熱點：血特別香，進度 ×2（只挑附近的）
    if (G.hot) {
      if ((G.hotLeft -= dt) <= 0) { G.hot = null; G.hotT = 4; }
    } else if ((G.hotT -= dt) <= 0) {
      const list = G.zones.filter(z => !z.poison && !z.neutral && z.blood > 40 && z.swollen <= 0 && Math.hypot(z.x + z.w / 2 - G.x, z.y + z.h / 2 - G.y) < 1300);
      if (list.length) { G.hot = pick(list); G.hotLeft = 6; }
      else G.hotT = 2;
    }
  }

  // ───────── 合體大招：點擊召喚 4 位基友 ─────────
  function ultimate() {
    if (!G || G.paused || G.phase !== "play" || G.ult < 100) return;
    G.ult = 0;
    G.phase = "cutin";
    G.phaseT = 3.6;
    G.summoned = 0;
    stopSuck();
    releaseInput();
    closeGreeting();
    const buddies = CONFIG.heroes.map((h, i) => i).filter(i => i !== G.heroIndex);
    const card = (i, leader) => {
      const h = CONFIG.heroes[i], b = document.createElement("button");
      b.className = leader ? "buddy leader joined" : "buddy";
      b.innerHTML = `<img src="${Art.src(`${h.id}:pose`)}" alt=""><span>${leader ? h.name : "點我召喚"}</span>`;
      if (!leader) b.addEventListener("pointerdown", e => { e.preventDefault(); join(b, h); });
      return b;
    };
    $("cutin-heroes").replaceChildren(card(G.heroIndex, true), ...buddies.map(i => card(i, false)));
    $("cutin-title").textContent = "快點擊召喚基友！";
    $("cutin-name").textContent = "";
    $("cutin").classList.remove("hidden");
    updateButtons();
  }

  function join(button, hero) {
    if (!G || G.phase !== "cutin" || button.classList.contains("joined")) return;
    button.classList.add("joined");
    button.querySelector("span").textContent = hero.shout;
    if (++G.summoned >= 4) {
      $("cutin-title").textContent = "全員到齊！！";
      $("cutin-name").textContent = CONFIG.ultName;
      G.phaseT = 1.1;
    }
  }
  function summonNext() {
    const b = document.querySelector("#cutin-heroes .buddy:not(.joined)");
    if (b) b.dispatchEvent(new PointerEvent("pointerdown"));
  }

  // 每位到場的隊員各佔附近的一個部位同時開吸
  function startUltFire() {
    $("cutin").classList.add("hidden");
    G.phase = "fire";
    G.phaseT = 2.6;
    G.items = [];
    G.dangers = [];
    G.dizzy = G.stuck = 0;
    const near = z => Math.hypot(z.x + z.w / 2 - G.x, z.y + z.h / 2 - G.y);
    const pool = G.zones.filter(z => !z.poison && !z.neutral).sort((a, b) => near(a) - near(b));
    const targets = pool.slice(0, 5);
    for (const z of targets) Object.assign(z, { itch: 0, swollen: 0, slapping: false, blood: 100 });
    const allies = CONFIG.heroes.map((h, i) => i).filter(i => i !== G.heroIndex).slice(0, G.summoned);
    G.squad = [G.heroIndex, ...allies].map((i, n) => ({
      hero: CONFIG.heroes[i], zone: targets[n % targets.length],
      from: { x: G.cam.x + (n % 2 ? W + 120 : -120), y: G.cam.y + rand(300, H - 300) }
    }));
    G.squad[0].from = { x: G.x, y: G.y };
    G.flash = 0;
    text(G.x, G.y - 220, G.summoned >= 4 ? "五重大吸引！！！" : `${G.summoned + 1} 人合體！`, "#ffd54f", 66, 1.6);
  }

  function updateUltFire(dt) {
    G.phaseT -= dt;
    G.shake = Math.max(G.shake, 0.14);
    const total = (8 + 3 * G.summoned) * G.stats.power;
    if (G.phaseT < 2.2) {
      addBlood(total / 2.2 * dt);
      for (const m of G.squad) {
        if (Math.random() < 0.5) suckEffects(dt * 0.4, m.zone.x + m.zone.w / 2, m.zone.y + m.zone.h / 2, "#ffd54f");
      }
      if ((G.textT -= dt) <= 0) {
        const m = pick(G.squad);
        text(m.zone.x + m.zone.w / 2, m.zone.y - 20, `+${Math.max(1, Math.round(G.gain))}%`, "#ffd54f", 50, 0.7);
        G.gain = 0;
        G.textT = 0.22;
      }
    }
    if (G.blood >= 100) return cheer();
    if (G.phaseT <= 0) {
      G.phase = "play";
      G.invincible = 1.5;
      const z = G.squad[0].zone;
      G.x = z.x + z.w / 2; G.y = z.y + z.h / 2;
    }
  }

  // ───────── 過關 ─────────
  function cheer() {
    G.phase = "cheer";
    G.phaseT = 2;
    G.blood = 100;
    G.sucking = null;
    G.items = [];
    G.dangers = [];
    $("cutin").classList.add("hidden");
    releaseInput();
    closeGreeting();
    G.shake = 0.8;
    for (const z of G.zones) {
      if (z.x + z.w > G.cam.x && z.x < G.cam.x + W && z.y + z.h > G.cam.y && z.y < G.cam.y + H) burst(z.x + z.w / 2, z.y + z.h / 2, "#fff", 10, 380);
    }
    text(G.x, G.y - 200, "吸出來了！", "#ffd54f", 80, 2);
    updateButtons();
  }

  function win() {
    G.phase = "won";
    const run = G, last = G.levelIndex === CONFIG.levels.length - 1;
    const rank = G.hurts === 0 ? "S" : G.hurts <= 2 ? "A" : "B";
    const title = { S: "吸星大法宗師", A: "專業級吸手", B: "勉強吸得出來" }[rank];
    dialog(`評價 ${rank}・${title}`,
      `${last ? "壓力吸出來了！" : "頭痛吸出來了！"}\n\n花費時間　${Math.round(run.time)} 秒\n彥棠身上的蚊子包　${run.bites.length} 個\n受傷次數　${run.hurts} 次`,
      [[last ? "觀看結局" : "前往任務二", () => { $("dialog").classList.add("hidden"); G = null; handlers.onWin(run.levelIndex); }],
       ["再打一次", () => start(run.levelIndex, run.heroIndex)]]);
  }

  // ───────── 主更新 ─────────
  function updateEffects(dt) {
    G.parts = G.parts.filter(p => {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.drag) { p.vx *= 1 - 2.2 * dt; p.vy *= 1 - 2.2 * dt; }
      return p.life > 0;
    });
    G.texts = G.texts.filter(t => { t.life -= dt; t.y -= 70 * dt; return t.life > 0; });
    G.ripples = G.ripples.filter(r => (r.t += dt) < 0.6);
    for (const b of G.bites) b.t += dt;
    G.shake = Math.max(0, G.shake - dt);
    G.flash = Math.max(0, G.flash - dt);
  }

  function update(dt) {
    if (!G || G.paused) return;
    if (G.phase === "cutin") {
      G.time += dt;
      if ((G.phaseT -= dt) <= 0) startUltFire();
      return;
    }
    updateEffects(dt);
    if (G.phase === "play") { G.time += dt; updatePlay(dt); }
    else if (G.phase === "fire") { G.time += dt; updateUltFire(dt); }
    else if (G.phase === "cheer") { if ((G.phaseT -= dt) <= 0) win(); }
    else if (G.phase === "dead") G.deadT += dt;
    if (G && G.phase !== "won") {
      followCamera(dt);
      exploreMini();
      updateButtons();
    }
  }

  function updatePlay(dt) {
    for (const k of ["invincible", "dizzy", "stuck", "interrupted"]) G[k] = Math.max(0, G[k] - dt);
    if (G.greet > 0 && (G.greet -= dt) <= 0) closeGreeting();

    // 移動：吸血中固定在區塊上
    const has = (...k) => k.some(x => input.keys.has(x));
    const kx = (has("arrowright", "d") ? 1 : 0) - (has("arrowleft", "a") ? 1 : 0);
    const ky = (has("arrowdown", "s") ? 1 : 0) - (has("arrowup", "w") ? 1 : 0);
    const flip = G.dizzy > 0 ? -1 : 1;
    if (G.stuck <= 0 && !G.sucking) {
      G.x += (kx * SPEED * dt + input.dx * 1.7) * flip * G.stats.speed;
      G.y += (ky * SPEED * dt + input.dy * 1.7) * flip * G.stats.speed;
      if (input.mouse.on && input.pointer === null && !kx && !ky) {     // 滑鼠：針尖追著游標
        const mx = input.mouse.x + G.cam.x - G.x, my = input.mouse.y + G.cam.y - G.y, d = Math.hypot(mx, my);
        if (d > 3) {
          const step = Math.min(d, SPEED * 1.7 * G.stats.speed * dt);
          G.x += mx / d * step * flip;
          G.y += my / d * step * flip;
        }
      }
    }
    input.dx = input.dy = 0;
    G.x = clamp(G.x, 40, G.mapW - 40);
    G.y = clamp(G.y, 40, G.mapH - 40);

    updateSuck(dt);
    if (G.phase !== "play") return;
    if (G.blood >= 100) return cheer();
    updateZones(dt);

    if ((G.hazardT -= dt) <= 0) {
      spawnHazard();
      G.hazardT = G.L.every * (G.blood > 60 ? 0.78 : 1) * rand(0.85, 1.15);
    }
    updateItems(dt);
    if (G.phase !== "play") return;
    updateDangers(dt);
  }

  function updateButtons() {
    const playing = G.phase === "play";
    const suck = $("btn-suck"), ult = $("btn-ult");
    suck.classList.toggle("hidden", !playing);
    suck.classList.toggle("down", playing && holding());
    suck.classList.toggle("onzone", playing && !!zoneAt(G.x, G.y));
    ult.classList.toggle("hidden", !playing);
    const ready = G.ult >= 100;
    ult.classList.toggle("ready", ready);
    ult.style.setProperty("--fill", `${G.ult}%`);
    const label = ready ? "召喚基友" : `${Math.floor(G.ult)}%`;
    if (ult.dataset.label !== label) {
      ult.dataset.label = label;
      ult.innerHTML = `<b>🌟</b><span>${label}</span>`;
    }
  }

  // ───────── 繪圖 ─────────
  function resize() {
    view.dpr = Math.min(2, window.devicePixelRatio || 1);
    view.w = canvas.clientWidth || window.innerWidth;
    view.h = canvas.clientHeight || window.innerHeight;
    canvas.width = view.w * view.dpr;
    canvas.height = view.h * view.dpr;
    H = clamp(Math.round(W * view.h / view.w), 1280, 1560);
    view.s = Math.min(view.w / W, view.h / H);
    view.ox = (view.w - W * view.s) / 2;
    view.oy = (view.h - H * view.s) / 2;
    if (G) snapCamera();
    // 按鈕貼著遊戲畫面擺，寬螢幕時才不會跑到老遠
    const put = (id, right, bottom, top) => {
      const el = $(id);
      el.style.right = `${view.ox + right * view.s}px`;
      if (top === undefined) el.style.bottom = `${view.oy + bottom * view.s}px`;
      else el.style.top = `${view.oy + top * view.s}px`;
    };
    put("btn-pause", 12, 0, 100);
    put("btn-suck", 16, 18);
    put("btn-ult", 240, 22);
  }

  function label(str, x, y, color, size = 28, tilt = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.font = `900 ${size}px "Microsoft JhengHei", "PingFang TC", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = size / 3.6;
    ctx.strokeStyle = "#16081f";
    ctx.strokeText(str, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(str, 0, 0);
    ctx.restore();
  }

  function sprite(key, x, y, w, h, angle = 0, flip = false) {
    const img = Art.img(key);
    if (!img) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  function render() {
    if (!G) return;
    const k = view.dpr, t = G.time, cam = G.cam;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#07040f";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const shake = G.shake * 22;
    ctx.setTransform(k * view.s, 0, 0, k * view.s, k * view.ox, k * view.oy);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();
    ctx.translate(Math.sin(t * 83) * shake, Math.cos(t * 71) * shake);

    ctx.save();
    ctx.translate(-cam.x, -cam.y);                  // 以下都是地圖座標
    drawMap(t);
    if (G.sucking) drawSuction(t);
    drawBites();
    if (G.phase === "play" || G.phase === "fire") drawZones(t);
    drawRipples();
    drawDangers(t);
    drawItems(t);
    if (G.phase === "fire") drawSquad(t);
    else drawHero(t);
    drawEffects();
    ctx.restore();

    drawHud(t);
    if (G.flash > 0) { ctx.fillStyle = `rgba(255,0,40,${G.flash})`; ctx.fillRect(-40, -40, W + 80, H + 80); }
    ctx.restore();
  }

  function drawMap(t) {
    const img = Art.img(G.L.image), cam = G.cam;
    ctx.fillStyle = "#150b2e";
    ctx.fillRect(cam.x - 20, cam.y - 20, W + 40, H + 40);
    if (img) ctx.drawImage(img, 0, 0, G.mapW, G.mapH);
    if (G.L.tag) {                                   // 標出誰是彥棠
      const tg = G.L.tag, tx = G.mapW * tg.at[0], ty = G.mapH * tg.at[1] + Math.sin(t * 5) * 6;
      label(`▼ ${tg.text}`, tx, ty, "#ffd54f", 44);
    }
    // 頭上的黑氣：吸得越多越淡
    const left = 1 - G.blood / 100;
    if (left > 0 && G.L.head) {
      const hx = G.mapW * G.L.head[0], hy = G.mapH * G.L.head[1], r = 520 + Math.sin(t * 3) * 24;
      const g = ctx.createRadialGradient(hx, hy, 40, hx, hy, r);
      g.addColorStop(0, `rgba(60,0,60,${0.42 * left})`); g.addColorStop(1, "rgba(60,0,60,0)");
      ctx.fillStyle = g;
      ctx.fillRect(hx - r, hy - r, r * 2, r * 2);
    }
  }

  // 吸血時的背景特效：周圍變暗、皮膚被吸得鼓起扭曲、放射光
  function drawSuction(t) {
    const x = G.x, y = G.y, cam = G.cam, img = Art.img(G.L.image);
    const color = G.sucking.poison ? "#76ff03" : G.hot === G.sucking ? "#ffd54f" : G.L.color;
    const dark = ctx.createRadialGradient(x, y, 120, x, y, 560);
    dark.addColorStop(0, "rgba(0,0,0,0)"); dark.addColorStop(1, "rgba(0,0,0,0.6)");
    ctx.fillStyle = dark;
    ctx.fillRect(cam.x - 20, cam.y - 20, W + 40, H + 40);
    if (img) for (let i = 3; i >= 1; i--) {
      const scale = 1 + (4 - i) * 0.07 + Math.sin(t * 22 - i) * 0.03;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, i * 44, 0, Math.PI * 2);
      ctx.clip();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(t * 10 + i) * 0.05);
      ctx.scale(scale, scale);
      ctx.translate(-x, -y);
      ctx.drawImage(img, 0, 0, G.mapW, G.mapH);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 2.2);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = color;
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(240, -16); ctx.lineTo(240, 16);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBites() {
    for (const b of G.bites) {
      const r = b.r * Math.min(1, b.t * 3);
      const g = ctx.createRadialGradient(b.x - r * 0.2, b.y - r * 0.2, 1, b.x, b.y, r);
      g.addColorStop(0, "rgba(255,190,180,0.95)"); g.addColorStop(0.45, "rgba(235,60,70,0.85)"); g.addColorStop(1, "rgba(235,60,70,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 部位區塊：框色＝等級，紅色液面＝剩多少血，下方條＝癢度
  function drawZones(t) {
    const aimed = G.phase === "play" ? zoneAt(G.x, G.y) : null, c = G.cam;
    for (const z of G.zones) {
      if (z.x + z.w < c.x - 60 || z.x > c.x + W + 60 || z.y + z.h < c.y - 60 || z.y > c.y + H + 60) continue;
      const hot = G.hot === z, on = aimed === z, cx = z.x + z.w / 2;
      const color = z.neutral ? "#90a4ae" : z.poison ? "#76ff03" : hot ? "#ffd54f" : ["", "#80deea", "#ffab40", "#ff5252"][z.grade];
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(z.x, z.y, z.w, z.h, 24);
      if (!z.poison && !z.neutral) {
        ctx.save();
        ctx.clip();
        const level = z.h * z.blood / 100;
        ctx.fillStyle = z.swollen > 0 ? "rgba(255,80,160,0.55)" : hot ? "rgba(255,213,79,0.34)" : "rgba(220,0,30,0.24)";
        if (z.swollen > 0) ctx.fillRect(z.x, z.y, z.w, z.h);
        else {
          ctx.beginPath();
          ctx.moveTo(z.x, z.y + z.h);
          for (let i = 0; i <= 8; i++) ctx.lineTo(z.x + z.w * i / 8, z.y + z.h - level + Math.sin(t * 5 + i * 1.3 + z.x) * 5);
          ctx.lineTo(z.x + z.w, z.y + z.h);
          ctx.fill();
        }
        ctx.restore();
        ctx.beginPath();
        ctx.roundRect(z.x, z.y, z.w, z.h, 24);
      }
      if (on || hot) { ctx.shadowColor = color; ctx.shadowBlur = 30; }
      ctx.strokeStyle = color;
      ctx.lineWidth = on || hot ? 7 : 4.5;
      ctx.setLineDash(on ? [] : [14, 10]);
      ctx.lineDashOffset = -t * 30;
      ctx.stroke();
      ctx.restore();

      const tag = z.neutral ? "✖" : z.poison ? "☠" : z.swollen > 0 ? "紅腫" : z.blood <= 0 ? "吸乾了" : "★".repeat(z.grade);
      label(on ? `${z.name} ${tag}` : tag, cx, z.y - (on ? 22 : 4), color, on ? 34 : 24);
      if (z.itch > 1) {
        ctx.fillStyle = "#16081f";
        ctx.fillRect(z.x, z.y + z.h + 6, z.w, 12);
        ctx.fillStyle = z.itch > 70 && Math.floor(t * 10) % 2 ? "#fff" : "#ff9100";
        ctx.fillRect(z.x + 2, z.y + z.h + 8, (z.w - 4) * z.itch / 100, 8);
      }
      if (hot) {
        label(`×2`, cx, z.y + z.h + 38, "#ffd54f", 34);
        for (let i = 0; i < 4; i++) {
          const a = t * 2.5 + i * Math.PI / 2;
          label("✦", cx + Math.cos(a) * (z.w / 2 + 22), z.y + z.h / 2 + Math.sin(a) * (z.h / 2 + 22), "#fff59d", 30);
        }
      }
    }
  }

  function drawRipples() {
    for (const r of G.ripples) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, r.t * 4);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3 + r.t * 6;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 140 * (1 - r.t / 0.6) + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 一隻手掌
  function hand(x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = "#f0bf96";
    ctx.strokeStyle = "#3a2418";
    ctx.lineWidth = 6;
    const part = (px, py, w, h, r, a = 0) => {
      ctx.save(); ctx.translate(px, py); ctx.rotate(a);
      ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, r); ctx.fill(); ctx.stroke(); ctx.restore();
    };
    for (let i = 0; i < 4; i++) part(-48 + i * 32, -72 + Math.abs(i - 1.5) * 10, 30, 94, 15);
    part(-82, 8, 32, 80, 16, -0.8);
    part(0, 18, 138, 126, 46);
    ctx.restore();
  }

  function drawDangers(t) {
    const c = G.cam;
    for (const d of G.dangers) {
      const info = CONFIG.dangers[d.type], on = d.warn <= 0, p = on ? 1 : 1 - d.warn / d.total;
      const blink = 0.16 + Math.abs(Math.sin(t * (8 + p * 18))) * 0.24;
      ctx.save();
      ctx.fillStyle = `rgba(255,23,68,${blink})`;
      ctx.strokeStyle = "#ff1744";
      ctx.lineWidth = 6;
      ctx.setLineDash(on ? [] : [18, 12]);
      if (d.type === "slap") {
        const z = d.zone, cx = z.x + z.w / 2, cy = z.y + z.h / 2, s = clamp(z.w / 170, 1.2, 2.6);
        ctx.beginPath();
        ctx.roundRect(z.x - 34, z.y - 34, z.w + 68, z.h + 68, 24);
        ctx.fill(); ctx.stroke();
        ctx.globalAlpha = on ? 1 : 0.35 + p * 0.5;
        hand(cx, cy - (on ? 0 : (1 - p) * 300), on ? s * 1.3 : s);
        ctx.globalAlpha = 1;
      } else if (d.type === "slipper") {
        ctx.beginPath(); ctx.arc(d.x, d.y, 110, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (on) sprite("slipper", d.x, d.y, 200, 300, -0.35);
        else { ctx.globalAlpha = 0.3 + p * 0.5; sprite("slipper", d.x, d.y - (1 - p) * 340, 160, 240, -0.35 + (1 - p) * 4); ctx.globalAlpha = 1; }
      } else if (d.type === "meeting") {
        ctx.fillStyle = on ? "rgba(255,193,7,0.75)" : `rgba(255,193,7,${blink})`;
        ctx.strokeStyle = "#ffca28";
        ctx.beginPath(); ctx.arc(d.x, d.y, 150, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        label("📅", d.x, d.y - 36, "#fff", 80);
      } else {
        const half = d.type === "sigh" ? 150 : 115;
        if (on) ctx.fillStyle = "rgba(190,230,255,0.72)";
        ctx.fillRect(d.x - half, c.y - 20, half * 2, H + 40);
        ctx.strokeRect(d.x - half, c.y - 20, half * 2, H + 40);
        if (on) for (let i = 0; i < 28; i++) label("💦", d.x + Math.sin(i * 7.7) * half, c.y + (i * 143 + t * 2200) % H, "#fff", 34);
      }
      ctx.restore();
      if (d.type !== "slap") label(on ? info.hit : `⚠ ${info.warn}`, d.x, (d.type === "sneeze" || d.type === "sigh" ? c.y + 220 : d.y - 160), on ? "#fff" : "#ffeb3b", on ? 66 : 34);
    }
  }

  function drawItems(t) {
    for (const it of G.items) {
      const frog = it.type === "frog";
      let key = frog ? (it.vy < 0 ? "frog2" : "frog1") : (Math.floor(it.t * 12) % 2 ? "bird2" : "bird1");
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.7)";
      ctx.shadowBlur = 18;
      sprite(key, it.x, it.y, frog ? 128 : 112, frog ? 110 : 100, 0, it.vx < 0);
      ctx.restore();
    }
  }

  // 畫指定隊員的動作圖，以重心為基準（資料來自 sprites.js）
  function drawFrame(hero, mode, ax, ay, k, flip, angle = 0) {
    const meta = SPRITES[hero.id], m = meta[mode] || meta.pose, img = Art.img(`${hero.id}:${mode}`) || Art.img(`${hero.id}:pose`);
    if (!img) return;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img, -m.cx * k, -m.cy * k, m.w * k, m.h * k);
    ctx.restore();
  }

  // (x, y) 是針尖，身體在針尖後方。size 約等於角色高度
  function mosquito(hero, mode, x, y, size) {
    const flip = x - G.cam.x < W / 2, dir = flip ? -1 : 1;
    if (typeof SPRITES === "undefined" || !SPRITES[hero.id]) {      // 內建暫代圖
      sprite(`${hero.id}:${mode}`, x - dir * size * 0.39, y - size * 0.29, size, size, 0, flip);
      return;
    }
    const k = size / 360, s = SPRITES[hero.id].suck;
    drawFrame(hero, mode, x - dir * (s.tip[0] - s.cx) * k, y - (s.tip[1] - s.cy) * k, k, flip);
  }

  function drawHero(t) {
    if (G.phase === "dead") {
      const fall = G.y + Math.min(260, G.deadT * 240), spin = Math.min(Math.PI, G.deadT * 5);
      if (typeof SPRITES !== "undefined" && SPRITES[G.hero.id]) drawFrame(G.hero, "dizzy", G.x, fall, HERO / 360, false, spin);
      else sprite(`${G.hero.id}:dizzy`, G.x, fall, HERO, HERO, spin);
      return;
    }
    const sucking = !!G.sucking, bad = sucking && G.sucking.poison;
    const mode = G.phase === "cheer" ? "win" : G.dizzy > 0 || bad ? "dizzy" : sucking ? "suck" : Math.floor(t * 11) % 2 ? "fly2" : "fly1";
    const size = HERO * (sucking ? 1 + Math.min(0.28, G.depth * 0.08) + Math.sin(t * 28) * 0.04 : 1);   // 越吸越脹
    const bob = sucking ? Math.sin(t * 36) * 3 : Math.sin(t * 6) * 4;
    ctx.save();
    ctx.shadowColor = sucking ? "#ff1744" : G.hero.accent;
    ctx.shadowBlur = sucking ? 36 : 20;
    if (G.invincible > 0 && G.phase === "play" && Math.floor(t * 18) % 2) ctx.globalAlpha = 0.35;
    mosquito(G.hero, mode, G.x, G.y + bob, size);
    ctx.restore();
    // 準星：針尖會刺到的位置
    if (!sucking && G.phase === "play") {
      ctx.save();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 4;
      ctx.shadowColor = "#000";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(G.x, G.y, 15, 0, Math.PI * 2);
      ctx.moveTo(G.x - 25, G.y); ctx.lineTo(G.x - 7, G.y);
      ctx.moveTo(G.x + 7, G.y); ctx.lineTo(G.x + 25, G.y);
      ctx.moveTo(G.x, G.y - 25); ctx.lineTo(G.x, G.y - 7);
      ctx.moveTo(G.x, G.y + 7); ctx.lineTo(G.x, G.y + 25);
      ctx.stroke();
      ctx.restore();
    }
    if (G.dizzy > 0) for (let i = 0; i < 3; i++) {
      const a = t * 7 + i * Math.PI * 2 / 3;
      label("💫", G.x + Math.cos(a) * 76, G.y - 110 + Math.sin(a) * 20, "#fff", 38);
    }
    if (G.stuck > 0) label(`💤 ${G.stuck.toFixed(1)}`, G.x, G.y - 140, "#ffd54f", 36);
  }

  function drawSquad(t) {
    const arrive = clamp((2.6 - G.phaseT) / 0.4, 0, 1), e = 1 - Math.pow(1 - arrive, 3);
    G.squad.forEach((m, i) => {
      const tx = m.zone.x + m.zone.w / 2, ty = m.zone.y + m.zone.h / 2;
      const x = m.from.x + (tx - m.from.x) * e, y = m.from.y + (ty - m.from.y) * e + Math.sin(t * 30 + i) * 4;
      ctx.save();
      ctx.shadowColor = m.hero.accent;
      ctx.shadowBlur = 34;
      mosquito(m.hero, arrive < 1 ? "fly1" : "suck", x, y, HERO * (1.05 + 0.1 * Math.sin(t * 20 + i)));
      ctx.restore();
    });
  }

  function drawEffects() {
    for (const p of G.parts) {
      ctx.globalAlpha = Math.min(1, p.life * 2.5);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const x of G.texts) {
      const age = x.max - x.life, pop = age < 0.14 ? 1.6 - age * 4.3 : 1;
      ctx.globalAlpha = Math.min(1, x.life * 3);
      label(x.str, x.x, x.y, x.color, x.size * pop, x.tilt);
    }
    ctx.globalAlpha = 1;
  }

  // ───────── 畫面上固定的介面（不跟著地圖移動）─────────
  function drawHud() {
    label(`🩸 ${G.L.meter}`, 150, 38, "#fff", 32);
    label(`${Math.floor(G.blood)}%`, W - 66, 38, "#ffd54f", 36);
    ctx.fillStyle = "#16081f";
    ctx.beginPath(); ctx.roundRect(22, 62, W - 44, 46, 23); ctx.fill();
    const g = ctx.createLinearGradient(0, 62, 0, 108);
    g.addColorStop(0, "#ff5252"); g.addColorStop(1, "#8e0000");
    ctx.fillStyle = g;
    if (G.blood > 0) { ctx.beginPath(); ctx.roundRect(28, 68, Math.max(34, (W - 56) * G.blood / 100), 34, 17); ctx.fill(); }

    drawMini();

    if (G.phase !== "play") return;
    for (let i = 0; i < G.stats.hp; i++) label(i < G.hp ? "❤️" : "🖤", 44 + i * 52, H - 52, "#fff", 38);
  }

  // 小地圖（左上角）：整張照片縮圖，飛過的地方才會亮，白框是目前看到的範圍
  function drawMini() {
    const m = G.mini, mx = 22, my = 128, pad = 6, sx = m.w / G.mapW, sy = m.h / G.mapH;
    ctx.save();
    ctx.fillStyle = "rgba(8,4,20,0.78)";
    ctx.strokeStyle = "#ffd54f";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(mx - pad, my - pad, m.w + pad * 2, m.h + pad * 2, 10); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 0.22;
    ctx.drawImage(m.thumb, mx, my);                 // 還沒探索的地方：暗暗的
    ctx.globalAlpha = 1;
    const rc = m.reveal.getContext("2d");           // 探索過的地方：完整顯示
    rc.globalCompositeOperation = "source-over";
    rc.clearRect(0, 0, m.w, m.h);
    rc.drawImage(m.thumb, 0, 0);
    rc.globalCompositeOperation = "destination-in";
    rc.drawImage(m.mask, 0, 0);
    ctx.drawImage(m.reveal, mx, my);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(mx + G.cam.x * sx, my + G.cam.y * sy, W * sx, H * sy);
    const px = mx + G.x * sx, py = my + G.y * sy;
    ctx.fillStyle = Math.floor(G.time * 4) % 2 ? G.hero.accent : "#fff";
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // ───────── 操作 ─────────
  function releaseInput() {
    input.pointer = null;
    input.suck = false;
    input.mouseDown = false;
    input.dx = input.dy = 0;
    input.keys.clear();
    $("btn-suck").classList.remove("down");
  }

  // 電腦滑鼠：蚊子追著游標飛，按住左鍵吸血（滑鼠只有一個指標，不能像手機那樣一手移動一手按鍵）
  function mouseMove(e) {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - r.left - view.ox) / view.s;
    input.mouse.y = (e.clientY - r.top - view.oy) / view.s;
    input.mouse.on = true;
  }
  canvas.addEventListener("pointerdown", e => {
    e.preventDefault();
    if (e.pointerType === "mouse") {
      if (!G || G.paused || e.button !== 0) return;
      mouseMove(e);
      input.mouseDown = true;
      canvas.setPointerCapture(e.pointerId);
      return;
    }
    if (!G || G.paused || input.pointer !== null) return;
    input.pointer = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    input.lastX = e.clientX;
    input.lastY = e.clientY;
  });
  canvas.addEventListener("pointermove", e => {
    if (e.pointerType === "mouse") { mouseMove(e); return; }
    if (e.pointerId !== input.pointer) return;
    input.dx += (e.clientX - input.lastX) / view.s;
    input.dy += (e.clientY - input.lastY) / view.s;
    input.lastX = e.clientX;
    input.lastY = e.clientY;
  });
  const pointerEnd = e => {
    if (e.pointerType === "mouse") { input.mouseDown = false; return; }
    if (e.pointerId === input.pointer) input.pointer = null;
  };
  canvas.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !input.mouseDown) input.mouse.on = false; });
  canvas.addEventListener("pointerup", pointerEnd);
  canvas.addEventListener("pointercancel", pointerEnd);

  const suckBtn = $("btn-suck");
  suckBtn.addEventListener("pointerdown", e => {
    e.preventDefault();
    if (!G || G.paused) return;
    suckBtn.setPointerCapture(e.pointerId);
    input.suck = true;
  });
  const suckEnd = () => { input.suck = false; };
  suckBtn.addEventListener("pointerup", suckEnd);
  suckBtn.addEventListener("pointercancel", suckEnd);
  suckBtn.addEventListener("lostpointercapture", suckEnd);

  $("btn-ult").addEventListener("pointerdown", e => { e.preventDefault(); ultimate(); });
  $("greet-close").addEventListener("pointerdown", e => { e.preventDefault(); if (G && !G.paused) closeGreeting(); });
  $("greet-share").addEventListener("pointerdown", e => { e.preventDefault(); shareGreeting(); });
  $("screen-game").addEventListener("contextmenu", e => e.preventDefault());
  $("btn-pause").addEventListener("click", pause);

  window.addEventListener("keydown", e => {
    if (!G || G.paused) return;
    const k = e.key.toLowerCase();
    if (k === " " || k.startsWith("arrow")) e.preventDefault();
    if (k === "l") G.phase === "cutin" ? summonNext() : ultimate();
    else if (k === "escape" || k === "p") pause();
    else input.keys.add(k);
  });
  window.addEventListener("keyup", e => input.keys.delete(e.key.toLowerCase()));
  window.addEventListener("blur", releaseInput);
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("resize", resize);

  return {
    init: h => { handlers = h; },
    start, update, render, ultimate, summonNext, spawnHazard, zoneAt,
    get state() { return G; },
    input
  };
})();
