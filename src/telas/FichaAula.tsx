// Ficha da aula (abre em Matérias > Aulas; SPEC 5.3): tudo anotado uma vez, para o Hoje mostrar sem precisar abrir nada.

import { useState } from 'react';
import { useEstado } from '../dados/estado';
import { RECURSOS_OCULTOS } from '../recursosOcultos';
import { lerCadernoNotes, linkAbrirNotes } from '../motor/linkNotes';
import { Aula, Fonte, Materia } from '../motor/tipos';

export function FichaAula({ m, aula, onFechar }: { m: Materia; aula: Aula; onFechar: () => void }) {
  const { agir } = useEstado();
  const [rotulo, setRotulo] = useState(aula.rotulo);
  const [tema, setTema] = useState(aula.tema);
  const [temQuestoes, setTemQuestoes] = useState(aula.temQuestoes);
  const [fonteA, setFonteA] = useState<Fonte>(aula.fonteA);
  const [fonteRevisao, setFonteRevisao] = useState<Fonte>(aula.fonteRevisao);
  const [existe, setExiste] = useState(aula.caderno.existe);
  const [url, setUrl] = useState(aula.caderno.url ?? '');
  const [nome, setNome] = useState(aula.caderno.nome ?? '');
  const [outros, setOutros] = useState<{ url: string; nome?: string }[]>(aula.caderno.outros ?? []);
  const mudarOutro = (i: number, campo: 'url' | 'nome', v: string) =>
    setOutros((x) => x.map((o, j) => (j === i ? { ...o, [campo]: v } : o)));
  const [inc, setInc] = useState(aula.incidencia === null ? '' : String(aula.incidencia).replace('.', ','));
  const [laranja, setLaranja] = useState(aula.baixaPrioridade);
  const [obs, setObs] = useState(aula.obs ?? '');
  const [nomesTec, setNomesTec] = useState(aula.nomesTec ?? '');
  // Caderno no Notes: vem preenchido se a aula já foi ligada pelo "Mandar para o Ciclo".
  const [noNotes, setNoNotes] = useState(true);
  const [textoNotes, setTextoNotes] = useState(linkAbrirNotes(aula.notas?.cadernoId) ?? '');
  const idNotes = lerCadernoNotes(textoNotes);
  const notesValido = !noNotes || textoNotes.trim() === '' || idNotes !== null;
  const incidencia = inc.trim() === '' ? null : Number(inc.replace(',', '.'));
  const valido = rotulo.trim() !== '' && (incidencia === null || (incidencia >= 0 && incidencia <= 100)) && notesValido;
  // Nome padrão do caderno no TEC: "Aula X - [assunto] - incidência 0% - [Base]"
  const sugestao = `${aula.rotulo} - ${aula.tema} - incidência ${inc || '0'}% - ${m.nome}`;

  const salvar = () => {
    agir({
      tipo: 'editarAula', materiaId: m.id, aulaId: aula.id,
      campos: {
        rotulo, tema, temQuestoes, fonteA, fonteRevisao, incidencia, baixaPrioridade: laranja, obs: obs.trim() || undefined,
        nomesTec: nomesTec.trim() || undefined,
        // Mesmo caderno: mantém o título que veio do Notes. Caderno trocado: o título antigo não vale mais.
        notas: noNotes && idNotes
          ? { cadernoId: idNotes, titulo: idNotes === aula.notas?.cadernoId ? aula.notas?.titulo : undefined }
          : undefined,
        caderno: existe
          ? {
            existe: true, url: url || undefined, nome: nome || undefined,
            outros: outros.filter((o) => o.url.trim()).map((o) => ({ url: o.url.trim(), nome: o.nome?.trim() || undefined })),
          }
          : { existe: false },
      },
    });
    onFechar();
  };

  const Escolha = ({ valor, set }: { valor: Fonte; set: (f: Fonte) => void }) => (
    <div className="seg seg-cheio">
      <button className="seg-btn" aria-pressed={valor === 'pdf'} onClick={() => set('pdf')}>PDF</button>
      <button className="seg-btn" aria-pressed={valor === 'site'} onClick={() => set('site')}>Site</button>
    </div>
  );

  return (
    <div className="alerta" role="dialog" onClick={onFechar}>
      <div className="alerta-card form ficha largo" onClick={(e) => e.stopPropagation()}>
        <p className="rotulo">{m.nome} · ficha da aula</p>
        <h3>{aula.rotulo}{aula.curso ? ` (${aula.curso})` : ''} — {aula.tema}</h3>

        <label className="linha">Nome da aula
          <input type="text" value={rotulo} onChange={(e) => setRotulo(e.target.value)} placeholder="ex.: Aula 03" />
        </label>
        <label className="linha">Tema
          <input type="text" value={tema} onChange={(e) => setTema(e.target.value)} placeholder="assunto da aula" />
        </label>

        <label className="chave">
          <span>Tem questões<small>Desligado: as 4 células viram "não se aplica"</small></span>
          <input type="checkbox" role="switch" checked={temQuestoes} onChange={(e) => setTemQuestoes(e.target.checked)} />
        </label>

        {temQuestoes && (
          <>
            <p className="rotulo" style={{ marginTop: 12 }}>Onde fazer o grupo A</p>
            <Escolha valor={fonteA} set={setFonteA} />
            <p className="rotulo" style={{ marginTop: 10 }}>Onde fazer as revisões (B, C, D)</p>
            <Escolha valor={fonteRevisao} set={setFonteRevisao} />

            {RECURSOS_OCULTOS.tec && <><label className="chave">
              <span>Caderno no site (TEC)<small>Ligado: o cartão do Hoje abre o caderno direto</small></span>
              <input type="checkbox" role="switch" checked={existe} onChange={(e) => setExiste(e.target.checked)} />
            </label>
            {existe && (
              <>
                <label className="linha">Link do caderno
                  <input type="text" value={url} onChange={(e) => setUrl(e.target.value.trim())} placeholder="https://www.tecconcursos.com.br/..." />
                </label>
                <label className="linha">Nome do caderno
                  <input type="text" value={nome} onChange={(e) => setNome(e.target.value)} placeholder={sugestao} />
                </label>
                {!nome && <button className="btn pequeno" onClick={() => setNome(sugestao)}>Usar o nome padrão</button>}
                {outros.map((o, i) => (
                  <div key={i} className="caderno-extra">
                    <p className="rotulo">Caderno {i + 2}</p>
                    <label className="linha">Link
                      <input type="text" value={o.url} onChange={(e) => mudarOutro(i, 'url', e.target.value.trim())} placeholder="https://www.tecconcursos.com.br/..." />
                    </label>
                    <label className="linha">Nome (opcional)
                      <input type="text" value={o.nome ?? ''} onChange={(e) => mudarOutro(i, 'nome', e.target.value)} placeholder={`Caderno ${i + 2}`} />
                    </label>
                    <button className="btn pequeno" onClick={() => setOutros((x) => x.filter((_, j) => j !== i))}>Remover este caderno</button>
                  </div>
                ))}
                <div className="controles"><button className="btn" onClick={() => setOutros((x) => [...x, { url: '' }])}>+ Adicionar outro caderno</button></div>
              </>
            )}</>}
          </>
        )}

        {RECURSOS_OCULTOS.tec && (
          <label className="linha">Nomes no TEC
            <textarea rows={3} value={nomesTec} onChange={(e) => setNomesTec(e.target.value)} placeholder="Aqui vão os nomes que o TEC usa para esta aula (um por linha)" />
          </label>
        )}

        {RECURSOS_OCULTOS.notes && <label className="chave">
          <span>Tem no Notes<small>Ligado: o cartão do Hoje mostra "Abrir no Notes", ou "Pôr link" se ainda não tiver</small></span>
          <input type="checkbox" role="switch" checked={noNotes} onChange={(e) => setNoNotes(e.target.checked)} />
        </label>}
        {RECURSOS_OCULTOS.notes && noNotes && (
          <>
            <label className="linha">Link do caderno no Notes
              <input type="text" value={textoNotes} onChange={(e) => setTextoNotes(e.target.value)} placeholder="notesconcurseiro://abrir?caderno=..." />
            </label>
            {aula.notas?.titulo && idNotes === aula.notas.cadernoId && <p className="vazio">Caderno: {aula.notas.titulo}</p>}
            {textoNotes.trim() === '' && <p className="vazio">Cole aqui o link copiado no Notes. Ele também se preenche sozinho na primeira vez que você usa "Mandar para o Ciclo" nesta aula.</p>}
            {!notesValido && <p className="aviso-baixa">Este não parece um link de caderno do Notes.</p>}
          </>
        )}

        <div className="grid2">
          <label>Incidência (%)<input inputMode="decimal" value={inc} onChange={(e) => setInc(e.target.value.replace(/[^\d,.]/g, ''))} placeholder={aula.incidencia === null ? 'sem dado' : 'ex.: 7,41'} /></label>
        </div>
        {aula.incidenciaConjunto && <p className="vazio">Aulas juntas, com % só: {aula.incidenciaConjunto}.</p>}
        <label className="chave">
          <span>Baixa prioridade<small>Faixa laranja na aula (só cor)</small></span>
          <input type="checkbox" role="switch" checked={laranja} onChange={(e) => setLaranja(e.target.checked)} />
        </label>
        <label className="linha">Observação
          <input type="text" value={obs} onChange={(e) => setObs(e.target.value)} />
        </label>

        {rotulo.trim() === '' && <p className="aviso-baixa">A aula precisa de um nome.</p>}
        {rotulo.trim() !== '' && !valido && notesValido && <p className="aviso-baixa">A incidência precisa ser de 0 a 100.</p>}
        <div className="controles">
          <button className="btn primario" disabled={!valido} onClick={salvar}>Salvar</button>
          <button className="btn" onClick={onFechar}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}
