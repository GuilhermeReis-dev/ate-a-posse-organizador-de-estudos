// Todos os textos de ajuda do app, num lugar só: o "i" de cada tela, os Primeiros passos
// e o tutorial da nota estimada. Para mudar uma explicação, mude aqui.

export type TelaComAjuda = 'hoje' | 'materias' | 'revisao' | 'guerrilha' | 'historico' | 'desempenho' | 'ajustes';

export const AJUDA_DA_TELA: Record<TelaComAjuda, { titulo: string; passos: string[] }> = {
  hoje: {
    titulo: 'Como usar o Hoje',
    passos: [
      'Aqui aparece a matéria da vez no seu ciclo e o que fazer nela agora.',
      'Leia a teoria da aula e, ao terminar, faça as questões. Os cartões mostram cada passo na ordem.',
      'Ligue o cronômetro para marcar o bloco. Quando ele acabar, o app pergunta o que você fez (páginas, questões feitas e acertos).',
      'Ao fechar o bloco, o ciclo avança sozinho para a próxima matéria.',
      'Sem matérias ainda? Veja os Primeiros passos, nos Ajustes (ícone do perfil, no topo).',
    ],
  },
  materias: {
    titulo: 'Como usar as Matérias',
    passos: [
      'Toque em "Nova matéria" para cadastrar: nome, minutos por sessão e como você estuda ("Lendo aulas" ou "Guerrilha").',
      'Toque numa matéria do ciclo para mudar nome, minutos, ordem, tirá-la do ciclo ou arquivá-la (criou por engano? "Arquivar matéria"; nada é apagado e dá para desarquivar em "Arquivadas", embaixo da lista).',
      'Matéria nova: toque nela e em "Adicionar aulas" para colar as aulas (uma por linha). Depois, em "Adicionar e organizar aulas", você cola mais aulas, junta duas ou mais e muda a ordem da fila (botão "Mudar ordem das aulas").',
      'A coluna "Termina" é uma previsão pelo seu ritmo; no começo ela muda bastante.',
    ],
  },
  revisao: {
    titulo: 'Como usar a Revisão',
    passos: [
      'Cada aula tem 4 grupos de questões: A, B, C e D. O A é logo depois da aula; os outros voltam nas sessões seguintes.',
      'Escolha a matéria no alto. A tabela mostra o que já foi feito e o que falta.',
      'O Grupo A só conta como feito com no mínimo 15 questões. Com menos, o percentual de acerto engana (poucas questões não mostram o quanto você fixou). Enquanto não chegar em 15, o cartão mostra "faltam N" e você pode somar mais questões depois.',
      'Toque numa célula para lançar quantas questões fez e quantas acertou. Tocar de novo permite anular ou desfazer.',
      'As cores mostram seu percentual de acerto comparado com a meta.',
    ],
  },
  guerrilha: {
    titulo: 'Como usar a Guerrilha',
    passos: [
      'A Tática de Guerrilha é para estudar por assuntos soltos, sem fila de aulas.',
      'Toque na matéria e em "+ Adicionar assunto". Você pode pôr a incidência (% que o assunto cai) e a base de questões.',
      'Depois de estudar, anote as questões feitas e as acertadas no assunto.',
      'O assunto "da vez" aparece destacado e também no cartão do Hoje.',
    ],
  },
  historico: {
    titulo: 'Como usar o Histórico',
    passos: [
      'Mostra as sessões que você estudou, da mais nova para a mais antiga, com o tempo e as questões.',
      'O "Resumo" compara hoje e os últimos 7 dias.',
      'Errou o tempo? Use "Corrigir minutos". Fechou uma sessão sem querer? Use "Desfazer".',
      'No caderno de observações ficam as suas anotações.',
    ],
  },
  desempenho: {
    titulo: 'Como usar o Desempenho',
    passos: [
      'Em "Gráficos" você vê seu acerto por matéria e o tempo estudado.',
      'Quanto mais questões você registrar, mais certos ficam os números.',
    ],
  },
  ajustes: {
    titulo: 'Como usar os Ajustes',
    passos: [
      'Aqui ficam o tema (Leve, Noite ou Caveira), o tamanho da letra, som, voz e a meta de blocos do dia.',
      'Defina a data da prova (opcional) para o Hoje contar os dias que faltam.',
      'Faça uma cópia de segurança de vez em quando: é um arquivo com todos os seus dados.',
      'Se esquecer como começar, abra "Primeiros passos" aqui mesmo.',
    ],
  },
};

export const PRIMEIROS_PASSOS: string[] = [
  'Na aba Matérias, toque em "Nova matéria": nome, minutos por sessão e como você estuda ("Lendo aulas" ou "Guerrilha").',
  'Toque na matéria e em "Adicionar aulas": cole as aulas, uma por linha, na ordem em que vai estudar.',
  'Se quiser, ponha a data da prova nos Ajustes (ícone do perfil, no topo).',
  'Estude pelo Hoje: ele mostra a matéria da vez. O "i" de cada tela explica o resto.',
  'Para usar como aplicativo, instale pelo menu do navegador ("Instalar app" ou "Adicionar à tela inicial").',
];

export const TUTORIAL_NOTA_ESTIMADA: string[] = [
  'Ligue o interruptor "Nota estimada" aqui nos Ajustes. Ele começa desligado.',
  'Abra a aba Matérias e toque numa matéria do ciclo. Com a nota ligada, a janela dela ganha dois campos novos.',
  'No campo "Questões na prova", escreva quantas questões dessa matéria a prova tem. Exemplo: 20.',
  'No campo "Parte da prova (opcional)", escreva o nome da parte quando a prova tem várias (ex.: "P1", "P2"). É um texto livre. Se a prova é uma só, deixe vazio.',
  'Repita para as outras matérias. Ao criar uma matéria nova, os mesmos campos aparecem na janela "Nova matéria".',
  'Em Desempenho > Prioridades aparece "Se a prova fosse hoje": para cada matéria, o app multiplica as questões da prova pelo seu % de acerto e soma. Matérias sem questões registradas ficam fora da conta e o app avisa quais.',
  'Em "Onde ganhar mais pontos" o app mostra as aulas em que acertar tudo renderia mais questões na prova.',
];
