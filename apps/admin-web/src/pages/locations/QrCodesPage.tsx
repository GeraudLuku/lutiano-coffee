import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Download, Printer, QrCode } from 'lucide-react';
import { operationsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { useDebouncedState } from '../../hooks/useDebounced';
import { DataTable, ErrorNote, FilterBar, PageHeader, Pager, Panel, SearchInput, SelectFilter, TitleCell, ListState } from '../../components/ui';
import { StatusPill, TypePill } from '../../components/domain';
import { saveFile } from '../../utils/files';
import { channelName } from '../../i18n/labels';
import type { Operation } from '../../types/models';
import { TypeIcon } from './locationTypes';
import { printQr } from './qrPrint';
import { OPERATION_TYPES as TYPES } from '../../utils/codes';
import { safeImageSrc } from '../../utils/images';

/** QR Code Management (design: Sales Locations board, panel 4): every location's QR with Download and Print, and a bulk download. */
export function QrCodesPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [q, setQ, search] = useDebouncedState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const { data, items, pager, error, loading, reload } = usePagedQuery((page, size) => operationsApi.list({ q: search, type, active: status, page, size }), [search, type, status]);
  const bulk = useAction();
  return (
    <>
      <PageHeader title={t('locations.qr.manageTitle')} subtitle={t('locations.qr.manageSubtitle')} crumbs={[[t('locations.qr.crumbSales'), '/locations'], [t('locations.qr.crumbQr')]]}
        actions={<button className="btn gold" disabled={bulk.busy || !data?.total} onClick={() => bulk.run(async () => saveFile(await operationsApi.qrZip({ type, active: status }), 'lutiano-qr-codes.zip'))}>
          <Download size={16} />{bulk.busy ? t('locations.qr.preparing') : t('locations.qr.bulk')}</button>} />
      <ErrorNote error={error || bulk.error} retry={reload} />
      <Panel>
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder={t('locations.qr.searchPlaceholder')} />
          <SelectFilter label={t('locations.qr.type')} value={type} onChange={setType} allLabel={t('locations.qr.allTypes')}
            options={TYPES.map(c => [c, channelName(t, c)] as [string, string])} />
          <SelectFilter label={t('locations.qr.status')} value={status} onChange={setStatus} allLabel={t('locations.qr.allStatus')}
            options={[['true', t('locations.qr.active')], ['false', t('locations.qr.inactive2')]]} />
        </FilterBar>
        <ListState loading={loading} data={data} items={items} empty={{ title: t('locations.qr.emptyTitle') }}>
          <DataTable rows={items} rowKey={o => o.id} columns={[
            { header: t('locations.qr.location'), cell: o => <TitleCell lead={<TypeIcon type={o.type} />} title={<button className="link-btn" onClick={() => nav(`/locations/${o.id}`)}>{o.name}</button>} sub={o.code} /> },
            { header: t('locations.qr.type'), cell: o => <TypePill type={o.type} /> },
            { header: t('locations.qr.locationArea'), cell: o => [o.address, o.city].filter(Boolean).join(', ') || '—' },
            { header: t('locations.qr.qrCode'), cell: o => <QrCell op={o} /> },
            { header: t('locations.qr.status'), cell: o => <StatusPill active={o.active} /> },
          ]} />
        </ListState>
        <Pager {...pager} />
      </Panel>
    </>
  );
}

function QrCell({ op }: { op: Operation }) {
  const { t } = useTranslation();
  const { data: png, error } = useLoad(() => operationsApi.qrImage(op.id), [op.id]);
  const src = useObjectUrl(png);
  return (
    <div className="qr-cell">
      <div className="qr-thumb">{safeImageSrc(src) ? <img src={safeImageSrc(src)} alt={t('locations.qr.alt', { name: op.name })} /> : error ? <AlertCircle size={20} /> : <QrCode size={22} className="muted" />}</div>
      <button className="btn sm" disabled={!png} onClick={() => png && saveFile(png, `${op.code}-qr.png`)}><Download size={14} />{t('locations.qr.download2')}</button>
      <button className="btn sm" disabled={!src} onClick={() => printQr(src, op.code, op.name, `${op.code} • ${channelName(t, op.type)}`)}><Printer size={14} />{t('locations.qr.print')}</button>
    </div>
  );
}
