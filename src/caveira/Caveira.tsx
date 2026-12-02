// A caveira do Cronômetro Caveira (SVG).
// Começa inteira, olhos verdes pulsando; a cada parte vencida racha mais, perde o brilho e o osso acinzenta.

import { CSSProperties } from 'react';
import { visualCaveira } from './plano';

const RING_R = 148;
const RING_C = 2 * Math.PI * RING_R;

const RACHADURAS = [
  'M108 7 L102 24 L111 37 L104 52 L108 66',
  'M162 30 L152 40 L158 52 L148 62 L151 70',
  'M15 84 L27 88 L24 98 L36 106',
  'M52 126 L47 138 L56 146 L50 158',
  'M146 124 L153 134 L146 144 L156 152',
  'M72 10 L80 22 L72 32 L80 44 L74 58',
  'M47 162 L58 168 L55 180 L64 188',
];

export interface CaveiraProps {
  /** Partes (blocos) já vencidas. */
  done: number;
  parts: number;
  /** 0 a 1: quanto do tempo total já passou (anel). */
  progresso: number;
  /** Fim de cada parte como fração do total (as barrinhas do anel). */
  marcas: number[];
  estado: 'idle' | 'running' | 'paused' | 'done';
  /** Muda de valor para fazer a caveira tremer (ex.: número da parte que acabou). */
  tremer?: number;
  tamanho?: number;
  /** 'leve' troca a caveira por um texto no meio do anel (ex.: "40%"). */
  tema?: 'leve' | 'caveira';
  centro?: string;
  centroSub?: string;
  /** Horas no dia: onde a meta cai, como fração do total (risco amarelo no anel). */
  marcaMeta?: number;
}

export function Caveira({ done, parts, progresso, marcas, estado, tremer, tamanho = 320, tema = 'caveira', centro, centroSub, marcaMeta }: CaveiraProps) {
  const v = visualCaveira(done, Math.max(parts, 1));
  const estilo = { '--life': v.life.toFixed(3), '--eye': v.eye, '--skull-bone': v.bone } as CSSProperties;
  return (
    <div className="cav-dial" data-state={estado} style={estilo}>
      <svg viewBox="0 0 320 320" width={tamanho} role="img" aria-label="Caveira cercada por um anel de progresso">
        <defs>
          <radialGradient id="eyeGlow">
            <stop className="glow-stop" offset="0" stopOpacity=".95" />
            <stop className="glow-stop" offset=".5" stopOpacity=".4" />
            <stop className="glow-stop" offset="1" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle className="ring-bg" cx="160" cy="160" r={RING_R} />
        <circle
          className="ring-fg"
          cx="160"
          cy="160"
          r={RING_R}
          transform="rotate(-90 160 160)"
          strokeDasharray={RING_C}
          strokeDashoffset={RING_C * (1 - Math.min(1, Math.max(0, progresso)))}
        />
        {marcas.length <= 60 &&
          marcas.map((f, k) => {
            const ang = f * 2 * Math.PI - Math.PI / 2;
            return (
              <line
                key={k}
                className="tick"
                x1={160 + Math.cos(ang) * 136}
                y1={160 + Math.sin(ang) * 136}
                x2={160 + Math.cos(ang) * 160}
                y2={160 + Math.sin(ang) * 160}
              />
            );
          })}
        {marcaMeta !== undefined && (() => {
          const ang = marcaMeta * 2 * Math.PI - Math.PI / 2;
          return <line className="tick tick-meta" x1={160 + Math.cos(ang) * 130} y1={160 + Math.sin(ang) * 130} x2={160 + Math.cos(ang) * 160} y2={160 + Math.sin(ang) * 160} />;
        })()}
        {tema === 'leve' ? (
          <>
            <text className="ring-texto" x="160" y="168" textAnchor="middle">{centro}</text>
            {centroSub && <text className="ring-sub" x="160" y="196" textAnchor="middle">{centroSub}</text>}
          </>
        ) : (
        <g transform="translate(80 72) scale(.8)">
          <g className="skull" key={tremer} data-shake={tremer ? '1' : undefined}>
            <path
              className="bone"
              d="M100 6 C50 6 14 42 14 92 C14 122 28 140 46 150 L46 176 C46 188 54 196 66 196 L134 196 C146 196 154 188 154 176 L154 150 C172 140 186 122 186 92 C186 42 150 6 100 6 Z"
            />
            {RACHADURAS.map((d, i) => (
              <path key={i} className={`crack${i < v.rachaduras ? ' on' : ''}`} pathLength={1} d={d} />
            ))}
            <g className="socket">
              <path d="M62 72 C40 72 34 98 44 114 C54 128 80 126 88 110 C96 94 86 72 62 72 Z" />
              <path d="M138 72 C160 72 166 98 156 114 C146 128 120 126 112 110 C104 94 114 72 138 72 Z" />
              <path d="M100 118 C93 131 88 141 94 146 L106 146 C112 141 107 131 100 118 Z" />
            </g>
            <circle className="eye-halo" cx="64" cy="98" r="24" fill="url(#eyeGlow)" />
            <circle className="eye-halo" cx="136" cy="98" r="24" fill="url(#eyeGlow)" />
            <circle className="eye" cx="64" cy="98" r="9" />
            <circle className="eye" cx="136" cy="98" r="9" />
            <path className="teeth" d="M60 166 H140 M60 166 V192 M80 166 V196 M100 166 V196 M120 166 V196 M140 166 V192" />
          </g>
        </g>
        )}
      </svg>
    </div>
  );
}
