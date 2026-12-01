import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { WEEKDAYS, fetchSchedules, updateSchedule, runScheduledOrders } from "../../api";

const CUSTOMER_ID = 1; // demo value until login exists

function formatDate(iso) {
  return new Date(iso + "T12:00:00").toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

export default function Schedules() {
  const [schedules, setSchedules] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loaded, setLoaded] = useState(false);

  async function load() {
    try {
      setSchedules(await fetchSchedules(CUSTOMER_ID));
      setError("");
    } catch (err) {
      setError(err.message || "Could not load schedules.");
    } finally {
      setLoaded(true);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function act(id, action) {
    try {
      await updateSchedule(id, action);
      setNotice("");
      await load();
    } catch (err) {
      setError(err.message || "Could not update the schedule.");
    }
  }

  async function runNow() {
    try {
      const result = await runScheduledOrders();
      const placed = result.created.length;
      const failed = result.failed.length;
      setNotice(
        placed + failed === 0
          ? "No active schedules to run."
          : `Placed ${placed} scheduled order(s).` +
              (failed ? ` ${failed} could not be placed (an item is unavailable or the address is out of range).` : "")
      );
      await load();
    } catch (err) {
      setError(err.message || "Could not run scheduled orders.");
    }
  }

  return (
    <main style={{ maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <Link to="/customer">← Back to restaurants</Link>
      <h1>My Weekly Orders</h1>

      <button onClick={runNow} style={{ padding: 8, fontSize: 16 }}>
        Run scheduled orders now (demo)
      </button>
      <p>
        <small>Demo control: simulates the delivery day arriving so scheduled orders are placed.</small>
      </p>

      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {loaded && !error && schedules.length === 0 && <p>You have no weekly orders yet.</p>}

      <ul style={{ listStyle: "none", padding: 0 }}>
        {schedules.map((s) => (
          <li
            key={s.schedule_id}
            style={{ border: "1px solid #888", borderRadius: 8, padding: 12, marginTop: 12 }}
          >
            <strong>
              {s.restaurant_name}: every {WEEKDAYS[s.weekday]}, {s.window}
            </strong>
            <div>{s.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</div>
            <div>Payment: {s.payment_label}</div>
            <div>
              Status:{" "}
              {s.status === "active" ? "Active" : s.status === "paused" ? "Paused" : "Cancelled"}
            </div>

            {s.status === "active" && (
              <div role="status">
                Reminder: your next order will be placed on {formatDate(s.next_date)}, delivered
                between {s.window}.
              </div>
            )}
            {s.status === "paused" && <div>No orders will be placed while paused.</div>}

            {s.skipped.length > 0 && <div>Skipped: {s.skipped.map(formatDate).join(", ")}</div>}
            {s.failed.length > 0 && (
              <div role="alert">
                Not placed: {s.failed.map((f) => `${formatDate(f.date)} (${f.reason})`).join("; ")}
              </div>
            )}
            {s.orders.length > 0 && (
              <div>
                Orders placed:{" "}
                {s.orders.map((id) => (
                  <span key={id}>
                    <Link to={`/customer/order/${id}`}>#{id}</Link>{" "}
                  </span>
                ))}
              </div>
            )}

            {s.status !== "cancelled" && (
              <div style={{ marginTop: 8 }}>
                {s.status === "active" && (
                  <>
                    <button
                      onClick={() => act(s.schedule_id, "skip")}
                      style={{ padding: 8, fontSize: 16 }}
                    >
                      Skip this week
                    </button>{" "}
                    <button
                      onClick={() => act(s.schedule_id, "pause")}
                      style={{ padding: 8, fontSize: 16 }}
                    >
                      Pause
                    </button>{" "}
                  </>
                )}
                {s.status === "paused" && (
                  <>
                    <button
                      onClick={() => act(s.schedule_id, "resume")}
                      style={{ padding: 8, fontSize: 16 }}
                    >
                      Resume
                    </button>{" "}
                  </>
                )}
                <button
                  onClick={() => act(s.schedule_id, "cancel")}
                  style={{ padding: 8, fontSize: 16 }}
                >
                  Cancel
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}