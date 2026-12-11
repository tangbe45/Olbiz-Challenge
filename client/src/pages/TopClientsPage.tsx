import { useEffect, useMemo, useRef, useState } from 'react';
import { getTopClients } from '../services/api';
import type { TopClient } from '../types/client';
import {
  getPresetRange,
  isValidDateRange,
  type DateRange,
  type PeriodPreset,
} from '../utils/dateRanges';
import { PeriodSelector } from '../components/PeriodSelector';
import { TopClientsTable } from '../components/TopClientsTable';
import { AppLayout } from '../layouts/AppLayout';

type LoadState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; clients: TopClient[]; count: number; period: DateRange }
  | { status: 'error'; message: string };

const DEFAULT_PRESET: Exclude<PeriodPreset, 'custom'> = 'last_28_days';
const LIMIT = 10;

const formatNumber = (value: number): string => new Intl.NumberFormat('en-US').format(value);

const formatDisplayDate = (isoDate: string): string => {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return isoDate;
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
};

const sameRange = (a: DateRange | null, b: DateRange | null): boolean =>
  a?.startDate === b?.startDate && a?.endDate === b?.endDate;

export function TopClientsPage() {
  const initialRange = getPresetRange(DEFAULT_PRESET);
  const [preset, setPreset] = useState<PeriodPreset>(DEFAULT_PRESET);
  const [customStartDate, setCustomStartDate] = useState(initialRange.startDate);
  const [customEndDate, setCustomEndDate] = useState(initialRange.endDate);
  const [state, setState] = useState<LoadState>({ status: 'idle' });
  const [refreshToken, setRefreshToken] = useState(0);
  const lastRequestedRangeRef = useRef<DateRange | null>(null);
  const requestIdRef = useRef(0);

  const activeRange = useMemo<DateRange | null>(() => {
    if (preset !== 'custom') {
      return getPresetRange(preset);
    }
    if (!customStartDate || !customEndDate) return null;
    if (!isValidDateRange(customStartDate, customEndDate)) return null;
    return { startDate: customStartDate, endDate: customEndDate };
  }, [preset, customStartDate, customEndDate]);

  const customRangeError = useMemo(() => {
    if (preset !== 'custom') return null;
    if (!customStartDate || !customEndDate) {
      return 'Select both a start date and an end date to load results.';
    }
    if (!isValidDateRange(customStartDate, customEndDate)) {
      return 'Start date must be on or before end date.';
    }
    return null;
  }, [preset, customStartDate, customEndDate]);

  useEffect(() => {
    if (!activeRange) return;

    // Avoid unnecessary API requests when the selected dates have not changed.
    if (refreshToken === 0 && sameRange(lastRequestedRangeRef.current, activeRange)) {
      return;
    }

    const requestId = ++requestIdRef.current;
    lastRequestedRangeRef.current = activeRange;
    setState({ status: 'loading' });

    void (async () => {
      try {
        const response = await getTopClients(activeRange.startDate, activeRange.endDate, LIMIT);
        if (requestId !== requestIdRef.current) return;
        setState({
          status: 'success',
          clients: response.data,
          count: response.count,
          period: response.period,
        });
      } catch (error) {
        if (requestId !== requestIdRef.current) return;
        const message = error instanceof Error ? error.message : 'Unable to load top clients.';
        setState({ status: 'error', message });
      }
    })();
  }, [activeRange, refreshToken]);

  const handlePresetChange = (nextPreset: PeriodPreset) => {
    if (nextPreset === preset) return;

    if (nextPreset === 'custom') {
      const currentRange = preset !== 'custom' ? getPresetRange(preset) : activeRange;
      if (currentRange) {
        setCustomStartDate(currentRange.startDate);
        setCustomEndDate(currentRange.endDate);
      }
    }

    setPreset(nextPreset);
  };

  const handleRetry = () => {
    if (!activeRange) return;
    setRefreshToken((value) => value + 1);
  };

  const displayedPeriod = state.status === 'success' ? state.period : activeRange;
  const displayedTotalAmount =
    state.status === 'success'
      ? state.clients.reduce((sum, client) => sum + client.totalAmount, 0)
      : 0;

  return (
    <AppLayout>
      <div className="page">
        <section className="page-header">
          <p className="eyebrow">Client insights</p>
          <h1 className="page-title">Top Clients</h1>
          <p className="page-description">
            Clients ranked by successful transaction amount for the selected period.
          </p>
        </section>

        <section className="panel">
          <div className="panel__header panel__header--row">
            <div>
              <h2 className="panel__title">Reporting period</h2>
              <p className="panel__subtitle">Choose a preset or set custom calendar dates.</p>
            </div>
          </div>

          <PeriodSelector
            preset={preset}
            startDate={customStartDate}
            endDate={customEndDate}
            onPresetChange={handlePresetChange}
            onStartDateChange={setCustomStartDate}
            onEndDateChange={setCustomEndDate}
          />

          {customRangeError && (
            <p className="inline-notice inline-notice--warning" role="status">
              {customRangeError}
            </p>
          )}
        </section>

        <section className="summary-grid" aria-label="Summary">
          <div className="summary-card">
            <p className="summary-card__label">Selected reporting period</p>
            <p className="summary-card__value summary-card__value--small">
              {displayedPeriod
                ? `${formatDisplayDate(displayedPeriod.startDate)} – ${formatDisplayDate(displayedPeriod.endDate)}`
                : '—'}
            </p>
            {displayedPeriod && (
              <p className="summary-card__meta">
                {displayedPeriod.startDate} to {displayedPeriod.endDate}
              </p>
            )}
          </div>
          <div className="summary-card">
            <p className="summary-card__label">Clients returned</p>
            <p className="summary-card__value">{state.status === 'success' ? state.count : '—'}</p>
            <p className="summary-card__meta">Top {LIMIT} by amount</p>
          </div>
          <div className="summary-card">
            <p className="summary-card__label">Combined amount (displayed clients)</p>
            <p className="summary-card__value">
              {state.status === 'success' ? formatNumber(displayedTotalAmount) : '—'}
            </p>
            <p className="summary-card__meta">Total for the clients shown, not the full dataset</p>
          </div>
        </section>

        <section className="panel">
          <div className="panel__header panel__header--row">
            <div>
              <h2 className="panel__title">Client ranking</h2>
              <p className="panel__subtitle">
                Ranked by total successful transaction amount (highest first).
              </p>
            </div>
          </div>

          {state.status === 'loading' && (
            <div className="state-block" role="status" aria-live="polite">
              <div className="spinner" aria-hidden="true" />
              <p className="state-block__title">Loading top clients…</p>
              <p className="state-block__text">Fetching results for the selected period.</p>
            </div>
          )}

          {state.status === 'error' && (
            <div className="state-block state-block--error" role="alert">
              <p className="state-block__title">Could not load top clients</p>
              <p className="state-block__text">{state.message}</p>
              <button type="button" className="button" onClick={handleRetry}>
                Retry
              </button>
            </div>
          )}

          {state.status === 'success' && state.clients.length === 0 && (
            <div className="state-block">
              <p className="state-block__title">No transactions found</p>
              <p className="state-block__text">
                There are no successful transactions for the selected period. Try a different date range.
              </p>
            </div>
          )}

          {state.status === 'success' && state.clients.length > 0 && (
            <TopClientsTable clients={state.clients} />
          )}
        </section>
      </div>
    </AppLayout>
  );
}
