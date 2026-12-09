import { useEffect, useState } from "react";
import { fetchScheduleAheadOptions } from "../../api";
import { Alert, formatDay, prettyWindow } from "../../components/ui";

// "As soon as possible" or "Schedule ahead": booking for a later day is
// cheaper, and the further ahead the bigger the discount. The discount shown
// here is only a preview: the server works out the real one.
export default function DeliveryTimePicker({ restaurantId, value, onChange }) {
  const [options, setOptions] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetchScheduleAheadOptions(restaurantId)
      .then((data) => !cancelled && setOptions(data))
      .catch((err) => !cancelled && setError(err.message || "Could not load delivery days."));
    return () => {
      cancelled = true;
    };
  }, [restaurantId]);

  const mode = value ? "later" : "asap";
  const days = options?.days || [];
  const selectedDay = days.find((d) => d.date === value?.date);
  const bestPercent = Math.max(0, ...(options?.tiers || []).map((t) => t.percent));

  function pickMode(next) {
    if (next === "asap") onChange(null);
    else if (!value && days.length) pickDay(days[days.length > 2 ? 2 : 0]);
  }

  function pickDay(d) {
    // Keep the same window if it's free on the new day, otherwise the first free one
    const keep = d.windows.find((w) => w.window === value?.window && w.spots_left > 0);
    const first = d.windows.find((w) => w.spots_left > 0);
    onChange({
      date: d.date,
      window: (keep || first)?.window || "",
      days_ahead: d.days_ahead,
      discount_percent: d.discount_percent,
    });
  }

  return (
    <div className="when">
      <fieldset className="choice-group">
        <legend>When should it arrive?</legend>
        <div className="when-toggle">
          <label className={`choice${mode === "asap" ? " picked" : ""}`}>
            <input type="radio" name="when" checked={mode === "asap"} onChange={() => pickMode("asap")} />
            As soon as possible
          </label>
          <label className={`choice${mode === "later" ? " picked" : ""}`}>
            <input
              type="radio"
              name="when"
              checked={mode === "later"}
              onChange={() => pickMode("later")}
              disabled={!days.length}
            />
            Schedule ahead
          </label>
        </div>
      </fieldset>

      {error && <Alert>{error}</Alert>}

      {mode === "asap" && bestPercent > 0 && (
        <p className="save-hint">
          Order a few days ahead and save up to <strong>{bestPercent}%</strong>.
        </p>
      )}

      {mode === "later" && (
        <div className="stack" style={{ gap: 12, marginTop: 12 }}>
          <fieldset className="choice-group">
            <legend>Day</legend>
            <div className="day-grid">
              {days.map((d) => (
                <label key={d.date} className={`day${d.date === value?.date ? " picked" : ""}`}>
                  <input
                    type="radio"
                    name="day"
                    className="sr-only"
                    checked={d.date === value?.date}
                    onChange={() => pickDay(d)}
                  />
                  <span className="dow">{formatDay(d.date, { weekday: "short" })}</span>
                  <span className="dom">{formatDay(d.date, { day: "numeric" })}</span>
                  <span className={`off${d.discount_percent >= 15 ? " big" : ""}`}>
                    {d.discount_percent}% off
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {selectedDay && (
            <div className="field">
              <label htmlFor="ahead-window">Delivery window on {formatDay(selectedDay.date)}</label>
              <select
                id="ahead-window"
                className="select"
                value={value.window}
                onChange={(e) => onChange({ ...value, window: e.target.value })}
              >
                {selectedDay.windows.map((w) => (
                  <option key={w.window} value={w.window} disabled={w.spots_left <= 0}>
                    {prettyWindow(w.window)} {w.spots_left <= 0 ? "(full)" : `(${w.spots_left} left)`}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
