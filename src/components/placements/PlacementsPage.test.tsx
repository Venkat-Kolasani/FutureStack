import { render, screen, within } from '@testing-library/react';
import PlacementsPage from '@/app/(marketing)/srm-ap-placements/page';

test('shows selection totals with and without mass hiring, excluding provisional HCL', () => {
  render(<PlacementsPage />);
  const snapshot = screen.getByRole('region', { name: 'Snapshot at a glance' });
  expect(within(snapshot).getByText(/^440/)).toBeInTheDocument();
  expect(within(snapshot).getByText(/Excludes HCL/)).toBeInTheDocument();
  const breakdown = screen.getByRole('region', { name: 'With mass hiring. Without the guesswork.' });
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
