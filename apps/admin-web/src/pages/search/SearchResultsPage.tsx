import { useSearchParams } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { searchApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { DataTable, Empty, ErrorNote, Loading, Pager, Panel, PageHeader, TitleCell } from '../../components/ui';
import { Highlighted, searchLabel, searchTarget } from '../../utils/search';
import { num } from '../../utils/format';
import type { SearchHit } from '../../types/models';

/** Full search results, most relevant first, with a filter per type. Counts are exact up to the server's cap ("500+" beyond it). */
export function SearchResultsPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const q = (params.get('q') ?? '').trim();
  const type = params.get('type') ?? '';
  // counts per type always come from the unfiltered search, so the chips stay put while one is selected
  const counts = useLoad(() => (q ? searchApi.search(q, undefined, 1, 1) : Promise.resolve(null)), [q]);
  const { data, items, pager, error, loading, reload } = usePagedQuery(
    (page, size) => searchApi.search(q, type ? [type] : undefined, page, size), [q, type], 10);
  const byType = counts.data?.summary?.counts ?? {};
  const capped = counts.data?.summary?.capped ?? false;
  const total = Object.values(byType).reduce((a, b) => a + b, 0);
  const more = capped ? '+' : '';
  const choose = (k: string) => setParams(k ? { q, type: k } : { q }, { replace: true });
  const s = 'search.results';

  return (
    <>
      <PageHeader title={t('search.label')} subtitle={q ? t(`${s}.for`, { term: q }) : t(`${s}.hint`)} crumbs={[[t('search.label')]]} />
      {q && (
        <Panel>
          <div className="chips" role="tablist" aria-label={t(`${s}.typeAria`)}>
            <button className={'chip' + (type ? '' : ' active')} onClick={() => choose('')}>{t(`${s}.all`, { count: num(total), more })}</button>
            {Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([k, n]) => (
              <button key={k} className={'chip' + (type === k ? ' active' : '')} onClick={() => choose(k)}>{t(`${s}.chip`, { label: searchLabel(t, k), count: num(n), more })}</button>
            ))}
          </div>
          <ErrorNote error={error || counts.error} retry={() => { reload(); counts.reload(); }} />
          {loading && !data ? <Loading /> : items.length === 0 && !error ? <Empty title={t(`${s}.noneTitle`)} text={t(`${s}.noneText`)} /> : (
            <DataTable<SearchHit> rows={items} rowKey={h => h.type + h.id} onRowClick={h => nav(searchTarget(h.type, h.id), { state: { highlight: q } })} columns={[
              { header: t(`${s}.colType`), cell: h => searchLabel(t, h.type) },
              { header: t(`${s}.colMatch`), cell: h => <TitleCell title={<Highlighted html={h.highlight} fallback={h.title} />} sub={h.subtitle ?? undefined} /> },
              { header: t(`${s}.colReference`), cell: h => h.reference ?? '—' },
            ]} />
          )}
          <Pager {...pager} />
        </Panel>
      )}
    </>
  );
}
