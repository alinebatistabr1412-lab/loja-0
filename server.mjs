import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {mkdirSync,readFileSync} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {products,unit} from './catalog.mjs';
import {pixPrice, installments} from './public/pricing.js';
import {page} from './views.mjs';
import {subjects} from './institutional.mjs';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
mkdirSync('data',{recursive:true});const db=new DatabaseSync('data/helmer.sqlite');
db.exec('CREATE TABLE IF NOT EXISTS lines(session TEXT,product TEXT,option TEXT,qty INTEGER CHECK(qty BETWEEN 1 AND 30),PRIMARY KEY(session,product,option))');
db.exec(`CREATE TABLE IF NOT EXISTS inventory(product TEXT,option TEXT,qty INTEGER NOT NULL CHECK(qty>=0),PRIMARY KEY(product,option));
CREATE TABLE IF NOT EXISTS preferences(session TEXT PRIMARY KEY,method TEXT,parts INTEGER)`);
const seedStocks = [[12],[9],[11],[8],[14],[10],[6],[13,7]];
const seed = db.prepare('INSERT OR IGNORE INTO inventory VALUES(?,?,?)');
for(const [i,p] of products.entries()) for(const [j,option] of p.options.entries()) seed.run(p.id,option,seedStocks[i][j]);
const stock = (id,option) => db.prepare('SELECT qty FROM inventory WHERE product=? AND option=?').get(id,option)?.qty ?? 0;
function cart(s){
 const rows=db.prepare('SELECT product,option,qty FROM lines WHERE session=? ORDER BY rowid').all(s).flatMap(r=>{
  const p=products.find(p=>p.id===r.product);
  if(!p?.options.includes(r.option)) return [];
  return [{...r,name:p.name,image:p.image,unit:unit(p,r.option),stock:stock(p.id,r.option)}];
 });
 const subtotal=rows.reduce((n,r)=>n+r.qty*r.unit,0);
 const pix=rows.reduce((n,r)=>n+r.qty*pixPrice(r.unit),0);
 const {method,parts}=db.prepare('SELECT method,parts FROM preferences WHERE session=?').get(s)||{method:'pix',parts:10};
 return {rows,count:rows.reduce((n,r)=>n+r.qty,0),method,parts,subtotal,pix,discount:subtotal-pix,total:method==='pix'?pix:subtotal,schedule:installments(subtotal,parts),shipping:0};
}
db.exec('CREATE TABLE IF NOT EXISTS subscribers(email TEXT PRIMARY KEY, created TEXT DEFAULT CURRENT_TIMESTAMP); CREATE TABLE IF NOT EXISTS requests(id TEXT PRIMARY KEY,email TEXT,message TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP)');
// Keep protocols created before the contact form gained these fields.
db.exec('BEGIN IMMEDIATE');
try {
 const columns = db.prepare('PRAGMA table_info(requests)').all().map(row => row.name);
 for (const column of ['name','subject','order_ref']) {
  if (!columns.includes(column)) db.exec(`ALTER TABLE requests ADD COLUMN ${column} TEXT`);
 }
 db.exec('COMMIT');
} catch (error) { db.exec('ROLLBACK'); throw error; }
const root=resolve('public');
const server=http.createServer(async(req,res)=>{
 try{const u=new URL(req.url,'http://localhost');const path=u.pathname;
 if(path==='/checkout'||path==='/checkout/'){
  const f=resolve(root,'checkout/index.html');
  let bytes;try{bytes=readFileSync(f)}catch{res.writeHead(404);return res.end()}
  res.setHeader('Content-Type','text/html; charset=utf-8');
  return res.end(bytes);
 }
 if(path.startsWith('/assets/')||path.startsWith('/images/')||path.startsWith('/img/')||path.startsWith('/font/')||['/favicon.ico','/favicon.png','/style.css','/shop.js','/pricing.js','/html.js','/storefront.css','/logo-correios.png','/logo-jadlog.png'].includes(path)){
  const f=resolve(root,'.'+(path==='/favicon.ico'?'/favicon.png':decodeURIComponent(path)));if(!f.startsWith(root+sep))throw Error('Arquivo inválido');
  let bytes;try{bytes=readFileSync(f)}catch{res.writeHead(404);return res.end()}
  res.setHeader('Content-Type',({'.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.html':'text/html; charset=utf-8','.json':'application/json'})[extname(f)]||'application/octet-stream');return res.end(bytes);}
 let s=(req.headers.cookie||'').match(/(?:^|; )helmer=([a-f0-9-]{36})(?:;|$)/)?.[1];
 if(!s){s=randomUUID();res.setHeader('Set-Cookie','helmer='+s+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000');}
 res.setHeader('Cache-Control','no-store');
 if(path==='/api/invictus/transactions'){
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization, X-Api-Key');
  if(req.method==='OPTIONS'){res.writeHead(200);return res.end();}
  if(req.method!=='POST'){res.writeHead(405,{'Content-Type':'application/json'});return res.end('{}');}
  let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>50000)throw Error('Corpo muito grande');}
  const bodyObj=JSON.parse(raw);
  const apiKey=process.env.VITE_INVICTUS_API_KEY||process.env.INVICTUS_API_KEY||"sk_SMP39RVMKETKVxWEfrYN6mBbGhvAkTm9tA94AL4gAyVjS7HnvlN3hQON";
  const {trackingParams,description:desc,tracking,metadata,...cleanInvictus}=bodyObj;
  const cleanDoc=String(cleanInvictus.customer?.document||'').replace(/\D/g,'');
  const cleanPhone=String(cleanInvictus.customer?.phone||'').replace(/\D/g,'');
  const cleanName=String(cleanInvictus.customer?.name||'').trim()||'Cliente Lojas Helmer';
  const cleanEmail=String(cleanInvictus.customer?.email||'').trim()||'cliente@lojashelmer.com.br';
  cleanInvictus.customer={name:cleanName,email:cleanEmail,document:cleanDoc,phone:cleanPhone.length>=10?cleanPhone:'11987654321'};
  if(Array.isArray(cleanInvictus.items)&&cleanInvictus.items.length>0){
   cleanInvictus.items=cleanInvictus.items.map((it,idx)=>{
    const itemAmount=Math.round(Number(it.amount))||0;
    const itemQty=Number(it.quantity)||1;
    const itemDesc=(it.description||it.title||(idx===0?'Pedido Lojas Helmer':`Item adicional ${idx}`)).trim();
    const cleanItem={description:itemDesc,quantity:itemQty,amount:itemAmount};
    if(it.offer_hash)cleanItem.offer_hash=it.offer_hash;
    return cleanItem;
   });
   const sumItems=cleanInvictus.items.reduce((acc,it)=>acc+it.amount,0);
   if(sumItems>0)cleanInvictus.amount=sumItems;
  }
  cleanInvictus.paymentMethod='pix';
  cleanInvictus.pix={expirationInSeconds:1800};
  const invictusRes=await fetch('https://api.invictuspayv2.com.br/api/v1/transactions',{
   method:'POST',
   headers:{'Content-Type':'application/json','Accept':'application/json','X-Api-Key':apiKey},
   body:JSON.stringify(cleanInvictus)
  });
  const invictusData=await invictusRes.json().catch(()=>({}));
  res.writeHead(invictusRes.status,{'Content-Type':'application/json; charset=utf-8'});
  return res.end(JSON.stringify(invictusData));
 }
 if(path.startsWith('/api/invictus/status')){
  res.setHeader('Access-Control-Allow-Origin','*');
  const txId=u.searchParams.get('id')||path.split('/').pop();
  const apiKey=process.env.VITE_INVICTUS_API_KEY||process.env.INVICTUS_API_KEY||"sk_SMP39RVMKETKVxWEfrYN6mBbGhvAkTm9tA94AL4gAyVjS7HnvlN3hQON";
  const invictusRes=await fetch(`https://api.invictuspayv2.com.br/api/v1/transactions/${txId}`,{
   headers:{'Accept':'application/json','X-Api-Key':apiKey}
  });
  const invictusData=await invictusRes.json().catch(()=>({}));
  res.writeHead(invictusRes.status,{'Content-Type':'application/json; charset=utf-8'});
  return res.end(JSON.stringify(invictusData));
 }
 if(['/api/novidades','/api/atendimento'].includes(path)){
  res.setHeader('Content-Type','application/json; charset=utf-8');
  if(req.method!=='POST'){res.writeHead(405);return res.end('{}');}
  if(!req.headers['content-type']?.startsWith('application/json') || (req.headers.origin && new URL(req.headers.origin).host!==req.headers.host))throw Error('Solicitação inválida.');
  let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>20000)throw Error('Mensagem muito longa.');}
  const fields=JSON.parse(raw),email=String(fields.email||'').trim().toLowerCase();
  if(email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Informe um e-mail válido.');
  if(path.endsWith('novidades')){db.prepare('INSERT OR IGNORE INTO subscribers(email) VALUES(?)').run(email);return res.end(JSON.stringify({message:'E-mail cadastrado para receber novidades.'}));}
  const message=String(fields.message||'').trim();if(!message || message.length>3000)throw Error('Confira a mensagem.');
  const name=String(fields.name||'').trim(), subject=String(fields.subject||''), order=String(fields.order||'').trim();
  if(name.length<2 || name.length>100)throw Error('Informe seu nome (2 a 100 caracteres).');
  if(!subjects.includes(subject))throw Error('Escolha o assunto do atendimento.');
  if(order.length>60)throw Error('O número do pedido deve ter até 60 caracteres.');
  const id=randomUUID();
  db.prepare('INSERT INTO requests(id,name,subject,email,order_ref,message) VALUES(?,?,?,?,?,?)').run(id,name,subject,email,order||null,message);
  return res.end(JSON.stringify({message:'Solicitação recebida.',protocol:id}));
 }
 if(path==='/api/carrinho'){
 res.setHeader('Content-Type','application/json; charset=utf-8');
 if(req.method==='POST'){
 if(req.headers.origin && new URL(req.headers.origin).host!==req.headers.host)throw Error('Origem inválida');
 if(!req.headers['content-type']?.startsWith('application/json'))throw Error('Formato inválido');
 let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>2048)throw Error('Pedido inválido')}
 const body=JSON.parse(raw);
 if(body.op==='payment'){
   if(!['pix','card'].includes(body.method)||!Number.isInteger(body.parts)||body.parts<1||body.parts>10)throw Error('Condição inválida.');
   db.prepare('INSERT OR REPLACE INTO preferences VALUES(?,?,?)').run(s,body.method,body.parts);
   return res.end(JSON.stringify(cart(s)));
 }
 const {id,option,qty,op}=body,p=products.find(p=>p.id===id);
 if(!p||!p.options.includes(option)||!Number.isInteger(qty)||qty<0||qty>30||!['add','set'].includes(op))throw Error('Confira a opção e a quantidade.');
 const old=db.prepare('SELECT qty FROM lines WHERE session=? AND product=? AND option=?').get(s,id,option)?.qty||0;
 const next=op==='add'?old+qty:qty;
 if(next>30)throw Error('O limite é de 30 unidades por opção na sacola.');
 if(next>stock(id,option) && next>old)throw Error('Quantidade superior ao estoque disponível para esta opção.');
 if(next)db.prepare('INSERT OR REPLACE INTO lines VALUES(?,?,?,?)').run(s,id,option,next);else db.prepare('DELETE FROM lines WHERE session=? AND product=? AND option=?').run(s,id,option);
 }else if(req.method!=='GET'){res.writeHead(405);return res.end();}
 return res.end(JSON.stringify(cart(s)));}
 const result=page(u,cart(s),stock);res.writeHead(result.status||200,{'Content-Type':'text/html; charset=utf-8'});res.end(result.html);
 }catch(e){res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:e.message}));}
});server.listen(Number(process.env.PORT||9429),'127.0.0.1',()=>console.log('Helmer em http://127.0.0.1:'+server.address().port));
