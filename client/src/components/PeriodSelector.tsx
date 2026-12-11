import type { PeriodPreset } from '../utils/dateRanges';
import { getPeriodLabel } from '../utils/dateRanges';

type PeriodSelectorProps = {
  preset: PeriodPreset;
  startDate: string;
  endDate: string;
  onPresetChange: (preset: PeriodPreset) => void;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  minDate?: string;
  maxDate?: string;
};

const PRESETS: PeriodPreset[] = ['today', 'yesterday', 'last_week', 'last_28_days', 'custom'];

export function PeriodSelector({
  preset,
  startDate,
  endDate,
  onPresetChange,
  onStartDateChange,
  onEndDateChange,
}: PeriodSelectorProps) {
  return (
    <div className="period-selector">
      <div className="period-selector__group">
        <span className="field-label" id="period-label">
          Period
        </span>
        <div className="period-selector__options" role="radiogroup" aria-labelledby="period-label">
          {PRESETS.map((option) => (
            <label
              key={option}
              className={`period-option ${preset === option ? 'period-option--active' : ''}`}
            >
              <input
                type="radio"
                name="period"
                value={option}
                checked={preset === option}
                onChange={() => onPresetChange(option)}
                className="period-option__input"
              />
              <span>{getPeriodLabel(option)}</span>
            </label>
          ))}
        </div>
      </div>

      {preset === 'custom' && (
        <div className="period-selector__dates">
          <div className="field">
            <label className="field-label" htmlFor="start-date">
              Start date
            </label>
            <input
              id="start-date"
              className="date-input"
              type="date"
              value={startDate}
              onChange={(event) => onStartDateChange(event.target.value)}
              max={endDate || undefined}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="end-date">
              End date
            </label>
            <input
              id="end-date"
              className="date-input"
              type="date"
              value={endDate}
              onChange={(event) => onEndDateChange(event.target.value)}
              min={startDate || undefined}
            />
          </div>
        </div>
      )}
    </div>
  );
}
