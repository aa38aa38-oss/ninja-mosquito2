// 劇情播放器：字幕慢慢打字，紀錄影像風格
const Story = (() => {
  const CHAR_MS = 110, PAUSE_MS = 320, HOLD_MS = 1900;
  const $ = id => document.getElementById(id);
  let scenes = [], sceneIndex = 0, lineIndex = 0, charIndex = 0;
  let timer = null, clock = null, done = null, startedAt = 0, audio = null;

  function tick() {
    if (!audio || window.soundOn === false) return;
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = "square";
    osc.frequency.value = 1500 + Math.random() * 300;
    gain.gain.setValueAtTime(0.025, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.04);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.05);
  }

  function el(tag, cls, src) {
    const node = document.createElement(tag);
    node.className = cls;
    if (src) { node.src = src; node.alt = ""; }
    return node;
  }

  function buildShot(kind) {
    const shot = el("div", "shot");
    if (kind === "galaxy") shot.append(el("img", "bg", Art.src("galaxy")));
    if (kind === "ade") shot.append(el("img", "bg", Art.src("space")), el("img", "ade", Art.src("ade")));
    if (kind === "voyage") shot.append(el("img", "bg", Art.src("space")), el("img", "planet", Art.src("planet")), el("img", "ship", Art.src("ship")));
    if (kind === "relief") {
      const team = el("div", "team");
      CONFIG.heroes.forEach(h => team.append(el("img", "", Art.src(`${h.id}:pose`))));
      shot.classList.add("relief");
      shot.append(el("img", "bg wide", Art.src("relief")), team);
    }
    return shot;
  }

  function showOrder() {
    const order = el("div", "order");
    order.innerHTML = "<small>★ 宇宙訂單 ★</small><b>「阿德救救我……」</b><small>下單人：藍星 彥棠</small>";
    $("story-stage").firstChild.append(order);
  }

  function startScene() {
    const s = scenes[sceneIndex];
    $("story-stage").replaceChildren(buildShot(s.scene));
    $("story-caption").textContent = s.caption;
    lineIndex = 0;
    timer = setTimeout(startLine, 900);
    $("story-text").textContent = "";
  }

  function startLine() {
    charIndex = 0;
    $("story-text").textContent = "";
    if (scenes[sceneIndex].orderAt === lineIndex) showOrder();
    type();
  }

  function type() {
    const chars = Array.from(scenes[sceneIndex].lines[lineIndex]);
    if (charIndex < chars.length) {
      const c = chars[charIndex++];
      $("story-text").textContent += c;
      tick();
      timer = setTimeout(type, "，。：！？、…—".includes(c) ? PAUSE_MS : CHAR_MS);
    } else {
      timer = setTimeout(nextLine, HOLD_MS);
    }
  }

  function nextLine() {
    clearTimeout(timer);
    if (++lineIndex < scenes[sceneIndex].lines.length) return startLine();
    if (++sceneIndex < scenes.length) return startScene();
    finish();
  }

  // 點一下：打字中就整句顯示；已打完就跳下一句
  function advance() {
    if (!done) return;
    const s = scenes[sceneIndex], text = $("story-text").textContent;
    if (text === "") {           // 場景剛切換、還沒開始打字
      clearTimeout(timer);
      return startLine();
    }
    if (text !== s.lines[lineIndex]) {
      clearTimeout(timer);
      $("story-text").textContent = s.lines[lineIndex];
      timer = setTimeout(nextLine, HOLD_MS);
    } else {
      nextLine();
    }
  }

  function updateClock() {
    const ms = performance.now() - startedAt;
    const p = n => String(Math.floor(n)).padStart(2, "0");
    $("story-timecode").textContent = `${p(ms / 3600000)}:${p(ms / 60000 % 60)}:${p(ms / 1000 % 60)}:${p(ms % 1000 / 42)}`;
  }

  function finish() {
    clearTimeout(timer);
    clearInterval(clock);
    $("story-stage").replaceChildren();
    const callback = done;
    done = null;
    if (callback) callback();
  }

  function play(list, onDone) {
    clearTimeout(timer);
    clearInterval(clock);
    scenes = list; sceneIndex = 0; done = onDone;
    startedAt = performance.now();
    clock = setInterval(updateClock, 60);
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!audio && Ctx) audio = new Ctx();
    if (audio) audio.resume();
    startScene();
  }

  $("screen-story").addEventListener("click", advance);
  $("btn-skip").addEventListener("click", e => { e.stopPropagation(); finish(); });

  return { play, advance };
})();
