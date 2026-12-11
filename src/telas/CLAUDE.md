# src/telas — as telas e o visual

## O que faz

Mostra o que o motor calcula e chama as ações de `src/dados/estado.tsx`. Nenhuma regra mora aqui. O que cada tela mostra, em detalhe, está no `SPEC.md` §5.

## Arquivos

- `Hoje.tsx` — a tela principal: "Agora no ciclo", "O que fazer em [matéria]" e o cronômetro embutido.
- `RegistroAula.tsx` — o **fim do bloco** (leitura, questões/revisão, pergunta, guerrilha).
- `EtapaLinha.tsx` — a linha "Etapa · Aula 08 · Lendo a teoria".
- `Revisao.tsx` — tabela de 4 grupos, "Por aula" e "Por sessão". Só questões: tocar na célula lança, anula ou desfaz.
- `Outras.tsx` — três telas no mesmo arquivo: **Matérias**, **Guerrilha** e **Ajustes**. `GuerrilhaTema.tsx` é o detalhe do assunto.
- `AulasMateria.tsx` — lista das aulas da matéria na ordem da fila; abre a `FichaAula.tsx` e a `ReordenarFila.tsx`. Fica em Matérias > tocar na matéria > "Adicionar e organizar aulas". A lista e a ficha usam a janela larga (`.alerta-card.largo`, 640 px) e os botões `.btn-destaque` (borda e texto na cor principal).
- `Historico.tsx`, `Graficos.tsx`, `GraficosTempo.tsx`, `Prioridades.tsx`.
- `Desempenho.tsx` — a aba Desempenho: hoje só os Gráficos; as abinhas "Gráficos" e "Prioridades" só aparecem com `RECURSOS_OCULTOS.prioridades` ligado.
- `Entrada.tsx` — login Google ou "Usar só neste aparelho".
- `Observacao.tsx`, `ondeParei.ts` (tudo sai do estado, sem caso fixo de matéria), `faixas.ts` (cores pelo % e metas), `frases.ts` (frases do dia).
- **Recursos ocultos** (desligados em `src/recursosOcultos.ts`: tudo `false`, nenhum botão, aba ou campo deles aparece):
  - `RegistroTec.tsx` — tela que recebe links de fora (`#registrar?...`).
  - `CadernoErros.tsx` — abinha "Caderno de erros" da Guerrilha: lê a pasta de cadernos pelo `src/dados/pastaCaderno.ts` e mostra o que `lerCaderno` (motor) devolve.
  - Abinha "Prioridades" (Desempenho), interruptor e tutorial da nota estimada (Ajustes) e campos de prova na matéria: tudo atrás de `prioridades`. Os textos de ajuda não citam a Prioridades.
  - Botões "Abrir no Notes" / "Pôr link do caderno no Notes" (Hoje e `FichaAula.tsx`) e os campos de caderno e "Nomes no TEC" da ficha.
  - Bloco "Recursos em teste" dos Ajustes (Substituir matéria; também o cartão no Hoje): atrás de `recursosEmTeste`. O "Espaço na nuvem" dos Ajustes só aparece com login.
- **Ajuda "i" e "Primeiros passos"**: o botão "i" e a caixa dos Primeiros passos ficam em `Ajuda.tsx`; todos os textos (de cada tela, dos Primeiros passos e do tutorial da nota estimada) ficam em `textosAjuda.ts`. Ao mudar o que uma tela faz, atualizar o texto dela nesse arquivo.
- Fora da pasta: `src/App.tsx` (abas, topo com o ícone do perfil e a janela dos Ajustes, avisos) e `src/tema.css` (todo o visual, com um comentário no começo de cada bloco).

## Como funciona

1. `App.tsx` mostra as abas: Hoje, Matérias, Revisão, Guerrilha, Histórico, Desempenho. O Hoje fica sempre vivo por trás das outras, por causa do cronômetro. **Ajustes não é aba:** abre pelo ícone de perfil no topo (`IconePerfil`, SVG com `--perfil-fundo` e `--perfil-boneco`), numa janela (`JanelaPerfil`, `.janela-perfil`, z-index 20: acima das abas e abaixo das `.alerta`, que os Ajustes abrem). Fecha no X, no Esc (só se não houver `.alerta` aberta) ou clicando fora.
2. O Hoje pergunta a `etapaDaMateria` e a `proximosPassos` (motor) o que mostrar.
3. Fim de bloco: o cronômetro chama o `RegistroAula`, que escolhe a tela por `telaFimDoBloco`.

## Regras e armadilhas

- **Nenhuma tela decide sozinha a etapa** (leitura, Grupo A ou revisão): perguntar ao `src/motor/etapa.ts`.
- **Nenhuma tela guarda matéria, aula ou prova escrita no código:** tudo vem do estado.
- **Três temas** (Leve = padrão, Noite, Caveira), escolhidos por aparelho. Toda cor nova é variável CSS definida nos três. Conferir as telas nos três.
- **Tem que ficar bom** em celular dobrável fechado (estreito) e aberto (quase quadrado), no tablet deitado e no PC.
- **Cronômetro no celular:** a linha de botões (Iniciar, Parar e salvar) fica grudada no pé da tela (`position: sticky` em `tema.css`), para o Iniciar aparecer sem rolar.
- **Hoje no PC sem barra de rolagem dentro das colunas.** Não voltar a dar altura fixa às colunas: com o cronômetro aberto, quem encolhe é a caveira (`tema.css`, bloco "PC com o cronômetro aberto"). Conferir com letra Média numa tela de 1048×863 e com o zoom do Chrome baixo.
- **Aula de baixa prioridade** = faixa laranja pastel `rgb(255, 219, 178)`, só cor, sem texto.
- **Aula sem % (`incidencia: null`) mostra "sem dado"** no chip do Hoje, na Revisão ("- sem dado"), na lista de aulas e na ficha. Nunca mostrar 0% para aula sem dado.
- **Incidência baixa:** NÃO mostrar aviso "Baixa incidência… Fazer ou pular?". O % continua no cartão; pular é em Registrar > "Pular (0 e 0)".
- **Matéria em guerrilha** não mostra revisões de 4 grupos no Hoje.
- **Link nunca grava nada sem apertar Salvar.** Um envio novo, com o anterior ainda não salvo, toma o lugar dele na tela (não há fila). (Só vale com o recurso oculto ligado.)
- **Parei em:** fica dentro do cartão da aula no "O que fazer em" (não no "Agora no ciclo" nem na coluna do cronômetro). Mostra só página, questão e data. **Só aparece no cartão da aula em que foi salvo** (`pareiNoCartao`); sem cartão, aparece embaixo do título com o nome da aula. "Limpar" pede confirmação. Com Parei em da mesma aula, o chip "parou na pág." some. O fim do bloco de revisão não pergunta Parei em. No fim do bloco de leitura **não há campos próprios de Parei em**: ele sai das páginas de cima e da "Questão onde parou" (`pareiDoRegistro`). Não pôr de volta página, questão ou material repetidos.
- **Fim do bloco de leitura:** "Terminou a teoria?" fica logo depois das páginas. "Ainda não" mostra só "Questão onde parou"; "Sim, terminei" (ou teoria já terminada) mostra questões feitas e acertos.
- **Última anotação:** fica no "Agora no ciclo" e na coluna do cronômetro, com rótulo pequeno (aula e data) em cima e o texto embaixo.
- **Blocos feitos hoje:** o Hoje passa `blocosFeitosNoDia` e `diaDeEstudo` (dia vira às 3h) para `montarPorConfig`; Ajustes mostra a prévia em `BlocosFeitosHoje` (`Outras.tsx`). Não contar blocos na tela de outro jeito.
- **Horas no dia:** o risco dourado (`--meta-dia`) fica só no anel da caveira, nunca dentro do bloco.
- **Sessão fechada e nada pendente:** o Hoje mostra a leitura da aula nova com "Começar leitura". Mostrar não muda os dados; só o botão abre a sessão.
- **Avisos no topo** (`App.tsx`): espaço da nuvem, "Sem resposta da nuvem ainda" (só depois de 6 s) e matéria atrasada ("Recolocar" / "Deixar como está"). O aviso de atraso só aparece com os dados confirmados pela nuvem e nunca muda nada sozinho.
- **Nota estimada e "Onde ganhar pontos"** ficam na abinha Prioridades, dentro de Desempenho. Não pôr de volta nos Gráficos. **Prioridades** tem um bloco por parte da prova (`NotaEstimada.partes`); sem parte, um bloco só.
- **App vazio e cadastro:** a aba Matérias, sem matérias, mostra "Nenhuma matéria ainda…" e o botão "Nova matéria" (janela com nome, minutos, modo, matéria de conta e, com a nota estimada ligada, questões e parte da prova; ao salvar chama `criarMateria` e depois `adicionarAoCiclo`). A janela da matéria (`EditarAulaAtual`, `Outras.tsx`) edita nome, conta e prova, e tem "Tirar do ciclo" e "Arquivar matéria", ambos com confirmação (as arquivadas ficam em "Arquivadas" embaixo da lista, com "Desarquivar"). A coluna "Termina" mostra "Sem aulas" quando a matéria tem 0 aulas. Matéria sem aulas mostra o botão "Adicionar aulas" no lugar do contador "Em que aula você está"; em guerrilha, o texto manda para a aba Guerrilha. A aba Guerrilha cria a aba de toda matéria em guerrilha, mesmo sem assunto (teste `adicionarAulas.test.tsx`). `AulasMateria.tsx`: "Cole as aulas, uma por linha", marcar 2 ou mais e "Juntar", e "Tirar" (só aula não aberta); a lista esconde `aula.apagado`. A Guerrilha vazia explica como começar. Ajustes tem "Data da prova (opcional)" com "Limpar data" e o interruptor da nota estimada (padrão desligado). O Hoje mostra "Faltam N dias para a prova" (só com data) e, com o ciclo vazio, "Cadastre suas matérias na aba Matérias."
- **Apagar meus dados da nuvem:** botão (`.perigo`) no componente `Conta` de `Outras.tsx`, só com login. Confirma (texto explica que apaga também o cadastro de login e que o Google pede para confirmar a conta), chama `nuvem.apagarNuvem()` (conta Google não confirmada = "Nada foi apagado"; cadastro não apagado = `window.alert` explicando e remetendo à Política de privacidade), depois pergunta "Apagar também os dados deste aparelho?" (Sim = `zerarTudo`; Não = `nuvem.usarLocal()`). Erro aparece em `.erro-apagar`.
- **Links "Sobre o app" e "Política de privacidade"** no fim dos Ajustes (`Outras.tsx`): abrem `public/sobre.html` e `public/privacidade.html`. A tela Entrar (`Entrada.tsx`) tem o link "O que é e como funciona" para a `sobre.html`. Link dentro de `.vazio` herda a cor do texto (`tema.css`). Texto da política só nesse arquivo, com o e-mail de suporte do app na seção Contato.
- **Texto que manda para os Ajustes** escreve o caminho: "ícone do perfil, no topo > Ajustes > ..." (ex.: aviso de espaço da nuvem).
- **Histórico > Desfazer:** tira a sessão do tempo e, se for a mais recente, devolve o ciclo. A tela só confirma e chama `desfazerSessao`; com o cronômetro aberto ela avisa para fechar antes. Não desfaz questões nem registro de aula. **Corrigir minutos** pergunta o número num `window.prompt` e **Sessões desfeitas** (lista fechada, só aparece se houver) tem o "Trazer de volta".
- **Histórico, sobra fechada:** sessão com `sobra` mostra só o chip "concluída (sobravam N min)", sem "0 de N min" e sem "Corrigir minutos" (é 'pulou'); o Desfazer funciona.
- **Não dá para trocar leitura ↔ revisão tocando no bloco.**
- **A organização das aulas (ficha e ordem da fila) fica em Matérias, não na Revisão.**
- **Colocar em guerrilha** (`EditarAulaAtual` em `Outras.tsx`): botão com confirmação na janela da matéria; só chama `colocarEmGuerrilha`. Some se a matéria já está em guerrilha.
- **Aba Guerrilha:** abre na aba da matéria da vez no ciclo quando ela está em guerrilha e rola até o assunto da vez; esse assunto tem contorno azul (`li.da-vez`, cor `--guerrilha-vez`, definida nos três temas) e o selo "da vez". O assunto sai de `assuntoDaVez` (motor), o mesmo do cartão do Hoje; não calcular de outro jeito na tela.
- **Caderno de erros (oculto):** `parte` em `Guerrilha()` (`Outras.tsx`) com as abinhas "Assuntos" | "Caderno de erros"; só funciona no Chrome do PC (em outros navegadores aparece "Este navegador não deixa ler pastas"). Lê o arquivo de novo a cada abertura; a matéria acha a pasta por `pastaDaMateria`. `MostrarCaderno` em `CadernoErros.tsx`: cartão por frase (selos 2x e tipo, texto partido na 1ª "→", "anotei · li") e botão "Li hoje" (o 2º clique chama `desmarcarFraseCaderno`). O clique chama `lerFraseCaderno` e depois grava o .md com `marcarLidoNoMd` (relê o arquivo antes; pede `readwrite` com `pedirEdicao`). Faixa "Tempo para ler tudo" (`resumoTempos`) com "Começar a leitura" / "Terminei" / "Cancelar" (`salvarTempoCaderno`); o começo fica em `ciclo-estudos:caderno-leitura` (localStorage). Cores só das variáveis que já existem nos três temas.
- O significado dos nomes (etapa, fase, ondeParei, Parei em, sessão) está em `src/motor/CLAUDE.md`, "Nomes que confundem".
- **Janelas (`.alerta`)**: o gancho `useJanelasAcessiveis` (`janelasAcessiveis.ts`, ligado no `App`) cuida de todas: Esc fecha a de cima (clica no fundo, então só fecha as que já fecham ao tocar fora), Tab fica dentro, põe `aria-modal`, nome pelo título e foco. Janela nova com `className="alerta"` já ganha isso, sem código extra.

## Pendências

- Separar os arquivos grandes: `Outras.tsx` (cerca de 945 linhas, três telas), `Hoje.tsx` (cerca de 840) e `tema.css` (cerca de 1140).
