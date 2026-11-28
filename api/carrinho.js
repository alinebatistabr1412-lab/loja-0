const catalog = [
  ['jogo-de-louca','Jogo de louça em cerâmica','casa-cozinha','cozinha','Cerâmica para compor a mesa e servir as refeições.','Material','Cerâmica','Use uma esponja macia para preservar a superfície.', [['Jogo padrão',14900,18900]]],
  ['headphone','Headphone de estúdio preto','eletronicos','eletronicos','Fones com arco ajustável e conchas acolchoadas.','Acabamento','Conchas acolchoadas e arco ajustável','Remova a poeira das conchas com um pano seco.', [['Preto',19900,23900]]],
  ['manta-de-trico','Manta de tricô para sofá','capas-de-sofa','sofa','Uma camada de textura para o sofá ou a poltrona.','Trama','Tricô','Consulte a etiqueta de lavagem antes da primeira limpeza.', [['Marrom',11900,14900]]],
  ['furadeira','Furadeira sem fio compacta','ferramentas','ferramentas','Ferramenta compacta para os reparos do dia a dia.','Alimentação','Sem fio','Guarde a ferramenta em local seco e consulte o manual para recarregar.', [['Kit padrão',27900,31900]]],
  ['enfeites','Conjunto de enfeites dourados','natal','natal','Enfeites em tons de dourado para a árvore de Natal.','Acabamento','Dourado','Guarde as peças separadas, protegidas de atrito.', [['Dourado',4900,6900]]],
  ['cesto','Cesto trançado com tampa','casa-cozinha','organizacao','Organizador trançado para guardar objetos de uso diário.','Construção','Corpo trançado com tampa','Use uma escova macia para retirar o pó da trama.', [['Natural',9900,12900]]],
  ['vaso','Vaso decorativo de cerâmica','casa-cozinha','decoracao','Vaso de cerâmica para mesas, aparadores e prateleiras.','Material','Cerâmica','Apoie sobre uma superfície plana e limpe com um pano macio.', [['Natural',7900,9900]]],
  ['toalhas','Jogo de toalhas brancas','casa-cozinha','banho','Toalhas brancas em dois tamanhos de kit.','Composição do kit','Duas ou quatro peças, conforme a opção escolhida','Siga a etiqueta de lavagem e seque completamente antes de guardar.', [['2 peças',13900,16900],['4 peças',20900,24900]]]
];

const products = catalog.map(([id,name,category,image,description,specName,spec,care,prices]) => {
  const variants = prices.map(([label,price,compare])=>({label,price,compare}));
  const {price,compare} = variants[0];
  return {id,name,category,image,description,specName,spec,care,variants,price,compare,options:variants.map(v=>v.label)};
});

const unit = (p, option) => p.variants.find(v => v.label === option)?.price ?? p.price;
const pixPrice = cents => Math.round(cents * 95 / 100);

function installments(total, count) {
  const base = Math.floor(total / count);
  const remainder = total % count;
  return Array.from({length: count}, (_, i) => base + Number(i < remainder));
}

function parseCookie(cookieHeader) {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(/(?:^|; )helmer_cart=([^;]+)(?:;|$)/);
  if (!match) return null;
  try {
    return JSON.parse(decodeURIComponent(match[1]));
  } catch {
    return null;
  }
}

function calculateCart(state) {
  const lines = Array.isArray(state?.lines) ? state.lines : [];
  const method = state?.method === 'card' ? 'card' : 'pix';
  const parts = Number.isInteger(state?.parts) && state.parts >= 1 && state.parts <= 10 ? state.parts : 10;

  const rows = lines.flatMap(item => {
    const p = products.find(prod => prod.id === item.product);
    if (!p || !p.options.includes(item.option)) return [];
    const itemUnit = unit(p, item.option);
    return [{
      product: item.product,
      option: item.option,
      qty: item.qty,
      name: p.name,
      image: p.image,
      unit: itemUnit,
      stock: 50
    }];
  });

  const subtotal = rows.reduce((n, r) => n + r.qty * r.unit, 0);
  const pix = rows.reduce((n, r) => n + r.qty * pixPrice(r.unit), 0);
  const count = rows.reduce((n, r) => n + r.qty, 0);

  return {
    rows,
    count,
    method,
    parts,
    subtotal,
    pix,
    discount: subtotal - pix,
    total: method === 'pix' ? pix : subtotal,
    schedule: installments(subtotal, parts),
    shipping: 0
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    return res.end();
  }

  let state = parseCookie(req.headers.cookie) || { lines: [], method: 'pix', parts: 10 };

  if (req.method === 'POST') {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch { body = {}; }
    } else if (!body) {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      try { body = JSON.parse(raw); } catch { body = {}; }
    }

    if (body?.op === 'payment') {
      if (['pix', 'card'].includes(body.method)) state.method = body.method;
      if (Number.isInteger(body.parts) && body.parts >= 1 && body.parts <= 10) state.parts = body.parts;
    } else if (body?.op === 'add' || body?.op === 'set') {
      const { id, option, qty, op } = body;
      const p = products.find(prod => prod.id === id);
      if (p && p.options.includes(option) && Number.isInteger(qty) && qty >= 0 && qty <= 30) {
        const existingIdx = state.lines.findIndex(l => l.product === id && l.option === option);
        const oldQty = existingIdx >= 0 ? state.lines[existingIdx].qty : 0;
        const nextQty = op === 'add' ? oldQty + qty : qty;

        if (nextQty > 30) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: 'O limite é de 30 unidades por opção na sacola.' }));
        }

        if (existingIdx >= 0) {
          if (nextQty <= 0) state.lines.splice(existingIdx, 1);
          else state.lines[existingIdx].qty = nextQty;
        } else if (nextQty > 0) {
          state.lines.push({ product: id, option, qty: nextQty });
        }
      }
    }

    const cookieVal = encodeURIComponent(JSON.stringify(state));
    res.setHeader('Set-Cookie', `helmer_cart=${cookieVal}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`);
  }

  const result = calculateCart(state);
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  return res.end(JSON.stringify(result));
}
