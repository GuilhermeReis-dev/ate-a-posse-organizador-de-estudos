# src/caveira — Cronômetro Caveira

## O que faz

O Cronômetro Caveira dentro do Hoje: caveira que racha, olhos que apagam, sirene, voz, avisos. Os blocos vêm do ciclo (com uma matéria só e sem a pessoa ter mexido em "Blocos no dia", é 1 bloco: `montarPorConfig`). O que ele faz na tela está no `SPEC.md` §5.2.

## Arquivos

- `ausencia.ts` — app fechado com o relógio rodando: para o tempo no último sinal de vida (`pararNaAusencia`, limite de 5 min). Teste em `ausencia.test.ts`.
- `plano.ts` — a conta: durações, marcas, relógio, quantas partes venceram, visual da caveira. Teste em `plano.test.ts`.
- `Cronometro.tsx` — o componente: blocos, pausar, "Parar e salvar", "Finalizar bloco", aviso de fim de bloco, tela cheia, meta de horas.
- `Caveira.tsx` — o SVG da caveira, com o anel e as marcas.
- `som.ts` — sirene, alarme e voz do aparelho (desligada por padrão; usa a voz que o navegador já tem).
- `musica.ts` — "Minha música": arquivo escolhido pela pessoa, guardado só no aparelho (IndexedDB).

## Como funciona

1. O Hoje monta os blocos (`src/motor/diaEmBlocos.ts` ou `metaHoras.ts`) e abre o `Cronometro`.
2. O tempo é pelo relógio do sistema e fica salvo no aparelho (`ciclo-estudos:cronometro`): fechar ou recarregar não perde nada.
3. Com o relógio rodando, o app guarda um sinal de vida (`ciclo-estudos:cronometro-visto`) a cada 10 s e ao fechar a aba. Mais de 5 min sem sinal: o tempo para no último sinal e, ao voltar, o aviso "Cronômetro parado às…" pergunta: retomar, deixar parado ou contar o tempo fora.
4. Fim de bloco: sirene (ou a música), voz e aviso. A sessão é gravada, o ciclo anda e o relógio para até a pessoa salvar ou pular o registro. O último bloco do dia não pausa.
5. Fim do dia: alarme repetindo até "Calar a caveira".

## Regras e armadilhas

- **A conta (`plano.ts`) e o visual são o jeito do app: caveira rachando, olhos apagando, sirene, voz, "Calar a caveira".** O teste de `plano.ts` não pode mudar.
- **App fechado não conta tempo.** Uma noite inteira já foi contada como estudo por causa disso. Não tirar o sinal de vida nem o aviso. O limite é de 5 min porque aba em segundo plano só acorda de vez em quando; estudar com o app atrás de outra janela tem que continuar contando.
- **Aba aberta com o PC ligado continua contando** (não dá para saber que a pessoa saiu). O conserto desse caso é o Desfazer do Histórico.
- **Parar e salvar** guarda os minutos e o ciclo NÃO anda. **Finalizar bloco** pede confirmação e o ciclo anda; faltando menos que a tolerância, conta o bloco inteiro (regra em `src/motor/blocoInteiro.ts`).
- **Meta de horas:** a marca é guardada na hora de abrir o cronômetro. "Finalizar bloco" antes da marca encurta o dia; se a marca passar do fim, ela some e o dia acaba sem o aviso (limite conhecido).
- **No PC, quem encolhe para caber é a caveira**, não as colunas (ver `src/telas/CLAUDE.md`).
- O app não traz música pronta (direitos autorais): a pessoa escolhe o arquivo em cada aparelho.
- Música, voz do aparelho e tema são por aparelho; não vão para a nuvem.

## Pendências

- Cronômetro continuar em outro aparelho, relógio em segundo plano (Worker) e notificação do sistema: não existem (SPEC §9).
