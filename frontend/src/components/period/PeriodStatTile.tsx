import { Link } from 'react-router-dom';
import { formatCurrency } from '../../utils/format';

interface Props {
  to: string;
  icon: string;
  title: string;
  planned: number;
  paid: number;
  barColorClass: string;
  countLabel?: string;
}

/** Kompakte Stat-Kachel statt einer vollen Liste – Details/Abhaken passieren
 *  auf der jeweiligen Detailseite (`to`). */
export default function PeriodStatTile({ to, icon, title, planned, paid, barColorClass, countLabel }: Props) {
  const percent = planned > 0 ? Math.min(100, Math.round((paid / planned) * 100)) : 100;
  const open = planned - paid;

  return (
    <Link to={to} className="card p-4 block hover:border-[var(--accent)] transition-colors animate-on-mount">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-[var(--ink)] flex items-center gap-1.5">
          <span>{icon}</span> {title}
        </span>
        {countLabel && <span className="text-[10px] text-[var(--ink-faint)]">{countLabel}</span>}
      </div>
      <div className="font-mono text-xl font-bold text-[var(--ink)] tabular-nums">{formatCurrency(planned)}</div>
      <div className="mt-2.5 h-1.5 rounded-full bg-[var(--surface-overlay)] overflow-hidden">
        <div className={`h-full ${barColorClass}`} style={{ width: `${percent}%` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-[var(--ink-faint)]">
        <span>{formatCurrency(paid)} bezahlt</span>
        {open > 0.004 && <span>{formatCurrency(open)} offen</span>}
      </div>
    </Link>
  );
}
