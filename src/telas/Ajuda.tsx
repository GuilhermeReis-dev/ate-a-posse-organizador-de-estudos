// Ajuda do app: o botão "i" de cada tela e os Primeiros passos. Os textos ficam em textosAjuda.ts.

import { useId, useState } from 'react';
import { AJUDA_DA_TELA, PRIMEIROS_PASSOS, TelaComAjuda } from './textosAjuda';

/** Botão pequeno "i" que abre e fecha a explicação de como usar a tela. */
export function Ajuda({ tela }: { tela: TelaComAjuda }) {
  const [aberta, setAberta] = useState(false);
  const id = useId();
  const { titulo, passos } = AJUDA_DA_TELA[tela];
  return (
    <div className="ajuda">
      <button
        type="button"
        className="ajuda-btn"
        aria-label={`Ajuda: ${titulo}`}
        title="Como usar esta tela"
        aria-expanded={aberta}
        aria-controls={id}
        onClick={() => setAberta(!aberta)}
      >i</button>
      {aberta && (
        <div className="ajuda-caixa" id={id} role="region" aria-label={titulo}>
          <p className="rotulo">{titulo}</p>
          <ol className="ajuda-lista">{passos.map((p) => <li key={p}>{p}</li>)}</ol>
        </div>
      )}
    </div>
  );
}

/** Passo a passo para quem abre o app vazio. Aberto no Hoje vazio; fechado (abre ao tocar) nos Ajustes. */
export function PrimeirosPassos({ aberto = false }: { aberto?: boolean }) {
  return (
    <details className="ajuda-detalhes primeiros-passos" open={aberto || undefined}>
      <summary>Primeiros passos</summary>
      <ol className="ajuda-lista">{PRIMEIROS_PASSOS.map((p) => <li key={p}>{p}</li>)}</ol>
    </details>
  );
}
