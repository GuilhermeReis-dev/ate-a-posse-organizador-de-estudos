# Até a Posse

[English](README.md) | **Português**

App para organizar o seu ciclo de estudos. Ele mostra o que estudar agora, quando revisar cada matéria e quanto você já rendeu.

## O que o app faz

- **Ciclo de matérias:** a fila de matérias e o tempo de cada uma.
- **Revisão em 4 grupos:** organiza as revisões em 4 grupos e mostra o % de acerto em cada um.
- **Tática de Guerrilha:** um modo de estudo curto e focado para os assuntos mais difíceis.
- **Cronômetro Caveira:** marca o tempo de cada bloco de estudo e monta o seu dia em blocos.
- **Histórico:** tudo o que você já estudou, dia a dia.
- **Desempenho:** gráficos e a lista de prioridades (o que merece mais atenção).

O app começa **vazio**. Você cadastra as suas matérias, as aulas de cada uma e a data da sua prova. Nada vem pronto.

Para ajudar: o Hoje mostra os **Primeiros passos** enquanto o app está vazio (eles também ficam nos Ajustes), e cada tela tem um ícone **"i"** que explica como usá-la.

Dá para **instalar o app na tela inicial** do celular ou do PC pelo próprio navegador, e ele **funciona sem internet**. A política de privacidade está em [public/privacidade.html](public/privacidade.html). A página [public/sobre.html](public/sobre.html) explica o app, passo a passo.

## Como usar os dados

Você escolhe como guardar as suas informações:

1. **Só neste aparelho (sem conta):** é o modo padrão. Não precisa de internet nem de login. Os dados ficam no navegador deste aparelho. Se você trocar de aparelho ou limpar os dados do navegador, eles somem.
2. **Com o seu próprio Firebase:** você liga o app a um projeto Firebase seu (grátis), faz login com o Google e os dados sincronizam entre os seus aparelhos. O passo a passo está em [INSTALAR.md](INSTALAR.md).

Mesmo com o Firebase, o app funciona sem internet. Quando a conexão volta, ele sincroniza sozinho.

Nos Ajustes, com login, o botão **"Apagar meus dados da nuvem"** apaga os seus dados na nuvem e o seu cadastro de login neste app (não a conta Google), e sai da conta (o Google pede para confirmar a conta antes; a política de privacidade explica os detalhes).

## Antes de começar

- **Node.js 22** ou mais novo: <https://nodejs.org>
- **npm**, que já vem junto com o Node.js.

## Instalar e rodar

Abra um terminal na pasta do projeto e rode:

```bash
npm install
```

Para abrir o app no navegador, em modo de desenvolvimento:

```bash
npm run dev
```

Depois, abra o endereço que aparecer no terminal (`http://localhost:5180`).

## Testar

```bash
npm test
```

Em 2026-12-09, o resultado foi **467 testes em 25 arquivos, todos passando**. Leva uns 5 segundos.

Para rodar só os testes de uma pasta, por exemplo a de revisão:

```bash
npx vitest run src/motor/revisao
```

## Gerar a versão para publicar

```bash
npm run build
```

O comando confere os tipos do TypeScript e gera a pasta `dist/`, pronta para publicar em qualquer hospedagem de site estático. Para publicar no Firebase Hosting, veja o [INSTALAR.md](INSTALAR.md).

## Estrutura (resumo)

- `src/motor/` — as regras puras do app (revisão, ciclo, guerrilha) e os testes delas.
- `src/dados/` — o estado do app, as ações e a sincronização com o Firebase.
- `src/telas/` — as telas e o visual.
- `src/caveira/` — o Cronômetro Caveira.
- `src/testes/` — dados fictícios usados nos testes.

## Licença

Este projeto está sob a licença MIT. Veja o arquivo [LICENSE](LICENSE).
