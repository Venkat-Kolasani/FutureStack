import { fireEvent, render, screen, within } from '@testing-library/react';
import PlacementAnalytics from './PlacementAnalytics';

test('starts outside mass hiring and updates all breakdowns when TCS is included', () => {
  render(<PlacementAnalytics />);
  expect(screen.getByRole('status')).toHaveTextContent('221 reported selections across 69 companies');
  const ranking = screen.getByRole('article', { name: 'Most reported selections' });
  expect(within(ranking).queryByText('TCS')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Including TCS' }));
  expect(screen.getByRole('status')).toHaveTextContent('447 reported selections across 70 companies');
  expect(screen.getByRole('status')).toHaveTextContent('HCL excluded');
  expect(within(ranking).getByText('TCS')).toBeInTheDocument();
  const bands = screen.getByRole('article', { name: 'Selections by package band' });
  expect(within(bands).getByText('283')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Excluding mass hiring' }));
  expect(within(bands).getByText('104')).toBeInTheDocument();
});

test('keeps internship, PPO and unique-student caveats beside the analysis', () => {
  render(<PlacementAnalytics />);
  expect(screen.getByText(/include summer internships and PPO conversions/)).toBeInTheDocument();
  expect(screen.getByText(/One semester remains/)).toBeInTheDocument();
  expect(screen.getByText(/No placement percentage, unique-student total, average, or median is inferred/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'SRM AP’s published terminology' })).toHaveAttribute('href', expect.stringContaining('srmap.edu.in'));
});
