// Interruptores dos recursos escondidos. Com `false`, nenhum botão, aba, campo ou link deles aparece
// em nenhuma tela. O código continua no projeto e é ligado quando os outros apps forem públicos.
export const RECURSOS_OCULTOS = {
  /** "Abrir no Notes", "Pôr link do caderno no Notes" e o campo do Notes na ficha da aula. */
  notes: false,
  /** Links e campos do TEC: caderno da aula, caderno do assunto, nomes no TEC e a tela que recebe o link da extensão. */
  tec: false,
  /** Abinha "Caderno de erros" da Guerrilha (lê uma pasta escolhida pela pessoa). */
  cadernoErros: false,
  /** Abinha "Prioridades" do Desempenho, a nota estimada e os campos de prova (questões e parte) na matéria. */
  prioridades: false,
  /** Bloco "Recursos em teste" dos Ajustes (hoje só o "Substituir matéria" do Hoje). */
  recursosEmTeste: false,
} as const;
