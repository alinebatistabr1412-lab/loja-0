import {benefits,grid,hero,product,weeklyOffers,glyph} from './design.mjs';
import {faq,footer,institution,links} from './institutional.mjs';
import {collections,products,featuredIds} from './catalog.mjs';
import {escapeHtml as esc} from './public/html.js';

const collectionLinks = collections.map(([id,label])=>['/catalogo?colecao='+id,label]);
function home() {
 return `${hero()}<div class="wrap home">${benefits}<section id="colecoes"><h2>Coleções</h2><div class="tiles">${collections.map(([id,n])=>`<a href="/catalogo?colecao=${id}"><img src="/img/${id}.webp" width="128" height="128" alt=""><span>${n}</span></a>`).join('')}</div></section>${weeklyOffers()}</div>
 <div class="wrap"><div class="collection-pair">${[['ferramentas','Ferramentas','Ferramentas para o seu próximo projeto'],['sofa','Capas de Sofá','Texturas para renovar o sofá']].map(([img,label,title])=>`<a href="/catalogo?colecao=${img==='sofa'?'capas-de-sofa':'ferramentas'}"><div><small>${label}</small><h2>${title}</h2><span>Ver coleção →</span></div><img loading="lazy" src="/img/${img}.jpg" alt=""></a>`).join('')}</div>
 <section><h2>Destaques da cozinha</h2>${grid(products.filter(p=>p.category==='casa-cozinha'))}</section>
 <section class="home-pix-banner"><a href="/catalogo" aria-label="Aproveite 5% de desconto nas compras pagas via PIX"><img loading="lazy" src="/img/banner-pix-desconto.jpg" alt="Lojas Helmer — 5% de desconto nas compras pagas via PIX"></a></section>
 <section id="sobre" class="brand-story"><div><h2>Sobre a Helmer</h2><a href="/sobre">Conheça a loja →</a></div><p>Da mesa posta ao próximo projeto da casa, nossa seleção reúne peças que fazem parte da rotina. Você compara opções, vê o preço em cada forma de pagamento e encontra ajuda em um só lugar.</p></section>${faq()}</div>`;
}
const sortLabels = [['destaques','Destaques'],['menor-preco','Menor preço'],['maior-preco','Maior preço'],['maior-desconto','Maior desconto']];
const normalize = s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
function listing(u) {
 const q=(u.searchParams.get('q')||'').trim(), col=u.searchParams.get('colecao')||'';
 const sort=sortLabels.find(([v])=>v===u.searchParams.get('ordem'))?.[0]||'destaques';
 const title=collections.find(([id])=>id===col)?.[1]||'Catálogo';
 const group=col==='mais-vendidos'?featuredIds.map(id=>products.find(p=>p.id===id)):products.filter(p=>!col||p.category===col);
 const items=group.filter(p=>normalize([p.name,collections.find(([v])=>v===p.category)?.[1],p.description].join(' ')).includes(normalize(q)));
 if(sort==='menor-preco')items.sort((a,b)=>a.price-b.price);
 if(sort==='maior-preco')items.sort((a,b)=>b.price-a.price);
 if(sort==='maior-desconto')items.sort((a,b)=>a.price/a.compare-b.price/b.compare);
 const toCollection = id=>{
  const params=new URLSearchParams();
  if(q) params.set('q',q);
  if(id) params.set('colecao',id);
  if(sort!=='destaques') params.set('ordem',sort);
  return '/catalogo'+(params.size?'?'+esc(params.toString()):'');
 };
 return [title,`<div class="wrap listing"><nav class="crumb" aria-label="Caminho do catálogo"><a href="/">Início</a><span>/</span>${title}</nav>
 <div class="listing-head"><h1>${q?'Resultados para “'+esc(q)+'”':title}</h1>${col==='mais-vendidos'?'<p>Uma seleção de destaques da Helmer para explorar esta semana.</p>':''}</div>
 <nav class="pills" aria-label="Filtrar por coleção">${[['','Todas'],...collections].map(([id,label])=>`<a href="${toCollection(id)}" ${id===col?'aria-current="page"':''}>${label}</a>`).join('')}</nav>
 <div class="list-tools"><span>${items.length} ${items.length===1?'produto encontrado':'produtos encontrados'}</span>
 <form action="/catalogo" id="sort-form">${q?`<input type="hidden" name="q" value="${esc(q)}">`:''}${col?`<input type="hidden" name="colecao" value="${esc(col)}">`:''}
 <label>Ordenar por <select name="ordem">${sortLabels.map(([key,label])=>`<option value="${key}" ${key===sort?'selected':''}>${label}</option>`).join('')}</select></label><button>Ordenar</button></form></div>
 ${items.length?grid(items):'<div class="empty-state"><h2>Nenhum produto encontrado</h2><p>Tente outro termo ou consulte todas as coleções.</p><a class="primary" href="/catalogo">Ver catálogo</a></div>'}</div>`];
}
const drawerSection=(title,items)=>`<nav aria-label="${title}"><h3>${title}</h3>${links(items)}</nav>`;
function drawers(){
 return `<dialog id="navpanel" class="drawer" aria-labelledby="nav-title"><div class="drawer-head"><img width="85" src="/img/logo.webp" alt="Helmer"><h2 id="nav-title">Menu</h2><button class="close" aria-label="Fechar menu">×</button></div><div class="drawer-scroll">${drawerSection('Departamentos',collectionLinks)}${drawerSection('Atalhos',[['/','Início'],['/#offers','Ofertas da semana'],['/catalogo','Todo o catálogo']])}${drawerSection('Ajuda e pedidos',[['/rastrear','Rastrear pedido'],['/atendimento','Fale conosco'],['/#duvidas','Dúvidas frequentes'],['/termos','Termos e políticas'],['/privacidade','Privacidade']])}</div></dialog>
 <dialog id="cartpanel" class="drawer" aria-labelledby="cart-title"><div class="drawer-head">${glyph('bag')}<h2 id="cart-title">Minha sacola</h2><button class="close" aria-label="Fechar sacola">×</button></div><div id="lines"></div><div id="bag-summary" hidden></div><p id="cart-error" role="status"></p></dialog>
 <div id="bag-toast" role="status" class="toast" hidden><span></span><button type="button">Ver sacola</button></div>`;
}
function header(q,count) {
 return `<a class="skip-link" href="#conteudo">Ir para o conteúdo</a><div class="promo">Frete grátis em todo o site <i>·</i> Até 10× sem juros</div>
 <header class="site-header"><div class="wrap bar"><button id="menu" aria-label="Abrir menu" aria-haspopup="dialog">${glyph('menu')}</button><a class="logo" href="/"><img src="/img/logo-clara.webp" alt="Lojas Helmer — início"></a>
 <form class="header-search" role="search" action="/catalogo"><input type="search" name="q" aria-label="Buscar produtos" value="${esc(q)}" placeholder="O que você está procurando?" required><button aria-label="Pesquisar">${glyph('search')}</button></form>
 <a class="help-link" href="/atendimento">Atendimento</a><button id="bag" aria-label="Abrir carrinho" aria-haspopup="dialog">${glyph('bag')}<b id="count">${count}</b></button></div></header>
 <nav class="desktop-depts" aria-label="Departamentos"><div class="wrap"><a href="/catalogo">${glyph('menu')} Departamentos</a>${links(collectionLinks.slice(1))}<a href="/#offers">Ofertas da semana</a></div></nav>`;
}
export function page(u,cart,stock) {
 let title='Lojas Helmer', description='Conheça as ofertas da Helmer em casa, cozinha, ferramentas e eletrônicos. Frete grátis, desconto no Pix e até 10 vezes sem juros.',content,status=200;
 if(u.pathname==='/')content=home();
 else if(u.pathname==='/catalogo')[title,content]=listing(u);
 else {
  const item=products.find(p=>u.pathname==='/produto/'+p.id);
  const info=institution(u.pathname);
  if(item){title=item.name;content=product(item,stock);description=item.description;}
  else if(info)[title,content,description]=info;
  else {status=404;title='Página não encontrada';content=`<section class="wrap empty-state"><small>404</small><h1>Página não encontrada</h1><p>Explore o catálogo ou escolha uma coleção para continuar.</p><a class="primary" href="/catalogo">Ver todo o catálogo</a><nav class="pills" aria-label="Coleções sugeridas">${links(collectionLinks.slice(1,4))}</nav></section>`;}
 }
 const search=u.pathname==='/catalogo'?u.searchParams.get('q')||'':'';
 return {status,html:`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="description" content="${esc(description)}"><title>${esc(title)}${title==='Lojas Helmer'?'':' · Lojas Helmer'}</title><link rel="icon" href="/favicon.png" type="image/png"><link rel="apple-touch-icon" href="/favicon.png"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/storefront.css"><script type="module" src="/shop.js"></script></head><body>${header(search,cart.count)}<main id="conteudo" tabindex="-1">${content}</main>${footer()}${drawers()}</body></html>`};
}
