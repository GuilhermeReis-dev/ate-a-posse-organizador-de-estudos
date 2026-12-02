// Abinha "Caderno de erros" da Guerrilha (26/11/2026): mostra o caderno da matéria, lido da
// pasta escolhida pela pessoa no PC. Sempre lido de novo ao abrir. SPEC §5.5.
// 29/11/2026: cada frase mostra "anotei" e "li" e tem o botão "Li hoje" (grava no app e no fim da frase no .md;
// clicar de novo desmarca). No topo, o cronômetro da leitura do caderno inteiro e a média de tempo.

import { useCallback, useEffect, useState } from 'react';
import {
  Caderno, chaveDaFrase, ddmm, ErroCaderno, lerCaderno, marcarLidoNoMd, pastaDaMateria, resumoTempos, ultimoLido,
} from '../motor/cadernoErros';
import { diaLocal } from '../motor/analise';
import { novoId, useEstado } from '../dados/estado';
import {
  ARQUIVO_CADERNO, escolherPasta, esquecerPasta, gravarArquivoCaderno, lerArquivoCaderno, navegadorLePasta, Pasta,
  pastaGuardada, pedirEdicao, pedirPermissao, permissao, subpastas,
} from '../dados/pastaCaderno';

type Situacao =
  | { tipo: 'carregando' }
  | { tipo: 'sem-suporte' }
  | { tipo: 'sem-pasta' }
  | { tipo: 'pedir-permissao'; pasta: Pasta }
  | { tipo: 'sem-subpasta'; pasta: Pasta; procurados: string[]; existentes: string[] }
  | { tipo: 'sem-arquivo'; pasta: Pasta; subpasta: string }
  | { tipo: 'pronto'; pasta: Pasta; subpasta: string; caderno: Caderno }
  | { tipo: 'erro'; mensagem: string };

/** nomes = aba da Guerrilha e, depois, o nome da matéria (ex.: "Língua Portuguesa", "Português"). */
export function CadernoErros({ nomes }: { nomes: string[] }) {
  const [sit, setSit] = useState<Situacao>({ tipo: 'carregando' });
  const chave = nomes.join('|');

  const ler = useCallback(async (pasta: Pasta) => {
    const existentes = await subpastas(pasta);
    const sub = pastaDaMateria(existentes, nomes);
    if (!sub) return setSit({ tipo: 'sem-subpasta', pasta, procurados: [...new Set(nomes)], existentes });
    const texto = await lerArquivoCaderno(pasta, sub);
    if (texto === null) return setSit({ tipo: 'sem-arquivo', pasta, subpasta: sub });
    setSit({ tipo: 'pronto', pasta, subpasta: sub, caderno: lerCaderno(texto) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  const abrir = useCallback(async () => {
    if (!navegadorLePasta()) return setSit({ tipo: 'sem-suporte' });
    try {
      const pasta = await pastaGuardada();
      if (!pasta) return setSit({ tipo: 'sem-pasta' });
      if ((await permissao(pasta)) !== 'granted') return setSit({ tipo: 'pedir-permissao', pasta });
      await ler(pasta);
    } catch (e) {
      setSit({ tipo: 'erro', mensagem: String((e as Error)?.message ?? e) });
    }
  }, [ler]);

  useEffect(() => { setSit({ tipo: 'carregando' }); void abrir(); }, [abrir]);

  const escolher = async () => {
    try { await ler(await escolherPasta()); } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setSit({ tipo: 'erro', mensagem: String((e as Error)?.message ?? e) });
    }
  };
  const permitir = async (pasta: Pasta) => {
    try { if ((await pedirPermissao(pasta)) === 'granted') await ler(pasta); } catch (e) {
      setSit({ tipo: 'erro', mensagem: String((e as Error)?.message ?? e) });
    }
  };
  const trocar = async () => { await esquecerPasta(); await escolher(); };

  const botaoEscolher = <button className="btn primario" onClick={escolher}>Escolher a pasta dos cadernos</button>;

  return (
    <section className="painel caderno-erros">
      {sit.tipo === 'carregando' && <p className="vazio">Lendo o caderno…</p>}
      {sit.tipo === 'sem-suporte' && <p className="vazio">Este navegador não deixa ler pastas do PC. Abra o app no Chrome do PC.</p>}
      {sit.tipo === 'sem-pasta' && (
        <>
          <p className="vazio">O app ainda não sabe onde estão os cadernos. Escolha a pasta dos cadernos (o app só lê, não muda nada).</p>
          <div className="controles">{botaoEscolher}</div>
        </>
      )}
      {sit.tipo === 'pedir-permissao' && (
        <>
          <p className="vazio">O Chrome pede um clique para deixar o app ler a pasta <strong>{sit.pasta.name}</strong> de novo.</p>
          <div className="controles"><button className="btn primario" onClick={() => permitir(sit.pasta)}>Permitir ler a pasta</button></div>
        </>
      )}
      {sit.tipo === 'sem-subpasta' && (
        <>
          <p className="aviso-caderno">Não achei a pasta desta matéria dentro de <strong>{sit.pasta.name}</strong>. Procurei: <strong>{sit.procurados.join(' ou ')}</strong>.</p>
          <p className="vazio">Pastas que existem: {sit.existentes.length ? sit.existentes.join(', ') : 'nenhuma'}.</p>
          <div className="controles"><button className="btn" onClick={trocar}>Escolher outra pasta</button></div>
        </>
      )}
      {sit.tipo === 'sem-arquivo' && (
        <>
          <p className="aviso-caderno">A pasta <strong>{sit.subpasta}</strong> não tem o arquivo <strong>{ARQUIVO_CADERNO}</strong>.</p>
          <div className="controles"><button className="btn" onClick={() => ler(sit.pasta)}>Ler de novo</button></div>
        </>
      )}
      {sit.tipo === 'erro' && (
        <>
          <p className="aviso-caderno">Não consegui ler o caderno: {sit.mensagem}</p>
          <div className="controles">{botaoEscolher}</div>
        </>
      )}
      {sit.tipo === 'pronto' && (
        <MostrarCaderno
          caderno={sit.caderno} pasta={sit.pasta} subpasta={sit.subpasta}
          onLer={() => ler(sit.pasta)} onTrocar={trocar}
          onNovoTexto={(texto) => setSit({ ...sit, caderno: lerCaderno(texto) })}
        />
      )}
    </section>
  );
}

/** "Refazer #1000001." ou "(#1000001)" no fim da frase vira o link do TEC. */
function separarCodigo(texto: string): { texto: string; codigo: string | null; refazer: boolean } {
  const r = /\s*Refazer\s+#(\d+)\.?\s*$/i.exec(texto);
  if (r) return { texto: texto.slice(0, r.index).trim(), codigo: r[1], refazer: true };
  const c = /\s*\(#(\d+)\)\.?\s*$/.exec(texto);
  if (c) return { texto: texto.slice(0, c.index).trim(), codigo: c[1], refazer: false };
  return { texto, codigo: null, refazer: false };
}

/** "Marquei X: onde travei → regra": o que vem antes da 1ª seta e a regra, que fica em destaque. */
function separarSeta(texto: string): [string, string | null] {
  const i = texto.indexOf('→');
  if (i < 0) return [texto, null];
  return [texto.slice(0, i).trim(), texto.slice(i + 1).trim()];
}

/** "2026-11-30" → "30/11"; hoje → "hoje". */
const diaCurto = (dia: string, hoje: string) => (dia === hoje ? 'hoje' : ddmm(dia));

/** 290 → "4 min 50 s"; 50 → "50 s". */
function duracao(s: number): string {
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (!m) return `${r} s`;
  return r ? `${m} min ${r} s` : `${m} min`;
}

/** 133 → "02:13" (o relógio da leitura). */
const relogio = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

// Cronômetro da leitura: o começo fica neste aparelho, para sobreviver a trocar de aba ou recarregar.
const CHAVE_LEITURA = 'ciclo-estudos:caderno-leitura';
function inicioGuardado(pasta: string): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE_LEITURA) ?? 'null') as { pasta: string; inicio: string } | null;
    return v?.pasta === pasta ? v.inicio : null;
  } catch { return null; }
}
function guardarInicio(pasta: string, inicio: string | null) {
  try {
    if (inicio) localStorage.setItem(CHAVE_LEITURA, JSON.stringify({ pasta, inicio }));
    else localStorage.removeItem(CHAVE_LEITURA);
  } catch { /* sem armazenamento: o relógio só vale enquanto a tela estiver aberta */ }
}

interface PropsCaderno {
  caderno: Caderno; pasta: Pasta; subpasta: string;
  onLer: () => void; onTrocar: () => void; onNovoTexto: (texto: string) => void;
}

function MostrarCaderno({ caderno, pasta, subpasta, onLer, onTrocar, onNovoTexto }: PropsCaderno) {
  const { estado, agir } = useEstado();
  const [aviso, setAviso] = useState('');
  const [salvo, setSalvo] = useState('');
  const [gravando, setGravando] = useState('');
  const [inicio, setInicio] = useState<string | null>(() => inicioGuardado(subpasta));
  const [agora, setAgora] = useState(() => Date.now());
  const hoje = diaLocal(new Date().toISOString());
  const todas = caderno.assuntos.flatMap((a) => a.erros);
  const chaveApp = (e: ErroCaderno) => `${subpasta}|${chaveDaFrase(e.texto)}`;
  const ultimo = (e: ErroCaderno) => ultimoLido(e.lido, estado.leiturasCaderno?.[chaveApp(e)], hoje);
  const lidasHoje = todas.filter((e) => ultimo(e) === hoje).length;
  const resumo = resumoTempos(estado.temposCaderno ?? [], subpasta);

  useEffect(() => {
    if (!inicio) return;
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [inicio]);

  const comecar = () => {
    const i = new Date().toISOString();
    setInicio(i); setAgora(Date.now()); setSalvo(''); guardarInicio(subpasta, i);
  };
  const cancelar = () => { setInicio(null); guardarInicio(subpasta, null); };
  const terminar = () => {
    if (!inicio) return;
    const segundos = Math.round((Date.now() - new Date(inicio).getTime()) / 1000);
    cancelar();
    if (segundos < 5) return; // clique sem querer
    agir({
      tipo: 'salvarTempoCaderno',
      tempo: { id: novoId(), pasta: subpasta, dia: diaLocal(inicio), inicio, segundos, frases: todas.length },
    });
    setSalvo(`Leitura salva: ${duracao(segundos)}.`);
  };

  // Grava no .md o "(li dd/mm)" da frase (null = tira). O app já foi gravado antes; aqui é só o .md.
  const gravarMd = async (chave: string, valor: string | null) => {
    if (!(await pedirEdicao(pasta))) {
      setAviso('Guardei no app. O Chrome não deixou editar a pasta, então o .md ficou como estava.');
      return;
    }
    const texto = await lerArquivoCaderno(pasta, subpasta);
    const novo = texto === null ? null : marcarLidoNoMd(texto, chave, valor);
    if (novo === null) {
      setAviso('Guardei no app. Essa frase mudou no .md (ou o arquivo sumiu), então não escrevi nele. Aperte "Ler de novo".');
      return;
    }
    if (novo !== texto) await gravarArquivoCaderno(pasta, subpasta, novo);
    onNovoTexto(novo);
  };

  // "Li hoje" marca; clicar de novo no "✓ li hoje" desmarca (volta o dia de antes). Grava no app e no .md.
  const alternar = async (e: ErroCaderno) => {
    const chave = chaveDaFrase(e.texto);
    const marcada = ultimo(e) === hoje;
    setAviso('');
    setGravando(chave);
    const em = new Date().toISOString();
    let valorMd: string | null;
    if (marcada) {
      const antes = estado.leiturasCaderno?.[chaveApp(e)]?.antes ?? null;
      agir({ tipo: 'desmarcarFraseCaderno', chave: chaveApp(e), em });
      valorMd = antes ? ddmm(antes) : null;
    } else {
      agir({ tipo: 'lerFraseCaderno', chave: chaveApp(e), dia: hoje, antes: ultimo(e), em });
      valorMd = ddmm(hoje);
      // Era a última que faltava e o relógio está ligado: a leitura terminou.
      if (inicio && todas.every((x) => x === e || ultimo(x) === hoje)) terminar();
    }
    try {
      await gravarMd(chave, valorMd);
    } catch (err) {
      setAviso(`Guardei no app, mas não consegui gravar no .md: ${String((err as Error)?.message ?? err)}`);
    } finally {
      setGravando('');
    }
  };

  const correndo = inicio ? Math.max(0, Math.round((agora - new Date(inicio).getTime()) / 1000)) : 0;

  return (
    <>
      <div className="caderno-resumo">
        <span><b>{todas.length}</b> {todas.length === 1 ? 'frase' : 'frases'}</span>
        <span>lidas hoje: <b>{lidasHoje}</b> de {todas.length}</span>
        {caderno.lidoEm.length > 0 && <span>"Lido em" do arquivo: {caderno.lidoEm.join(', ')}</span>}
      </div>
      {todas.length > 0 && (
        <div className="caderno-tempo">
          <div className="caderno-tempo-texto">
            <span className="rotulo">Tempo para ler tudo</span>{' '}
            {resumo
              ? <>média <b>{duracao(resumo.media)}</b> ({resumo.quantas === 1 ? '1 leitura' : `últimas ${resumo.quantas}`}) · última {duracao(resumo.ultima)} · ~{duracao(resumo.porFrase)} por frase</>
              : 'ainda sem leitura cronometrada'}
          </div>
          {inicio ? (
            <div className="caderno-tempo-botoes">
              <span className="caderno-relogio">⏱ {relogio(correndo)}</span>
              <button className="btn pequeno primario" onClick={terminar}>Terminei</button>
              <button className="btn pequeno" onClick={cancelar}>Cancelar</button>
            </div>
          ) : (
            <div className="caderno-tempo-botoes">
              <button className="btn pequeno" onClick={comecar}>▶ Começar a leitura</button>
            </div>
          )}
          {salvo && <p className="caderno-salvo">{salvo}</p>}
        </div>
      )}
      {aviso && <p className="aviso-caderno">{aviso}</p>}
      {todas.length === 0 && <p className="vazio">Caderno vazio: nenhum erro anotado ainda.</p>}
      {caderno.assuntos.filter((a) => a.erros.length > 0).map((a) => (
        <div key={a.nome} className="caderno-assunto">
          <h4>{a.nome} <span className="caderno-conta">{a.erros.length}</span></h4>
          <ul className="caderno-lista">
            {a.erros.map((e, i) => {
              const { texto, codigo, refazer } = separarCodigo(e.texto);
              const [antes, regra] = separarSeta(texto);
              const li = ultimo(e);
              const chave = chaveDaFrase(e.texto);
              const lida = li === hoje;
              return (
                <li key={i} className={lida ? 'frase lida' : 'frase'}>
                  {(e.vezes > 1 || e.tipo) && (
                    <div className="frase-selos">
                      {e.vezes > 1 && <b className="caderno-vezes" title={`Errou este ponto ${e.vezes} vezes`}>{e.vezes}x</b>}
                      {e.tipo && <span className="frase-tipo">{e.tipo}</span>}
                    </div>
                  )}
                  <p className="frase-texto">
                    {regra === null ? antes : (
                      <>
                        <span className="frase-antes">{antes}</span>
                        <span className="frase-seta"> → </span>
                        <span className="frase-regra">{regra}</span>
                      </>
                    )}
                  </p>
                  <div className="frase-pe">
                    <span className="frase-datas">
                      anotei {e.data || 'sem data'} · li {li ? diaCurto(li, hoje) : 'nunca'}
                    </span>
                    {codigo && (
                      <a className="frase-tec" href={`https://www.tecconcursos.com.br/questoes/${codigo}`} target="_blank" rel="noreferrer">
                        {refazer ? 'Refazer' : 'TEC'} #{codigo} ↗
                      </a>
                    )}
                    <button
                      className={lida ? 'btn pequeno frase-li feita' : 'btn pequeno frase-li'}
                      disabled={gravando === chave}
                      title={lida ? 'Clique para desmarcar' : undefined}
                      onClick={() => void alternar(e)}
                    >
                      {gravando === chave ? 'Gravando…' : lida ? '✓ Li hoje' : 'Li hoje'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <div className="controles barra-acoes">
        <button className="btn" onClick={onLer}>Ler de novo</button>
        <button className="btn" onClick={onTrocar}>Trocar a pasta</button>
      </div>
    </>
  );
}
