// Etapa da aula sempre à vista: "Aula 08 · Leitura → Questões (A) → Revisões".
// Aparece no Hoje (também com o cronômetro aberto) e no topo do fim do bloco. A regra está em motor/etapa.ts.

import { Etapa, passoDaEtapa, textoEtapa } from '../motor/etapa';

const PASSOS = [
  { id: 'leitura', nome: 'Leitura' },
  { id: 'questoes', nome: 'Questões (A)' },
  { id: 'revisoes', nome: 'Revisões' },
] as const;

export function EtapaLinha({ etapa }: { etapa: Etapa }) {
  const atual = passoDaEtapa(etapa);
  if (!atual) return null;
  const iAtual = PASSOS.findIndex((p) => p.id === atual);
  const n = etapa.atrasadas.length;
  return (
    <div className="etapa-linha">
      <p className="etapa-topo">
        <span className="parei-rotulo">Etapa</span>
        {etapa.aula ? ` · ${etapa.aula.rotulo}${etapa.aula.curso ? ` (${etapa.aula.curso})` : ''}` : ''}
        {' · '}<strong>{textoEtapa(etapa)}</strong>
      </p>
      <ol className="etapa-passos">
        {PASSOS.map((p, i) => (
          <li
            key={p.id}
            className={i === iAtual ? 'atual' : i < iAtual && etapa.tipo !== 'soRevisoes' ? 'feito' : undefined}
            aria-current={i === iAtual ? 'step' : undefined}
          >
            {p.nome}
          </li>
        ))}
      </ol>
      {n > 0 && <p className="etapa-atrasadas">Antes: {n} {n === 1 ? 'revisão atrasada' : 'revisões atrasadas'} de aulas anteriores.</p>}
    </div>
  );
}
