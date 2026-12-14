// Prévia do link do imóvel (WhatsApp, Facebook, Google): lógica pura, sem rede.
// O site é montado no navegador; quem lê o link para montar a prévia não roda
// esse código e via só as tags da home (foto e título do site). Aqui as tags
// da página do imóvel entram já no HTML que o servidor entrega.
// Mesmas regras de título e texto da ficha (src/pages/Imovel.tsx e src/lib/vitrine.ts).

export const SITE = "https://patrimoveladm.com.br";

const ROTULO_TIPO = {
  apartamento: "Apartamento",
  "cobertura / penthouse": "Cobertura",
  casa: "Casa",
  flat: "Flat",
  sala: "Sala comercial",
  "andar corporativo": "Andar corporativo",
  loja: "Loja",
  "conjunto comercial": "Conjunto comercial",
  prédio: "Prédio",
};
const TIPOS_COMERCIAIS = ["sala", "andar corporativo", "loja", "conjunto comercial", "prédio"];

export function rotuloTipo(tipo) {
  const t = (tipo ?? "").toLowerCase();
  if (ROTULO_TIPO[t]) return ROTULO_TIPO[t];
  if (!t) return "Imóvel";
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const ehComercial = (i) => TIPOS_COMERCIAIS.includes((i.tipo ?? "").toLowerCase());
const serveParaAlugar = (i) => (i.finalidade === "locacao" || i.finalidade === "venda_locacao") && !!i.valor_locacao;
const serveParaComprar = (i) => (i.finalidade === "venda" || i.finalidade === "venda_locacao") && !!i.valor_venda;

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const area = (v) => (v ? `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(v)} m²` : "");

export function slug(texto) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const codigoCurto = (codigo) => codigo.split("_")[0].toUpperCase();

/** Código do imóvel a partir do pedaço da URL (igual a codigoDaUrl do site). */
export function codigoDaUrl(trecho) {
  let t = String(trecho ?? "").trim();
  try {
    t = decodeURIComponent(t);
  } catch {
    /* % quebrado: segue como veio */
  }
  const m = t.match(/(?:^|-)([a-z]{2,3}\d{3,5})(?:_[a-z]+)?$/i);
  return (m ? m[1] : t).toUpperCase();
}

/** Endereço amigável da ficha (igual a urlImovel do site): sem rua e sem condomínio. */
export function urlImovel(i) {
  const negocio = i.finalidade === "locacao" ? "para alugar" : i.finalidade === "venda" ? "a venda" : "";
  const quartos = i.quartos && !ehComercial(i) ? `${i.quartos} ${i.quartos === 1 ? "quarto" : "quartos"}` : "";
  const partes = [rotuloTipo(i.tipo), quartos, negocio, i.bairro, i.cidade, codigoCurto(i.codigo)];
  return `/imovel/${slug(partes.filter(Boolean).join(" "))}`;
}

/** Título, texto, foto e endereço da prévia. */
export function previa(i) {
  const partes = [rotuloTipo(i.tipo)];
  if (i.quartos && !ehComercial(i)) partes.push(`com ${i.quartos} ${i.quartos === 1 ? "quarto" : "quartos"}`);
  else if (i.area_util_m2) partes.push(`de ${area(i.area_util_m2)}`);
  const negocio = [serveParaAlugar(i) && "para alugar", serveParaComprar(i) && "à venda"].filter(Boolean).join(" e ");
  // 14/12: o título cadastrado no CRM (igual ao do site e dos portais); sem ele, o padrão.
  const doCrm = (i.titulo ?? "").replace(/\s+/g, " ").replace(/[\s|,;:–-]+$/, "").trim();
  const titulo = doCrm.length >= 10 ? doCrm : `${partes.join(" ")}${negocio ? ` ${negocio}` : ""}${i.bairro ? ` em ${i.bairro}` : ""}`;

  const valores = [
    serveParaAlugar(i) && `Aluguel ${brl.format(i.valor_locacao)}/mês`,
    serveParaComprar(i) && `Venda ${brl.format(i.valor_venda)}`,
  ].filter(Boolean);
  const detalhes = [
    i.area_util_m2 && area(i.area_util_m2),
    i.quartos && !ehComercial(i) && `${i.quartos} ${i.quartos === 1 ? "quarto" : "quartos"}`,
    i.suites && `${i.suites} ${i.suites === 1 ? "suíte" : "suítes"}`,
    i.vagas && `${i.vagas} ${i.vagas === 1 ? "vaga" : "vagas"}`,
  ].filter(Boolean);
  const local = [i.bairro, i.cidade].filter(Boolean).join(", ");
  const descricao = [
    [valores.join(" · "), detalhes.join(" · ")].filter(Boolean).join(" · "),
    local,
    `Código ${codigoCurto(i.codigo)}`,
  ]
    .filter(Boolean)
    .map((t) => `${t}.`)
    .join(" ");

  return {
    titulo: `${titulo} | Patrimóvel ADM`,
    descricao,
    imagem: i.capa_jpg || (i.fotos ?? [])[0] || null,
    url: `${SITE}${urlImovel(i)}`,
  };
}

export function esc(t) {
  return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Troca título, descrição, Open Graph e canonical da home pelos do imóvel. */
export function comPrevia(html, p) {
  const trocar = (h, re, tag) => (re.test(h) ? h.replace(re, tag) : h.replace("</head>", `    ${tag}\n  </head>`));
  let h = html;
  h = trocar(h, /<title>[\s\S]*?<\/title>/, `<title>${esc(p.titulo)}</title>`);
  h = trocar(h, /<meta name="description"[^>]*>/, `<meta name="description" content="${esc(p.descricao)}" />`);
  h = trocar(h, /<meta property="og:type"[^>]*>/, `<meta property="og:type" content="website" />`);
  h = trocar(h, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(p.titulo)}" />`);
  h = trocar(h, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(p.descricao)}" />`);
  h = trocar(h, /<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${esc(p.url)}" />`);
  h = trocar(h, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${esc(p.url)}" />`);
  h = trocar(h, /<meta name="twitter:card"[^>]*>/, `<meta name="twitter:card" content="summary_large_image" />`);
  if (p.imagem) {
    h = trocar(h, /<meta property="og:image" [^>]*>/, `<meta property="og:image" content="${esc(p.imagem)}" />`);
    h = trocar(h, /<meta property="og:image:secure_url"[^>]*>/, `<meta property="og:image:secure_url" content="${esc(p.imagem)}" />`);
    h = trocar(h, /<meta property="og:image:alt"[^>]*>/, `<meta property="og:image:alt" content="${esc(p.titulo)}" />`);
    if (/\.jpe?g($|\?)/i.test(p.imagem)) {
      h = trocar(h, /<meta property="og:image:type"[^>]*>/, `<meta property="og:image:type" content="image/jpeg" />`);
    }
  }
  return h;
}
