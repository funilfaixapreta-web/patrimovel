// Capa do imóvel em JPG para as mensagens prontas da Fernanda no WhatsApp (10/12).
// As mensagens aprovadas pela Meta não mostram prévia de link; as versões
// "_foto" levam a capa do imóvel no topo, e a Meta baixa a imagem daqui:
//   GET /api/capa?codigo=AP1430   (código curto ou inteiro, ou o link do imóvel)
// Sempre devolve uma imagem: sem foto do imóvel, vai a imagem padrão do site,
// para a mensagem nunca deixar de sair por falta de foto.
import { codigoDaUrl } from "./_previa.js";

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "https://tdjvryuublqixpzqnzvs.supabase.co";
const ORG_ID = process.env.VITE_SITE_ORG_ID || "284ccccb-2ea3-464b-a89f-8185b732b38f";
const PADRAO = "/img/og-patrimovel-adm.jpg";

async function comPrazo(url, ms, init = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

async function capaDoImovel(codigo) {
  const u = new URL(`${SUPABASE_URL}/functions/v1/imoveis-vitrine`);
  u.searchParams.set("org", ORG_ID);
  u.searchParams.set("codigo", codigo);
  try {
    const r = await comPrazo(u, 5000, { headers: { Accept: "application/json" } });
    if (!r.ok) return null;
    const v = await r.json();
    return v?.imoveis?.[0]?.capa_jpg ?? null;
  } catch {
    return null;
  }
}

function imagem(bytes, tipo, cache) {
  return new Response(bytes, {
    status: 200,
    headers: {
      "Content-Type": tipo,
      "Cache-Control": cache ? "public, max-age=3600, s-maxage=3600" : "public, max-age=300",
    },
  });
}

export async function GET(request) {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || url.host;
  const codigo = codigoDaUrl((url.searchParams.get("codigo") || "").split("/").pop());

  const capa = codigo ? await capaDoImovel(codigo) : null;
  if (capa) {
    try {
      const r = await comPrazo(capa, 8000);
      if (r.ok) return imagem(await r.arrayBuffer(), "image/jpeg", true);
    } catch {
      /* cai na imagem padrão */
    }
  }
  const r = await comPrazo(`https://${host}${PADRAO}`, 8000);
  return imagem(await r.arrayBuffer(), "image/jpeg", false);
}
