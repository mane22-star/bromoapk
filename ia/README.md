# BROMMO IA — primeira etapa

Esta integração foi preparada numa branch separada e não altera a versão principal do BROMMO.

## Estado
- Worker Cloudflare separado: `ia/worker.js`
- Configuração Wrangler: `ia/wrangler.toml`
- Modo inicial: apenas consulta/análise.
- Não executa alterações de stock, despesas, pagamentos, fecho de caixa ou outros registos.
- Usa o ID token Firebase do utilizador; as regras do Realtime Database continuam a controlar as leituras.
- O UID administrador está configurado no Worker para separar a consulta dos nós administrativos.

## Configuração no Cloudflare
Crie um Worker separado chamado `brommo-ia`, usando `ia/worker.js) como entrada.

Configure estas variáveis:
- `FIREBASE_DATABASE_URL`: URL do Realtime Database BROMMO.
- `FIREBASE_WEB_API_KEY`: chave Web API do Firebase do projecto BROMMO (variável não secreta).
- `OPENAI_MODEL`: opcional; por omissão `gpt-4o-mini`.

Configure o segredo (não o grave no GitHub nem no HTML):
```sh
npx wrangler secret put OPENAI_API_KEY
```

## Teste
- `GET /api/ia/health` deve devolver serviço online.
- `POST /api/ia/chat` exige `Authorization: Bearer <Firebase ID token>`.
- Corpo JSON: `{"message":"Resume as vendas","history":[]}`.

## Próxima etapa
Depois de publicar e testar o Worker, integrar o painel de conversa no HTML principal, guardando o histórico no navegador. Antes de permitir operações, será necessário implementar autorização server-side por função/perfil, confirmação explícita, expiração, prevenção de repetição e auditoria.

## Segurança
Não relaxar as regras Firebase para fazer a IA funcionar. Restringir CORS ao domínio final do BROMMO antes de produção. A primeira versão não deve ser considerada activada até completar a configuração e os testes no Cloudflare.
