import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { WEEKDAYS, fetchSchedules, updateSchedule, runScheduledOrders } from "../../api";
import { Alert, Empty, Icon, StatusBadge, toneClass } from "../../components/ui";

import { useAuth } from "../../auth.jsx";

function formatDate(iso) {
  return new Date(iso + "T12:00:00").toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

export default function Schedules() {
  const { user } = useAuth();
  const [schedules, setSchedules] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loaded, setLoaded] = useState(false);

  async function load() {
    try {
      setSchedules(await fetchSchedules(user.id));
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
    <main className="page page-narrow">
      <div className="page-head">
        <div>
          <h1>My weekly orders</h1>
          <p className="lede">Meals you've set to arrive on the same day every week.</p>
        </div>
      </div>

      <div className="demo-bar">
        <p className="small">
          <strong>Demo control.</strong> Pretend the delivery day has arrived, so every active
          weekly order is placed now.
        </p>
        <button onClick={runNow} className="btn btn-dark">
          <Icon name="play" size={16} stroke={2.6} /> Run scheduled orders now (demo)
        </button>
      </div>

      {error && <Alert>{error}</Alert>}
      {notice && <Alert kind="info">{notice}</Alert>}
      {loaded && !error && schedules.length === 0 && (
        <div style={{ marginTop: 24 }}>
          <Empty icon="calendar" title="No weekly orders yet">
            Open a restaurant, add dishes to your bag, then choose "Schedule weekly order".{" "}
            <Link to="/customer">Find a restaurant</Link>
          </Empty>
        </div>
      )}

      <ul className="list-reset stack" style={{ marginTop: 26, gap: 26 }}>
        {schedules.map((s) => (
          <li
            key={s.schedule_id}
            className={`panel plan ${toneClass(s.restaurant_id)}${s.status === "cancelled" ? " cancelled" : ""}`}
          >
            <div className="awning" aria-hidden="true" />
            <div className="plan-body">
              <div className="plan-head">
                <div>
                  <h2>{s.restaurant_name}</h2>
                  <p className="plan-when">
                    Every {WEEKDAYS[s.weekday]}, {s.window}
                  </p>
                </div>
                <StatusBadge status={s.status} />
              </div>

              <div className="plan-meta">
                <span>
                  <Icon name="receipt" size={15} />
                  {s.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}
                </span>
                <span>
                  <Icon name="card" size={15} /> {s.payment_label}
                </span>
              </div>

              {s.status === "active" && (
                <Alert kind="success">
                  Next order goes in on <strong>{formatDate(s.next_date)}</strong>, delivered
                  between {s.window}.
                </Alert>
              )}
              {s.status === "paused" && (
                <Alert kind="warn" role="status">Paused. No orders will be placed until you resume.</Alert>
              )}

              {s.skipped.length > 0 && (
                <p className="muted small" style={{ marginTop: 8 }}>
                  Skipped: {s.skipped.map(formatDate).join(", ")}
                </p>
              )}
              {s.failed.length > 0 && (
                <Alert>
                  Not placed: {s.failed.map((f) => `${formatDate(f.date)} (${f.reason})`).join("; ")}
                </Alert>
              )}
              {s.orders.length > 0 && (
                <p className="small" style={{ marginTop: 8 }}>
                  Orders placed:{" "}
                  {s.orders.map((id) => (
                    <span key={id}>
                      <Link to={`/customer/order/${id}`}>#{id}</Link>{" "}
                    </span>
                  ))}
                </p>
              )}

              {s.status !== "cancelled" && (
                <div className="plan-actions">
                  {s.status === "active" && (
                    <>
                      <button onClick={() => act(s.schedule_id, "skip")} className="btn">
                        <Icon name="skip" size={16} stroke={2.6} /> Skip this week
                      </button>
                      <button onClick={() => act(s.schedule_id, "pause")} className="btn">
                        <Icon name="pause" size={16} stroke={2.6} /> Pause
                      </button>
                    </>
                  )}
                  {s.status === "paused" && (
                    <button onClick={() => act(s.schedule_id, "resume")} className="btn btn-primary">
                      <Icon name="play" size={16} stroke={2.6} /> Resume
                    </button>
                  )}
                  <button
                    onClick={() => act(s.schedule_id, "cancel")}
                    className="btn btn-danger push"
                  >
                    <Icon name="x" size={16} stroke={2.6} /> Cancel
                  </button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
