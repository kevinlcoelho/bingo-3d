import type { AcoesUi, Bola, Estado, Letra, Ui } from '../contrato';

const LETRAS: readonly Letra[] = ['B', 'I', 'N', 'G', 'O'];
const letraDoNumero = (n: number): Letra => LETRAS[Math.floor((n - 1) / 15)];

const ICONE_SOM = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><g class="ondas" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M16.5 9a4 4 0 0 1 0 6"/><path d="M19 6.5a8 8 0 0 1 0 11"/></g><path class="mudo" d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

export function criarUi(raiz: HTMLElement, acoes: AcoesUi): Ui {
  const linhas = LETRAS.map((l, i) => {
    let casas = '';
    for (let n = i * 15 + 1; n <= i * 15 + 15; n++) casas += `<td role="cell" data-n="${n}"><span>${n}</span><span class="so-leitor"></span></td>`;
    return `<tr role="row" data-letra="${l}"><th role="rowheader" scope="row">${l}</th>${casas}</tr>`;
  }).join('');

  raiz.innerHTML = `
    <header class="topo">
      <h1 class="marca" aria-label="Bingo">${LETRAS.map((l) => `<span data-letra="${l}" aria-hidden="true">${l}</span>`).join('')}</h1>
      <button type="button" class="botao som" aria-pressed="true" aria-label="Som">${ICONE_SOM}</button>
      <button type="button" class="botao novo">Novo jogo</button>
    </header>
    <section class="atual" aria-label="Número atual">
      <div class="bolona vazia"><div class="disco"><span class="letra"></span><span class="num">--</span></div></div>
      <div class="info">
        <p class="faltam">Faltam <strong>75</strong></p>
        <h2>Últimas</h2>
        <ol class="ultimas"></ol>
      </div>
    </section>
    <div class="fim" hidden>
      <strong>Fim de jogo!</strong>
      <span>As 75 bolas saíram.</span>
      <button type="button" class="botao principal">Novo jogo</button>
    </div>
    <div class="controles"><button type="button" class="girar">GIRAR</button></div>
    <section class="painel" aria-label="Números sorteados">
      <table role="table"><tbody role="rowgroup">${linhas}</tbody></table>
    </section>
    <dialog class="confirma" aria-labelledby="confirma-titulo">
      <h2 id="confirma-titulo">Começar um novo jogo?</h2>
      <p>Todos os números sorteados serão apagados.</p>
      <div>
        <button type="button" class="botao cancelar" autofocus>Cancelar</button>
        <button type="button" class="botao principal confirmar">Começar de novo</button>
      </div>
    </dialog>
    <div class="so-leitor vivo" aria-live="polite" aria-atomic="true"></div>`;

  const el = <T extends Element = HTMLElement>(s: string) => raiz.querySelector(s) as unknown as T;
  const girar = el<HTMLButtonElement>('.girar');
  const novo = el<HTMLButtonElement>('.topo .novo');
  const som = el<HTMLButtonElement>('.som');
  const bolona = el('.bolona');
  const ultimas = el('.ultimas');
  const faltam = el('.faltam strong');
  const fim = el('.fim');
  const dialogo = el<HTMLDialogElement>('.confirma');
  const vivo = el('.vivo');
  const casas = [...raiz.querySelectorAll<HTMLTableCellElement>('td[data-n]')];
  let devolverFoco = false;
  let preso = false;
  let fase: Estado['fase'] = 'pronto';

  girar.addEventListener('click', () => acoes.aoGirar());
  for (const b of [novo, el<HTMLButtonElement>('.fim button')]) b.addEventListener('click', () => dialogo.showModal());
  el('.cancelar').addEventListener('click', () => dialogo.close());
  el('.confirmar').addEventListener('click', () => {
    dialogo.close();
    acoes.aoReiniciar();
    girar.focus({ preventScroll: true });
  });
  const definirSom = (v: boolean) => {
    som.setAttribute('aria-pressed', String(v));
    som.title = v ? 'Som ligado' : 'Som desligado';
  };
  som.addEventListener('click', () => {
    const v = som.getAttribute('aria-pressed') !== 'true';
    definirSom(v);
    acoes.aoMudarSom(v);
  });
  definirSom(true);

  function mostrarAtual(numero: number | null, girando: boolean) {
    const letra = numero === null ? '' : letraDoNumero(numero);
    bolona.className = `bolona${numero === null ? ' vazia' : ''}${girando ? ' girando' : ''}`;
    bolona.dataset.letra = letra;
    el('.bolona .letra').textContent = letra;
    el('.bolona .num').textContent = girando ? '?' : numero === null ? '--' : String(numero);
  }

  function travar() {
    const girando = fase === 'girando';
    girar.disabled = preso || fase !== 'pronto';
    girar.textContent = preso ? 'RECOLHENDO...' : girando ? 'GIRANDO...' : fase === 'fim' ? 'FIM DE JOGO' : 'GIRAR';
    novo.disabled = preso || girando;
  }

  function render(estado: Estado) {
    const { sorteadas } = estado;
    fase = estado.fase;
    const girando = fase === 'girando';
    const ultima = sorteadas.length ? sorteadas[sorteadas.length - 1] : null;
    mostrarAtual(girando ? null : ultima, girando);
    faltam.textContent = String(estado.restantes);

    const recentes = sorteadas.slice(-5).reverse();
    ultimas.innerHTML = Array.from({ length: 5 }, (_, i) => {
      const n = recentes[i];
      return n === undefined
        ? '<li class="vazia" aria-hidden="true"></li>'
        : `<li data-letra="${letraDoNumero(n)}"><span class="so-leitor">${letraDoNumero(n)} </span><span>${n}</span></li>`;
    }).join('');

    const saiu = new Set(sorteadas);
    for (const c of casas) {
      const n = Number(c.dataset.n);
      c.classList.toggle('saiu', saiu.has(n));
      c.classList.toggle('ultima', n === ultima && !girando);
      c.lastElementChild!.textContent = saiu.has(n) ? ' sorteado' : '';
    }

    if (document.activeElement === girar && fase !== 'pronto') devolverFoco = true;
    travar();
    if (fase === 'pronto' && devolverFoco) {
      devolverFoco = false;
      if (document.activeElement === document.body) girar.focus({ preventScroll: true });
    }
    fim.hidden = fase !== 'fim';
    document.body.classList.toggle('acabou', fase === 'fim');
    if (girando && dialogo.open) dialogo.close();
    if (!sorteadas.length || girando) vivo.textContent = '';
  }

  return {
    render,
    revelar(bola: Bola) {
      vivo.textContent = `${bola.letra} ${bola.numero}`;
      mostrarAtual(bola.numero, false);
      /* Reinicia a animação de entrada. */
      for (const alvo of [bolona, casas[bola.numero - 1]]) {
        alvo.classList.remove('chegou');
        void alvo.offsetWidth;
        alvo.classList.add('chegou');
      }
    },
    recolhendo(ativo) {
      preso = ativo;
      travar();
      const foco = document.activeElement;
      if (!ativo && (!foco || foco === document.body || foco === novo)) girar.focus({ preventScroll: true });
    },
    definirSom,
  };
}
