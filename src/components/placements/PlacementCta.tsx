'use client';

import Link from 'next/link';
import { SignUpButton, SignedIn, SignedOut } from '@clerk/nextjs';
import { FiArrowUpRight } from 'react-icons/fi';
import { hasUsableClerkKey } from '@/lib/clerk';
import styles from './placements.module.css';

export default function PlacementCta() {
  const content = <>Try FutureTracker free <FiArrowUpRight aria-hidden="true" /></>;
  if (!hasUsableClerkKey()) return <Link href="/dashboard" className={styles.primary}>{content}</Link>;
  return <>
    <SignedOut><SignUpButton mode="modal"><button type="button" className={styles.primary}>{content}</button></SignUpButton></SignedOut>
    <SignedIn><Link href="/dashboard" className={styles.primary}>Open your workspace <FiArrowUpRight aria-hidden="true" /></Link></SignedIn>
  </>;
}
