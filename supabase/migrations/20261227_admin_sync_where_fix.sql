-- Supabase's API refuses a DELETE with no WHERE clause (pg-safeupdate), which made every role change fail.
-- Same function as before; the only change is "WHERE true" on the delete.
CREATE OR REPLACE FUNCTION admin_sync_exchange_permissions() RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF to_regclass('public.xera_exchange_permissions') IS NULL THEN RETURN; END IF;
    DELETE FROM xera_exchange_permissions WHERE true;
    INSERT INTO xera_exchange_permissions (admin_id, permission)
    SELECT DISTINCT u, 'manage' FROM (SELECT user_id u FROM admin_user_roles WHERE revoked_at IS NULL UNION SELECT user_id FROM admin_user_access) s
     WHERE admin_has_permission(u, 'xera:exchange:manage');
    INSERT INTO xera_exchange_permissions (admin_id, permission)
    SELECT DISTINCT u, 'treasury' FROM (SELECT user_id u FROM admin_user_roles WHERE revoked_at IS NULL UNION SELECT user_id FROM admin_user_access) s
     WHERE admin_has_permission(u, 'xera:treasury:manage');
END $$;
REVOKE ALL ON FUNCTION admin_sync_exchange_permissions() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_sync_exchange_permissions() TO service_role;
