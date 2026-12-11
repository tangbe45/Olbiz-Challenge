import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TopClientsPage } from './TopClientsPage';
import { getTopClients } from '../services/api';

vi.mock('../services/api', () => ({
  getTopClients: vi.fn(),
}));

const mockedGetTopClients = vi.mocked(getTopClients);

const sampleResponse = {
  success: true,
  period: {
    startDate: '2026-11-13',
    endDate: '2026-12-10',
  },
  count: 2,
  data: [
    { clientName: 'MBAPPE CABLE', totalAmount: 25745418, transactionCount: 1253 },
    { clientName: 'DINOSAT', totalAmount: 10687801, transactionCount: 4199 },
  ],
};

describe('TopClientsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 11, 11, 12, 0, 0)); // Dec 11, 2026 (local)
    mockedGetTopClients.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('initially selects Last 28 days and fetches the correct range', async () => {
    mockedGetTopClients.mockResolvedValue(sampleResponse);

    render(<TopClientsPage />);

    expect(screen.getByLabelText('Last 28 days')).toBeChecked();

    await waitFor(() => {
      expect(mockedGetTopClients).toHaveBeenCalledWith('2026-11-13', '2026-12-10', 10);
    });
  });

  it('selecting a different period triggers the correct API request', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mockedGetTopClients.mockResolvedValue(sampleResponse);

    render(<TopClientsPage />);

    await waitFor(() => expect(mockedGetTopClients).toHaveBeenCalled());

    mockedGetTopClients.mockResolvedValue({
      ...sampleResponse,
      period: { startDate: '2026-12-11', endDate: '2026-12-11' },
      count: 0,
      data: [],
    });

    await user.click(screen.getByLabelText('Today'));

    await waitFor(() => {
      expect(mockedGetTopClients).toHaveBeenLastCalledWith('2026-12-11', '2026-12-11', 10);
    });
  });

  it('selecting Custom dates displays both date inputs', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mockedGetTopClients.mockResolvedValue(sampleResponse);

    render(<TopClientsPage />);

    await waitFor(() => expect(mockedGetTopClients).toHaveBeenCalled());

    await user.click(screen.getByLabelText('Custom dates'));

    expect(screen.getByLabelText('Start date')).toBeInTheDocument();
    expect(screen.getByLabelText('End date')).toBeInTheDocument();
  });

  it('does not trigger an API request for invalid custom date ranges', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mockedGetTopClients.mockResolvedValue(sampleResponse);

    render(<TopClientsPage />);

    await waitFor(() => expect(mockedGetTopClients).toHaveBeenCalledTimes(1));

    await user.click(screen.getByLabelText('Custom dates'));
    const callsAfterPresetSwitch = mockedGetTopClients.mock.calls.length;

    const startInput = screen.getByLabelText('Start date');
    const endInput = screen.getByLabelText('End date');

    // Make the range invalid (start after end). Intermediate valid values may
    // trigger fetches, but the final invalid state must not trigger another one.
    await user.clear(startInput);
    await user.type(startInput, '2026-12-10');
    const callsAfterStartChange = mockedGetTopClients.mock.calls.length;
    await user.clear(endInput);
    await user.type(endInput, '2026-12-01');

    expect(screen.getByRole('status')).toHaveTextContent('Start date must be on or before end date.');
    expect(mockedGetTopClients.mock.calls.length).toBe(callsAfterStartChange);
    // Sanity: switching to custom with same dates did not add a request.
    expect(callsAfterPresetSwitch).toBe(1);
  });

  it('displays client names, amounts, and transaction counts on success', async () => {
    mockedGetTopClients.mockResolvedValue(sampleResponse);

    render(<TopClientsPage />);

    expect((await screen.findAllByText('MBAPPE CABLE')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('DINOSAT').length).toBeGreaterThan(0);
    expect(screen.getAllByText('25,745,418').length).toBeGreaterThan(0);
    expect(screen.getAllByText('1,253').length).toBeGreaterThan(0);
    expect(screen.getAllByText('10,687,801').length).toBeGreaterThan(0);
    expect(screen.getAllByText('4,199').length).toBeGreaterThan(0);
  });

  it('shows loading, empty, and error states', async () => {
    let resolveRequest!: (value: typeof sampleResponse) => void;
    mockedGetTopClients.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        }),
    );

    const { rerender } = render(<TopClientsPage />);

    expect(screen.getByText('Loading top clients…')).toBeInTheDocument();

    resolveRequest({ ...sampleResponse, count: 0, data: [] });

    expect(await screen.findByText('No transactions found')).toBeInTheDocument();

    mockedGetTopClients.mockRejectedValueOnce(new Error('Network down'));
    rerender(<TopClientsPage key="error" />);

    expect(await screen.findByText('Could not load top clients')).toBeInTheDocument();
    expect(screen.getByText('Network down')).toBeInTheDocument();
  });

  it('retry triggers another request', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mockedGetTopClients.mockRejectedValueOnce(new Error('Server unavailable'));
    mockedGetTopClients.mockResolvedValueOnce(sampleResponse);

    render(<TopClientsPage />);

    expect(await screen.findByText('Could not load top clients')).toBeInTheDocument();
    expect(mockedGetTopClients).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(mockedGetTopClients).toHaveBeenCalledTimes(2);
    });
    expect((await screen.findAllByText('MBAPPE CABLE')).length).toBeGreaterThan(0);
  });
});
