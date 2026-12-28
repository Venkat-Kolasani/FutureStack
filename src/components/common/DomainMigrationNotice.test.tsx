import { fireEvent, render, screen } from '@testing-library/react';
import DomainMigrationNotice from './DomainMigrationNotice';

describe('DomainMigrationNotice', () => {
  beforeEach(() => localStorage.clear());

  it('links to the new domain and persists dismissal across visits', () => {
    const { unmount } = render(<DomainMigrationNotice />);
    expect(screen.getByRole('link', { name: 'futuretracker.app' })).toHaveAttribute('href', 'https://futuretracker.app');
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss domain migration notice' }));
    expect(screen.queryByRole('complementary', { name: 'Domain migration notice' })).not.toBeInTheDocument();
    unmount();
    render(<DomainMigrationNotice />);
    expect(screen.queryByRole('complementary', { name: 'Domain migration notice' })).not.toBeInTheDocument();
  });

  it('shows a separate placement notice with the new page URL and independent dismissal', () => {
    const { unmount } = render(<DomainMigrationNotice />);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss domain migration notice' }));
    unmount();
    const placement = render(<DomainMigrationNotice surface="placement" />);
    expect(screen.getByRole('link', { name: 'futuretracker.app' })).toHaveAttribute('href', 'https://futuretracker.app/srm-ap-placements');
    expect(screen.getByText(/placement tracker is still here/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss domain migration notice' }));
    placement.unmount();
    render(<DomainMigrationNotice surface="placement" />);
    expect(screen.queryByRole('complementary', { name: 'Domain migration notice' })).not.toBeInTheDocument();
  });
});
