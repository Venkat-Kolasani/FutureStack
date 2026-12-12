import { ImageResponse } from 'next/og';
import { PLACEMENT_SUMMARY } from '@/content/placements';

const size = { width: 1200, height: 630 };
export const dynamic = 'force-static';

export function GET() {
  return new ImageResponse(<div style={{ width: '100%', height: '100%', background: '#f6f6ef', color: '#162923', padding: '58px 64px', display: 'flex', flexDirection: 'column', fontFamily: 'sans-serif' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 20 }}><div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, borderRadius: 8, background: '#16291f', color: '#d4f08a', fontSize: 20 }}>F</div><span>by FutureTracker</span></div><span>COMMUNITY SNAPSHOT · 2027</span></div>
    <div style={{ display: 'flex', alignItems: 'center', flex: 1, gap: 40 }}>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}><span style={{ fontSize: 72, lineHeight: 1.02, letterSpacing: -3 }}>SRM AP</span><span style={{ fontSize: 64, lineHeight: 1.08, letterSpacing: -3 }}>Placement Tracker</span><span style={{ fontSize: 24, color: '#59665e', marginTop: 24 }}>Companies, packages, and reported selections.</span></div>
      <div style={{ display: 'flex', flexDirection: 'column', background: '#162923', color: '#d7ef8b', padding: '30px 36px', borderRadius: 20, width: 280 }}><span style={{ fontSize: 58 }}>{PLACEMENT_SUMMARY.highestLpa} LPA</span><span style={{ fontSize: 18, color: '#dde5d6', marginTop: 8 }}>Upper reported range</span><span style={{ fontSize: 48, marginTop: 25 }}>{PLACEMENT_SUMMARY.companies}</span><span style={{ fontSize: 18, color: '#dde5d6' }}>Companies to explore</span></div>
    </div>
    <div style={{ display: 'flex', borderTop: '1px solid #bdc8b4', paddingTop: 22, justifyContent: 'space-between', fontSize: 17, color: '#59665e' }}><span>Checked against placement cell results · Not an official university report</span><span>futuretracker.online</span></div>
  </div>, size);
}
