// 畫面切換與流程：首頁 → 開場劇情 → 選角 → 任務一 → 任務二 → 結局 → 製作名單
(() => {
  const $ = id => document.getElementById(id);
  const bgm = $("bgm");
  let current = "title", heroIndex = 0;

  function show(name) {
    current = name;
    document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === `screen-${name}`));
  }

  function music(file) {
    if (!bgm.src.endsWith(file)) bgm.src = `assets/${file}`;
    bgm.volume = 0.5;
    bgm.play().catch(() => {});
  }

  function heroImages(container) {
    $(container).replaceChildren(...CONFIG.heroes.map(h => {
      const img = document.createElement("img");
      img.src = Art.src(`${h.id}:pose`);
      img.alt = h.name;
      return img;
    }));
  }

  function selectHero(i) {
    heroIndex = i;
    const h = CONFIG.heroes[i];
    $("preview-img").src = Art.src(`${h.id}:pose`);
    $("preview-name").textContent = h.name;
    $("preview-name").style.color = h.accent;
    $("preview-title").textContent = h.title;
    $("preview-quote").textContent = `「${h.quote}」`;
    $("preview-perk").innerHTML = `<b>${h.icon} 特殊能力【${h.skill}】</b>${h.perk}`;
    const s = { ...CONFIG.base, ...h.stats };
    const bars = [["生命", s.hp > 8 ? 4 : s.regen ? 5 : 3], ["速度", s.speed > 1 ? 5 : 3], ["吸力", s.power > 1 ? 5 : 3], ["止癢", s.itch < 1 ? 5 : 3], ["大招", s.ultGain > 1 ? 5 : 3]];
    $("preview-stats").innerHTML = bars.map(([n, v]) => `<span class="${v > 3 ? "up" : ""}">${n}<i>${"●".repeat(v)}<em>${"●".repeat(5 - v)}</em></i></span>`).join("");
    [...$("select-list").children].forEach((c, n) => c.classList.toggle("selected", n === i));
  }

  function buildSelect() {
    $("select-list").replaceChildren(...CONFIG.heroes.map((h, i) => {
      const card = document.createElement("button");
      card.className = "card";
      card.innerHTML = `<img src="${Art.src(`${h.id}:pose`)}" alt=""><span>${h.name.split("・").pop()}</span><small>${h.icon}${h.tag}</small>`;
      card.addEventListener("click", () => selectHero(i));
      return card;
    }));
    selectHero(heroIndex);
  }

  let nextLevel = 0;
  function openSelect(level = 0) {
    nextLevel = level;
    $("select-title").textContent = level ? "要換誰出擊任務二？" : "選擇出擊隊員";
    $("btn-go").textContent = level ? "出擊任務二！" : "出擊！";
    show("select");
    buildSelect();
  }

  function playLevel(i) {
    show("game");
    music(i === 0 ? "music.mp3" : "music2.mp3");
    Game.start(i, heroIndex);
  }

  function ending() {
    show("story");
    music("music2.mp3");
    Story.play(CONFIG.ending, birthday);
  }

  // 最後的結局畫面：合照＋生日快樂＋彩帶
  function birthday() {
    show("birthday");
    unlockGallery();
    const colors = ["#ff5252", "#ffd54f", "#69f0ae", "#40c4ff", "#ff80ab", "#ffffff"];
    $("bd-confetti").replaceChildren(...Array.from({ length: 70 }, (_, i) => {
      const p = document.createElement("i");
      p.style.left = `${Math.random() * 100}%`;
      p.style.background = colors[i % colors.length];
      p.style.animationDuration = `${3 + Math.random() * 3.5}s`;
      p.style.animationDelay = `${-Math.random() * 6}s`;
      return p;
    }));
  }

  function credits() {
    show("credits");
    heroImages("credits-heroes");
    $("credits-list").innerHTML = CONFIG.credits.map(([role, name]) => `<div><span>${role}</span>${name}</div>`).join("");
  }
  $("btn-bd-credits").addEventListener("click", credits);
  $("btn-bd-home").addEventListener("click", () => { show("title"); music("music.mp3"); });

  // ───── 精彩回顧 ─────
  const PICTURES = [
    ["封面", "assets/cover.jpg"],
    ["宇宙銀河", "assets/galaxy.jpg"],
    ["幹什麼車", "assets/ship.png"],
    ["任務一", "assets/level1.jpg"],
    ["任務二", "assets/level2.jpg"],
    ["任務成功", "assets/victory.jpg"],
    ["生日合照", "assets/ending.jpg"]
  ];
  let picture = 0;
  function showPicture(i) {
    picture = (i + PICTURES.length) % PICTURES.length;
    $("gal-img").src = PICTURES[picture][1];
    $("gal-img").alt = PICTURES[picture][0];
    $("gal-caption").textContent = `${PICTURES[picture][0]}（${picture + 1}／${PICTURES.length}）`;
    $("gal-view").classList.remove("hidden");
  }
  function gallery() {
    show("gallery");
    $("gal-view").classList.add("hidden");
    $("gal-grid").replaceChildren(...PICTURES.map(([name, src], i) => {
      const b = document.createElement("button");
      b.className = "gal-card";
      b.innerHTML = `<img src="${src}" alt=""><span>${name}</span>`;
      b.addEventListener("click", () => showPicture(i));
      return b;
    }));
  }
  // 看過結局後，首頁才出現回顧按鈕（避免生日驚喜提早破梗）
  function unlockGallery() {
    try { localStorage.setItem("cleared", "1"); } catch (e) { /* 存不了就算了 */ }
    $("btn-title-gallery").classList.remove("hidden");
  }
  try { if (localStorage.getItem("cleared")) $("btn-title-gallery").classList.remove("hidden"); } catch (e) { /* 同上 */ }
  const replay = scenes => { show("story"); music("music2.mp3"); Story.play(scenes, gallery); };
  const on = (id, fn) => $(id).addEventListener("click", fn);
  on("btn-bd-gallery", gallery);
  on("btn-cr-gallery", gallery);
  on("btn-title-gallery", gallery);
  on("btn-cr-birthday", birthday);
  on("btn-gal-birthday", birthday);
  on("btn-gal-credits", credits);
  on("btn-gal-home", () => { show("title"); music("music.mp3"); });
  on("btn-gal-intro", () => replay(CONFIG.intro));
  on("btn-gal-ending", () => replay(CONFIG.ending));
  on("btn-gal-prev", () => showPicture(picture - 1));
  on("btn-gal-next", () => showPicture(picture + 1));
  on("btn-gal-close", () => $("gal-view").classList.add("hidden"));

  // 聲音開關（音樂與打字音效），記住上次的選擇
  let soundOn = true;
  const ICON_ON = '<svg viewBox="0 0 68 64" aria-hidden="true"><path d="M4 22h12L32 8v48L16 42H4z" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><path d="M38 24q7 8 0 16"/><path d="M45 17q13 15 0 30"/><path d="M52 11q19 21 0 42"/></g></svg>';
  const ICON_OFF = '<svg viewBox="0 0 68 64" aria-hidden="true"><path d="M4 22h12L32 8v48L16 42H4z" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><path d="M38 24q7 8 0 16"/><path d="M45 17q13 15 0 30"/><path d="M52 11q19 21 0 42"/></g><path d="M12 4L60 60" stroke="#fff" stroke-width="11" fill="none"/><path d="M12 4L60 60" stroke="currentColor" stroke-width="5" stroke-linecap="round" fill="none"/></svg>';
  try { soundOn = localStorage.getItem("sound") !== "off"; } catch (e) { /* 無痕模式等 */ }
  function applySound() {
    window.soundOn = soundOn;
    bgm.muted = !soundOn;
    document.querySelectorAll(".sound-toggle").forEach(b => { b.innerHTML = soundOn ? ICON_ON : ICON_OFF; b.setAttribute("aria-label", soundOn ? "關閉音樂" : "開啟音樂"); });
  }
  document.querySelectorAll(".sound-toggle").forEach(b => b.addEventListener("click", e => {
    e.stopPropagation();
    soundOn = !soundOn;
    try { localStorage.setItem("sound", soundOn ? "on" : "off"); } catch (err) { /* 存不了就算了 */ }
    applySound();
    if (soundOn && bgm.src) bgm.play().catch(() => {});
  }));
  applySound();

  Game.init({
    onWin: (i, change) => (i + 1 >= CONFIG.levels.length ? ending() : change ? openSelect(i + 1) : playLevel(i + 1)),
    onSwitch: openSelect,
    onHome: () => { show("title"); music("music.mp3"); }
  });

  $("btn-start").addEventListener("click", () => {
    music("music.mp3");
    show("story");
    Story.play(CONFIG.intro, () => openSelect(0));
  });
  $("btn-help").addEventListener("click", () => $("help").classList.remove("hidden"));
  $("btn-help-close").addEventListener("click", () => $("help").classList.add("hidden"));
  $("btn-go").addEventListener("click", () => playLevel(nextLevel));
  $("btn-home").addEventListener("click", () => { show("title"); music("music.mp3"); });
  window.addEventListener("keydown", e => {
    if (current === "story" && (e.key === " " || e.key === "Enter")) { e.preventDefault(); Story.advance(); }
  });

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));   // 切分頁回來時避免一次跳太多
    last = now;
    if (current === "game") { Game.update(dt); Game.render(); }
    requestAnimationFrame(loop);
  }

  Art.loadAll().then(() => {
    heroImages("title-heroes");
    $("btn-start").disabled = false;
    $("btn-start").textContent = "開始任務";
    requestAnimationFrame(loop);
    if (location.hash === "#birthday") birthday();        // 網址加 #birthday 可以直接看結局畫面
    if (location.hash === "#gallery") gallery();
  });
})();

// 防止手機（iOS／LINE 內建瀏覽器）手指按著畫面時整頁被往下拉：
// 除了可捲動的說明視窗，其他地方一律擋掉 touchmove 與縮放手勢
(() => {
  const scrollable = el => el.closest && el.closest(".panel, #credits-box, #select-list, #gal-wrap");
  const stop = e => { if (!scrollable(e.target)) e.preventDefault(); };
  document.addEventListener("touchmove", stop, { passive: false });
  document.addEventListener("touchstart", e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  for (const g of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(g, e => e.preventDefault());
  document.addEventListener("contextmenu", e => e.preventDefault());
  window.addEventListener("scroll", () => window.scrollTo(0, 0));
})();
