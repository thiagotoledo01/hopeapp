import type { IconName } from './ui';
export const catalog = {
  avisos: ['Avisos', 'Fique por dentro da vida do grupo.', 'megaphone-outline', '#00C4E0'],
  eventos: ['Hopiou', 'Encontros, voluntariados e celebrações do Hope.', 'calendar-outline', '#984DFF'],
  perguntas: ['Rodrigo Responde', 'Tire suas dúvidas sobre a Igreja, a Bíblia e a fé.', 'chatbubbles-outline', '#984DFF'],
  sugestoes: ['Sugestões', 'Compartilhe anonimamente suas ideias para o Hope.', 'bulb-outline', '#FFC93C'],
  pocket: ['Hope Pocket', 'Reviva os encontros, reflexões e principais recados do Hope.', 'layers-outline', '#00C4E0'],
  oracoes: ['Roteiros de Oração', 'Um tempo para se aproximar de Deus.', 'heart-outline', '#76E043'],
  intencoes: ['Intenções de Oração', 'Vamos rezar juntos por estas intenções.', 'people-outline', '#FFC93C'],
  novenas: ['Novenas', 'Siga sua jornada de oração, um dia de cada vez.', 'flame-outline', '#984DFF'],
  galeria: ['Galeria', 'Momentos que marcaram a nossa caminhada.', 'images-outline', '#00C4E0'],
  'hope-fit': ['Hope Fit', 'Atividades que unem saúde, amizade e fé.', 'fitness-outline', '#76E043'],
  notificacoes: ['Notificações', 'Novidades e lembretes do Hope.', 'notifications-outline', '#FFC93C'],
  liturgia: ['Liturgia Diária', 'A Palavra de Deus para a sua caminhada.', 'book-outline', '#984DFF'],
} satisfies Record<string, [string, string, IconName, string]>;
export type PublicResource = keyof typeof catalog;
