-- Execute no SQL Editor depois de habilitar Supabase Cron / pg_cron.
-- A Hope API ignora documentos vencidos mesmo sem o agendamento.
select cron.schedule(
  'hope-expiration-hourly',
  '15 * * * *',
  $job$delete from hope_private.documents where expires_at <= now()$job$
);
