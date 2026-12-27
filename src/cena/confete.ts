import { Color, DoubleSide, InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry, Vector3 } from 'three';

const TOTAL = 90;
const DURACAO = 1.6;
const CORES = ['#f43f5e', '#ec4899', '#a855f7', '#3b82f6', '#fcd34d', '#ffffff'];

export function criarConfete() {
  const malha = new InstancedMesh(new PlaneGeometry(1, 0.55), new MeshBasicMaterial({ side: DoubleSide, toneMapped: false }), TOTAL);
  malha.visible = false;
  malha.frustumCulled = false;
  const molde = new Object3D();
  const itens = Array.from({ length: TOTAL }, (_, i) => {
    malha.setColorAt(i, new Color(CORES[i % CORES.length]));
    return { p: new Vector3(), v: new Vector3(), giro: 0 };
  });
  let tempo = DURACAO;
  let escala = 1;

  return {
    malha,
    soltar(centro: Vector3, raio: number) {
      tempo = 0;
      escala = raio * 0.13;
      for (const c of itens) {
        const a = Math.random() * Math.PI * 2;
        const f = raio * (2.5 + Math.random() * 3);
        c.p.set(centro.x + Math.cos(a) * raio, centro.y + Math.sin(a) * raio, centro.z - 0.3);
        c.v.set(Math.cos(a) * f, Math.sin(a) * f + raio * 2, (Math.random() - 0.5) * raio);
        c.giro = Math.random() * 10;
      }
      malha.visible = true;
    },
    parar() {
      tempo = DURACAO;
      malha.visible = false;
    },
    /* Devolve true enquanto precisa redesenhar. */
    atualizar(dt: number) {
      if (!malha.visible) return false;
      tempo += dt;
      if (tempo >= DURACAO) {
        malha.visible = false;
        return true;
      }
      itens.forEach((c, i) => {
        c.v.y -= escala * 45 * dt;
        c.v.multiplyScalar(Math.exp(-dt * 2));
        c.p.addScaledVector(c.v, dt);
        molde.position.copy(c.p);
        molde.rotation.set(c.giro + tempo * 7, c.giro * 2 + tempo * 5, c.giro);
        molde.scale.setScalar(escala * Math.min(1, (DURACAO - tempo) * 2));
        molde.updateMatrix();
        malha.setMatrixAt(i, molde.matrix);
      });
      malha.instanceMatrix.needsUpdate = true;
      return true;
    },
  };
}
