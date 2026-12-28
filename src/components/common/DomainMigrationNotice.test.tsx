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
});
