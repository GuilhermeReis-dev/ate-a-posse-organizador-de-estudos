// Desempenho (26/11/2026): junta as antigas abas Gráficos e Prioridades numa aba só, com duas abinhas no topo.
// Nenhuma conta mudou: cada abinha mostra a tela de antes (Graficos.tsx e Prioridades.tsx).

import { useState } from 'react';
import { Graficos } from './Graficos';
import { Prioridades } from './Prioridades';
import { RECURSOS_OCULTOS } from '../recursosOcultos';

export function Desempenho() {
  const [parte, setParte] = useState<'graficos' | 'prioridades'>('graficos');
  if (!RECURSOS_OCULTOS.prioridades) return <div className="desempenho"><Graficos /></div>;
  return (
    <div className="desempenho">
      <div className="seg desempenho-abas" role="tablist" aria-label="Desempenho">
        {([['graficos', 'Gráficos'], ['prioridades', 'Prioridades']] as const).map(([v, n]) => (
          <button key={v} className="seg-btn" role="tab" aria-pressed={parte === v} aria-selected={parte === v} onClick={() => setParte(v)}>{n}</button>
        ))}
      </div>
      {parte === 'graficos' ? <Graficos /> : <Prioridades />}
    </div>
  );
}
