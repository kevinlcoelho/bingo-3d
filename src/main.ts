import type { Cena } from './contrato';
import { criarMotor } from './motor/index';
import { criarCenaNula } from './cena-nula';
import { criarCena } from './cena/index';
import { criarUi } from './ui/index';
import { criarSom } from './som/index';

const CHAVE_SOM = 'bingo:som';
const LIMITE_GIRO = 10_000;
const LIMITE_RECOLHER = 5_000;

function lerSom(): boolean {
  try {
    return localStorage.getItem(CHAVE_SOM) !== '0';
  } catch {
    return true;
  }
}

function salvarSom(ligado: boolean): void {
  try {
    localStorage.setItem(CHAVE_SOM, ligado ? '1' : '0');
  } catch {
    /* Sem armazenamento, vale só nesta visita. */
  }
}

const motor = criarMotor();
const som = criarSom();

let cena: Cena;
try {
  cena = criarCena(document.querySelector<HTMLCanvasElement>('#cena')!, som);
} catch (erro) {
  console.warn('Cena 3D indisponível.', erro);
  cena = criarCenaNula();
}

let recolhendo = false;

function girar(): void {
  if (recolhendo) return;
  som.desbloquear();
  motor.girar();
}

const ui = criarUi(document.querySelector<HTMLElement>('#ui')!, {
  aoGirar: girar,
  aoReiniciar: () => {
    motor.reiniciar();
  },
  aoMudarSom: (ligado) => {
    som.ligado(ligado);
    ui.definirSom(ligado);
    salvarSom(ligado);
  },
});

/* Chama `fim` uma única vez: quando a animação termina, falha ou passa do limite. */
function esperar(animacao: () => Promise<void>, limite: number, fim: () => void): void {
  let encerrado = false;
  const encerrar = () => {
    if (encerrado) return;
    encerrado = true;
    clearTimeout(alarme);
    fim();
  };
  const alarme = setTimeout(() => {
    try {
      cena.pular();
    } finally {
      encerrar();
    }
  }, limite);
  new Promise<void>((resolve) => resolve(animacao())).then(encerrar, encerrar);
}

function recolher(): void {
  recolhendo = true;
  ui.recolhendo(true);
  esperar(() => cena.recolher(), LIMITE_RECOLHER, () => {
    recolhendo = false;
    ui.recolhendo(false);
  });
}

motor.assinar((e) => {
  switch (e.tipo) {
    case 'giro-iniciado':
      ui.render(e.estado);
      esperar(() => cena.sortear(e.bola), LIMITE_GIRO, () => motor.confirmarQueda(e.bola.numero));
      break;
    case 'bola-caiu':
      ui.render(e.estado);
      ui.revelar(e.bola);
      break;
    case 'fim-das-bolas':
      ui.render(e.estado);
      som.fim();
      break;
    case 'reiniciado':
      ui.render(e.estado);
      recolher();
      break;
  }
});

const inicial = motor.estado();
const somLigado = lerSom();
cena.sincronizar(inicial.sorteadas);
ui.render(inicial);
ui.definirSom(somLigado);
som.ligado(somLigado);

const reduzido = matchMedia('(prefers-reduced-motion: reduce)');
cena.movimentoReduzido(reduzido.matches);
reduzido.addEventListener('change', () => cena.movimentoReduzido(reduzido.matches));

document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space') return;
  const alvo = e.target as Element;
  if (alvo.closest('button, a, input, select, textarea, [contenteditable]')) return;
  if (document.querySelector('dialog[open]')) return;
  e.preventDefault();
  if (!e.repeat) girar();
});
