// 2gether：讓網站在 Cloudflare 上也能使用 AI（AI 寵物、AI 二次審查等）
// 需要在 Cloudflare Pages 專案的「設定 → 繫結」加入 Workers AI，變數名稱填 AI
const MODELS = ["@cf/zai-org/glm-4.7-flash", "@cf/meta/llama-3.1-8b-instruct"];
const SYSTEM = "你是心理健康同儕陪伴平台 2gether 的助手。一律使用繁體中文（台灣用語），不要使用簡體字。不提供診斷或醫療建議。直接給出答案，不要說明你的思考過程。";

function pickText(r) {
  if (!r) return "";
  if (typeof r === "string") return r;
  if (typeof r.response === "string") return r.response;
  const c = r.choices && r.choices[0];
  if (c && c.message && typeof c.message.content === "string") return c.message.content;
  if (c && typeof c.text === "string") return c.text;
  return "";
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  if (origin) {
    try {
      if (new URL(origin).host !== new URL(request.url).host) return new Response("forbidden", { status: 403 });
    } catch (e) {
      return new Response("forbidden", { status: 403 });
    }
  }
  if (!env.AI) return Response.json({ text: null, error: "no-binding" }, { status: 503 });
  let body;
  try { body = await request.json(); } catch (e) { return new Response("bad request", { status: 400 }); }
  const prompt = String((body && body.prompt) || "").slice(0, 6000);
  if (!prompt.trim()) return new Response("bad request", { status: 400 });
  const messages = [{ role: "system", content: SYSTEM }, { role: "user", content: prompt }];
  for (const model of MODELS) {
    try {
      const r = await env.AI.run(model, { messages, max_tokens: 600, temperature: 0.7 });
      const text = pickText(r).replace(/<think>[\s\S]*?<\/think>/g, "").trim();
      if (text) return Response.json({ text, model });
    } catch (e) { /* 換下一個模型 */ }
  }
  return Response.json({ text: null, error: "model-failed" }, { status: 502 });
}

export async function onRequestGet({ env }) {
  return Response.json({ ok: true, aiBinding: !!env.AI });
}
