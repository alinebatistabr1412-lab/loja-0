import {products,collections} from './catalog.mjs';
import {money,pixPrice,planLabel} from './public/pricing.js';

const paths={
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
 search:'<circle cx="10" cy="10" r="6.5"/><path d="m15.2 15.2 5.8 5.8"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
 bag:'<path d="M4 7h16l-1 14H5zM8 9V6a4 4 0 0 1 8 0v3"/>',
 truck:'<path d="M2 5h12v12H2zM14 9h4l4 5v3h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
 card:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="M2 9h20M5 15h4"/>',
 box:'<path d="m2 7 10-5 10 5-10 5zM2 7v11l10 5 10-5V7M12 12v11"/>',
 zoom:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6M10 7v6"/>',
 shield:'<path d="M12 2 3.5 5.4v5.5c0 5.4 3.5 9.1 8.5 11.1 5-2 8.5-5.7 8.5-11.1V5.4z"/><path d="m8.5 11.8 2.3 2.4 4.8-5"/>',
 star:'<path d="m12 2.6 2.9 5.9 6.5.95-4.7 4.55 1.1 6.45L12 17.4l-5.8 3.05 1.1-6.45-4.7-4.55 6.5-.95z"/>',
 filters:'<path d="M3 7h8m4 0h6M3 17h3m4 0h11"/><circle cx="13" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
 return:'<path d="M3 9h12a6 6 0 0 1 0 12h-4M3 9l5-5M3 9l5 5"/>',
};
export const glyph = key => key==='pix'?'<img class="pix-icon" alt="" src="/img/pagamentos/pix.svg">':`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths[key]}</svg>`;
export function marks(){
 const names={visa:'Visa',mastercard:'Mastercard',amex:'American Express',diners:'Diners Club',discover:'Discover',elo:'Elo',hipercard:'Hipercard',hiper:'Hiper',pix:'Pix'};
 return '<div class="paymarks">'+Object.entries(names).map(([id,name])=>`<span><img loading="lazy" src="/img/pagamentos/${id}.${['hiper','pix'].includes(id)?'svg':'png'}" alt="${name}"></span>`).join('')+'</div>';
}
const cat=p=>collections.find(([id])=>id===p.category)?.[1];
const discount=(price,was)=>Math.round(100*(1-price/was));
export const benefits='<div class="benefits retail-benefits">'+[['pix','Pagamento à vista','5% de desconto no Pix'],['card','Cartão de crédito','Até 10× sem juros'],['truck','Frete grátis','Em todo o catálogo'],['bag','Sua sacola','Salva neste navegador']].map(([i,k,v])=>`<div>${glyph(i)}<span><small>${k}</small><b>${v}</b></span></div>`).join('')+'</div>';
export function hero(){
 const off=Math.max(...products.map(p=>discount(p.price,p.compare)));
 return `<div class="hero-shell"><div class="hero-story"><div class="hero-editorial"><span class="campaign-label">Ofertas da semana</span><h1>Sua casa,<br> em oferta<span>.</span></h1><p>Até <b>${off}% de desconto</b> na seleção da semana.</p><a class="campaign-button" href="#offers">Explorar ofertas</a></div><a href="/catalogo" class="hero"><img width="1254" height="1254" fetchpriority="high" src="/img/fachada.webp" alt="Fachada ilustrativa Lojas Helmer · explorar catálogo"></a></div></div>`;
}
function rating(p, compact = false) {
 const {average = 0, count = 0} = p.reviewSummary ?? {};
 if (compact && !count) return '';
 const label = count ? `${average.toLocaleString('pt-BR')} de 5 · ${count} avaliações` : 'Ainda sem avaliações';
 const stars = glyph('star').repeat(5);
 return `<span class="rating" role="img" aria-label="${label}" title="${label}">
  <span class="rating-stars" aria-hidden="true">${stars}<span class="stars-filled" style="width:${Math.min(100,Math.max(0,average*20))}%">${stars}</span></span>
  <span aria-hidden="true">${compact ? '('+count+')' : label}</span></span>`;
}
export function card(p) {
 const url = '/produto/'+p.id;
 const bag = p.options.length === 1
  ? `<button class="photo-bag" data-quick="${p.id}" data-option="${p.options[0]}" aria-label="Adicionar ${p.name} à sacola">${glyph('bag')}</button>`
  : `<a class="photo-bag" href="${url}" aria-label="Escolher opção de ${p.name}">${glyph('bag')}</a>`;
 return `<article class="card retail-card" data-category="${p.category}">
  <div class="photo"><a href="${url}" aria-label="Ver ${p.name}"><img width="520" height="520" src="/img/${p.image}.jpg" alt="${p.name}" loading="lazy"></a><span class="discount">− ${discount(p.price,p.compare)}%</span>${bag}</div>
  <div class="card-copy"><h3><a href="${url}">${p.name}</a></h3>${rating(p,true)}
   <div class="card-price"><strong>${money(p.price)}</strong> <del>${money(p.compare)}</del></div>
   <div class="card-plan">${glyph('card')}<span>Até ${planLabel(p.price,10)} sem juros</span></div>
   <small class="card-pix">${money(pixPrice(p.price))} no Pix</small>
  </div><small class="quick-error" role="status"></small></article>`;
}
export const grid = items => '<div class="grid">'+items.map(card).join('')+'</div>';
export function weeklyOffers() {
 const filters = [['','Todas as ofertas'],...collections.filter(([id])=>products.some(p=>p.category===id))];
 return `<section id="offers" class="weekly" aria-labelledby="weekly-title">
  <h2 id="weekly-title">Ofertas da semana</h2>
  <div class="weekly-tabs" role="group" aria-label="Filtrar ofertas por categoria">
   ${filters.map(([id,name])=>`<button type="button" data-filter="${id}" aria-pressed="${id===''}" aria-controls="offer-products">${name}</button>`).join('')}
  </div>
  <label class="weekly-select">${glyph('filters')}<span class="sr">Categoria das ofertas</span>
   <select id="offer-category" aria-controls="offer-products">${filters.map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}</select>
  </label>
  <div id="offer-products">${grid(products)}</div><span class="sr" id="offer-count" role="status"></span>
 </section>`;
}
export function product(p,stock){
 const inventory=p.options.map(o=>stock(p.id,o));
 const first=Math.max(0,inventory.findIndex(q=>q>0));
 const {price,compare:was}=p.variants[first];
 return `<div class="wrap pdp"><nav class="crumb" aria-label="Caminho do produto"><a href="/">Início</a><span>/</span><a href="/catalogo?colecao=${p.category}">${cat(p)}</a><span>/</span>${p.name}</nav><div class="product"><div class="gallery"><button class="zoom-photo" aria-label="Ampliar foto de ${p.name}"><img src="/img/${p.image}.jpg" alt="${p.name}" fetchpriority="high"><span>${glyph('zoom')}</span></button></div><div class="buy">
 <a class="department-name" href="/catalogo?colecao=${p.category}">${cat(p)}</a>
 <h1>${p.name}</h1>${rating(p)}
 <div class="buy-prices">
  <div class="offer-price"><strong id="unit">${money(price)}</strong><del id="old">${money(was)}</del><span class="discount" id="pct">− ${discount(price,was)}%</span></div>
  <div class="installment-line">${glyph('card')}<span>Em até <strong id="credit-plan">${planLabel(price,10)}</strong> sem juros</span></div>
  <button class="payment-options" type="button" id="show-pay">${glyph('card')} Formas de pagamento</button>
  <div class="pix-offer">${glyph('pix')}<span><b>5% OFF</b> no Pix</span><strong id="pix-price">${money(pixPrice(price))}</strong></div>
 </div>
 <form id="buy" data-id="${p.id}">
  <div class="buy-controls">
   <fieldset ${p.options.length===1?'hidden':''}><legend>Opção <b id="chosen">${p.options[first]}</b></legend>${p.options.map((o,i)=>`<label><input type="radio" name="option" value="${o}" data-unit="${p.variants[i].price}" data-old="${p.variants[i].compare}" data-stock="${inventory[i]}" ${i===first?'checked':''} ${!inventory[i]?'disabled':''}><span>${o}</span></label>`).join('')}</fieldset>
   <div class="buy-quantity"><label for="qty">Quantidade</label><div class="step"><button type="button" data-step="-1" aria-label="Diminuir quantidade">−</button><input id="qty" inputmode="numeric" type="number" min="1" max="${Math.min(30,inventory[first])}" value="1" required><button type="button" data-step="1" aria-label="Aumentar quantidade">+</button></div></div>
  </div>
  <a href="/entrega" class="shipping-note"><img src="/img/correios.png" alt="" width="37" height="28"><span><strong>Frete grátis</strong> em todo o site<small>Consulte as condições de entrega</small></span><span aria-hidden="true">›</span></a>
  <div class="stock-strip"><strong id="stock-label">${inventory[first]?'Restam '+inventory[first]+' unidades':'Esgotado'}</strong><progress id="stock-meter" aria-label="Estoque da opção" max="${Math.max(15,inventory[first])}" value="${inventory[first]}"></progress></div>
  <button class="primary add-main" ${!inventory[first]?'disabled':''}>${glyph('bag')} Adicionar ao carrinho</button><small role="status" id="notice"></small>
 </form>
 <div class="buy-services">
  <a href="/entrega">${glyph('truck')}<span><strong>Frete grátis</strong><small>Entrega sem custo adicional em todo o catálogo.</small></span></a>
  <a href="/trocas">${glyph('shield')}<span><strong>Trocas e devoluções</strong><small>Até 7 dias após o recebimento para solicitar a devolução.</small></span></a>
 </div><a class="detail-link" href="#descricao">Ver descrição e características ↓</a></div></div>
 <section id="descricao" class="product-details"><h2>Sobre o produto</h2>
  <details open><summary>Descrição</summary><p>${p.description}</p></details>
  <details open><summary>Ficha técnica e características</summary><dl><dt>Departamento</dt><dd>${cat(p)}</dd><dt>Opções</dt><dd>${p.options.join(' · ')}</dd><dt>${p.specName}</dt><dd>${p.spec}</dd><dt>Conservação</dt><dd>${p.care}</dd><dt>Garantia</dt><dd>Garantia legal para vícios do produto. <a href="/trocas">Ver condições</a></dd><dt>Envio</dt><dd>Frete grátis. <a href="/entrega">Consultar entrega e postagem</a></dd></dl></details>
 </section><section><h2>Combine com a sua escolha</h2>${grid(products.filter(o=>o!==p).sort((a,b)=>Number(b.category===p.category)-Number(a.category===p.category)).slice(0,4))}</section>
 <div id="sticky-buy" class="sticky-buy" hidden><div><small>No Pix</small><strong id="sticky-price">${money(pixPrice(price))}</strong></div><button class="primary" form="buy" type="submit" ${inventory[first]?'':'disabled'}>${glyph('bag')} Adicionar à sacola</button></div>
 <dialog id="pay-dialog" aria-labelledby="pay-title"><button class="close" aria-label="Fechar">×</button><h2 id="pay-title">Formas de pagamento</h2><div class="pay-switch"><button type="button" data-paytab="pix" aria-pressed="true">${glyph('pix')} Pix</button><button type="button" data-paytab="card" aria-pressed="false">${glyph('card')} Cartão</button></div><div id="pay-body"></div></dialog><dialog id="lightbox" aria-labelledby="zoom-title"><h2 class="sr" id="zoom-title">Foto ampliada de ${p.name}</h2><button class="close" aria-label="Fechar">×</button><img src="/img/${p.image}.jpg" alt="${p.name}"></dialog></div>`;
}
