import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Evento, Motor } from '../contrato';
import { criarCenaNula } from '../cena-nula';
import { criarMotor, letraDe, type Armazenamento } from './index';

const CHAVE = 'bingo:partida:v1';

function memoria(inicial?: unknown) {
  const dados = new Map<string, string>();
  if (inicial !== undefined) dados.set(CHAVE, typeof inicial === 'string' ? inicial : JSON.stringify(inicial));
  return {
    getItem: (chave: string) => dados.get(chave) ?? null,
    setItem: vi.fn((chave: string, valor: string) => {
      dados.set(chave, valor);
    }),
    salvo: () => JSON.parse(dados.get(CHAVE) ?? 'null'),
  };
}

function eventos(motor: Motor): Evento[] {
  const lista: Evento[] = [];
  motor.assinar((e) => lista.push(e));
  return lista;
}

function jogar(motor: Motor): number {
  motor.girar();
  const numero = motor.estado().emGiro!;
  motor.confirmarQueda(numero);
  return numero;
}

const ate = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('sorteio', () => {
  it('1.000 partidas completas com 75 números únicos', () => {
    for (let partida = 0; partida < 1000; partida++) {
      const motor = criarMotor({ armazenamento: memoria() });
      while (motor.estado().fase === 'pronto') jogar(motor);
      const { sorteadas, restantes } = motor.estado();
      expect(restantes).toBe(0);
      expect(new Set(sorteadas).size).toBe(75);
      expect(sorteadas.every((n) => n >= 1 && n <= 75)).toBe(true);
    }
  }, 60_000);

  it('descarta valores enviesados', () => {
    const valores = [2 ** 32 - 1, 7];
    const sorteio = vi.spyOn(crypto, 'getRandomValues').mockImplementation((vetor) => {
      (vetor as Uint32Array)[0] = valores.shift()!;
      return vetor;
    });
    const motor = criarMotor({ armazenamento: memoria() });
    motor.girar();
    expect(sorteio).toHaveBeenCalledTimes(2);
    expect(motor.estado().emGiro).toBe(8);
  });

  it('letraDe nos limites', () => {
    expect([1, 15, 16, 30, 31, 45, 46, 60, 61, 75].map(letraDe).join('')).toBe('BBIINNGGOO');
  });
});

describe('fases e eventos', () => {
  it('girar duas vezes: um sorteio e um evento', () => {
    const aleatorio = vi.fn(() => 0);
    const guarda = memoria();
    const motor = criarMotor({ armazenamento: guarda, aleatorio });
    const lista = eventos(motor);
    expect(motor.girar()).toBe(true);
    expect(motor.girar()).toBe(false);
    expect(aleatorio).toHaveBeenCalledTimes(1);
    expect(lista).toHaveLength(1);
    expect(guarda.setItem).toHaveBeenCalledTimes(1);
  });

  it('salva antes de emitir', () => {
    const guarda = memoria();
    const motor = criarMotor({ armazenamento: guarda, aleatorio: () => 0 });
    const vistos: unknown[] = [];
    motor.assinar(() => vistos.push(guarda.salvo()));
    jogar(motor);
    expect(vistos).toEqual([
      { versao: 1, sorteadas: [], emGiro: 1 },
      { versao: 1, sorteadas: [1], emGiro: null },
    ]);
  });

  it('assinante com erro não trava os outros nem o motor', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const motor = criarMotor({ armazenamento: memoria() });
    motor.assinar(() => {
      throw new Error('falha');
    });
    const lista = eventos(motor);
    jogar(motor);
    expect(lista.map((e) => e.tipo)).toEqual(['giro-iniciado', 'bola-caiu']);
    expect(motor.estado().fase).toBe('pronto');
  });

  it('confirmarQueda só aceita o emGiro, uma vez', () => {
    const motor = criarMotor({ armazenamento: memoria(), aleatorio: () => 0 });
    expect(motor.confirmarQueda(1)).toBe(false);
    motor.girar();
    expect(motor.confirmarQueda(2)).toBe(false);
    expect(motor.confirmarQueda(1)).toBe(true);
    expect(motor.confirmarQueda(1)).toBe(false);
    expect(motor.estado().sorteadas).toEqual([1]);
  });

  it('76º giro retorna false e fim sai depois de bola-caiu', () => {
    const motor = criarMotor({ armazenamento: memoria() });
    const lista = eventos(motor);
    for (let i = 0; i < 75; i++) jogar(motor);
    expect(motor.girar()).toBe(false);
    expect(motor.estado().fase).toBe('fim');
    expect(lista.slice(-2).map((e) => e.tipo)).toEqual(['bola-caiu', 'fim-das-bolas']);
    expect(lista.filter((e) => e.tipo === 'fim-das-bolas')).toHaveLength(1);
  });

  it('reiniciar só é bloqueado durante o giro', () => {
    const guarda = memoria();
    const motor = criarMotor({ armazenamento: guarda });
    const lista = eventos(motor);
    expect(motor.reiniciar()).toBe(true);
    motor.girar();
    expect(motor.reiniciar()).toBe(false);
    motor.confirmarQueda(motor.estado().emGiro!);
    expect(motor.reiniciar()).toBe(true);
    for (let i = 0; i < 75; i++) jogar(motor);
    expect(motor.reiniciar()).toBe(true);
    expect(motor.estado()).toEqual({ fase: 'pronto', sorteadas: [], emGiro: null, restantes: 75 });
    expect(guarda.salvo()).toEqual({ versao: 1, sorteadas: [], emGiro: null });
    expect(lista.at(-1)!.tipo).toBe('reiniciado');
  });

  it('estado é cópia e a assinatura pode ser cancelada', () => {
    const motor = criarMotor({ armazenamento: memoria() });
    const fn = vi.fn();
    motor.assinar(fn)();
    jogar(motor);
    (motor.estado().sorteadas as number[]).push(99);
    expect(motor.estado().sorteadas).toHaveLength(1);
    expect(fn).not.toHaveBeenCalled();
  });
});

describe('recuperação', () => {
  it('normal', () => {
    const guarda = memoria();
    const primeiro = criarMotor({ armazenamento: guarda });
    jogar(primeiro);
    jogar(primeiro);
    expect(criarMotor({ armazenamento: guarda }).estado()).toEqual(primeiro.estado());
  });

  it('no meio do giro', () => {
    const guarda = memoria({ versao: 1, sorteadas: [3, 40], emGiro: 12 });
    const aleatorio = vi.fn(() => 0);
    const motor = criarMotor({ armazenamento: guarda, aleatorio });
    expect(motor.estado()).toEqual({ fase: 'pronto', sorteadas: [3, 40, 12], emGiro: null, restantes: 72 });
    expect(guarda.salvo()).toEqual({ versao: 1, sorteadas: [3, 40, 12], emGiro: null });
    expect(aleatorio).not.toHaveBeenCalled();
  });

  it('75ª bola pendente', () => {
    const guarda = memoria({ versao: 1, sorteadas: ate(74), emGiro: 75 });
    const motor = criarMotor({ armazenamento: guarda });
    expect(motor.estado().fase).toBe('fim');
    expect(motor.estado().sorteadas).toHaveLength(75);
    expect(guarda.salvo().emGiro).toBeNull();
  });

  it.each([
    ['JSON quebrado', '{oi'],
    ['nulo', 'null'],
    ['versão diferente', { versao: 2, sorteadas: [1], emGiro: null }],
    ['sorteadas não é lista', { versao: 1, sorteadas: 5, emGiro: null }],
    ['repetidos', { versao: 1, sorteadas: [1, 1], emGiro: null }],
    ['zero', { versao: 1, sorteadas: [0], emGiro: null }],
    ['acima de 75', { versao: 1, sorteadas: [76], emGiro: null }],
    ['não inteiro', { versao: 1, sorteadas: [1.5], emGiro: null }],
    ['texto', { versao: 1, sorteadas: ['1'], emGiro: null }],
    ['emGiro já sorteada', { versao: 1, sorteadas: [1], emGiro: 1 }],
    ['emGiro inválido', { versao: 1, sorteadas: [1], emGiro: 90 }],
    ['sem emGiro', { versao: 1, sorteadas: [1] }],
  ])('dados corrompidos: %s', (_nome, dados) => {
    const motor = criarMotor({ armazenamento: memoria(dados) });
    expect(motor.estado()).toEqual({ fase: 'pronto', sorteadas: [], emGiro: null, restantes: 75 });
    expect(motor.girar()).toBe(true);
  });

  it('armazenamento que lança erro', () => {
    const quebrado: Armazenamento = {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('cheio');
      },
    };
    const motor = criarMotor({ armazenamento: quebrado });
    jogar(motor);
    expect(motor.estado().sorteadas).toHaveLength(1);
  });

  it('acessar window.localStorage lança erro', () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('bloqueado');
      },
    });
    const motor = criarMotor();
    jogar(motor);
    expect(motor.estado().sorteadas).toHaveLength(1);
  });
});

describe('cena nula', () => {
  it('resolve em 300 ms e completa o giro', async () => {
    vi.useFakeTimers();
    const motor = criarMotor({ armazenamento: memoria() });
    const cena = criarCenaNula();
    motor.assinar((e) => {
      if (e.tipo === 'giro-iniciado') void cena.sortear(e.bola).then(() => motor.confirmarQueda(e.bola.numero));
    });
    motor.girar();
    await vi.advanceTimersByTimeAsync(299);
    expect(motor.estado().fase).toBe('girando');
    await vi.advanceTimersByTimeAsync(1);
    expect(motor.estado().fase).toBe('pronto');
  });

  it('pular resolve na hora', async () => {
    const cena = criarCenaNula();
    const giro = cena.sortear({ numero: 1, letra: 'B' });
    cena.pular();
    await expect(giro).resolves.toBeUndefined();
  });
});
