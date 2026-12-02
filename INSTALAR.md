# Como ligar o app ao seu Firebase

Este passo a passo é opcional. Sem ele, o app funciona normalmente **só neste aparelho**, sem login e sem internet.

Com o Firebase, os seus dados sincronizam entre os aparelhos e você entra com a sua conta Google. Tudo cabe no plano grátis do Firebase (chamado **Spark**).

Você vai precisar de uma conta Google e do Node.js 22 ou mais novo, já instalado.

---

## Parte 1: criar o projeto no Firebase

1. Abra <https://console.firebase.google.com> e entre com a sua conta Google.
2. Clique em **Criar um projeto** (ou **Add project**).
3. Dê um nome ao projeto. Pode ser qualquer nome que você quiser.
4. Desligue o Google Analytics (não é necessário) e clique em **Criar projeto**. Espere terminar e clique em **Continuar**.

## Parte 2: ativar o login com Google

1. No menu da esquerda, clique em **Authentication** (ou **Criação > Authentication**).
2. Clique em **Vamos começar** (ou **Get started**).
3. Na aba **Sign-in method**, clique em **Google**.
4. Ligue a chave **Ativar** (Enable).
5. Escolha um e-mail de suporte no campo indicado e clique em **Salvar**.

## Parte 3: criar o banco de dados (Firestore)

1. No menu da esquerda, clique em **Firestore Database** (ou **Criação > Firestore Database**).
2. Clique em **Criar banco de dados** (ou **Create database**).
3. Escolha a localização (por exemplo, `southamerica-east1`, em São Paulo). Essa escolha não muda depois.
4. Quando perguntar sobre o modo, escolha **modo de produção** (production). As regras de segurança vêm na Parte 6.

## Parte 4: registrar o app Web e copiar a configuração

1. Na tela inicial do projeto, clique no ícone de engrenagem ao lado de **Visão geral do projeto** e depois em **Configurações do projeto**.
2. Role até **Seus apps** e clique no ícone **</>** (Web).
3. Dê um apelido ao app (por exemplo, `ciclo`). Não marque Firebase Hosting ainda, a gente configura depois. Clique em **Registrar app**.
4. Vai aparecer um bloco de código chamado `firebaseConfig`, com valores como `apiKey`, `projectId` e outros. **Deixe essa tela aberta**: você vai copiar esses valores na Parte 5.

Esses valores não são senhas. Mesmo assim, não os coloque em lugar público.

## Parte 5: criar o arquivo `.env.local`

O app lê a configuração de um arquivo chamado `.env.local`, que fica na pasta do projeto. Esse arquivo **não vai para o GitHub** (o `.gitignore` já cuida disso).

1. Na pasta do projeto, copie o `.env.example` com o nome `.env.local`.

   No PowerShell:

   ```powershell
   Copy-Item .env.example .env.local
   ```

   No terminal Linux ou Mac:

   ```bash
   cp .env.example .env.local
   ```

2. Abra o `.env.local` num editor de texto e preencha cada valor com o que está no `firebaseConfig` da Parte 4. A correspondência é esta:

   | No `firebaseConfig` | No `.env.local` |
   |---|---|
   | `apiKey` | `VITE_FB_API_KEY` |
   | `authDomain` | `VITE_FB_AUTH_DOMAIN` |
   | `projectId` | `VITE_FB_PROJECT_ID` |
   | `storageBucket` | `VITE_FB_STORAGE_BUCKET` |
   | `messagingSenderId` | `VITE_FB_MESSAGING_SENDER_ID` |
   | `appId` | `VITE_FB_APP_ID` |

   Exemplo (com valores inventados):

   ```
   VITE_FB_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
   VITE_FB_PROJECT_ID=meu-projeto-123
   ```

3. Salve o arquivo.

Depois de criar ou mudar o `.env.local`, reinicie o `npm run dev`. O Vite só lê esse arquivo quando inicia.

**Importante:** se o `.env.local` estiver faltando ou vazio, o app volta a rodar só neste aparelho e o botão de entrar com Google não funciona. Isso é esperado.

## Parte 6: publicar as regras de segurança do Firestore

O arquivo `firestore.rules`, na raiz do projeto, diz que cada usuário só lê e escreve os próprios dados. Você precisa publicar essas regras no seu projeto.

No terminal, na pasta do projeto:

```bash
npx firebase login
npx firebase use --add
```

- O `login` abre o navegador para você entrar com a sua conta Google.
- O `use --add` mostra a lista dos seus projetos. Escolha o que você criou na Parte 1 e dê um apelido (pode ser `default`).

Esse comando cria um arquivo `.firebaserc`, que tem o nome do seu projeto. **Não envie esse arquivo para o GitHub.**

Depois, publique as regras:

```bash
npx firebase deploy --only firestore:rules
```

## Parte 7: publicar o site no Firebase Hosting (opcional)

Só faça esta parte se quiser o app num endereço da internet. Se for usar só no seu computador com `npm run dev`, pode pular.

1. Gere a versão de publicação:

   ```bash
   npm run build
   ```

2. Publique:

   ```bash
   npx firebase deploy --only hosting
   ```

3. No fim, o terminal mostra o endereço do site (algo como `https://SEU-PROJETO.web.app`).

4. Para o login Google funcionar nesse endereço, no console do Firebase vá em **Authentication > Settings > Authorized domains** (ou **Configurações > Domínios autorizados**) e confira se o domínio `SEU-PROJETO.web.app` está na lista. Normalmente já está.

5. **Troque o endereço do site.** Os arquivos abaixo trazem o endereço `ateaposse.web.app` (usado pelos buscadores e na hora de compartilhar o link). Se você publica a sua própria cópia, troque esse endereço pelo seu em todos eles, antes do `npm run build`:

   - `index.html` (link canônico e as metas de compartilhamento; a linha `google-site-verification` é do site original: troque pela sua ou apague);
   - `public/sobre.html` (link canônico e metas de compartilhamento);
   - `public/robots.txt` (linha do mapa do site);
   - `public/sitemap.xml` (os três endereços).

Para publicar tudo de uma vez (regras e site), use `npx firebase deploy`.

---

## Resumo: o que você tem agora

- Plano grátis Spark, sem cobrança.
- Login Google ativado.
- Banco Firestore com as regras que isolam os dados de cada pessoa.
- Arquivo `.env.local` com a sua configuração (não vai para o GitHub).

## Problemas comuns

- **O login não abre ou dá erro de domínio:** confira a Parte 7, passo 4 (domínios autorizados).
- **O app não sincroniza e continua "só neste aparelho":** confira se o `.env.local` está na pasta certa, com os seis valores preenchidos, e se você reiniciou o `npm run dev`.
- **Erro de permissão no Firestore:** as regras não foram publicadas. Rode de novo `npx firebase deploy --only firestore:rules`.
- **`npx firebase` pede para instalar:** confirme ao pedido. Ele instala a ferramenta do Firebase só para este projeto.

## Antes de abrir para outras pessoas

Se você publicar a sua própria cópia para outras pessoas usarem, troque o e-mail da seção **Contato** em `public/privacidade.html` pelo seu: quem cuida dos dados guardados no seu Firebase é você.
