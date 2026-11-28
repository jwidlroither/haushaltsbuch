-- Migration 015: Nachträgliches Verknüpfen bereits abgehakter Posten
--
-- Migration 014 hat `period_items.transaction_id` eingeführt, aber nur Posten,
-- die SEITDEM abgehakt werden, bekommen automatisch eine Transaktion (siehe
-- services/periodItems.ts). Alles, was VORHER schon als bezahlt markiert war,
-- blieb ohne Beleg – taucht also nicht in Transaktionen/Export auf. Dieses
-- Skript holt das für jeden betroffenen Posten einmalig nach.
--
-- Idempotent: betrifft nur `paid=TRUE AND transaction_id IS NULL`, kann also
-- gefahrlos mehrfach laufen.

DO $$
DECLARE
  item RECORD;
  src_name TEXT;
  new_tx_id UUID;
BEGIN
  FOR item IN
    SELECT id, user_id, source_type, source_id, planned_amount, paid_amount, paid_at
    FROM period_items
    WHERE paid = TRUE AND transaction_id IS NULL
  LOOP
    src_name := CASE item.source_type
      WHEN 'fixed'        THEN (SELECT name FROM fixed_costs  WHERE id = item.source_id)
      WHEN 'debt'         THEN (SELECT name FROM debts        WHERE id = item.source_id)
      WHEN 'subscription' THEN (SELECT name FROM subscriptions WHERE id = item.source_id)
    END;

    INSERT INTO transactions (user_id, type, amount, description, date, status)
    VALUES (
      item.user_id, 'expense',
      COALESCE(item.paid_amount, item.planned_amount),
      COALESCE(src_name, 'Unbenannt'),
      COALESCE(item.paid_at::date, CURRENT_DATE),
      'bezahlt'
    )
    RETURNING id INTO new_tx_id;

    UPDATE period_items SET transaction_id = new_tx_id WHERE id = item.id;
  END LOOP;
END $$;
