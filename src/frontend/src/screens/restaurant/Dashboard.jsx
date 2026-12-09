import { useEffect, useState } from "react";
import {
  fetchRestaurantOrders,
  updateOrderStatus,
  releaseScheduledOrder,
} from "../../api";
import { useAuth } from "../../auth.jsx";
import { Alert, Empty, Icon, Loading, StatusBadge, formatDay, money, prettyWindow } from "../../components/ui";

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

  // Demo: start a booked-ahead order before its day (normally it is released
  // automatically on the day it's booked for).
  async function handleRelease(order) {
    try {
      const updated = await releaseScheduledOrder(order.order_id);
      setOrders((list) => list.map((o) => (o.order_id === updated.order_id ? updated : o)));
      setError("");
    } catch (err) {
      setError(err.message || "Could not start that order.");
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
  const upcoming = orders
    .filter((o) => o.status === "Scheduled")
    .sort((a, b) =>
      `${a.scheduled_for.date} ${a.scheduled_for.window}`.localeCompare(
        `${b.scheduled_for.date} ${b.scheduled_for.window}`
      )
    );
  // Cancelled bookings never reached the kitchen, so they aren't shown at all
  const current = orders.filter((o) => o.status !== "Scheduled" && o.status !== "Cancelled");
  const stats = [
    { label: "New", value: countOf("Pending") },
    { label: "Accepted", value: countOf("Accepted") },
    { label: "Cooking", value: countOf("Preparing") },
    { label: "Ready for pickup", value: countOf("Ready") },
    { label: "Booked ahead", value: upcoming.length },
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
        <span className="count">{current.length}</span>
      </div>

      {current.length === 0 ? (
        <Empty icon="receipt" title="No orders yet">
          New orders print here as soon as a customer places them.
        </Empty>
      ) : (
        <div className="grid">
          {current.map((order) => {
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

                {order.discount > 0 && (
                  <p className="booked-note">
                    <Icon name="calendar" size={15} /> Booked ahead, {order.discount_percent}% off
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

      <div className="section-title">
        <h2>Upcoming</h2>
        <span className="count">{upcoming.length}</span>
      </div>
      <p className="muted small" style={{ marginTop: -6, marginBottom: 16 }}>
        Orders customers booked ahead. Each one moves into Tickets on its delivery day.
      </p>

      {upcoming.length === 0 ? (
        <Empty icon="calendar" title="Nothing booked ahead">
          Customers who schedule an order for a later day get a discount, and their orders show
          up here.
        </Empty>
      ) : (
        <div className="grid">
          {upcoming.map((order) => (
            <article key={order.order_id} className="ticket" data-status="Scheduled">
              <div className="ticket-head">
                <h3 className="ticket-no">#{order.order_id}</h3>
                <StatusBadge status="Scheduled" />
              </div>

              <p className="booked-for">
                {formatDay(order.scheduled_for.date, { weekday: "long", month: "short", day: "numeric" })}
                <span>{prettyWindow(order.scheduled_for.window)}</span>
              </p>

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

              <div className="ticket-foot">
                <span>
                  <span className="price">{money(order.total)}</span>{" "}
                  <span className="muted small">({order.discount_percent}% off)</span>
                </span>
                <button className="btn btn-sm push" onClick={() => handleRelease(order)}>
                  Start now (demo)
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
