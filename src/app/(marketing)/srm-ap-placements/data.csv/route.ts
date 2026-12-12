import { placementCsv } from '@/content/placement-seo';

export const dynamic = 'force-static';

export function GET() {
  return new Response(placementCsv(), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
