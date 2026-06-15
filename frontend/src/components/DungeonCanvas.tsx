'use client';

import { useEffect, useRef } from 'react';

interface Props {
  depth: number;
  health: number;
  fate: string;
  deliberating: boolean;
}

// Tile-based torch-lit dungeon viewport in chunky pixels with a flickering
// light radius around the explorer sprite and drifting dust motes.
export default function DungeonCanvas({ depth, health, fate, deliberating }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ depth, health, fate, deliberating });
  stateRef.current = { depth, health, fate, deliberating };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let running = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const motes = Array.from({ length: 26 }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 0.3 + Math.random() * 1.2,
      vx: (Math.random() - 0.5) * 0.0006,
      vy: -0.0002 - Math.random() * 0.0006,
    }));

    function resize() {
      if (!canvas) return;
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(r.width * dpr));
      canvas.height = Math.max(1, Math.floor(r.height * dpr));
    }
    resize();
    window.addEventListener('resize', resize);

    const TILE = 22;
    let t = 0;

    function palette(d: number) {
      if (d <= 2) return { floor: '#1c2a1e', wall: '#28381f', glow: '#46e0a0' };
      if (d <= 6) return { floor: '#162230', wall: '#1f3242', glow: '#5ec8e0' };
      if (d <= 12) return { floor: '#241826', wall: '#33223a', glow: '#caa6e0' };
      if (d <= 20) return { floor: '#2a1410', wall: '#3d1d14', glow: '#ff8a3d' };
      return { floor: '#2a0a12', wall: '#3d0e18', glow: '#ff3b4e' };
    }

    function draw() {
      if (!running || !canvas || !ctx) return;
      t += 1;
      const W = canvas.width;
      const H = canvas.height;
      const st = stateRef.current;
      const pal = palette(st.depth);

      ctx.fillStyle = '#0a0411';
      ctx.fillRect(0, 0, W, H);

      const cols = Math.ceil(W / (TILE * dpr)) + 1;
      const rows = Math.ceil(H / (TILE * dpr)) + 1;
      const ts = TILE * dpr;

      // explorer centered, slight bob
      const bob = Math.round(Math.sin(t * 0.06) * 1);
      const ex = Math.floor(cols / 2) * ts;
      const ey = Math.floor(rows / 2) * ts + bob * dpr;

      // torch flicker radius
      const flick = 1 + Math.sin(t * 0.22) * 0.05 + (Math.random() - 0.5) * 0.04;
      const radius = (st.deliberating ? 3.4 : 4.6) * ts * flick;

      // floor tiles with light falloff
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * ts;
          const y = r * ts;
          const dx = x + ts / 2 - (ex + ts / 2);
          const dy = y + ts / 2 - (ey + ts / 2);
          const dist = Math.sqrt(dx * dx + dy * dy);
          let light = Math.max(0, 1 - dist / radius);
          light = light * light;
          const edge = (c + r) % 2 === 0;
          const base = edge ? pal.floor : pal.wall;
          ctx.globalAlpha = 0.18 + light * 0.82;
          ctx.fillStyle = base;
          ctx.fillRect(x, y, ts - 1 * dpr, ts - 1 * dpr);
          if (light > 0.04) {
            ctx.globalAlpha = light * 0.12;
            ctx.fillStyle = pal.glow;
            ctx.fillRect(x, y, ts - 1 * dpr, ts - 1 * dpr);
          }
        }
      }
      ctx.globalAlpha = 1;

      // explorer sprite (chunky pixel figure)
      const px = ts / 6;
      const sx = ex + ts / 2 - px * 2.5;
      const sy = ey + ts / 2 - px * 3.5;
      const lowHp = st.health <= 30;
      const bodyColor = st.health <= 0 ? '#5a3a86' : lowHp ? '#ff7a86' : '#ece3ff';
      const drawPx = (gx: number, gy: number, col: string) => {
        ctx.fillStyle = col;
        ctx.fillRect(sx + gx * px, sy + gy * px, px + 0.5, px + 0.5);
      };
      // head
      drawPx(2, 0, bodyColor);
      drawPx(1, 1, bodyColor);
      drawPx(2, 1, bodyColor);
      drawPx(3, 1, bodyColor);
      // body
      for (let yy = 2; yy <= 4; yy++) {
        drawPx(2, yy, bodyColor);
        drawPx(1, yy, bodyColor);
        drawPx(3, yy, bodyColor);
      }
      // legs
      drawPx(1, 5, bodyColor);
      drawPx(3, 5, bodyColor);
      // torch held up
      const torchX = 4;
      const torchY = 1;
      drawPx(torchX, torchY + 1, '#7a5a32');
      drawPx(torchX, torchY + 2, '#7a5a32');
      const fcol = ['#ffd25a', '#ff8a3d', '#ff3b4e'][t % 6 < 2 ? 0 : t % 6 < 4 ? 1 : 2];
      drawPx(torchX, torchY, fcol);

      // torch glow halo
      const g = ctx.createRadialGradient(
        sx + torchX * px,
        sy + torchY * px,
        0,
        sx + torchX * px,
        sy + torchY * px,
        radius * 0.9,
      );
      const glowAlpha = st.deliberating ? 0.10 : 0.16;
      g.addColorStop(0, `rgba(255,180,90,${glowAlpha})`);
      g.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // dust motes
      for (const m of motes) {
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < -0.02) {
          m.y = 1.02;
          m.x = Math.random();
        }
        if (m.x < 0) m.x = 1;
        if (m.x > 1) m.x = 0;
        const mxp = m.x * W;
        const myp = m.y * H;
        const dx = mxp - (ex + ts / 2);
        const dy = myp - (ey + ts / 2);
        const dist = Math.sqrt(dx * dx + dy * dy);
        const lit = Math.max(0, 1 - dist / radius);
        ctx.globalAlpha = 0.1 + lit * 0.5;
        ctx.fillStyle = pal.glow;
        ctx.fillRect(mxp, myp, m.s * dpr, m.s * dpr);
      }
      ctx.globalAlpha = 1;

      // deliberation vision overlay: scanning band
      if (st.deliberating) {
        const bandY = (t * 2.4 * dpr) % (H + 80 * dpr) - 40 * dpr;
        ctx.globalAlpha = 0.10;
        ctx.fillStyle = '#46e0a0';
        ctx.fillRect(0, bandY, W, 28 * dpr);
        ctx.globalAlpha = 1;
      }

      raf = requestAnimationFrame(draw);
    }

    function onVis() {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!running) {
        running = true;
        raf = requestAnimationFrame(draw);
      }
    }
    document.addEventListener('visibilitychange', onVis);
    raf = requestAnimationFrame(draw);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Torch-lit dungeon viewport"
      style={{ width: '100%', height: '100%', display: 'block', imageRendering: 'pixelated' }}
    />
  );
}
