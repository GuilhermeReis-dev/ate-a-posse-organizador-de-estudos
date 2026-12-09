# src/dados — estado e nuvem

## O que faz

Guarda tudo o que o app sabe e define cada ação (registrar questões, terminar bloco, abrir sessão, cadastrar matéria…). Grava no navegador e, com login, no Firestore.

## Arquivos

- `estado.tsx` — o estado (`EstadoApp`), todas as ações (`reduzir`) e `estadoVazio()`: o app começa **vazio** (sem matérias, ciclo sem vagas, sem temas). Testes em `estado.test.ts`: descrevem o que cada ação faz.
- `nuvem.tsx` — Firestore: grava só as partes que mudaram e recebe as dos outros aparelhos. Diz quando a nuvem já respondeu (`confirmada`, `nuvemConfirmada`). Mede o espaço usado. Testes em `nuvem.test.tsx` (dois aparelhos de mentira), `nuvemSemFirebase.test.tsx` (sem `.env.local`) e `gateNuvem.test.tsx` (o `fecharSobra` só roda depois do `nuvemConfirmada`).
- `firebase.ts` — liga o Firebase. A configuração vem do `.env.local` (`VITE_FB_*`), que não vai para o git. Sem ele, `firebaseConfigurado` é `false` e o app roda só neste aparelho.
- `substituicao.ts` — "Substituir matéria" (recurso em teste, ligado em Ajustes).
- `temaAparelho.ts` — tema por aparelho e troca automática para o Noite (19:00 às 06:00).
- `seguranca.test.ts` — testes de segurança dos dados (aberturas, recolocar, versões).
- **Apagar a nuvem:** `apagarNuvem` (no tipo `Nuvem`, em `nuvem.tsx`) primeiro confirma a identidade (`confirmarIdentidade`, `reauthenticateWithPopup`; falha = erro `ErroIdentidade`, nada apagado), para o envio automático (ref `envioParado`, para não regravar), apaga todas as partes de `users/{uid}/dados` num lote (`writeBatch`) e apaga o cadastro (`apagarCadastro`, `deleteUser`); com erro nos dados, religa o envio e continua conectado. Se só o cadastro falhar: envio segue parado, `sair()` e devolve `{ cadastroApagado: false }` sem lançar. `zerarTudo` (`estado.tsx`) volta o estado a `estadoVazio()` e regrava o localStorage vazio. É a única exceção à regra de não apagar dados. Teste: `apagarNuvem.test.tsx`.
- `pastaCaderno.ts` — (oculto por `src/recursosOcultos.ts`) lê a pasta de cadernos de erros no Chrome do PC (File System Access API) e grava o .md só para o "Li hoje" (`gravarArquivoCaderno`; permissão `readwrite` pedida no clique por `pedirEdicao`). A pasta escolhida fica no IndexedDB do aparelho (`ciclo-caderno-erros`), não no estado e não na nuvem.

## Como funciona

1. A tela chama `agir({ tipo: ... })`. O `reduzir` devolve o estado novo.
2. O estado é gravado no navegador (`ciclo-estudos:v1`) a cada mudança.
3. Com login, `nuvem.tsx` grava as partes que mudaram em `users/{uid}/dados/{parte}` = `{ v, em }`, todas juntas (lote).
4. Chegou algo de outro aparelho: `juntarDaNuvem`. Listas que só crescem são juntadas pelo id; nas matérias, a que chegou numa sessão anterior à daqui não entra (`mesclarMaterias`); o resto fica com o que chegou.

Os detalhes (partes, o que junta, riscos conhecidos, restaurar cópia) estão no `SPEC.md` §4.

## Regras e armadilhas

- **Gate da nuvem (`nuvemConfirmada`) e `fecharSobra`.** Ação que grave dados e rode sozinha (sem o usuário clicar) deve esperar `nuvemConfirmada` (sem login, ou a nuvem já respondeu nesta abertura), nunca `situacao === 'pronto'` sozinho: o primeiro aviso do Firestore pode vir só do que estava no aparelho, e gravar dados velhos por cima da nuvem apagaria o que outro aparelho fez. O exemplo é o `fecharSobra`: um `useEffect` no `ProvedorEstado` confere `sobraParaFechar` ao abrir, ao voltar para a tela e a cada 5 min, só com `nuvemConfirmada` e o cronômetro fechado (`ciclo-estudos:cronometro`). O `reduzir` refaz a conta, anda o ciclo (`encerrarAntes`) e grava uma sessão de 0 min `resultado: 'pulou'`, `sobra: true`, `planejado` = o que faltava (assim o Desfazer devolve a vaga). Dois aparelhos fora da internet ao mesmo tempo podem gravar a linha duas vezes (o ciclo anda uma vez só, pela versão). Sempre com teste.
- **Nunca apagar registro de verdade:** "desfazer" move para a `lixeira` com `apagado: true`. Sessão do cronômetro desfeita (`desfazerSessao`) vai para `sessoesDesfeitas` com a mesma marca e não volta de outro aparelho. Só a ÚLTIMA sessão devolve o ciclo (`voltarSessao`); as outras só perdem o tempo.
- **Corrigir minutos** (`corrigirMinutosSessao`): guarda o valor de antes em `minutosAntes` e tira o `minutosReais`; só a última sessão refaz o ciclo (`corrigirSessao`). **Trazer de volta** (`restaurarSessao`): a sessão volta com **id novo** e `restauradaDe`, e a desfeita NÃO sai de `sessoesDesfeitas` (se saísse, a lista de outro aparelho apagaria a sessão de novo). O ciclo não muda. Assunto da guerrilha excluído só ganha a marca.
- **A sessão atual de uma matéria nunca volta para trás por gravação de outro aparelho** (`mesclarMaterias`). Só restaurar cópia pode voltar. Ação nova que precise diminuir `sessaoAtual` tem que passar por outro caminho, senão os outros aparelhos desfazem.
- **Vez do ciclo e ajustes têm versão** (`estado.revs`, `carimbar`, `REV_DA_PARTE` em `nuvem.tsx`). Mudança feita aqui soma 1; o que chega com versão menor não entra; sem versão (app antigo) entra. `revs` NÃO é uma parte da nuvem: vai dentro do documento de `ciclo`, `substituicao` e `config`.
- **`aberturas`**: toda sessão aberta fica anotada. Sessão que já está na lista não soma 1 na aula atual de novo. **Recolocar** (`recolocarSessao`) refaz a conta no `reduzir` (não confia na tela) e só soma quando não há prova de abertura anterior. O app nunca recoloca sozinho: avisa e mostra a prova; quem aperta "Recolocar" é a pessoa.
- **`colocarEmGuerrilha`**: `modo: 'guerrilha'`, 45 min em toda vaga da matéria e tira `abaGuerrilha` de `config.abasOcultas`. Não mexe em fila, registros, aula atual nem na vez. Já em guerrilha com 45 min e aba visível: nada muda.
- **Registro de aula não devolve para Leitura** uma aula que já estava em Questões (`registrarAula`).
- **Abrir sessão com aula nova** soma 1 em `aulaAtual`, põe o `ondeParei` na aula nova em leitura. Sessão "—" e cauda não fazem isso.
- **Cadastro de matérias e aulas.** Ações do `reduzir`: `criarMateria` (id vem do nome, sem acento, com `-2` se repetir; não guarda minutos nem põe no ciclo: a tela chama `adicionarAoCiclo` depois), `editarMateria` (o id nunca muda; renomear troca o rótulo das vagas), `adicionarAulas` (linhas coladas; "Aula 01 - Tema" vira rótulo e tema; ids `a1`, `a2`…; entram no fim da fila), `juntarAulas` (2 ou mais aulas não abertas e sem registro; aula nova com id "a2+a3" e rótulo "Aula 12 + 13", as antigas ficam em `juntou`, no lugar da primeira), `tirarAula` (mesmas recusas; fica no catálogo com `apagado: true` e as telas escondem) `tirarDoCiclo` (ajusta o índice da vaga atual e zera `substituicao`) e `arquivarMateria`/`desarquivarMateria` (matéria criada por engano: tira todas as vagas pelo `tirarDoCiclo` e marca `arquivada`; nada é apagado; desarquivar só tira a marca, sem recolocar no ciclo). `aulaJaUsada` é exportada e a tela usa. Sempre com teste.
- **Mesclagem só olha o id e a sessão:** não existe lista de ids "de fábrica".
- **Config:** `dataProva` (AAAA-MM-DD; vazio = sem data) e `mostrarNotaEstimada` (padrão desligado).
- **Matéria** tem `deConta?`, `questoesProva?` e `parteProva?` (ver `src/motor/CLAUDE.md`); **Aula** tem `apagado?`.
- **`config.meta` igual a 0,7 vira 0,75 ao carregar** (`inicial()`), sobra de uma troca antiga de padrão. Se um dia a meta geral de 70% for desejada, tirar essa linha antes.
- **Sem o `.env.local` o login não funciona** (`firebaseConfigurado` é `false`): o app roda só neste aparelho.
- Fica só no aparelho: `ciclo-estudos:cronometro` (cronômetro rodando), `ciclo-estudos:cronometro-visto` (último sinal de vida dele), `ciclo-estudos:tema-aparelho`, `nuvem:local`, `revisao:visao`, a música e a voz baixada.
- Cada parte cabe em até 1 MB no Firestore. O app avisa no topo a partir de 80%.
- **`leiturasCaderno`** (recurso oculto): parte da nuvem, `{ "pasta|chave da frase": { dia, antes, em } }` (o último "Li hoje", o dia de antes e quando mudou). Ações `lerFraseCaderno` (já marcada no dia: nada muda) e `desmarcarFraseCaderno` (volta o `antes`). Juntada entre aparelhos por `mesclarLeituras`, pela mudança mais recente (`em`): pelo dia maior, o desmarcar voltaria. **`temposCaderno`**: cada leitura cronometrada do caderno (`salvarTempoCaderno`), lista juntada pelo id. Cópia restaurada antiga, sem as partes, deixa as daqui como estão.

## Pendências

- `estado.tsx` (cerca de 830 linhas) está na lista de arquivos grandes para separar.
- Proteção contra dois aparelhos gravando a mesma parte em temas e aula atual: não existe (SPEC §4 e §9).
- Falta o teste de dois aparelhos na nuvem de verdade.
