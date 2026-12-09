# Até a Posse — como o app funciona

Este arquivo descreve o app tela por tela. Em caso de dúvida, o código e os testes mandam.

O Até a Posse é um app de ciclo de estudos para qualquer concurso ou prova. Ele junta num lugar só:

- o **ciclo de estudos** (a vez de cada matéria);
- a **revisão de 4 grupos**;
- a **Tática de Guerrilha** (revisão por assunto, para a reta final de uma matéria);
- o **Cronômetro Caveira**;
- **histórico** e **desempenho** (gráficos; prioridades ocultas por enquanto).

A pergunta que o app responde numa tela só: **"o que eu faço agora?"**

---

## 1. Decisões de base

| Assunto | Decisão |
| --- | --- |
| Tecnologia | Web (Vite + React + TypeScript). Funciona só no navegador. |
| Começa vazio | O app não traz matéria, aula nem prova prontas. A pessoa cadastra tudo (ver 5.3). |
| Dados | Firebase (Firestore) com login Google, configurado pelo arquivo `.env.local` (ver `INSTALAR.md`). Sem esse arquivo, o app roda **"só neste aparelho"**, guardando tudo no navegador. Funciona sem internet. |
| Instalar e sem internet | **App instalável (PWA):** o navegador oferece "instalar" (ou "adicionar à tela inicial"). `public/manifest.webmanifest` (nome, cor, ícones, gerados por `ferramentas/gerar_icones.py`: estante com três livros e chapéu de formatura, fundo verde) e `public/sw.js` (service worker) guardam o app no aparelho: páginas buscam a rede primeiro e, sem internet, abrem a última versão guardada; os outros arquivos saem do cache. As páginas estáticas `sobre.html` e `privacidade.html` são guardadas cada uma com a própria chave (nunca por cima do `index.html`). Firebase e Google nunca passam pelo cache. O service worker só roda no build, nunca no `npm run dev`. **Busca:** `index.html` tem descrição, link canônico e Open Graph/Twitter (imagem `public/compartilhar.png`, 1200x630, de `ferramentas/gerar_compartilhar.py`); `public/robots.txt`, `public/sitemap.xml` e `public/sobre.html` (página estática "O que é e como funciona") completam. A tela **Entrar** tem o link "O que é e como funciona". |
| Planilhas | Não existe ligação com planilhas. Nada é enviado para fora do app. |
| Idioma | Português do Brasil. |
| Temas | Três: **Leve** (padrão), **Noite** e **Caveira**. A escolha é por aparelho, com troca automática opcional para Noite (19:00 às 06:00). |
| Matéria terminada | Vai **direto para a Tática de Guerrilha**: o Hoje para de mostrar as revisões de 4 grupos dela. |
| Metas | Padrão: **70% por matéria** e **75% no geral**. Cores: vermelho abaixo de 60%, amarelo de 60% até a meta, verde a partir da meta. |
| Mínimo do Grupo A | **15 questões** (ver 3.3). |
| % de incidência | Campo **opcional**, digitado pela pessoa em cada aula e assunto. Vazio mostra "sem dado" (nunca 0%). |
| Nota estimada e "Onde ganhar pontos" | **Desligadas por padrão.** A pessoa liga nos Ajustes (ver 5.8). |
| Voz | Usa a voz do aparelho, **desligada por padrão**. |
| Recursos ocultos | Integração com o app de notas, links de cadernos do TEC e caderno de erros por pasta existem no código, mas ficam **ocultos** pelo interruptor `src/recursosOcultos.ts` (tudo `false`, sem botão em nenhuma tela). Ver 7. |
| Nome do app | "Até a Posse" (no manifest e no título da aba, o nome completo da loja: "Até a Posse: Organizar Estudos"). Fica numa constante só (`src/nomeApp.ts`), para trocar fácil. No topo aparece igual em todos os temas (Leve, Noite e Caveira). |

---

## 2. Onde está cada coisa

Cada pasta tem um `CLAUDE.md` com os arquivos dela, o papel de cada um e as regras só daquela parte:

- `src/motor/` — regras puras, com testes.
- `src/dados/` — estado, ações e nuvem.
- `src/telas/` — telas e visual.
- `src/caveira/` — Cronômetro Caveira.
- `ferramentas/` — notas sobre ferramentas de apoio.

---

## 3. O método dos 4 grupos

### 3.1 A regra

Cada matéria tem uma **fila de sessões**: a ordem REAL em que as aulas foram (ou serão) estudadas.

Na sessão n:

| Grupo | O que é | Qual aula |
| --- | --- | --- |
| A | aula nova | a da sessão n |
| B | revisão | a da sessão **n-1** |
| C | revisão | a da sessão **n-4** |
| D | revisão | a da sessão **n-8** |

**A conta é pela posição na fila, NUNCA pelo número da aula.**

Exemplo. Fila de uma matéria: 1ª aula 00, 2ª aula 01, 3ª aula 02, 4ª aula 03, 5ª aula 04, 6ª aula 05, 7ª "—", 8ª aula 07, 9ª aula 08, 10ª aula 06, 11ª aula 09...

- 10ª sessão (aula 06): B = 9ª (aula **08**), C = 6ª (aula **05**), D = 2ª (aula **01**).
- 11ª sessão (aula 09): B = 10ª (aula 06), C = 7ª ("—", não se aplica), D = 3ª (aula 02).

Quem calcula "B da aula 06 = aula 05" erra, porque a fila não está na ordem dos números.

### 3.2 Casos especiais

| Caso | Exemplo | Como o motor trata |
| --- | --- | --- |
| Fila fora da ordem dos números | aulas 07 e 08 antes da 06 | a fila guarda a ordem real |
| Linha "—" (sessão fantasma) | uma sessão sem aula nova | conta como sessão; a aula nova dela não existe; as revisões que caem NELA continuam valendo; as revisões DELA são "não se aplica" |
| Aula sem questões | uma aula de nivelamento | `temQuestoes: false`: as 4 células viram "não se aplica" |
| Duas aulas juntadas | "Aula 12 + 13" | `juntarAulas`: vira uma aula só, no lugar da primeira; o passado não muda. Só vale para aulas ainda não abertas e sem registro |
| Aula tirada | aula que a pessoa não vai estudar | `tirarAula`: fica no catálogo com `apagado: true`; as telas escondem. Só vale para aula ainda não aberta e sem registro |
| Números repetidos | duas aulas "03" de cursos diferentes | id único por aula; o `curso` aparece na tela |
| Questões extras dentro de uma aula | registro com `parte` | soma no grupo da aula |
| Duas metades obrigatórias | `partesObrigatorias` | com uma parte feita a célula fica "parcial" |
| Pulado | registro 0 e 0 | status "pulado" (conta como feito) |
| Cauda | depois da última aula ainda vêm até 8 sessões | sessões só de revisão (sem aula nova) |

### 3.3 Status de cada célula

- **feito** — tem registro. A cor vem do % de acerto (ver metas).
- **pulado** — só registros 0 e 0.
- **parcial** — continua pendente, com os números somados, em três casos:
  - faltam partes obrigatórias;
  - **Grupo A abaixo de 15 questões**: mostra "faltam N". A pessoa pode "Encerrar o Grupo A" quando não há questão suficiente; O cartão explica o porquê do mínimo (poucas questões fazem o percentual enganar); a ajuda da Revisão também.
  - **"Ainda não concluir"** no último registro: fica "em andamento" até registrar sem a opção ou "Concluir agora".
- **pendente** — já venceu (`vence <= sessaoAtual`) e não tem registro. Na tela, só a próxima da sequência fica destacada ("próximo").
- **futuro** — ainda não venceu.
- **não se aplica** — "—" ou aula sem questões.

### 3.4 Sessão atual

`sessaoAtual` = quantas sessões da fila já foram abertas. Ela anda de dois jeitos:

1. **Botão do Hoje**, que só aparece quando a sessão atual está fechada (sem pendência): "Começar leitura" (ou "Começar revisões", em sessão "—" e na cauda) no cartão do próximo passo, ou "Começar próxima sessão" no quadro "Próxima aparição no ciclo" quando ainda há atrasadas. Só mostrar o cartão não muda nada nos dados; a sessão abre ao apertar.
2. **Sozinha** (`proximaJaComecou`): com a sessão atual fechada, ao registrar o Grupo A da próxima aula, por qualquer caminho. A fase fica em questões. Não vale para sessão "—", cauda, guerrilha nem revisão adiantada.

Abrir sessão com aula nova soma 1 em "aula atual" e põe a fase da aula nova em leitura. Isso não acontece em sessão "—" nem na cauda.

### 3.5 Fase da aula (leitura e questões)

Enquanto a fase é leitura e a teoria não terminou, o Hoje mostra o cartão "Leitura" e esconde as questões e as revisões **da sessão atual**; as atrasadas continuam aparecendo. Grupo A da aula atual feito, nulo ou começado (abaixo de 15) já conta como teoria terminada (`teoriaFinalizada`). A aba Revisão não esconde nada: nela, o "próximo" continua sendo a primeira célula que falta, mesmo em leitura.

**Etapa da aula** (`etapaDaMateria`, `motor/etapa.ts`): uma regra só, usada pelo Hoje e pelo fim do bloco. Ela só lê o que `revisao.ts` calcula; não muda a regra dos 4 grupos.

| Etapa | Quando | Tela do fim do bloco (`telaFimDoBloco`) |
| --- | --- | --- |
| Aula nova | sessão atual fechada, a próxima traz aula nova | leitura, com a aula nova marcada |
| Leitura | fase leitura e Grupo A da aula atual sem registro | leitura; com revisão atrasada, **pergunta** o que a pessoa fez |
| Questões (A) | teoria terminada e Grupo A por fazer, ou começado (abaixo de 15) | questões, sem página nem "teoria" |
| Revisões | Grupo A resolvido, faltam B, C ou D | questões (revisão) |
| Só revisões | sessão fechada, a próxima é "—" ou cauda | questões (revisão) |
| Guerrilha | matéria em guerrilha | assunto e questões |

Na tela aparece como a linha **"Etapa · Aula 08 · Lendo a teoria"**, com os passos **Leitura → Questões (A) → Revisões** (o atual aceso) e, quando há, "Antes: N revisões atrasadas" (`EtapaLinha.tsx`).

**A aula nunca volta para Leitura sozinha:** registro de aula salvo sem "terminei" não muda a fase de uma aula que já estava em Questões. Para voltar de propósito, a pessoa usa "Fase: Leitura" no Hoje.

**Aula nova começa em Leitura:** matéria que ainda não abriu nenhuma sessão (sessão 0, sem fase anotada) aparece com "Fase: Leitura" marcada, não Questões.

### 3.6 Reordenar

Só a parte da fila ainda NÃO estudada pode mudar de ordem (`reordenarFuturo`). Reordenar o passado mudaria as revisões já feitas: o motor recusa.

---

## 4. Dados

Cada parte do estado é **um documento só**, com a lista inteira dentro: `users/{uid}/dados/{parte}` = `{ v: valor, em: horário }`. Partes: `materias`, `registros`, `lixeira`, `ciclo`, `sessoes`, `sessoesDesfeitas`, `temas`, `registrosGuerrilha`, `registrosAula`, `aulaAtual`, `config`, `substituicao`, `restauracao`, `aberturas`, entre outras.

- Cada parte cabe em até 1 MB. Os Ajustes mostram o uso, e um aviso aparece no topo a partir de 80%.
- Mudou no app: grava juntas, de uma vez, só as partes que mudaram. Mudou em outro aparelho: a parte chega inteira.
- **Listas que só crescem são juntadas** (`registros`, `lixeira`, `sessoes`, `sessoesDesfeitas`, `registrosGuerrilha`, `registrosAula`, `aberturas`; regra em `motor/mesclar.ts`): cada item pelo id. O que só existe neste aparelho continua e sobe para a nuvem, e assim dois aparelhos não apagam os registros um do outro. Registro na `lixeira` e sessão em `sessoesDesfeitas` não voltam.
- **Última gravação vale** em `temas` e `aulaAtual`.
- **Vez do ciclo e ajustes têm versão** (`rev`). Cada mudança feita no aparelho soma 1. Chegou de outro aparelho com versão **menor** que a daqui: não entra, e a daqui é gravada de volta. Versão igual ou maior: entra. Quem andou mais vale.
- **Lista de sessões abertas** (`aberturas`): cada vez que uma sessão da fila é aberta fica anotado matéria, sessão, aula e data. É a prova de onde cada matéria já chegou. Abrir de novo uma sessão que já está na lista não soma 1 na "aula atual" outra vez.
- **Matéria atrasada** (`motor/atraso.ts`): o app confere se a matéria está numa sessão anterior à que os dados mostram. Provas: a lista de aberturas; leitura registrada de uma aula que está depois da sessão atual; sessão fechada com o Grupo A da próxima já lançado. Achou: aparece um **aviso no topo** com a prova e dois botões. **Recolocar** (ação `recolocarSessao`) põe a matéria na sessão certa, sem mexer em questões nem em tempo. **Deixar como está** esconde o aviso neste aparelho. **O app nunca recoloca sozinho.** Matéria em guerrilha não entra.
- **A sessão atual de uma matéria nunca volta para trás**: a parte `materias` chega inteira, mas é conferida matéria por matéria (`mesclarMaterias`). A que chegou numa sessão anterior à deste aparelho não entra, e fica a daqui; mesma sessão ou mais adiante, vale a que chegou.
- **Restaurar cópia** é uma ação separada (`restaurarCopia`): troca os dados e cria uma marca nova em `restauracao`. Aparelho que recebe marca nova fica com o que chegou, sem juntar.
- **Fica só no aparelho:** cronômetro rodando, tema, música e voz. O navegador também guarda uma cópia de tudo.
- Regras de acesso em `firestore.rules`: cada usuário só lê e escreve dentro de `users/{seu uid}`.
- **Nunca apagar registro de verdade:** "desfazer" move para `lixeira`, com `apagado: true`. Sessão do cronômetro desfeita vai para `sessoesDesfeitas`. Assunto da guerrilha excluído só ganha a marca `apagado`. Aula tirada fica com `apagado: true`.
- **Gate da nuvem** (`nuvemConfirmada`, em `dados/nuvem.tsx`): ao abrir, o app mostra primeiro o que estava guardado no aparelho, que pode estar velho. Rotinas que gravam dados por conta própria (como o fechamento de sobra pequena, ver 5.2) só rodam **depois que a nuvem responde de verdade**, ou sem login ("só neste aparelho"). Sem internet o app funciona normal, e essas rotinas esperam a internet voltar.
- **Cópia de segurança:** os Ajustes baixam e restauram uma cópia dos dados; restaurar guarda antes uma cópia do que há agora. O arquivo baixado se chama `ate-a-posse-copia-dd-mm-aaaa.json`; o identificador interno dele continua `ciclo-caveira` de propósito, para as cópias antigas abrirem.

---

## 5. Telas

Abas embaixo: **Hoje, Matérias, Revisão, Guerrilha, Histórico, Desempenho**. O Hoje fica sempre vivo por trás das outras abas, por causa do cronômetro.

**Ícone "i" em cada tela:** abre uma explicação simples de como usar aquela tela.

**Perfil:** no canto de cima à direita fica um ícone de perfil (boneco genérico em SVG). Ele só aparece depois do login ou de "Usar só neste aparelho". Clicar abre uma janela grande com os **Ajustes** (5.8); fecha no X, na tecla Esc ou clicando fora.

Visual em `src/tema.css`. Toda cor nova vai como variável nos três temas. Tem que ficar bom em celular dobrável fechado (estreito) e aberto (quase quadrado), tablet deitado e PC.

**Avisos no topo** (em todas as abas): espaço da nuvem acima de 80%; **"Sem resposta da nuvem ainda"** (com login, depois de 6 segundos sem a nuvem responder: a tela mostra o que estava guardado no aparelho); e **matéria atrasada**, com "Recolocar" e "Deixar como está" (ver 4).

### 5.1 Hoje

**App vazio:** sem matérias, o Hoje mostra a mensagem "Cadastre suas matérias na aba Matérias" e o cartão **Primeiros passos** (5 passos curtos: criar matéria, colar as aulas, data da prova, estudar pelo Hoje, instalar o app). O mesmo "Primeiros passos" fica sempre disponível nos Ajustes.

**Data da prova:** com a data cadastrada nos Ajustes, o Hoje mostra "Faltam N dias para a prova".

Com matérias cadastradas:

1. **Agora no ciclo**: matéria da vez, "30 de 70 min · faltam 40", barra, quadro **Última anotação** (aula, data e texto), "Fase: Leitura | Questões" (só enquanto o Grupo A da aula atual não começou), **Estudar** (abre o cronômetro e conta o tempo; não abre sessão nem muda a aula, com frase curta embaixo explicando), **Trocar matéria**, frase do dia. Com o cronômetro aberto, ele fica no lugar deste cartão.
2. **O que fazer em [matéria]**: em cima, a **linha da etapa** da aula (ver 3.5), que continua à vista com o cronômetro aberto. Depois, só o **próximo passo** da sequência (linha da tabela e, na linha, A → B → C → D), mais a caixa "Suas observações" daquela aula. O **Parei em** da matéria fica **dentro do cartão** do próximo passo, mostrando **página e questão** em destaque e a data da anotação, só no cartão da aula em que foi salvo, com o botão **Limpar** (com confirmação). "Depois deste: mais N tarefas" abre a lista do que vem depois, item por item (grupo, aula e tema). O Grupo A da aula que está sendo lida (ou vai ser lida) tem a etiqueta amarela **"Aula atual"**. O cartão mostra grupo, aula, tema, curso, PDF ou Site, incidência (com o nome do conjunto quando é o caso; "sem dado" quando vazia), faixa laranja de baixa prioridade e **Registrar**.
3. Em leitura: cartão **Leitura** (aula, tema, PDF ou Site, incidência, página guardada) com "Terminei a teoria".
4. **Sessão atual fechada e nada pendente:** o próximo passo é a próxima sessão. Com aula nova: cartão **Leitura** da aula nova com o botão **Começar leitura**; o Grupo A e as revisões que virão ficam na lista "Depois deste". Sessão "—" ou cauda: cartão **Revisão** com **Começar revisões**. O botão abre a sessão (igual a "Começar próxima sessão"), sem cronômetro; o tempo se marca em **Estudar**. Uma frase curta no cartão explica isso. Antes disso nada muda.
5. Matéria em guerrilha: não mostra pendências de 4 grupos, só o **próximo assunto** da volta, com "Trocar assunto".
6. **Próxima aparição no ciclo**: aula nova e revisões. Botão "Começar próxima sessão" quando a sessão atual fecha e ainda há atrasadas de sessões anteriores.

### 5.2 Estudar (Cronômetro Caveira)

- Fica dentro do Hoje, com o botão **Tela cheia** para a caveira grande. No PC, o cronômetro nunca passa da altura da janela: a caveira encolhe para caber o resto. Mostra o quadro "Última anotação" da matéria do bloco.
- Blocos = as próximas N vagas do ciclo (N em Ajustes). O 1º bloco é **o que falta** da matéria atual.
- **Matéria única no ciclo:** se só há uma matéria no ciclo e a pessoa nunca mexeu em "Blocos no dia", o cronômetro monta **1 bloco** (não 3 horas da mesma matéria). Ao mexer no campo (`blocosEscolhido`), vale o número dela. Com mais matérias, nada muda. Regra em `montarPorConfig`.
- **Blocos já feitos hoje saem da conta:** com 5 blocos no dia e 3 feitos, ao voltar à noite o cronômetro monta os 2 que faltam. Conta como feito o bloco que andou o ciclo (completou ou "Terminei por hoje"); "Parar e salvar" não conta. Com todos feitos, abrir de novo monta os N de novo. **O dia de estudo vira às 3h da manhã** (`HORA_VIRADA_DIA`): sessão da 1h ainda é do dia anterior. Regra em `diaDeEstudo`, `blocosFeitosNoDia` e `montarPorConfig` (`motor/metaHoras.ts`).
- **Horas no dia** (Ajustes > "Montar o dia por horas"): em vez de N blocos, a pessoa diz as horas (ex.: 4h; de meia em meia hora). O app pega as vagas do ciclo até a soma passar das horas e marca o ponto onde a meta cai com um **risco dourado suave no anel** da caveira. O quadro "Falta no dia" vira **"Falta p/ meta"** até bater. O que já foi estudado hoje conta. Chegando na marca: o relógio para, toca a sirene, a voz fala (se ligada), e aparece o aviso **"Carga horária diária BATIDA!"** com dois botões: **Continuar até o fim do bloco** ou **Parar aqui** (igual a "Parar e salvar"). Recarregar a página não repete o aviso. Regra em `motor/metaHoras.ts`.
- **Sobra pequena em matéria de conta:** em matéria marcada como **de conta** (`deConta`, no cadastro), se a vaga ficou parada num dia anterior faltando **menos** que a tolerância de "Finalizar bloco faltando pouco" (padrão 15; desligado = nunca), no dia seguinte ela conta como **concluída** e a vez vai para a próxima vaga. O que foi salvo fica como estava; o Histórico mostra uma linha "concluída (sobravam N min)" (sessão de 0 min) e o **Desfazer** dela devolve a vaga. As outras matérias continuam "faltam N". O app confere ao abrir, ao voltar para a tela e a cada 5 min, só com os dados confirmados pela nuvem (gate `nuvemConfirmada`) e com o cronômetro fechado. Regra em `motor/sobra.ts`.
- Fim de bloco: sirene ou a música da pessoa, voz (se ligada), aviso grande "1/3". A sessão é gravada, o ciclo anda e o relógio **para** até a pessoa salvar ou pular o registro. O último bloco do dia não precisa pausar.
- Fim do dia: alarme repetindo até **Calar a caveira**.
- **Pausar/Retomar**: pausa não conta.
- **Parar e salvar**: guarda os minutos; o ciclo NÃO anda.
- **Finalizar bloco**: pede confirmação, encerra com o tempo feito ("encerrou antes") e o ciclo anda.
  - **Faltando pouco conta inteiro:** se faltar MENOS que a tolerância dos Ajustes ("Finalizar bloco faltando pouco": Desligado, 5, 10 ou 15 min; padrão 15), a sessão conta o bloco inteiro e fica "completou". Ex.: 43 de 50 → 50. Os minutos do relógio ficam em `minutosReais` e aparecem no Histórico ("43 no relógio"). Revisão usa o tempo do bloco de revisão (padrão 45). Só vale para "Finalizar bloco", nunca para "Parar e salvar". Regra em `motor/blocoInteiro.ts`.
- Não dá para trocar leitura ↔ revisão tocando no bloco. Matéria em guerrilha já é revisão, automaticamente.
- Fechou ou recarregou sem querer: o cronômetro reabre onde parou, no mesmo aparelho.
- **App fechado não conta tempo.** Com o relógio rodando, o app guarda um "sinal de vida" a cada 10 s e na hora em que a aba fecha. Ficou mais de **5 min** sem sinal (aba ou navegador fechado, PC dormindo): o tempo **para no último sinal** e nenhum bloco é dado como terminado. Ao voltar, aparece o aviso **"Cronômetro parado às 20:28"** com três botões: **Retomar agora**, **Deixar parado** e **Eu estava estudando: contar esse tempo**. Regra em `caveira/ausencia.ts`. **Limite:** com a aba aberta e o PC ligado, o relógio continua; para esse caso existe o **Desfazer** do Histórico (5.6).
- Voz: usa as vozes do aparelho; **desligada por padrão** (liga nos Ajustes).

**Fim do bloco** (`RegistroAula.tsx`). Quem escolhe a tela é a **etapa da aula** (3.5), e a linha da etapa aparece no topo de todas:
- Lendo, mas com revisão atrasada: **"O que você fez neste bloco?"**, com "Li a teoria" e "Fiz revisão atrasada". O app pergunta, não adivinha.
- Etapa Questões (A), Revisões ou Só revisões: **"Registrar a revisão"** (ou **"Registrar as questões (Grupo A)"**). Já vem a revisão do próximo passo; com mais de uma pendente, a pessoa escolhe qual fez. Pede **questões feitas, acertos, "Ainda não concluir"** (soma, mas continua pendente) e **observações**; célula em andamento tem "Concluir agora". **Sem Parei em.** No topo, **"Hoje você já registrou em [matéria]"** lista o que entrou no dia, para não lançar duas vezes. Salvar usa a mesma ação do "Registrar" do Hoje e liga o registro à sessão do bloco. Links: "Abrir a Revisão" e "Não é isso: estudei aula (leitura) neste bloco".
- Etapa Leitura ou Aula nova: aula (já vem a da etapa), PDF (página inicial e final) ou vídeo, **"Terminou a teoria desta aula?"** com **Ainda não** e **Sim, terminei** (sem resposta pronta), e observações. Com **Ainda não**, só **"Questão onde parou"** (não conta); com **Sim, terminei**, **questões feitas e acertos**, grupo e **"Ainda não concluir"**. Com menos de 15 no A, a célula fica pendente sozinha ("faltam N"). Link "Não é isso: fiz questões ou revisão neste bloco".
- Sessão atual fechada e nada pendente: é a tela de leitura, já com a aula nova marcada (`leituraDaProxima`). Salvar a leitura dessa aula abre a próxima sessão antes, igual ao botão.
- Guerrilha: assunto, questões e acertos.

Registro, observação e Parei em vão para a sessão daquele bloco, achada pelo início do bloco. O registro guarda `sessaoId`.

**Parei em:** aula, material, página e questão, só na tela de aula (leitura) do fim do bloco. PDF: a aula escolhida, a **página final** (ou a inicial, se só ela) e a questão onde parou. Vídeo: o "até onde assistiu" vira o material. É só um marcador, guardado à parte em `materia.pareiEm` e na sessão daquele bloco. A questão é a do meio do PDF e **não conta**. Não muda fase, sessão nem revisão. Abrir sessão não apaga; o botão "Limpar" do Hoje limpa a linha, e o Histórico continua com ela.

### 5.3 Matérias

A aba começa vazia: "Nenhuma matéria ainda" e o botão **Nova matéria**.

**Cadastrar uma matéria** (janela "Nova matéria"):

- **nome**;
- **minutos** de cada vaga no ciclo (a pessoa escolhe; o app não tem tempos fixos);
- **modo**: ciclo de 4 grupos ou guerrilha;
- **matéria de conta** (`deConta`): liga a regra da sobra pequena (5.2);
- **questões na prova** (`questoesProva`) e **parte da prova** (`parteProva`, texto livre; vazio = prova única): só aparecem com a nota estimada ligada (5.8).

Ao salvar, o app cria a matéria (`criarMateria`) e a põe no ciclo (`adicionarAoCiclo`). O id vem do nome, sem acento.

**Editar a matéria** (tocar nela): nome, matéria de conta e prova (`editarMateria`; o id nunca muda), **Tirar do ciclo** (com confirmação; `tirarDoCiclo`) e **Arquivar matéria** (com confirmação; `arquivarMateria`: tira todas as vagas e marca `arquivada`, sem apagar nada; some do ciclo, de "Adicionar matéria ao ciclo" e do aviso de atraso; embaixo da lista, "Arquivadas" tem **Desarquivar**, que só tira a marca, e a matéria volta por "Adicionar matéria ao ciclo"). Cada linha mostra tempo, total de aulas, aula atual, % feito e previsão de término pelo ritmo ("Sem aulas" quando a matéria não tem nenhuma). Dá para mudar a ordem do ciclo e os minutos de uma vaga.

**Adicionar e organizar aulas** (nos detalhes da matéria). Matéria ainda sem aulas mostra no lugar o botão **Adicionar aulas** (que abre a mesma janela), sem o contador de aula atual. Matéria em guerrilha não tem o campo de colar: a janela manda para a aba Guerrilha.

- **Colar aulas:** "Cole as aulas, uma por linha". Uma linha como "Aula 01 - Tema" vira rótulo e tema (`adicionarAulas`). As aulas entram no fim da fila.
- **Juntar aulas:** marcar 2 ou mais aulas ainda não abertas e sem registro e tocar em **Juntar** (`juntarAulas`).
- **Tirar aula:** só vale para aula ainda não aberta e sem registro. A aula fica guardada como `apagado: true` e some das telas (`tirarAula`).
- **Ficha da aula:** **nome** e **tema** da aula (dá para corrigir; o nome não pode ficar em branco), tem questões ou não, PDF ou Site, onde fazer as revisões (B, C, D), **incidência** (opcional, em %; vazio = "sem dado"), **faixa laranja** de baixa prioridade e observação.
- **Mudar ordem das aulas:** muda só o futuro da fila (`AulasMateria.tsx`).

**Colocar em guerrilha:** nos detalhes da matéria, com confirmação. A matéria passa para a Tática de Guerrilha (selo "Guerrilha", Hoje só com o próximo assunto), toda vaga dela no ciclo fica com **45 min** e a aba dela na Guerrilha sai de "Matérias ocultas". Aulas, fila, registros e a vez do ciclo não mudam. O botão some quando a matéria já está em guerrilha; não há botão para voltar (ação `colocarEmGuerrilha`).

### 5.4 Revisão

Abre na matéria da vez. Duas visões, e o app lembra a última: **Por aula** (uma linha por aula, com total por aula e por matéria) e **Por sessão** (uma linha por sessão da fila; cada célula feita mostra o número da aula, o % de acerto e acertos/feitas). Só a próxima célula da sequência fica destacada. Tocar numa célula: Nula, Lançar valor, Desfazer, "Ainda não concluir". Com 2 ou mais lançamentos com números na mesma célula, cada um mostra o próprio % (ex.: 8/19 · 42%); com 1 só, não.

### 5.5 Tática de Guerrilha

A Guerrilha começa vazia, e a tela explica como começar. Toda matéria em guerrilha tem a sua aba, mesmo sem nenhum assunto, com o botão **+ Adicionar assunto** (nome, incidência opcional em %, base de questões e "fora do edital").

- Uma lista por matéria, do maior % de incidência para o menor, com os "fora do edital" no fim. Assunto sem incidência fica no fim do grupo, como "sem dado". Dá para ocultar abas ("Matérias ocultas").
- **Abre na matéria da vez:** se a matéria da vez no ciclo está em guerrilha, a aba já abre na lista dela e rola até o assunto da vez. Senão, abre na primeira aba.
- **Assunto da vez com contorno azul** e o selo "da vez": o que o Hoje mostra (o escolhido em "Trocar assunto", senão o próximo da volta). Uma conta só para as duas telas: `assuntoDaVez` (`motor/guerrilha.ts`).
- **Volta:** passar uma vez por todos os assuntos com % mínimo ou mais (padrão 5%), do maior para o menor. Terminou, começa outra. As apostas "fora do edital" com base grande o bastante (questões ≥ 5% da base do edital da matéria) entram depois de todos os do edital, da maior base para a menor. "Tirar da volta" vale para elas também. O Hoje sugere o próximo; "Trocar assunto" escolhe outro até a pessoa registrar.
- Tocar no assunto: cada vez, o total, Registrar (com data), Editar e Excluir. Em Editar ficam nome, incidência, base e "fora do edital". Assunto excluído só ganha `apagado`.
- Emoji: ⚪ nunca, 🔴 abaixo de 60%, 🟡 de 60% até a meta, 🟢 a partir da meta. Guerrilha: soma dos acertos ÷ soma das feitas, sem peso.

### 5.6 Histórico

Resumo (hoje e 7 dias), "Última coisa que estudei", sessões com filtro de matéria e período (com o registro do bloco e o Parei em), questões registradas e caderno de observações.

**Desfazer sessão:** cada sessão tem o botão **Desfazer**, com confirmação. A sessão sai do tempo estudado (resumo, gráficos de tempo e a conta das "Horas no dia") e fica guardada em `sessoesDesfeitas` (nunca se apaga). **Se for a sessão mais recente, o ciclo volta como estava antes dela:** a vez volta para a vaga da sessão, com os minutos que ela já tinha. Dá para desfazer uma depois da outra, da mais nova para a mais antiga. Sessão mais antiga, com outras depois: só o tempo sai; o ciclo não muda. Regra em `voltarSessao` (`motor/ciclo.ts`).
- Com o cronômetro aberto o botão avisa para fechar antes.
- **O que o Desfazer NÃO faz:** não tira as questões registradas no bloco (isso é na aba Revisão), não desfaz o registro de aula (fase, "Parei em", sessão da fila aberta). Se a pessoa usou "Trocar matéria" antes de desfazer, a ordem das vagas fica como a troca deixou: arrumar em Matérias.

**Corrigir minutos:** botão em cada sessão (menos nas puladas). A pessoa digita quantos minutos estudou de verdade (ex.: o relógio contou 70, estudou 30). A sessão fica com o valor novo e mostra "corrigido (eram 70)". **Na sessão mais recente o ciclo é refeito** (`corrigirSessao`, `motor/ciclo.ts`): chegou no tempo que faltava → "completou" e a vez fica na matéria seguinte; ficou abaixo → "parcial" e a vez volta para ela com os minutos certos. Se a pessoa tinha **finalizado** o bloco antes da hora ("encerrou antes"), continua assim. Sessão mais antiga: só o tempo muda. Zero não vale: para tirar tudo é o Desfazer.

**Sessões desfeitas:** quando há alguma, o Histórico mostra a lista "Sessões desfeitas (N)", fechada, com **Trazer de volta**. A sessão volta para o tempo estudado, no lugar dela pela data, e **o ciclo não muda**.

### 5.7 Desempenho (Gráficos e Prioridades)

Uma aba só, **Desempenho**. Hoje ela mostra só os **Gráficos**: a abinha **Prioridades** está **oculta** (`prioridades: false` em `src/recursosOcultos.ts`; o código continua), porque depende de campos da nota estimada e confunde. Ligado, a aba volta com as duas abinhas, **Gráficos** (abre nela) e **Prioridades**.

- **Gráficos:** desempenho geral, por matéria e por grupo, por dentro de cada matéria, guerrilha, tempo por dia/semana, tempo por matéria e calendário de dias estudados. Barras ou pizza em Ajustes.
- **Prioridades** (oculta por enquanto; só aparece ligando o interruptor e, para a nota, com a nota estimada ligada, ver 5.8): nota estimada na prova (questões da matéria x % de acerto, com um bloco por parte da prova; sem parte, um bloco só) e "Onde ganhar mais pontos".

### 5.8 Ajustes (pelo ícone do perfil)

Tema e tamanho da letra (por aparelho), **Primeiros passos**, blocos no dia, **montar o dia por horas** (horas no dia, com a prévia), bloco de revisão (min), **finalizar bloco faltando pouco** (Desligado, 5, 10 ou 15 min; padrão 15), som, voz (desligada por padrão), música, nome do grupo no cartão, forma dos gráficos, **data da prova** (opcional, com "Limpar data"), **nota estimada**, cópia de segurança, espaço na nuvem (só com login Google) e, no fim, os links **Sobre o app** (`public/sobre.html`) e **Política de privacidade** (`public/privacidade.html`, página estática: dados no aparelho e, só com login Google, no Firestore; sem anúncios nem analytics; o que o Firebase guarda no login; explica também como apagar os dados e que o botão da nuvem apaga também o cadastro de login; se isso falhar, o pedido é feito pelo e-mail de contato).

**Apagar meus dados da nuvem** (só aparece com login, na área da conta): botão vermelho. Pede confirmação ("Isso apaga para sempre...", explicando que apaga os dados da nuvem e o cadastro de login neste app, não a conta Google). Ao confirmar, o Google pede para confirmar a conta de novo (`reauthenticateWithPopup`); se falhar ou for cancelado, nada é apagado e a pessoa continua conectada ("Nada foi apagado"). Com a conta confirmada, o envio automático para a nuvem é parado (para não regravar), todas as partes de `users/{uid}/dados` são apagadas de uma vez (lote) e o cadastro de login é apagado (`deleteUser`, que já encerra a sessão). Se só o cadastro falhar, os dados já sumiram: o envio segue parado, o app sai da conta e mostra um aviso dizendo que o pedido para apagar o cadastro está na Política de privacidade. Depois pergunta **"Apagar também os dados deste aparelho?"**: **Sim** zera tudo e o app volta a ficar vazio; **Não** continua só neste aparelho com os dados que já estavam aqui. Se der erro: mostra a mensagem, religa o envio e a pessoa continua conectada. É a única exceção à regra de não apagar dados (pedido explícito da pessoa, exigência das lojas de aplicativos). Código: `apagarNuvem` (`dados/nuvem.tsx`), `zerarTudo` (`dados/estado.tsx`), componente `Conta` (`telas/Outras.tsx`).

**Nota estimada** (oculta por enquanto junto com a Prioridades: o interruptor, o tutorial e os campos de prova na matéria não aparecem; antes, interruptor desligado por padrão): liga a Prioridades e os campos de prova no cadastro de matéria. Um **tutorial** nos Ajustes explica o passo a passo: ligar o interruptor, cadastrar em cada matéria quantas questões ela tem na prova e a qual parte ela pertence, e depois ver a nota estimada na aba Desempenho > Prioridades.

---

## 6. Fluxos que têm que funcionar

1. **App vazio:** abrir sem dados → Hoje mostra "Primeiros passos" → Matérias > Nova matéria → colar as aulas → a matéria entra no ciclo.
2. **Estudo parcial:** Estudar → 30 min → Parar e salvar → Hoje mostra "30 de 70 · faltam 40" na MESMA matéria; o histórico tem a sessão "parcial".
3. **Bloco completo:** fim do bloco → sessão gravada → ciclo anda → registro → cronômetro segue no próximo bloco.
4. **Registrar questões:** Registrar A da aula 07 (15 e 11) → célula colorida → sai das pendências.
5. **Próxima sessão:** sem pendências → o Hoje já mostra a leitura da aula nova como próximo passo → Começar leitura → a sessão abre (soma 1 em "aula atual") e o cartão vira o de leitura normal, com "Terminei a teoria".
6. **Grupo A adiantado:** sessão fechada + registrar o A da próxima → a sessão abre sozinha e aparece a revisão que falta.
7. **Fantasma:** a próxima da fila é "—" → sessão só com revisões.
8. **Terminar a matéria:** Matérias > tocar na matéria > Colocar em guerrilha → 45 min no ciclo, aba na Guerrilha → Hoje mostra só o próximo assunto.
9. **Fora de ordem:** Matérias > tocar na matéria > Adicionar e organizar aulas > mudar a ordem do futuro → as revisões futuras se recalculam; o passado não muda.
10. **Sem internet:** tudo funciona; quando voltar, sincroniza. Instalado pelo navegador (build), abre mesmo sem internet depois de ter sido aberto uma vez com internet.
11. **Parei em:** preencher no fim do bloco de aula → dentro do cartão da aula no Hoje (também com o cronômetro aberto) e no Histórico; números e revisões iguais.
12. **Finalizar faltando pouco:** 43 de 50 → Finalizar bloco → a pergunta avisa "conta o bloco inteiro: 50 min" → histórico "50 de 50 min · 43 no relógio", "completou", ciclo anda. Faltando 15 ou mais (com tolerância 15), fica o tempo real e "encerrou antes".
13. **Horas no dia:** Ajustes > Montar o dia por horas, 4h → Estudar → risco dourado no anel → na marca, aviso "Carga horária diária BATIDA!" → Continuar ou Parar aqui.
14. **Etapa da aula:** com a teoria terminada e o Grupo A por fazer, o Hoje mostra "Etapa · Aula 01 · Teoria terminada · falta o Grupo A" → Finalizar bloco → abre a tela de questões (sem página) → "Não é isso: estudei aula" → tela de leitura com a aula marcada e "Teoria desta aula: já terminada" → salvar só a página não devolve a aula para Leitura.
15. **Juntar e tirar aula:** Matérias > Aulas > marcar 2 aulas não abertas > Juntar (vira uma, no lugar da primeira); Tirar numa aula não aberta (some das telas, fica `apagado`).
16. **Data da prova:** Ajustes > Data da prova → Hoje mostra "Faltam N dias para a prova"; Limpar data tira a linha.
17. **Nota estimada (oculta por enquanto):** Ajustes > ligar a nota estimada → cadastrar questões e parte da prova nas matérias → Desempenho > Prioridades mostra a nota por parte.
18. **Apagar meus dados da nuvem:** entrar com login > Ajustes > "Apagar meus dados da nuvem" → confirmar → o Google pede para confirmar a conta → os dados da nuvem e o cadastro de login somem e o app sai da conta (se o cadastro falhar, aparece um aviso) → responder "Apagar também os dados deste aparelho?" (Sim: app vazio; Não: fica só neste aparelho). Com erro nos dados, ou se a conta Google não for confirmada, mostra a mensagem e continua conectado.

---

## 7. Recursos ocultos (no código, sem botão)

Três recursos existem no código mas ficam desligados em `src/recursosOcultos.ts` (`notes`, `tec`, `cadernoErros`, todos `false`). Com `false`, nenhum botão, aba, campo ou link deles aparece em nenhuma tela. Serão ligados quando os apps parceiros forem públicos.

- **Notes** (app de notas de PDF): botões "Abrir no Notes" e "Pôr link do caderno no Notes" e o campo na ficha da aula.
- **Links do TEC** (site de questões): caderno da aula, caderno do assunto, "Nomes no TEC" e a tela que recebe um link de registro de questões (`#registrar?...`, lida por `lerLinkTec`, tela `RegistroTec.tsx`). Nada é salvo sem a pessoa apertar Salvar; o app apaga o `#` assim que lê.
- **Caderno de erros por pasta:** abinha "Caderno de erros" da Guerrilha, que lê arquivos `.md` de uma pasta escolhida pela pessoa (só no Chrome do PC, pela File System Access API), mostra cada frase em cartão e tem "Li hoje" e o tempo de leitura. Leitura em `motor/cadernoErros.ts`; pasta em `dados/pastaCaderno.ts`; tela em `telas/CadernoErros.tsx`.

---

## 8. O que não existe

- Planilhas: não há ponte, envio nem importação.
- App de celular (Android/iOS): só no navegador.
- Cronômetro continuar em outro aparelho (fica no aparelho), relógio em segundo plano com Worker e notificação do sistema.
- Voz neural baixada: só a voz do aparelho.

Testes: toda mudança precisa passar em `npm test`. Caso novo de regra = teste novo, escrito antes do código.
