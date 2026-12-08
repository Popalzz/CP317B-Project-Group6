import { useCallback, useEffect, useState } from "react";
import { fetchAllComplaints, fetchComplaintSummary, updateComplaint } from "../../api";
import { Alert, Empty, Icon, Loading, StatusBadge, formatWhen } from "../../components/ui";

const FILTERS = ["Open", "In review", "Resolved", "Dismissed", "All"];
const CLOSED = ["Resolved", "Dismissed"];

// Group 6 admin: review complaints customers have filed about restaurants.
export default function AdminComplaints() {
  const [complaints, setComplaints] = useState([]);
  const [summary, setSummary] = useState([]);
  const [filter, setFilter] = useState("Open");
  const [restaurantFilter, setRestaurantFilter] = useState(null);
  const [notes, setNotes] = useState({}); // draft note per complaint, kept across refreshes
  const [cardErrors, setCardErrors] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [list, sum] = await Promise.all([fetchAllComplaints(), fetchComplaintSummary()]);
      setComplaints(list);
      setSummary(sum);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load complaints.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000); // new complaints appear without a refresh
    return () => clearInterval(timer);
  }, [load]);

  async function act(complaint, action) {
    const id = complaint.complaint_id;
    setBusyId(id);
    setCardErrors((e) => ({ ...e, [id]: "" }));
    try {
      await updateComplaint(id, action, notes[id] || "");
      if (action === "resolve" || action === "dismiss") {
        setNotes((n) => ({ ...n, [id]: "" }));
      }
      await load();
    } catch (err) {
      setCardErrors((e) => ({ ...e, [id]: err.message }));
    } finally {
      setBusyId(null);
    }
  }

  const count = (status) => complaints.filter((c) => c.status === status).length;
  const visible = complaints.filter(
    (c) =>
      (filter === "All" || c.status === filter) &&
      (restaurantFilter === null || c.restaurant_id === restaurantFilter)
  );
  const restaurantName = summary.find((r) => r.restaurant_id === restaurantFilter)?.restaurant_name;

  if (loading) {
    return (
      <main className="page">
        <Loading>Loading complaints...</Loading>
      </main>
    );
  }

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Complaints</h1>
          <p className="lede">
            Reports customers have filed about restaurants. Review each one and reply to the
            customer when you resolve or dismiss it.
          </p>
        </div>
        <span className="live">Live</span>
      </div>

      {error && <Alert>{error}</Alert>}

      <div className="filter-tabs" role="group" aria-label="Show complaints">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            className={`filter-tab${filter === f ? " on" : ""}`}
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            <span className="n">{f === "All" ? complaints.length : count(f)}</span>
            {f}
          </button>
        ))}
      </div>

      <div className="admin-layout">
        <section aria-label="Complaints">
          {restaurantFilter !== null && (
            <div className="filter-note">
              Showing only <strong>{restaurantName}</strong>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRestaurantFilter(null)}>
                Show all restaurants
              </button>
            </div>
          )}

          {visible.length === 0 ? (
            <Empty icon="shield" title={complaints.length === 0 ? "No complaints yet" : "Nothing here"}>
              {complaints.length === 0
                ? "When a customer reports a problem with an order, it will show up here."
                : `No ${filter === "All" ? "" : filter.toLowerCase() + " "}complaints match this view.`}
            </Empty>
          ) : (
            <ul className="list-reset stack" style={{ gap: 22 }}>
              {visible.map((c) => {
                const id = c.complaint_id;
                const closed = CLOSED.includes(c.status);
                const busy = busyId === id;

                return (
                  <li key={id} className="panel case" data-status={c.status}>
                    <div className="case-head">
                      <div>
                        <p className="case-no">Complaint #{id}</p>
                        <h2 className="case-title">{c.restaurant_name}</h2>
                        <p className="muted small">
                          From {c.customer_name} about order #{c.order_id}, {formatWhen(c.created_at)}
                        </p>
                      </div>
                      <StatusBadge status={c.status} />
                    </div>

                    <span className="chip">{c.category}</span>
                    <blockquote className="case-quote">{c.details}</blockquote>

                    {c.history.length > 1 && (
                      <ol className="list-reset case-history" aria-label="History">
                        {c.history.map((h, i) => (
                          <li key={i}>
                            <strong>{h.status}</strong> {formatWhen(h.at)}
                            {h.note && <span className="muted">: "{h.note}"</span>}
                          </li>
                        ))}
                      </ol>
                    )}

                    {closed ? (
                      <div className="case-actions">
                        {c.admin_note && (
                          <div className="reply" style={{ flex: "1 1 100%" }}>
                            <div className="reply-from">
                              <Icon name="shield" size={16} stroke={2.4} /> Your reply to the customer
                            </div>
                            <p>{c.admin_note}</p>
                          </div>
                        )}
                        <button className="btn btn-sm" onClick={() => act(c, "reopen")} disabled={busy}>
                          Reopen
                        </button>
                      </div>
                    ) : (
                      <div className="case-respond">
                        <div className="field">
                          <label htmlFor={`note-${id}`}>Note to the customer</label>
                          <textarea
                            id={`note-${id}`}
                            className="input textarea"
                            rows={3}
                            maxLength={1000}
                            value={notes[id] || ""}
                            onChange={(e) => setNotes((n) => ({ ...n, [id]: e.target.value }))}
                            placeholder="Needed to resolve or dismiss. The customer sees this."
                          />
                        </div>
                        {cardErrors[id] && <Alert>{cardErrors[id]}</Alert>}
                        <div className="case-actions">
                          {c.status === "Open" && (
                            <button className="btn" onClick={() => act(c, "start_review")} disabled={busy}>
                              <Icon name="search" size={16} stroke={2.6} /> Start review
                            </button>
                          )}
                          <button className="btn btn-primary" onClick={() => act(c, "resolve")} disabled={busy}>
                            <Icon name="check" size={16} stroke={2.8} /> Resolve
                          </button>
                          <button className="btn btn-danger" onClick={() => act(c, "dismiss")} disabled={busy}>
                            <Icon name="x" size={16} stroke={2.6} /> Dismiss
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="panel by-restaurant" aria-labelledby="by-restaurant-heading">
          <h2 id="by-restaurant-heading">By restaurant</h2>
          {summary.length === 0 ? (
            <p className="muted small">No restaurants have complaints.</p>
          ) : (
            <>
              <p className="muted small">Most unresolved first. Choose one to see only its complaints.</p>
              <ul className="list-reset">
                {summary.map((r) => (
                  <li key={r.restaurant_id}>
                    <button
                      type="button"
                      className={`rest-row${restaurantFilter === r.restaurant_id ? " on" : ""}`}
                      aria-pressed={restaurantFilter === r.restaurant_id}
                      onClick={() => {
                        setRestaurantFilter(restaurantFilter === r.restaurant_id ? null : r.restaurant_id);
                        setFilter("All");
                      }}
                    >
                      <span className="rest-name">{r.restaurant_name}</span>
                      <span className="rest-counts">
                        <span className={`pill${r.unresolved > 0 ? " hot" : ""}`}>
                          {r.unresolved} unresolved
                        </span>
                        <span className="muted small">{r.total} total</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>
    </main>
  );
}
