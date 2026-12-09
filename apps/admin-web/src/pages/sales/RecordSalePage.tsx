import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, Minus, Plus, Search, X } from 'lucide-react';
import { customersApi, paymentsApi, productsApi, salesApi, staffApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useDebouncedState } from '../../hooks/useDebounced';
import { useLoad } from '../../hooks/useLoad';
import { ErrorNote, Field, Note, PageHeader, Panel } from '../../components/ui';
import { ProductThumb } from '../../components/domain';
import { num, xaf } from '../../utils/format';
import type { Customer } from '../../types/models';

interface Line { productId: string; name: string; sku: string; price: number; image: string | null; quantity: number }

/** Record Sale (design 5.3): an administrator enters a cash sale for a seller who has an open shift. */
export function RecordSalePage() {
  const nav = useNavigate();
  const { t } = useTranslation();
  const shifts = useLoad(() => salesApi.openShifts(), []);
  const products = useLoad(() => productsApi.all('sellable'), []);
  const methods = useLoad(() => paymentsApi.methods(), []);
  const [sellerId, setSellerId] = useState('');
  const seller = useLoad(() => (sellerId ? staffApi.get(sellerId) : Promise.resolve(null)), [sellerId]);
  const [operationId, setOperationId] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [find, setFind] = useState('');
  const [method, setMethod] = useState('CASH');
  const [cash, setCash] = useState('');
  const [customerQ, setCustomerQ, customerSearch] = useDebouncedState('');
  const matches = useLoad(() => (customerSearch.length >= 2 ? customersApi.list({ q: customerSearch, page: 1, size: 5 }) : Promise.resolve(null)), [customerSearch]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [key] = useState(() => crypto.randomUUID());
  const { busy, error, setError, run } = useAction();

  const operations = (seller.data?.operations ?? []).filter(o => o.active);
  const total = lines.reduce((n, l) => n + l.price * l.quantity, 0);
  const results = useMemo(() => {
    const q = find.trim().toLowerCase();
    if (q.length < 2) return [];
    return (products.data ?? []).filter(p => p.active && (p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))).slice(0, 6);
  }, [find, products.data]);

  const add = (p: NonNullable<typeof products.data>[number]) => {
    setLines(prev => (prev.some(l => l.productId === p.id) ? prev.map(l => (l.productId === p.id ? { ...l, quantity: l.quantity + 1 } : l)) : [...prev, { productId: p.id, name: p.name, sku: p.sku, price: p.price_xaf, image: p.image_url, quantity: 1 }]));
    setFind('');
  };
  const setQty = (id: string, q: number) => setLines(prev => prev.map(l => (l.productId === id ? { ...l, quantity: Math.max(1, q) } : l)));

  async function submit() {
    if (!sellerId || !operationId) { setError(t('sales.record.errSeller')); return; }
    if (!lines.length) { setError(t('sales.record.errProducts')); return; }
    const received = Number(cash);
    if (method === 'CASH' && (cash === '' || !Number.isInteger(received) || received < total)) { setError(t('sales.record.errCash', { amount: xaf(total) })); return; }
    const sale = await run(async () => {
      const token = customer ? (await customersApi.get(customer.id)).loyalty_token : undefined;
      return salesApi.recordForSeller({ sellerId, operationId, lines: lines.map(l => ({ productId: l.productId, quantity: l.quantity, addonIds: [] })), paymentMethod: method, cashReceivedXaf: method === 'CASH' ? received : undefined, customerToken: token }, key);
    }, t('sales.record.saved'));
    if (sale) nav(`/sales/${sale.id}`);
  }

  return (
    <>
      <PageHeader title={t('sales.record.title')} subtitle={t('sales.record.subtitle')} crumbs={[[t('sales.record.crumbSales'), '/sales'], [t('sales.record.title')]]} />
      <ErrorNote error={error} />
      <div className="grid-form wide-left">
        <div className="stack">
          <Panel title={t('sales.record.saleInformation')}>
            <div className="form-grid">
              <Field label={t('sales.record.sellerOpenShift')} required>
                <select className="input" value={sellerId} onChange={e => { setSellerId(e.target.value); setOperationId(''); }}>
                  <option value="">{shifts.loading ? t('sales.record.loading') : shifts.data?.length ? t('sales.record.chooseSeller') : t('sales.record.noOpenShift')}</option>
                  {(shifts.data ?? []).map(s => <option key={s.id} value={s.seller_id}>{s.seller_name}</option>)}
                </select>
              </Field>
              <Field label={t('sales.record.location')} required>
                <select className="input" value={operationId} onChange={e => setOperationId(e.target.value)} disabled={!sellerId}>
                  <option value="">{sellerId ? t('sales.record.chooseLocation') : t('sales.record.chooseSellerFirst')}</option>
                  {operations.map(o => <option key={o.id} value={o.id}>{o.name} ({o.code})</option>)}
                </select>
              </Field>
            </div>
            <Field label={t('sales.record.customerOptional')} hint={t('sales.record.customerHint')}>
              {customer ? (
                <div className="chosen"><b>{customer.full_name}</b> · {customer.phone}<button type="button" className="btn sm" onClick={() => setCustomer(null)}><X size={14} />{t('sales.record.remove')}</button></div>
              ) : (
                <>
                  <input className="input" value={customerQ} onChange={e => setCustomerQ(e.target.value)} placeholder={t('sales.record.searchCustomer')} />
                  {matches.data?.items.length ? <ul className="pick-list">{matches.data.items.map(c => <li key={c.id}><button type="button" onClick={() => { setCustomer(c); setCustomerQ(''); }}>{c.full_name} · {c.phone}</button></li>)}</ul> : null}
                </>
              )}
            </Field>
          </Panel>
          <Panel title={t('sales.record.addProducts')}>
            <label className="input-icon"><Search size={17} aria-hidden="true" /><input value={find} onChange={e => setFind(e.target.value)} placeholder={t('sales.record.searchProducts')} aria-label={t('sales.record.searchProductsLabel')} /></label>
            {results.length > 0 && <ul className="pick-list">{results.map(p => <li key={p.id}><button type="button" onClick={() => add(p)}><ProductThumb url={p.image_url} size={28} />{p.name} · {xaf(p.price_xaf)}</button></li>)}</ul>}
            {lines.length === 0 ? <p className="muted">{t('sales.record.noProducts')}</p> : (
              <ul className="sale-lines">{lines.map(l => (
                <li key={l.productId}>
                  <ProductThumb url={l.image} size={36} />
                  <span><b>{l.name}</b><small>{l.sku} · {xaf(l.price)}</small></span>
                  <span className="qty"><button type="button" aria-label={t('sales.record.fewer')} onClick={() => setQty(l.productId, l.quantity - 1)}><Minus size={14} /></button><b>{l.quantity}</b><button type="button" aria-label={t('sales.record.more')} onClick={() => setQty(l.productId, l.quantity + 1)}><Plus size={14} /></button></span>
                  <b>{xaf(l.price * l.quantity)}</b>
                  <button type="button" className="btn sm" aria-label={t('sales.record.removeProduct', { name: l.name })} onClick={() => setLines(prev => prev.filter(x => x.productId !== l.productId))}><X size={14} /></button>
                </li>))}</ul>
            )}
            <Note>{t('sales.record.addonsNote')}</Note>
          </Panel>
        </div>
        <Panel title={t('sales.record.payment')}>
          <Field label={t('sales.record.paymentMethod')} group>
            <div className="method-tiles">
              {(methods.data ?? []).map(m => {
                const usable = m.available && m.enabled;
                return <button key={m.code} type="button" disabled={!usable} className={`method-tile${method === m.code ? ' on' : ''}`} onClick={() => setMethod(m.code)}>{m.label}{!usable && <small>{t('sales.record.notAvailable')}</small>}</button>;
              })}
            </div>
          </Field>
          {method === 'CASH' && <Field label={t('sales.record.cashReceived')} required><input className="input" type="number" min={0} step={1} value={cash} onChange={e => setCash(e.target.value)} /></Field>}
          <dl className="totals">
            <div><dt>{t('sales.record.items')}</dt><dd>{num(lines.reduce((n, l) => n + l.quantity, 0))}</dd></div>
            <div className="grand"><dt>{t('sales.record.totalAmount')}</dt><dd>{xaf(total)}</dd></div>
            {method === 'CASH' && cash !== '' && Number(cash) >= total && <div><dt>{t('sales.record.change')}</dt><dd>{xaf(Number(cash) - total)}</dd></div>}
          </dl>
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => nav('/sales')}>{t('sales.record.cancel')}</button>
            <button type="button" className="btn gold" disabled={busy} onClick={submit}><Check size={16} />{busy ? t('sales.record.recording') : t('sales.record.complete')}</button>
          </div>
        </Panel>
      </div>
    </>
  );
}
