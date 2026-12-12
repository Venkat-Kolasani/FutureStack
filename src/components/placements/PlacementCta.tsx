'use client';

import Link from 'next/link';
import { SignUpButton, SignedIn, SignedOut } from '@clerk/nextjs';
import { FiArrowUpRight } from 'react-icons/fi';
import { hasUsableClerkKey } from '@/lib/clerk';
import { trackEvent } from '@/lib/analytics';
import styles from './placements.module.css';

export default function PlacementCta({ location }: { location: string }) {
  const content = <>Try FutureTracker free <FiArrowUpRight aria-hidden="true" /></>;
  const track = (action: string) => () => trackEvent('placement_cta_clicked', { location, action });
  if (!hasUsableClerkKey()) return <Link href="/dashboard" className={styles.primary} onClick={track('dashboard')}>{content}</Link>;
  return <>
    <SignedOut><SignUpButton mode="modal"><button type="button" className={styles.primary} onClick={track('sign_up')}>{content}</button></SignUpButton></SignedOut>
    <SignedIn><Link href="/dashboard" className={styles.primary} onClick={track('open_workspace')}>Open your workspace <FiArrowUpRight aria-hidden="true" /></Link></SignedIn>
  </>;
}
