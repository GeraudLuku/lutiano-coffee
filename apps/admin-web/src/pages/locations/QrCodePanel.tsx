import { useTranslation } from 'react-i18next';
import { AlertCircle, Download, Printer, QrCode } from 'lucide-react';
import { operationsApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import { ErrorNote, Panel } from '../../components/ui';
import { saveFile } from '../../utils/files';
import { channelName } from '../../i18n/labels';
import type { OperationDetail } from '../../types/models';
import { printQr } from './qrPrint';
import { safeImageSrc } from '../../utils/images';

/** The location's permanent QR code with Download and Print (design: location Overview). */
export function QrCodePanel({ op }: { op: OperationDetail }) {
  const { t } = useTranslation();
  const { data: png, error } = useLoad(() => operationsApi.qrImage(op.id), [op.id]);
  const src = useObjectUrl(png);
  return (
    <Panel title={t('locations.qr.title')} icon={<QrCode size={19} />}>
      <div className="qr-mini">
        <div className="qr-box">{safeImageSrc(src) ? <img src={safeImageSrc(src)} alt={t('locations.qr.alt', { name: op.name })} /> : error ? <AlertCircle /> : <QrCode size={64} className="muted" />}</div>
        <ul className="checks small">
          <li>{t('locations.qr.p1')}</li>
          <li>{t('locations.qr.p2')}</li>
          <li>{t('locations.qr.p3')}</li>
        </ul>
      </div>
      <ErrorNote error={error} />
      <div className="qr-actions">
        <button className="btn gold" disabled={!png} onClick={() => png && saveFile(png, `${op.code}-qr.png`)}><Download size={17} />{t('locations.qr.download')}</button>
        <button className="btn" disabled={!src} onClick={() => printQr(src, op.code, op.name, `${op.code} • ${channelName(t, op.type)}`)}><Printer size={17} />{t('locations.qr.print')}</button>
      </div>
      {!op.active && <p className="muted small">{t('locations.qr.inactive')}</p>}
    </Panel>
  );
}
