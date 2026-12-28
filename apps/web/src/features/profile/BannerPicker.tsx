import { Check } from 'lucide-react';
import { useId } from 'react';
import {
  BANNER_LABELS,
  bannerBackground,
  PROFILE_BANNERS,
  type ProfileBanner,
} from '~/lib/banners';
import styles from './BannerPicker.module.css';

/**
 * Picks the page banner from the preset gradients; there is deliberately no upload. Native
 * radios, so arrow keys, focus and screen readers behave like any radio group.
 */
export function BannerPicker({
  value,
  onChange,
  labelledBy,
}: {
  value: ProfileBanner;
  onChange: (banner: ProfileBanner) => void;
  labelledBy: string;
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className={styles.swatches}>
      {PROFILE_BANNERS.map((banner) => (
        <label key={banner} className={styles.option}>
          <input
            type="radio"
            name={name}
            value={banner}
            checked={value === banner}
            onChange={() => {
              onChange(banner);
            }}
            className="visually-hidden"
          />
          <span
            className={styles.swatch}
            style={{ background: bannerBackground(banner) }}
            aria-hidden="true"
          >
            {value === banner && <Check className={styles.check} strokeWidth={3} />}
          </span>
          <span className={styles.name}>{BANNER_LABELS[banner]}</span>
        </label>
      ))}
    </div>
  );
}
