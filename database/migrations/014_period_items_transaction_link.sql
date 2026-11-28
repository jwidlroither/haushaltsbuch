-- Migration 014: bezahlte Fixkosten/Rückzahlungen/Abos auch als Transaktion
-- sichtbar machen (Transaktionen-Liste, CSV/PDF-Export, Verlauf-Statistiken),
-- ohne sie in der "Ausgaben"-Summe der Übersicht doppelt zu zählen (dort
-- werden verknüpfte Transaktionen explizit ausgeschlossen, siehe
-- periodsController.ts).

ALTER TABLE period_items
  ADD COLUMN IF NOT EXISTS transaction_id UUID REFERENCES transactions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_period_items_transaction_id ON period_items(transaction_id);
