// Sparks, splash droplets, chalk dust and floating score text.

export class Particles {
  constructor() {
    this.items = [];
    this.texts = [];
  }

  burst(x, y, count, color, speed, life, gravity) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.3 + Math.random() * 0.9);
      this.items.push({
        x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity - speed * 0.35,
        life: life * (0.5 + Math.random() * 0.8), maxLife: life,
        size: 0.05 + Math.random() * 0.09, color, gravity: gravity ?? 2.2,
      });
    }
  }

  trail(x, y, color) {
    this.items.push({
      x: x + (Math.random() - 0.5) * 0.2, y: y + (Math.random() - 0.5) * 0.2,
      vx: (Math.random() - 0.5) * 0.25, vy: -0.35 - Math.random() * 0.3,
      life: 0.55, maxLife: 0.55, size: 0.06 + Math.random() * 0.06, color, gravity: -0.4,
    });
  }

  floatText(x, y, text, color) {
    this.texts.push({ x, y, text, color, life: 1.25 });
  }

  update(dt) {
    for (const p of this.items) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.items = this.items.filter((p) => p.life > 0);
    for (const t of this.texts) { t.life -= dt; t.y -= dt * 0.55; }
    this.texts = this.texts.filter((t) => t.life > 0);
  }

  draw(ctx, tileToPx) {
    for (const p of this.items) {
      const [px, py, tile] = tileToPx(p.x, p.y);
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.2, p.size * tile), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      const [px, py, tile] = tileToPx(t.x, t.y);
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life));
      ctx.font = `700 ${Math.max(13, tile * 0.42)}px Georgia, serif`;
      ctx.fillStyle = '#0a1020';
      ctx.fillText(t.text, px + 1.5, py + 1.5);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, px, py);
    }
    ctx.globalAlpha = 1;
  }
}
