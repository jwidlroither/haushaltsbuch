# Changelog

Alle wesentlichen Änderungen sind hier dokumentiert.
Format basiert auf [Keep a Changelog](https://keepachangelog.com/de/1.0.0/).

---

## [1.11.0] – 2026-11 (aktuell)

### Neu
- Übersicht: unter "Frei verfügbar" zeigt eine zweite Zeile den Betrag pro
  Woche (Zeitraum-Länge in Tagen / 7), als grobe Orientierung zum Haushalten
  innerhalb des Zahltag-Zeitraums.

---

## [1.10.2] – 2026-11

### Behoben
- Migration 016: `period_items.source_type` war `VARCHAR(10)`, aber
  `'subscription'` hat 12 Zeichen – Migration 012 hatte nur den
  CHECK-Constraint erweitert, nicht die Spaltenlänge. Dadurch schlug jedes
  Materialisieren eines Abos in einen Zeitraum fehl ("value too long for
  type character varying(10)") und riss `/api/periods/current` komplett ab
  (Übersicht, Fixkosten, Rückzahlungen, Abos luden nicht mehr).
- `node-postgres` gab NUMERIC/DECIMAL-Spalten (Geldbeträge) standardmäßig als
  String statt als Zahl zurück. Dadurch rechnete z.B. die Monatssumme auf der
  Abos-Seite per String-Konkatenation statt Addition und zeigte am Ende
  `€ NaN`. Betraf latent auch die Fixkosten-Summe. Jetzt global als Zahl
  geparst (`backend/src/config/database.ts`) – kein Datenbank-Migrationsschritt
  nötig, nur ein Backend-Rebuild/Redeploy.

### Neu
- Abos können jetzt direkt auf der Abos-Seite über eine
  „Dieser Zeitraum"-Checkliste abgehakt werden (wie bei Fixkosten/
  Rückzahlungen) – bis dahin gelten sie als ausstehend, danach als bezahlt
  und erscheinen in Transaktionen/Export. Die Fixkosten-Seite zeigt in ihrer
  eigenen Checkliste nur noch echte Fixkosten, keine Abos mehr (Doppelanzeige
  vermieden).

---

## [1.10.1] – 2026-11

### Behoben
- Migration 015: Fixkosten-/Rückzahlungs-/Abo-Posten, die schon **vor** der
  Transaktions-Verknüpfung (1.10.0) abgehakt waren, bekommen einmalig
  nachträglich ihre fehlende Transaktion – sonst tauchten nur ab jetzt neu
  abgehakte Posten in Transaktionen/Export auf, alte blieben unsichtbar.

---

## [1.10.0] – 2026-11 (aktuell)

### Neu
- Abgehakte Fixkosten-/Rückzahlungs-/Abo-Posten legen jetzt automatisch eine
  verknüpfte Transaktion an, damit sie auch in Transaktionen, CSV/PDF-Export
  und den Verlauf-Statistiken sichtbar sind (vorher nur als `period_items`
  intern getrackt). Die "Ausgaben"-Summe der Übersicht zählt sie trotzdem
  nicht doppelt – verknüpfte Transaktionen werden dort explizit ausgeschlossen.
- Transaktionen-Liste zeigt bei solchen Einträgen ein kleines Herkunfts-Badge
  (📌 Fixkosten / ↩ Rückzahlung / 🎬 Abo).
- Löschen einer verknüpften Transaktion (einzeln oder über die "Danger Zone"-
  Monatslöschung) setzt den zugehörigen Posten automatisch wieder auf
  unbezahlt zurück und macht einen eventuellen Restbetrag-Abzug bei
  Rückzahlungen rückgängig, statt eine verwaiste "bezahlt"-Markierung ohne
  Beleg stehen zu lassen.
- Migration 014: `period_items.transaction_id`.

### Bekannte Einschränkung
- Den Betrag einer verknüpften Transaktion direkt in Transaktionen zu
  bearbeiten, aktualisiert aktuell **nicht** rückwirkend den `paid_amount`
  des Posten bzw. den Restbetrag einer Rückzahlung – dafür den Betrag auf
  der Fixkosten-/Rückzahlungen-/Abos-Seite ändern.

---

## [1.9.0] – 2026-11

### Neu
- **Übersicht überarbeitet:** Listen weg vom Dashboard – stattdessen kompakte
  Stat-Kacheln (Fixkosten/Rückzahlungen/Ausgaben, je mit Fortschrittsbalken,
  verlinkt zur Detailseite), ein "bald fällig"-Hinweis (Anzahl statt Liste)
  und ein Kategorie-Donut-Chart für die Ausgaben des Zeitraums
- **Fixkosten bekommen ein Intervall** (monatlich/vierteljährlich/jährlich)
  wie die Abos – übernimmt die Funktion der bisherigen "Wiederkehrend"-Seite,
  die komplett entfällt (inkl. ihrem automatischen Hintergrund-Job)
- Fixkosten- und Rückzahlungen-Seite bekommen je einen "Dieser Zeitraum"-
  Block zum Abhaken (vorher nur auf der Übersicht) – Posten, die abgehakt
  sind und nichts mehr offen haben, verschwinden automatisch aus der Liste

### Entfernt
- "Wiederkehrend"-Seite, zugehörige API-Routen und der stündliche
  Materialisierungs-Job. Verbleibende aktive monatliche/vierteljährliche/
  jährliche Ausgaben wurden automatisch zu Fixkosten migriert (Migration 013).
  Wöchentliche oder Einnahmen-Recurring (falls vorhanden) wurden bewusst
  nicht automatisch migriert und werden ab sofort nicht mehr materialisiert.

---

## [1.8.0] – 2026-11

### Neu
- **Abos-Seite** (`/abos`): Streaming/Software/Wertkarten/Sonstiges, Monats- und
  Jahressumme, Hinweis bei Abbuchungen in den nächsten 7 Tagen, Kategorie-Filter,
  Kündigen ohne zu löschen (Historie bleibt sichtbar)
- Abos zählen zu den Fixkosten: in der Übersicht erscheint eine aufklappbare
  „Abos"-Unterzeile im Fixkosten-Bereich, „Frei verfügbar" berücksichtigt sie
  automatisch mit (eine gemeinsame Summe, keine Doppelzählung)
- Monatliche Abos werden jeden Zeitraum übernommen, vierteljährliche/jährliche
  nur im Zeitraum ihrer nächsten Abbuchung (danach automatisch weitergesetzt);
  „unregelmäßig" (z.B. Wertkarten) nie automatisch – stattdessen ein manueller
  „Jetzt aufgeladen"-Button, der den tatsächlichen Betrag direkt im laufenden
  Zeitraum erfasst
- Neue Tabelle `subscriptions`, `period_items.source_type` um `subscription`
  erweitert (Migration 012)
- Hinweis-Banner auf der Abos-Seite, falls noch ein alter Fixkosten-Sammelposten
  „Abos" existiert (keine automatische Deaktivierung – das entscheidet der Nutzer)

---

## [1.7.0] – 2026-11

### Neu – Umbau: Monats-Plan statt Buchungsliste
- **Zeitraum-Konzept** (Zahltag bis Zahltag, Fallback Kalendermonat ohne Zahltag)
  ersetzt die reine Kalendermonats-Sicht als zentrale Zeiteinheit der App
- **Startseite „Übersicht"**: „Frei verfügbar" groß + Balken mit den vier
  Anteilen, drei einklappbare Bereiche (Fixkosten/Rückzahlungen/Ausgaben) mit
  Geplant/Bezahlt/Offen-Summen, Abhaken statt erst buchen und dann auswerten
- **Fixkosten-Seite**: feste Beträge pro Zeitraum verwalten (ersetzt die
  bisherige „Wiederkehrend"-Seite für monatliche Ausgaben; bestehende aktive
  monatliche Einträge werden automatisch übernommen)
- **Rückzahlungen-Seite**: privat/Inkasso/Klarna-Ratenkauf/sonstige, gruppiert,
  mit Gesamtrestschuld, Fortschrittsbalken + Abzahlungs-Prognose und
  Sonderzahlungen
- **Verlauf-Seite**: die letzten 12 abgeschlossenen Zeiträume mit Endstand
  „frei verfügbar", plus die bisherigen Monats-Statistiken (Kategorie-Chart,
  6-Monats-Trend, Sparkline) und CSV/PDF-Export, die vorher auf dem Dashboard
  lagen
- Neue Tabellen `fixed_costs`, `debts`, `period_items` (Migrationen 010+011)

### Verbessert
- Jede Rückzahlung – ob reguläre Rate oder Sonderzahlung – läuft über
  dieselbe Buchführung, damit Fortschritt/Prognose konsistent bleiben

---

## [1.6.0] – 2026-08

### Neu
- **iOS App (SwiftUI, iOS 17+)** – natives Dashboard, Schnelleingabe, Transaktionsliste
  (Swipe-to-Delete/Pay) und Einstellungen unter `ios/`, siehe `ios/README.md`
- **Home-Screen-Widget** (Small/Medium/Large, WidgetKit) mit 15-Min-Refresh, geteiltem
  App-Group-Cache und Deep-Link `haushaltsbuch://new`
- **Persönliche API-Tokens** – `GET/POST/DELETE /api/auth/tokens`, erlauben Bearer-Auth
  ohne OIDC-Browser-Flow (für iOS-App und andere Clients)
- **`/einstellungen`-Seite** – API-Token-Verwaltung, Zahltag, Profil (read-only),
  Link zu Kategorien, CSV/PDF-Export, Danger Zone (Monat löschen)
- **`DELETE /api/transactions/by-month`** – Bulk-Löschen aller Transaktionen eines Monats
- Dark-first Redesign: neue Indigo/Grün/Rot-Palette, Dashboard-Hero mit Ring-Fortschritt,
  Kategorie-Budget-Kacheln, gruppierte Transaktionsliste (Heute/Gestern/…), Quick-Filter-Chips,
  Floating-Action-Button mit Bottom-Sheet-Schnelleingabe

### Verbessert
- Zahltag wird jetzt serverseitig gespeichert (`users.payday`) statt in `localStorage`
  (`hb_payday`) – gemeinsame Quelle für Web und iOS
- `PendingList` als prominente Action-Item-Karten statt einfacher Liste

---

## [1.5.0] – 2026-05

### Neu
- **Sparziele** – Ziele anlegen mit Fortschrittsbalken, Zieldatum, Farbe & Icon
- **Einzahlungen** – Betrag auf ein Ziel einzahlen, automatische Fertigmeldung
- **Goals-Widget** im Dashboard – Top 3 aktive Ziele auf einen Blick
- **Demnächst-Widget** im Dashboard – Nächste wiederkehrende Buchungen
- **PDF-Export** – Vollständiger Monatsreport mit KPI-Zusammenfassung, Kategorie-Balkendiagramm und Transaktions-Tabelle
- **React Query** – Besseres Datencaching, automatische Refetches, optimistisches Loading
- **Vitest** – Frontend-Tests (Format, Budget-Logik, Betragsparser)

### Verbessert
- CategoriesPage nutzt React Query (instant Updates, kein manuelles Reload)
- Dashboard zweispaltig: Ausstehende + Demnächst nebeneinander
- PDF-Download-Button direkt im Dashboard-Header

---

## [1.4.0] – 2026-05

### Neu
- **CSV-Export** – Alle Transaktionen als CSV, mit Filtern (Monat, Typ, Status)
- BOM-Header für Excel-Kompatibilität (UTF-8)
- Download-Button in Transaktionsseite

---

## [1.3.0] – 2026-05

### Neu
- **Wiederkehrende Transaktionen** – CRUD, 4 Intervalle (monatlich/wöchentlich/jährlich/vierteljährlich)
- **Auto-Materialisierung** – Beim Login + stündlicher Hintergrund-Job
- **3-Monats-Vorschau** – Gruppiert nach Monat mit Monatssaldo
- Pause/Aktivieren von Buchungen
- Sidebar-Eintrag „↻ Wiederkehrend"

---

## [1.2.0] – 2026-05

### Neu
- **Toast-System** – Globale Erfolgs-/Fehlermeldungen
- **Skeleton-Screens** – Ladeanimationen für Dashboard und Listen
- **PWA** – Manifest, Service Worker, offline-fähig, Homescreen-Icon
- **Keyboard-Navigation** – Modal Tab-Trap, Escape, Focus-Restore, ARIA
- **Monatswechsel-Animation** – Slide-in left/right
- **DE Betragseingabe** – Komma als Dezimaltrennzeichen
- **MonthSelector** – Wiederverwendbare Komponente mit Animation
- **OIDC State Cleanup-Job** – Alle 5 Min, Node-seitig
- **OpenAPI 3.0** + Swagger UI unter `/api/docs`
- **Jest Backend-Tests** (Auth, Validation, Budget-Logik)
- **GitHub Actions CI**
- **Backup-Scripts** (7-Tage-Rotation)
- Ressourcen-Limits in docker-compose

### Behoben
- Route-Konflikt `/transactions/summary` vs `/:id`
- Budget NULL UNIQUE Constraint
- Token-Ablauf → Toast + Redirect

---

## [1.1.0] – 2026-05

### Neu
- **Status-Feld** – `bezahlt` / `ausstehend` für Ausgaben
- **Budgetplanung** – Gesamtbudget + pro Kategorie
- **Echtzeit-Budget-Bar** – `Budget − bezahlt − ausstehend = frei verfügbar`
- **PendingList** – Ausstehende Ausgaben im Dashboard
- **Ein-Klick bezahlen** – `PATCH /transactions/:id/pay`
- **Status-Filter** in der Transaktionsliste

---

## [1.0.0] – 2026-05

### Erste Version
- SSO via OIDC / Pocket ID (Authorization Code Flow + PKCE)
- Transaktionen erfassen (Einnahmen & Ausgaben)
- Kategorien verwalten (Icons, Farben, Typen)
- Dashboard (KPI-Cards, Donut-Chart, 6-Monats-Trend)
- Filter nach Monat, Typ, Kategorie
- Dark Mode (System + manuell)
- Responsive Design (Mobile + Desktop)
- 20 Standard-Kategorien (Auto-Seed beim ersten Login)
- Docker Compose (Frontend, Backend, DB, Nginx)
