-- Tiến độ tự khai của người học; tách khỏi attempts/answers do server chấm.
CREATE TABLE public.learning_records (
  user_id uuid NOT NULL CONSTRAINT learning_records_user_id_users_id_fk REFERENCES auth.users(id) ON DELETE CASCADE,
  key text NOT NULL CHECK (length(key) BETWEEN 1 AND 512 AND key ~ '^(answer|progress|exam-result|exam-draft|writing|known|review|plan):'),
  value jsonb CHECK (value IS NULL OR octet_length(value::text) <= 524288),
  modified bigint NOT NULL CHECK (modified BETWEEN 0 AND 4102444800000),
  change uuid NOT NULL,
  CONSTRAINT learning_records_user_id_key_pk PRIMARY KEY (user_id, key)
);
ALTER TABLE public.learning_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learning_records FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.learning_records TO authenticated;
CREATE POLICY learning_records_owner ON public.learning_records
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- SECURITY INVOKER: giữ RLS của JWT người gọi. Không nhận user_id từ máy khách.
CREATE FUNCTION public.merge_learning_records(records jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication required'; END IF;
  IF jsonb_typeof(records) <> 'array' OR jsonb_array_length(records) > 100
    OR octet_length(records::text) > 2097152 THEN
    RAISE EXCEPTION 'invalid sync batch';
  END IF;
  INSERT INTO public.learning_records AS current (user_id, key, value, modified, change)
    SELECT auth.uid(), r.key, NULLIF(r.value, 'null'::jsonb), r.modified, r.change
    FROM jsonb_to_recordset(records) AS r(key text, value jsonb, modified bigint, change uuid)
  ON CONFLICT (user_id, key) DO UPDATE SET
    value = EXCLUDED.value, modified = EXCLUDED.modified, change = EXCLUDED.change
    WHERE (EXCLUDED.modified, EXCLUDED.change) > (current.modified, current.change);
END;
$$;
REVOKE ALL ON FUNCTION public.merge_learning_records(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.merge_learning_records(jsonb) TO authenticated;
