import { useEffect, useRef, useState } from 'react';
import type { PresenceRequest } from '../../../packages/shared/src/presence-link';
import { api, errorMessage } from './api';

type Review = { codigo: string; titulo: string; inicioEm: string; expiraEm: string };
const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo',
});

export function PresenceReview({ request }: { request: PresenceRequest }) {
  const [review, setReview] = useState<Review>();
  const [error, setError] = useState('');
  const [total, setTotal] = useState<number>();
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    api<Review>('/presencas/revisar', { method: 'POST', body: request, signal: controller.signal })
      .then(data => {
        if (data.codigo !== request.codigo) throw new Error('Evento divergente. Confira a mensagem com o participante.');
        if (!controller.signal.aborted) setReview(data);
      })
      .catch(reason => { if (!controller.signal.aborted) setError(errorMessage(reason)); });
    return () => controller.abort();
  }, [request]);

  async function confirm() {
    if (!review || sending.current || total !== undefined) return;
    sending.current = true;
    setBusy(true);
    try {
      const result = await api<{ quantidadeConfirmados: number }>('/presencas/manual', { method: 'POST', body: request });
      setTotal(result.quantidadeConfirmados);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return <main className="center-screen">
    <section className="login-card presence-review">
      <img src="/hope-admin-192.png" width="48" height="48" alt="Hope Admin" />
      <span className="eyebrow violet">HOPIOU · PRESENÇA</span>
      {review && <>
        <h1>{review.titulo}</h1>
        <strong>{review.codigo}</strong>
        <p>Evento: {when(review.inicioEm)} (Brasília)</p>
      </>}
      {error ? <p role="alert" className="notice danger">{error} Confira o registro antes de solicitar outro pedido.</p>
        : total !== undefined ? <p role="status" className="notice success">Presença confirmada. Total: {total}.</p>
        : !review ? <p role="status">Consultando o pedido no servidor…</p>
        : <>
          <p>Válido até {when(review.expiraEm)} (Brasília).</p>
          <p className="notice">Confira o remetente, o nome e o evento na conversa original. O link não comprova identidade. Se a mensagem foi encaminhada ou a pessoa já confirmou, não registre novamente.</p>
          <button type="button" className="button primary" disabled={busy} onClick={confirm}>
            {busy ? 'Registrando…' : 'Conferi o remetente · Confirmar presença'}
          </button>
        </>}
      {!busy && <a className="button" href="/presencas">Voltar às presenças</a>}
    </section>
  </main>;
}
