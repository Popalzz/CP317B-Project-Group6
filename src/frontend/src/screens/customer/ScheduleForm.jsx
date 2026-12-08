import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { WEEKDAYS, fetchScheduleSlots, createSchedule } from "../../api";
import { Alert, Icon } from "../../components/ui";

export default function ScheduleForm({
  restaurantId,
  restaurantName,
  lines,
  deliveryLocation,
  customerId,
}) {
  const [weekday, setWeekday] = useState("4"); // Friday
  const [slots, setSlots] = useState([]);
  const [windowChoice, setWindowChoice] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchScheduleSlots(restaurantId, weekday)
      .then((data) => {
        if (!cancelled) setSlots(data);
      })
      .catch(() => {
        if (!cancelled) setSlots([]);
      });
    return () => {
      cancelled = true;
    };
  }, [restaurantId, weekday, refresh]);

  async function handleSchedule() {
    setError("");
    setMessage("");
    if (!windowChoice) {
      setError("Please choose a delivery window.");
      return;
    }
    setSaving(true);
    try {
      await createSchedule({
        customer_id: customerId,
        restaurant_id: restaurantId,
        restaurant_name: restaurantName,
        items: lines,
        delivery_location: deliveryLocation,
        weekday: Number(weekday),
        window: windowChoice,
        payment_label: "Visa •••• 4242 (demo)",
      });
      setMessage(`Scheduled: every ${WEEKDAYS[Number(weekday)]}, ${windowChoice}.`);
      setWindowChoice("");
    } catch (err) {
      setError(err.message || "Could not create the schedule.");
    } finally {
      setSaving(false);
      setRefresh((n) => n + 1);
    }
  }

  return (
    <section className="schedule-box">
      <h3>
        <Icon name="repeat" size={18} stroke={2.6} /> Get this every week
      </h3>
      <p className="muted small">We'll place this same order on your chosen day, every week.</p>

      <div className="stack">
        <div className="field">
          <label htmlFor="weekday">Day</label>
          <select
            id="weekday"
            className="select"
            value={weekday}
            onChange={(e) => {
              setWeekday(e.target.value);
              setWindowChoice("");
            }}
          >
            {WEEKDAYS.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="window">Delivery window</label>
          <select
            id="window"
            className="select"
            value={windowChoice}
            onChange={(e) => setWindowChoice(e.target.value)}
          >
            <option value="">Choose a window</option>
            {slots.map((s) => (
              <option key={s.window} value={s.window} disabled={s.spots_left <= 0}>
                {s.window} {s.spots_left <= 0 ? "(full)" : `(${s.spots_left} left)`}
              </option>
            ))}
          </select>
        </div>

        <div className="pay-chip">
          <Icon name="card" size={18} />
          <span>
            Saved card Visa •••• 4242 (demo, no real card is stored). Charged per delivery.
          </span>
        </div>
      </div>

      {error && <Alert>{error}</Alert>}
      {message && (
        <Alert kind="success">
          {message} <Link to="/customer/schedules">View my weekly orders</Link>
        </Alert>
      )}

      <button
        className="btn btn-dark btn-block"
        onClick={handleSchedule}
        disabled={saving}
        style={{ marginTop: 14 }}
      >
        {saving ? "Scheduling..." : "Schedule weekly order"}
      </button>
    </section>
  );
}
