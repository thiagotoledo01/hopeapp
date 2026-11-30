# Arquitetura

> **Modo atual: Supabase.** O app e o painel se comunicam com a Hope API Node.js, que verifica o Supabase Auth e persiste os dados no Postgres privado. Veja [configuração, segurança e deploy para Supabase](CONFIGURACAO_SUPABASE.md). O diagrama e a implantação Firebase abaixo são o roteiro legado.

O monorepositório usa workspaces npm. `packages/shared` não acessa rede: concentra categorias, esquemas Zod e cores. O build da Functions empacota esse código local com esbuild, sem depender de um workspace fora do diretório publicado em runtime.

```text
Expo (membro e administrador) ───┐
Painel React/Vite ───────────────┼── HTTPS → Hope API /api/v1 → Firestore
Meta (webhook assinado) ─────────┘                  │
Firebase Auth → ID token (somente admins)           └─ FCM tópico geral
App Check → atestação dos apps
```

As operações privilegiadas não passam pelo SDK cliente. O acesso público sem sessão usa App Check na API. Regras aceitam leitura pontual de projeções públicas; listagens paginadas passam pela API, que também valida janelas de publicação. Cloud Storage não é necessário: a galeria aponta para links HTTPS previamente autorizados.

Plano técnico aplicado: (1) referências e modelo de privacidade; (2) infraestrutura e contratos compartilhados; (3) telas e painéis; (4) integrações e testes; (5) homologação e publicação externas. O App usa a logo original intacta. `referencia1.png` e `referencia2.png` orientam os temas e as cinco abas; `referencia3.png` orienta formulários e painel mobile; `referencia4.png` orienta sidebar, tabelas e dashboard desktop. Layouts e exemplos das referências não são registros de produção.

Liturgia: importação editorial por data com atribuição da fonte; requer autorização para reproduzir o texto. O backend não consulta a URL indicada, não faz scraping, e sinaliza indisponibilidade se não houver material. Cache HTTP privado curto e cache de conteúdo no cliente não alteram essa condição.
