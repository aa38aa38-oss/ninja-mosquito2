// 所有攻擊：每種都先有紅色預告，再出手，閃法各不相同，畫面上不放任何文字。
// 第一關：殺蚊用品（電蚊拍、蚊香、殺蟲劑、捕蚊燈、捲報紙）
// 第二關：婚禮場景（閃光燈、拉炮、香檳軟木塞、電風扇）
// 另有「巴掌」：吸同一個部位太久、癢度滿了就會挨一掌。
const Attacks = (() => {
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  // 點到線段的距離
  function segDist(px, py, ax, ay, bx, by) {
    const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy;
    const u = l ? clamp(((px - ax) * vx + (py - ay) * vy) / l, 0, 1) : 0;
    return Math.hypot(px - (ax + u * vx), py - (ay + u * vy));
  }
  const angleDiff = (a, b) => ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

  // 預告時間與出手時間（秒）
  const TIMING = {
    swatter: [1.3, 0.6], coil: [1.0, 5], spray: [1.5, 0.9], lamp: [1.0, 3], paper: [1.4, 0.55],
    flash: [1.3, 0.35], confetti: [1.5, 0.7], cork: [1.1, 1.5], wind: [1.0, 2], slap: [1.0, 0.35]
  };
  const LIST = Object.keys(TIMING).filter(k => k !== "slap");
  const R = { swatter: 130, coil: 165, spray: 115, paper: 470, flash: 185, confetti: 70, cork: 60 };

  // ───────── 產生 ─────────
  function spawn(G, type, W, H, zone) {
    const [warn, dur] = TIMING[type];
    const d = { type, warn, total: warn, dur, t: 0, fired: false };
    const hx = G.x, hy = G.y, ang = rand(0, Math.PI * 2);
    const clampX = x => clamp(x, 120, G.mapW - 120), clampY = y => clamp(y, 120, G.mapH - 120);
    if (type === "slap") {
      d.zone = zone;
    } else if (type === "swatter") {
      d.dir = Math.random() < 0.5 ? 1 : -1;
      d.y = hy;
      d.x0 = G.cam.x - 280;
      d.x1 = G.cam.x + W + 280;
    } else if (type === "coil") {
      d.x = clampX(hx + Math.cos(ang) * 580);
      d.y = clampY(hy + Math.sin(ang) * 580);
      d.r = 0;
    } else if (type === "spray" || type === "confetti" || type === "cork") {
      d.ax = hx + Math.cos(ang) * 780;               // 從畫面外朝角色噴過來
      d.ay = hy + Math.sin(ang) * 780;
      d.aim = Math.atan2(hy - d.ay, hx - d.ax);
    } else if (type === "lamp") {
      d.x = clampX(hx + Math.cos(ang) * 400);
      d.y = clampY(hy + Math.sin(ang) * 400);
    } else if (type === "paper") {
      d.px = clampX(hx + Math.cos(ang) * 300);
      d.py = clampY(hy + Math.sin(ang) * 300);
      d.a0 = Math.atan2(hy - d.py, hx - d.px) - Math.PI / 2;
    } else if (type === "flash") {
      d.x = hx; d.y = hy;
    } else if (type === "wind") {
      d.dir = Math.random() < 0.5 ? 1 : -1;
    }
    return d;
  }

  // ───────── 更新 ─────────
  // 回傳 false 表示這個攻擊結束了
  function update(d, G, dt, hurt) {
    if (d.warn > 0) { d.warn -= dt; return true; }
    d.t += dt;
    const first = !d.fired;
    d.fired = true;
    const hit = cause => { if (G.invincible <= 0) hurt(cause); };
    const shake = v => { if (first) G.shake = Math.max(G.shake, v); };

    switch (d.type) {
      case "slap": {
        if (first) {
          const z = d.zone;
          z.itch = 25; z.swollen = 3.5; z.slapping = false;
          shake(0.25);
          const pad = 34;
          if (G.x >= z.x - pad && G.x <= z.x + z.w + pad && G.y >= z.y - pad && G.y <= z.y + z.h + pad) hit("slap");
        }
        break;
      }
      case "swatter": {
        shake(0.2);
        const x = swatterX(d);
        if (Math.abs(G.x - x) < 150 && Math.abs(G.y - d.y) < R.swatter) hit("swatter");
        break;
      }
      case "coil": {
        d.r = Math.min(R.coil, R.coil * d.t / 0.4);
        const dx = G.x - d.x, dy = G.y - d.y, l = Math.hypot(dx, dy) || 1;
        d.x += dx / l * 70 * dt;                       // 慢慢飄向你
        d.y += dy / l * 70 * dt;
        if (dist(G.x, G.y, d.x, d.y) < d.r * 0.8) hit("coil");
        break;
      }
      case "spray": {
        shake(0.12);
        const bx = d.ax + Math.cos(d.aim) * 1900, by = d.ay + Math.sin(d.aim) * 1900;
        if (segDist(G.x, G.y, d.ax, d.ay, bx, by) < R.spray) hit("spray");
        break;
      }
      case "lamp": {
        const dx = d.x - G.x, dy = d.y - G.y, l = Math.hypot(dx, dy) || 1;
        G.x += dx / l * 470 * dt;                      // 被燈吸過去（吸血中也會被拉走）
        G.y += dy / l * 470 * dt;
        G.interrupted = Math.max(G.interrupted, 0.12);
        if (l < 70) { hit("lamp"); d.t = d.dur; }
        break;
      }
      case "paper": {
        shake(0.15);
        const theta = d.a0 + Math.PI * (d.t / d.dur);
        const dx = G.x - d.px, dy = G.y - d.py;
        if (Math.hypot(dx, dy) < R.paper && Math.abs(angleDiff(Math.atan2(dy, dx), theta)) < 0.26) hit("paper");
        break;
      }
      case "flash": {
        if (first) {
          G.glare = 0.45;
          shake(0.25);
          if (dist(G.x, G.y, d.x, d.y) < R.flash) hit("flash");
        }
        break;
      }
      case "confetti": {
        shake(0.12);
        for (const off of [-0.3, 0, 0.3]) {
          const a = d.aim + off;
          if (segDist(G.x, G.y, d.ax, d.ay, d.ax + Math.cos(a) * 1900, d.ay + Math.sin(a) * 1900) < R.confetti) hit("confetti");
        }
        break;
      }
      case "cork": {
        const p = corkPos(d);
        if (dist(G.x, G.y, p.x, p.y) < R.cork) hit("cork");
        break;
      }
      case "wind": {
        G.x += d.dir * 460 * dt;                       // 被風吹著跑（吸血會被打斷）
        G.interrupted = Math.max(G.interrupted, 0.1);
        break;
      }
    }
    return d.t < d.dur;
  }

  const swatterX = d => {
    const speed = (d.x1 - d.x0) / TIMING.swatter[1];
    return d.dir > 0 ? d.x0 + speed * d.t : d.x1 - speed * d.t;
  };
  const corkPos = d => ({ x: d.ax + Math.cos(d.aim) * 1500 * d.t, y: d.ay + Math.sin(d.aim) * 1500 * d.t });

  // 給自動測試用：這個位置現在會不會被打到（含預告中的範圍）
  function threat(G, x, y) {
    for (const d of G.dangers) {
      switch (d.type) {
        case "slap": {
          const z = d.zone;
          if (x >= z.x - 40 && x <= z.x + z.w + 40 && y >= z.y - 40 && y <= z.y + z.h + 40) return true;
          break;
        }
        case "swatter": if (Math.abs(y - d.y) < R.swatter + 40) return true; break;
        case "coil": if (dist(x, y, d.x, d.y) < R.coil + 40) return true; break;
        case "spray": if (segDist(x, y, d.ax, d.ay, d.ax + Math.cos(d.aim) * 1900, d.ay + Math.sin(d.aim) * 1900) < R.spray + 30) return true; break;
        case "lamp": if (dist(x, y, d.x, d.y) < 560) return true; break;
        case "paper": {
          const dx = x - d.px, dy = y - d.py;
          if (Math.hypot(dx, dy) < R.paper + 30 && Math.abs(angleDiff(Math.atan2(dy, dx), d.a0 + Math.PI / 2)) < Math.PI / 2 + 0.2) return true;
          break;
        }
        case "flash": if (dist(x, y, d.x, d.y) < R.flash + 30) return true; break;
        case "confetti":
          for (const off of [-0.3, 0, 0.3]) {
            const a = d.aim + off;
            if (segDist(x, y, d.ax, d.ay, d.ax + Math.cos(a) * 1900, d.ay + Math.sin(a) * 1900) < R.confetti + 30) return true;
          }
          break;
        case "cork": if (segDist(x, y, d.ax, d.ay, d.ax + Math.cos(d.aim) * 1900, d.ay + Math.sin(d.aim) * 1900) < R.cork + 30) return true; break;
      }
    }
    return false;
  }

  // ───────── 繪圖 ─────────
  function lane(ctx, d, a, half, on, t, blink) {
    ctx.save();
    ctx.translate(d.ax, d.ay);
    ctx.rotate(a);
    ctx.fillStyle = `rgba(255,23,68,${blink})`;
    ctx.strokeStyle = "#ff1744";
    ctx.lineWidth = 5;
    
    ctx.fillRect(0, -half, 1900, half * 2);
    ctx.strokeRect(0, -half, 1900, half * 2);
    ctx.restore();
  }

  function chevrons(ctx, x, y, dir, count, size, color) {
    ctx.save();
    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const cx = x + dir * i * size * 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - dir * size * 0.5, y - size);
      ctx.lineTo(cx + dir * size * 0.6, y);
      ctx.lineTo(cx - dir * size * 0.5, y + size);
      ctx.lineTo(cx - dir * size * 0.1, y);
      ctx.fill();
    }
    ctx.restore();
  }


  // ───────── 特效繪圖：龜派氣功光束、漫畫爆炸、浮世繪海浪 ─────────
  function starburst(ctx, x, y, r1, r2, n, rot) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = rot + i * Math.PI / n, r = i % 2 ? r1 : r2 * (0.78 + 0.22 * ((i * 7919) % 10) / 10);
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
  }

  // Gemini 畫的道具圖：中心在 (x,y)，長邊約 size，可旋轉；沒有圖就回傳 false 改用程式畫的備用版本
  function icon(ctx, name, x, y, size, rot = 0, flip = false) {
    const im = typeof Art !== "undefined" && Art.img(`item:${name}`);
    if (!im) return false;
    const k = size / Math.max(im.width, im.height);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(im, -im.width * k / 2, -im.height * k / 2, im.width * k, im.height * k);
    ctx.restore();
    return true;
  }

  // Gemini 畫的動漫特效（黑底轉透明）：add=true 用發光疊加
  function fx(ctx, name, x, y, size, rot = 0, alpha = 1, add = true) {
    const im = typeof Art !== "undefined" && Art.img(`fx:${name}`);
    if (!im) return false;
    const k = size / Math.max(im.width, im.height);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (add) ctx.globalCompositeOperation = "lighter";
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.drawImage(im, -im.width * k / 2, -im.height * k / 2, im.width * k, im.height * k);
    ctx.restore();
    return true;
  }

  // 蓄力球：預告時越變越大
  function orb(ctx, x, y, r, c1, c2, t) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.8);
    g.addColorStop(0, "#fff"); g.addColorStop(0.35, c1); g.addColorStop(1, c2 + "00");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = c1; ctx.lineWidth = 5;
    for (let k = 0; k < 10; k++) {                   // 往中心吸的氣流線
      const a = k * 0.63 + t * 3, q = ((t * 1.7 + k * 0.37) % 1), rr = r * 1.6 + q * r * 2.6;
      ctx.globalAlpha = 0.8 * (1 - q);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      ctx.lineTo(x + Math.cos(a) * (rr - 36), y + Math.sin(a) * (rr - 36));
      ctx.stroke();
    }
    ctx.restore();
  }

  // 龜派氣功：預告＝蓄力＋瞄準線；出手＝粗光束（白色核心、彩色外暈、流動的波紋與電光）
  function kamehameha(ctx, d, a, half, on, p, t, c1, c2) {
    ctx.save();
    ctx.translate(d.ax, d.ay);
    ctx.rotate(a);
    if (!on) {
      
      ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -half); ctx.lineTo(1900, -half); ctx.moveTo(0, half); ctx.lineTo(1900, half); ctx.stroke();
      const g = ctx.createLinearGradient(0, 0, 1900, 0);
      g.addColorStop(0, c1 + "66"); g.addColorStop(1, c1 + "00");
      ctx.fillStyle = g; ctx.fillRect(0, -half, 1900, half * 2);
      ctx.setLineDash([]);
      orb(ctx, 40, 0, 30 + p * 70, c1, c2, t);
    } else {
      ctx.globalCompositeOperation = "lighter";
      const len = 1900, pulse = 1 + Math.sin(t * 40) * 0.07;
      for (const [w, col, al] of [[1.35, c2, 0.5], [1.0, c1, 0.85], [0.55, "#ffffff", 1]]) {
        const hh = half * w * pulse;
        const g = ctx.createLinearGradient(0, -hh, 0, hh);
        g.addColorStop(0, col + "00"); g.addColorStop(0.5, col); g.addColorStop(1, col + "00");
        ctx.globalAlpha = al; ctx.fillStyle = g;
        ctx.globalCompositeOperation = col === "#ffffff" ? "lighter" : "source-over";   // 外暈用一般混合，淺色背景上才看得出顏色
        ctx.beginPath(); ctx.moveTo(0, -hh * 1.7); ctx.lineTo(len, -hh); ctx.lineTo(len, hh); ctx.lineTo(0, hh * 1.7); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 0.9; ctx.strokeStyle = "#fff"; ctx.lineWidth = 5;
      for (let k = 0; k < 14; k++) {                 // 流動的能量波紋
        const x = ((k / 14 + t * 2.4) % 1) * len;
        ctx.beginPath(); ctx.moveTo(x, -half * 0.9); ctx.quadraticCurveTo(x + 40, 0, x, half * 0.9); ctx.stroke();
      }
      ctx.lineWidth = 3;
      for (let k = 0; k < 6; k++) {                  // 電光
        let x = rand(0, len), y = rand(-half, half);
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let j = 0; j < 4; j++) { x += rand(20, 60); y = rand(-half, half); ctx.lineTo(x, y); }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      orb(ctx, 40, 0, 90 * pulse, c1, c2, t);
      fx(ctx, "bolt", 60, 0, 360 * pulse, t * 3, 0.9);
    }
    ctx.restore();
  }

  // 漫畫風爆炸：鋸齒星芒＋放射速度線＋衝擊環
  function boom(ctx, x, y, r, a, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = Math.min(1, a * 1.4);
    ctx.fillStyle = "#e53935"; ctx.strokeStyle = "#1b0a0a"; ctx.lineWidth = 10;
    starburst(ctx, 0, 0, r * 0.7, r * 1.25, 14, 0.1); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffb300"; starburst(ctx, 0, 0, r * 0.5, r * 0.95, 14, 0.35); ctx.fill();
    ctx.fillStyle = "#fff59d"; starburst(ctx, 0, 0, r * 0.28, r * 0.62, 12, 0.6); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 6;      // 速度線
    for (let k = 0; k < 24; k++) {
      const an = k * Math.PI / 12 + 0.07, r0 = r * 1.3, r1 = r * (1.7 + (k % 3) * 0.25);
      ctx.beginPath(); ctx.moveTo(Math.cos(an) * r0, Math.sin(an) * r0); ctx.lineTo(Math.cos(an) * r1, Math.sin(an) * r1); ctx.stroke();
    }
    ctx.globalAlpha = a * 0.8; ctx.strokeStyle = "#ffe082"; ctx.lineWidth = 14 * a;
    ctx.beginPath(); ctx.arc(0, 0, r * (1.4 + (1 - a) * 1.2), 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // 浮世繪大浪（神奈川沖浪裏風）：靛藍浪身、白色爪狀浪花。dir=1 往右撲，-1 往左
  function wave(ctx, x, y, dir, S, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir * S, S);
    ctx.lineJoin = "round";
    const sway = Math.sin(t * 7) * 6;
    ctx.fillStyle = "#1a3a6b"; ctx.strokeStyle = "#0b1d3d"; ctx.lineWidth = 6;
    ctx.beginPath();                                  // 浪身
    ctx.moveTo(-170, 130);
    ctx.bezierCurveTo(-170, 20, -120, -70, -20, -120 + sway);
    ctx.bezierCurveTo(40, -150, 130, -140, 190, -80);
    ctx.bezierCurveTo(150, -100, 100, -92, 80, -62);   // 浪尖往前捲
    ctx.bezierCurveTo(130, -40, 150, 20, 110, 60);
    ctx.bezierCurveTo(70, 20, 20, -10, -30, 10);
    ctx.bezierCurveTo(-20, 60, 20, 100, 60, 130);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#3f6fb5"; ctx.lineWidth = 3;    // 浪紋
    for (let k = 0; k < 4; k++) {
      ctx.beginPath(); ctx.moveTo(-150 + k * 14, 110); ctx.bezierCurveTo(-140 + k * 18, 20, -80 + k * 20, -50 + k * 6, -10 + k * 22, -80 + k * 10 + sway * 0.3); ctx.stroke();
    }
    ctx.fillStyle = "#f7f1df"; ctx.strokeStyle = "#0b1d3d"; ctx.lineWidth = 4;   // 爪狀浪花
    for (let k = 0; k < 7; k++) {
      const bx = 20 + k * 24, by = -128 + Math.abs(k - 3) * 10 + sway * 0.4;
      ctx.beginPath();
      ctx.moveTo(bx - 10, by);
      ctx.quadraticCurveTo(bx + 20, by - 40 - (k % 2) * 16, bx + 44, by + 18 + (k % 3) * 10);
      ctx.quadraticCurveTo(bx + 14, by + 6, bx - 10, by);
      ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = "#f7f1df";                         // 水沫
    for (let k = 0; k < 14; k++) { ctx.beginPath(); ctx.arc(60 + (k * 37) % 140, -150 + (k * 53) % 90 - Math.sin(t * 9 + k) * 6, 4 + k % 3 * 2, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  // h = { label, hand }：由遊戲主程式提供
  function draw(ctx, G, t, d, h, W, H) {
    const on = d.warn <= 0, p = on ? 1 : 1 - d.warn / d.total, c = G.cam;
    const blink = 0.14 + Math.abs(Math.sin(t * (8 + p * 18))) * 0.24;
    ctx.save();
    
    ctx.lineWidth = 6;

    switch (d.type) {
      case "slap": {
        const z = d.zone, cx = z.x + z.w / 2, cy = z.y + z.h / 2, s = clamp(z.w / 170, 1.2, 2.6);
        ctx.save();
        ctx.strokeStyle = on ? "#ffd54f" : `rgba(255,${120 + Math.floor(blink * 400)},60,0.95)`;
        ctx.lineWidth = 7; ctx.shadowColor = "#ff6d00"; ctx.shadowBlur = 26;
        ctx.beginPath(); ctx.roundRect(z.x - 34, z.y - 34, z.w + 68, z.h + 68, 28); ctx.stroke();
        ctx.restore();
        if (on) fx(ctx, "blast", cx, cy, Math.max(z.w, z.h) * 2.4, 0, 1 - d.t / d.dur);
        ctx.globalAlpha = on ? 1 : 0.35 + p * 0.5;
        h.hand(cx, cy - (on ? 0 : (1 - p) * 300), on ? s * 1.3 : s);
        break;
      }
      case "swatter": {
        const y0 = d.y - R.swatter, hh = R.swatter * 2;
        if (!on) {
          ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 4;
          
          ctx.beginPath(); ctx.moveTo(d.x0, y0); ctx.lineTo(d.x1, y0); ctx.moveTo(d.x0, y0 + hh); ctx.lineTo(d.x1, y0 + hh); ctx.stroke();
          ctx.setLineDash([]);
          const g = ctx.createLinearGradient(0, y0, 0, y0 + hh);
          g.addColorStop(0, "rgba(40,90,180,0)"); g.addColorStop(0.5, `rgba(70,130,220,${0.12 + blink * 0.5})`); g.addColorStop(1, "rgba(40,90,180,0)");
          ctx.fillStyle = g; ctx.fillRect(d.x0, y0, d.x1 - d.x0, hh);
          for (let k = 0; k < 6; k++) chevrons(ctx, c.x + 60 + k * 120, d.y, d.dir, 1, 26, "rgba(255,255,255,0.85)");
        } else {
          const x = swatterX(d);
          const tail = ctx.createLinearGradient(x, 0, x - d.dir * 520, 0);
          tail.addColorStop(0, "rgba(200,230,255,0.55)"); tail.addColorStop(1, "rgba(200,230,255,0)");
          ctx.fillStyle = tail;
          ctx.fillRect(Math.min(x, x - d.dir * 520), y0 + 20, 520, hh - 40);
          wave(ctx, x, d.y + 20, d.dir, 1.5, t);
        }
        break;
      }
      case "coil": {
        const r = on ? d.r : 60 + p * 115;
        if (!on) {
          const g = ctx.createRadialGradient(d.x, d.y, r * 0.3, d.x, d.y, r);
          g.addColorStop(0, "rgba(118,255,3,0)"); g.addColorStop(1, `rgba(118,255,3,${0.25 + blink})`);
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(d.x, d.y, r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#b2ff59"; ctx.lineWidth = 5; ctx.shadowColor = "#76ff03"; ctx.shadowBlur = 20; ctx.stroke(); ctx.shadowBlur = 0;
        } else {
          if (fx(ctx, "toxic", d.x, d.y, d.r * 2.6, Math.sin(t * 0.8) * 0.15, 0.85, false)) { /* 毒霧 */ } else
          for (let k = 0; k < 9; k++) {                 // 煙霧
            const a = t * 0.8 + k * 0.7, rr = d.r * (0.5 + 0.35 * Math.sin(t * 2 + k));
            ctx.fillStyle = `rgba(190,190,190,${0.22 + 0.1 * Math.sin(t + k)})`;
            ctx.beginPath(); ctx.arc(d.x + Math.cos(a) * d.r * 0.45, d.y + Math.sin(a) * d.r * 0.45, rr, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.setLineDash([]);
        if (icon(ctx, "coil", d.x, d.y, 2 * 100, t * 0.4)) break;
        ctx.strokeStyle = "#4e342e";                    // 蚊香的螺旋
        ctx.lineWidth = 9;
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 5; a += 0.2) ctx.lineTo(d.x + Math.cos(a + t) * (8 + a * 5), d.y + Math.sin(a + t) * (8 + a * 5));
        ctx.stroke();
        ctx.fillStyle = "#ff6d00";
        ctx.shadowColor = "#ff6d00"; ctx.shadowBlur = 24;
        ctx.beginPath(); ctx.arc(d.x + Math.cos(Math.PI * 5 + t) * 83, d.y + Math.sin(Math.PI * 5 + t) * 83, 10, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case "spray": {
        kamehameha(ctx, d, d.aim, R.spray, on, p, t, "#69f0ae", "#00c853");
        icon(ctx, "spray", d.ax - Math.cos(d.aim) * 40, d.ay - Math.sin(d.aim) * 40, 230, d.aim - 0.2);
        break;
      }
      case "lamp": {
        const gl = ctx.createRadialGradient(d.x, d.y, 10, d.x, d.y, on ? 520 : 200);
        gl.addColorStop(0, "rgba(170,100,255,0.55)"); gl.addColorStop(1, "rgba(170,100,255,0)");
        ctx.fillStyle = gl;
        ctx.beginPath(); ctx.arc(d.x, d.y, on ? 520 : 200, 0, Math.PI * 2); ctx.fill();
        if (!on) {
          ctx.strokeStyle = "#e040fb"; ctx.shadowColor = "#e040fb"; ctx.shadowBlur = 20;
          ctx.beginPath(); ctx.arc(d.x, d.y, 120 + p * 20, 0, Math.PI * 2); ctx.stroke(); ctx.shadowBlur = 0;
          fx(ctx, "vortex", d.x, d.y, 300 + p * 120, -t * 2, 0.35 + p * 0.4);
        } else if (fx(ctx, "vortex", d.x, d.y, 1000, -t * 5, 0.95)) {
          fx(ctx, "vortex", d.x, d.y, 560, t * 7, 0.9);
        } else {
          ctx.setLineDash([]);
          for (let k = 0; k < 4; k++) {                 // 往燈收縮的吸力環
            const q = 1 - ((t * 1.4 + k / 4) % 1);
            ctx.strokeStyle = `rgba(206,147,216,${q})`;
            ctx.lineWidth = 6;
            ctx.beginPath(); ctx.arc(d.x, d.y, 60 + q * 440, 0, Math.PI * 2); ctx.stroke();
          }
        }
        ctx.setLineDash([]);
        if (icon(ctx, "lamp", d.x, d.y, 190)) break;
        ctx.fillStyle = "#4a148c"; ctx.strokeStyle = "#e1bee7"; ctx.lineWidth = 6;      // 捕蚊燈
        ctx.beginPath(); ctx.roundRect(d.x - 38, d.y - 62, 76, 124, 20); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#e040fb";
        ctx.shadowColor = "#e040fb"; ctx.shadowBlur = 30;
        ctx.beginPath(); ctx.roundRect(d.x - 22, d.y - 46, 44, 92, 12); ctx.fill();
        break;
      }
      case "paper": {
        {
          const g = ctx.createRadialGradient(d.px, d.py, 40, d.px, d.py, R.paper);
          g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(1, `rgba(255,214,79,${on ? 0.12 : 0.1 + blink * 0.6})`);
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(d.px, d.py); ctx.arc(d.px, d.py, R.paper, d.a0, d.a0 + Math.PI); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = "rgba(255,236,160,0.9)"; ctx.lineWidth = 5; ctx.shadowColor = "#ffb300"; ctx.shadowBlur = 18;
          ctx.beginPath(); ctx.arc(d.px, d.py, R.paper, d.a0, d.a0 + Math.PI); ctx.stroke(); ctx.shadowBlur = 0;
        }
        if (on) {
          const th = d.a0 + Math.PI * (d.t / d.dur);
          ctx.save();
          ctx.translate(d.px, d.py);
          ctx.rotate(th);
          ctx.setLineDash([]);
          const L = R.paper - 20;
          fx(ctx, "slash", L * 0.78, 0, 520, 0.95, 0.9);                       // 刀氣斬跟著紙棒掃過
          if (icon(ctx, "paper", 30 + L / 2, 0, L * 0.74, 0.75)) { ctx.restore(); break; }
          ctx.fillStyle = "#efe6cf"; ctx.strokeStyle = "#8d6e63"; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.roundRect(30, -34, R.paper - 20, 68, 30); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = "#9e9e9e"; ctx.lineWidth = 3;
          for (let k = -20; k <= 20; k += 13) { ctx.beginPath(); ctx.moveTo(60, k); ctx.lineTo(R.paper - 40, k); ctx.stroke(); }
          ctx.restore();
        } else {
          chevrons(ctx, d.px + Math.cos(d.a0 + Math.PI / 2) * 160, d.py + Math.sin(d.a0 + Math.PI / 2) * 160, 1, 1, 26, "rgba(255,235,59,0.85)");
        }
        break;
      }
      case "flash": {
        if (!on) {
          const r = 380 - (380 - R.flash) * p;
          ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 5;
          starburst(ctx, d.x, d.y, r * 0.8, r, 16, t); ctx.stroke();
          ctx.strokeStyle = "#ffeb3b"; 
          ctx.beginPath(); ctx.arc(d.x, d.y, R.flash, 0, Math.PI * 2); ctx.stroke();
          if (!icon(ctx, "camera", d.x, d.y - r - 50, 150)) h.label("📸", d.x, d.y - r - 20, "#fff", 70);
        } else {
          fx(ctx, "blast", d.x, d.y, R.flash * 3.2, t * 2, 1 - d.t / d.dur);
          fx(ctx, "bolt", d.x, d.y, R.flash * 2.6, 0, 1 - d.t / d.dur);
          boom(ctx, d.x, d.y, R.flash * 0.6, 1 - d.t / d.dur, t);
        }
        break;
      }
      case "confetti": {
        for (const off of [-0.3, 0, 0.3]) kamehameha(ctx, d, d.aim + off, R.confetti, on, p, t, "#ff80ab", "#d500f9");
        icon(ctx, "popper", d.ax - Math.cos(d.aim) * 40, d.ay - Math.sin(d.aim) * 40, 200, d.aim + 0.6);
        break;
      }
      case "cork": {
        if (!on) kamehameha(ctx, d, d.aim, 52, false, p, t, "#ffd54f", "#ff6f00");
        icon(ctx, "bottle", d.ax - Math.cos(d.aim) * 40, d.ay - Math.sin(d.aim) * 40, 200, d.aim + 1.2);
        if (on) {
          const q = corkPos(d);
          ctx.setLineDash([]);
          boom(ctx, q.x, q.y, 64, 0.95, t);
          icon(ctx, "cork", q.x, q.y, 170, d.aim + 0.7);
        }
        break;
      }
      case "wind": {
        const y = G.y;
        if (!on) {
          ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 14);
          for (let k = -2; k <= 2; k++) chevrons(ctx, G.x - d.dir * 200 + d.dir * 0, y + k * 90, d.dir, 4, 28, "rgba(255,235,59,0.9)");
        } else {
          ctx.strokeStyle = "rgba(225,245,254,0.85)";
          ctx.lineWidth = 6;
          for (let k = 0; k < 22; k++) {
            const yy = c.y + ((k * 131) % H), xx = c.x + ((k * 197 + t * 1400 * d.dir) % (W + 400) + (W + 400)) % (W + 400) - 200;
            ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx - d.dir * 140, yy); ctx.stroke();
          }
        }
        if (!fx(ctx, "tornado", c.x + (d.dir > 0 ? 130 : W - 130), c.y + H * 0.5, 320 + Math.sin(t * 8) * 16, 0, on ? 0.95 : 0.6, false)) h.label("🌀", c.x + (d.dir > 0 ? 70 : W - 70), c.y + H * 0.5, "#fff", 100);
        break;
      }
    }
    ctx.restore();
  }

  return { spawn, update, draw, threat, LIST };
})();
