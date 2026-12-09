import { render, screen, within } from '@testing-library/react';
import PlacementsPage from '@/app/(marketing)/srm-ap-placements/page';

test('shows selection totals with and without mass hiring, excluding provisional HCL', () => {
  render(<PlacementsPage />);
  const snapshot = screen.getByRole('region', { name: 'Snapshot at a glance' });
  expect(within(snapshot).getByText(/^440/)).toBeInTheDocument();
  expect(within(snapshot).getByText(/Excludes HCL/)).toBeInTheDocument();
  const breakdown = screen.getByRole('region', { name: 'With and without mass hiring' });
  expect(within(breakdown).getByText('214')).toBeInTheDocument();
  expect(within(breakdown).getByText('226')).toBeInTheDocument();
  expect(within(breakdown).getByText('440')).toBeInTheDocument();
  const hcl = screen.getByRole('complementary', { name: 'HCL Technologies provisional count' });
  expect(within(hcl).getByText(/^241/)).toBeInTheDocument();
  expect(within(hcl).getByText('NOT FINAL · EXCLUDED FROM TOTALS')).toBeInTheDocument();
  expect(within(hcl).getByText(/hackathon round will take place; the final count will be announced afterward/)).toBeInTheDocument();
});

test('attributes the snapshot to the contributor-supplied original Reddit post', () => {
  render(<PlacementsPage />);
  for (const name of ['r/SRMUAP', 'Visit the original Reddit post']) {
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', 'https://www.reddit.com/r/SRMUAP/s/E5J7ofHW9H');
  }
  expect(screen.queryByText(/original post URL and publication date were not supplied/)).not.toBeInTheDocument();
});

test('uses the placement tracker identity and states internship-only and off-campus uncertainty', () => {
  render(<PlacementsPage />);
  expect(screen.getByRole('heading', { level: 1, name: /SRM AP.*Placement Tracker/ })).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: /SRM AP Placement Tracker.*by FutureTracker/ })).toHaveLength(2);
  expect(screen.getByText(/not exclusively confirmed full-time, on-campus placements/)).toBeInTheDocument();
});
