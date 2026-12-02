// O nome do app mora SÓ aqui. Para trocar o nome, mude estas constantes e confira estes lugares:
//  - index.html: o <title> (HTML não importa TypeScript; é o nome daqui + ": Organizar Estudos", troque à mão);
//  - public/manifest.webmanifest: o manifest do app instalável (name e short_name);
//  - public/privacidade.html: o nome aparece no texto da política;
//  - src/App.tsx: o título do topo (usa NOME_APP_INICIO e NOME_APP_FIM, igual em todos os temas);
//  - src/telas/Outras.tsx: a mensagem de erro e o nome do arquivo da cópia de segurança (usa NOME_APP);
//  - package.json: o campo "name" (opcional, não aparece na tela).

/** Nome do app nas telas. Na loja, no manifest e no título da aba: "Até a Posse: Organizar Estudos" (30 letras, o limite da Play Store). */
export const NOME_APP = 'Até a Posse';

/** Título do topo, em duas partes (juntas dão o NOME_APP); igual em todos os temas. */
export const NOME_APP_INICIO = 'Até a';
export const NOME_APP_FIM = 'Posse';
