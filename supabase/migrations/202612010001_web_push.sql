begin;

alter table hope_private.documents drop constraint documents_collection_check;
alter table hope_private.documents add constraint documents_collection_check check (
  collection in (
    'administradores', 'avisos', 'eventos', 'perguntas', 'sugestoes',
    'pocket', 'roteiros_oracao', 'intencoes_oracao', 'novenas',
    'galerias', 'notificacoes', 'liturgia', 'termos_moderacao',
    'auditoria', 'configuracoes', 'integracoes_whatsapp',
    'sessoes_confirmacao_temporarias', 'webhooks_processados_temporarios',
    'limites_temporarios', 'push_dispositivos', 'push_fila'
  ) or collection ~ '^publicacoes/(avisos|eventos|perguntas|pocket|oracoes|intencoes|novenas|galeria|notificacoes|liturgia)/itens$'
);

create index documents_push_owner on hope_private.documents (((body ->> 'inscricaoId') collate "C"))
  where collection = 'push_fila';

-- As permissões e regras de acesso privado existentes se aplicam às novas coleções.
commit;
