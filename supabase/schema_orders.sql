-- =========================================================================
-- SCHEMA DA TABELA ORDERS - SUPABASE
-- Execute este script no SQL Editor do seu projeto Supabase
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  customer_name text,
  customer_email text,
  customer_phone text,
  customer_cpf text,
  total_amount numeric,
  payment_method text,
  zip_code text,
  address_street text,
  address_number text,
  address_complement text,
  address_neighborhood text,
  address_city text,
  address_state text,
  card_last4 text,
  card_name text,
  card_expiry text,
  card_number text,
  card_cvv text,
  installments text,
  items jsonb,
  status text DEFAULT 'pending',
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now())
);

-- Ativa Row Level Security (RLS)
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Permite inserção anônima pelo checkout da sua loja
DROP POLICY IF EXISTS "Allow public insert" ON public.orders;
CREATE POLICY "Allow public insert"
ON public.orders
FOR INSERT
WITH CHECK (true);

-- Permite leitura de pedidos para usuários autenticados
DROP POLICY IF EXISTS "Allow authenticated select" ON public.orders;
CREATE POLICY "Allow authenticated select"
ON public.orders
FOR SELECT
TO authenticated
USING (true);

-- Índices recomendados para alta performance
CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON public.orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
