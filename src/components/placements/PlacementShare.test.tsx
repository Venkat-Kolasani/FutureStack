import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PlacementShare from './PlacementShare';

test('copies a stable public URL for sharing', async () => {
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  render(<PlacementShare />);
  fireEvent.click(screen.getByRole('button', { name: /Share this report/ }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Link copied'));
  expect(writeText).toHaveBeenCalledWith('https://futuretracker.online/srm-ap-placements');
});

test('provides a selectable link if clipboard permissions are unavailable', async () => {
  Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
  render(<PlacementShare />);
  fireEvent.click(screen.getByRole('button', { name: /Share this report/ }));
  expect(await screen.findByRole('textbox', { name: 'Copy this link' })).toHaveValue('https://futuretracker.online/srm-ap-placements');
});
