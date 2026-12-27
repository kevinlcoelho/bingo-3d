import {
  ACESFilmicToneMapping, Color, DirectionalLight, HemisphereLight, Material, Mesh, Object3D, PerspectiveCamera, PMREMGenerator,
  Quaternion, Scene, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import gsap from 'gsap';
import type { Bola, Cena, Som } from '../contrato';
import { criarConfete } from './confete';
import { RAIO_BOLA, RAIO_GLOBO, criarCorpo, passo, semear } from './fisica';
import { LAMPADAS, criarModelo } from './modelo';
import { CORES, indiceLetra } from './texturas';

const VIRADA = -0.3;
const RAIO_CALHA = 0.34;

export function criarCena(canvas: HTMLCanvasElement, som: Som): Cena {
  /* Sem WebGL o construtor lança erro, como o contrato pede. */
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  canvas.setAttribute('aria-hidden', 'true');

  const cena = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const sala = new RoomEnvironment();
  const ambiente = pmrem.fromScene(sala, 0.04);
  sala.dispose();
  pmrem.dispose();
  cena.environment = ambiente.texture;
  cena.environmentIntensity = 0.75;

  const luz = (cor: string, forca: number, x: number, y: number, z: number) => {
    const l = new DirectionalLight(cor, forca);
    l.position.set(x, y, z);
    cena.add(l);
  };
  cena.add(new HemisphereLight('#ffffff', '#2a1450', 0.5));
  luz('#fff4dc', 1.6, 3, 6, 7);
  luz('#f43f8e', 2.2, -7, 1, -2);
  luz('#3b82f6', 2.6, 7, 2, -3);

  const m = criarModelo();
  m.maquina.rotation.y = VIRADA;
  const confete = criarConfete();
  cena.add(m.maquina, m.revelada, confete.malha);

  const camera = new PerspectiveCamera(32, 1, 0.1, 100);
  const corpos = Array.from({ length: 75 }, criarCorpo);
  const molde = new Object3D();
  const cor = new Color();

  const estado = { omega: 0, agitar: 0, angulo: 0 };
  let timeline: gsap.core.Timeline | null = null;
  let pendente: (() => void) | null = null;
  let atual: number | null = null;
  let caiu = false;
  let recolhendo = false;
  let reduzido = false;
  let assentando = 0;
  let pisca = 0;
  let quadro = 0;
  let anterior = 0;
  let desmontada = false;
  let amostraTempo = 0;
  let amostraQuadros = 0;
  let baixa = false;

  function atualizarBolas() {
    corpos.forEach((c, i) => {
      molde.position.copy(c.p);
      molde.quaternion.copy(c.q);
      molde.scale.setScalar(c.fora && !c.voando ? 0 : 1);
      molde.updateMatrix();
      m.bolas.setMatrixAt(i, molde.matrix);
    });
    m.bolas.instanceMatrix.needsUpdate = true;
  }

  function assentar(passos: number) {
    for (let i = 0; i < passos; i++) passo(corpos, 1 / 60, 0, 0);
    atualizarBolas();
  }

  function pintarLampadas() {
    const piscando = timeline !== null && !reduzido;
    for (let i = 0; i < LAMPADAS; i++) {
      const aceso = !piscando || (i + Math.floor(pisca * 14)) % 3 === 0;
      cor.set(piscando ? (aceso ? '#fff1b8' : '#5a3a78') : i % 2 ? '#ffd766' : '#ff8ac6');
      m.lampadas.setColorAt(i, cor);
    }
    m.lampadas.instanceColor!.needsUpdate = true;
  }

  function girarGaiola() {
    m.gaiola.rotation.x = estado.angulo;
    m.manivela.rotation.x = estado.angulo;
  }

  /* Lugar e tamanho da bola revelada, calculados no espaço da câmera para caber em qualquer formato. */
  function destino() {
    const d = camera.position.length() * 0.58;
    const meia = Math.tan((camera.fov * Math.PI) / 360) * d;
    const raio = Math.min(meia * 0.36, meia * camera.aspect * 0.46);
    camera.updateMatrixWorld();
    return { p: camera.localToWorld(new Vector3(0, -meia * 0.4, -d)), raio };
  }

  function pousar() {
    const { p, raio } = destino();
    m.revelada.position.copy(p);
    m.revelada.scale.setScalar(raio);
    m.revelada.quaternion.copy(camera.quaternion);
    m.corpoMat.opacity = m.discoMat.opacity = 1;
    m.revelada.visible = true;
  }

  function vestir(n: number) {
    m.desenho.desenhar(n);
    m.corpoMat.color.set(CORES[indiceLetra(n)]);
  }

  function desenhar(agora: number) {
    quadro = 0;
    const dt = anterior ? Math.min((agora - anterior) / 1000, 1 / 30) : 1 / 60;
    const real = anterior ? (agora - anterior) / 1000 : 0;
    anterior = agora;

    if (timeline) {
      pisca += dt;
      estado.angulo += estado.omega * dt;
      girarGaiola();
      pintarLampadas();
    }
    if (timeline || assentando > 0) {
      assentando -= dt;
      passo(corpos, dt / 2, estado.omega, estado.agitar);
      passo(corpos, dt / 2, estado.omega, estado.agitar);
      atualizarBolas();
    }
    const festa = confete.atualizar(dt);
    renderer.render(cena, camera);

    if (timeline || assentando > 0 || festa) {
      medir(real);
      pedir();
    } else {
      anterior = 0;
      amostraTempo = amostraQuadros = 0;
    }
  }

  /* Média abaixo de 40 fps durante 1 s: baixa a resolução. */
  function medir(real: number) {
    if (baixa || !real) return;
    amostraTempo += real;
    amostraQuadros++;
    if (amostraTempo < 1) return;
    if (amostraQuadros / amostraTempo < 40) {
      baixa = true;
      ajustar();
    }
    amostraTempo = amostraQuadros = 0;
  }

  function pedir() {
    if (!quadro && !desmontada && !document.hidden) quadro = requestAnimationFrame(desenhar);
  }

  function ajustar() {
    const l = canvas.clientWidth;
    const a = canvas.clientHeight;
    if (!l || !a) return;
    const teto = innerWidth < 900 ? 1.5 : 2;
    renderer.setPixelRatio(baixa ? 1 : Math.min(devicePixelRatio, teto));
    renderer.setSize(l, a, false);
    camera.aspect = l / a;
    const t = Math.tan((camera.fov * Math.PI) / 360);
    const dist = Math.max(3.15 / t, 3.3 / (t * camera.aspect)) + 1.2;
    const alvo = new Vector3(0, -0.62, 0);
    camera.position.set(0, 0.17, 1).normalize().multiplyScalar(dist).add(alvo);
    camera.lookAt(alvo);
    camera.updateProjectionMatrix();
    if (atual !== null && !timeline) pousar();
    pedir();
  }

  function encerrar() {
    timeline?.kill();
    timeline = null;
    recolhendo = false;
    estado.omega = estado.agitar = 0;
    pintarLampadas();
    const resolver = pendente;
    pendente = null;
    resolver?.();
  }

  function concluir(animado: boolean) {
    if (recolhendo) return guardarTodas(animado);
    if (!pendente || atual === null) return;
    corpos[atual - 1].fora = true;
    pousar();
    if (!caiu) som.queda();
    som.numero();
    if (animado) {
      assentando = 1.2;
      confete.soltar(m.revelada.position, m.revelada.scale.x);
    } else {
      assentar(90);
    }
    encerrar();
    pedir();
  }

  function sincronizar(sorteadas: readonly number[]) {
    const saiu = new Set(sorteadas);
    if (pendente) {
      som.queda();
      encerrar();
    }
    confete.parar();
    assentando = 0;
    corpos.forEach((c, i) => {
      const fora = saiu.has(i + 1);
      if (c.fora && !fora) semear(c);
      c.fora = fora;
      c.voando = false;
    });
    assentar(150);
    atual = sorteadas.length ? sorteadas[sorteadas.length - 1] : null;
    if (atual === null) {
      m.revelada.visible = false;
    } else {
      vestir(atual);
      pousar();
    }
    pedir();
  }

  function guardarTodas(animado: boolean) {
    for (const c of corpos) {
      if (c.fora) semear(c);
      c.fora = c.voando = false;
    }
    m.revelada.visible = false;
    if (animado) assentando = 1.2;
    else assentar(150);
    encerrar();
    pedir();
  }

  /* As bolas que saíram sobem da frente da tela, em arco, e caem dentro do globo. */
  function recolher() {
    if (pendente) concluir(false);
    const ultima = atual;
    const voltam = corpos.filter((c, i) => c.fora && i + 1 !== ultima);
    if (reduzido || ultima === null) {
      sincronizar([]);
      return Promise.resolve();
    }
    atual = null;
    recolhendo = true;
    confete.parar();
    assentando = 0;

    return new Promise<void>((resolve) => {
      pendente = resolve;
      const tl = gsap.timeline({ onUpdate: pedir, onComplete: () => guardarTodas(true) });
      timeline = tl;
      camera.updateMatrixWorld();
      m.maquina.updateMatrixWorld();
      const longe = camera.position.length() * 0.72;
      const meia = Math.tan((camera.fov * Math.PI) / 360) * longe;
      const chegada = () => new Vector3((Math.random() - 0.5) * 1.6, 0.5 + Math.random() * 0.6, (Math.random() - 0.5) * 1.6);
      const entrar = (c: (typeof corpos)[number]) => {
        c.fora = c.voando = false;
        c.v.set(0, -3, 0);
      };

      /* A bola da frente é a primeira a voltar. */
      const primeira = corpos[ultima - 1];
      const volta = { t: 0 };
      const de = m.revelada.position.clone();
      const raio = m.revelada.scale.x;
      const alvo = chegada();
      const para = alvo.clone().applyMatrix4(m.maquina.matrixWorld);
      tl.to(volta, {
        t: 1, duration: 0.6, ease: 'power2.inOut',
        onUpdate: () => {
          m.revelada.position.lerpVectors(de, para, volta.t);
          m.revelada.position.y += Math.sin(volta.t * Math.PI) * 0.9;
          m.revelada.scale.setScalar(raio + (RAIO_BOLA - raio) * volta.t);
        },
        onComplete: () => {
          m.revelada.visible = false;
          primeira.p.copy(alvo);
          primeira.q.copy(m.maquina.quaternion).invert().multiply(m.revelada.quaternion);
          entrar(primeira);
          som.queda();
        },
      }, 0);

      gsap.utils.shuffle(voltam);
      const intervalo = Math.min(0.12, 1.2 / voltam.length);
      voltam.forEach((c, i) => {
        const voo = { t: 0 };
        const inicio = new Vector3((Math.random() - 0.5) * 1.7 * meia * camera.aspect, -meia * 1.2, -longe);
        m.maquina.worldToLocal(camera.localToWorld(inicio));
        const fim = chegada();
        const alto = inicio.clone().lerp(fim, 0.6).setY(RAIO_GLOBO * 2.1);
        tl.to(voo, {
          t: 1, duration: 0.65, ease: 'sine.in',
          onStart: () => {
            c.voando = true;
          },
          onUpdate: () => {
            const t = voo.t;
            c.p.copy(inicio).multiplyScalar((1 - t) ** 2).addScaledVector(alto, 2 * t * (1 - t)).addScaledVector(fim, t * t);
          },
          onComplete: () => entrar(c),
        }, 0.15 + i * intervalo);
      });
      pedir();
    });
  }

  /*
   * Rolamento sem deslizar pela calha, calculado de trás para frente: parte do número de frente para a
   * câmera no fim do caminho e desfaz a rotação trecho a trecho (ângulo = distância / raio).
   */
  function rolarAteFrente() {
    const TRECHOS = 40;
    m.maquina.updateMatrixWorld();
    const pontos = m.caminho.getSpacedPoints(TRECHOS).map((p) => p.applyMatrix4(m.maquina.matrixWorld));
    const giros = [camera.quaternion.clone()];
    const cima = new Vector3(0, 1, 0);
    const volta = new Quaternion();
    let eixo = new Vector3();
    for (let i = TRECHOS; i > 0; i--) {
      const trecho = pontos[i].clone().sub(pontos[i - 1]);
      eixo = cima.clone().cross(trecho).normalize();
      giros.unshift(giros[0].clone().premultiply(volta.setFromAxisAngle(eixo, -trecho.length() / RAIO_CALHA)));
    }
    const q = new Quaternion();
    const em = (s: number) => {
      const i = Math.min(TRECHOS - 1, Math.floor(s * TRECHOS));
      return q.slerpQuaternions(giros[i], giros[i + 1], s * TRECHOS - i);
    };
    return Object.assign(em, { eixo });
  }

  function sortear(bola: Bola) {
    if (pendente) concluir(false);
    const antiga = atual;
    const n = bola.numero;
    atual = n;
    caiu = false;
    confete.parar();
    assentando = 0;

    return new Promise<void>((resolve) => {
      pendente = resolve;
      const bolaGl = m.revelada;
      const materiais = [m.corpoMat, m.discoMat];
      const tl = gsap.timeline({ onUpdate: pedir, onComplete: () => concluir(!reduzido) });
      timeline = tl;

      if (reduzido) {
        vestir(n);
        corpos[n - 1].fora = true;
        atualizarBolas();
        pousar();
        tl.fromTo(materiais, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'none' });
        pedir();
        return;
      }

      som.giro();
      if (antiga !== null && bolaGl.visible) {
        tl.to(bolaGl.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.3, ease: 'back.in(1.6)' }, 0);
      }
      tl.to(estado, { omega: 6.5, agitar: 1, duration: 0.5, ease: 'power2.in' }, 0)
        .to(estado, { omega: 0, duration: 0.7, ease: 'power2.out' }, 2)
        .to(estado, { agitar: 0, duration: 0.5 }, 2);

      /* Saída: do lugar onde a bola está no globo até a boca da calha, depois bandeja e frente. */
      const trajeto = { a: 0, b: 0, c: 0 };
      const origem = new Vector3();
      const boca = new Vector3();
      const rolagem = rolarAteFrente();
      const queda = new Quaternion();

      /* Solta do globo já girando para a frente, no mesmo sentido em que vai rolar na calha. */
      const girarQueda = (t: number) =>
        bolaGl.quaternion.copy(rolagem(0)).premultiply(queda.setFromAxisAngle(rolagem.eixo, (t - 1) * 2.4));

      tl.call(() => {
        const c = corpos[n - 1];
        c.fora = true;
        atualizarBolas();
        vestir(n);
        m.maquina.updateMatrixWorld();
        origem.copy(c.p).applyMatrix4(m.maquina.matrixWorld);
        boca.copy(m.caminho.points[0]).applyMatrix4(m.maquina.matrixWorld);
        bolaGl.position.copy(origem);
        bolaGl.scale.setScalar(RAIO_BOLA);
        girarQueda(0);
        m.corpoMat.opacity = m.discoMat.opacity = 1;
        bolaGl.visible = true;
      }, undefined, 2.55);

      tl.to(trajeto, {
        a: 1, duration: 0.4, ease: 'power2.in',
        onUpdate: () => {
          bolaGl.position.lerpVectors(origem, boca, trajeto.a);
          bolaGl.scale.setScalar(RAIO_BOLA + (RAIO_CALHA - RAIO_BOLA) * trajeto.a);
          girarQueda(trajeto.a);
        },
      }, 2.6);
      tl.to(trajeto, {
        b: 1, duration: 1.1, ease: 'none',
        onUpdate: () => {
          /* Desce acelerando e, depois do primeiro toque, perde velocidade rolando e quicando na bandeja. */
          const t = trajeto.b;
          const s = t < 0.55 ? 0.753 * (t / 0.55) ** 1.6 : 1 - 0.247 * ((1 - t) / 0.45) ** 4;
          m.caminho.getPointAt(s, bolaGl.position);
          if (t > 0.55) {
            const u = (t - 0.55) / 0.45;
            bolaGl.position.y += Math.abs(Math.sin(u * Math.PI * 2)) * 0.38 * (1 - u);
          }
          bolaGl.position.applyMatrix4(m.maquina.matrixWorld);
          bolaGl.quaternion.copy(rolagem(s));
        },
      }, 3);
      tl.call(() => {
        caiu = true;
        som.queda();
      }, undefined, 3.6);

      const inicio = new Vector3();
      tl.call(() => {
        inicio.copy(bolaGl.position);
      }, undefined, 4.11);
      tl.to(trajeto, {
        c: 1, duration: 0.8, ease: 'power2.inOut',
        onUpdate: () => {
          const t = trajeto.c;
          const fim = destino();
          bolaGl.position.lerpVectors(inicio, fim.p, t);
          bolaGl.position.y += Math.sin(t * Math.PI) * 0.5;
          const estica = gsap.parseEase('back.out(1.8)')(t);
          bolaGl.scale.setScalar(RAIO_CALHA + (fim.raio - RAIO_CALHA) * estica);
          bolaGl.quaternion.copy(camera.quaternion);
        },
      }, 4.12);
      pedir();
    });
  }

  function aoMudarVisibilidade() {
    if (document.hidden) {
      cancelAnimationFrame(quadro);
      quadro = 0;
      anterior = 0;
    } else {
      pedir();
    }
  }

  const observador = new ResizeObserver(ajustar);
  observador.observe(canvas);
  document.addEventListener('visibilitychange', aoMudarVisibilidade);
  pintarLampadas();
  assentar(240);
  ajustar();

  return {
    sincronizar,
    sortear,
    recolher,
    pular() {
      concluir(false);
    },
    movimentoReduzido(ativo) {
      reduzido = ativo;
      if (ativo) {
        concluir(false);
        confete.parar();
        pedir();
      }
    },
    desmontar() {
      concluir(false);
      desmontada = true;
      cancelAnimationFrame(quadro);
      observador.disconnect();
      document.removeEventListener('visibilitychange', aoMudarVisibilidade);
      for (const raiz of [m.maquina, m.revelada, confete.malha]) {
        raiz.traverse((o) => {
          if (!(o instanceof Mesh)) return;
          o.geometry.dispose();
          (o.material as Material).dispose();
          if ('isInstancedMesh' in o) (o as Mesh & { dispose(): void }).dispose();
        });
      }
      m.texturas.forEach((t) => t.dispose());
      ambiente.dispose();
      renderer.dispose();
    },
  };
}
