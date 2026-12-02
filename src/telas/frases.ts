// Frases do dia (escritas para o app: sem internet, sem direitos de terceiros). Muda uma vez por dia.

export const FRASES = [
  'Uma aula por vez. O ciclo cuida do resto.',
  'Revisão feita hoje é questão certa na prova.',
  'Constância vence intensidade.',
  'O dia ruim de estudo ainda vale mais que o dia sem estudo.',
  'Errou? Ótimo: agora você sabe o que revisar.',
  'Cada bloco concluído é um degrau a menos até a posse.',
  'A prova cobra detalhe. Detalhe se aprende revisando.',
  'Não precisa ser perfeito. Precisa ser todo dia.',
  'Quem revisa não esquece; quem não revisa, recomeça.',
  'Pequenos avanços, todos os dias, viram aprovação.',
  'A meta é 75%. Cada questão te aproxima dela.',
  'Hoje é dia de fazer o que o você do futuro vai agradecer.',
  'Foco no próximo bloco, não na prova inteira.',
  'Cansado é normal. Parar é opcional.',
  'O cronômetro não mente: o tempo investido aparece.',
  'Disciplina é lembrar do que você quer.',
  'Uma questão errada hoje é uma a menos errada na prova.',
  'Seu único concorrente é quem você foi ontem.',
  'O caminho é longo, mas você já está nele.',
  'Estudar cansado ainda é estudar. Desistir não é opção.',
  'A aprovação é a soma de dias comuns bem feitos.',
  'Termine o bloco. Depois você descansa.',
  'Cada grupo verde na revisão é conhecimento que ficou.',
  'O ciclo gira; você avança.',
  'Faça hoje o que dá. Amanhã, um pouco mais.',
  'Quem chega lá não é o mais rápido, é o que não parou.',
  'Leitura, questões, revisão. Repita até a posse.',
  'Um dia de estudo a mais é um dia a menos até a nomeação.',
];

/** Frases da aba Hoje: lista própria, diferente da aba Gráficos. */
export const FRASES_HOJE = [
  'Sentou, abriu, começou. O resto vem junto.',
  'Comece pelo primeiro minuto. Só ele é difícil.',
  'Hoje conta. Não precisa ser o melhor dia, só precisa existir.',
  'A vaga é de quem continua quando ninguém está olhando.',
  'Abra o material antes de pensar se está com vontade.',
  'O que você estuda hoje, a prova cobra depois.',
  'Sem pressa e sem pausa: um bloco depois do outro.',
  'Vontade vai e volta. A rotina fica.',
  'Tire o celular de perto e dê ao bloco o seu melhor.',
  'Mais uma questão. Depois, mais uma.',
  'Treino difícil, prova mais leve.',
  'Quem erra no treino acerta na hora que vale.',
  'Você não precisa dar conta de tudo. Só deste bloco.',
  'Dúvida de hoje resolvida é ponto garantido depois.',
  'A prova não sabe que você estava com sono. Mas o seu esforço fica.',
  'Respira, confere o próximo passo e vai.',
  'Estudo feito ninguém tira de você.',
  'Fez pouco ontem? Hoje é outro bloco.',
  'A cadeira de hoje paga a nomeação de amanhã.',
  'Atenção em uma coisa só: esta aula, agora.',
  'Devagar também chega, desde que não pare.',
  'Lembre por que começou e volte para a questão.',
  'Cada acerto foi construído em um dia como hoje.',
  'Menos promessa, mais bloco concluído.',
  'O difícil de hoje é o fácil da próxima revisão.',
  'Faça o combinado com você mesmo.',
  'Seu futuro cargo está sendo estudado agora.',
  'Termine o que começou e marque no registro.',
  'Um passo do ciclo por vez, e ele sempre anda.',
  'Hoje é mais um dia a seu favor. Use.',
];

const diaDoCalendario = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);

/** A mesma frase o dia inteiro; muda à meia-noite. */
export function fraseDoDia(d = new Date()): string {
  return FRASES[diaDoCalendario(d) % FRASES.length];
}

/** Frase do dia da aba Hoje; também muda à meia-noite. */
export function fraseDeHoje(d = new Date()): string {
  return FRASES_HOJE[diaDoCalendario(d) % FRASES_HOJE.length];
}
