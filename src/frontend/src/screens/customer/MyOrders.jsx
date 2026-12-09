import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchCustomerOrders } from "../../api";
import { useAuth } from "../../auth.jsx";
import { Alert, Empty, Icon, Loading, StatusBadge, formatDay, money, prettyWindow, toneClass } from "../../components/ui";
import CancelBooking from "./CancelBooking";

const REFRESH_MS = 5000;
const IN_PROGRESS = ["Pending", "Accepted", "Preparing", "Ready", "On the way"];

// Every order the signed-in customer has placed: booked ahead, on the go, and past.
export default function MyOrders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const data = await fetchCustomerOrders(user.id);
        if (!cancelled) {
          setOrders(data.orders);
          setError("");
        }
      } catch (err) {
        if (!cancelled) setError(err.message || "Could not load your orders.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    const timer = setInterval(load, REFRESH_MS); // statuses keep moving
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [user.id]);

  function handleCancelled(updated) {
    setOrders((list) => list.map((o) => (o.order_id === updated.order_id ? { ...o, ...updated, items: o.items } : o)));
    setNotice(`Order #${updated.order_id} was cancelled. You won't be charged.`);
  }

  const upcoming = orders
    .filter((o) => o.status === "Scheduled")
    .sort((a, b) =>
      `${a.scheduled_for.date} ${a.scheduled_for.window}`.localeCompare(
        `${b.scheduled_for.date} ${b.scheduled_for.window}`
      )
    );
  const active = orders.filter((o) => IN_PROGRESS.includes(o.status));
  const past = orders.filter((o) => o.status === "Delivered" || o.status === "Cancelled");
  const saved = orders
    .filter((o) => o.status !== "Cancelled")
    .reduce((sum, o) => sum + (o.discount || 0), 0);

  if (loading) {
    return (
      <main className="page page-narrow">
        <Loading>Loading your orders...</Loading>
      </main>
    );
  }

  return (
    <main className="page page-narrow">
      <div className="page-head">
        <div>
          <h1>My orders</h1>
          <p className="lede">Orders you've booked ahead, orders on their way, and everything before.</p>
        </div>
        {saved > 0 && (
          <div className="saved-total" aria-label={`Saved ${money(saved)} by booking ahead`}>
            <span className="n">{money(saved)}</span>
            saved by booking ahead
          </div>
        )}
      </div>

      {error && <Alert>{error}</Alert>}
      {notice && <Alert kind="success">{notice}</Alert>}

      {orders.length === 0 && !error ? (
        <Empty icon="receipt" title="No orders yet">
          Pick a restaurant to place your first order. <Link to="/customer">Find a restaurant</Link>
        </Empty>
      ) : (
        <>
          <OrderSection
            title="Booked ahead"
            orders={upcoming}
            empty="Nothing booked. Schedule an order a few days ahead to save up to 15%."
            render={(o) => (
              <>
                <p className="booked-for">
                  {formatDay(o.scheduled_for.date, { weekday: "long", month: "short", day: "numeric" })}
                  <span>{prettyWindow(o.scheduled_for.window)}</span>
                </p>
                <CancelBooking order={o} customerId={user.id} onCancelled={handleCancelled} />
              </>
            )}
          />
          <OrderSection
            title="On the go"
            orders={active}
            empty="No orders being prepared or delivered right now."
          />
          <OrderSection title="Past orders" orders={past} empty="Delivered and cancelled orders will show here." />
        </>
      )}
    </main>
  );
}

function OrderSection({ title, orders, empty, render }) {
  return (
    <section aria-label={title}>
      <div className="section-title">
        <h2>{title}</h2>
        <span className="count">{orders.length}</span>
      </div>
      {orders.length === 0 ? (
        <p className="muted section-empty">{empty}</p>
      ) : (
        <ul className="list-reset stack" style={{ gap: 18 }}>
          {orders.map((o) => (
            <li key={o.order_id} className={`panel my-order ${toneClass(o.restaurant_id)}`} data-status={o.status}>
              <div className="my-order-head">
                <div>
                  <h3 className="my-order-title">{o.restaurant_name}</h3>
                  <p className="muted small">
                    Order #{o.order_id}: {o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                  </p>
                </div>
                <StatusBadge status={o.status} />
              </div>

              {render && render(o)}

              <div className="my-order-foot">
                <span>
                  <span className={`price${o.status === "Cancelled" ? " struck" : ""}`}>{money(o.total)}</span>
                  {o.discount > 0 && o.status !== "Cancelled" && (
                    <span className="saved-chip">
                      {o.discount_percent}% off, saved {money(o.discount)}
                    </span>
                  )}
                </span>
                {o.status !== "Cancelled" && (
                  <Link to={`/customer/order/${o.order_id}`} className="track-link">
                    {o.status === "Delivered" || o.status === "Scheduled" ? "View order" : "Track order"}
                    <Icon name="arrowRight" size={15} stroke={2.6} />
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
