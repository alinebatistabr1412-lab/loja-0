# Lojas Helmer
Loja local independente, em Node.js, HTML, CSS e JavaScript. Execute `npm start` nesta pasta com Node 24 e abra http://127.0.0.1:9429/. Não há dependências de instalação. O catálogo demonstrativo e os preços em centavos ficam em catalog.mjs. O carrinho persiste em SQLite na pasta data, vinculado ao cookie de sessão. O servidor recalcula preço e total e aplica frete zero. A rota GET /api/carrinho fornece os itens e o resumo para a futura integração de checkout. O checkout e a cobrança estão pendentes.

## Preços e disponibilidade

Os valores do catálogo estão em centavos. O Pix tem desconto de 5% sobre cada unidade antes de multiplicar pela quantidade. Para cartão, o servidor distribui o total entre 1 e 10 parcelas sem juros, incluindo os centavos restantes nas primeiras parcelas. A preferência de pagamento fica salva com a sessão. Essas regras já atendem vitrine, página do produto e sacola. A cobrança continua pendente da integração de checkout.

O estoque demonstrativo de cada opção é cadastrado uma vez na tabela inventory, entre 6 e 14 unidades. A página exibe o saldo cadastrado e a API limita a quantidade da opção na sacola. Adicionar à sacola não reserva estoque. Ao integrar pedidos, revalide o saldo e efetue a reserva de forma atômica antes da cobrança.
