-- ============================================================
-- XERA global ledger: also show when someone uses XERA for an EVOS Data discount.
--
-- Replaces the read-only view xera_public_activity with the same three kinds as before plus a fourth:
--   kind = 'discount' -> sender = the buyer's masked XERA ID, recipient is NULL,
--                        amount = the XERA actually taken for the discount (xera_debited)
-- Only PAID orders appear (status CONSUMED, and some XERA really taken). Held, released, expired
-- and refunded discounts never appear. Public fields only: masked XERA ID, amount, time.
-- No name, user id, phone number, order reference, bundle or cedi price.
-- It does not change any table, and it keeps the same columns and the same permissions.
-- Safe to re-run. To undo: run supabase/migrations/20261129_xera_global_ledger_onchain_v1.sql again.
-- ============================================================
CREATE OR REPLACE VIEW xera_public_activity AS
SELECT 'p2p'::text                                             AS kind,
       t.id                                                    AS ref,
       left(t.sender_xera_id, 4)    || '…' || right(t.sender_xera_id, 3)    AS sender,
       left(t.recipient_xera_id, 4) || '…' || right(t.recipient_xera_id, 3) AS recipient,
       t.amount::numeric                                       AS amount,
       t.status::text                                          AS status,
       t.created_at                                            AS created_at
  FROM xera_p2p_transfers t
UNION ALL
SELECT 'onchain'::text,
       c.id,
       left(u.xera_id, 4) || '…' || right(u.xera_id, 3),
       NULL::text,
       c.claimed_amount::numeric,
       'CONFIRMED'::text,
       COALESCE(c.confirmed_at, c.created_at)
  FROM xera_onchain_claims c
  JOIN users u ON u.id = c.user_id
 WHERE c.status = 'CONFIRMED'
   AND c.network = 'mainnet'
   AND u.xera_id IS NOT NULL
UNION ALL
SELECT 'discount'::text,
       h.id,
       left(u.xera_id, 4) || '…' || right(u.xera_id, 3),
       NULL::text,
       h.xera_debited::numeric,
       'CONSUMED'::text,
       COALESCE(h.settled_at, h.created_at)
  FROM xera_discount_holds h
  JOIN users u ON u.id = h.user_id
 WHERE h.status = 'CONSUMED'
   AND h.xera_debited > 0
   AND u.xera_id IS NOT NULL;

REVOKE ALL ON xera_public_activity FROM PUBLIC, anon, authenticated;
GRANT SELECT ON xera_public_activity TO service_role;
