import type { Bola, Estado, Evento, Fase, Letra, Motor } from '../contrato';

export type Armazenamento = Pick<Storage, 'getItem' | 'setItem'>;

export interface OpcoesMotor {
  armazenamento?: Armazenamento;
  /** Inteiro de 0 a max - 1. */
  aleatorio?: (max: number) => number;
}

const TOTAL = 75;
const CHAVE = 'bingo:partida:v1';

export function letraDe(numero: number): Letra {
  return 'BINGO'[Math.floor((numero - 1) / 15)] as Letra;
}

/* Descarta a sobra do intervalo de 32 bits para todos os valores terem a mesma chance. */
function aleatorioSeguro(max: number): number {
  const limite = 2 ** 32 - (2 ** 32 % max);
  const sorteio = new Uint32Array(1);
  do crypto.getRandomValues(sorteio);
  while (sorteio[0] >= limite);
  return sorteio[0] % max;
}

const numeroValido = (n: unknown): n is number =>
  Number.isInteger(n) && (n as number) >= 1 && (n as number) <= TOTAL;

export function criarMotor({ armazenamento, aleatorio = aleatorioSeguro }: OpcoesMotor = {}): Motor {
  const assinantes = new Set<(e: Evento) => void>();
  let sorteadas: number[] = [];
  let emGiro: number | null = null;

  /* Só acessar window.localStorage já pode lançar. */
  let guarda = armazenamento;
  try {
    guarda ??= window.localStorage;
  } catch {
    guarda = undefined;
  }

  const fase = (): Fase => (emGiro !== null ? 'girando' : sorteadas.length === TOTAL ? 'fim' : 'pronto');

  const estado = (): Estado => ({
    fase: fase(),
    sorteadas: [...sorteadas],
    emGiro,
    restantes: TOTAL - sorteadas.length,
  });

  const bola = (numero: number): Bola => ({ numero, letra: letraDe(numero) });

  function salvar(): void {
    try {
      guarda?.setItem(CHAVE, JSON.stringify({ versao: 1, sorteadas, emGiro }));
    } catch {
      /* Armazenamento bloqueado ou cheio: segue em memória. */
    }
  }

  function carregar(): void {
    try {
      const dados = JSON.parse(guarda?.getItem(CHAVE) ?? 'null');
      if (dados?.versao !== 1 || !Array.isArray(dados.sorteadas)) return;
      const pendente: unknown = dados.emGiro;
      if (pendente !== null && !numeroValido(pendente)) return;
      const todas: unknown[] = pendente === null ? dados.sorteadas : [...dados.sorteadas, pendente];
      if (!todas.every(numeroValido) || new Set(todas).size !== todas.length) return;
      sorteadas = todas;
      if (pendente !== null) salvar();
    } catch {
      /* Dados ilegíveis: partida nova. */
    }
  }

  function emitir(evento: Evento): void {
    for (const fn of assinantes) {
      try {
        fn(evento);
      } catch (erro) {
        console.error(erro);
      }
    }
  }

  carregar();

  return {
    estado,
    girar() {
      if (fase() !== 'pronto') return false;
      const saiu = new Set(sorteadas);
      const livres = Array.from({ length: TOTAL }, (_, i) => i + 1).filter((n) => !saiu.has(n));
      const numero = livres[aleatorio(livres.length)];
      emGiro = numero;
      salvar();
      emitir({ tipo: 'giro-iniciado', bola: bola(numero), estado: estado() });
      return true;
    },
    confirmarQueda(numero) {
      if (emGiro === null || numero !== emGiro) return false;
      sorteadas.push(numero);
      emGiro = null;
      salvar();
      const atual = estado();
      emitir({ tipo: 'bola-caiu', bola: bola(numero), estado: atual });
      if (atual.fase === 'fim') emitir({ tipo: 'fim-das-bolas', estado: estado() });
      return true;
    },
    reiniciar() {
      if (emGiro !== null) return false;
      sorteadas = [];
      salvar();
      emitir({ tipo: 'reiniciado', estado: estado() });
      return true;
    },
    assinar(fn) {
      assinantes.add(fn);
      return () => {
        assinantes.delete(fn);
      };
    },
  };
}
