import {marks,glyph} from './design.mjs';

export const subjects = ['Produtos e disponibilidade','Entrega e rastreamento','Trocas e devoluções','Reembolso','Privacidade e dados','Outros assuntos'];
const company = {
 name:'Helmer Varejo Ilustrativo Ltda.', cnpj:'00.000.000/0000-00',
 address:'Rua Exemplo, 100 · Centro · São Paulo, SP', email:'atendimento@lojashelmer.example',
 hours:'Segunda a sexta, das 9h às 18h (Brasília)', dispatch:'até 2 dias úteis'
};
const cdc = 'https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm';
const lgpd = 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm';
const decree = 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm';
const contactLink = '<a href="/atendimento">Fale conosco</a>';
const hours = `<p>${company.hours}</p><a href="mailto:${company.email}">${company.email}</a><small>Canal e horário ilustrativos. O formulário registra sua solicitação.</small>`;
const source = (url,label) => `<a href="${url}" target="_blank" rel="noopener">${label}</a>`;

const questions = [
 ['Quais formas de pagamento são aceitas?', 'Consulte o preço à vista com 5% de desconto no Pix ou divida o valor do cartão em até 10 vezes sem juros. A página de cada produto detalha as parcelas.'],
 ['Posso trocar ou devolver um produto?', 'Em compras online, você pode comunicar a desistência em até 7 dias corridos do recebimento. Veja como solicitar em <a href="/trocas">Trocas e devoluções</a>.'],
 ['Posso alterar meu endereço após realizar o pedido?', 'Envie o número do pedido e o endereço correto ao <a href="/atendimento">atendimento</a>. A possibilidade de alteração depende da etapa de envio.'],
 ['Como posso rastrear meu pedido?', 'Procure o código na confirmação de envio. Para objetos dos Correios, acesse <a href="/rastrear">Rastrear pedido</a>.'],
 ['Quanto tempo levará para receber meu pedido?', 'O prazo de transporte depende do destino e da modalidade. Consulte as etapas na <a href="/entrega">política de entrega</a>.'],
 ['O que fazer se o produto chegar danificado ou incorreto?', 'Guarde os acessórios e, se possível, fotografe o item e a embalagem. Informe o problema pelo <a href="/atendimento">formulário de atendimento</a>.'],
 ['O pedido aparece como entregue, mas não recebi. O que fazer?', 'Confira o endereço e consulte quem costuma receber encomendas no local. Se o pacote continuar desaparecido, envie o código de rastreio ao atendimento.'],
 ['Como entrar em contato com a Lojas Helmer?', 'Use o <a href="/atendimento">Fale conosco</a>. Ao enviar a mensagem, você recebe um protocolo que pode copiar e guardar.']
];
const disclosures = list => list.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('');
export function faq() { return `<section id="duvidas" class="faq"><h2>Perguntas frequentes</h2>${disclosures(questions)}</section>`; }
const policies = [
 ['/termos','Termos de serviço'],['/trocas','Trocas e devoluções'],['/entrega','Política de entrega'],
 ['/reembolso','Política de reembolso'],['/privacidade','Política de privacidade']
];
export const links = list => list.map(([url,label])=>`<a href="${url}">${label}</a>`).join('');
const footerGroup = (label,html) => `<details class="footer-group" open><summary>${label}</summary><div>${html}</div></details>`;
export function footer() {
 return `<footer class="site-footer"><div class="wrap">
  <div class="footer-grid">
   ${footerGroup('Atendimento',hours+links([['/atendimento','Fale conosco'],['/rastrear','Rastrear pedido']]))}
   ${footerGroup('Institucional',links([['/sobre','Sobre a Helmer'],['/catalogo','Catálogo'],['/#offers','Ofertas da semana'],['/#duvidas','Dúvidas frequentes']]))}
   ${footerGroup('Políticas',links(policies))}
   <section class="newsletter"><h2>Novidades da Helmer</h2><p>Receba as ofertas e as novas coleções por e-mail.</p>
   <form data-action="novidades" class="subscribe"><label class="sr" for="news-email">Seu e-mail</label><input id="news-email" name="email" type="email" autocomplete="email" placeholder="Seu e-mail" maxlength="254" required><button aria-label="Inscrever meu e-mail">${glyph('arrow')}</button></form><small role="status" class="feedback"></small></section>
  </div>
  <div class="footer-trust"><div><h2>Formas de pagamento</h2>${marks()}</div><div><h2>Segurança</h2><div class="security-marks"><a id="secure-mark" href="/privacidade">${glyph('shield')}<span>Privacidade e dados</span></a><a href="/trocas">${glyph('bag')} Compra protegida</a></div></div></div>
  <div class="copyright"><strong>© Lojas Helmer</strong><span>Dados empresariais ilustrativos · ${company.name} · CNPJ ${company.cnpj} · ${company.address}</span></div>
 </div></footer>`;
}
const section=(title,body)=>`<section><h2>${title}</h2>${body}</section>`;
const para=text=>`<p>${text}</p>`;
const list=(items,tag='ul')=>`<${tag}>${items.map(x=>'<li>'+x+'</li>').join('')}</${tag}>`;
const articles = {
 sobre:['Sobre a Helmer','Casa, tecnologia e ferramentas para os projetos da vida cotidiana.',
  section('A loja',para('Uma mesa posta, uma sala mais aconchegante ou uma prateleira que precisa de reparo. A Helmer organiza o catálogo por esses usos, para que você encontre o que procura e compare as opções com calma.'))+
  section('Como escolhemos e apresentamos',list(['Utilidade no dia a dia. Cada coleção reúne itens com uma finalidade clara.','Preço à vista e parcelado. Você vê os dois valores antes de adicionar à sacola.','Atendimento com histórico. Cada solicitação recebe um protocolo.']))+
  section('Conheça as coleções',links([['/catalogo?colecao=casa-cozinha','Casa & Cozinha'],['/catalogo?colecao=ferramentas','Ferramentas'],['/catalogo','Explorar todo o catálogo']]))],
 termos:['Termos de uso e serviço','Condições para consultar o catálogo, montar a sacola e falar com a loja.',
  section('Navegação e cadastro',para('A consulta ao catálogo é livre. Para receber novidades ou entrar em contato, informe dados corretos e um e-mail ao qual tenha acesso. Você pode corrigir seus dados pelo atendimento.'))+
  section('Preços e disponibilidade',para('Os valores são apresentados em reais. O preço depende da opção selecionada. A sacola recalcula as quantidades, o desconto no Pix e as parcelas do cartão. Adicionar um produto à sacola não efetua cobrança nem reserva o estoque.'))+
  section('Uso do conteúdo',para('As fotografias, marcas e descrições pertencem aos respectivos titulares. O acesso ao site permite a consulta para fins de compra. A reprodução comercial depende da autorização do titular.'))+
  section('Atendimento e direitos',para('Guarde o protocolo de cada solicitação. Consulte também as políticas de entrega, devolução e privacidade. Estes termos preservam os direitos previstos no '+source(cdc,'Código de Defesa do Consumidor')+'.'))+
  section('Políticas da loja',links(policies.slice(1)))],
 trocas:['Trocas e devoluções','Entenda os prazos e veja como preparar sua solicitação.',
  section('Desistência da compra online',para('Você pode comunicar o arrependimento em até 7 dias corridos do recebimento do produto. A devolução por esse motivo é sem custo, inclusive o frete de retorno, com restituição integral dos valores pagos.'))+
  section('Defeito, avaria ou item incorreto',para('Descreva o problema e informe quando ele foi percebido. Para vícios aparentes, o prazo de reclamação é de 30 dias para produtos não duráveis e 90 dias para duráveis. Para vícios ocultos, a contagem começa quando o problema se evidencia.'))+
  section('Como solicitar',list(['Abra o Fale conosco e selecione “Trocas e devoluções”. Informe o pedido, se disponível, ou os dados que permitam localizá-lo.','Descreva o item e o motivo. Guarde o protocolo e aguarde as orientações de postagem ou coleta.','Proteja o produto para o transporte e reúna as peças e os acessórios que o acompanham.'], 'ol'))+
  section('Conferência e solução',para('A equipe confere os itens recebidos e orienta sobre substituição, reparo ou restituição, conforme o caso. A falta da embalagem original, por si só, não impede o exercício do direito de arrependimento. Consulte a <a href="/reembolso">política de reembolso</a> e o '+source(cdc,'CDC')+'.'))],
 entrega:['Política de entrega','Do preparo da encomenda à conferência no recebimento.',
  section('Frete e preparação',para('O frete é grátis nos produtos do catálogo. A postagem começa após a confirmação do pagamento e a separação do item. O prazo ilustrativo de preparação é de '+company.dispatch+'. O tempo de transporte depende do CEP e do serviço disponível.'))+
  section('Transporte e tentativas',para('A remessa pode seguir pelos Correios ou por uma transportadora. Use o código e o canal indicados na confirmação de envio. A quantidade de tentativas e a possibilidade de retirada dependem da modalidade e do destino.'))+
  section('Endereço incorreto ou ausência',para('Confira CEP, número e complemento. Se perceber um erro, entre em contato antes da postagem. Se a remessa já estiver em trânsito ou retornar à origem, informe o número do pedido para verificar as opções de entrega.'))+
  section('No recebimento',para('Confira o pacote e os itens. Em caso de avaria ou divergência, guarde as peças e comunique o atendimento. <a href="/rastrear">Consultar rastreamento</a>.'))],
 reembolso:['Política de reembolso','Como funciona a restituição e onde conferir o crédito.',
  section('Início da solicitação',para('Informe o pedido, o motivo e o meio de pagamento no formulário de atendimento. Você recebe um protocolo. Em devoluções por defeito ou divergência, a equipe confere a situação e comunica a solução e o valor aprovado.'))+
  section('Arrependimento',para('No exercício do direito de arrependimento, a restituição integral é devida de imediato. A loja comunica imediatamente o cancelamento à instituição financeira. O protocolo identifica a data da comunicação.'))+
  section('Pagamento por Pix',para('A devolução é vinculada à transação original e retorna à conta de origem. Consulte seu extrato. Se o crédito ainda não aparecer, solicite o comprovante pelo protocolo.'))+
  section('Cartão de crédito',para('O emissor pode cancelar o lançamento ou apresentar o estorno como crédito. Após a solicitação imediata da loja no arrependimento, a exibição na fatura depende da data de fechamento e do processamento da administradora. Consulte a política de <a href="/trocas">devolução</a> e o '+source(decree,'Decreto do Comércio Eletrônico')+'.'))],
 privacidade:['Política de privacidade','Quais dados você informa, por que são usados e como exercer seus direitos.',
  section('Dados e finalidades',list(['Sacola. Um identificador associa os produtos, opções, quantidades e a preferência entre Pix e cartão à sua sessão.','Atendimento. Nome, e-mail, assunto, pedido opcional e mensagem são registrados para responder à solicitação e manter seu histórico.','Novidades. O e-mail informado é usado para a inscrição solicitada. Você pode retirar o consentimento pelo atendimento.']))+
  section('Cookies e segurança',para('O cookie essencial da sacola dura até 30 dias no navegador. Ele contém um identificador e não guarda o conteúdo da sacola ou dados de cartão. Você pode apagá-lo nas configurações do navegador. Evite incluir senhas ou dados de pagamento na mensagem de atendimento.'))+
  section('Uso, acesso e retenção',para('Os dados de atendimento servem à solicitação do titular e ao cumprimento de deveres de consumo. Os registros são mantidos conforme a finalidade, as obrigações legais e o exercício de direitos. O rastreamento dos Correios abre um serviço externo sujeito às suas próprias regras de privacidade.'))+
  section('Seus direitos',para('Solicite confirmação de tratamento, acesso, correção, informações sobre compartilhamento, eliminação quando cabível ou revogação do consentimento. Selecione “Privacidade e dados” no Fale conosco. A identificação do titular poderá ser confirmada para proteger os dados. '+source(lgpd,'Consultar a LGPD')+'.'))]
};
function contact() {
 return section('Canais e horário',hours)+section('Enviar solicitação',`<form class="contact" data-action="atendimento">
 <label>Nome<input name="name" autocomplete="name" minlength="2" maxlength="100" required></label>
 <label>E-mail<input name="email" type="email" autocomplete="email" maxlength="254" required></label>
 <label>Assunto<select name="subject" required><option value="">Selecione</option>${subjects.map(s=>'<option>'+s+'</option>').join('')}</select></label>
 <label>Número do pedido (opcional)<input name="order" maxlength="60"></label>
 <label class="wide">Mensagem<textarea name="message" rows="5" maxlength="3000" required></textarea></label>
 <button class="primary">Enviar mensagem</button></form><div class="feedback" role="status"></div>
 <div class="confirmation" hidden><h3>Solicitação recebida</h3><p>Guarde este protocolo para identificar sua mensagem.</p><code></code><button type="button" data-copy>Copiar protocolo</button><small role="status"></small></div>`);
}
function tracking() {
 return section('Consultar nos Correios',`<p>O código vem na confirmação de envio. Ele tem duas letras, nove números e duas letras finais. Copie o código e consulte o portal oficial.</p>
 <form id="tracking" action="https://rastreamento.correios.com.br/app/index.php" method="get" target="_blank" rel="noopener"><label>Código de rastreamento<input name="objetos" minlength="13" maxlength="13" pattern="[A-Za-z]{2}[0-9]{9}[A-Za-z]{2}" placeholder="AA123456785BR" title="Duas letras, nove números e duas letras" autocapitalize="characters" spellcheck="false" required></label><button class="primary">Consultar nos Correios ↗</button></form>`)+
 section('Dúvidas de entrega',disclosures([['Onde encontro meu código?','Confira o e-mail ou comprovante de envio. Se ainda não o tiver, informe o pedido em Fale conosco.'],['Por que ainda não há atualização?','O primeiro evento depende do registro da postagem. Confira o código e tente novamente após a próxima atualização da transportadora.'],['Minha entrega é por outra transportadora.','Use o link de acompanhamento indicado na sua confirmação de envio.']]));
}
export function institution(path) {
 const key=path.slice(1);
 let article=Object.hasOwn(articles,key)?articles[key]:null;
 if(key==='atendimento') article=['Fale conosco','Envie sua dúvida à equipe Helmer e guarde o protocolo de atendimento.',contact()];
 if(key==='rastrear') article=['Rastrear pedido','Acompanhe o trajeto da sua encomenda pelo código de envio.',tracking()];
 if(!article) return null;
 const [title,subtitle,body]=article;
 return [title,`<div class="wrap info-wrap"><nav class="crumb" aria-label="Caminho da página"><a href="/">Início</a><span>/</span>${title}</nav>
 <article class="info"><header class="info-heading"><h1>${title}</h1><p>${subtitle}</p>${policies.some(([url])=>url===path)?'<small>Atualizado em <time datetime="2026-11-27">27 de novembro de 2026</time></small>':''}</header><div class="info-body">${body}</div>
 ${key==='atendimento'?'':`<aside class="help-box"><div><strong>Precisa de ajuda?</strong><p>Envie sua dúvida e receba um número de protocolo.</p></div>${contactLink}</aside>`}
 </article></div>`,subtitle];
}
