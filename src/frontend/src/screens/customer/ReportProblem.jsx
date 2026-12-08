import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { createComplaint, fetchComplaintCategories, fetchMenu, fetchOrder } from "../../api";
import { useAuth } from "../../auth.jsx";
import { Alert, Icon, Loading } from "../../components/ui";

const MIN = 10;
const MAX = 1000;

// Customer files a complaint about the restaurant for one of their orders.
// The backend takes the restaurant from the order, so it can't be wrong.
export default function ReportProblem() {
  const { orderId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [restaurantName, setRestaurantName] = useState("");
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState("");
  const [details, setDetails] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [o, cats] = await Promise.all([fetchOrder(orderId), fetchComplaintCategories()]);
        if (cancelled) return;
        setOrder(o);
        setCategories(cats);
        const menu = await fetchMenu(o.restaurant_id).catch(() => null);
        if (!cancelled) setRestaurantName(menu?.restaurant?.name || `Restaurant #${o.restaurant_id}`);
      } catch (err) {
        if (!cancelled) setError(err.message || "Could not load this order.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  const length = details.trim().length;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!category) {
      setError("Choose what the problem was about.");
      return;
    }
    if (length < MIN) {
      setError(`Tell us a little more: at least ${MIN} characters.`);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const complaint = await createComplaint({
        customer_id: user.id,
        order_id: Number(orderId),
        category,
        details,
      });
      navigate("/customer/complaints", { state: { filed: complaint.complaint_id } });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="page page-narrow">
        <Loading>Loading your order...</Loading>
      </main>
    );
  }

  return (
    <main className="page page-narrow">
      <Link to={`/customer/order/${orderId}`} className="back-link">
        <Icon name="arrowLeft" size={16} stroke={2.6} /> Back to order #{orderId}
      </Link>

      <div className="page-head">
        <div>
          <h1>Report a problem</h1>
          {order && (
            <p className="lede">
              About order #{order.order_id} from <strong>{restaurantName}</strong>. The MukMuk team
              reads every report and will reply here.
            </p>
          )}
        </div>
      </div>

      {!order ? (
        <Alert>{error || "We couldn't find that order."}</Alert>
      ) : (
        <form className="panel stack complaint-form" onSubmit={handleSubmit} noValidate>
          <fieldset className="choice-group">
            <legend>What went wrong?</legend>
            <div className="choices">
              {categories.map((c) => (
                <label key={c} className={`choice${category === c ? " picked" : ""}`}>
                  <input
                    type="radio"
                    name="category"
                    value={c}
                    checked={category === c}
                    onChange={() => {
                      setCategory(c);
                      setError("");
                    }}
                  />
                  {c}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="details">What happened?</label>
            <textarea
              id="details"
              className="input textarea"
              rows={6}
              maxLength={MAX}
              value={details}
              onChange={(e) => {
                setDetails(e.target.value);
                setError("");
              }}
              placeholder="For example: the order was missing the garlic bread, and the pizza arrived cold."
              aria-describedby="details-count"
            />
            <span id="details-count" className="muted small">
              {length < MIN ? `At least ${MIN} characters (${length} so far)` : `${details.length} / ${MAX}`}
            </span>
          </div>

          {error && <Alert>{error}</Alert>}

          <div className="form-actions">
            <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
              {saving ? "Sending..." : "Send report"}
            </button>
            <Link to={`/customer/order/${orderId}`} className="btn btn-ghost">
              Cancel
            </Link>
          </div>
        </form>
      )}
    </main>
  );
}
