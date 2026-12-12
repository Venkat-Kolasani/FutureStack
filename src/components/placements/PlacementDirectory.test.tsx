import { fireEvent, render, screen, within } from '@testing-library/react';
import PlacementDirectory from './PlacementDirectory';

test.each([
  ["Moody's", 'Moody’s'],
  ['42-48 LPA', 'Amazon'],
])('finds %s using keyboard punctuation', (query, company) => {
  render(<PlacementDirectory />);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: query } });
  expect(screen.getByRole('rowheader')).toHaveTextContent(company);
});

test('searches company names and source notes, combines category filters and resets an empty result', () => {
  render(<PlacementDirectory />);
  expect(screen.getByRole('status')).toHaveTextContent('Showing 71 of 71 companies');
  const search = screen.getByRole('searchbox', { name: 'Search companies or notes' });
  fireEvent.change(search, { target: { value: 'fidelity' } });
  expect(screen.getByRole('status')).toHaveTextContent('Showing 2 of 71 companies');
  fireEvent.click(screen.getByRole('button', { name: 'CTC undisclosed' }));
  expect(screen.getByRole('status')).toHaveTextContent('Showing 1 of 71 companies');
  expect(screen.getByRole('rowheader')).toHaveTextContent('Fidelity International');
  fireEvent.change(search, { target: { value: 'not-a-company' } });
  expect(screen.getByRole('heading', { name: 'No companies found' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(screen.getByRole('status')).toHaveTextContent('Showing 71 of 71 companies');
  fireEvent.change(search, { target: { value: 'ECE only' } });
  expect(screen.getByRole('rowheader')).toHaveTextContent('Terminus Circuits Pvt Ltd');
});

test('sorts by annual CTC or total selections while preserving undisclosed outcomes', () => {
  render(<PlacementDirectory />);
  const sort = screen.getByRole('combobox', { name: /Sort by/ });
  fireEvent.change(sort, { target: { value: 'selections' } });
  expect(screen.getAllByRole('rowheader')[0]).toHaveTextContent('TCS');
  fireEvent.change(sort, { target: { value: 'ctc' } });
  expect(screen.getAllByRole('rowheader')[0]).toHaveTextContent('Amazon');
  fireEvent.change(sort, { target: { value: 'name' } });
  expect(screen.getAllByRole('rowheader')[0]).toHaveTextContent('7-Eleven GSC');
  const autodeskRow = screen.getByRole('rowheader', { name: /Autodesk/ }).closest('tr')!;
  expect(within(autodeskRow).getByText('₹55,000/month stipend · CTC to be informed')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Amazon.*company website/ })).toHaveAttribute('href', 'https://www.amazon.jobs/');
});

test('labels HCL as provisional and explains why its figure is excluded', () => {
  render(<PlacementDirectory />);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'HCL Technologies' } });
  expect(screen.getByText('provisional · excluded')).toBeInTheDocument();
  expect(screen.getByText(/the final count will be announced afterward/)).toBeInTheDocument();
});

test('keeps the package table keyboard-focusable even when the filtered company has no link', () => {
  render(<PlacementDirectory />);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'TechLadder.ai' } });
  const tableRegion = screen.getByRole('region', { name: 'Company packages and selections' });
  expect(within(tableRegion).queryByRole('link')).not.toBeInTheDocument();
  expect(tableRegion).toHaveAttribute('tabindex', '0');
  tableRegion.focus();
  expect(tableRegion).toHaveFocus();
});

test('links Oogway Labs to its supplied company website', () => {
  render(<PlacementDirectory />);
  expect(screen.getByRole('link', { name: /Oogway Labs.*company website/ })).toHaveAttribute('href', 'https://oogwaylabs.com/');
});
