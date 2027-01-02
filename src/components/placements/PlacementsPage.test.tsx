import { render, screen, within } from '@testing-library/react';
import PlacementsPage from '@/app/(marketing)/srm-ap-placements/page';

test('shows selection totals with and without mass hiring, excluding provisional HCL', () => {
  render(<PlacementsPage />);
  const snapshot = screen.getByRole('region', { name: 'Snapshot at a glance' });
  expect(within(snapshot).getByText(/^483/)).toBeInTheDocument();
  expect(within(snapshot).getByText(/Excludes HCL/)).toBeInTheDocument();
  const breakdown = screen.getByRole('region', { name: 'With and without mass hiring' });
  expect(within(breakdown).getByText('257', { selector: 'dd' })).toBeInTheDocument();
  expect(within(breakdown).getByText('226', { selector: 'dd' })).toBeInTheDocument();
  expect(within(breakdown).getByText('483', { selector: 'dd' })).toBeInTheDocument();
  const hcl = screen.getByRole('complementary', { name: 'HCL Technologies provisional count' });
  expect(within(hcl).getByText(/^241/)).toBeInTheDocument();
  expect(within(hcl).getByText('NOT FINAL · EXCLUDED FROM TOTALS')).toBeInTheDocument();
  expect(within(hcl).getByText(/hackathon round will take place; the final count will be announced afterward/)).toBeInTheDocument();
});

test('attributes the snapshot to the contributor-supplied original Reddit post', () => {
  render(<PlacementsPage />);
  expect(screen.getByRole('link', { name: 'r/SRMUAP' })).toHaveAttribute('href', 'https://www.reddit.com/r/SRMUAP/s/E5J7ofHW9H');
  expect(screen.queryByRole('link', { name: 'Visit the original Reddit post' })).not.toBeInTheDocument();
  expect(screen.queryByText(/original post URL and publication date were not supplied/)).not.toBeInTheDocument();
});

test('uses the placement tracker identity and states that counts include internships and PPOs', () => {
  render(<PlacementsPage />);
  expect(screen.getByRole('heading', { level: 1, name: /SRM AP.*Placement Tracker/ })).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: /SRM AP Placement Tracker.*by FutureTracker/ })).toHaveLength(2);
  expect(screen.getByText(/then every company, count, package, and stipend was cross-checked and updated against the SRM AP placement cell’s result emails/)).toBeInTheDocument();
  expect(screen.getByText(/Counts include summer internships, PPO conversions, and four off-campus offers/)).toBeInTheDocument();
});

test('shows the approximate number of students sitting for placements without deriving a rate', () => {
  render(<PlacementsPage />);
  expect(screen.getByText('04 / THE BATCH')).toBeInTheDocument();
  expect(screen.getByText(/~1,200/)).toBeInTheDocument();
  expect(screen.getByText(/Approximate number sitting for placements/)).toBeInTheDocument();
  expect(screen.queryByText(/placement rate of/i)).not.toBeInTheDocument();
});

test('lists offers by tier, with mass hiring separate, adding up to the counted total', () => {
  render(<PlacementsPage />);
  const tiers = screen.getByRole('list', { name: 'Offers by tier' });
  const expected = [['Marquee', '18'], ['Super Dream', '75'], ['Dream', '110'], ['Regular / other', '31'], ['Annual CTC undisclosed', '23'], ['Mass hiring', '226']];
  const items = within(tiers).getAllByRole('listitem');
  expect(items.map((item) => [item.querySelector('span')!.textContent, item.querySelector('strong')!.textContent])).toEqual(expected);
  expect(expected.reduce((sum, [, count]) => sum + Number(count), 0)).toBe(483);
});


test('answers common placement questions and links the data and guides', () => {
  render(<PlacementsPage />);
  const faq = screen.getByRole('region', { name: 'Frequently asked questions' });
  expect(within(faq).getByRole('heading', { level: 3, name: 'What is the highest package in SRM AP placements 2027?' })).toBeInTheDocument();
  expect(within(faq).getByRole('link', { name: 'CSV' })).toHaveAttribute('href', '/srm-ap-placements/data.csv');
  expect(within(faq).getByRole('link', { name: 'Internship application tracker for students' })).toHaveAttribute('href', '/guides/internship-application-tracker');
});


test('shows a dismissible domain migration notice to placement visitors', () => {
  render(<PlacementsPage />);
  const notice = screen.getByRole('complementary', { name: 'Domain migration notice' });
  expect(within(notice).getByRole('link', { name: 'futuretracker.app' })).toHaveAttribute('href', 'https://futuretracker.app/srm-ap-placements');
  expect(within(notice).getByRole('button', { name: 'Dismiss domain migration notice' })).toBeInTheDocument();
});
