// Entrada: login Google (os dados ficam na nuvem e aparecem no PC e no celular) e a primeira importação.

import { ReactNode, useState } from 'react';
import { useEstado } from '../dados/estado';
import { entrarComGoogle, firebaseConfigurado } from '../dados/firebase';

export function Portao({ children }: { children: ReactNode }) {
  const { estado, nuvem } = useEstado();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (nuvem.situacao === 'pronto' || nuvem.situacao === 'local') return <>{children}</>;
  if (nuvem.situacao === 'carregando') return <p className="vazio entrada-carregando">Carregando seus dados…</p>;

  if (nuvem.situacao === 'importar') {
    const noCiclo = new Set(estado.ciclo.slots.map((s) => s.materiaId)).size;
    return (
      <section className="painel entrada">
        <h2>Primeira vez na nuvem</h2>
        <p>Sua conta ainda não tem dados. Vou enviar o que está <strong>neste aparelho</strong>:</p>
        <ul className="resumo-import">
          <li><strong>{noCiclo}</strong> matérias no ciclo ({estado.materias.length} no catálogo)</li>
          <li><strong>{estado.registros.length}</strong> registros de questões</li>
          <li><strong>{estado.temas.length}</strong> temas da guerrilha · {estado.registrosGuerrilha.length} registros</li>
          <li><strong>{estado.sessoes.length}</strong> sessões de estudo · {estado.registrosAula?.length ?? 0} registros de aula</li>
        </ul>
        <p className="vazio">Depois disso, PC e celular mostram os mesmos dados.</p>
        {(erro || nuvem.erro) && <p className="aviso-baixa">{erro || nuvem.erro}</p>}
        <div className="controles">
          <button className="btn primario" disabled={ocupado}
            onClick={async () => { setOcupado(true); try { await nuvem.importar(); } catch (e) { setErro(String(e)); } finally { setOcupado(false); } }}>
            {ocupado ? 'Enviando…' : 'Enviar para a nuvem'}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="painel entrada">
      <h2>Entrar</h2>
      <p>Entre com a sua conta Google para guardar os dados na nuvem e ver o mesmo no PC e no celular.</p>
      {erro && <p className="aviso-baixa">{erro}</p>}
      <div className="controles">
        {firebaseConfigurado ? (
          <button className="btn primario" disabled={ocupado}
            onClick={async () => { setOcupado(true); setErro(null); try { await entrarComGoogle(); } catch (e) { setErro('Não deu para entrar: ' + String((e as Error).message ?? e)); } finally { setOcupado(false); } }}>
            Entrar com Google
          </button>
        ) : (
          <p className="vazio">Sincronização desligada: este app ainda não tem um Firebase configurado.</p>
        )}
        <button className="btn" onClick={nuvem.usarLocal}>Usar só neste aparelho</button>
      </div>
      <p className="vazio">
        <a href="./sobre.html" target="_blank" rel="noopener" style={{ display: 'inline-block', padding: '10px 0' }}>O que é e como funciona</a>
      </p>
    </section>
  );
}
