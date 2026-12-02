// Gráficos de tempo (SPEC 5.7): horas por dia/semana, calendário de dias estudados (com a frase do dia)
// e tempo por matéria (barras ou pizza, conforme Ajustes). Uma cor só por gráfico (sem paleta por matéria).

import { useState } from 'react';
import { useEstado } from '../dados/estado';
import { fraseDoDia } from './frases';
import { Pizza } from './Graficos';

const DIA = 86400000;
const iso = (d: Date) => d.toLocaleDateString('sv-SE');
const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`);
/** Segunda-feira da semana da data (AAAA-MM-DD). */
const semanaDe = (dataIso: string) => {
  const d = new Date(`${dataIso}T12:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return iso(d);
};
const ddmm = (dataIso: string) => dataIso.slice(8, 10) + '/' + dataIso.slice(5, 7);

export function GraficosTempo({ forma }: { forma: 'barras' | 'pizza' }) {
  const { estado } = useEstado();
  const [modo, setModo] = useState<'dia' | 'semana'>('dia');

  const minutosPorDia = new Map<string, number>();
  for (const s of estado.sessoes) {
    const d = iso(new Date(s.inicio));
    minutosPorDia.set(d, (minutosPorDia.get(d) ?? 0) + s.minutos);
  }

  // Tempo de estudo: 30 dias ou 12 semanas
  const hoje = new Date();
  const colunas: { rot: string; titulo: string; min: number }[] = [];
  if (modo === 'dia') {
    for (let i = 29; i >= 0; i--) {
      const d = iso(new Date(hoje.getTime() - i * DIA));
      colunas.push({ rot: ddmm(d), titulo: d, min: minutosPorDia.get(d) ?? 0 });
    }
  } else {
    const porSemana = new Map<string, number>();
    minutosPorDia.forEach((m, d) => porSemana.set(semanaDe(d), (porSemana.get(semanaDe(d)) ?? 0) + m));
    for (let i = 11; i >= 0; i--) {
      const w = semanaDe(iso(new Date(hoje.getTime() - i * 7 * DIA)));
      colunas.push({ rot: ddmm(w), titulo: `semana de ${ddmm(w)}`, min: porSemana.get(w) ?? 0 });
    }
  }
  const maxMin = Math.max(60, ...colunas.map((c) => c.min));
  const totalPeriodo = colunas.reduce((s, c) => s + c.min, 0);

  // Calendário: 16 semanas, segunda a domingo
  const inicioCal = new Date(`${semanaDe(iso(hoje))}T12:00:00`);
  inicioCal.setDate(inicioCal.getDate() - 15 * 7);
  const semanas: { d: string; min: number; futuro: boolean }[][] = [];
  for (let w = 0; w < 16; w++) {
    const col = [];
    for (let k = 0; k < 7; k++) {
      const d = iso(new Date(inicioCal.getTime() + (w * 7 + k) * DIA));
      col.push({ d, min: minutosPorDia.get(d) ?? 0, futuro: d > iso(hoje) });
    }
    semanas.push(col);
  }
  const nivel = (m: number) => (m === 0 ? 0 : m < 60 ? 1 : m < 120 ? 2 : m < 240 ? 3 : 4);
  const diasEstudados = [...minutosPorDia.values()].filter((m) => m > 0).length;

  // Tempo por matéria nos últimos 30 dias
  const limite = hoje.getTime() - 30 * DIA;
  const porMateria = new Map<string, number>();
  for (const s of estado.sessoes) if (new Date(s.inicio).getTime() >= limite) porMateria.set(s.materiaId, (porMateria.get(s.materiaId) ?? 0) + s.minutos);
  const listaMat = [...porMateria.entries()].sort((a, b) => b[1] - a[1]);
  const maxMat = Math.max(1, ...listaMat.map(([, m]) => m));
  const nome = (id: string) => estado.materias.find((m) => m.id === id)?.nome ?? id;

  return (
    <>
      <section className="painel">
        <div className="titulo-linha">
          <h3>Tempo de estudo</h3>
          <div className="seg seg-pequeno">
            <button className="seg-btn" aria-pressed={modo === 'dia'} onClick={() => setModo('dia')}>Por dia</button>
            <button className="seg-btn" aria-pressed={modo === 'semana'} onClick={() => setModo('semana')}>Por semana</button>
          </div>
        </div>
        <p className="vazio">{modo === 'dia' ? 'Últimos 30 dias' : 'Últimas 12 semanas'}: {fmtMin(totalPeriodo)} no total.</p>
        <div className={`colunas ${modo}`} role="img" aria-label={`Tempo de estudo ${modo === 'dia' ? 'por dia' : 'por semana'}`}>
          {colunas.map((c) => (
            <div key={c.titulo} className="coluna" title={`${c.titulo}: ${fmtMin(c.min)}`}>
              <span className="coluna-barra" style={{ height: `${(c.min / maxMin) * 100}%` }} />
              <span className="coluna-rot">{c.rot}</span>
            </div>
          ))}
        </div>
        <p className="vazio">Maior: {fmtMin(Math.max(...colunas.map((c) => c.min)))}. Passe o dedo/mouse numa barra para ver o valor.</p>
      </section>

      <section className="painel">
        <h3>Dias estudados</h3>
        <p className="vazio">{diasEstudados} dias com estudo registrado pelo cronômetro.</p>
        <div className="cal-e-frase">
        <div className="calendario" role="img" aria-label="Calendário de dias estudados">
          {semanas.map((col, w) => (
            <div key={w} className="cal-semana">
              {col.map((c) => <span key={c.d} className={`cal-dia n${nivel(c.min)}${c.futuro ? ' futuro' : ''}`} title={`${c.d.split('-').reverse().join('/')}: ${fmtMin(c.min)}`} />)}
            </div>
          ))}
        </div>
        <blockquote className="frase-dia">
          <span className="frase-rotulo">Frase do dia</span>
          {fraseDoDia()}
        </blockquote>
        </div>
        <p className="legenda legenda-cal">menos <i className="cal-dia n0" /><i className="cal-dia n1" /><i className="cal-dia n2" /><i className="cal-dia n3" /><i className="cal-dia n4" /> mais (até 1h, 2h, 4h, mais de 4h)</p>
      </section>

      <section className="painel">
        <h3>Tempo por matéria (30 dias)</h3>
        {listaMat.length === 0 && <p className="vazio">Ainda não tem sessão do cronômetro nos últimos 30 dias.</p>}
        {forma === 'pizza' && listaMat.length > 0 && (
          <div className="pizzas">
            {listaMat.map(([id, m]) => {
              const totalMat = listaMat.reduce((x, [, v]) => x + v, 0);
              return <Pizza key={id} nome={nome(id)} fracao={m / totalMat} centro={`${Math.round((m / totalMat) * 100)}%`} legenda={fmtMin(m)} cor="cor-tempo" />;
            })}
          </div>
        )}
        <ul className="barras" hidden={forma === 'pizza'}>
          {listaMat.map(([id, m]) => (
            <li key={id}>
              <div className="barra-linha">
                <span className="barra-nome">{nome(id)}</span>
                <span className="barra-trilho"><span className="barra-fill cor-tempo" style={{ width: `${(m / maxMat) * 100}%` }} /></span>
                <span className="barra-pct">{fmtMin(m)}</span>
                <span className="barra-qtd" />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
