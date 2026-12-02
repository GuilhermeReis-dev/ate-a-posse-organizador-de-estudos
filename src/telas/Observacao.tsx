// Observação de um registro (sessão do ciclo ou questões): mostra o texto e deixa pôr/editar depois.

import { useState } from 'react';

export function Observacao({ valor, onSalvar }: { valor?: string; onSalvar: (obs: string) => void }) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(valor ?? '');
  if (editando) {
    return (
      <span className="obs-editar">
        <textarea rows={2} value={texto} autoFocus onChange={(e) => setTexto(e.target.value)} placeholder="Ex.: errei muito em custeio variável, refazer as questões 10 a 15" />
        <span className="obs-botoes">
          <button className="btn pequeno primario" onClick={() => { onSalvar(texto.trim()); setEditando(false); }}>Salvar</button>
          <button className="btn pequeno" onClick={() => { setTexto(valor ?? ''); setEditando(false); }}>Cancelar</button>
        </span>
      </span>
    );
  }
  return (
    <span className="obs-linha">
      {valor && <span className="obs-texto">📝 {valor}</span>}
      <button className="link" onClick={() => setEditando(true)}>{valor ? 'editar observação' : '+ observação'}</button>
    </span>
  );
}
