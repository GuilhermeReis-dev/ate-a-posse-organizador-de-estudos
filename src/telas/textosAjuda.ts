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
      'Toque numa matéria do ciclo para mudar nome, minutos, ordem, ou tirá-la do ciclo.',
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
  'Abra a aba Matérias e toque em "Nova matéria". Escreva o nome, os minutos por sessão e escolha como você estuda: "Lendo aulas" (fila de aulas, com revisões) ou "Guerrilha" (assuntos soltos). Marque "Matéria de conta" se ela for de cálculo: nela, se sobrar pouco tempo na sessão, ele conta como concluído no dia seguinte.',
  'Nas matérias "Lendo aulas": toque na matéria e em "Adicionar aulas" (depois o botão se chama "Adicionar e organizar aulas"). Cole as aulas, uma por linha, na ordem em que vai estudar. Se duas aulas formam uma só, marque as duas e toque em "Juntar".',
  'Monte o ciclo: toda matéria nova já entra no fim dele. Para mudar a ordem, toque em "Mudar ordem do ciclo". O ciclo é a sequência de blocos que o app repete.',
  'Para matérias em guerrilha, abra a aba Guerrilha e toque em "+ Adicionar assunto". Cada assunto pode ter incidência (o % que ele cai) e base de questões.',
  'Se quiser, ponha a data da prova nos Ajustes (ícone do perfil, no topo). O Hoje passa a contar os dias que faltam.',
  'Estude pelo Hoje: ele mostra a matéria da vez. Leia a teoria, faça as questões e registre quantas fez e quantas acertou. Depois do bloco, o ciclo avança sozinho.',
  'A revisão de 4 grupos cuida do resto: depois da aula (grupo A), as questões voltam nas sessões seguintes (grupos B, C e D). O Hoje e a aba Revisão mostram o que está pendente.',
  'Use o cronômetro para marcar o tempo do bloco. Ele avisa no fim e, ao fechar, o app registra o tempo sozinho.',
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
