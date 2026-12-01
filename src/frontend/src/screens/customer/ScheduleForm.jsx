import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { WEEKDAYS, fetchScheduleSlots, createSchedule } from "../../api";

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
    <section style={{ marginTop: 24, borderTop: "1px solid #888", paddingTop: 16 }}>
      <h2>Repeat this order every week</h2>

      <label htmlFor="weekday">Day</label>
      <br />
      <select
        id="weekday"
        value={weekday}
        onChange={(e) => {
          setWeekday(e.target.value);
          setWindowChoice("");
        }}
        style={{ padding: 8, fontSize: 16 }}
      >
        {WEEKDAYS.map((d, i) => (
          <option key={d} value={i}>
            {d}
          </option>
        ))}
      </select>

      <br />
      <label htmlFor="window">Delivery window</label>
      <br />
      <select
        id="window"
        value={windowChoice}
        onChange={(e) => setWindowChoice(e.target.value)}
        style={{ padding: 8, fontSize: 16 }}
      >
        <option value="">Choose a window</option>
        {slots.map((s) => (
          <option key={s.window} value={s.window} disabled={s.spots_left <= 0}>
            {s.window} {s.spots_left <= 0 ? "(full)" : `(${s.spots_left} left)`}
          </option>
        ))}
      </select>

      <p>
        Payment: saved card Visa •••• 4242 (demo, no real card is stored). Charged per delivery.
      </p>

      {error && <p role="alert">{error}</p>}
      {message && (
        <p role="status">
          {message} <Link to="/customer/schedules">View my weekly orders</Link>
        </p>
      )}

      <button onClick={handleSchedule} disabled={saving} style={{ padding: 10, fontSize: 16 }}>
        {saving ? "Scheduling..." : "Schedule weekly order"}
      </button>
    </section>
  );
}
