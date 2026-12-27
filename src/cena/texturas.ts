import { CanvasTexture, SRGBColorSpace } from 'three';

export const LETRAS = ['B', 'I', 'N', 'G', 'O'] as const;
export const CORES = ['#1f5be0', '#d61f2c', '#e9ebf2', '#149a47', '#f0b60c'] as const;
export const indiceLetra = (n: number) => Math.floor((n - 1) / 15);

export const COLUNAS = 8;
export const LINHAS = 10;

function tela(l: number, a: number) {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = a;
  return { c, g: c.getContext('2d')! };
}

function textura(c: HTMLCanvasElement) {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* Disco branco com letra e número, usado no atlas e na bola revelada. */
function disco(g: CanvasRenderingContext2D, x: number, y: number, r: number, n: number) {
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#8f89a8';
  g.lineWidth = r * 0.05;
  g.stroke();
  g.fillStyle = '#171228';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = `800 ${r * 0.48}px system-ui, "Segoe UI", sans-serif`;
  g.fillText(LETRAS[indiceLetra(n)], x, y - r * 0.38);
  g.font = `900 ${r * 1.02}px system-ui, "Segoe UI", sans-serif`;
  g.fillText(String(n), x, y + r * 0.56);
  if (n === 6 || n === 9) g.fillRect(x - r * 0.24, y + r * 0.66, r * 0.48, r * 0.09);
}

/* Uma célula equirretangular por bola, com o disco em dois lados opostos. */
export function atlasBolas() {
  const { c, g } = tela(COLUNAS * 256, LINHAS * 128);
  for (let n = 1; n <= 75; n++) {
    const x = ((n - 1) % COLUNAS) * 256;
    const y = Math.floor((n - 1) / COLUNAS) * 128;
    g.fillStyle = CORES[indiceLetra(n)];
    g.fillRect(x, y, 256, 128);
    disco(g, x + 64, y + 64, 34, n);
    disco(g, x + 192, y + 64, 34, n);
  }
  return textura(c);
}

export function texturaRevelada() {
  const { c, g } = tela(512, 512);
  const t = textura(c);
  return {
    textura: t,
    desenhar(n: number) {
      g.clearRect(0, 0, 512, 512);
      g.fillStyle = '#fff';
      g.fillRect(0, 0, 512, 512);
      disco(g, 256, 256, 246, n);
      t.needsUpdate = true;
    },
  };
}

export function texturaSombra() {
  const { c, g } = tela(256, 256);
  const r = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  r.addColorStop(0, 'rgba(0,0,0,.75)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
  return textura(c);
}

export function texturaAurora() {
  const { c, g } = tela(256, 4);
  const d = g.createLinearGradient(0, 0, 256, 0);
  [[0, '#f43f5e'], [0.3, '#ec4899'], [0.58, '#a855f7'], [1, '#3b82f6']].forEach(([p, cor]) => d.addColorStop(p as number, cor as string));
  g.fillStyle = d;
  g.fillRect(0, 0, 256, 4);
  return textura(c);
}
