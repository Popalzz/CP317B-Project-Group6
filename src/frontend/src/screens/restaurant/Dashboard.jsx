import { useEffect, useState } from "react";
import {
  fetchRestaurantOrders,
  updateOrderStatus,
} from "../../api";
import { useAuth } from "../../auth.jsx";
import { Alert, Empty, Icon, Loading, StatusBadge, money } from "../../components/ui";

const REFRESH_MS = 3000;

export default function Dashboard() {
  // Restaurant accounts are tied to one restaurant, so the dashboard always
  // shows the signed-in owner's own orders.
  const { user } = useAuth();
  const restaurantId = user.restaurant_id;

  const [orders, setOrders] = useState([]);
  const [restaurant, setRestaurant] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Load orders for the chosen restaurant, then refresh every few seconds
  // so new orders show up without a manual reload.
  useEffect(() => {
    let cancelled = false;
    setOrders([]);

    async function refresh() {
      try {
        const data = await fetchRestaurantOrders(restaurantId);
        if (cancelled) return;
        setRestaurant(data.restaurant);
        setOrders(data.orders);
        setError("");
      } catch (err) {
        if (!cancelled) setError(err.message || "Failed to load orders.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    refresh();
    const timer = setInterval(refresh, REFRESH_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [restaurantId]);

  function getNextStatus(status) {
    if (status === "Pending") return "Accepted";
    if (status === "Accepted") return "Preparing";
    if (status === "Preparing") return "Ready";

    return null;
  }

  async function handleStatusUpdate(order) {
    const nextStatus = getNextStatus(order.status);

    if (!nextStatus) {
      return;
    }

    try {
      const updatedOrder = await updateOrderStatus(
        order.order_id,
        nextStatus
      );

      setError("");
      setOrders((currentOrders) =>
        currentOrders.map((currentOrder) =>
          currentOrder.order_id === updatedOrder.order_id
            ? updatedOrder
            : currentOrder
        )
      );
    } catch (err) {
      setError(err.message || "Failed to update order.");
    }
  }

  if (loading) {
    return (
      <main className="page">
        <Loading>Loading restaurant orders...</Loading>
      </main>
    );
  }

  const countOf = (status) => orders.filter((o) => o.status === status).length;
  const stats = [
    { label: "New", value: countOf("Pending") },
    { label: "Accepted", value: countOf("Accepted") },
    { label: "Cooking", value: countOf("Preparing") },
    { label: "Ready for pickup", value: countOf("Ready") },
  ];

  return (
    <main className="page">
      <div className="page-head">
        <h1>{restaurant?.name || "Restaurant"} kitchen</h1>
        <div className="head-actions">
          <span className="live">Live</span>
        </div>
      </div>

      <div className="counter" role="group" aria-label="Order counts">
        {stats.map((s) => (
          <div key={s.label}>
            <div className="n">{s.value}</div>
            <div className="l">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Shown above the orders instead of replacing the page, so a brief
          network error during a refresh doesn't hide the order list. */}
      {error && <Alert>{error}</Alert>}

      <div className="section-title">
        <h2>Tickets</h2>
        <span className="count">{orders.length}</span>
      </div>

      {orders.length === 0 ? (
        <Empty icon="receipt" title="No orders yet">
          New orders print here as soon as a customer places them.
        </Empty>
      ) : (
        <div className="grid">
          {orders.map((order) => {
            const nextStatus = getNextStatus(order.status);

            return (
              <article key={order.order_id} className="ticket" data-status={order.status}>
                <div className="ticket-head">
                  <h3 className="ticket-no">#{order.order_id}</h3>
                  <StatusBadge status={order.status} />
                </div>

                <ul className="list-reset lines">
                  {order.items.map((item) => (
                    <li key={item.item_id}>
                      <span>
                        <span className="q">{item.quantity}×</span>
                        {item.name || `Item #${item.item_id}`}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.note && (
                  <p className="note">
                    <strong>Note:</strong> {order.note}
                  </p>
                )}

                <div className="ticket-foot">
                  <span className="price">{money(order.total)}</span>
                  <span className="push">
                    {nextStatus ? (
                      <button className="btn btn-primary" onClick={() => handleStatusUpdate(order)}>
                        Move to {nextStatus}
                      </button>
                    ) : (
                      <span className="done-text">
                        <Icon name="check" size={16} stroke={3} /> Handed to delivery
                      </span>
                    )}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
