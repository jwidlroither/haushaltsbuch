import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { periodsApi } from '../services/api';
import type { PeriodOverview, CategorySummary } from '../types';
import PeriodHero from '../components/period/PeriodHero';
import PeriodStatTile from '../components/period/PeriodStatTile';
import CategoryChart from '../components/charts/CategoryChart';
import Modal from '../components/ui/Modal';
import TransactionForm from '../components/transactions/TransactionForm';
import { DashboardSkeleton } from '../components/ui/Skeleton';

/** Fällt ein Fixkosten-/Rückzahlungs-/Abo-Posten in den nächsten `days` Tagen an? */
function dueSoon(dueDate: string | null, days: number): boolean {
  if (!dueDate) return false;
  const diff = Math.round((new Date(`${dueDate}T00:00:00`).getTime() - new Date(new Date().toDateString()).getTime()) / 86_400_000);
  return diff >= 0 && diff <= days;
}

export default function UebersichtPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [overview, setOverview] = useState<PeriodOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await periodsApi.current();
      setOverview(res.data);
    } catch { toast.error('Übersicht konnte nicht geladen werden.'); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    window.addEventListener('hb:tx-changed', load);
    return () => window.removeEventListener('hb:tx-changed', load);
  }, [load]);

  // PWA-Shortcut ("Neue Ausgabe", siehe manifest.json) verlinkt auf /?action=new
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('action') === 'new') {
      setShowForm(true);
    }
  }, []);

  // Kompakte Kategorie-Aufteilung der Ausgaben dieses Zeitraums (ersetzt die
  // vollständige Transaktionsliste – Details/Bearbeiten unter "Transaktionen").
  const expenseByCategory = useMemo<CategorySummary[]>(() => {
    if (!overview) return [];
    const byName = new Map<string, CategorySummary>();
    for (const t of overview.expenses.items) {
      const key = t.category_name ?? 'Ohne Kategorie';
      const existing = byName.get(key);
      if (existing) existing.total += t.amount;
      else byName.set(key, {
        name: key, icon: t.category_icon ?? '📦', color: t.category_color ?? '#94a3b8',
        type: 'expense', status: 'bezahlt', total: t.amount,
      });
    }
    return [...byName.values()].sort((a, b) => b.total - a.total);
  }, [overview]);

  // "Bald fällig" – bewusst nur eine Zahl + der nächste Posten, keine volle Liste.
  const dueSoonCount = useMemo(() => {
    if (!overview) return 0;
    const fixedDue = overview.fixedCosts.items.filter(i => !i.paid && (
      (i.due_day && dueSoon(nextDueDateForDay(i.due_day), 7)) || dueSoon(i.subscription_next_due_date, 7)
    ));
    const debtDue = overview.debts.items.filter(i => !i.paid && i.due_day && dueSoon(nextDueDateForDay(i.due_day), 7));
    return fixedDue.length + debtDue.length;
  }, [overview]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Guten Morgen' : hour < 18 ? 'Guten Tag' : 'Guten Abend';

  if (loading && !overview) return <DashboardSkeleton />;
  if (!overview) return null;

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-5">
      <div className="flex items-start justify-between animate-on-mount">
        <div>
          <p className="text-sm text-[var(--ink-faint)]">{greeting},</p>
          <h1 className="font-display text-3xl text-[var(--ink)] mt-0.5">
            {user?.name?.split(' ')[0] || 'Willkommen'}
          </h1>
        </div>
        <button onClick={() => setShowForm(true)} className="btn-primary">
          + Ausgabe
        </button>
      </div>

      <PeriodHero overview={overview} />

      {dueSoonCount > 0 && (
        <div className="card p-4 border-2 border-amber-400/60 bg-amber-50 dark:bg-amber-950/20 animate-on-mount flex items-center gap-3">
          <span className="text-xl">⏰</span>
          <p className="text-sm text-[var(--ink)]">
            <strong>{dueSoonCount}</strong> Posten {dueSoonCount === 1 ? 'ist' : 'sind'} in den nächsten 7 Tagen fällig
            – Details unter Fixkosten / Rückzahlungen.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <PeriodStatTile to="/fixkosten" icon="📌" title="Fixkosten"
          planned={overview.fixedCosts.planned} paid={overview.fixedCosts.paid} barColorClass="bg-indigo-500" />
        <PeriodStatTile to="/rueckzahlungen" icon="↩" title="Rückzahlungen"
          planned={overview.debts.planned} paid={overview.debts.paid} barColorClass="bg-amber-500" />
        <PeriodStatTile to="/transactions" icon="🧾" title="Ausgaben"
          planned={overview.expenses.planned} paid={overview.expenses.paid} barColorClass="bg-rose-500" />
      </div>

      {expenseByCategory.length > 0 && (
        <div className="card p-5 animate-on-mount">
          <h3 className="font-display text-[var(--ink)] mb-2">Ausgaben nach Kategorie</h3>
          <CategoryChart data={expenseByCategory} type="expense" />
        </div>
      )}

      <Modal isOpen={showForm}
        onClose={() => setShowForm(false)}
        title="Neue Ausgabe">
        <TransactionForm
          onSuccess={() => { setShowForm(false); load(); }}
          onCancel={() => setShowForm(false)} />
      </Modal>
    </div>
  );
}

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Nächstes Vorkommen eines Tag-im-Monat (Fixkosten/Rückzahlungen `due_day`) ab heute,
 *  für die "bald fällig"-Prüfung – auf Monatslänge geclampt. */
function nextDueDateForDay(day: number): string {
  const now = new Date();
  const clampedThisMonth = Math.min(day, new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate());
  let candidate = new Date(now.getFullYear(), now.getMonth(), clampedThisMonth);
  if (candidate < new Date(now.toDateString())) {
    const clampedNextMonth = Math.min(day, new Date(now.getFullYear(), now.getMonth() + 2, 0).getDate());
    candidate = new Date(now.getFullYear(), now.getMonth() + 1, clampedNextMonth);
  }
  return toIsoDate(candidate);
}
