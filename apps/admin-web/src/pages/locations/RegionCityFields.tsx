import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { referenceApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { Field, FormGrid } from '../../components/ui';

const OTHER = '__other__';

/** Region dropdown (from the API) and a city dropdown limited to that region, with "Other…" for unlisted towns. */
export function RegionCityFields({ region, city, onChange }: {
  region: string; city: string; onChange: (region: string, city: string) => void;
}) {
  const { t } = useTranslation();
  const { data: regions, error } = useLoad(() => referenceApi.regions(), []);
  const [typing, setTyping] = useState(false);
  const cities = regions?.find(r => r.name === region)?.cities ?? [];
  const custom = typing || (!!city && !!regions && !cities.includes(city));

  return (
    <FormGrid>
      <Field label={t('locations.region.region')} hint={error ? t('locations.region.regionsError') : undefined}>
        <select className="input" value={region} disabled={!regions}
          onChange={e => { setTyping(false); onChange(e.target.value, ''); }}>
          <option value="">{regions ? t('locations.region.selectRegion') : t('locations.region.loading')}</option>
          {(regions ?? []).map(r => <option key={r.name} value={r.name}>{r.name}</option>)}
        </select>
      </Field>
      <Field label={t('locations.region.city')} hint={!region ? t('locations.region.chooseFirst') : undefined}>
        <select className="input" value={custom ? OTHER : city} disabled={!region}
          onChange={e => {
            if (e.target.value === OTHER) { setTyping(true); onChange(region, ''); }
            else { setTyping(false); onChange(region, e.target.value); }
          }}>
          <option value="">{t('locations.region.selectCity')}</option>
          {cities.map(c => <option key={c} value={c}>{c}</option>)}
          <option value={OTHER}>{t('locations.region.other')}</option>
        </select>
        {custom && (
          <input className="input" aria-label={t('locations.region.cityName')} placeholder={t('locations.region.typeTown')} value={city}
            onChange={e => onChange(region, e.target.value)} maxLength={80} autoFocus={typing} />
        )}
      </Field>
    </FormGrid>
  );
}
