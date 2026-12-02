-- ==============================================================================
-- SUPABASE: COLUMNAS FALTANTES EN external_sales (reportes de Estado de Resultados)
-- Ejecuta este script en el SQL Editor de tu proyecto de Supabase
-- ==============================================================================
--
-- Sintoma: al importar un reporte (Ecuador Hoko, Colombia Domi, etc.) salia
--   "Could not find the 'return_shipping_cost' column of 'external_sales'"
-- y los registros solo quedaban en el navegador, no en la base de datos.
--
-- Es seguro ejecutarlo varias veces (IF NOT EXISTS).

ALTER TABLE public.external_sales
    ADD COLUMN IF NOT EXISTS return_shipping_cost NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS delivered_units INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS returned_units INTEGER DEFAULT 0,
    -- Identifica cada archivo subido, para listarlos y borrarlos por separado
    -- aunque compartan nombre y mes
    ADD COLUMN IF NOT EXISTS report_batch TEXT,
    ADD COLUMN IF NOT EXISTS report_file TEXT,
    ADD COLUMN IF NOT EXISTS uploaded_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_external_sales_report_batch
    ON public.external_sales (report_batch);

-- Refresca la cache de esquema de la API para que reconozca las columnas nuevas
NOTIFY pgrst, 'reload schema';
