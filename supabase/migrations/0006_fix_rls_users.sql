-- El 403 en GET/PATCH /rest/v1/users no era RLS (RLS devuelve 0 filas, no 403): faltaba el privilegio.
-- 0001 solo da GRANT UPDATE(avatar_url) a authenticated, sin SELECT. Sin SELECT tampoco funciona el
-- PATCH, porque "UPDATE ... WHERE id = ..." necesita leer la columna id.
-- RLS sigue limitando todo a la fila propia; el UPDATE sigue limitado a la columna avatar_url
-- (nunca un GRANT UPDATE de tabla completa: el vecino podría ponerse is_admin = true).

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON TABLE public.users TO authenticated;
GRANT UPDATE (avatar_url) ON TABLE public.users TO authenticated;

DROP POLICY IF EXISTS users_leer_propia ON public.users;
CREATE POLICY users_leer_propia ON public.users FOR SELECT TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS users_actualizar_su_avatar ON public.users;
CREATE POLICY users_actualizar_su_avatar ON public.users FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());
