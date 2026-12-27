import {
  BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, CurvePath, CylinderGeometry, DoubleSide, InstancedBufferAttribute, InstancedMesh,
  Group, LineCurve3, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, QuadraticBezierCurve3, Quaternion, SphereGeometry,
  Texture, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RAIO_BOLA, RAIO_GLOBO } from './fisica';
import { COLUNAS, LINHAS, atlasBolas, texturaAurora, texturaRevelada, texturaSombra } from './texturas';

export const LAMPADAS = 14;

const CIMA = new Vector3(0, 1, 0);

/* Cilindro entre dois pontos. */
function barra(a: Vector3, b: Vector3, r: number) {
  const d = b.clone().sub(a);
  const g = new CylinderGeometry(r, r, d.length(), 12);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(CIMA, d.clone().normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

function unir(partes: BufferGeometry[]) {
  const g = mergeGeometries(partes)!;
  partes.forEach((p) => p.dispose());
  return g;
}

export function criarModelo() {
  const texturas: Texture[] = [];
  const guardar = <T extends Texture>(t: T) => (texturas.push(t), t);

  const ouro = new MeshStandardMaterial({ color: '#ffcb52', metalness: 1, roughness: 0.24 });
  const laca = new MeshPhysicalMaterial({ color: '#2b1b52', metalness: 0.35, roughness: 0.3, clearcoat: 1 });
  const maquina = new Group();

  /* Globo de grade: meridianos em volta do eixo X e anéis paralelos. */
  const R = RAIO_GLOBO;
  const aneis: BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) aneis.push(new TorusGeometry(R, 0.022, 6, 72).rotateX((i * Math.PI) / 8));
  for (const x of [-1.45, -0.6, 0.6, 1.45]) {
    aneis.push(new TorusGeometry(Math.sqrt(R * R - x * x), 0.022, 6, 64).rotateY(Math.PI / 2).translate(x, 0, 0));
  }
  aneis.push(new TorusGeometry(R, 0.055, 8, 80).rotateY(Math.PI / 2));
  for (const s of [-1, 1]) aneis.push(new CylinderGeometry(0.3, 0.3, 0.12, 24).rotateZ(Math.PI / 2).translate(s * R, 0, 0));
  const gaiola = new Mesh(unir(aneis), ouro);
  maquina.add(gaiola);

  /* Suporte, calha e bandeja. */
  const fixas: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const topo = new Vector3(s * 2.3, 0, 0);
    fixas.push(barra(new Vector3(s * 2.45, -2.75, 0.8), topo, 0.09));
    fixas.push(barra(new Vector3(s * 2.45, -2.75, -0.8), topo, 0.09));
    fixas.push(barra(new Vector3(s * R, 0, 0), new Vector3(s * 2.42, 0, 0), 0.08));
    fixas.push(new SphereGeometry(0.19, 16, 12).translate(topo.x, 0, 0));
  }
  const caminho = new CatmullRomCurve3([
    new Vector3(0, -2.02, 0.05), new Vector3(0, -2.16, 0.55), new Vector3(0, -2.34, 1.05), new Vector3(0, -2.36, 1.6),
  ]);
  for (const s of [-1, 1]) {
    const trilho = new CatmullRomCurve3(caminho.points.map((p) => p.clone().add(new Vector3(s * 0.2, -0.22, 0))));
    fixas.push(new TubeGeometry(trilho, 30, 0.04, 8));
  }
  fixas.push(new TorusGeometry(0.46, 0.06, 10, 40).rotateX(Math.PI / 2).translate(0, -2.62, 1.62));
  maquina.add(new Mesh(unir(fixas), ouro));

  const base = new Mesh(new RoundedBoxGeometry(5.7, 0.55, 2.4, 4, 0.16), laca);
  base.position.y = -2.98;
  maquina.add(base);
  const prato = new Mesh(new CircleGeometry(0.46, 40).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: '#5b2a86', roughness: 0.4, side: DoubleSide }));
  prato.position.set(0, -2.63, 1.62);
  maquina.add(prato);

  const faixa = new Mesh(new PlaneGeometry(5.2, 0.07), new MeshBasicMaterial({ map: guardar(texturaAurora()), toneMapped: false }));
  faixa.position.set(0, -3.14, 1.205);
  maquina.add(faixa);

  const lampadas = new InstancedMesh(new SphereGeometry(0.07, 10, 8), new MeshBasicMaterial({ toneMapped: false }), LAMPADAS);
  const molde = new Object3D();
  for (let i = 0; i < LAMPADAS; i++) {
    molde.position.set(-2.45 + (i * 4.9) / (LAMPADAS - 1), -2.93, 1.21);
    molde.updateMatrix();
    lampadas.setMatrixAt(i, molde.matrix);
    lampadas.setColorAt(i, new Color('#ffe29a'));
  }
  maquina.add(lampadas);

  /* Manivela, presa ao eixo. */
  const manivela = new Group();
  manivela.position.x = 2.55;
  /* Tubo único com a quina arredondada: dois cilindros encostados deixavam um degrau no cotovelo. */
  const braco = new CurvePath<Vector3>();
  const antes = new Vector3(-0.04, 0, 0);
  const depois = new Vector3(0.12, -0.16, 0);
  braco.add(new LineCurve3(new Vector3(-0.2, 0, 0), antes));
  braco.add(new QuadraticBezierCurve3(antes, new Vector3(0.12, 0, 0), depois));
  braco.add(new LineCurve3(depois, new Vector3(0.12, -0.7, 0)));
  manivela.add(new Mesh(unir([
    new TubeGeometry(braco, 48, 0.08, 16),
    new SphereGeometry(0.08, 16, 12).translate(0.12, -0.7, 0),
  ]), ouro));
  const punho = new Mesh(
    new CylinderGeometry(0.13, 0.13, 0.42, 20).rotateZ(Math.PI / 2),
    new MeshPhysicalMaterial({ color: '#e11d48', roughness: 0.25, clearcoat: 1 }),
  );
  punho.position.set(0.34, -0.7, 0);
  manivela.add(punho);
  maquina.add(manivela);

  const sombra = new Mesh(
    new PlaneGeometry(8.4, 4.4).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map: guardar(texturaSombra()), transparent: true, depthWrite: false }),
  );
  sombra.position.y = -3.28;
  maquina.add(sombra);

  /* 75 bolas em uma chamada: cada instância aponta para a sua célula do atlas. */
  const geoBolas = new SphereGeometry(RAIO_BOLA, 22, 16);
  const celulas = new Float32Array(75 * 2);
  for (let i = 0; i < 75; i++) celulas.set([(i % COLUNAS) / COLUNAS, 1 - (Math.floor(i / COLUNAS) + 1) / LINHAS], i * 2);
  geoBolas.setAttribute('celula', new InstancedBufferAttribute(celulas, 2));
  const matBolas = new MeshStandardMaterial({ map: guardar(atlasBolas()), roughness: 0.2, metalness: 0.05 });
  matBolas.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 celula;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = uv * vec2(${1 / COLUNAS}, ${1 / LINHAS}) + celula;`);
  };
  const bolas = new InstancedMesh(geoBolas, matBolas, 75);
  bolas.frustumCulled = false;
  maquina.add(bolas);

  /* Bola revelada (raio 1): o disco é uma calota com projeção plana, sempre virada para +Z. */
  const desenho = texturaRevelada();
  guardar(desenho.textura);
  const corpoMat = new MeshPhysicalMaterial({ roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true });
  const discoMat = new MeshBasicMaterial({ map: desenho.textura, toneMapped: false, transparent: true });
  const abertura = 0.78;
  const calota = new SphereGeometry(1.004, 48, 16, 0, Math.PI * 2, 0, Math.asin(abertura)).rotateX(Math.PI / 2);
  const pos = calota.getAttribute('position');
  const uv = calota.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / (2 * abertura), 0.5 + pos.getY(i) / (2 * abertura));
  const revelada = new Group();
  revelada.add(new Mesh(new SphereGeometry(1, 48, 32), corpoMat), new Mesh(calota, discoMat));
  revelada.visible = false;

  return { maquina, gaiola, manivela, lampadas, bolas, revelada, corpoMat, discoMat, desenho, caminho, texturas };
}
