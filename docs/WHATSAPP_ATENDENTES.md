# Fila de atendentes do WhatsApp

As confirmações de presença saem do app como um link `wa.me` e são distribuídas,
em rodízio. O link contém o telefone da atendente selecionada. A lista completa
fica na configuração privada do servidor.

## Onde cadastrar

No Supabase, abra **Table Editor → schema `hope_private` → tabela `documents`** e
crie (ou edite) o registro:

- `collection`: `configuracoes`
- `id`: `whatsapp_atendentes`
- `body`:

```json
{
  "atendentes": [
    { "nome": "Marina", "numero": "" },
    { "nome": "Alice", "numero": "" },
    { "nome": "Beatriz", "numero": "" }
  ],
  "proximo": 0
}
```

Preencha cada `numero` com o WhatsApp no formato internacional, somente dígitos
(exemplo de formato: `55` + DDD + número, sem `+`, espaços ou traços). Não envie
esses números por chat, issues, prints ou mensagens de commit.

No Firebase, o documento equivalente é
`configuracoes/whatsapp_atendentes` com o mesmo conteúdo.

## Como funciona

- A ordem global é Marina → Alice → Beatriz → Marina. Use esses nomes exatos e
  três números distintos. O índice `0` começa pela Marina.
- Cada novo pedido avança a vez, mesmo se o participante não enviar a mensagem.
  **Abrir WhatsApp novamente** reaproveita a conversa do pedido pendente.
- Se a fila estiver ausente, incompleta ou ambígua, o servidor bloqueia novos
  pedidos manuais. Não há redirecionamento para o número de testes.
- Apenas em emulador de demonstração ou ambiente local de testes, defina
  `WHATSAPP_TEST_CONTACT=true` para usar `contatoTeste` (objeto com `nome` igual
  a `Thiago` e `numero`) ou, na ausência dele, o `numero` de `integracoes_whatsapp`
  sem movimentar a fila. Não habilite essa opção em produção.
- O contador é atualizado dentro de uma transação, então dois membros clicando
  ao mesmo tempo não recebem o mesmo atendente por engano.
- Quem recebe a mensagem pode registrar a presença no painel em
  **Hopiou! (Presenças)**, desde que a conta tenha a permissão `presencas`.
  Não é mais necessário ser o administrador responsável pelo evento.
- Cada atendente precisa de uma conta administrativa ativa. Se Beatriz, Alice ou
  Marina ainda não tiverem conta, um superadministrador deve criá-la em
  **Painel → Administradores** e marcar a permissão `presencas`. O primeiro
  acesso usa o fluxo de recuperação de senha; não compartilhe senhas por chat.

## Revisar um pedido pelo link

1. Confira quem enviou a mensagem original e se já confirmou para o mesmo evento. O nome digitado, o desenho da mensagem e o link não comprovam identidade. Em caso de dúvida, fale com a pessoa por um canal já conhecido.
2. O endereço começa com `https://hope-painel.onrender.com/presencas#HOPIOU/` e termina em `/HOPE`. Confira o domínio exato na barra do navegador. Não use encurtadores. Se preferir, abra o painel pelos favoritos e use o registro manual com código e referência.
3. O painel consulta a API depois da autenticação. Confira o título, código e horário exibidos pelo painel. Toque em **Confirmar presença** apenas se tudo corresponder. Abrir a página não registra presença. Uma mesma referência não gera dois incrementos; outra solicitação da mesma pessoa gera uma referência diferente.
4. O pedido vale por até 24 horas a partir da emissão, respeitando o prazo e o início do evento. Não compartilhe o link ou capturas da conversa. Se o pedido expirou ou já foi encerrado, confira o registro antes de pedir nova mensagem.

Na publicação, atualize o painel administrativo e a Hope API. Mantenha a origem do painel em `ADMIN_WEB_URL` e o rewrite de `/presencas` para `/index.html`. O endereço oficial é fixado em `packages/shared/src/presence-link.ts`. Verifique a titularidade antes de trocar de domínio. Referências emitidas antes da atualização conservam a validade original.

## Conferir sem expor números

No painel do Supabase, confira apenas a quantidade de atendentes e o índice
`proximo`. Evite abrir o `body` em telas compartilhadas ou gravar prints.
