export const collections = [
 ['mais-vendidos','+ Vendidos'], ['eletronicos','Eletrônicos'], ['casa-cozinha','Casa & Cozinha'],
 ['capas-de-sofa','Capas de Sofá'], ['ferramentas','Ferramentas'], ['natal','Natal']
];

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

export const products = catalog.map(([id,name,category,image,description,specName,spec,care,prices]) => {
 const variants = prices.map(([label,price,compare])=>({label,price,compare}));
 const {price,compare} = variants[0];
 return {id,name,category,image,description,specName,spec,care,variants,price,compare,options:variants.map(v=>v.label)};
});
export const featuredIds = ['jogo-de-louca','manta-de-trico','headphone','toalhas','furadeira'];
export const unit = (p,option) => p.variants.find(v=>v.label===option)?.price;

