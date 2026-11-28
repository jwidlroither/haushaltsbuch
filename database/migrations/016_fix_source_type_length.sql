-- Migration 016: period_items.source_type war VARCHAR(10), 'subscription' hat
-- aber 12 Zeichen. Migration 012 hat nur den CHECK-Constraint erweitert, nicht
-- die Spaltenlänge – dadurch schlägt jedes Materialisieren eines Abos in einen
-- Zeitraum mit "value too long for type character varying(10)" fehl und reißt
-- /api/periods/current (und damit Übersicht/Fixkosten/Rückzahlungen/Abos) ab.

ALTER TABLE period_items ALTER COLUMN source_type TYPE VARCHAR(20);
