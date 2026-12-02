# BROMMO IA — integração inicial

Esta integração está numa branch separada e não altera a versão principal do BROMMO.

**Endereço público do BROMMO:** https://mane22-star.github.io/bromoapk/
**Origem permitida no Worker:** https://mane22-star.github.io

## Incluído
- `worker.js`: Cloudflare Worker separado.
- `wrangler.toml`: configuração do Firebase, modelo OpenAI e origem exacta do GitHub Pages.
- Painel de conversa adicionado ao `index.html`.
- Histórico local separado por UID Firebase.
- Autenticação por Firebase ID token.
- Verificação de perfil activo e permissões dos módulos para funcionários.
- Leitura dos nós do Realtime Database usando o token do próprio utilizador, mantendo as regras Firebase activas.
- Consulta de nós financeiros/administrativos apenas para o UID administrador configurado no Worker.
- Modo somente leitura. Nenhuma operação de stock, despesas, pagamentos, caixa ou contabilidade é executada.

## Publicar o Worker no Cloudflare
1. Crie um Worker novo chamado `brommo-ia`. Não substitua o Worker que publica o BROMMO.
2. Publique o conteúdo de `ia/worker.js` como código do Worker.
3. Configure as variáveis conforme `ia/wrangler.toml`, incluindo `APP_ORIGIN=https://mane22-star.github.io`.
4. Configure a chave OpenAI como segredo, nunca como variável pública:
   ```sh
   npx wrangler secret put OPENAI_API_KEY
   ```
5. Guarde e publique o Worker. O endpoint de saúde é `GET /api/ia/health`.

## Ligar o painel BROMMO
1. Abra https://mane22-star.github.io/bromoapk/ e entre com a sua conta Firebase.
2. Abra **BROMMO IA** no menu lateral.
3. No campo de endereço, introduza apenas o endereço base do Worker, por exemplo `https://brommo-ia.seu-subdominio.workers.dev`.
4. Clique em **Guardar endereço** e envie uma pergunta de teste.

O painel obtém o ID token da sessão Firebase actual e envia-o no cabeçalho Authorization. A chave OpenAI nunca é enviada ao navegador.

## Testes obrigatórios
- Administrador: verificar consultas de produtos, vendas, stock e dados financeiros.
- Funcionário: verificar apenas módulos autorizados pelo seu perfil.
- Funcionário: confirmar que despesas, caixa, finanças, contabilidade, auditoria e configurações não são disponibilizadas.
- Testar sessão expirada, perfil inactivo, Worker indisponível e origem diferente do domínio configurado.

## Segurança e limites
- Não relaxar as regras Firebase para fazer a IA funcionar.
- Não colocar `OPENAI_API_KEY` no HTML nem no GitHub.
- O Worker confirma o UID administrador no servidor e verifica o perfil dos funcionários.
- O Firebase continua a validar as leituras feitas com o ID token.
- A IA não executa operações. A execução com confirmação, expiração, prevenção de repetição e auditoria será uma etapa separada, depois de validar esta versão.
- O histórico inicial fica no armazenamento local do navegador, separado por UID; não é ainda sincronizado entre dispositivos.
