import { useEffect, useRef, useState } from "react";
import {
  fetchAvailableDeliveries,
  acceptDelivery,
  fetchMenu,
  fetchOrder,
  updateOrderStatus,
} from "../../api";
import { useAuth } from "../../auth.jsx";
import { Alert, Empty, Icon, Loading, StatusBadge } from "../../components/ui";

const STORAGE_KEY = "driver-accepted-order-ids";
const REFRESH_MS = 5000;

// The backend has no "my deliveries" endpoint, so we remember accepted order
// ids in the browser and re-fetch them with GET /orders/<id> on reload.
function loadAcceptedIds() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveAcceptedIds(ids) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Storage unavailable: the driver just loses the list on reload.
  }
}

// Status names must match ALLOWED_STATUSES in status_service.py exactly.
// The restaurant dashboard stops at "Ready"; the driver takes it from there.
function getNextStatus(status) {
  if (status === "Ready") return "On the way";
  if (status === "On the way") return "Delivered";
  return null;
}

// delivery_location uses latitude/longitude (see validate_order).
// No origin is given, so Google Maps starts from the driver's own location.
function directionsUrl(location) {
  if (!location) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${location.latitude},${location.longitude}`;
}

export default function Driver() {
  const { user } = useAuth();
  const [available, setAvailable] = useState([]);
  const [myOrders, setMyOrders] = useState([]);
  const [menus, setMenus] = useState({});
  const [declinedIds, setDeclinedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const requestedMenus = useRef(new Set());

  // Orders only carry restaurant_id and item_id, so look up names through the
  // existing menu endpoint (once per restaurant).
  function loadMenus(orders) {
    orders.forEach((order) => {
      const id = order.restaurant_id;
      if (requestedMenus.current.has(id)) return;
      requestedMenus.current.add(id);

      fetchMenu(id)
        .then((data) => setMenus((current) => ({ ...current, [id]: data })))
        .catch(() => requestedMenus.current.delete(id));
    });
  }

  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      try {
        const data = await fetchAvailableDeliveries();
        if (cancelled) return;
        setAvailable(data.deliveries);
        setError("");
        loadMenus(data.deliveries);
      } catch (err) {
        if (!cancelled) setError(err.message || "Failed to load deliveries.");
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
  }, []);

  useEffect(() => {
    const ids = loadAcceptedIds();

    Promise.all(ids.map((id) => fetchOrder(id).catch(() => null))).then(
      (orders) => {
        const found = orders.filter(Boolean);
        setMyOrders(found);
        loadMenus(found);
      }
    );
  }, []);

  async function handleAccept(order) {
    setBusyId(order.order_id);
    setError("");

    try {
      const updated = await acceptDelivery(order.order_id, user.id);

      setMyOrders((current) => [...current, updated]);
      saveAcceptedIds([...loadAcceptedIds(), updated.order_id]);
      setAvailable((current) =>
        current.filter((o) => o.order_id !== updated.order_id)
      );
    } catch (err) {
      // 409 means another driver accepted it first.
      setError(err.message || "Failed to accept delivery.");
    } finally {
      setBusyId(null);
    }
  }

  // The backend has no decline endpoint, so declining only hides the card here.
  function handleDecline(order) {
    setDeclinedIds((current) => [...current, order.order_id]);
  }

  async function handleStatusUpdate(order) {
    const nextStatus = getNextStatus(order.status);
    if (!nextStatus) return;

    setBusyId(order.order_id);
    setError("");

    try {
      const updated = await updateOrderStatus(order.order_id, nextStatus);

      setMyOrders((current) =>
        current.map((o) => (o.order_id === updated.order_id ? updated : o))
      );
    } catch (err) {
      setError(err.message || "Failed to update order.");
    } finally {
      setBusyId(null);
    }
  }

  function restaurantName(order) {
    return (
      order.restaurant_name ||
      menus[order.restaurant_id]?.restaurant?.name ||
      `Restaurant #${order.restaurant_id}`
    );
  }

  function itemName(order, item) {
    const menuItem = menus[order.restaurant_id]?.items?.find(
      (i) => i.id === item.item_id
    );
    return menuItem?.name || `Item #${item.item_id}`;
  }

  function itemList(order) {
    return (
      <ul className="list-reset lines">
        {order.items.map((item) => (
          <li key={item.item_id}>
            <span>
              <span className="q">{item.quantity}×</span>
              {itemName(order, item)}
            </span>
          </li>
        ))}
      </ul>
    );
  }

  const visibleAvailable = available.filter(
    (order) => !declinedIds.includes(order.order_id)
  );

  const activeCount = myOrders.filter((o) => o.status !== "Delivered").length;
  const doneCount = myOrders.length - activeCount;

  if (loading) {
    return (
      <main className="page">
        <Loading>Loading deliveries...</Loading>
      </main>
    );
  }

  return (
    <main className="page">
      <div className="page-head">
        <h1>Driver shift</h1>
        <span className="live">Live</span>
      </div>

      <div className="counter" role="group" aria-label="Delivery counts">
        <div>
          <div className="n">{visibleAvailable.length}</div>
          <div className="l">Ready for pickup</div>
        </div>
        <div>
          <div className="n">{activeCount}</div>
          <div className="l">With you now</div>
        </div>
        <div>
          <div className="n">{doneCount}</div>
          <div className="l">Delivered</div>
        </div>
      </div>

      {error && <Alert>{error}</Alert>}

      <div className="section-title">
        <h2>Ready for pickup</h2>
        <span className="count">{visibleAvailable.length}</span>
      </div>

      {visibleAvailable.length === 0 ? (
        <Empty icon="box" title="Nothing to pick up yet">
          Orders show up here when a kitchen marks them ready. This list checks every few seconds.
        </Empty>
      ) : (
        <div className="grid">
          {visibleAvailable.map((order) => (
            <article key={order.order_id} className="ticket" data-status={order.status}>
              <div className="ticket-head">
                <h3 className="ticket-no">#{order.order_id}</h3>
                <StatusBadge status={order.status} />
              </div>

              <div className="ticket-meta">
                <span>
                  <Icon name="store" size={16} /> <strong>{restaurantName(order)}</strong>
                </span>
                {order.delivery_distance_km != null && (
                  <span>
                    <Icon name="nav" size={16} /> {order.delivery_distance_km} km to the customer
                  </span>
                )}
              </div>

              {itemList(order)}

              {/* The customer's address is deliberately not shown until the
                  driver accepts (NFR-2, DRV-1 criterion 3). */}
              <p className="privacy-note">
                <Icon name="lock" size={14} /> You'll see the drop-off address once you accept.
              </p>

              <div className="ticket-foot">
                <button
                  className="btn btn-primary"
                  onClick={() => handleAccept(order)}
                  disabled={busyId === order.order_id}
                >
                  Accept
                </button>
                <button
                  className="btn btn-ghost"
                  onClick={() => handleDecline(order)}
                  disabled={busyId === order.order_id}
                >
                  Decline
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="section-title">
        <h2>My deliveries</h2>
        <span className="count">{myOrders.length}</span>
      </div>

      {myOrders.length === 0 ? (
        <Empty icon="bike" title="No deliveries yet">
          Accept an order above and it will move here.
        </Empty>
      ) : (
        <div className="grid">
          {myOrders.map((order) => {
            const nextStatus = getNextStatus(order.status);
            const url = directionsUrl(order.delivery_location);

            return (
              <article key={order.order_id} className="ticket" data-status={order.status}>
                <div className="ticket-head">
                  <h3 className="ticket-no">#{order.order_id}</h3>
                  <StatusBadge status={order.status} />
                </div>

                <div className="ticket-meta">
                  <span>
                    <Icon name="store" size={16} /> Pick up from <strong>{restaurantName(order)}</strong>
                  </span>
                </div>

                {itemList(order)}

                <div className="ticket-foot">
                  {url ? (
                    <a href={url} target="_blank" rel="noopener noreferrer" className="btn">
                      <Icon name="nav" size={16} stroke={2.6} /> Directions
                    </a>
                  ) : (
                    <span className="muted small">Directions are unavailable for this order.</span>
                  )}

                  {nextStatus ? (
                    <button
                      className="btn btn-primary push"
                      onClick={() => handleStatusUpdate(order)}
                      disabled={busyId === order.order_id}
                    >
                      Mark as {nextStatus}
                    </button>
                  ) : (
                    <span className="done-text push">
                      <Icon name="check" size={16} stroke={3} /> Delivered
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
