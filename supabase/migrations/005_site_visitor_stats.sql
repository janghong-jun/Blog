CREATE TABLE IF NOT EXISTS public.site_visitor_stats (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  total_visitors BIGINT NOT NULL DEFAULT 0,
  total_visits BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.site_visitor_keys (
  visitor_key TEXT PRIMARY KEY,
  first_seen TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.site_visitor_daily (
  day DATE PRIMARY KEY,
  visits BIGINT NOT NULL DEFAULT 0,
  unique_visitors BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.site_visitor_daily_keys (
  day DATE NOT NULL,
  visitor_key TEXT NOT NULL,
  PRIMARY KEY (day, visitor_key)
);

INSERT INTO public.site_visitor_stats (id, total_visitors, total_visits)
VALUES (1, 0, 0)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.site_visitor_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_visitor_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_visitor_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_visitor_daily_keys ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.site_visitor_stats FROM anon, authenticated;
REVOKE ALL ON public.site_visitor_keys FROM anon, authenticated;
REVOKE ALL ON public.site_visitor_daily FROM anon, authenticated;
REVOKE ALL ON public.site_visitor_daily_keys FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.record_site_visit(p_visitor_key TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_key TEXT;
  v_is_new BOOLEAN;
  v_is_today_new BOOLEAN;
BEGIN
  IF p_visitor_key IS NULL OR length(trim(p_visitor_key)) < 8 THEN
    RAISE EXCEPTION 'invalid visitor key';
  END IF;

  v_key := md5(p_visitor_key);
  INSERT INTO public.site_visitor_keys (visitor_key)
  VALUES (v_key)
  ON CONFLICT (visitor_key) DO NOTHING;
  v_is_new := FOUND;

  INSERT INTO public.site_visitor_daily_keys (day, visitor_key)
  VALUES (CURRENT_DATE, v_key)
  ON CONFLICT (day, visitor_key) DO NOTHING;
  v_is_today_new := FOUND;

  UPDATE public.site_visitor_stats
  SET
    total_visitors = total_visitors + CASE WHEN v_is_new THEN 1 ELSE 0 END,
    total_visits = total_visits + 1,
    updated_at = NOW()
  WHERE id = 1;

  INSERT INTO public.site_visitor_daily (day, visits, unique_visitors)
  VALUES (CURRENT_DATE, 1, CASE WHEN v_is_today_new THEN 1 ELSE 0 END)
  ON CONFLICT (day) DO UPDATE
  SET
    visits = public.site_visitor_daily.visits + 1,
    unique_visitors = public.site_visitor_daily.unique_visitors +
      CASE WHEN v_is_today_new THEN 1 ELSE 0 END;

  RETURN public.get_site_visitor_stats();
END;
$$;

CREATE OR REPLACE FUNCTION public.get_site_visitor_stats()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'total_visitors', (SELECT total_visitors FROM public.site_visitor_stats WHERE id = 1),
    'total_visits', (SELECT total_visits FROM public.site_visitor_stats WHERE id = 1),
    'today_visitors', COALESCE((SELECT unique_visitors FROM public.site_visitor_daily WHERE day = CURRENT_DATE), 0),
    'today_visits', COALESCE((SELECT visits FROM public.site_visitor_daily WHERE day = CURRENT_DATE), 0),
    'recent', (
      SELECT COALESCE(
        jsonb_agg(to_jsonb(d) ORDER BY d.day DESC),
        '[]'::jsonb
      )
      FROM (
        SELECT day, visits, unique_visitors
        FROM public.site_visitor_daily
        ORDER BY day DESC
        LIMIT 30
      ) d
    )
  );
$$;

REVOKE ALL ON FUNCTION public.record_site_visit(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_site_visitor_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_site_visit(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_site_visitor_stats() TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
