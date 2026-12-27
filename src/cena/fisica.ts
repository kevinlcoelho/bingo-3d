import { Quaternion, Vector3 } from 'three';

export const RAIO_GLOBO = 2;
export const RAIO_BOLA = 0.27;
const LIMITE = RAIO_GLOBO - RAIO_BOLA - 0.04;

export interface Corpo {
  p: Vector3;
  v: Vector3;
  q: Quaternion;
  fora: boolean;
  /* Fora do globo, mas visível: a posição vem da animação, não da física. */
  voando: boolean;
}

const eixo = new Vector3();
const giro = new Quaternion();

export function criarCorpo(): Corpo {
  const c: Corpo = { p: new Vector3(), v: new Vector3(), q: new Quaternion(), fora: false, voando: false };
  semear(c);
  return c;
}

export function semear(c: Corpo) {
  do c.p.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
  while (c.p.lengthSq() > 1);
  c.p.multiplyScalar(LIMITE);
  c.v.set(0, 0, 0);
  c.q.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
}

/* omega: rotação do globo em torno do eixo X (rad/s). agitar: 0 a 1. */
export function passo(corpos: Corpo[], dt: number, omega: number, agitar: number) {
  const amortece = Math.exp(-dt * (agitar > 0 ? 0.4 : 3));
  for (const c of corpos) {
    if (c.fora) continue;
    const { p, v } = c;
    v.y -= 11 * dt;
    if (agitar > 0) {
      const perto = Math.max(0, p.length() / LIMITE - 0.55) * 2.2;
      const k = Math.min(1, dt * 9 * perto);
      v.y += (-omega * p.z - v.y) * k;
      v.z += (omega * p.y - v.z) * k;
      v.x += (Math.random() - 0.5) * 30 * agitar * dt;
      v.y += (Math.random() - 0.3) * 22 * agitar * dt;
      v.z += (Math.random() - 0.5) * 22 * agitar * dt;
    }
    v.multiplyScalar(amortece);
    p.addScaledVector(v, dt);
  }

  const min = RAIO_BOLA * 2;
  for (let i = 0; i < corpos.length; i++) {
    const a = corpos[i];
    if (a.fora) continue;
    for (let j = i + 1; j < corpos.length; j++) {
      const b = corpos[j];
      if (b.fora) continue;
      const dx = b.p.x - a.p.x, dy = b.p.y - a.p.y, dz = b.p.z - a.p.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, ny = dy / d, nz = dz / d;
      const s = (min - d) * 0.42;
      a.p.x -= nx * s; a.p.y -= ny * s; a.p.z -= nz * s;
      b.p.x += nx * s; b.p.y += ny * s; b.p.z += nz * s;
      const rel = (b.v.x - a.v.x) * nx + (b.v.y - a.v.y) * ny + (b.v.z - a.v.z) * nz;
      if (rel < 0) {
        const j2 = rel * 0.6;
        a.v.x += nx * j2; a.v.y += ny * j2; a.v.z += nz * j2;
        b.v.x -= nx * j2; b.v.y -= ny * j2; b.v.z -= nz * j2;
      }
    }
  }

  for (const c of corpos) {
    if (c.fora) continue;
    const d = c.p.length();
    if (d > LIMITE) {
      eixo.copy(c.p).divideScalar(d);
      c.p.copy(eixo).multiplyScalar(LIMITE);
      const vn = c.v.dot(eixo);
      if (vn > 0) c.v.addScaledVector(eixo, -vn * 1.35);
    }
    /* Rola conforme anda. */
    const vel = c.v.length();
    if (vel > 0.15) {
      eixo.set(c.v.z, 0, -c.v.x);
      if (eixo.lengthSq() > 1e-6) c.q.premultiply(giro.setFromAxisAngle(eixo.normalize(), (vel / RAIO_BOLA) * dt * 0.6));
    }
  }
}
