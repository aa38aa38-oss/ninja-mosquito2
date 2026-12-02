// 內建暫代圖（全部用 SVG 畫）。assets 資料夾放了同名圖片就會自動改用圖片。
const Art = (() => {
  const wrap = (w, h, body) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
  const url = svg => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);

  // 固定亂數，讓星空每次長得一樣
  function seeded(seed) {
    return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  }
  function stars(w, h, n, seed) {
    const r = seeded(seed);
    let out = "";
    for (let i = 0; i < n; i++) {
      out += `<circle cx="${(r() * w).toFixed(0)}" cy="${(r() * h).toFixed(0)}" r="${(r() * 1.9 + 0.4).toFixed(1)}" fill="#fff" opacity="${(r() * 0.7 + 0.3).toFixed(2)}"/>`;
    }
    return out;
  }

  // ───────── 蚊子猛男 ─────────
  // 每組姿勢：[左手肘, 左手, 右手肘, 右手, 左膝, 左腳, 右膝, 右腳]
  const POSES = {
    flex: [[42, 108], [52, 66], [198, 108], [188, 66], [88, 192], [72, 224], [152, 192], [168, 224]],
    sky: [[50, 66], [30, 24], [188, 138], [150, 156], [80, 188], [54, 220], [150, 196], [158, 226]],
    side: [[40, 96], [8, 82], [92, 132], [34, 122], [72, 180], [92, 214], [170, 194], [200, 220]],
    crab: [[40, 134], [96, 158], [200, 134], [144, 158], [78, 190], [80, 224], [162, 190], [160, 224]],
    wide: [[36, 80], [10, 38], [204, 80], [230, 38], [66, 186], [36, 220], [174, 186], [204, 220]],
    fly1: [[50, 130], [66, 162], [190, 122], [212, 144], [96, 194], [70, 208], [138, 196], [116, 218]],
    fly2: [[52, 126], [62, 160], [188, 128], [208, 152], [98, 196], [76, 214], [140, 192], [120, 212]],
    suck: [[74, 140], [132, 150], [196, 128], [176, 164], [88, 190], [58, 202], [136, 198], [112, 222]],
    dizzy: [[40, 130], [20, 156], [200, 130], [220, 156], [84, 196], [54, 214], [156, 196], [186, 214]]
  };

  function limb(a, b, c, skin, width) {
    const d = `M${a} L${b} L${c}`;
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    // 由下往上：外框 → 暗面 → 亮面 → 反光，做出肌肉的立體感
    const line = (stroke, w, dx, dy, extra = "") =>
      `<path d="${d}" transform="translate(${dx} ${dy})" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
    const r = width * 0.72;
    return `${line("#1a0f14", width + 7, 0, 0)}
      <circle cx="${mid[0]}" cy="${mid[1]}" r="${r + 3.5}" fill="#1a0f14"/>
      ${line(skin, width, 0, 0)}<circle cx="${mid[0]}" cy="${mid[1]}" r="${r}" fill="${skin}"/>
      ${line("#5a1e0a", width, 0, 0, 'opacity="0.34"')}
      ${line(skin, width * 0.68, -1.6, -1.8)}<circle cx="${mid[0] - 1.8}" cy="${mid[1] - 2}" r="${r * 0.74}" fill="${skin}"/>
      <ellipse cx="${mid[0] - 4}" cy="${mid[1] - 5}" rx="${r * 0.4}" ry="${r * 0.26}" transform="rotate(-35 ${mid[0] - 4} ${mid[1] - 5})" fill="#fff" opacity="0.42"/>`;
  }
  function glove(p, color) {
    return `<circle cx="${p[0]}" cy="${p[1]}" r="13" fill="${color}" stroke="#1a0f14" stroke-width="3"/>`;
  }
  function leg(hip, knee, foot, h) {
    return limb(hip, knee, foot, h.skin, 18) +
      `<path d="M${knee} L${foot}" fill="none" stroke="#1d1d24" stroke-width="18" stroke-linecap="round"/>
       <path d="M${knee} L${foot}" fill="none" stroke="#fff" stroke-width="18" stroke-dasharray="4 11" stroke-dashoffset="-8"/>
       <ellipse cx="${foot[0]}" cy="${foot[1]}" rx="15" ry="9" fill="${h.color}" stroke="#1a0f14" stroke-width="3"/>`;
  }
  function hair(h) {
    const s = `stroke="#1a0f14" stroke-width="3"`;
    if (h.hair === "horns") return `<path d="M90 52 L66 26 L100 36Z M150 52 L174 26 L140 36Z" fill="${h.accent}" ${s}/>`;
    if (h.hair === "mohawk") return `<path d="M108 36 L112 4 L120 24 L128 2 L132 36Z" fill="${h.accent}" ${s}/>`;
    if (h.hair === "spike") return `<path d="M90 50 L78 20 L103 34 L104 8 L121 31 L142 6 L139 35 L166 24 L150 52Z" fill="${h.color}" ${s}/>`;
    if (h.hair === "tail") return `<path d="M142 40 Q196 20 188 92 Q170 60 146 62Z" fill="${h.accent}" ${s}/>`;
    return `<ellipse cx="108" cy="42" rx="9" ry="5" fill="#fff" opacity="0.55"/>`;
  }

  function heroSVG(h, mode) {
    const pose = POSES[mode === "pose" ? h.pose : mode];
    const [le, lh, re, rh, lk, lf, rk, rf] = pose;
    const wingTilt = mode === "fly2" ? 8 : -30;
    const sucking = mode === "suck";
    const dizzy = mode === "dizzy";

    const wings = [[-1, 84], [1, 156]].map(([dir, x]) =>
      `<g transform="rotate(${dir * wingTilt} ${x} 100)">
        <ellipse cx="${x + dir * 48}" cy="82" rx="52" ry="20" fill="#dff6ff" fill-opacity="0.72" stroke="#6ec6e8" stroke-width="2.5"/>
        <path d="M${x} 92 Q${x + dir * 40} 70 ${x + dir * 88} 80" fill="none" stroke="#6ec6e8" stroke-width="1.6"/>
        <ellipse cx="${x + dir * 36}" cy="112" rx="34" ry="12" fill="#dff6ff" fill-opacity="0.55" stroke="#6ec6e8" stroke-width="2"/>
      </g>`).join("");

    const torso = `
      <path d="M72 92 Q120 76 168 92 L160 130 L142 168 L98 168 L80 130Z" fill="${h.skin}" stroke="#1a0f14" stroke-width="4"/>
      <path d="M82 94 Q120 82 158 94 L154 124 Q137 136 121 124 Q103 136 86 124Z" fill="#f4f1ea" stroke="#1a0f14" stroke-width="3"/>
      <path d="M121 90 L121 124" stroke="#b9b3a6" stroke-width="3"/>
      <path d="M90 98 Q105 92 116 98 M126 98 Q137 92 152 98" fill="none" stroke="${h.accent}" stroke-width="5" stroke-linecap="round"/>
      <path d="M121 134 L121 162 M105 141 H137 M107 152 H135" fill="none" stroke="#1a0f14" stroke-width="2.4" opacity="0.65"/>
      <path d="M97 162 H143 L149 182 L129 188 L120 176 L111 188 L91 182Z" fill="${h.color}" stroke="#1a0f14" stroke-width="3"/>
      <rect x="98" y="159" width="44" height="9" rx="4" fill="${h.accent}" stroke="#1a0f14" stroke-width="2.5"/>
      <path d="M72 92 Q120 76 168 92 L160 130 L142 168 L98 168 L80 130Z" fill="url(#side)"/>
      <path d="M92 130 Q99 142 96 156 M150 130 Q141 142 144 156" fill="none" stroke="#5a1e0a" stroke-width="3" stroke-linecap="round" opacity="0.45"/>
      <path d="M90 101 Q100 96 110 100" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.8"/>
      <circle cx="121" cy="108" r="8" fill="${h.color}" stroke="#1a0f14" stroke-width="2.5"/><circle cx="118" cy="105" r="2.6" fill="#fff"/>`;

    const pads = [[76, -1], [164, 1]].map(([x, dir]) =>
      `<ellipse cx="${x + dir * 4}" cy="96" rx="22" ry="15" transform="rotate(${dir * 24} ${x} 96)" fill="${h.color}" stroke="#1a0f14" stroke-width="3.5"/>
       <ellipse cx="${x + dir * 4}" cy="92" rx="11" ry="4" transform="rotate(${dir * 24} ${x} 96)" fill="#fff" opacity="0.45"/>`).join("");

    const eyes = dizzy
      ? `<path d="M96 54 l14 14 M110 54 l-14 14 M130 54 l14 14 M144 54 l-14 14" stroke="#1a0f14" stroke-width="4" stroke-linecap="round"/>`
      : `<ellipse cx="103" cy="60" rx="14" ry="11" fill="${h.accent}" stroke="#1a0f14" stroke-width="3"/>
         <ellipse cx="137" cy="60" rx="14" ry="11" fill="${h.accent}" stroke="#1a0f14" stroke-width="3"/>
         <path d="M95 56 h16 M95 62 h16 M101 51 v18 M129 56 h16 M129 62 h16 M139 51 v18" stroke="#1a0f14" stroke-width="1" opacity="0.4"/>
         <circle cx="99" cy="56" r="3.4" fill="#fff"/><circle cx="133" cy="56" r="3.4" fill="#fff"/>
         <path d="M88 45 L116 52 M152 45 L124 52" stroke="#1a0f14" stroke-width="5" stroke-linecap="round"/>`;

    const needleEnd = sucking ? [214, 190] : (dizzy ? [150, 96] : [126, 112]);
    const needle = `
      <path d="M120 80 L${needleEnd}" stroke="#1a0f14" stroke-width="8" stroke-linecap="round"/>
      <path d="M120 80 L${needleEnd}" stroke="${sucking ? "#ff5252" : "#cfd8dc"}" stroke-width="3.5" stroke-linecap="round"/>`;

    const head = `
      <path d="M106 36 Q88 6 64 12 M134 36 Q152 6 176 12" fill="none" stroke="#1a0f14" stroke-width="4" stroke-linecap="round"/>
      <circle cx="63" cy="12" r="7" fill="${h.color}" stroke="#1a0f14" stroke-width="3"/>
      <circle cx="177" cy="12" r="7" fill="${h.color}" stroke="#1a0f14" stroke-width="3"/>
      <path d="M90 56 Q90 30 120 30 Q150 30 150 56 L146 78 Q134 94 120 94 Q106 94 94 78Z" fill="${h.skin}" stroke="#1a0f14" stroke-width="4"/>
      ${hair(h)}${eyes}
      <path d="M106 79 Q120 ${dizzy ? 72 : 90} 134 79" fill="#fff" stroke="#1a0f14" stroke-width="3"/>`;

    const defs = `<defs>
      <linearGradient id="side" x1="0" y1="0" x2="1" y2="0.4"><stop offset="0" stop-color="#fff" stop-opacity="0.22"/><stop offset="0.45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#2a0a00" stop-opacity="0.42"/></linearGradient>
      <radialGradient id="aura"><stop offset="0.35" stop-color="${h.accent}" stop-opacity="0.55"/><stop offset="1" stop-color="${h.accent}" stop-opacity="0"/></radialGradient>
    </defs>`;
    const aura = mode === "pose" ? `<ellipse cx="120" cy="128" rx="118" ry="112" fill="url(#aura)"/>` : "";

    return wrap(240, 240, defs + aura + wings +
      leg([104, 176], lk, lf, h) + leg([136, 176], rk, rf, h) +
      torso +
      limb([78, 102], le, lh, h.skin, 21) + limb([162, 102], re, rh, h.skin, 21) +
      pads + head + glove(lh, h.color) + glove(rh, h.color) + needle);
  }

  // ───────── 干擾道具 ─────────
  function slipperSVG() {
    return wrap(200, 300, `
      <path d="M100 6 Q182 8 186 84 Q188 130 168 176 Q154 214 166 250 Q162 294 100 296 Q38 294 34 250 Q46 214 32 176 Q12 130 14 84 Q18 8 100 6Z" fill="#1565c0" stroke="#0a2a55" stroke-width="7"/>
      <path d="M100 20 Q168 22 172 86 Q173 128 154 174 Q140 214 152 247 Q148 278 100 280 Q52 278 48 247 Q60 214 46 174 Q27 128 28 86 Q32 22 100 20Z" fill="#fafafa"/>
      <path d="M96 72 Q52 112 38 184 M104 72 Q148 112 162 184" fill="none" stroke="#0a2a55" stroke-width="27" stroke-linecap="round"/>
      <path d="M96 72 Q52 112 38 184 M104 72 Q148 112 162 184" fill="none" stroke="#1e88e5" stroke-width="17" stroke-linecap="round"/>
      <circle cx="100" cy="68" r="14" fill="#1e88e5" stroke="#0a2a55" stroke-width="6"/>
      <text x="100" y="236" font-size="28" text-anchor="middle" fill="#90a4ae" font-family="sans-serif" font-weight="900">阿嬤牌</text>`);
  }

  // ───────── 劇情場景 ─────────
  function bankSVG() {
    let columns = "";
    for (let i = 0; i < 7; i++) {
      const x = 470 + i * 104;
      columns += `<rect x="${x}" y="418" width="42" height="232" fill="url(#gold)"/><rect x="${x - 9}" y="404" width="60" height="18" fill="#ffe9a8"/><rect x="${x - 9}" y="648" width="60" height="18" fill="#ffe9a8"/>`;
    }
    const r = seeded(77);
    let coins = "";
    for (let i = 0; i < 26; i++) {
      const x = r() * 1600, y = 120 + r() * 700, s = 9 + r() * 20;
      coins += `<g opacity="0.85"><ellipse cx="${x}" cy="${y}" rx="${s}" ry="${s * (0.4 + r() * 0.6)}" fill="url(#gold)" stroke="#fff3c4" stroke-width="2"/><text x="${x}" y="${y + s * 0.3}" font-size="${s}" text-anchor="middle" fill="#8a6416" font-family="sans-serif" font-weight="bold">$</text></g>`;
    }
    return wrap(1600, 900, `
      <defs>
        <radialGradient id="neb" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#3b2a78"/><stop offset="0.55" stop-color="#141042"/><stop offset="1" stop-color="#04030f"/></radialGradient>
        <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b5"/><stop offset="0.5" stop-color="#d9a62e"/><stop offset="1" stop-color="#8a6416"/></linearGradient>
        <radialGradient id="halo"><stop offset="0" stop-color="#ffd76a" stop-opacity="0.55"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#neb)"/>${stars(1600, 900, 340, 11)}
      <ellipse cx="330" cy="240" rx="380" ry="120" fill="#c14fd6" opacity="0.14" transform="rotate(-18 330 240)"/>
      <ellipse cx="1300" cy="640" rx="420" ry="130" fill="#35c3e8" opacity="0.13" transform="rotate(-18 1300 640)"/>
      <ellipse cx="800" cy="470" rx="560" ry="370" fill="url(#halo)"/>
      <path d="M800 190 L1220 372 H380Z" fill="url(#gold)" stroke="#fff3c4" stroke-width="5"/>
      <circle cx="800" cy="298" r="48" fill="#1b1450" stroke="#fff3c4" stroke-width="6"/>
      <text x="800" y="320" font-size="62" text-anchor="middle" fill="#ffe9a8" font-family="sans-serif" font-weight="bold">∞</text>
      <rect x="400" y="368" width="800" height="40" fill="#c99a2c"/>
      <text x="800" y="397" font-size="30" text-anchor="middle" fill="#231a05" font-family="sans-serif" font-weight="900" letter-spacing="14">宇宙銀河</text>
      ${columns}
      <rect x="745" y="520" width="110" height="130" rx="55" fill="#120c35" stroke="#ffe9a8" stroke-width="4"/>
      <rect x="390" y="664" width="820" height="30" fill="#c99a2c"/><rect x="350" y="694" width="900" height="30" fill="#a87d1f"/><rect x="310" y="724" width="980" height="30" fill="#86621a"/>
      ${coins}`);
  }

  function spaceSVG() {
    return wrap(1600, 900, `
      <defs><linearGradient id="sp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#02030c"/><stop offset="1" stop-color="#101a44"/></linearGradient></defs>
      <rect width="1600" height="900" fill="url(#sp)"/>${stars(1600, 900, 420, 29)}`);
  }

  function planetSVG() {
    return wrap(500, 500, `
      <defs>
        <radialGradient id="sea" cx="35%" cy="32%" r="75%"><stop offset="0" stop-color="#8fe0ff"/><stop offset="0.5" stop-color="#1e78d8"/><stop offset="1" stop-color="#071a4a"/></radialGradient>
        <radialGradient id="atm"><stop offset="0.8" stop-color="#5ec8ff" stop-opacity="0.55"/><stop offset="1" stop-color="#5ec8ff" stop-opacity="0"/></radialGradient>
        <clipPath id="c"><circle cx="250" cy="250" r="200"/></clipPath>
      </defs>
      <circle cx="250" cy="250" r="250" fill="url(#atm)"/><circle cx="250" cy="250" r="200" fill="url(#sea)"/>
      <g clip-path="url(#c)" fill="#4caf50" opacity="0.88">
        <path d="M110 130 Q190 80 240 140 Q220 190 170 185 Q150 250 100 215Z"/>
        <path d="M270 230 Q350 200 390 260 Q370 330 320 320 Q300 400 270 330 Q240 270 270 230Z"/>
        <path d="M90 330 Q150 310 180 370 Q140 400 100 380Z"/>
        <path d="M300 80 Q380 90 400 140 Q340 160 300 120Z"/>
      </g>
      <g clip-path="url(#c)" fill="#fff" opacity="0.45"><ellipse cx="200" cy="105" rx="120" ry="16"/><ellipse cx="330" cy="205" rx="110" ry="13"/><ellipse cx="170" cy="300" rx="140" ry="15"/></g>
      <text x="250" y="482" font-size="30" text-anchor="middle" fill="#bfe9ff" font-family="sans-serif" letter-spacing="8">藍星</text>`);
  }

  // 暫代太空船（等拿到指定造型後換成 assets/ship.png）
  function shipSVG() {
    const wheel = x => `<circle cx="${x}" cy="262" r="38" fill="#262a33" stroke="#9aa4b5" stroke-width="8"/><circle cx="${x}" cy="262" r="12" fill="#ffd54f"/>`;
    return wrap(520, 320, `
      <path d="M8 150 L92 124 L72 160 L118 172 L68 192 L96 226 L10 200 L40 175Z" fill="#ff9100"/>
      <path d="M44 162 L100 148 L90 172 L102 196 L46 188Z" fill="#fff176"/>
      <rect x="96" y="96" width="262" height="150" rx="26" fill="#8e24aa" stroke="#f3e5f5" stroke-width="7"/>
      <path d="M358 126 H430 Q486 138 496 196 V232 Q496 246 482 246 H358Z" fill="#d1c4e9" stroke="#f3e5f5" stroke-width="7"/>
      <path d="M376 144 H424 Q462 154 472 188 H376Z" fill="#80deea" stroke="#1a237e" stroke-width="4"/>
      <ellipse cx="212" cy="96" rx="70" ry="38" fill="#b3e5fc" fill-opacity="0.85" stroke="#f3e5f5" stroke-width="6"/>
      <text x="227" y="190" font-size="38" text-anchor="middle" fill="#ffd54f" font-family="sans-serif" font-weight="900">基友特戰隊</text>
      <path d="M130 212 H324" stroke="#ffd54f" stroke-width="7" stroke-linecap="round"/>
      ${wheel(150)}${wheel(272)}${wheel(425)}`);
  }

  // 阿德：高舉寶劍的黑暗剪影
  function adeSVG() {
    let rays = "";
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, b = a + 0.1;
      rays += `<path d="M400 340 L${400 + Math.cos(a) * 640} ${340 + Math.sin(a) * 640} L${400 + Math.cos(b) * 640} ${340 + Math.sin(b) * 640}Z" fill="#ffd76a" opacity="0.09"/>`;
    }
    return wrap(800, 900, `
      <defs><radialGradient id="g"><stop offset="0" stop-color="#fff3c4" stop-opacity="0.95"/><stop offset="0.45" stop-color="#ffb300" stop-opacity="0.5"/><stop offset="1" stop-color="#ffb300" stop-opacity="0"/></radialGradient></defs>
      ${rays}<ellipse cx="400" cy="390" rx="370" ry="400" fill="url(#g)"/>
      <g fill="#05030a" stroke="#ffd76a" stroke-width="5" stroke-linejoin="round">
        <path d="M344 372 Q190 520 150 842 L282 780 L300 860 L372 700Z"/>
        <path d="M498 238 L516 40 L534 8 L552 40 L534 244Z"/>
        <path d="M476 240 H578 V266 H476Z"/>
        <path d="M344 372 L398 350 L452 366 L506 300 L508 258 L548 262 L550 316 L486 420 L460 432 L452 560 L520 700 L548 862 L484 868 L448 724 L398 628 L352 724 L312 872 L246 866 L300 702 L340 560 L334 450 L286 492 L300 566 L260 574 L234 478 L296 398Z"/>
        <path d="M398 262 Q448 264 444 316 Q440 358 398 358 Q356 358 352 316 Q348 264 398 262Z"/>
        <path d="M356 300 L330 258 L376 276 L398 232 L420 276 L466 258 L440 300Z"/>
      </g>
      <path d="M534 22 L534 236" stroke="#fff" stroke-width="3" opacity="0.8"/>
      <circle cx="534" cy="18" r="7" fill="#fff"/>`);
  }

  // ───────── 彥棠 ─────────
  function face(cx, cy, s, happy) {
    const mouth = happy
      ? `<path d="M-52 52 Q0 112 52 52Z" fill="#7a2230" stroke="#3a2418" stroke-width="7"/>`
      : `<path d="M-48 84 Q-24 58 0 80 Q24 102 48 74" fill="none" stroke="#3a2418" stroke-width="9" stroke-linecap="round"/>`;
    const eyes = happy
      ? `<path d="M-82 -6 Q-55 -34 -28 -6 M28 -6 Q55 -34 82 -6" fill="none" stroke="#3a2418" stroke-width="9" stroke-linecap="round"/>`
      : `<path d="M-84 -28 L-28 -2 M84 -28 L28 -2" stroke="#3a2418" stroke-width="10" stroke-linecap="round"/>
         <path d="M-76 14 Q-54 28 -32 14 M32 14 Q54 28 76 14" fill="none" stroke="#3a2418" stroke-width="8" stroke-linecap="round"/>`;
    return `<g transform="translate(${cx} ${cy}) scale(${s})">
      <ellipse cx="-172" cy="10" rx="28" ry="42" fill="#e8b48a" stroke="#3a2418" stroke-width="7"/>
      <ellipse cx="172" cy="10" rx="28" ry="42" fill="#e8b48a" stroke="#3a2418" stroke-width="7"/>
      <path d="M-170 -40 Q-170 -190 0 -190 Q170 -190 170 -40 Q176 120 0 170 Q-176 120 -170 -40Z" fill="#f2c29c" stroke="#3a2418" stroke-width="8"/>
      <path d="M-172 -36 Q-196 -214 0 -218 Q196 -214 172 -36 Q150 -118 96 -126 Q40 -96 -20 -132 Q-92 -88 -138 -118 Q-168 -88 -172 -36Z" fill="#241a16"/>
      <g fill="none" stroke="#222" stroke-width="7"><rect x="-100" y="-32" width="86" height="64" rx="20"/><rect x="14" y="-32" width="86" height="64" rx="20"/><path d="M-14 -8 Q0 -18 14 -8"/></g>
      ${eyes}<path d="M-6 22 Q-20 46 8 46" fill="none" stroke="#c9895f" stroke-width="7" stroke-linecap="round"/>${mouth}
    </g>`;
  }

  // 全身彥棠（1000×1400），部位位置要和 config.js 的 zones 對齊
  // arms: "out" 站姿手臂外張 / "up" 大字型手舉高
  function body(arms, legSpread) {
    const skin = "#f0bf96", line = "#3a2418";
    const limb = (d, w, color = skin) =>
      `<path d="${d}" fill="none" stroke="${line}" stroke-width="${w + 14}" stroke-linecap="round" stroke-linejoin="round"/>
       <path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const armPath = arms === "up"
      ? ["M375 475 L270 350 L180 215", "M625 475 L730 350 L820 215"]
      : ["M375 475 L270 590 L150 740", "M625 475 L730 590 L850 740"];
    const hands = arms === "up" ? [[165, 190], [835, 190]] : [[135, 765], [865, 765]];
    const [kl, fl] = legSpread ? [[360, 1120], [295, 1295]] : [[420, 1125], [420, 1300]];
    const leg = (hx, k, f) => limb(`M${hx} 900 L${k} L${f}`, 92);
    const foot = ([x, y], dir) => `<g transform="translate(${x + dir * 8} ${y + 34}) rotate(${dir * 12})">
      <ellipse rx="66" ry="44" fill="${skin}" stroke="${line}" stroke-width="7"/>
      <ellipse cx="0" cy="26" rx="76" ry="22" fill="#1565c0" stroke="#0a2a55" stroke-width="6"/>
      <path d="M0 -30 Q-34 -4 -44 22 M0 -30 Q34 -4 44 22" fill="none" stroke="#1e88e5" stroke-width="13" stroke-linecap="round"/></g>`;
    return `
      ${leg(430, kl, fl)}${leg(570, [1000 - kl[0], kl[1]], [1000 - fl[0], fl[1]])}
      ${foot(fl, -1)}${foot([1000 - fl[0], fl[1]], 1)}
      <path d="M366 770 H634 L662 968 L520 985 L500 880 L480 985 L338 968Z" fill="#455a64" stroke="#17232a" stroke-width="9" stroke-linejoin="round"/>
      ${limb(armPath[0], 80)}${limb(armPath[1], 80)}
      ${hands.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="54" fill="${skin}" stroke="${line}" stroke-width="7"/>`).join("")}
      <path d="M440 345 H560 L565 450 H435Z" fill="${skin}" stroke="${line}" stroke-width="7"/>
      <path d="M372 425 Q500 395 628 425 Q668 560 634 790 H366 Q332 560 372 425Z" fill="${skin}" stroke="${line}" stroke-width="9"/>
      <path d="M420 418 Q500 490 580 418 L622 430 Q628 540 634 635 Q500 665 366 635 Q372 540 378 430Z" fill="#fafafa" stroke="#607d8b" stroke-width="8" stroke-linejoin="round"/>
      <text x="500" y="580" font-size="52" text-anchor="middle" fill="#d32f2f" font-family="sans-serif" font-weight="900">我好累</text>
      <path d="M440 710 Q500 745 560 710" fill="none" stroke="#c98a62" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="500" cy="722" rx="9" ry="13" fill="#8d5a3b"/>
      <path d="M368 772 H632" stroke="#eceff1" stroke-width="20"/>
      <path d="M352 545 l12 16 m-2 -24 l14 16 m-18 2 l12 18" stroke="${line}" stroke-width="3"/>
      <path d="M648 545 l-12 16 m2 -24 l-14 16 m18 2 l-12 18" stroke="${line}" stroke-width="3"/>
      ${face(500, 245, 0.76, false)}`;
  }

  function level1SVG() {
    return wrap(1000, 1400, `
      <defs><radialGradient id="b" cx="50%" cy="25%" r="80%"><stop offset="0" stop-color="#7b3b5c"/><stop offset="1" stop-color="#1a1030"/></radialGradient></defs>
      <rect width="1000" height="1400" fill="url(#b)"/>
      <g fill="none" stroke="#ff8a80" stroke-width="9" opacity="0.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M200 90 l80 45 l-45 22 l80 55 M800 80 l-80 50 l48 20 l-82 58 M490 14 l16 40 l22 -28 l14 42"/>
      </g>
      <ellipse cx="500" cy="1362" rx="330" ry="30" fill="#000" opacity="0.35"/>
      ${body("out", false)}`);
  }

  function level2SVG() {
    const paper = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-70" y="-46" width="140" height="92" rx="6" fill="#fffdf3" stroke="#6d6048" stroke-width="5"/><text y="12" font-size="34" text-anchor="middle" fill="#c62828" font-family="sans-serif" font-weight="900">帳單</text></g>`;
    return wrap(1000, 1400, `
      <rect width="1000" height="1400" fill="#241b45"/>
      <rect x="40" y="30" width="920" height="1340" rx="60" fill="#5c6bc0" stroke="#1a237e" stroke-width="12"/>
      <rect x="250" y="50" width="500" height="290" rx="90" fill="#e8eaf6" stroke="#7986cb" stroke-width="10"/>
      <g stroke="#7986cb" stroke-width="8" opacity="0.55"><path d="M60 480 H940 M60 660 H940 M60 840 H940 M60 1020 H940 M60 1200 H940"/></g>
      ${paper(140, 900, -22)}${paper(870, 1010, 18)}${paper(130, 520, 14)}
      <g transform="translate(868 560)"><circle cx="-36" cy="-44" r="22" fill="#ffca28" stroke="#212121" stroke-width="6"/><circle cx="36" cy="-44" r="22" fill="#ffca28" stroke="#212121" stroke-width="6"/><circle r="58" fill="#e53935" stroke="#212121" stroke-width="8"/><circle r="40" fill="#fff"/><path d="M0 0 V-28 M0 0 L22 12" stroke="#212121" stroke-width="8" stroke-linecap="round"/></g>
      <g fill="#fff" font-family="sans-serif" font-weight="900" opacity="0.85"><text x="780" y="150" font-size="66">Z</text><text x="840" y="105" font-size="48">z</text><text x="882" y="72" font-size="36">z</text></g>
      ${body("up", true)}`);
  }

  function reliefSVG() {
    return wrap(1600, 900, `
      <defs><radialGradient id="s" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#fff8d6"/><stop offset="0.5" stop-color="#7fd0f5"/><stop offset="1" stop-color="#2a6cb8"/></radialGradient></defs>
      <rect width="1600" height="900" fill="url(#s)"/>
      <path d="M520 900 Q540 660 720 636 L880 636 Q1060 660 1080 900Z" fill="#43a047" stroke="#16401a" stroke-width="8"/>
      <path d="M750 530 H850 L854 646 Q800 700 746 646Z" fill="#e8b48a" stroke="#3a2418" stroke-width="7"/>
      ${face(800, 400, 1.05, true)}
      <g fill="#fff" opacity="0.9" font-family="sans-serif" font-size="70" text-anchor="middle"><text x="470" y="260">✦</text><text x="1120" y="200">✧</text><text x="1180" y="520">✦</text><text x="400" y="560">✧</text></g>`);
  }

  // ───────── 圖片載入：assets 有檔就用檔案，沒有就用內建圖 ─────────
  const sources = {};   // key → 可用網址
  const images = {};    // key → 已載入的 Image
  const custom = {};    // key → 是否使用了使用者提供的圖片

  function loadImage(src) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async function resolve(key, fileBase, fallbackSvg) {
    if (fileBase) {
      for (const ext of ["png", "jpg", "jpeg"]) {
        const path = `assets/${fileBase}.${ext}`;
        const img = await loadImage(path);
        if (img) { sources[key] = path; images[key] = img; custom[key] = true; return; }
      }
    }
    if (!fallbackSvg) return;
    sources[key] = url(fallbackSvg);
    images[key] = await loadImage(sources[key]);
  }

  async function loadAll() {
    const jobs = [
      resolve("bank", "bank", bankSVG()),
      resolve("space", "space", spaceSVG()),
      resolve("planet", "planet", planetSVG()),
      resolve("ship", "ship", shipSVG()),
      resolve("ade", "ade", adeSVG()),
      resolve("relief", "relief", reliefSVG()),
      resolve("level1", "level1", level1SVG()),
      resolve("level2", "level2", level2SVG()),
      resolve("slipper", "slipper", slipperSVG()),
      resolve("frog1", "frog1"), resolve("frog2", "frog2"),
      resolve("bird1", "bird1"), resolve("bird2", "bird2")
    ];
    CONFIG.heroes.forEach(h => {
      jobs.push((async () => {
        await resolve(`${h.id}:pose`, h.id, heroSVG(h, "pose"));
        for (const mode of ["fly1", "fly2", "suck", "dizzy", "win"]) {
          const key = `${h.id}:${mode}`;
          if (custom[`${h.id}:pose`]) {
            await resolve(key, `${h.id}_${mode}`);
            if (!images[key]) { sources[key] = sources[`${h.id}:pose`]; images[key] = images[`${h.id}:pose`]; }
          } else {
            await resolve(key, null, heroSVG(h, mode));
          }
        }
      })());
    });
    await Promise.all(jobs);
  }

  return { loadAll, src: key => sources[key], img: key => images[key] };
})();
