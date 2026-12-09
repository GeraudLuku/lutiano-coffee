import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Pill } from '../../components/ui';
import type { OpeningHours } from '../../types/models';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** One row per weekday: whether the location is open and from when to when (Douala time). */
export type HoursDraft = { open: boolean; opens: string; closes: string }[];

export const EMPTY_HOURS: HoursDraft = DAYS.map(() => ({ open: false, opens: '07:00', closes: '19:00' }));

export function hoursToDraft(hours: OpeningHours[] | undefined): HoursDraft {
  return EMPTY_HOURS.map((d, i) => {
    const h = hours?.find(x => x.weekday === i + 1);
    return h ? { open: true, opens: h.opens.slice(0, 5), closes: h.closes.slice(0, 5) } : d;
  });
}

export function draftToHours(draft: HoursDraft): OpeningHours[] {
  return draft.flatMap((d, i) => (d.open ? [{ weekday: i + 1, opens: d.opens, closes: d.closes }] : []));
}

/** The text under the table: the days that are open and their shared times, or a note when the times differ. */
function summarise(value: HoursDraft, days: string[], t: TFunction): string {
  const open = value.map((d, i) => ({ ...d, i })).filter(d => d.open);
  if (!open.length) return t('locations.hours.alwaysOpen');
  const first = open[0]!;
  if (open.some(d => d.opens !== first.opens || d.closes !== first.closes)) return t('locations.hours.summaryMixed');
  const contiguous = open.every((d, k) => d.i === first.i + k);
  const opens = first.opens, closes = first.closes;
  if (contiguous && open.length > 1)
    return t('locations.hours.summaryRange', { from: days[first.i]!, to: days[open[open.length - 1]!.i]!, opens, closes });
  return t('locations.hours.summaryDays', { days: open.map(d => days[d.i]).join(', '), opens, closes });
}

/** Opening hours editor: one row per weekday (open or closed, from when to when, Douala time), with a copy of Monday's hours. */
export function OpeningHoursField({ value, onChange }: { value: HoursDraft; onChange: (v: HoursDraft) => void }) {
  const { t } = useTranslation();
  const days = t('locations.hours.days', { returnObjects: true }) as unknown as string[];
  const set = (i: number, patch: Partial<HoursDraft[number]>) => onChange(value.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const copyMonday = () => onChange(value.map((d, j) => (j >= 1 && j <= 5 ? { ...d, open: value[0]!.open, opens: value[0]!.opens, closes: value[0]!.closes } : d)));
  return (
    <div className="stack">
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t('locations.hours.columnDay')}</th>
              <th>{t('locations.hours.columnOpens')}</th>
              <th>{t('locations.hours.columnCloses')}</th>
              <th>{t('locations.hours.columnStatus')}</th>
            </tr>
          </thead>
          <tbody>
            {value.map((d, i) => (
              <tr key={DAYS[i]}>
                <td>
                  <label className="check-line">
                    <input type="checkbox" checked={d.open} onChange={e => set(i, { open: e.target.checked })} />{days[i]}
                  </label>
                </td>
                <td><input className="input" type="time" aria-label={t('locations.hours.opens', { day: days[i]! })} value={d.opens} disabled={!d.open} onChange={e => set(i, { opens: e.target.value })} /></td>
                <td><input className="input" type="time" aria-label={t('locations.hours.closes', { day: days[i]! })} value={d.closes} disabled={!d.open} onChange={e => set(i, { closes: e.target.value })} /></td>
                <td><Pill tone={d.open ? 'green' : 'red'}>{d.open ? t('locations.hours.open') : t('locations.hours.closed')}</Pill></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span className="muted small">{summarise(value, days, t)}</span>
        <button type="button" className="btn sm" disabled={!value[0]?.open} title={t('locations.hours.copyMondayHint')} onClick={copyMonday}>{t('locations.hours.copyMonday')}</button>
      </div>
      <small className="muted">{t('locations.hours.hint')}</small>
    </div>
  );
}
