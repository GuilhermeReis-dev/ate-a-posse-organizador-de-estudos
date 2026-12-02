// Som e voz do Cronômetro Caveira.
import { lerMusica } from './musica';

let audio: AudioContext | null = null;
let alarme = 0;

export function prepararAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    audio = null;
  }
}

function tom(freq: number, inicio: number, dur: number, tipo: OscillatorType = 'square', vol = 0.18) {
  if (!audio) return;
  const t0 = audio.currentTime + inicio;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(audio.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

const PERIODO_S = 1.4;

/** A sirene: três tons serrilhados (~1 s). */
function sirene(offset = 0) {
  tom(880, offset, 0.3, 'sawtooth', 0.22);
  tom(587, offset + 0.35, 0.3, 'sawtooth', 0.22);
  tom(880, offset + 0.7, 0.3, 'sawtooth', 0.22);
}

/** Aviso de fim de bloco: duas rodadas da sirene (~2,4 s) — ou a música escolhida. */
export function tocarParte() {
  if (tocarMusica()) return;
  sirene(0);
  sirene(PERIODO_S);
}

/** Fim do tempo: sirene repetindo até "Calar a caveira" (no máximo 12 rodadas). */
export function tocarAlarme() {
  pararAlarme();
  if (tocarMusica()) return;
  let rodadas = 0;
  const tocar = () => {
    sirene();
    if (++rodadas >= 12) pararAlarme();
  };
  tocar();
  alarme = window.setInterval(tocar, PERIODO_S * 1000);
}

export function pararAlarme() {
  clearInterval(alarme);
  alarme = 0;
  pararMusica();
}

// ---------- música do fim do bloco (arquivo do próprio usuário) ----------
let musica: HTMLAudioElement | null = null;
let musicaUrl = '';

/** Carrega (de novo) a música guardada neste aparelho. */
export async function prepararMusica() {
  const m = await lerMusica();
  if (musicaUrl) URL.revokeObjectURL(musicaUrl);
  musicaUrl = m ? URL.createObjectURL(m.blob) : '';
}

function tocarMusica(): boolean {
  if (ajusteVoz.somFim !== 'musica' || !musicaUrl) return false;
  pararMusica();
  musica = new Audio(musicaUrl);
  musica.volume = 1;
  void musica.play().catch(() => sirene());
  return true;
}

function pararMusica() {
  const m = musica;
  musica = null;
  if (!m) return;
  // Some aos poucos (meio segundo) em vez de cortar seco.
  let v = m.volume;
  const t = window.setInterval(() => {
    v -= 0.1;
    if (v <= 0) { clearInterval(t); m.pause(); } else m.volume = v;
  }, 50);
}

/** Abaixa a música enquanto a voz fala. */
function abaixarMusica(sim: boolean) {
  if (musica) musica.volume = sim ? 0.25 : 1;
}

/** Voz escolhida em Ajustes (vazio = a padrão do aparelho), tom e velocidade. */
export interface AjusteVoz {
  nome?: string; tom?: number; velocidade?: number;
  /** Som no fim do bloco: sirene (padrão) ou a música escolhida pelo usuário. */
  somFim?: 'sirene' | 'musica';
}
let ajusteVoz: AjusteVoz = {};
export function configurarVoz(a: AjusteVoz) {
  ajusteVoz = a;
}

/** Vozes em português do aparelho/navegador (pt-BR primeiro). Grátis: vêm com o sistema. */
export function vozesPt(): Promise<SpeechSynthesisVoice[]> {
  if (!('speechSynthesis' in window)) return Promise.resolve([]);
  const filtrar = () => speechSynthesis.getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith('pt'))
    .sort((a, b) => Number(b.lang === 'pt-BR') - Number(a.lang === 'pt-BR') || a.name.localeCompare(b.name));
  const ja = filtrar();
  if (ja.length) return Promise.resolve(ja);
  // Algumas vozes só aparecem depois de um tempinho (Chrome/Edge carregam em segundo plano).
  return new Promise((ok) => {
    const fim = () => ok(filtrar());
    speechSynthesis.addEventListener('voiceschanged', fim, { once: true });
    setTimeout(fim, 1500);
  });
}

export function falar(texto: string, atrasoMs = 0) {
  setTimeout(() => falarSistema(texto), atrasoMs);
}

function falarSistema(texto: string) {
  if (!('speechSynthesis' in window)) return;
  {
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(texto);
      u.lang = 'pt-BR';
      const v = ajusteVoz.nome ? speechSynthesis.getVoices().find((x) => x.name === ajusteVoz.nome) : undefined;
      if (v) { u.voice = v; u.lang = v.lang; }
      u.rate = ajusteVoz.velocidade ?? 1.05;
      u.pitch = ajusteVoz.tom ?? 1;
      u.onstart = () => abaixarMusica(true);
      u.onend = () => abaixarMusica(false);
      speechSynthesis.speak(u);
    } catch {
      /* sem voz */
    }
  }
}
