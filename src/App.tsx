import { useEffect, useState } from 'react';
import { ProvedorEstado, useEstado } from './dados/estado';
import { Hoje } from './telas/Hoje';
import { Desempenho } from './telas/Desempenho';
import { Ajustes, Guerrilha, Materias } from './telas/Outras';
import { Historico } from './telas/Historico';
import { Revisao } from './telas/Revisao';
import { Portao } from './telas/Entrada';
import { LIMITE_AVISO, NOME_PARTE, usoDaNuvem } from './dados/nuvem';
import { useMemo } from 'react';
import { atrasoDaMateria } from './motor/atraso';
import { rotuloItem } from './motor/revisao';
import { NOME_APP_INICIO, NOME_APP_FIM } from './nomeApp';
import { Ajuda } from './telas/Ajuda';
import { useJanelasAcessiveis } from './telas/janelasAcessiveis';

const ABAS = [
  { id: 'hoje', nome: 'Hoje', Tela: Hoje },
  { id: 'materias', nome: 'Matérias', Tela: Materias },
  { id: 'revisao', nome: 'Revisão', Tela: Revisao },
  { id: 'guerrilha', nome: 'Guerrilha', Tela: Guerrilha },
  { id: 'historico', nome: 'Histórico', Tela: Historico },
  { id: 'desempenho', nome: 'Desempenho', Tela: Desempenho },
] as const;
// Ajustes não é aba (26/11/2026): abre pelo ícone de perfil no topo, numa janela por cima (JanelaPerfil).

export function App() {
  useJanelasAcessiveis();
  const [aba, setAba] = useState<(typeof ABAS)[number]['id']>('hoje');
  // Matéria que o fim do bloco pediu para abrir na Revisão ("Registrar alguma revisão? Sim").
  const [revisaoDe, setRevisaoDe] = useState<{ id: string; vez: number }>();
  const { Tela } = ABAS.find((a) => a.id === aba)!;
  return (
    <ProvedorEstado>
      <div className="app">
        <Topo />
        <AvisoEspaco />
        <AvisoNuvem />
        <AvisoAtraso />
        {/* O Hoje fica sempre montado (só escondido nas outras abas): o cronômetro não fecha nem zera ao trocar de aba. */}
        <main>
          <Portao>
            <div hidden={aba !== 'hoje'}>
              <Ajuda tela="hoje" />
              <Hoje irParaRevisao={(id) => { setRevisaoDe((x) => ({ id, vez: (x?.vez ?? 0) + 1 })); setAba('revisao'); }} chegouLink={() => setAba('hoje')} irParaMaterias={() => { setRevisaoDe(undefined); setAba('materias'); }} />
            </div>
            {aba !== 'hoje' && <Ajuda tela={aba} />}
            {aba === 'revisao' ? <Revisao key={revisaoDe?.vez} materiaInicial={revisaoDe?.id} /> : aba !== 'hoje' && <Tela />}
          </Portao>
        </main>
        <nav className="abas" aria-label="Telas">
          {ABAS.map((a) => (
            <button key={a.id} aria-current={a.id === aba ? 'page' : undefined} onClick={() => { setRevisaoDe(undefined); setAba(a.id); }}>{a.nome}</button>
          ))}
        </nav>
      </div>
    </ProvedorEstado>
  );
}

function Topo() {
  const { nuvem } = useEstado();
  // Só depois do login (ou "Usar só neste aparelho"), como as abas: antes disso o Portao mostra a entrada.
  const liberado = nuvem.situacao === 'pronto' || nuvem.situacao === 'local';
  const [perfilAberto, setPerfilAberto] = useState(false);
  return (
    <header className="topo">
      <h1>{NOME_APP_INICIO} <span>{NOME_APP_FIM}</span></h1>
      {liberado && <button className="perfil-btn" aria-label="Perfil e ajustes" title="Perfil e ajustes" onClick={() => setPerfilAberto(true)}>
        <IconePerfil />
      </button>}
      {liberado && perfilAberto && <JanelaPerfil fechar={() => setPerfilAberto(false)} />}
    </header>
  );
}

/** Boneco genérico de "sem foto" (círculo com silhueta). Cores por variável do tema: --perfil-fundo e --perfil-boneco. */
function IconePerfil() {
  return (
    <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
      <circle cx="20" cy="20" r="20" fill="var(--perfil-fundo)" />
      <clipPath id="perfil-circulo"><circle cx="20" cy="20" r="20" /></clipPath>
      <g fill="var(--perfil-boneco)" clipPath="url(#perfil-circulo)">
        <circle cx="20" cy="15.5" r="7" />
        <ellipse cx="20" cy="36" rx="13" ry="10.5" />
      </g>
    </svg>
  );
}

/** Janela do perfil: cobre quase a tela toda e mostra os Ajustes inteiros. Fecha no X ou na tecla Esc. */
function JanelaPerfil({ fechar }: { fechar: () => void }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      // Esc fecha só se não houver outra janela (.alerta) aberta por cima, vinda dos próprios Ajustes.
      if (e.key === 'Escape' && !document.querySelector('.alerta')) fechar();
    };
    window.addEventListener('keydown', tecla);
    const corpo = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', tecla); document.body.style.overflow = corpo; };
  }, [fechar]);
  return (
    <div className="janela-perfil" role="dialog" aria-modal="true" aria-label="Perfil" onClick={(e) => { if (e.target === e.currentTarget) fechar(); }}>
      <div className="janela-perfil-card">
        <button className="janela-perfil-x" aria-label="Fechar" title="Fechar (Esc)" onClick={fechar}>×</button>
        <Ajuda tela="ajustes" />
        <Ajustes />
      </div>
    </div>
  );
}

/**
 * Com login, enquanto a nuvem não responde, a tela mostra o que estava guardado neste aparelho (pode ser velho).
 * O aviso só aparece depois de 6 segundos, para não piscar em toda abertura.
 */
function AvisoNuvem() {
  const { nuvem } = useEstado();
  const esperando = !!nuvem.usuario && nuvem.situacao === 'pronto' && !nuvem.confirmada;
  const [mostrar, setMostrar] = useState(false);
  useEffect(() => {
    if (!esperando) { setMostrar(false); return; }
    const t = window.setTimeout(() => setMostrar(true), 6000);
    return () => clearTimeout(t);
  }, [esperando]);
  if (!esperando || !mostrar) return null;
  return (
    <p className="aviso-topo" role="status">
      Sem resposta da nuvem ainda: você está vendo o que estava guardado neste aparelho, que pode estar desatualizado.
      Dá para usar normalmente; quando a internet voltar, o app confere com a nuvem.
    </p>
  );
}

const CHAVE_ATRASO = 'ciclo-estudos:atraso-ignorado';
const lerIgnorados = (): string[] => {
  try { return JSON.parse(localStorage.getItem(CHAVE_ATRASO) ?? '[]') as string[]; } catch { return []; }
};

/**
 * Matéria numa sessão anterior à que os dados mostram.
 * O app só avisa e mostra a prova. Quem decide é ele: "Recolocar" ou "Deixar como está" (guardado neste aparelho).
 */
function AvisoAtraso() {
  const { estado, agir, nuvem } = useEstado();
  const [ignorados, setIgnorados] = useState(lerIgnorados);
  const atrasos = useMemo(
    () => estado.materias.flatMap((m) => {
      if (m.arquivada) return [];
      const a = atrasoDaMateria(m, estado.registros, estado.registrosAula ?? [], estado.aberturas ?? []);
      return a ? [{ ...a, nome: m.nome, agora: m.sessaoAtual > m.fila.length ? 'só revisões' : rotuloItem(m, m.fila[m.sessaoAtual - 1] ?? null) || 'o começo' }] : [];
    }),
    [estado.materias, estado.registros, estado.registrosAula, estado.aberturas],
  );
  // Só com os dados de verdade na tela: nunca em cima do que estava guardado no aparelho.
  if (nuvem.situacao !== 'local' && !(nuvem.situacao === 'pronto' && nuvem.confirmada)) return null;
  const visiveis = atrasos.filter((a) => !ignorados.includes(`${a.materiaId}:${a.sessaoCerta}`));
  if (!visiveis.length) return null;
  const ignorar = (chave: string) => {
    const novo = [...ignorados, chave];
    setIgnorados(novo);
    try { localStorage.setItem(CHAVE_ATRASO, JSON.stringify(novo)); } catch { /* sem armazenamento */ }
  };
  return (
    <div className="aviso-topo aviso-atraso" role="alert">
      {visiveis.map((a) => (
        <div key={a.materiaId}>
          <p>
            <strong>{a.nome} parece ter voltado.</strong> O app está em {a.agora}, mas {a.motivo}.
          </p>
          <div className="controles">
            <button
              className="btn primario pequeno"
              onClick={() => {
                if (window.confirm(`Recolocar ${a.nome} em ${a.rotulo}? As questões e o tempo não mudam.`)) agir({ tipo: 'recolocarSessao', materiaId: a.materiaId });
              }}
            >
              Recolocar em {a.rotulo}
            </button>
            <button className="btn pequeno" onClick={() => ignorar(`${a.materiaId}:${a.sessaoCerta}`)}>Deixar como está</button>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Aviso no topo quando alguma parte dos dados passa de 80% do limite da nuvem (antes de virar problema). */
function AvisoEspaco() {
  const { estado } = useEstado();
  const maior = useMemo(() => usoDaNuvem(estado as unknown as Record<string, unknown>)[0], [estado]);
  if (!maior || maior.uso < LIMITE_AVISO) return null;
  return (
    <p className="aviso-topo" role="alert">
      Atenção: "{NOME_PARTE[maior.parte]}" já usa {Math.round(maior.uso * 100)}% do espaço da nuvem.
      Nada foi perdido. Baixe uma cópia de segurança e peça para dividir essa parte (ícone do perfil, no topo &gt; Ajustes &gt; Espaço na nuvem).
    </p>
  );
}
