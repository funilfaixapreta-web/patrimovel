// Página do imóvel com a prévia certa no link (10/12).
// O vercel.json manda /imovel/<trecho> para cá. Devolve o mesmo index.html do
// site (o React abre a ficha normalmente), mas com título, texto e FOTO do
// imóvel nas tags, que é o que o WhatsApp lê para montar a prévia.
// Se algo falhar, devolve o index.html como está: o site abre igual.
import { codigoDaUrl, comPrevia, previa } from "./_previa.js";

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "https://tdjvryuublqixpzqnzvs.supabase.co";
const ORG_ID = process.env.VITE_SITE_ORG_ID || "284ccccb-2ea3-464b-a89f-8185b732b38f";

async function paginaBase(origem) {
  const r = await fetch(`${origem}/index.html`, { headers: { Accept: "text/html" } });
  if (!r.ok) throw new Error(`index.html respondeu ${r.status}`);
  return r.text();
}

async function imovel(codigo) {
  const u = new URL(`${SUPABASE_URL}/functions/v1/imoveis-vitrine`);
  u.searchParams.set("org", ORG_ID);
  u.searchParams.set("codigo", codigo);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 4000);
  try {
    const r = await fetch(u, { headers: { Accept: "application/json" }, signal: ctrl.signal });
    if (!r.ok) return null;
    const v = await r.json();
    return v?.imoveis?.[0] ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

function html(corpo, cache) {
  return new Response(corpo, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      // Navegador sempre confere; a CDN da Vercel guarda 5 min (e serve a antiga
      // enquanto atualiza), para o preço e a foto acompanharem o CRM.
      "Cache-Control": "public, max-age=0, must-revalidate",
      ...(cache ? { "CDN-Cache-Control": "public, s-maxage=300, stale-while-revalidate=86400" } : {}),
    },
  });
}

export async function GET(request) {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || url.host;
  const origem = `https://${host}`;
  const trecho = url.searchParams.get("trecho") || "";

  const [base, i] = await Promise.all([paginaBase(origem), trecho ? imovel(codigoDaUrl(trecho)) : null]);
  if (!i) return html(base, false);
  try {
    return html(comPrevia(base, previa(i)), true);
  } catch (e) {
    console.error("imovel-previa", e);
    return html(base, false);
  }
}
