'use client';

import { useState } from 'react';
import { FiCheck, FiLink } from 'react-icons/fi';
import { SITE_URL } from '@/lib/site';
import { PLACEMENT_PATH } from '@/content/placements';
import styles from './placements.module.css';

export default function PlacementShare() {
  const [state, setState] = useState<'idle' | 'copied' | 'fallback'>('idle');
  const url = `${SITE_URL}${PLACEMENT_PATH}`;
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setState('copied');
    } catch {
      setState('fallback');
    }
  }
  return <div className={styles.share}>
    <button type="button" className={styles.secondary} onClick={copyLink}>
      {state === 'copied' ? <FiCheck aria-hidden="true" /> : <FiLink aria-hidden="true" />} Share this report
    </button>
    <span role="status">{state === 'copied' ? 'Link copied. Send it to your batch!' : ''}</span>
    {state === 'fallback' && <label>Copy this link<input readOnly value={url} onFocus={(event) => event.target.select()} /></label>}
  </div>;
}
