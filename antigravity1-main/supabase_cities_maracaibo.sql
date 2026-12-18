-- ==========================================================
-- SCRIPT SQL PARA SUPABASE: CIUDAD MARACAIBO (VENEZUELA) EN `cities`
-- ==========================================================
-- Sin Maracaibo en la tabla cities no se puede agregar inventario ni
-- guias en esa ciudad, porque el sistema busca el city_id por nombre.
-- Ejecutalo completo en el SQL Editor de Supabase. Es idempotente.

-- 1. Inserta la ciudad si falta (mismo pais que Caracas)
INSERT INTO public.cities (name, country, active)
SELECT 'Maracaibo',
       COALESCE((SELECT country FROM public.cities WHERE name = 'Caracas' LIMIT 1), 'Venezuela'),
       true
WHERE NOT EXISTS (
    SELECT 1 FROM public.cities c WHERE c.name = 'Maracaibo'
);

-- 2. Verifica
SELECT id, name, country, active FROM public.cities ORDER BY created_at;
