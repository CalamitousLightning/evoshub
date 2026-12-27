-- Supply decision: BNB holds all 500,000,000 for now, TON is locked (0).
-- After the planned 100,000,000 burn is verified on-chain: BNB 400,000,000, TON 100,000,000.
-- The sum rule from 20260914 (BNB+TON = 500,000,000) holds both now and after the burn.
-- One statement on purpose: the check trigger is AFTER ROW, so it only sees the
-- finished state and never an in-between sum.
-- Review before running: this overwrites the caps set by 20260914.
UPDATE xera_chain_config
   SET chain_supply_cap = CASE chain WHEN 'BNB' THEN 500000000 WHEN 'TON' THEN 0 END
 WHERE chain IN ('BNB', 'TON');

-- AFTER the burn is verified on-chain (do NOT run before), the same way:
--   UPDATE xera_chain_config
--      SET chain_supply_cap = CASE chain WHEN 'BNB' THEN 400000000 WHEN 'TON' THEN 100000000 END
--    WHERE chain IN ('BNB', 'TON');
