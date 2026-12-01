-- Antes de rodar: habilite Supabase Cron e pg_net e crie no Vault
-- hope_push_cron_token, com o mesmo valor de HOPE_PUSH_CRON_TOKEN do Render.
do $verify$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'hope_push_cron_token') then
    raise exception 'Configure hope_push_cron_token no Vault antes de agendar.';
  end if;
end
$verify$;

select cron.schedule(
  'hope-web-push',
  '* * * * *',
  $job$
    select net.http_post(
      url := 'https://hope-api-r67i.onrender.com/api/v1/interno/push/processar',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || decrypted_secret
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 55000
    )
    from vault.decrypted_secrets
    where name = 'hope_push_cron_token'
      and exists (
        select 1
        from hope_private.documents
        where collection = 'push_fila'
          and expires_at > now()
          and body->>'data' <= to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      )
  $job$
);
