import { version } from '../package.json';

export const APP_VERSION = version;
export const releases = [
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
