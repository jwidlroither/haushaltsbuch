-- Migration 013: Fixkosten bekommen ein Intervall (monatlich/vierteljährlich/
-- jährlich) wie die Abos, statt nur "jeden Zeitraum" – übernimmt damit die
-- Funktion der "Wiederkehrend"-Seite, die entfällt.

ALTER TABLE fixed_costs
  ADD COLUMN IF NOT EXISTS interval VARCHAR(10) NOT NULL DEFAULT 'monthly'
    CHECK (interval IN ('monthly','quarterly','yearly')),
  ADD COLUMN IF NOT EXISTS next_due_date DATE;

-- Verbleibende aktive vierteljährliche/jährliche Ausgaben aus "Wiederkehrend"
-- übernehmen (monatliche wurden bereits in Migration 011 übernommen).
-- next_due_date ist eine grobe Näherung (gleicher Tag im aktuellen Monat) –
-- bei Bedarf einmalig auf der Fixkosten-Seite nachjustieren.
INSERT INTO fixed_costs (user_id, name, amount, due_day, interval, next_due_date, active)
SELECT rt.user_id, rt.description, rt.amount, rt.day_of_month, rt.interval,
       (date_trunc('month', CURRENT_DATE) + ((COALESCE(rt.day_of_month,1) - 1) || ' days')::interval)::date,
       TRUE
FROM recurring_transactions rt
WHERE rt.type = 'expense'
  AND rt.interval IN ('quarterly','yearly')
  AND rt.is_active = TRUE
  AND rt.description IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM fixed_costs fc WHERE fc.user_id = rt.user_id AND fc.name = rt.description
  );

UPDATE recurring_transactions rt SET is_active = FALSE
WHERE rt.type = 'expense' AND rt.interval IN ('quarterly','yearly') AND rt.is_active = TRUE
  AND EXISTS (
    SELECT 1 FROM fixed_costs fc WHERE fc.user_id = rt.user_id AND fc.name = rt.description
  );

-- Wöchentliche Ausgaben passen nicht ins Zeitraum-Modell (Zeiträume sind ~30
-- Tage), Einnahmen-Recurring ist konzeptionell keine Fixkosten – beide bleiben
-- unangetastet (nicht gelöscht) in recurring_transactions liegen. Die
-- "Wiederkehrend"-Seite und ihr automatischer Hintergrund-Job entfallen mit
-- dieser Migration komplett, d.h. diese Einträge werden ab jetzt NICHT mehr
-- automatisch als Transaktionen angelegt.
