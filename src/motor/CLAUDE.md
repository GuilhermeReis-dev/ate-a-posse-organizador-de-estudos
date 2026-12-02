# src/motor — as regras do app

## O que faz

Todas as contas e regras, sem tela e sem banco. As telas e os dados só chamam o que está aqui. Cada arquivo tem o seu `.test.ts` ao lado, com dados de teste fictícios (`src/testes/dadosDeTeste.json`, via `carregarDadosDeTeste()`). O app não traz dados prontos: começa vazio, e a pessoa cadastra as matérias e as aulas.

## Arquivos

- `tipos.ts` — os dados: `Aula`, `ItemFila`, `RegistroQuestoes`, `Materia`, `OndeParei`; `DESLOCAMENTO` (A 0, B 1, C 4, D 8), `CAUDA` (8) e `MINIMO_QUESTOES_A` (15).
- `revisao.ts` — revisão de 4 grupos: `celulas`, `tabela`, `pendentes`, `pendentesParaHoje`, `proximosPassos` (o próximo passo do Hoje e do fim do bloco), `proximaCelula` (o "próximo" da aba Revisão), `proximaSessao`, `proximaJaComecou`, `leituraDaProxima`, `abrirProximaSessao`, `reordenarFuturo`.
- `etapa.ts` — etapa da aula: `etapaDaMateria`, `telaFimDoBloco`, `textoEtapa`, `passoDaEtapa`.
- `ciclo.ts` — a vez das matérias: vagas, "30 de 70", `registrarMinutos`, `encerrarAntes`, `pular`, `proximasVagas`, `voltarSessao` e `corrigirSessao` (o ciclo antes de uma sessão e o ciclo refeito com os minutos corrigidos, para o Histórico); tipo `SessaoEstudo`.
- `guerrilha.ts` — assuntos, somas, emoji, ordem de ataque (`ordemDeAtaque`), a **volta** (`voltaGuerrilha`, `naVolta`) e o **assunto da vez** (`assuntoDaVez`: o escolhido à mão, senão o próximo da volta; usado no Hoje e no contorno azul da aba Guerrilha). Assunto "fora do edital" com base grande entra no fim da volta, depois dos do edital.
- `diaEmBlocos.ts` — monta os blocos do cronômetro pelo ciclo (`montarDia`, `planoDoDia`).
- `metaHoras.ts` — horas no dia: quantos blocos dão as horas e onde a meta cai (`metaDoDia`, `montarPorConfig`); o **dia de estudo vira às 3h** (`diaDeEstudo`, `HORA_VIRADA_DIA`) e os blocos já feitos hoje saem da conta dos "Blocos no dia" (`blocosFeitosNoDia`).
- `blocoInteiro.ts` — finalizar faltando pouco conta o bloco inteiro (`minutosQueContam`, `TOLERANCIA_PADRAO` = 15).
- `pareiEm.ts` — o marcador "Parei em" e os textos dele; `pareiDoRegistro` (o Parei em tirado das páginas e da questão do fim do bloco de leitura), `paginaParaContinuar` (a página inicial que já vem preenchida) e `pareiNoCartao` (só no cartão da aula em que foi salvo).
- `analise.ts` — `notaEstimada(acertos, materias)` (só entram matérias com `questoesProva` > 0; `NotaEstimada.partes` separa por `parteProva`, texto livre; vazio = prova única), `diasAteProva(dataProva, hoje)` (`null` sem data; negativo se a prova já passou), onde ganhar pontos (`ondeGanhar`), previsão de término, resumo do período, `registroDaSessao`, `registradoNoDia`, `ultimaObservacao`.
- `mesclar.ts` — junta listas de dois aparelhos pelo id (`mesclarLista`), não deixa a sessão atual de uma matéria voltar para trás (`mesclarMaterias`) e junta o "Li hoje" do caderno de erros pela mudança mais recente, o `em` (`mesclarLeituras`).
- `atraso.ts` — descobre a matéria que está numa sessão anterior à que os dados mostram (`atrasoDaMateria`) e calcula onde ela estava (`ondePareiRecolocado`); tipo `Abertura`.
- `sobra.ts` — sobra pequena em matéria de conta (`materia.deConta`, marcada no cadastro; `sobraParaFechar` recebe as matérias como parâmetro): vaga parada num dia anterior faltando menos que a tolerância conta como concluída.
- **Recursos ocultos** (todos desligados em `src/recursosOcultos.ts`; o código continua e as telas não mostram nada deles):
  - `cadernoErros.ts` — lê o texto do `Caderno de erros.md`: `lerCaderno` devolve `{ lidoEm, assuntos: [{ nome, erros: [{ vezes, data, texto }] }] }` (`(2x)` vira `vezes`; frase em 2 linhas fica junta; erro antes de qualquer `##` vai para "Sem assunto"); `pastaDaMateria` e `semAcento` ligam a matéria à subpasta sem diferença de acento e maiúscula. O erro tem `tipo` e `lido` (`(li 30/11)` no fim da frase); `chaveDaFrase` (FNV do texto sem 2x, data, tipo e "(li)"), `marcarLidoNoMd` (o "Li hoje": troca/põe o `(li dd/mm)` só na última linha da frase, ou tira com `null`; devolve `null` se a frase sumiu), `diaDoMd`, `ultimoLido`, `ddmm`, tipos `LeituraFrase` (`dia`, `antes`, `em`) e `TempoLeitura`, e `resumoTempos` (média das últimas 7 leituras da matéria, a última e o tempo por frase).
  - `linkTec.ts` — lê links vindos de fora (`lerLinkTec`, `faltaRegistrar`, `grupoSugerido`; para o Notes, `grupoParaNotes` e `grupoPendenteDiferente`).
  - `linkNotes.ts` — o link do botão "Abrir no Notes" (`linkAbrirNotes`) e a leitura do que se cola na ficha (`lerCadernoNotes`). Formato: `notesconcurseiro://abrir?caderno=<id>`; no cartão de questões/revisão, `&grupo=<A|B|C|D>` no fim.

## Como funciona

A explicação completa da revisão, com os casos especiais, está no `SPEC.md` §3. Em resumo:

1. Cada matéria tem uma **fila**: a ordem real em que as aulas foram (ou serão) estudadas.
2. Na sessão n: A = aula da sessão n; B = a da sessão n-1; C = a da n-4; D = a da n-8.
3. Cada item da fila tem 4 células. O status de cada uma sai dos registros: feito, pulado, parcial, pendente, futuro ou não se aplica.
4. `proximosPassos` diz o que fazer agora, linha por linha e, na linha, A → B → C → D.
5. `etapaDaMateria` lê tudo isso e diz em que ponto da aula a matéria está.

## Regras e armadilhas

- **A conta da revisão é pela posição na fila, NUNCA pelo número da aula.** Exemplo: fila 00, 01, 02, 03, 04, 05, "—", 07, 08, 06, 09. A 10ª sessão é a aula 06, e o B dela é a 9ª (aula **08**), não a aula 05. Uma versão anterior do app, feita por outra IA, bugou aqui.
- **Não reescrever o motor.** Se precisar mudar, escrever primeiro um teste com dado real que mostre o problema.
- **Pasta pura:** sem React, sem Firebase, sem `Date.now()` escondido. A data entra como parâmetro. (Exceção que já existe: `diaEmBlocos.ts` usa o tipo e `makePlan` de `src/caveira/plano.ts`, que também é puro.)
- **Só a parte futura da fila pode mudar de ordem** (`reordenarFuturo`); o motor recusa mexer no passado.
- **Etapa da aula: uma regra só.** O Hoje e o fim do bloco perguntam a `etapaDaMateria` e a `telaFimDoBloco`; nenhuma tela decide sozinha se é leitura, Grupo A ou revisão. `etapa.ts` só lê o que `revisao.ts` calcula.
- **Bloco inteiro:** vale só no "Finalizar bloco", nunca no "Parar e salvar". "Menos que 15": faltando exatamente 15 não conta. Não mudar o padrão sem pedido.
- **Sobra pequena** (`sobra.ts`): só matéria de conta, só com minutos feitos, só faltando MENOS que a tolerância (a mesma do bloco inteiro; 0 = desligado) e só se a última sessão da vaga é de um **dia de estudo anterior** (vira às 3h). Sem sessão da vaga, não fecha.
- **Matéria em guerrilha não tem pendência de 4 grupos no Hoje** (`pendentesParaHoje` devolve vazio). A tabela continua existindo na aba Revisão.
- **Grupo A abaixo de 15** fica parcial ("faltam N"). Registro sem números ou com `origem` não entra nessa regra.
- **"Ainda não concluir"** vale enquanto for o último registro da célula.
- **Linha "—" (fantasma)** conta como sessão: as revisões que caem nela continuam valendo; as revisões dela são "não se aplica".
- **Emoji e meta da guerrilha:** meta por matéria 70% (`META_PADRAO`); amarelo de 60% até a meta. A meta geral (75%) é outra coisa e fica no `config.meta`.

## Nomes que confundem

- **sessaoAtual** — posição na fila da Revisão (quantas sessões já foram abertas). **ciclo** — a vez das matérias no dia. São coisas diferentes.
- **Sessão** (`SessaoEstudo`) — uma vez que o cronômetro rodou. `minutos` é o que conta (pode ser o bloco inteiro); `minutosReais`, quando existe, é o que o relógio marcou. **Sessão da fila** — uma linha da tabela de 4 grupos.
- **Etapa da aula** — Aula nova, Leitura, Questões (A), Revisões, Só revisões, Guerrilha ou Fim. É calculada, não guardada. A **fase** (`ondeParei.fase`) é só um dos dados que ela lê.
- **ondeParei** (`materia.ondeParei`) — uso interno: aula, fase e página. Não aparece na tela, mas a fase depende dele.
- **Parei em** (`materia.pareiEm`) — o que se digita no fim do bloco de leitura. É só um marcador: não conta questão nem muda nada. Não é o ondeParei.
- **Última anotação** — a observação mais recente da matéria (`ultimaObservacao`).
- **Horas no dia** (`config.diaPor = 'horas'`, `config.horasNoDia`) — meta de horas que monta os blocos. Não é a `meta` do config (essa é o % de acerto geral, 75%).
- **Dia de estudo** (`diaDeEstudo`) x **dia do calendário** (`diaLocal`) — o primeiro vira às 3h e só é usado na conta dos blocos e das horas do dia; Histórico, gráficos e registros continuam com o `diaLocal` (meia-noite). **Bloco feito** = sessão com `resultado` "completou" ou "encerrou_antes"; parcial e pulou não contam.
- **Incidência da aula** (`aula.incidencia`, `incidenciaConjunto`) x **incidência do assunto** (`tema.incidencia`, Guerrilha) — contas diferentes: a da aula é o % da aula (ou de um conjunto de aulas) e a do assunto é o % do assunto da guerrilha. `incidencia: null` = **sem dado** (as telas mostram "sem dado"), não é 0%.
- **Matéria cadastrada** (`Materia`): `deConta?` (matéria de conta: vale a sobra pequena), `questoesProva?` (quantas questões ela tem na prova) e `parteProva?` (a parte da prova, texto livre). `Aula.apagado?` = aula tirada da fila (continua no catálogo; as telas escondem). `Aula.juntou?` guarda as aulas que foram juntadas numa só.
- **Nomes no TEC** (`aula.nomesTec`) x **Nome do caderno** (`aula.caderno.nome`) — o primeiro são os nomes que o site de questões usa para os assuntos da aula (escritos na ficha, um por linha; o motor não usa); o segundo é o nome do caderno de questões. Ambos ocultos.
- **Caderno de erros** (oculto; o app só escreve o `(li dd/mm)` do "Li hoje") x **caderno de questões** (`tema.cadernoUrl`, link) x **caderno do Notes** (`notas.cadernoId`): três coisas diferentes.
- **Começar próxima sessão** / **Começar leitura** — os dois botões abrem a próxima sessão da fila (`abrirProximaSessao`).

## Pendências

- Nenhuma regra em aberto. `alternarTipo` (`diaEmBlocos.ts`) não é mais chamada por nenhuma tela; ficou só nos testes da conta.
