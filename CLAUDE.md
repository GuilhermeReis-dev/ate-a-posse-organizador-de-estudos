# Até a Posse — instruções para o Claude Code

## O que é

App de ciclo de estudos para qualquer concurso ou prova: ciclo de matérias, revisão de 4 grupos, Tática de Guerrilha, Cronômetro Caveira, histórico e desempenho (gráficos; prioridades ocultas por enquanto). O app começa **vazio**: a pessoa cadastra matérias, aulas, ciclo e (se quiser) a data da prova. Não há ligação com planilhas. Integração com app de notas, links do TEC, caderno de erros por pasta e a aba Prioridades (com a nota estimada) existem no código, mas ficam ocultos pelo interruptor `src/recursosOcultos.ts` (tudo `false`, sem botão em nenhuma tela).

Responder sempre em **português do Brasil**, simples, sem jargão. Explicar passo a passo, como para quem está começando.

## Tecnologias

- Vite + React + TypeScript; testes com Vitest. Só no navegador.
- Dados: Firebase (Firestore + login Google), configurado pelo `.env.local` (`VITE_FB_*`; modelo em `.env.example`, passo a passo em `INSTALAR.md`). Sem o `.env.local` o app roda "só neste aparelho" (`firebaseConfigurado` em `src/dados/firebase.ts`). Funciona sem internet.
- O nome do app ("Até a Posse") fica numa constante só (`src/nomeApp.ts`), e também no `public/manifest.webmanifest` (nome completo, igual ao da loja: "Até a Posse: Organizar Estudos"; nome curto: "Até a Posse"). No topo o nome aparece igual em todos os temas.
- `public/`: app instalável (PWA) com `manifest.webmanifest`, ícones e `sw.js` (service worker à mão, sem dependência); `privacidade.html` é a política de privacidade e `sobre.html` a página "O que é e como funciona" (ligadas nos Ajustes; a `sobre` também na tela Entrar); `robots.txt`, `sitemap.xml` e `compartilhar.png` (imagem de compartilhamento, de `ferramentas/gerar_compartilhar.py`) são para a busca; o endereço `ateaposse.web.app` aparece nesses arquivos e no `index.html` (ver `INSTALAR.md`). Os ícones (estante com três livros e chapéu de formatura, fundo verde) vêm de `ferramentas/gerar_icones.py`. `.well-known/assetlinks.json` é provisório (a impressão digital da chave do pacote Android entra depois).

## Comandos

- `npm install` — instalar
- `npm test` — todos os testes (têm que passar sempre; a contagem atual está no `README.md`). Usam `src/testes/dadosDeTeste.json` (dados fictícios, via `carregarDadosDeTeste()`).
- `npx vitest run src/motor/revisao` — só os testes de um arquivo ou pasta, para ir conferindo no meio do trabalho. Antes de commit ou de publicar: sempre `npm test` inteiro.
- `npm run dev` — abrir no navegador
- `npm run build` — conferir tipos e gerar `dist/`

Onde testar na tela: servidor **`publico`** (porta **5180**, dev) ou **`publico-build`** (porta **5181**, preview do build). Definidos em `.claude/launch.json`. Nenhuma outra porta.

## Mapa

Cada pasta tem o seu `CLAUDE.md`, que é lido sozinho quando se mexe nela.

- `src/motor/` — regras puras e testes (revisão de 4 grupos, etapa da aula, ciclo, guerrilha, contas). Guia: `src/motor/CLAUDE.md`, com a lista **Nomes que confundem**.
- `src/dados/` — estado e ações (o app começa vazio), nuvem. Guia: `src/dados/CLAUDE.md`
- `src/telas/` — as telas e o visual (`src/tema.css`, `src/App.tsx`). Guia: `src/telas/CLAUDE.md`
- `src/caveira/` — Cronômetro Caveira. Guia: `src/caveira/CLAUDE.md`
- `ferramentas/` — notas sobre ferramentas de apoio. Guia: `ferramentas/CLAUDE.md`

Outros arquivos:

- `SPEC.md` — como o app funciona, tela por tela. Ler a seção da parte em que vai mexer (não precisa ler inteiro).
- `README.md` — o que o app faz, como instalar e testar, e a contagem de testes.
- `INSTALAR.md` — passo a passo para rodar com o seu próprio Firebase.

## Regras

1. **Nunca "consertar" um teste para ele passar.** Os testes usam dados fictícios. Se quebrou, o código está errado; se a regra mudou de propósito, dizer isso antes de mudar o teste. Caso novo de regra = teste novo, escrito antes do código.
2. **Não apagar dados:** marcar `apagado: true` (ou mover para a `lixeira`). Pular questão = registro 0 e 0. Única exceção: o botão "Apagar meus dados da nuvem" dos Ajustes (pedido explícito da pessoa, exigência da loja).
3. **Não mudar o tempo de estudo de uma matéria** sem a pessoa pedir: os minutos são os que ela cadastrou.
4. **Sem planilhas:** não existe ponte nem envio para planilhas. Não recolocar.
5. **Nunca digitar senha nem fazer login pela pessoa.** Nunca pedir nem usar chave de conta de serviço. Para mexer no Firebase: pedir o acesso e perguntar qual projeto usar.
6. **Antes de mudança grande ou que mexa em dados:** salvar uma branch `backup/AAAA-MM-DD-...`.
7. **Se o "erro" de um print for engano ou dado digitado errado, dizer isso antes de mexer.**
8. **Ao terminar uma etapa:** dizer em poucas linhas o que mudou, o que NÃO mudou e o que a pessoa precisa testar no celular/PC. Em listas de pendências, marcar em **negrito** o que é **decisão dela**.
9. **Textos sempre em dia, no mesmo commit:** o `SPEC.md` (sempre que mudar como o app funciona), o `README.md` (como instalar, testar, o que o app faz e a contagem de testes) e o `CLAUDE.md` da parte que mudou.
10. Não escrever dado pessoal nem de uma prova real em código, testes ou textos: exemplos sempre genéricos.

## Padrão de commit

Só commitar com o "sim" da pessoa. Formato:

```
tipo: resumo curto do que mudou

- O que mudou (um item por assunto)
- Por que, quando não for óbvio

Co-Authored-By: ...
```

| Tipo | Quando usar |
| --- | --- |
| `novo` | função, tela ou página nova |
| `correção` | conserto de defeito |
| `visual` | só aparência |
| `regra` | mudou uma regra de estudo ou de conta |
| `textos` | só `.md` ou textos do app |
| `testes` | só testes |
| `ajuste` | o resto: limpeza, bibliotecas, configuração |

- Em português simples, resumo com até 72 letras, sem ponto final, dizendo o resultado ("correção: app abre sem internet depois de ver a privacidade").
- **Um assunto por commit.** Dois assuntos independentes = dois commits. Os `.md` e os testes da mudança vão no mesmo commit dela.
- Antes: `npm test` inteiro e `npm run build` passando.
- Mudou o cache do `sw.js`? Dizer o número novo na lista.
- Nenhum dado pessoal na mensagem. Autor sempre com e-mail `noreply`.
- A linha `Co-Authored-By` entra quando o Claude ajudou.

## Armadilhas

- **Revisão de 4 grupos = posição na fila, nunca número da aula.** Uma versão antiga bugou exatamente aqui. A aula B da sessão n é a da sessão n-1 da fila (C = n-4, D = n-8), e a fila pode estar fora da ordem dos números. Detalhes em `src/motor/CLAUDE.md` e no `SPEC.md` (seção 3).
- **Gate `nuvemConfirmada`:** ao abrir, o app mostra primeiro o que estava guardado no aparelho, que pode estar velho. Rotinas que gravam dados sozinhas (hoje o `fecharSobra`, que fecha a sobra pequena de uma vaga em matéria de conta) só podem rodar depois que a nuvem respondeu de verdade, ou sem login. Se rodarem antes, gravam dados velhos por cima dos da nuvem. Ao criar uma rotina nova que grava sozinha, usar o mesmo gate. Teste: `src/dados/gateNuvem.test.tsx`.
- **O app nunca recoloca uma matéria sozinho.** Ele avisa que a matéria está numa sessão anterior à que os dados mostram e mostra a prova; quem aperta "Recolocar" é a pessoa.
- **A sessão atual de uma matéria nunca volta para trás** ao juntar dados de dois aparelhos (`mesclarMaterias`).
- **A aula nunca volta para Leitura sozinha.** Só a pessoa, com "Fase: Leitura".
- **Service worker (`public/sw.js`) só roda no build** (`import.meta.env.PROD` em `src/main.tsx`), nunca no dev (5180). Mudou arquivo guardado? Trocar o número do cache (hoje `ciclo-v7`) em `sw.js` para forçar atualização. Testar sem internet só no 5181: abrir, recarregar uma vez, parar o servidor e recarregar.
- **Cópia de segurança:** o arquivo baixado se chama `ate-a-posse-copia-dd-mm-aaaa.json`, mas o identificador interno dentro dele continua `ciclo-caveira` DE PROPÓSITO, para as cópias antigas abrirem. Não trocar.
- **Só as portas 5180 e 5181.**
- **Recursos ocultos:** não religar `src/recursosOcultos.ts` sem a pessoa pedir.
