import type { Cena } from './contrato';

/* Substitui a cena 3D quando não há WebGL. */
export function criarCenaNula(): Cena {
  let terminar: (() => void) | undefined;

  const pular = () => terminar?.();

  return {
    sincronizar() {},
    sortear() {
      return new Promise<void>((resolve) => {
        const espera = setTimeout(() => terminar?.(), 300);
        terminar = () => {
          clearTimeout(espera);
          terminar = undefined;
          resolve();
        };
      });
    },
    recolher: () => Promise.resolve(),
    pular,
    movimentoReduzido() {},
    desmontar: pular,
  };
}
