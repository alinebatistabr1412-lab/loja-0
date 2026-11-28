import {money,pixPrice,planLabel} from './pricing.js';
import {escapeHtml as esc} from './html.js';
const $ = (s,root=document)=>root.querySelector(s);
const all = (s,root=document)=>Array.from(root.querySelectorAll(s));
const bag=$('#cartpanel'), lines=$('#lines'), summary=$('#bag-summary'), toast=$('#bag-toast');
let toastTimer, cartQueue=Promise.resolve();
function loadCart(data) {
 const run=async()=>{
  const response=await fetch('/api/carrinho',data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});
  const result=await response.json();
  if(!response.ok)throw Error(result.error||'Não foi possível atualizar a sacola.');
  renderCart(result);
 };
 const task=cartQueue.then(run);
 cartQueue=task.catch(()=>{});
 return task;
}
function renderCart(cart) {
 $('#count').textContent=cart.count;
 lines.removeAttribute('aria-busy');
 $('#cart-error').textContent='';
 summary.hidden=!cart.rows.length;
 if(!cart.rows.length){
  lines.innerHTML='<div class="empty-state"><h3>Sua sacola está vazia</h3><p>Escolha um produto para começar.</p><a class="primary" href="/catalogo">Explorar catálogo</a></div>';
  summary.replaceChildren();
  return;
 }
 lines.innerHTML=cart.rows.map(row=>{
  const url='/produto/'+encodeURIComponent(row.product);
  return `<article class="line" data-id="${esc(row.product)}" data-option="${esc(row.option)}"><a href="${url}"><img src="/img/${encodeURIComponent(row.image)}.jpg" alt="${esc(row.name)}"></a>
  <div><a href="${url}">${esc(row.name)}</a><small>${esc(row.option)}</small><div class="step"><button data-qty="${row.qty-1}" aria-label="Diminuir quantidade">−</button><span>${row.qty}</span><button data-qty="${row.qty+1}" aria-label="Aumentar quantidade" ${row.qty>=Math.min(30,row.stock)?'disabled':''}>+</button></div></div>
  <div><strong>${money(row.unit*row.qty)}</strong><button data-qty="0" class="remove">Remover</button></div></article>`;
 }).join('');
 summary.innerHTML=`<h3>Resumo da sacola</h3>
 <div class="tot"><span>Subtotal</span><span>${money(cart.subtotal)}</span></div>
 <div class="tot"><span>Frete</span><b>Grátis</b></div>
 <div class="tot grand"><strong>Total</strong><strong>${money(cart.subtotal)}</strong></div>
 <a href="/checkout" class="primary finalize-btn" style="display:block;text-align:center;text-decoration:none;margin-top:14px;padding:14px;font-weight:700;border-radius:8px;background:var(--orange);color:#fff;box-shadow:0 4px 14px rgba(255,104,1,0.35);">Finalizar compra</a>
 <button class="continue" style="display:block;width:100%;text-align:center;background:none;border:none;margin-top:8px;padding:8px;cursor:pointer;color:var(--muted);font-size:0.88rem;">Continuar comprando</button>`;
 summary.dataset.parts=cart.parts;
 try {
  const checkoutItems = cart.rows.map(row => ({
   product: {
    id: row.product,
    name: row.name + (row.option ? ` - ${row.option}` : ''),
    price: row.unit / 100,
    originalPrice: (row.unit / 100) * 1.25,
    image: `/img/${encodeURIComponent(row.image)}.jpg`,
    images: [`/img/${encodeURIComponent(row.image)}.jpg`],
    category: 'Geral',
    rating: 5,
    reviews: 48,
    description: row.name,
    features: ['Frete grátis', 'Garantia Helmer'],
    inStock: true,
    offerHash: 'off_01m5kxh7zxvff29296d66aa04p',
   },
   quantity: row.qty,
   variantLabel: row.option,
  }));
  if (checkoutItems.length > 0) {
   localStorage.setItem("checkout_cart_items", JSON.stringify(checkoutItems));
  }
 } catch (_) {}
}
async function openBag(){
 toast.hidden=true;
 if(!bag.open)bag.showModal();
 lines.setAttribute('aria-busy','true');
 lines.innerHTML='<div class="bag-loading" role="status"><i></i> Carregando sua sacola…</div>';
 summary.hidden=true;$('#cart-error').textContent='';
 try{await loadCart();}catch(e){lines.removeAttribute('aria-busy');lines.textContent='';$('#cart-error').textContent=e.message;}
}
async function changeCart(data){
 bag.classList.add('updating');
 try{await loadCart(data);}catch(e){$('#cart-error').textContent=e.message;}
 finally{bag.classList.remove('updating');}
}
bag.addEventListener('click',e=>{
 const target=e.target.closest('button');
 if(!target||bag.classList.contains('updating'))return;
 const row=target.closest('.line');
 if(row && target.hasAttribute('data-qty'))changeCart({op:'set',id:row.dataset.id,option:row.dataset.option,qty:Number(target.dataset.qty)});
 if(target.dataset.method)changeCart({op:'payment',method:target.dataset.method,parts:Number(summary.dataset.parts)});
 if(target.matches('.continue'))bag.close();
});
summary.addEventListener('change',e=>{if(e.target.id==='parts'&&!bag.classList.contains('updating'))changeCart({op:'payment',method:'card',parts:Number(e.target.value)});});
$('#bag').onclick=openBag;
$('button',toast).onclick=openBag;
$('#menu').onclick=()=>$('#navpanel').showModal();
all('dialog').forEach(dialog=>{
 $('.close',dialog).onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{
  if(e.target.closest('a[href]'))dialog.close();
  if(e.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
 });
});
const mobile=matchMedia('(max-width:700px)');
const syncFooter=()=>all('.footer-group').forEach(d=>d.open=!mobile.matches);
syncFooter();mobile.addEventListener('change',syncFooter);
if(location.protocol==='https:')$('#secure-mark span').textContent='Site seguro (SSL)';
const header=$('.site-header');
const applyShadow=()=>header.classList.toggle('scrolled',scrollY>10);
applyShadow();window.addEventListener('scroll',applyShadow,{passive:true});
$('.header-search').addEventListener('submit',e=>{
 const field=e.currentTarget.elements.q;
 field.value=field.value.trim();
 if(!field.value){e.preventDefault();field.reportValidity();}
});
const sort=$('#sort-form');
if(sort){$('button',sort).hidden=true;sort.elements.ordem.onchange=()=>sort.requestSubmit();}
const select=$('#offer-category');
if(select) {
 const buttons=all('[data-filter]'),cards=all('#offer-products .card');
 function filter(category){
  select.value=category;
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===category)));
  let count=0;
  cards.forEach(c=>{c.hidden=Boolean(category)&&c.dataset.category!==category;if(!c.hidden)count++;});
  $('#offer-count').textContent=count===1?'1 produto':count+' produtos';
 }
 buttons.forEach(b=>b.onclick=()=>filter(b.dataset.filter));select.onchange=()=>filter(select.value);filter(select.value);
}
all('[data-quick]').forEach(button=>button.onclick=async()=>{
 const card=button.closest('.card'),error=$('.quick-error',card);
 button.disabled=true;button.setAttribute('aria-busy','true');error.textContent='';
 try{
  await loadCart({op:'add',id:button.dataset.quick,option:button.dataset.option,qty:1});
  $('span',toast).textContent=$('h3',card).textContent+' na sacola';
  toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{if(!toast.contains(document.activeElement))toast.hidden=true;},5500);
 }catch(e){error.textContent=e.message;}finally{button.disabled=false;button.removeAttribute('aria-busy');}
});

const buy=$('#buy');
if(buy){
 const qty=$('#qty'), main=$('.add-main'), sticky=$('#sticky-buy'), stickyButton=$('button',sticky);
 const selected=()=>$('[name=option]:checked',buy);
 let saving=false;
 function syncControls(){
  const stock=Number(selected().dataset.stock);
  for(const b of all('[data-step]',buy))b.disabled=saving||(Number(b.dataset.step)<0?Number(qty.value)<=1:Number(qty.value)>=Number(qty.max));
  main.disabled=stickyButton.disabled=saving||stock===0;
 }
 function setVariant(){
  const r=selected(),price=Number(r.dataset.unit),old=Number(r.dataset.old),stock=Number(r.dataset.stock);
  $('#unit').textContent=money(price);$('#pix-price').textContent=$('#sticky-price').textContent=money(pixPrice(price));$('#old').textContent=money(old);
  $('#pct').textContent='− '+Math.round(100*(1-price/old))+'%';$('#credit-plan').textContent=planLabel(price,10);$('#chosen').textContent=r.value;
  qty.max=Math.min(30,stock);qty.value=stock?Math.max(1,Math.min(Number(qty.value)||1,Number(qty.max))):0;
  $('#stock-label').textContent=stock?'Restam '+stock+(stock===1?' unidade':' unidades'):'Esgotado';$('#stock-meter').max=Math.max(15,stock);$('#stock-meter').value=stock;
  syncControls();
 }
 all('[name=option]',buy).forEach(r=>r.onchange=setVariant);setVariant();
 all('[data-step]',buy).forEach(b=>b.onclick=()=>{qty.value=Math.max(1,Math.min(+qty.max,Number(qty.value)+Number(b.dataset.step)));syncControls();});
 qty.addEventListener('input',syncControls);
 function payment(tab){
  const price=Number(selected().dataset.unit);
  all('[data-paytab]').forEach(b=>b.setAttribute('aria-pressed',String(tab===b.dataset.paytab)));
  $('#pay-body').innerHTML=tab==='pix'?`<div class="pix-detail"><img src="/img/pagamentos/pix.svg" alt=""><div><small>À vista no Pix</small><strong>${money(pixPrice(price))}</strong></div></div><p>Você economiza ${money(price-pixPrice(price))} no Pix.</p>`:`<table><caption>Parcelamento sem juros · ${money(price)}</caption><tbody>${Array.from({length:10},(_,i)=>`<tr><th>${i+1}×</th><td>${planLabel(price,i+1)}</td></tr>`).join('')}</tbody></table>`;
 }
 $('#show-pay').onclick=()=>{payment('pix');$('#pay-dialog').showModal();};
 all('[data-paytab]').forEach(b=>b.onclick=()=>payment(b.dataset.paytab));
 $('.zoom-photo').onclick=()=>$('#lightbox').showModal();
 const observer=new IntersectionObserver(([entry])=>{sticky.hidden=entry.isIntersecting;},{rootMargin:'-'+header.offsetHeight+'px 0px 0px 0px'});
 observer.observe(main);
 buy.onsubmit=async e=>{
  e.preventDefault();if(saving)return;saving=true;syncControls();$('#notice').textContent='';
  try{await loadCart({op:'add',id:buy.dataset.id,option:selected().value,qty:Number(qty.value)});bag.showModal();}
  catch(err){$('#notice').textContent=err.message;main.scrollIntoView({block:'center'});}finally{saving=false;syncControls();}
 };
}
all('form[data-action]').forEach(form=>form.onsubmit=async e=>{
 e.preventDefault();
 const feedback=form.nextElementSibling,button=$('button',form),confirmation=feedback.nextElementSibling;
 button.disabled=true;feedback.dataset.state='pending';feedback.textContent='Enviando…';
 if(confirmation?.matches('.confirmation'))confirmation.hidden=true;
 try {
  const response=await fetch('/api/'+form.dataset.action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))});
  const result=await response.json();if(!response.ok)throw Error(result.error||'Tente novamente.');
  feedback.dataset.state='success';feedback.textContent=result.message;
  if(result.protocol){confirmation.hidden=false;$('code',confirmation).textContent=result.protocol;$('small',confirmation).textContent='';}
  form.reset();
 }catch(err){feedback.dataset.state='error';feedback.textContent=err.message;}finally{button.disabled=false;}
});
const copy=$('[data-copy]');
if(copy)copy.onclick=async()=>{
 const code=$('code',copy.parentElement),status=$('small',copy.parentElement);
 try{await navigator.clipboard.writeText(code.textContent);status.textContent='Protocolo copiado.';}
 catch{const range=document.createRange();range.selectNodeContents(code);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);status.textContent='Protocolo selecionado. Use a opção Copiar do navegador.';}
};
const tracking=$('#tracking');
if(tracking)tracking.elements.objetos.oninput=e=>{e.target.value=e.target.value.toUpperCase().replace(/\s/g,'');};

