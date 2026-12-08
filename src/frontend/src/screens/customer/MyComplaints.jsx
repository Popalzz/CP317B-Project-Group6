import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { fetchMyComplaints } from "../../api";
import { useAuth } from "../../auth.jsx";
import { Alert, Empty, Icon, Loading, StatusBadge, formatWhen } from "../../components/ui";

// The customer's own complaints, with the MukMuk team's reply when there is one.
export default function MyComplaints() {
  const { user } = useAuth();
  const location = useLocation();
  const justFiled = location.state?.filed;

  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const data = await fetchMyComplaints(user.id);
        if (!cancelled) {
          setComplaints(data);
          setError("");
        }
      } catch (err) {
        if (!cancelled) setError(err.message || "Could not load your complaints.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    const timer = setInterval(load, 5000); // pick up replies from the admin team
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [user.id]);

  return (
    <main className="page page-narrow">
      <div className="page-head">
        <div>
          <h1>My complaints</h1>
          <p className="lede">
            Problems you've reported about a restaurant. To report a new one, open the order and
            choose "Report a problem".
          </p>
        </div>
      </div>

      {justFiled && (
        <Alert kind="success">
          Report #{justFiled} sent. We'll review it and reply on this page.
        </Alert>
      )}
      {error && <Alert>{error}</Alert>}
      {loading && <Loading>Loading your complaints...</Loading>}

      {!loading && !error && complaints.length === 0 && (
        <Empty icon="flag" title="No complaints">
          If something goes wrong with an order, report it from the order page.
        </Empty>
      )}

      <ul className="list-reset stack" style={{ gap: 22, marginTop: 10 }}>
        {complaints.map((c) => (
          <li key={c.complaint_id} className={`panel case${c.complaint_id === justFiled ? " fresh" : ""}`}>
            <div className="case-head">
              <div>
                <h2 className="case-title">{c.restaurant_name}</h2>
                <p className="muted small">
                  Report #{c.complaint_id} about{" "}
                  <Link to={`/customer/order/${c.order_id}`}>order #{c.order_id}</Link>, sent{" "}
                  {formatWhen(c.created_at)}
                </p>
              </div>
              <StatusBadge status={c.status} />
            </div>

            <span className="chip">{c.category}</span>
            <blockquote className="case-quote">{c.details}</blockquote>

            {c.admin_note ? (
              <div className="reply">
                <div className="reply-from">
                  <Icon name="shield" size={16} stroke={2.4} /> Reply from the MukMuk team
                </div>
                <p>{c.admin_note}</p>
              </div>
            ) : (
              <p className="muted small">
                {c.status === "In review"
                  ? "The MukMuk team is looking into this."
                  : "Waiting for the MukMuk team to review."}
              </p>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
