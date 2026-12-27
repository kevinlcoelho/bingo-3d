/* Contrato entre as equipes de Design e Motor. Só o Tech Lead altera este arquivo. */

export type Letra = 'B' | 'I' | 'N' | 'G' | 'O';
export type Fase = 'pronto' | 'girando' | 'fim';

export interface Bola {
  numero: number;
  letra: Letra;
}

export interface Estado {
  fase: Fase;
  /** Já reveladas, em ordem de saída. */
  sorteadas: readonly number[];
  /** Sorteada, ainda não revelada. */
  emGiro: number | null;
  /** 75 - sorteadas.length */
  restantes: number;
}

export type Evento =
  | { tipo: 'giro-iniciado'; bola: Bola; estado: Estado }
  | { tipo: 'bola-caiu'; bola: Bola; estado: Estado }
  | { tipo: 'fim-das-bolas'; estado: Estado }
  | { tipo: 'reiniciado'; estado: Estado };

export interface Motor {
  estado(): Estado;
  /** false = ignorado (fora da fase 'pronto'). */
  girar(): boolean;
  /** false se o número não for o emGiro. */
  confirmarQueda(numero: number): boolean;
  /** false durante o giro. */
  reiniciar(): boolean;
  /** Devolve a função que cancela a assinatura. */
  assinar(fn: (e: Evento) => void): () => void;
}

export interface Cena {
  /** Ajusta a cena às bolas já sorteadas, sem animação. */
  sincronizar(sorteadas: readonly number[]): void;
  /** Resolve quando o número está visível. */
  sortear(bola: Bola): Promise<void>;
  /** Devolve ao globo, com animação, todas as bolas que saíram. Resolve quando todas entraram. */
  recolher(): Promise<void>;
  /** Vai ao fim da animação (sorteio ou recolhida) e resolve a Promise pendente. */
  pular(): void;
  movimentoReduzido(ativo: boolean): void;
  desmontar(): void;
}

export interface AcoesUi {
  aoGirar(): void;
  /** Chamada só depois da confirmação. */
  aoReiniciar(): void;
  aoMudarSom(ligado: boolean): void;
}

export interface Ui {
  render(estado: Estado): void;
  /** Destaque visual e anúncio acessível da bola que caiu. */
  revelar(bola: Bola): void;
  /** Trava GIRAR e Novo jogo enquanto as bolas voltam para o globo. */
  recolhendo(ativo: boolean): void;
  definirSom(ligado: boolean): void;
}

export interface Som {
  ligado(v: boolean): void;
  /** Chamar no primeiro gesto do usuário. */
  desbloquear(): void;
  giro(): void;
  queda(): void;
  numero(): void;
  fim(): void;
}
