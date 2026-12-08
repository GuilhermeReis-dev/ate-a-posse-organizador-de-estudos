// Aulas da matéria: a lista na ordem da fila, a ficha de cada aula, colar aulas novas, juntar, tirar e mudar a ordem.
// Abre em Matérias > tocar na matéria. Saiu da aba Revisão em 11/11/2026: lá ficam só as questões.

import { useState } from 'react';
import { aulaJaUsada, useEstado } from '../dados/estado';
import { Aula, Materia } from '../motor/tipos';
import { FichaAula } from './FichaAula';
import { ReordenarFila } from './ReordenarFila';

export function AulasMateria({ m, onFechar }: { m: Materia; onFechar: () => void }) {
  const { estado, agir } = useEstado();
  const [ficha, setFicha] = useState<string | null>(null);
  const [ordem, setOrdem] = useState(false);
  const [texto, setTexto] = useState('');
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [tirando, setTirando] = useState<string | null>(null);
  const aulaFicha = m.aulas.find((a) => a.id === ficha);
  if (aulaFicha) return <FichaAula m={m} aula={aulaFicha} onFechar={() => setFicha(null)} />;
  if (ordem) return <ReordenarFila m={m} onFechar={() => setOrdem(false)} />;

  // Na ordem de estudo (a fila); depois, as aulas do catálogo que estão fora da fila (as tiradas ficam escondidas).
  const naFila = new Set<string>();
  const linhas: { pos: string; aula: Aula | null }[] = m.fila.map((it, i) => {
    if (it.tipo === 'fantasma') return { pos: `${i + 1}ª`, aula: null };
    naFila.add(it.aulaId);
    return { pos: `${i + 1}ª`, aula: m.aulas.find((a) => a.id === it.aulaId) ?? null };
  });
  for (const a of m.aulas) if (!naFila.has(a.id) && !a.apagado) linhas.push({ pos: '·', aula: a });
  // Só dá para juntar ou tirar aula ainda não aberta e sem registro (a mesma regra do estado).
  const livre = (a: Aula) => !a.apagado && !aulaJaUsada(estado, m, a.id);
  const marcadasValidas = marcadas.filter((id) => m.aulas.some((a) => a.id === id && livre(a)));
  const linhasColadas = texto.split('\n').map((l) => l.trim()).filter(Boolean);
  const alternar = (id: string) => setMarcadas((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));

  return (
    <div className="alerta" role="dialog" onClick={onFechar}>
      <div className="alerta-card form largo" onClick={(e) => e.stopPropagation()}>
        <p className="rotulo">{m.nome} · aulas</p>
        <h3>Aulas na ordem de estudo</h3>
        {m.modo !== 'guerrilha' && (
          <>
            <label className="linha">Cole as aulas, uma por linha
              <textarea rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={'Aula 01 - Primeiro tema\nAula 02 - Segundo tema'} />
            </label>
            <div className="controles">
              <button className="btn primario" disabled={linhasColadas.length === 0}
                onClick={() => { agir({ tipo: 'adicionarAulas', materiaId: m.id, linhas: linhasColadas }); setTexto(''); }}>
                Adicionar{linhasColadas.length > 0 ? ` (${linhasColadas.length})` : ''}
              </button>
            </div>
            <p className="vazio">As aulas novas entram no fim da fila. Use "Aula 01 - Tema": o que vem antes do " - " é o nome da aula e o resto é o tema.</p>
          </>
        )}
        {m.modo === 'guerrilha' && (
          <p className="vazio">Matéria em Guerrilha: ela usa assuntos, não aulas. Para adicionar, feche esta janela, abra a aba Guerrilha e toque em "+ Adicionar assunto".</p>
        )}
        {m.modo !== 'guerrilha' && linhas.length === 0 && <p className="vazio">Nenhuma aula ainda. Cole a lista acima para começar.</p>}
        {linhas.length > 0 && <p className="vazio">Toque em Ficha para ver ou mudar PDF/site, incidência e a faixa laranja. Para juntar aulas, marque 2 ou mais que ainda não foram abertas.</p>}
        <ul className="lista-ordem">
          {linhas.map((l, i) => (
            <li key={l.aula?.id ?? `f-${i}`} className={l.aula?.baixaPrioridade ? 'laranja' : ''}>
              <span className="item-troca-pos">{l.pos}</span>
              {l.aula ? (
                <>
                  {livre(l.aula) && (
                    <input type="checkbox" checked={marcadas.includes(l.aula.id)} onChange={() => alternar(l.aula!.id)} aria-label={`Marcar ${l.aula.rotulo}`} />
                  )}
                  <span className="ordem-nome">
                    {l.aula.rotulo}{l.aula.curso ? ` (${l.aula.curso})` : ''}{i + 1 === m.sessaoAtual && m.modo !== 'guerrilha' ? ' · sessão atual' : ''}
                    <small>{l.aula.incidencia === null ? 'sem dado · ' : `${l.aula.incidencia.toLocaleString('pt-BR')}% · `}{l.aula.tema}</small>
                  </span>
                  <button className="btn pequeno btn-destaque" onClick={() => setFicha(l.aula!.id)} aria-label={`Ficha da ${l.aula.rotulo}`}>Ficha</button>
                  {livre(l.aula) && (tirando === l.aula.id ? (
                    <>
                      <button className="btn pequeno primario" onClick={() => { agir({ tipo: 'tirarAula', materiaId: m.id, aulaId: l.aula!.id }); setTirando(null); }}>Tirar mesmo</button>
                      <button className="btn pequeno" onClick={() => setTirando(null)}>Não</button>
                    </>
                  ) : (
                    <button className="btn pequeno" onClick={() => setTirando(l.aula!.id)} aria-label={`Tirar ${l.aula.rotulo}`}>Tirar</button>
                  ))}
                </>
              ) : (
                <span className="ordem-nome">—<small>sessão sem aula nova</small></span>
              )}
            </li>
          ))}
        </ul>
        {tirando && <p className="aviso-baixa">Tirar a aula a esconde da fila. Só dá para tirar aulas que ainda não foram abertas.</p>}
        <div className="controles">
          {linhas.length > 0 && <>
            <button className="btn" disabled={marcadasValidas.length < 2}
              onClick={() => { agir({ tipo: 'juntarAulas', materiaId: m.id, aulaIds: marcadasValidas }); setMarcadas([]); }}>
              Juntar{marcadasValidas.length >= 2 ? ` (${marcadasValidas.length})` : ''}
            </button>
            <button className="btn" onClick={() => setOrdem(true)}>Mudar ordem das aulas</button>
          </>}
          <button className="btn" onClick={onFechar}>Fechar</button>
        </div>
      </div>
    </div>
  );
}
