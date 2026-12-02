// Mudar a ordem das aulas da matéria (abre em Matérias > Aulas). Uma fila só: a Revisão lê a mesma.
// Só as aulas ainda não estudadas mudam de lugar (reordenarFuturo); as revisões futuras se recalculam sozinhas.

import { useState } from 'react';
import { useEstado } from '../dados/estado';
import { ItemFila, Materia } from '../motor/tipos';

export function ReordenarFila({ m, onFechar }: { m: Materia; onFechar: () => void }) {
  const { agir } = useEstado();
  const corte = Math.min(m.sessaoAtual, m.fila.length);
  const passado = m.fila.slice(0, corte);
  const [futuro, setFuturo] = useState<ItemFila[]>(m.fila.slice(corte));
  const nome = (it: ItemFila) => {
    if (it.tipo === 'fantasma') return { rot: '—', tema: 'sessão sem aula nova' };
    const a = m.aulas.find((x) => x.id === it.aulaId);
    return { rot: a ? `${a.rotulo}${a.curso ? ` (${a.curso})` : ''}` : it.aulaId, tema: a?.tema ?? '' };
  };
  const mover = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= futuro.length) return;
    const x = [...futuro];
    [x[i], x[j]] = [x[j], x[i]];
    setFuturo(x);
  };
  const mudou = futuro.some((it, i) => it !== m.fila[corte + i]);

  return (
    <div className="alerta" role="dialog" onClick={onFechar}>
      <div className="alerta-card form" onClick={(e) => e.stopPropagation()}>
        <p className="rotulo">{m.nome} · ordem das aulas</p>
        <h3>Mudar a ordem</h3>
        <p className="vazio">A Revisão segue esta mesma ordem. As {passado.length} primeiras sessões já foram estudadas e não mudam.</p>
        <ul className="lista-ordem">
          {futuro.map((it, i) => {
            const n = nome(it);
            return (
              <li key={`${i}-${it.tipo === 'aula' ? it.aulaId : 'f'}`}>
                <span className="item-troca-pos">{corte + i + 1}ª</span>
                <span className="ordem-nome">{n.rot}<small>{n.tema}</small></span>
                <button className="btn pequeno" disabled={i === 0} onClick={() => mover(i, -1)} aria-label={`Subir ${n.rot}`}>↑</button>
                <button className="btn pequeno" disabled={i === futuro.length - 1} onClick={() => mover(i, 1)} aria-label={`Descer ${n.rot}`}>↓</button>
              </li>
            );
          })}
        </ul>
        {futuro.length === 0 && <p className="vazio">Todas as aulas desta matéria já foram estudadas.</p>}
        <div className="controles">
          <button className="btn primario" disabled={!mudou} onClick={() => { agir({ tipo: 'reordenarFila', materiaId: m.id, futuro }); onFechar(); }}>Salvar ordem</button>
          <button className="btn" onClick={onFechar}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}
