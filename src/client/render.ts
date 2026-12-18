/**
 * Renderer: sunny candy-factory look (brief Look identity). It only reads the state:
 * nothing here changes the game, so Math.random is fine here.
 */
import { beltPoint, COLOR_KEYS, PALETTE, PICTURES, ringCell, type GameState, type SimEvent } from '../rules/index.ts';

export const LOOK = {
  bg: '#FFF1CF', panel: '#FFFFFF', ink: '#3A2747', primary: '#FF4F9A', accent: '#19B8A8',
  belt: '#5B4A66', tread: '#7A6886',
};
const TITLE = '"Silkscreen", ui-monospace, monospace';

/** Queue layout in field units. */
export const QUEUE = { top: 770, bottom: 1230, cx: [180, 360, 540], w: 170, frontY: 860, gap: 96 };

const colorOf = (v: number) => PALETTE[COLOR_KEYS[v - 1]!] ?? '#999';

interface Beam { x1: number; y1: number; x2: number; y2: number; life: number; c: string }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; c: string; size: number }
interface Floater { x: number; y: number; txt: string; life: number; c: string; size: number }

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private W = 0; private H = 0; private dpr = 1;
  private k = 1; private ox = 0; private oy = 0;
  private t = 0;
  private beams: Beam[] = [];
  private sparks: Spark[] = [];
  private floaters: Floater[] = [];
  /** per column: launch pop (1 → 0) and blocked shake (1 → 0) */
  private pop = [0, 0, 0];
  private nope = [0, 0, 0];
  private picIn = 0;
  private flash = 0;
  /** the picture as it started (for the faint ghost of cleared cells) */
  private ghost: number[] = [];

  constructor(private cv: HTMLCanvasElement) {
    this.ctx = cv.getContext('2d', { alpha: false })!;
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    this.dpr = Math.min(devicePixelRatio || 1, 2.5);
    this.W = this.cv.clientWidth; this.H = this.cv.clientHeight;
    this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr);
  }

  private fit(fieldW: number, fieldH: number) {
    this.k = Math.min(this.W / fieldW, this.H / fieldH);
    this.ox = (this.W / this.k - fieldW) / 2;
    this.oy = (this.H / this.k - fieldH) / 2;
  }

  reset(s: GameState) {
    this.beams = []; this.sparks = []; this.floaters = [];
    this.pop = [0, 0, 0]; this.nope = [0, 0, 0]; this.flash = 0;
    this.ghost = s.grid.slice();
    this.picIn = 1;
  }

  /** Queue column under a screen point, or -1. */
  colAt(clientX: number, clientY: number, s: GameState): number {
    this.fit(s.rules.fieldW, s.rules.fieldH);
    const x = clientX / this.k - this.ox, y = clientY / this.k - this.oy;
    if (y < QUEUE.top - 30 || y > QUEUE.bottom + 40) return -1;
    if (x < 0 || x > s.rules.fieldW) return -1;
    return x < 270 ? 0 : x < 450 ? 1 : 2;
  }

  /** A tap that could not launch: shake that column. */
  blocked(col: number) { if (col >= 0 && col < 3) this.nope[col] = 1; }

  private cellCenter(s: GameState, cx: number, cy: number) {
    const r = s.rules;
    return { x: r.gridX + (cx + 0.5) * r.cell, y: r.gridY + (cy + 0.5) * r.cell };
  }

  onEvents(evs: SimEvent[], s: GameState) {
    for (const e of evs) {
      switch (e.type) {
        case 'launch': this.pop[e.col] = 1; break;
        case 'shot': {
          const a = beltPoint(e.pos, s.rules), b = this.cellCenter(s, e.cx, e.cy), c = colorOf(e.color);
          this.beams.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, life: 0.16, c });
          this.burst(b.x, b.y, c, 6, 160, 5);
          break;
        }
        case 'spent': {
          const a = beltPoint(e.pos, s.rules);
          this.burst(a.x, a.y, colorOf(e.color), 10, 220, 6);
          break;
        }
        case 'back': {
          this.floaters.push({ x: QUEUE.cx[e.col]!, y: QUEUE.top + 10, txt: 'BACK', life: 0.9, c: LOOK.ink, size: 22 });
          break;
        }
        case 'clear': {
          const r = s.rules, mid = { x: r.gridX + (r.gridN * r.cell) / 2, y: r.gridY + (r.gridN * r.cell) / 2 };
          this.floaters.push({ x: mid.x, y: mid.y - 20, txt: 'CLEAR!', life: 1.4, c: LOOK.primary, size: 64 });
          this.floaters.push({ x: mid.x, y: mid.y + 50, txt: `+${e.bonus}`, life: 1.4, c: LOOK.accent, size: 36 });
          for (const k of Object.values(PALETTE)) this.burst(mid.x, mid.y, k, 8, 520, 8);
          this.flash = 0.5;
          break;
        }
        case 'picture': this.ghost = s.grid.slice(); this.picIn = 1; break;
      }
    }
  }

  private burst(x: number, y: number, c: string, n: number, speed: number, size: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.6);
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.4, c, size });
    }
  }

  draw(s: GameState, dtS: number) {
    const c = this.ctx, r = s.rules;
    this.t += dtS;
    this.fit(r.fieldW, r.fieldH);
    for (let i = 0; i < 3; i++) { this.pop[i] = Math.max(0, this.pop[i]! - dtS * 5); this.nope[i] = Math.max(0, this.nope[i]! - dtS * 3); }
    this.picIn = Math.max(0, this.picIn - dtS * 3);
    this.flash = Math.max(0, this.flash - dtS * 2);

    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.fillStyle = LOOK.bg;
    c.fillRect(0, 0, this.W, this.H);
    c.setTransform(this.dpr * this.k, 0, 0, this.dpr * this.k, this.dpr * this.k * this.ox, this.dpr * this.k * this.oy);
    this.dots(r.fieldW, r.fieldH);

    this.belt(s);
    this.picture(s);
    this.beltShooters(s);
    this.queue(s);
    this.effects(dtS);
    if (this.flash > 0) {
      c.fillStyle = `rgba(255,255,255,${this.flash * 0.6})`;
      c.fillRect(-this.ox, -this.oy, this.W / this.k, this.H / this.k);
    }
  }

  private dots(w: number, h: number) {
    const c = this.ctx;
    c.fillStyle = 'rgba(58,39,71,0.06)';
    for (let y = 20; y < h; y += 44) for (let x = (y / 44) % 2 ? 42 : 20; x < w; x += 44) {
      c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill();
    }
  }

  private rr(x: number, y: number, w: number, h: number, rad: number) {
    const c = this.ctx;
    c.beginPath();
    c.roundRect(x, y, w, h, rad);
  }

  private belt(s: GameState) {
    const c = this.ctx, r = s.rules, N = r.gridN;
    const x0 = r.gridX - r.cell, y0 = r.gridY - r.cell, size = (N + 2) * r.cell;
    // rubber band
    c.lineJoin = 'round';
    c.strokeStyle = LOOK.ink; c.lineWidth = r.cell + 6;
    this.rr(x0 + r.cell / 2, y0 + r.cell / 2, size - r.cell, size - r.cell, r.cell / 2); c.stroke();
    c.strokeStyle = LOOK.belt; c.lineWidth = r.cell - 2;
    this.rr(x0 + r.cell / 2, y0 + r.cell / 2, size - r.cell, size - r.cell, r.cell / 2); c.stroke();
    // treads moving with the belt
    c.strokeStyle = LOOK.tread; c.lineWidth = 4;
    const step = r.sub, shift = (this.t * r.tickHz * r.beltSpeed) % step;
    for (let p = shift; p < r.lap; p += step) {
      const a = beltPoint(p, r), b = beltPoint(p + 0.01, r);
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len * 12, ny = dx / len * 12;
      c.beginPath(); c.moveTo(a.x - nx, a.y - ny); c.lineTo(a.x + nx, a.y + ny); c.stroke();
    }
    // entrance arrow at the bottom-left corner
    const [ex, ey] = ringCell(0, r);
    const e = { x: r.gridX + (ex + 0.5) * r.cell, y: r.gridY + (ey + 0.5) * r.cell };
    c.fillStyle = LOOK.primary;
    c.beginPath(); c.moveTo(e.x - 10, e.y + 34); c.lineTo(e.x + 10, e.y + 34); c.lineTo(e.x, e.y + 22); c.fill();
    // belt slots: filled dots = shooters on the belt
    for (let i = 0; i < r.beltCap; i++) {
      const x = r.gridX + r.cell * 0.5 + i * 22, y = y0 + size + 26;
      c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2);
      c.fillStyle = i < s.belt.length ? LOOK.primary : 'rgba(58,39,71,0.15)'; c.fill();
    }
  }

  private picture(s: GameState) {
    const c = this.ctx, r = s.rules, N = r.gridN;
    const scale = 1 - this.picIn * 0.15;
    const mid = { x: r.gridX + (N * r.cell) / 2, y: r.gridY + (N * r.cell) / 2 };
    c.save();
    c.translate(mid.x, mid.y); c.scale(scale, scale); c.translate(-mid.x, -mid.y);
    c.globalAlpha = 1 - this.picIn * 0.8;
    c.fillStyle = LOOK.panel; c.strokeStyle = LOOK.ink; c.lineWidth = 3;
    this.rr(r.gridX - 4, r.gridY - 4, N * r.cell + 8, N * r.cell + 8, 10); c.fill(); c.stroke();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = s.grid[y * N + x]!, g = this.ghost[y * N + x] ?? 0;
      const px = r.gridX + x * r.cell, py = r.gridY + y * r.cell;
      if (v) {
        c.fillStyle = colorOf(v);
        this.rr(px + 2, py + 2, r.cell - 4, r.cell - 4, 7); c.fill();
        c.strokeStyle = LOOK.ink; c.lineWidth = 2; c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.35)';
        this.rr(px + 6, py + 5, r.cell - 16, 6, 3); c.fill();
      } else if (g) {
        c.fillStyle = colorOf(g); c.globalAlpha = (1 - this.picIn * 0.8) * 0.13;
        this.rr(px + 4, py + 4, r.cell - 8, r.cell - 8, 6); c.fill();
        c.globalAlpha = 1 - this.picIn * 0.8;
      }
    }
    c.restore();
    c.fillStyle = LOOK.ink; c.font = `20px ${TITLE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(PICTURES[s.picIndex]!.name.toUpperCase(), mid.x, r.gridY - r.cell - 30);
  }

  private shooter(x: number, y: number, rad: number, color: number, ammo: number, glow = 0) {
    const c = this.ctx;
    if (glow > 0) {
      c.beginPath(); c.arc(x, y, rad + 10 + glow * 8, 0, Math.PI * 2);
      c.fillStyle = `rgba(255,79,154,${0.25 * glow})`; c.fill();
    }
    c.beginPath(); c.arc(x, y + 4, rad, 0, Math.PI * 2); c.fillStyle = 'rgba(58,39,71,0.25)'; c.fill();
    c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2);
    c.fillStyle = colorOf(color); c.fill();
    c.strokeStyle = LOOK.ink; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.arc(x - rad * 0.3, y - rad * 0.35, rad * 0.28, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,0.45)'; c.fill();
    c.font = `${Math.round(rad * 0.95)}px ${TITLE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 5; c.strokeStyle = LOOK.ink; c.strokeText(String(ammo), x, y + 2);
    c.fillStyle = '#FFFFFF'; c.fillText(String(ammo), x, y + 2);
  }

  private beltShooters(s: GameState) {
    for (const b of s.belt) {
      const p = beltPoint(b.pos, s.rules);
      this.shooter(p.x, p.y, 18, b.color, b.ammo);
    }
  }

  private queue(s: GameState) {
    const c = this.ctx, Q = QUEUE;
    const full = s.belt.length >= s.rules.beltCap;
    const firstTap = s.taps === 0 && !s.ended;
    for (let col = 0; col < 3; col++) {
      const list = s.cols[col] ?? [];
      const shake = Math.sin(this.t * 60) * 8 * this.nope[col]!;
      const cx = Q.cx[col]! + shake;
      c.fillStyle = 'rgba(255,255,255,0.75)'; c.strokeStyle = LOOK.ink; c.lineWidth = 3;
      this.rr(cx - Q.w / 2, Q.top, Q.w, Q.bottom - Q.top, 22); c.fill(); c.stroke();
      if (!list.length) {
        c.fillStyle = 'rgba(58,39,71,0.3)'; c.font = `18px ${TITLE}`; c.textAlign = 'center';
        c.fillText('EMPTY', cx, Q.frontY);
        continue;
      }
      c.globalAlpha = full ? 0.55 : 1;
      for (let i = Math.min(3, list.length - 1); i >= 1; i--) {
        this.shooter(cx, Q.frontY + Q.gap * i + 20, 30, list[i]!.color, list[i]!.ammo);
      }
      const pulse = firstTap ? 0.5 + 0.5 * Math.sin(this.t * 7) : 0;
      const pop = this.pop[col]!;
      this.shooter(cx, Q.frontY - pop * 10, 46 * (1 + pulse * 0.12), list[0]!.color, list[0]!.ammo, pulse);
      if (list.length > 4) {
        c.fillStyle = LOOK.ink; c.font = `18px ${TITLE}`; c.textAlign = 'center';
        c.fillText(`+${list.length - 4}`, cx, Q.bottom - 22);
      }
      c.globalAlpha = 1;
    }
    if (firstTap) this.hand(Q.cx[1]! + 34, Q.frontY + 40 + Math.sin(this.t * 7) * 8);
  }

  private hand(x: number, y: number) {
    const c = this.ctx;
    c.save(); c.translate(x, y); c.rotate(-0.4);
    c.fillStyle = '#FFFFFF'; c.strokeStyle = LOOK.ink; c.lineWidth = 3;
    this.rr(-9, -34, 18, 40, 9); c.fill(); c.stroke();
    this.rr(-16, 0, 32, 34, 12); c.fill(); c.stroke();
    c.restore();
  }

  private effects(dtS: number) {
    const c = this.ctx;
    for (const b of this.beams) {
      b.life -= dtS;
      c.globalAlpha = Math.max(0, b.life / 0.16);
      c.strokeStyle = b.c; c.lineWidth = 8; c.lineCap = 'round';
      c.beginPath(); c.moveTo(b.x1, b.y1); c.lineTo(b.x2, b.y2); c.stroke();
      c.strokeStyle = '#FFFFFF'; c.lineWidth = 3; c.stroke();
    }
    this.beams = this.beams.filter(b => b.life > 0);
    for (const p of this.sparks) {
      p.life -= dtS; p.x += p.vx * dtS; p.y += p.vy * dtS; p.vy += 900 * dtS;
      c.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      c.fillStyle = p.c; c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    this.sparks = this.sparks.filter(p => p.life > 0);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const f of this.floaters) {
      f.life -= dtS; f.y -= 40 * dtS;
      c.globalAlpha = Math.max(0, Math.min(1, f.life * 2));
      c.font = `${f.size}px ${TITLE}`;
      c.lineWidth = 8; c.strokeStyle = '#FFFFFF'; c.strokeText(f.txt, f.x, f.y);
      c.fillStyle = f.c; c.fillText(f.txt, f.x, f.y);
    }
    this.floaters = this.floaters.filter(f => f.life > 0);
    c.globalAlpha = 1;
  }
}
