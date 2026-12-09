import { useEffect, useState } from "react";
import { fetchRestaurantComplaints } from "../../api";
import { useAuth } from "../../auth.jsx";
import { Alert, Empty, Icon, Loading, StatusBadge, formatWhen } from "../../components/ui";

// Read-only: complaints customers filed about this restaurant, and the MukMuk
// team's decision. Customers' names are never shown to the restaurant.
export default function RestaurantComplaints() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const data = await fetchRestaurantComplaints(user.restaurant_id);
        if (!cancelled) {
          setComplaints(data);
          setError("");
        }
      } catch (err) {
        if (!cancelled) setError(err.message || "Could not load complaints.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    const timer = setInterval(load, 5000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [user.restaurant_id]);

  const unresolved = complaints.filter((c) => c.status === "Open" || c.status === "In review").length;

  if (loading) {
    return (
      <main className="page page-narrow">
        <Loading>Loading complaints...</Loading>
      </main>
    );
  }

  return (
    <main className="page page-narrow">
      <div className="page-head">
        <div>
          <h1>Complaints</h1>
          <p className="lede">
            What customers reported about your orders, and what the MukMuk team decided. Customer
            names are kept private.
          </p>
        </div>
      </div>

      {error && <Alert>{error}</Alert>}
      {unresolved > 0 && (
        <Alert kind="warn" role="status">
          {unresolved} {unresolved === 1 ? "complaint is" : "complaints are"} still being reviewed.
        </Alert>
      )}

      {complaints.length === 0 && !error ? (
        <Empty icon="shield" title="No complaints">
          Nobody has reported a problem with your orders.
        </Empty>
      ) : (
        <ul className="list-reset stack" style={{ gap: 20, marginTop: 10 }}>
          {complaints.map((c) => (
            <li key={c.complaint_id} className="panel case" data-status={c.status}>
              <div className="case-head">
                <div>
                  <p className="case-no">Complaint #{c.complaint_id}</p>
                  <p className="muted small">
                    About order #{c.order_id}, {formatWhen(c.created_at)}
                  </p>
                </div>
                <StatusBadge status={c.status} />
              </div>
              <span className="chip">{c.category}</span>
              <blockquote className="case-quote">{c.details}</blockquote>
              {c.admin_note ? (
                <div className="reply">
                  <div className="reply-from">
                    <Icon name="shield" size={16} stroke={2.4} /> MukMuk team's decision
                  </div>
                  <p>{c.admin_note}</p>
                </div>
              ) : (
                <p className="muted small">The MukMuk team hasn't decided on this yet.</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
