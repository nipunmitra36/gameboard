/* Player Card Maker: upload a player photo, fill in name / position / rating /
 * height / best positions / booster, pick a card style, and download a PNG/JPG.
 * Everything runs in the browser on a <canvas>; nothing is uploaded. */
(function () {
  'use strict';
  window.EF = window.EF || {};

  const W = 1000;
  const H = 1400;
  const CUT = 70; // corner notch size
  const DISPLAY = "'Barlow Condensed', 'Arial Narrow', sans-serif";
  const BODY = "Inter, 'Segoe UI', Arial, sans-serif";

  const POSITIONS = ['GK', 'CB', 'LB', 'RB', 'DMF', 'CMF', 'LMF', 'RMF', 'AMF', 'LWF', 'RWF', 'SS', 'CF'];
  const BOOSTER_SKILLS = ['Shooting', 'Dribbling', 'Passing', 'Speed', 'Physical', 'Defending', 'Agility', 'Technique', 'Finishing', 'Goalkeeping'];

  /* Original card styles (not copies of any official card art). */
  const STYLES = {
    epic: {
      label: 'Epic',
      bg: ['#040302', '#1c1305', '#3a2608'],
      ray: '255, 196, 70',
      edge: ['#fff3c4', '#e7b04a', '#8c5c12', '#ffe08a', '#b07a1e'],
      accent: '#ffd24a',
      text: '#fff7e0',
      soft: 'rgba(255, 236, 190, 0.72)',
      plate: 'rgba(12, 8, 2, 0.78)',
    },
    legend: {
      label: 'Legend',
      bg: ['#03060c', '#0b1a2e', '#1d3656'],
      ray: '170, 215, 255',
      edge: ['#ffffff', '#a9c3e4', '#4a6383', '#e3edf9', '#7d97ba'],
      accent: '#cfe8ff',
      text: '#f4f9ff',
      soft: 'rgba(214, 232, 255, 0.72)',
      plate: 'rgba(3, 8, 18, 0.78)',
    },
    neon: {
      label: 'Neon',
      bg: ['#02021f', '#06066a', '#1a1ab8'],
      ray: '255, 255, 1',
      edge: ['#ffffa8', '#ffff01', '#3132fe', '#ffff6a', '#7373ff'],
      accent: '#ffff01',
      text: '#ffffff',
      soft: 'rgba(220, 220, 255, 0.78)',
      plate: 'rgba(2, 2, 40, 0.8)',
    },
    emerald: {
      label: 'Emerald',
      bg: ['#010a04', '#04351a', '#0c7a3a'],
      ray: '60, 255, 140',
      edge: ['#f3d3a0', '#b07a45', '#5e3a1a', '#e2b27a', '#8a5a2e'],
      accent: '#5dffa0',
      text: '#ffffff',
      soft: 'rgba(220, 255, 232, 0.8)',
      plate: 'rgba(2, 14, 8, 0.82)',
    },
  };

  const defaults = () => ({
    name: '',
    position: 'AMF',
    rating: 110,
    height: '',
    best: ['AMF'],
    booster: 'double',
    b1: 'Shooting', b1v: 2,
    b2: 'Dribbling', b2v: 2,
    style: 'epic',
    layout: 'classic',
    stars: 5,
    zoom: 100, dx: 0, dy: 0,
  });

  /* ---------------- drawing helpers ---------------- */
  function cardPath(ctx, x, y, w, h, c) {
    ctx.beginPath();
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w - c, y);
    ctx.lineTo(x + w, y + c);
    ctx.lineTo(x + w, y + h - c);
    ctx.lineTo(x + w - c, y + h);
    ctx.lineTo(x + c, y + h);
    ctx.lineTo(x, y + h - c);
    ctx.lineTo(x, y + c);
    ctx.closePath();
  }

  function fitFont(ctx, text, font, max, min, width) {
    let size = max;
    for (; size > min; size -= 2) {
      ctx.font = font(size);
      if (ctx.measureText(text).width <= width) return size;
    }
    ctx.font = font(min);
    return min;
  }

  function metal(ctx, s, x0, y0, x1, y1) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    s.edge.forEach((c, i) => g.addColorStop(i / (s.edge.length - 1), c));
    return g;
  }

  function hexBadge(ctx, cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const px = cx + r * Math.cos(a);
      const py = cy + r * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function bolt(ctx, cx, cy, size) {
    const k = size / 40;
    ctx.beginPath();
    ctx.moveTo(cx + 4 * k, cy - 20 * k);
    ctx.lineTo(cx - 12 * k, cy + 3 * k);
    ctx.lineTo(cx - 1 * k, cy + 3 * k);
    ctx.lineTo(cx - 5 * k, cy + 20 * k);
    ctx.lineTo(cx + 12 * k, cy - 4 * k);
    ctx.lineTo(cx + 1 * k, cy - 4 * k);
    ctx.closePath();
  }

  function drawBackground(ctx, s) {
    const bg = ctx.createRadialGradient(W * 0.62, H * 0.32, 60, W * 0.5, H * 0.5, H * 0.85);
    bg.addColorStop(0, s.bg[2]);
    bg.addColorStop(0.45, s.bg[1]);
    bg.addColorStop(1, s.bg[0]);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Diagonal light rays from the top-right corner.
    const rays = [[0.18, 0.2], [0.34, 0.08], [0.47, 0.14], [0.62, 0.06], [0.74, 0.11]];
    rays.forEach(([t, a]) => {
      const x = W * (1.25 - t * 1.6);
      const g = ctx.createLinearGradient(W, 0, x, H);
      g.addColorStop(0, `rgba(${s.ray}, ${a * 1.6})`);
      g.addColorStop(0.55, `rgba(${s.ray}, ${a * 0.5})`);
      g.addColorStop(1, `rgba(${s.ray}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(W + 40, -40);
      ctx.lineTo(x - 26, H + 40);
      ctx.lineTo(x + 26 + t * 50, H + 40);
      ctx.closePath();
      ctx.fill();
    });

    // Fine diamond grid texture.
    ctx.save();
    ctx.strokeStyle = `rgba(${s.ray}, 0.06)`;
    ctx.lineWidth = 1;
    for (let i = -H; i < W + H; i += 46) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + H, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i, H); ctx.lineTo(i + H, 0); ctx.stroke();
    }
    ctx.restore();

    // Glow behind the player.
    const glow = ctx.createRadialGradient(W * 0.56, H * 0.42, 20, W * 0.56, H * 0.42, 430);
    glow.addColorStop(0, `rgba(${s.ray}, 0.38)`);
    glow.addColorStop(1, `rgba(${s.ray}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }

  function drawPhoto(ctx, img, d, s) {
    const area = { x: 0, y: 70, w: W, h: 960 };
    ctx.save();
    ctx.beginPath();
    ctx.rect(area.x, area.y, area.w, area.h);
    ctx.clip();
    if (img) {
      // Fit the whole photo by height (feet on the name plate); Zoom enlarges from there.
      const base = Math.min((area.h * 0.96) / img.height, (area.w * 0.9) / img.width);
      const scale = base * (d.zoom / 100);
      const w = img.width * scale;
      const h = img.height * scale;
      const x = area.x + (area.w - w) / 2 + 70 + (d.dx / 100) * area.w * 0.5;
      const y = area.y + area.h - h + (d.dy / 100) * area.h * 0.5;
      ctx.drawImage(img, x, y, w, h);
    } else {
      // Placeholder silhouette.
      ctx.fillStyle = `rgba(${s.ray}, 0.14)`;
      ctx.beginPath(); ctx.arc(W * 0.58, 430, 120, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(W * 0.58 - 260, area.y + area.h);
      ctx.quadraticCurveTo(W * 0.58 - 230, 590, W * 0.58, 580);
      ctx.quadraticCurveTo(W * 0.58 + 230, 590, W * 0.58 + 260, area.y + area.h);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = s.soft;
      ctx.font = `600 30px ${BODY}`;
      ctx.textAlign = 'center';
      ctx.fillText('Upload a player photo', W * 0.58, 820);
    }
    ctx.restore();

    // Fade the photo into the name plate.
    const fade = ctx.createLinearGradient(0, area.y + area.h - 300, 0, area.y + area.h + 10);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(1, s.bg[0]);
    ctx.fillStyle = fade;
    ctx.fillRect(0, area.y + area.h - 300, W, 300);
    // Solid base under the name plate so there is no seam.
    const base2 = ctx.createLinearGradient(0, area.y + area.h, 0, H);
    base2.addColorStop(0, s.bg[0]);
    base2.addColorStop(1, s.bg[1]);
    ctx.fillStyle = base2;
    ctx.fillRect(0, area.y + area.h, W, H - area.y - area.h);
  }

  function drawRating(ctx, d, s) {
    const x = 120;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = metal(ctx, s, 0, 150, 0, 330);
    ctx.font = `italic 900 ${String(d.rating).length > 2 ? 150 : 170}px ${DISPLAY}`;
    ctx.fillText(String(d.rating || ''), x + 40, 310);
    ctx.shadowBlur = 0;
    ctx.fillStyle = s.text;
    ctx.font = `italic 800 74px ${DISPLAY}`;
    ctx.fillText(d.position, x + 40, 395);
    // Divider
    ctx.fillStyle = metal(ctx, s, x - 30, 0, x + 110, 0);
    ctx.fillRect(x - 30, 425, 140, 5);
    ctx.restore();
  }

  function drawBooster(ctx, d, s) {
    if (d.booster === 'none') return;
    const cx = W - 140;
    const cy = 205;
    ctx.save();
    ctx.shadowColor = `rgba(${s.ray}, 0.7)`;
    ctx.shadowBlur = 30;
    hexBadge(ctx, cx, cy, 78);
    ctx.fillStyle = metal(ctx, s, cx - 78, cy - 78, cx + 78, cy + 78);
    ctx.fill();
    ctx.shadowBlur = 0;
    hexBadge(ctx, cx, cy, 66);
    ctx.fillStyle = s.plate;
    ctx.fill();
    ctx.fillStyle = s.accent;
    const n = d.booster === 'double' ? 2 : 1;
    if (n === 2) { bolt(ctx, cx - 17, cy - 6, 52); ctx.fill(); bolt(ctx, cx + 17, cy - 6, 52); ctx.fill(); }
    else { bolt(ctx, cx, cy - 6, 58); ctx.fill(); }
    ctx.font = `italic 800 24px ${DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = s.text;
    ctx.fillText(n === 2 ? 'DOUBLE' : 'BOOSTER', cx, cy + 46);
    ctx.restore();
  }

  function drawPlate(ctx, d, s) {
    const top = 1000;
    // Name
    const name = (d.name || 'PLAYER NAME').toUpperCase();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = s.text;
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 14;
    fitFont(ctx, name, (z) => `italic 900 ${z}px ${DISPLAY}`, 104, 48, W - 160);
    ctx.fillText(name, W / 2, top + 72);
    ctx.shadowBlur = 0;

    // Metal rule under the name
    ctx.fillStyle = metal(ctx, s, 120, 0, W - 120, 0);
    ctx.fillRect(120, top + 100, W - 240, 4);

    // Info panel
    const py = top + 128;
    const ph = 190;
    cardPath(ctx, 70, py, W - 140, ph, 24);
    ctx.fillStyle = s.plate;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(${s.ray}, 0.45)`;
    ctx.stroke();

    const label = (t, x, y) => { ctx.font = `700 20px ${BODY}`; ctx.fillStyle = s.soft; ctx.fillText(t, x, y); };
    const cols = d.booster === 'none' ? [W / 2 - 200, W / 2 + 170] : [215, 470, 760];

    // Height
    label('HEIGHT', cols[0], py + 50);
    ctx.font = `italic 800 60px ${DISPLAY}`;
    ctx.fillStyle = s.text;
    ctx.fillText(d.height ? `${d.height}` : '—', cols[0], py + 118);
    if (d.height) { ctx.font = `700 22px ${BODY}`; ctx.fillStyle = s.soft; ctx.fillText('cm', cols[0], py + 150); }

    // Best positions as chips
    label('BEST POSITION', cols[1], py + 50);
    const best = (d.best && d.best.length ? d.best : [d.position]).slice(0, 4);
    ctx.font = `italic 800 34px ${DISPLAY}`;
    const chipW = best.map((p) => ctx.measureText(p).width + 30);
    const gap = 10;
    const total = chipW.reduce((a, b) => a + b, 0) + gap * (best.length - 1);
    const maxW = d.booster === 'none' ? 420 : 250;
    const rows = total > maxW && best.length > 2 ? [best.slice(0, 2), best.slice(2)] : [best];
    rows.forEach((row, ri) => {
      const widths = row.map((p) => ctx.measureText(p).width + 30);
      const rowW = widths.reduce((a, b) => a + b, 0) + gap * (row.length - 1);
      let x = cols[1] - rowW / 2;
      const y = py + (rows.length === 1 ? 82 : 68 + ri * 56);
      row.forEach((p, i) => {
        cardPath(ctx, x, y, widths[i], 46, 10);
        ctx.fillStyle = i === 0 && ri === 0 ? s.accent : `rgba(${s.ray}, 0.16)`;
        ctx.fill();
        ctx.fillStyle = i === 0 && ri === 0 ? '#0a0700' : s.text;
        ctx.fillText(p, x + widths[i] / 2, y + 36);
        x += widths[i] + gap;
      });
    });

    // Boosters
    if (d.booster !== 'none') {
      label(d.booster === 'double' ? 'DOUBLE BOOSTER' : 'BOOSTER', cols[2], py + 50);
      const list = d.booster === 'double' ? [[d.b1, d.b1v], [d.b2, d.b2v]] : [[d.b1, d.b1v]];
      list.forEach(([skill, v], i) => {
        const y = py + (list.length === 1 ? 118 : 100 + i * 52);
        ctx.font = `italic 800 40px ${DISPLAY}`;
        ctx.fillStyle = s.accent;
        const plus = `+${v}`;
        const text = String(skill || 'Booster');
        ctx.textAlign = 'left';
        const pw = ctx.measureText(plus).width;
        ctx.font = `italic 700 36px ${DISPLAY}`;
        fitFont(ctx, text, (z) => `italic 700 ${z}px ${DISPLAY}`, 36, 22, 200);
        const tw = ctx.measureText(text).width;
        const start = cols[2] - (pw + 12 + tw) / 2;
        ctx.font = `italic 800 40px ${DISPLAY}`;
        ctx.fillStyle = s.accent;
        ctx.fillText(plus, start, y);
        fitFont(ctx, text, (z) => `italic 700 ${z}px ${DISPLAY}`, 36, 22, 200);
        ctx.fillStyle = s.text;
        ctx.fillText(text, start + pw + 12, y);
        ctx.textAlign = 'center';
      });
    }

    // Footer: card style + site name
    ctx.font = `italic 900 30px ${DISPLAY}`;
    ctx.fillStyle = metal(ctx, s, W / 2 - 80, 0, W / 2 + 80, 0);
    ctx.fillText(s.label.toUpperCase(), W / 2, H - 28);
    ctx.font = `600 16px ${BODY}`;
    ctx.fillStyle = s.soft;
    ctx.textAlign = 'right';
    ctx.fillText(((window.EF_CONFIG && window.EF_CONFIG.SITE_NAME) || 'Game Board').toUpperCase(), W - 110, H - 32);
    ctx.restore();
  }

  function drawFrame(ctx, s) {
    ctx.save();
    cardPath(ctx, 9, 9, W - 18, H - 18, CUT);
    ctx.lineWidth = 18;
    ctx.strokeStyle = metal(ctx, s, 0, 0, W, H);
    ctx.stroke();
    cardPath(ctx, 30, 30, W - 60, H - 60, CUT - 16);
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(${s.ray}, 0.55)`;
    ctx.stroke();
    // Corner accents
    ctx.fillStyle = metal(ctx, s, 0, 0, W, 0);
    [[CUT + 40, 18], [W - CUT - 40 - 120, 18], [CUT + 40, H - 24], [W - CUT - 40 - 120, H - 24]]
      .forEach(([x, y]) => ctx.fillRect(x, y, 120, 6));
    ctx.restore();
  }

  /* ---------------- Full-art layout (original design) ---------------- */
  function star(ctx, cx, cy, r, r2) {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const rr = i % 2 ? r2 : r;
      if (i === 0) ctx.moveTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a));
      else ctx.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a));
    }
    ctx.closePath();
  }

  function drawShards(ctx, s) {
    const bg = ctx.createRadialGradient(W * 0.6, H * 0.35, 40, W * 0.5, H * 0.5, H * 0.8);
    bg.addColorStop(0, s.bg[2]);
    bg.addColorStop(0.5, s.bg[1]);
    bg.addColorStop(1, s.bg[0]);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // Concentric tilted hexagon outlines with a glow.
    ctx.save();
    ctx.translate(W * 0.62, H * 0.36);
    ctx.rotate(0.22);
    for (let i = 0; i < 6; i += 1) {
      hexBadge(ctx, 0, 0, 170 + i * 120);
      ctx.lineWidth = 26 - i * 3;
      ctx.strokeStyle = `rgba(${s.ray}, ${0.34 - i * 0.045})`;
      ctx.shadowColor = `rgba(${s.ray}, 0.9)`;
      ctx.shadowBlur = 40;
      ctx.stroke();
    }
    ctx.restore();
    // Soft light spots.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    [[0.08, 0.5, 0.55], [0.9, 0.12, 0.45], [0.95, 0.7, 0.35], [0.2, 0.08, 0.3]].forEach(([x, y, a]) => {
      const g = ctx.createRadialGradient(W * x, H * y, 0, W * x, H * y, 260);
      g.addColorStop(0, `rgba(${s.ray}, ${a})`);
      g.addColorStop(1, `rgba(${s.ray}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    });
    ctx.restore();
  }

  function drawCover(ctx, img, d, box) {
    const base = Math.max(box.w / img.width, box.h / img.height);
    const scale = base * (d.zoom / 100);
    const w = img.width * scale;
    const h = img.height * scale;
    const x = box.x + (box.w - w) / 2 + (d.dx / 100) * box.w * 0.5;
    const y = box.y + (box.h - h) / 2 + (d.dy / 100) * box.h * 0.5;
    ctx.drawImage(img, x, y, w, h);
  }

  function drawFullArt(ctx, d, s, imgs) {
    drawShards(ctx, s);

    // Main photo fills the card (or a hint when empty).
    if (imgs.main) {
      drawCover(ctx, imgs.main, d, { x: 0, y: 0, w: W, h: H });
    } else {
      ctx.fillStyle = s.soft;
      ctx.font = `600 32px ${BODY}`;
      ctx.textAlign = 'center';
      ctx.fillText('Upload a player photo', W * 0.6, H / 2);
    }

    // Shade top-left (rating) and bottom (name) so the text stays readable.
    const tl = ctx.createRadialGradient(170, 220, 20, 170, 220, 430);
    tl.addColorStop(0, 'rgba(0,0,0,0.45)');
    tl.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = tl;
    ctx.fillRect(0, 0, W, H);
    const bottom = ctx.createLinearGradient(0, H - 520, 0, H);
    bottom.addColorStop(0, 'rgba(0,0,0,0)');
    bottom.addColorStop(0.55, 'rgba(0,0,0,0.55)');
    bottom.addColorStop(1, 'rgba(0,0,0,0.9)');
    ctx.fillStyle = bottom;
    ctx.fillRect(0, H - 520, W, 520);

    // Action photo, bottom-left, with a glow.
    if (imgs.action) {
      const bh = 560;
      const scale = Math.min(bh / imgs.action.height, 460 / imgs.action.width);
      const bw = imgs.action.width * scale;
      const h2 = imgs.action.height * scale;
      ctx.save();
      ctx.shadowColor = `rgba(${s.ray}, 0.95)`;
      ctx.shadowBlur = 34;
      ctx.drawImage(imgs.action, 40, H - h2 - 60, bw, h2);
      ctx.restore();
    }

    // Rating + position.
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 4;
    ctx.font = `800 ${String(d.rating).length > 2 ? 200 : 220}px ${DISPLAY}`;
    ctx.fillText(String(d.rating || ''), 205, 245);
    ctx.font = `800 110px ${DISPLAY}`;
    ctx.fillText(d.position, 205, 350);
    ctx.restore();

    // Club badge (optional upload).
    if (imgs.badge) {
      const size = 190;
      const sc = Math.min(size / imgs.badge.width, size / imgs.badge.height);
      const bw = imgs.badge.width * sc;
      const bh = imgs.badge.height * sc;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 16;
      ctx.drawImage(imgs.badge, 205 - bw / 2, 390 + (size - bh) / 2, bw, bh);
      ctx.restore();
    }

    // Name + height / best positions line.
    const name = d.name || 'Player Name';
    const nx = W / 2 + (imgs.action ? 70 : 0);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 14;
    fitFont(ctx, name, (z) => `700 ${z}px ${BODY}`, 66, 32, imgs.action ? W - 380 : W - 220);
    ctx.fillText(name, nx, H - 255);
    const best = (d.best && d.best.length ? d.best : [d.position]).slice(0, 4).join(' · ');
    const info = [d.height ? `${d.height} cm` : '', best].filter(Boolean).join('   |   ');
    ctx.font = `600 28px ${BODY}`;
    ctx.fillStyle = s.soft;
    ctx.fillText(info, nx, H - 208);
    ctx.restore();

    // Bottom plate: booster slots + stars.
    const pw = 400;
    const px = (W - pw) / 2;
    const py = H - 180;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(px - 50, H);
    ctx.lineTo(px, py);
    ctx.lineTo(px + pw, py);
    ctx.lineTo(px + pw + 50, H);
    ctx.closePath();
    ctx.fillStyle = s.plate;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = metal(ctx, s, px, 0, px + pw, 0);
    ctx.stroke();

    const slots = d.booster === 'double' ? 2 : d.booster === 'single' ? 1 : 0;
    [W / 2 - 70, W / 2 + 70].forEach((cx, i) => {
      const lit = i < slots;
      const cy = py + 62;
      hexBadge(ctx, cx, cy, 44);
      ctx.fillStyle = lit ? `rgba(${s.ray}, 0.18)` : 'rgba(255,255,255,0.05)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = lit ? s.accent : 'rgba(255,255,255,0.28)';
      ctx.shadowColor = lit ? s.accent : 'transparent';
      ctx.shadowBlur = lit ? 22 : 0;
      ctx.stroke();
      ctx.shadowBlur = 0;
      bolt(ctx, cx, cy, 44);
      ctx.fillStyle = lit ? s.accent : 'rgba(255,255,255,0.3)';
      ctx.fill();
    });

    const stars = Math.max(0, Math.min(5, d.stars | 0));
    ctx.fillStyle = '#ffe14a';
    ctx.shadowColor = 'rgba(255, 220, 60, 0.8)';
    ctx.shadowBlur = 10;
    for (let i = 0; i < stars; i += 1) {
      star(ctx, W / 2 + (i - (stars - 1) / 2) * 62, H - 42, 24, 10);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawThinFrame(ctx, s) {
    ctx.save();
    cardPath(ctx, 7, 7, W - 14, H - 14, 36);
    ctx.lineWidth = 14;
    ctx.strokeStyle = metal(ctx, s, 0, 0, W, H);
    ctx.stroke();
    // Corner brackets.
    ctx.lineWidth = 6;
    ctx.strokeStyle = metal(ctx, s, 0, 0, W, 0);
    const L = 90;
    [[28, 28, 1, 1], [W - 28, 28, -1, 1], [28, H - 28, 1, -1], [W - 28, H - 28, -1, -1]].forEach(([x, y, sx, sy]) => {
      ctx.beginPath();
      ctx.moveTo(x, y + sy * L);
      ctx.lineTo(x, y + sy * 18);
      ctx.lineTo(x + sx * 18, y);
      ctx.lineTo(x + sx * L, y);
      ctx.stroke();
    });
    ctx.restore();
  }

  function draw(canvas, d, imgs = {}) {
    const s = STYLES[d.style] || STYLES.epic;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (d.layout === 'full') {
      cardPath(ctx, 0, 0, W, H, 40);
      ctx.clip();
      drawFullArt(ctx, d, s, imgs);
      ctx.restore();
      drawThinFrame(ctx, s);
      return;
    }
    cardPath(ctx, 0, 0, W, H, CUT);
    ctx.clip();
    drawBackground(ctx, s);
    drawPhoto(ctx, imgs.main, d, s);
    drawRating(ctx, d, s);
    drawBooster(ctx, d, s);
    drawPlate(ctx, d, s);
    ctx.restore();
    drawFrame(ctx, s);
  }

  /* ---------------- UI ---------------- */
  function mount(root, { player } = {}) {
    if (!root) return;
    const ui = EF.ui;
    const e = EF.utils.escapeHtml;
    const d = defaults();
    if (player && player.player_name) d.name = player.player_name;
    const imgs = { main: null, badge: null, action: null };

    const opt = (list, val) => list.map((p) => `<option value="${e(p)}" ${p === val ? 'selected' : ''}>${e(p)}</option>`).join('');
    const skills = `<datalist id="cm-skills">${BOOSTER_SKILLS.map((k) => `<option value="${e(k)}">`).join('')}</datalist>`;

    root.innerHTML = `
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">Create &amp; share</p>
          <h2 class="font-display text-2xl sm:text-3xl font-bold uppercase text-white mt-1">Player Card Maker</h2>
          <p class="text-sm text-muted mt-1">Upload your player photo, set the details and download your card. The photo never leaves your device.</p>
        </div>
      </div>
      <div class="cm mt-6">
        <div class="cm__preview"><canvas class="cm__canvas" data-cm-canvas aria-label="Player card preview" role="img"></canvas></div>
        <form class="cm__form" data-cm-form novalidate>
          <fieldset class="cm__group">
            <legend>Layout</legend>
            <div class="cm__seg">
              ${[['classic', 'Classic'], ['full', 'Full art']].map(([v, l]) => `<label><input type="radio" name="layout" value="${v}" ${d.layout === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}
            </div>
          </fieldset>

          <div class="cm__group">
            <label class="cm__upload">
              <input type="file" accept="image/png,image/jpeg,image/webp" data-cm-file="main" hidden>
              ${ui.icon('image-plus', '')}<span data-cm-file-label="main">Upload player photo</span>
            </label>
            <div class="cm__uploads" data-cm-full-only hidden>
              <label class="cm__upload cm__upload--sm">
                <input type="file" accept="image/png,image/jpeg,image/webp" data-cm-file="badge" hidden>
                ${ui.icon('shield', '')}<span data-cm-file-label="badge">Club badge (optional)</span>
              </label>
              <label class="cm__upload cm__upload--sm">
                <input type="file" accept="image/png,image/jpeg,image/webp" data-cm-file="action" hidden>
                ${ui.icon('image', '')}<span data-cm-file-label="action">Action photo (optional)</span>
              </label>
            </div>
            <p class="cm__hint">Tip: a PNG cut-out (transparent background) looks best. In Full art, the main photo fills the whole card.</p>
            <div class="cm__sliders" data-cm-sliders hidden>
              <label>Zoom <input type="range" name="zoom" min="40" max="250" value="100"></label>
              <label>Move ← → <input type="range" name="dx" min="-100" max="100" value="0"></label>
              <label>Move ↑ ↓ <input type="range" name="dy" min="-100" max="100" value="0"></label>
            </div>
          </div>

          <div class="cm__grid">
            <label class="cm__field cm__field--wide"><span>Player name</span><input class="input" name="name" maxlength="28" value="${e(d.name)}" placeholder="Player name"></label>
            <label class="cm__field"><span>Position</span><select class="select" name="position">${opt(POSITIONS, d.position)}</select></label>
            <label class="cm__field"><span>Rating</span><input class="input" name="rating" type="number" min="40" max="130" value="${d.rating}"></label>
            <label class="cm__field"><span>Height (cm)</span><input class="input" name="height" type="number" min="150" max="215" placeholder="e.g. 178" value=""></label>
            <label class="cm__field"><span>Card style</span><select class="select" name="style">${Object.entries(STYLES).map(([k, v]) => `<option value="${k}" ${k === d.style ? 'selected' : ''}>${e(v.label)}</option>`).join('')}</select></label>
            <label class="cm__field"><span>Stars</span><select class="select" name="stars">${[0, 1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${n === d.stars ? 'selected' : ''}>${n ? '★'.repeat(n) : 'None'}</option>`).join('')}</select></label>
          </div>

          <fieldset class="cm__group">
            <legend>Best position <small>(up to 4)</small></legend>
            <div class="cm__chips">${POSITIONS.map((p) => `<label class="cm__chip"><input type="checkbox" name="best" value="${p}" ${d.best.includes(p) ? 'checked' : ''}><span>${p}</span></label>`).join('')}</div>
          </fieldset>

          <fieldset class="cm__group">
            <legend>Booster</legend>
            <div class="cm__seg">
              ${[['none', 'None'], ['single', 'Single'], ['double', 'Double']].map(([v, l]) => `<label><input type="radio" name="booster" value="${v}" ${d.booster === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}
            </div>
            <div class="cm__boosters" data-cm-boosters>
              <div class="cm__brow" data-cm-b1><input class="input" name="b1" list="cm-skills" maxlength="18" value="${e(d.b1)}" aria-label="Booster 1 skill"><select class="select" name="b1v" aria-label="Booster 1 value">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${n === d.b1v ? 'selected' : ''}>+${n}</option>`).join('')}</select></div>
              <div class="cm__brow" data-cm-b2><input class="input" name="b2" list="cm-skills" maxlength="18" value="${e(d.b2)}" aria-label="Booster 2 skill"><select class="select" name="b2v" aria-label="Booster 2 value">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${n === d.b2v ? 'selected' : ''}>+${n}</option>`).join('')}</select></div>
            </div>
            ${skills}
          </fieldset>

          <div class="cm__actions">
            <button type="button" class="btn btn-primary" data-cm-dl="png">${ui.icon('download', '')}Download PNG</button>
            <button type="button" class="btn btn-outline" data-cm-dl="jpg">${ui.icon('image-down', '')}Download JPG</button>
            <button type="button" class="btn btn-ghost" data-cm-share hidden>${ui.icon('share-2', '')}Share</button>
          </div>
        </form>
      </div>`;

    const canvas = root.querySelector('[data-cm-canvas]');
    const form = root.querySelector('[data-cm-form]');
    const sliders = root.querySelector('[data-cm-sliders]');
    const fullOnly = root.querySelector('[data-cm-full-only]');
    const fileText = { main: 'Change photo', badge: 'Change club badge', action: 'Change action photo' };

    let frame = 0;
    const render = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => draw(canvas, d, imgs));
    };

    const read = () => {
      const f = new FormData(form);
      d.name = String(f.get('name') || '').trim();
      d.position = String(f.get('position') || 'AMF');
      const r = parseInt(f.get('rating'), 10);
      d.rating = Number.isFinite(r) ? Math.min(130, Math.max(1, r)) : '';
      const h = parseInt(f.get('height'), 10);
      d.height = Number.isFinite(h) && h >= 100 && h <= 230 ? h : '';
      d.style = String(f.get('style') || 'epic');
      d.booster = String(f.get('booster') || 'none');
      d.b1 = String(f.get('b1') || '').trim();
      d.b2 = String(f.get('b2') || '').trim();
      d.b1v = parseInt(f.get('b1v'), 10) || 1;
      d.b2v = parseInt(f.get('b2v'), 10) || 1;
      d.zoom = parseInt(f.get('zoom'), 10) || 100;
      d.dx = parseInt(f.get('dx'), 10) || 0;
      d.dy = parseInt(f.get('dy'), 10) || 0;
      d.best = f.getAll('best').map(String);
      d.layout = String(f.get('layout') || 'classic');
      d.stars = parseInt(f.get('stars'), 10) || 0;
      fullOnly.hidden = d.layout !== 'full';
      root.querySelector('[data-cm-boosters]').hidden = d.booster === 'none';
      root.querySelector('[data-cm-b2]').hidden = d.booster !== 'double';
      render();
    };

    // Max 4 best positions: block the 5th tick.
    form.addEventListener('change', (ev) => {
      if (ev.target.name === 'best' && ev.target.checked && form.querySelectorAll('input[name="best"]:checked').length > 4) {
        ev.target.checked = false;
        ui.toast('Pick up to 4 best positions.', 'info');
      }
      read();
    });
    form.addEventListener('input', read);
    form.addEventListener('submit', (ev) => ev.preventDefault());

    root.querySelectorAll('[data-cm-file]').forEach((input) => input.addEventListener('change', () => {
      const key = input.dataset.cmFile;
      const file = input.files && input.files[0];
      if (!file) return;
      if (file.type && !/^image\/(png|jpeg|jpg|webp)$/.test(file.type)) {
        ui.toast(/heic|heif/i.test(file.type) ? 'iPhone HEIC photos are not supported. Please use a JPG or PNG (or take a screenshot of the photo).' : 'Please choose a PNG, JPG or WebP image.', 'error');
        input.value = '';
        return;
      }
      // Read as a data: URL. The site's Content-Security-Policy allows data: images
      // but not blob: URLs, so URL.createObjectURL() would fail on the live site.
      const reader = new FileReader();
      reader.onload = () => {
        const im = new Image();
        im.onload = () => {
          imgs[key] = im;
          if (key === 'main') sliders.hidden = false;
          root.querySelector(`[data-cm-file-label="${key}"]`).textContent = fileText[key];
          render();
        };
        im.onerror = () => ui.toast('That image could not be opened. Please try a different JPG or PNG.', 'error');
        im.src = String(reader.result);
      };
      reader.onerror = () => ui.toast('That file could not be read. Please try again.', 'error');
      reader.readAsDataURL(file);
      input.value = '';
    }));

    const slug = () => (d.name || 'player').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'player';
    const save = (url, ext) => {
      const a = document.createElement('a');
      a.href = url;
      a.download = `player-card-${slug()}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    };
    root.querySelector('[data-cm-dl="png"]').addEventListener('click', () => save(canvas.toDataURL('image/png'), 'png'));
    root.querySelector('[data-cm-dl="jpg"]').addEventListener('click', () => {
      // JPG has no transparency: put the card on a dark background.
      const out = document.createElement('canvas');
      out.width = W; out.height = H;
      const c = out.getContext('2d');
      c.fillStyle = '#05051a';
      c.fillRect(0, 0, W, H);
      c.drawImage(canvas, 0, 0);
      save(out.toDataURL('image/jpeg', 0.92), 'jpg');
    });

    const shareBtn = root.querySelector('[data-cm-share]');
    if (navigator.canShare) {
      shareBtn.hidden = false;
      shareBtn.addEventListener('click', () => {
        canvas.toBlob((blob) => {
          if (!blob) return;
          const file = new File([blob], `player-card-${slug()}.png`, { type: 'image/png' });
          if (!navigator.canShare({ files: [file] })) { ui.toast('Sharing images is not supported on this device.', 'info'); return; }
          navigator.share({ files: [file], title: `${d.name || 'Player'} · Player Card` }).catch(() => {});
        }, 'image/png');
      });
    }

    const fontsReady = document.fonts && document.fonts.load
      ? Promise.all([
        document.fonts.load(`italic 900 80px ${DISPLAY}`),
        document.fonts.load(`800 80px ${DISPLAY}`),
        document.fonts.load(`700 40px ${BODY}`),
        document.fonts.load(`italic 800 60px ${DISPLAY}`),
        document.fonts.load(`italic 700 40px ${DISPLAY}`),
        document.fonts.load(`700 20px ${BODY}`),
      ]).catch(() => {})
      : Promise.resolve();
    read();
    fontsReady.then(render);
    ui.icons();
  }

  EF.cardMaker = { mount, draw, STYLES };
})();
