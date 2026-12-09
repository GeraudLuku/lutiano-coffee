import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download } from 'lucide-react';
import { productsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { Field, FormModal, Note } from '../../components/ui';

const TEMPLATE = 'sku,name,category,price_xaf,unit,description,low_stock_threshold,track_stock,active\nCOF-EXAMPLE,Example Coffee,Beverage,1500,cup,Short description,10,yes,yes\n';

/** Creates products from a CSV file. All or nothing: any wrong line stops the import and is listed. */
export function ImportProductsModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [file, setFile] = useState<File | null>(null);
  const { busy, error, setError, run } = useAction();
  function template() {
    const url = URL.createObjectURL(new Blob([TEMPLATE], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = 'lutiano-products-template.csv'; a.click(); URL.revokeObjectURL(url);
  }
  async function submit() {
    if (!file) { setError(t('products.import.chooseCsv')); return; }
    const r = await run(() => productsApi.importCsv(file));
    if (r) onDone();
  }
  return (
    <FormModal title={t('products.import.title')} submitLabel={t('products.import.submit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Note>{t('products.import.note')}</Note>
      <button type="button" className="btn sm" onClick={template}><Download size={14} />{t('products.import.template')}</button>
      <Field label={t('products.import.csvFile')} required><input className="input" type="file" accept=".csv,text/csv" onChange={e => setFile(e.target.files?.[0] ?? null)} required /></Field>
    </FormModal>
  );
}
