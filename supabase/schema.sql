-- =============================================================================
-- PROJETO TRAMA — SCHEMA SUPABASE (POSTGRES + STORAGE)
-- Cole e execute este script uma única vez no SQL Editor do seu projeto Supabase
-- =============================================================================

-- 1. Tabela de Produtos do Catálogo
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  subtitle TEXT DEFAULT '',
  category TEXT NOT NULL DEFAULT 'vestidos',
  aesthetics TEXT NOT NULL DEFAULT 'fluido',
  price NUMERIC NOT NULL DEFAULT 450,
  lead_time TEXT NOT NULL DEFAULT '20–30 dias úteis',
  description TEXT DEFAULT '',
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  fabrics JSONB NOT NULL DEFAULT '[]'::jsonb,
  colors JSONB NOT NULL DEFAULT '[]'::jsonb,
  impact JSONB NOT NULL DEFAULT '{}'::jsonb,
  reviews_summary JSONB NOT NULL DEFAULT '{"score": 5.0, "count": 1, "fit": {"small": 0, "right": 100, "large": 0}}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabela de Lookbook / Ensaios
CREATE TABLE IF NOT EXISTS public.lookbook (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabela de Conteúdo Editável do Site (Banners, Hero, Avisos)
CREATE TABLE IF NOT EXISTS public.site_content (
  id TEXT PRIMARY KEY,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Bucket público de imagens no Supabase Storage
INSERT INTO storage.buckets (id, name, public)
VALUES ('trama-images', 'trama-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Política de leitura pública para todas as imagens do bucket trama-images
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public Read trama-images'
  ) THEN
    CREATE POLICY "Public Read trama-images"
      ON storage.objects FOR SELECT
      USING (bucket_id = 'trama-images');
  END IF;
END $$;

-- 5. Carga inicial das peças padrão (não sobrescreve se já existirem)
INSERT INTO public.products (id, name, subtitle, category, aesthetics, price, lead_time, description, images, fabrics, colors, impact)
VALUES
  (
    'colete-estruturado-alfaitaria',
    'Colete Estruturado em Alfaitaria',
    'Design moderno com detalhes artesanais',
    'coletes',
    'reto',
    480,
    '20–30 dias úteis',
    'Desenhado a partir do movimento natural da alfaiataria. O modelo une a leveza de uma silhueta solta com o caimento impecável que respeita as linhas singulares do seu corpo.',
    '[]'::jsonb,
    '[{"id":"colete-linho-puro","name":"Linho Puro 100% (Gramatura Média)","priceDiff":0,"origin":"Cultivo sem irrigação química no Rio Grande do Sul"},{"id":"colete-seda-linho","name":"Misto Linho com Fio de Seda Artesanal","priceDiff":110,"origin":"Casulo sustentável do Vale da Seda (PR)"}]'::jsonb,
    '[{"id":"offwhite","name":"Off-White Natural","hex":"#F2F0EC"},{"id":"areia","name":"Areia Lavada","hex":"#D3D1CE"},{"id":"vinho","name":"Vinho Profundo","hex":"#4D0C0C"}]'::jsonb,
    '{"waterSaved":"920 litros economizados vs. produção industrial em massa","wastePercent":"0% resíduo têxtil - retalhos se transformam na sacola da própria peça","traceability":"Tecelagem parceira certificada OEKO-TEX® Standard 100"}'::jsonb
  ),
  (
    'calca-fluida-alfaiataria',
    'Calça Corte Fluido em Alfaitaria',
    'Corte moderno',
    'calças',
    'fluido',
    390,
    '20–30 dias úteis',
    'Calça de corte fluido em alfaiataria, com caimento leve e elegante que valoriza o movimento. Confeccionada em alfaiataria com elastano para oferecer conforto, respirabilidade e durabilidade.',
    '[]'::jsonb,
    '[{"id":"calca-la-fria-super120","name":"Lã Fria Pura Super 120''s","priceDiff":0,"origin":"Lã tosquiada com certificação de bem-estar animal RWS"},{"id":"calca-la-com-algodao","name":"Lã Fria com Sarja de Algodão Estruturado","priceDiff":-50,"origin":"Fiação nacional sustentável"}]'::jsonb,
    '[{"id":"midnight","name":"Midnight Negro","hex":"#090F15"},{"id":"carvao","name":"Carvão Grafite","hex":"#262E36"},{"id":"slopes","name":"Cinza Névoa","hex":"#B3B7BA"}]'::jsonb,
    '{"waterSaved":"1.250 litros preservados","wastePercent":"Corte a laser milimétrico guiado individualmente por molde de corte","traceability":"Fios biodegradáveis de lã natural compostável"}'::jsonb
  ),
  (
    'capri-larga',
    'Capri Wide Leg',
    'Modelagem wide leg e caimento fluido para liberdade de movimento',
    'calças',
    'fluido',
    390,
    '20–30 dias úteis',
    'Calça capri wide leg em seda crua lavada, com caimento fluido e amplo que acompanha os passos com leveza. A modelagem alongada valoriza o movimento e traz conforto sofisticado para o dia a dia.',
    '[]'::jsonb,
    '[{"id":"capri-seda-pura-habotai","name":"Pura Seda Habotai Lavada","priceDiff":0,"origin":"Sericicultura sustentável brasileira"},{"id":"capri-cupro-biodegradavel","name":"Cupro Ecológico 100% Regenerado","priceDiff":-80,"origin":"Fibras de algodão reaproveitadas"}]'::jsonb,
    '[{"id":"offwhite","name":"Off-White Perolado","hex":"#F2F0EC"},{"id":"vinho","name":"Vinho Profundo","hex":"#4D0C0C"}]'::jsonb,
    '{"waterSaved":"800 litros poupados no tingimento sem químicos pesados","wastePercent":"Molde com encaixe zero-waste","traceability":"Tingimento botânico à base de cascas e raízes"}'::jsonb
  )
ON CONFLICT (id) DO NOTHING;

-- 6. Carga inicial do Lookbook
INSERT INTO public.lookbook (id, title, subtitle, image, items, display_order)
VALUES
  (
    'look-dualidade-01',
    'O Silêncio da Forma',
    'A estrutura do colete encontra o movimento da calça fluida em uma composição equilibrada.',
    'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1400&q=80',
    '[{"productId":"colete-estruturado-alfaitaria","x":48,"y":35,"title":"Colete Estruturado em Alfaiataria"},{"productId":"calca-fluida-alfaiataria","x":52,"y":70,"title":"Calça Corte Fluido em Alfaiataria"}]'::jsonb,
    1
  ),
  (
    'look-dualidade-02',
    'O Peso e o Ar',
    'A geometria reta da jaqueta minimalista contrasta com a leveza translúcida da seda pura.',
    'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1400&q=80',
    '[{"productId":"jaqueta-reta-minimalista","x":50,"y":40,"title":"Jaqueta Reta Minimalista"},{"productId":"camisa-fluida-seda","x":50,"y":65,"title":"Camisa Fluida em Pura Seda"}]'::jsonb,
    2
  ),
  (
    'look-dualidade-03',
    'O Encontro do Linho',
    'Fluidez orgânica e corte milimétrico unidos no tom Off-White natural da fibra crua.',
    'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1400&q=80',
    '[{"productId":"vestido-fluido-transpassado","x":50,"y":50,"title":"Vestido Linho Transpassado"}]'::jsonb,
    3
  )
ON CONFLICT (id) DO NOTHING;
