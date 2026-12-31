import { version } from '../package.json';

export const APP_VERSION = version;
export const releases = [
  {
    version: '1.0.6',
    changes: [
      'Nova identidade visual mais sóbria: base em papel creme, cartões brancos, bordas finas, sombra suave e tipografia do sistema, com as cores da logo (ciano, violeta, verde e âmbar) em filetes, selos e cartões de destaque.',
      'A aba Oração agora abre com um cabeçalho próprio em degradê, seguido de Nossa Senhora Aparecida e da Liturgia em destaque.',
      'Novos cartões em degradê e selos de data dão vida ao Hope Pocket do dia, à Liturgia Diária, às ocasiões de indulgência e ao histórico de versões.',
      'Avisos importantes ganharam selo, os cabeçalhos das seções ficaram mais marcantes e as listas receberam detalhes das cores da logo.',
      'Conteúdo, navegação, funções e a experiência sem conta seguem iguais.',
    ],
  },
  {
    version: '1.0.5',
    changes: [
      'A coleção de evangelhos salvos agora fica em Mais → Evangelhos salvos.',
      'A barra inferior voltou a ter cinco abas, com mais espaço para a navegação.',
    ],
  },
  {
    version: '1.0.4',
    changes: [
      'Nova coleção Salvos: encontre os evangelhos marcados na Liturgia Diária.',
      'Abra um evangelho salvo para reler a liturgia completa daquele dia.',
    ],
  },
  {
    version: '1.0.3',
    changes: [
      'Nova identidade visual do app: mais cor, cartões ilustrados e navegação flutuante.',
      'Cada atividade do Hope Fit agora carrega automaticamente a foto padrão do seu tipo.',
      'A Liturgia Diária pode ser escrita por completo pela equipe e aparece integralmente no app.',
      'As confirmações de presença pelo WhatsApp passam em rodízio entre Beatriz, Alice e Marina; o app recebe apenas o link pronto.',
      'Reforços de segurança na API e no painel administrativo.',
    ],
  },
  {
    version: '1.0.2',
    changes: [
      'A área de perguntas e respostas agora se chama Hope Responde.',
    ],
  },
  {
    version: '1.0.1',
    changes: [
      'Ciclismo ecológico no Hope Fit: encontre os passeios no app e cadastre novas atividades pelo painel.',
      'Agora cada versão tem um aviso de novidades e um histórico nas Configurações.',
    ],
  },
  {
    version: '1.0.0',
    changes: ['Primeira versão do Hope App.'],
  },
] as const;

export const currentRelease = releases[0];
export const hasUnseenRelease = (seen: string) => seen !== currentRelease.version;
