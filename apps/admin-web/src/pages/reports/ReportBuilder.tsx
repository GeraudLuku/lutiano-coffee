import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Play } from 'lucide-react';
import { reportsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { DataTable, ErrorNote, Field, Note, Panel } from '../../components/ui';
import { num, xaf } from '../../utils/format';
import { saveFile, toCsv } from '../../utils/files';
import type { BuilderReport } from '../../types/models';
import type { ReportRange } from './ReportPeriod';

const METRICS: [string, boolean][] = [['sales', true], ['transactions', false], ['units', false], ['avg_order_value', true], ['commission', true], ['points', false]];
const GROUPS = ['day', 'week', 'month', 'operation', 'seller', 'channel'];

/** Report builder (design 13.4): pick metrics and a grouping, preview the result, export it. */
export function ReportBuilder({ range }: { range: ReportRange }) {
  const { t } = useTranslation();
  const b = 'reports.builder';
  const [metrics, setMetrics] = useState<string[]>(['sales', 'transactions']);
  const [group, setGroup] = useState('week');
  const [result, setResult] = useState<BuilderReport | null>(null);
  const run = useAction();
  const toggle = (m: string, on: boolean) => setMetrics(prev => (on ? [...prev, m] : prev.filter(x => x !== m)));
  const metricLabel = (m: string) => t(`${b}.metric.${m}`);
  const groupLabel = (g: string) => t(`${b}.group.${g}`);
  const cell = (m: string, v: string | number | undefined) => (METRICS.find(x => x[0] === m)?.[1] ? xaf(Number(v ?? 0)) : num(Number(v ?? 0)));
  return (
    <div className="grid-form wide-left">
      <Panel title={t(`${b}.step1`)}>
        <Note>{t(`${b}.sourceNote`)}</Note>
        <Field label={t(`${b}.metrics`)} group hint={t(`${b}.upTo6`)}>
          <div>{METRICS.map(([k]) => <label key={k} className="check-line"><input type="checkbox" checked={metrics.includes(k)} onChange={e => toggle(k, e.target.checked)} />{metricLabel(k)}</label>)}</div>
        </Field>
        <Field label={t(`${b}.groupBy`)}><select className="input" value={group} onChange={e => setGroup(e.target.value)}>{GROUPS.map(k => <option key={k} value={k}>{groupLabel(k)}</option>)}</select></Field>
        <button className="btn gold" disabled={!metrics.length || run.busy} onClick={() => run.run(async () => setResult(await reportsApi.builder({ metrics, groupBy: group, ...range })))}><Play size={16} />{run.busy ? t(`${b}.running`) : t(`${b}.run`)}</button>
      </Panel>
      <Panel title={t(`${b}.preview`)} action={result && <button className="btn sm" onClick={() => saveFile(toCsv(result.rows, [['label', groupLabel(result.groupBy)], ...result.metrics.map(m => [m, metricLabel(m)] as [string, string])]), `lutiano-report-${result.groupBy}.csv`)}><Download size={14} />{t(`${b}.export`)}</button>}>
        <ErrorNote error={run.error} />
        {!result ? <p className="muted">{t(`${b}.runToSee`)}</p> : (
          <DataTable rows={[...result.rows, { label: t(`${b}.total`), ...result.totals }]} rowKey={r => String(r.label)} columns={[
            { header: groupLabel(result.groupBy), cell: r => <b className={r.label === t(`${b}.total`) ? '' : undefined}>{String(r.label)}</b> },
            ...result.metrics.map(m => ({ header: metricLabel(m), align: 'right' as const, cell: (r: Record<string, string | number>) => (r[m] === undefined ? '—' : cell(m, r[m])) })),
          ]} />
        )}
      </Panel>
    </div>
  );
}
