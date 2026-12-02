const ADMIN_UID = "L1IrH0cnzxM1R4r8Hbj1025iEmk2";
const NODES = ["products", "orders", "movements"];
const ADMIN_ONLY = ["expenses", "financeMoves", "journalEntries", "dayState", "settings", "auditEvents", "purchases", "suppliers", "clients", "commercialDocs", "inventoryState"];

function reply(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "GET,POST,OPTIONS" } });
}
async function userFromToken(token, env) {
  if (!env.FIREBASE_WEB_API_KEY) throw new Error("Configuração Firebase incompleta no Worker (FIREBASE_WEB_API_KEY).");
  const r = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + env.FIREBASE_WEB_API_KEY, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken: token })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const code = String(j.error?.message || "FIREBASE_AUTH_ERROR").slice(0, 120);
    console.error("Firebase accounts:lookup rejeitou o token:", code);
    if (code === "API_KEY_INVALID" || code === "INVALID_API_KEY") throw new Error("A chave Firebase configurada no Worker é inválida. Confirme FIREBASE_WEB_API_KEY.");
    if (code === "TOKEN_EXPIRED" || code === "INVALID_ID_TOKEN" || code === "USER_NOT_FOUND") throw new Error("O Firebase rejeitou o ID token (" + code + "). Atualize a sessão e tente novamente.");
    if (code === "USER_DISABLED") throw new Error("A conta Firebase está desactivada.");
    throw new Error("Falha na validação Firebase: " + code);
  }
  const u = j.users?.[0];
  if (!u?.localId) throw new Error("Firebase não devolveu um utilizador autenticado.");
  return { uid: u.localId, email: u.email || "" };
}
async function readData(env, token, node) {
  const base = env.FIREBASE_DATABASE_URL.replace(/\/$/, "");
  const r = await fetch(base + "/data/" + node + ".json?auth=" + encodeURIComponent(token));
  if (!r.ok) return undefined;
  return await r.json();
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (env.APP_ORIGIN && origin && origin !== env.APP_ORIGIN) return reply({ error: "Origem não autorizada." }, 403);
    if (request.method === "OPTIONS") return reply({});
    const url = new URL(request.url);
    if (url.pathname === "/api/ia/health") return reply({ service: "BROMMO IA", status: "online", mode: "read-only" });
    if (url.pathname !== "/api/ia/chat" || request.method !== "POST") return reply({ error: "Endpoint não encontrado." }, 404);
    try {
      const bearer = request.headers.get("authorization") || "";
      const token = bearer.startsWith("Bearer ") ? bearer.slice(7) : "";
      if (!token) return reply({ error: "Inicie sessão no BROMMO." }, 401);
      const user = await userFromToken(token, env);
      const dbUrl = env.FIREBASE_DATABASE_URL.endsWith("/") ? env.FIREBASE_DATABASE_URL.slice(0, -1) : env.FIREBASE_DATABASE_URL;
      const profileUrl = dbUrl + "/userProfiles/" + encodeURIComponent(user.uid) + ".json?auth=" + encodeURIComponent(token);
      const profileResponse = await fetch(profileUrl);
      const profile = profileResponse.ok ? await profileResponse.json() : null;
      if (user.uid !== ADMIN_UID && (!profile || profile.active !== true)) return reply({ error: "Perfil BROMMO inactivo ou sem autorização." }, 403);
      if (!env.OPENAI_API_KEY) return reply({ error: "Configure o segredo OPENAI_API_KEY no Cloudflare." }, 503);
      const body = await request.json();
      const message = String(body.message || "").trim();
      if (!message || message.length > 5000) return reply({ error: "Pergunta vazia ou demasiado longa." }, 400);
      const admin = user.uid === ADMIN_UID;
      const permissions = profile?.permissions || { products: true, sales: true, stock: true, orders: true };
      const nodes = admin ? [...NODES, ...ADMIN_ONLY] : NODES.filter(node => node === "products" ? permissions.products !== false : node === "orders" ? permissions.orders !== false : permissions.stock !== false);
      const data = {};
      for (const node of nodes) {
        const value = await readData(env, token, node);
        if (value !== undefined && value !== null) data[node] = value;
      }
      const history = Array.isArray(body.history) ? body.history.slice(-8).filter(x => ["user", "assistant"].includes(x.role)).map(x => ({ role: x.role, content: String(x.content || "").slice(0, 2000) })) : [];
      const instructions = "És o BROMMO IA, assistente de gestão de farmácia em Moçambique. Responde em português. Usa somente os dados autorizados abaixo; não inventes números. Distingue vendas, recebimentos, dívidas, despesas e lucro. Esta versão é apenas de consulta: nunca alteres stock, despesas, pagamentos ou qualquer registo; não afirmes que executaste operações. Funcionários não devem receber dados financeiros administrativos. Se pedirem uma operação, explica que deve ser feita no módulo autorizado do BROMMO. Dados autorizados: " + JSON.stringify(data).slice(0, 22000);
      const ai = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { "authorization": "Bearer " + env.OPENAI_API_KEY, "content-type": "application/json" },
        body: JSON.stringify({ model: env.OPENAI_MODEL || "gpt-4o-mini", instructions, input: [...history, { role: "user", content: message }], max_output_tokens: 900 })
      });
      const out = await ai.json();
      if (!ai.ok) return reply({ error: out.error?.message || "Erro ao consultar a IA." }, 502);
      const answer = out.output_text || (out.output || []).flatMap(x => x.content || []).filter(x => x.type === "output_text").map(x => x.text).join("\n");
      return reply({ answer: answer || "Não foi possível gerar resposta.", readOnly: true, role: admin ? "admin" : "staff" });
    } catch (e) { return reply({ error: e.message || "Erro interno." }, 400); }
  }
};
