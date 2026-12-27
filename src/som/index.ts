import type { Som } from '../contrato';

/* Sons gerados em WebAudio. Sem contexto (antes do primeiro gesto) ou desligado, nada toca. */
export function criarSom(): Som {
  let ctx: AudioContext | null = null;
  let mestre: GainNode | null = null;
  let barulho: AudioBuffer | null = null;
  let canalGiro: GainNode | null = null;
  let ligado = true;

  const pronto = () => ligado && ctx !== null && mestre !== null;

  function pararGiro() {
    canalGiro?.disconnect();
    canalGiro = null;
  }

  function tom(freq: number, quando: number, dur: number, vol: number, tipo: OscillatorType = 'sine', destino: AudioNode = mestre!) {
    const o = ctx!.createOscillator();
    const g = ctx!.createGain();
    const t = ctx!.currentTime + quando;
    o.type = tipo;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(destino);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function estalo(quando: number, freq: number, vol: number, destino: AudioNode) {
    const s = ctx!.createBufferSource();
    const f = ctx!.createBiquadFilter();
    const g = ctx!.createGain();
    s.buffer = barulho;
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 4;
    g.gain.value = vol;
    s.connect(f).connect(g).connect(destino);
    s.start(ctx!.currentTime + quando);
  }

  return {
    ligado(v) {
      ligado = v;
      if (!v) pararGiro();
      if (mestre) mestre.gain.value = v ? 0.35 : 0;
    },
    desbloquear() {
      try {
        if (!ctx) {
          ctx = new AudioContext();
          mestre = ctx.createGain();
          mestre.gain.value = ligado ? 0.35 : 0;
          mestre.connect(ctx.destination);
          barulho = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.03), ctx.sampleRate);
          const d = barulho.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
        }
        if (ctx.state === 'suspended') void ctx.resume();
      } catch {
        ctx = null;
        mestre = null;
      }
    },
    giro() {
      if (!pronto()) return;
      pararGiro();
      canalGiro = ctx!.createGain();
      canalGiro.connect(mestre!);
      /* Chocalho das bolas: estalos densos no meio e rareando na freada. */
      let t = 0;
      while (t < 2.7) {
        estalo(t, 900 + Math.random() * 2600, 0.25 + Math.random() * 0.45, canalGiro);
        const freada = t > 2 ? (t - 2) * 0.16 : 0;
        t += 0.022 + Math.random() * 0.035 + freada;
      }
    },
    queda() {
      pararGiro();
      if (!pronto()) return;
      [0, 0.17, 0.29].forEach((t, i) => {
        tom(240 - i * 20, t, 0.12, 0.5 / (i + 1), 'triangle');
        estalo(t, 1800, 0.6 / (i + 1), mestre!);
      });
    },
    numero() {
      pararGiro();
      if (!pronto()) return;
      [659.25, 830.61, 987.77, 1318.5].forEach((f, i) => tom(f, i * 0.07, 0.45, 0.28));
    },
    fim() {
      if (!pronto()) return;
      [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => tom(f, 0.5 + i * 0.14, 0.4, 0.22, 'triangle'));
    },
  };
}
