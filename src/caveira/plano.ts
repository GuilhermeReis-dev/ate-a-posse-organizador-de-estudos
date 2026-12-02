// Conta do Cronômetro Caveira.
// Um plano é só a lista de durações (s); os avisos caem no fim de cada uma.

export type TipoBloco = 'leitura' | 'revisao';

export interface Plano {
  durations: number[]; // segundos de cada bloco
  marks: number[]; // ms acumulados do fim de cada bloco
  parts: number;
  totalSec: number;
  totalMs: number;
  hours: boolean;
}

export function makePlan(durations: number[]): Plano {
  let acc = 0;
  const marks = durations.map((sec) => (acc += sec) * 1000);
  return { durations, marks, parts: durations.length, totalSec: acc, totalMs: acc * 1000, hours: acc >= 3600 };
}

/** Modo simples do app antigo: aviso a cada `stepSec`; a última parte pode ser menor. */
export function simplePlan(totalSec: number, stepSec: number): Plano {
  const parts = Math.ceil(totalSec / stepSec);
  return makePlan(Array.from({ length: parts }, (_, k) => Math.min(stepSec, totalSec - k * stepSec)));
}

const pad = (n: number) => String(n).padStart(2, '0');

export function fmtClock(sec: number, hours: boolean): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return hours ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** 4200 -> "1h10", 2700 -> "45 min". */
export function fmtDur(sec: number): string {
  sec = Math.round(sec); // bloco encerrado antes pode vir com fração de segundo
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h) return `${h}h${pad(m)}${s ? ` ${s}s` : ''}`;
  if (m) return s ? `${m} min ${s} s` : `${m} min`;
  return `${s} s`;
}

/** 4200 -> "1 hora e 10 minutos" (para a voz). */
export function spokenDur(sec: number): string {
  if (sec < 60) return `${sec} segundos`;
  const m = Math.round(sec / 60);
  const h = Math.floor(m / 60);
  const r = m % 60;
  return [h ? `${h} ${h === 1 ? 'hora' : 'horas'}` : '', r ? `${r} ${r === 1 ? 'minuto' : 'minutos'}` : '']
    .filter(Boolean)
    .join(' e ');
}

/** Quantos blocos já terminaram com `elapsedMs` corridos. */
export function partesVencidas(plano: Plano, elapsedMs: number): number {
  let k = 0;
  while (k < plano.parts && elapsedMs >= plano.marks[k]) k++;
  return k;
}

/** Visual da caveira: vida (1 = inteira, 0 = morta), cor do osso e quantas das 7 rachaduras aparecem. */
export function visualCaveira(done: number, parts: number, totalRachaduras = 7) {
  const BONE = [236, 228, 208];
  const BONE_DEAD = [160, 154, 140];
  const life = parts > 0 ? 1 - done / parts : 1;
  const bone = BONE.map((c, i) => Math.round(c + (BONE_DEAD[i] - c) * (1 - life)));
  const eye = `hsl(105 ${Math.round(30 + 70 * life)}% ${Math.round(8 + 50 * life)}%)`;
  let rachaduras = 0;
  for (let i = 0; i < totalRachaduras; i++) if (done * totalRachaduras >= (i + 1) * parts) rachaduras++;
  return { life, bone: `rgb(${bone.join(', ')})`, eye, rachaduras };
}
