begin;

-- O operador atribui senha à conta de serviço fora deste arquivo.
do $$
begin
  if not exists (select from pg_roles where rolname = 'hope_backend') then
    create role hope_backend nologin noinherit;
  end if;
end $$;

create schema if not exists hope_private;
revoke all on schema hope_private from public, anon, authenticated;
grant usage on schema hope_private to hope_backend;

-- Formato interno da Hope API. Não adicione hope_private aos schemas expostos.
create table hope_private.documents (
  collection text collate "C" not null check (
    collection in (
      'administradores', 'avisos', 'eventos', 'perguntas', 'sugestoes',
      'pocket', 'roteiros_oracao', 'intencoes_oracao', 'novenas',
      'galerias', 'notificacoes', 'liturgia', 'termos_moderacao',
      'auditoria', 'configuracoes', 'integracoes_whatsapp',
      'sessoes_confirmacao_temporarias', 'webhooks_processados_temporarios',
      'limites_temporarios'
    ) or collection ~ '^publicacoes/(avisos|eventos|perguntas|pocket|oracoes|intencoes|novenas|galeria|notificacoes|liturgia)/itens$'
  ),
  id text collate "C" not null check (length(id) between 1 and 180 and id !~ '/' and id not in ('.', '..')),
  body jsonb not null check (jsonb_typeof(body) = 'object'),
  expires_at timestamptz,
  primary key (collection, id)
);

create index documents_expiration on hope_private.documents (expires_at) where expires_at is not null;
create index documents_date on hope_private.documents (collection, (body ->> 'data'), id);
create index documents_publication on hope_private.documents (collection, (body ->> 'publicadoEm'), id);
create index documents_owner on hope_private.documents (collection, (body ->> 'administradorId'), id);

revoke all on hope_private.documents from public, anon, authenticated;
alter table hope_private.documents enable row level security;
alter table hope_private.documents force row level security;
grant select, insert, update, delete on hope_private.documents to hope_backend;
create policy backend_documents on hope_private.documents
  for all to hope_backend using (current_user = 'hope_backend')
  with check (current_user = 'hope_backend');
create policy postgres_maintenance on hope_private.documents
  for all to postgres using (current_user = 'postgres')
  with check (current_user = 'postgres');

-- Só retorna a criação de uma sessão para o par usuário/sessão já verificado por Auth.
create function hope_private.admin_session_started(p_user uuid, p_session uuid)
returns timestamptz
language sql stable security definer set search_path = ''
as $$
  select s.created_at from auth.sessions as s where s.id = p_session and s.user_id = p_user;
$$;
revoke all on function hope_private.admin_session_started(uuid, uuid) from public, anon, authenticated;
grant execute on function hope_private.admin_session_started(uuid, uuid) to hope_backend;

commit;
