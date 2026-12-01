// Canvas 2D renderer for PrismRun. DOM-dependent (canvas), but kept separate
// from the framework-free core in src/core.
import type { Level, RayState, Vec2 } from '../core/ray';

export interface Branch { ray: RayState; trail: Vec2[] }
import type { ScoreState } from '../core/score';

export interface RenderState {
  level: Level;
  ray: RayState;
  trail: Vec2[];
  branches?: Branch[];
  score: ScoreState;
  levelIndex: number;
  speed: number;
  time: number; // seconds, for animation
}

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cell: number;
  private originX: number;
  private originY: number;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2d context unavailable');
    this.ctx = ctx;
    this.cell = 40;
    this.originX = 0;
    this.originY = 0;
  }

  resize(width: number, height: number, levelW: number, levelH: number) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const hudH = 56;
    const availW = width;
    const availH = height - hudH;
    this.cell = Math.max(18, Math.floor(Math.min(availW / levelW, availH / levelH)));
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.originX = Math.floor((width - this.cell * levelW) / 2);
    this.originY = hudH + Math.floor((availH - this.cell * levelH) / 2);
  }

  private cx(x: number) { return this.originX + x * this.cell; }
  private cy(y: number) { return this.originY + y * this.cell; }

  render(s: RenderState) {
    const ctx = this.ctx;
    const w = this.canvas.width / (Math.min(2, window.devicePixelRatio || 1));
    const h = this.canvas.height / (Math.min(2, window.devicePixelRatio || 1));
    // background
    ctx.fillStyle = '#0b0e1a';
    ctx.fillRect(0, 0, w, h);

    this.drawGrid(s.level);
    this.drawGoal(s.level);
    this.drawWalls(s.level);
    this.drawPrisms(s.level, s.time);
    this.drawTrail(s.trail, s.ray.width ?? 1);
    this.drawRay(s.ray, s.time);
    if (s.branches) for (const b of s.branches) { this.drawBranchTrail(b.trail, b.ray.width ?? 1); this.drawBranchRay(b.ray, s.time); }
    this.drawHud(s, w);
  }

  private drawGrid(level: Level) {
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(120,140,220,0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= level.width; x++) {
      ctx.beginPath();
      ctx.moveTo(this.cx(x), this.cy(0));
      ctx.lineTo(this.cx(x), this.cy(level.height));
      ctx.stroke();
    }
    for (let y = 0; y <= level.height; y++) {
      ctx.beginPath();
      ctx.moveTo(this.cx(0), this.cy(y));
      ctx.lineTo(this.cx(level.width), this.cy(y));
      ctx.stroke();
    }
    // border
    ctx.strokeStyle = 'rgba(150,170,255,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(this.cx(0), this.cy(0), this.cell * level.width, this.cell * level.height);
  }

  private drawGoal(level: Level) {
    const ctx = this.ctx;
    const gx = this.cx(level.goal.x) + this.cell / 2;
    const gy = this.cy(level.goal.y) + this.cell / 2;
    const r = this.cell * 0.32;
    const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, r * 1.6);
    grad.addColorStop(0, 'rgba(120,255,170,0.9)');
    grad.addColorStop(1, 'rgba(120,255,170,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(gx, gy, r * 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#052e16';
    ctx.font = `bold ${Math.floor(this.cell * 0.4)}px system-ui`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('★', gx, gy + 1);
  }

  private drawWalls(level: Level) {
    const ctx = this.ctx;
    for (const wall of level.walls) {
      const x = this.cx(wall.x), y = this.cy(wall.y);
      ctx.fillStyle = '#3b4256';
      ctx.fillRect(x + 2, y + 2, this.cell - 4, this.cell - 4);
      ctx.strokeStyle = '#5b6478';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, this.cell - 4, this.cell - 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.moveTo(x + 4, y + this.cell - 4);
      ctx.lineTo(x + this.cell - 4, y + 4);
      ctx.stroke();
    }
  }

  private drawPrisms(level: Level, time: number) {
    const ctx = this.ctx;
    for (const p of level.prisms) {
      const x = this.cx(p.x), y = this.cy(p.y);
      const c = this.cell;
      const pulse = 0.75 + 0.25 * Math.sin(time * 3 + p.x * 0.7 + p.y * 0.5);
      ctx.save();
      ctx.translate(x + c / 2, y + c / 2);
      if (p.kind === 'triangle') {
        ctx.fillStyle = `rgba(255, 200, 80, ${0.85 * pulse})`;
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -c * 0.34);
        ctx.lineTo(c * 0.34, c * 0.26);
        ctx.lineTo(-c * 0.34, c * 0.26);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else if (p.kind === 'mirror') {
        ctx.strokeStyle = '#a5f3fc';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 8 * pulse;
        ctx.beginPath();
        if ((p.orientation ?? '/') === '/') {
          ctx.moveTo(-c * 0.3, c * 0.3); ctx.lineTo(c * 0.3, -c * 0.3);
        } else {
          ctx.moveTo(-c * 0.3, -c * 0.3); ctx.lineTo(c * 0.3, c * 0.3);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else if (p.kind === 'lens') {
        ctx.fillStyle = `rgba(196, 141, 255, ${0.7 * pulse})`;
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, c * 0.16, c * 0.36, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      } else {
        // splitter
        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 2.5;
        ctx.shadowColor = '#fb7185';
        ctx.shadowBlur = 6 * pulse;
        ctx.beginPath();
        ctx.moveTo(-c * 0.3, 0); ctx.lineTo(0, 0);
        ctx.moveTo(0, 0); ctx.lineTo(c * 0.3, -c * 0.28);
        ctx.moveTo(0, 0); ctx.lineTo(c * 0.3, c * 0.28);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      ctx.restore();
    }
  }

  private drawTrail(trail: Vec2[], width = 1) {
    if (trail.length < 2) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < trail.length; i++) {
      const t = i / trail.length;
      ctx.strokeStyle = `rgba(255, 240, 160, ${t * 0.85})`;
      ctx.lineWidth = (1 + t * (this.cell * 0.16)) * width;
      ctx.shadowColor = '#ffe08a';
      ctx.shadowBlur = 6 * t;
      ctx.beginPath();
      ctx.moveTo(this.cx(trail[i - 1].x), this.cy(trail[i - 1].y));
      ctx.lineTo(this.cx(trail[i].x), this.cy(trail[i].y));
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawRay(ray: RayState, time: number) {
    if (!ray.alive) return;
    const ctx = this.ctx;
    const x = this.cx(ray.pos.x), y = this.cy(ray.pos.y);
    const w = ray.width ?? 1;
    const r = this.cell * 0.22 * w * (1 + 0.12 * Math.sin(time * 8));
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
    grad.addColorStop(0, 'rgba(255,255,220,1)');
    grad.addColorStop(0.35, 'rgba(255,220,120,0.85)');
    grad.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x, y, r * 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  private drawBranchTrail(trail: Vec2[], width = 1) {
    if (trail.length < 2) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 1; i < trail.length; i++) {
      const t = i / trail.length;
      ctx.strokeStyle = `rgba(160, 220, 255, ${t * 0.7})`;
      ctx.lineWidth = (1 + t * (this.cell * 0.12)) * width;
      ctx.shadowColor = '#7dd3fc';
      ctx.shadowBlur = 5 * t;
      ctx.beginPath();
      ctx.moveTo(this.cx(trail[i - 1].x), this.cy(trail[i - 1].y));
      ctx.lineTo(this.cx(trail[i].x), this.cy(trail[i].y));
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBranchRay(ray: RayState, time: number) {
    if (!ray.alive) return;
    const ctx = this.ctx;
    const x = this.cx(ray.pos.x), y = this.cy(ray.pos.y);
    const w = ray.width ?? 1;
    const r = this.cell * 0.16 * w * (1 + 0.12 * Math.sin(time * 8));
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
    grad.addColorStop(0, 'rgba(220,245,255,1)');
    grad.addColorStop(0.4, 'rgba(125,211,252,0.8)');
    grad.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x, y, r * 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  private drawHud(s: RenderState, w: number) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,12,24,0.92)';
    ctx.fillRect(0, 0, w, 56);
    ctx.strokeStyle = 'rgba(150,170,255,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 56); ctx.lineTo(w, 56); ctx.stroke();

    const pad = 16;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e5e7eb';
    ctx.font = 'bold 15px system-ui';
    ctx.fillText('PrismRun', pad, 18);
    ctx.font = '12px system-ui';
    ctx.fillStyle = '#8b93b0';
    ctx.fillText(`Level ${s.levelIndex}`, pad, 40);

    const items: [string, string][] = [
      ['SCORE', String(s.score.total)],
      ['STREAK', `${s.score.streak} (x${s.score.multiplier})`],
      ['PRISMS', String(s.score.prismsCleared)],
      ['SPEED', `${s.speed.toFixed(1)} c/s`],
    ];
    const colW = (w - pad * 2 - 120) / items.length;
    ctx.textAlign = 'center';
    items.forEach(([label, value], i) => {
      const x = pad + 120 + colW * (i + 0.5);
      ctx.fillStyle = '#8b93b0';
      ctx.font = '10px system-ui';
      ctx.fillText(label, x, 16);
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 16px system-ui';
      ctx.fillText(value, x, 38);
    });
  }
}
