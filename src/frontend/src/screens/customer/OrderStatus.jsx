import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchOrder, fetchMenu, fetchOrderEta } from "../../api";
import { Alert, Icon, Loading, StatusBadge, StatusIcon, formatDay, money, prettyWindow } from "../../components/ui";
import { useAuth } from "../../auth.jsx";
import CancelBooking from "./CancelBooking";

const REFRESH_MS = 4000;

// Must match ALLOWED_STATUSES in status_service.py exactly.
const STAGES = [
  "Pending",
  "Accepted",
  "Preparing",
  "Ready",
  "On the way",
  "Delivered",
];

export default function OrderStatus() {
  const { orderId } = useParams();
  const { user } = useAuth();

  const [order, setOrder] = useState(null);
  const [menu, setMenu] = useState(null);
  const [eta, setEta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let intervalId;

    async function loadOrder() {
      try {
        const data = await fetchOrder(orderId);

        if (active) {
          setOrder(data);
          setError("");
        }

        // Nothing changes after delivery, so stop polling.
        if (data.status === "Delivered") {
          clearInterval(intervalId);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Failed to load order.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    setLoading(true);
    setOrder(null);
    setError("");

    // Fetch immediately when the page opens
    loadOrder();

    // Refresh every few seconds
    intervalId = setInterval(loadOrder, REFRESH_MS);

    // Stop polling when the user leaves the page
    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, [orderId]);

  // Look up restaurant and item names once the order is known.
  const restaurantId = order?.restaurant_id;

  useEffect(() => {
    if (restaurantId == null) return;
    let active = true;

    fetchMenu(restaurantId)
      .then((data) => {
        if (active) setMenu(data);
      })
      .catch(() => {
        // Names are a nice-to-have; fall back to ids.
      });

    return () => {
      active = false;
    };
  }, [restaurantId]);

  // The estimate is based on restaurant-to-customer distance and doesn't
  // change as the order moves along, so one fetch per order is enough.
  useEffect(() => {
    let active = true;
    setEta(null);

    fetchOrderEta(orderId)
      .then((data) => {
        if (active) setEta(data);
      })
      .catch(() => {
        // The estimate is optional; the status page works without it.
      });

    return () => {
      active = false;
    };
  }, [orderId]);

  if (loading) {
    return (
      <main className="page page-narrow">
        <Loading>Loading order...</Loading>
      </main>
    );
  }

  // Only a full-page error when there is nothing to show yet.
  if (!order && error) {
    return (
      <main className="page page-narrow">
        <Alert>{error}</Alert>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="page page-narrow">
        <Alert kind="warn">Order not found.</Alert>
      </main>
    );
  }

  const currentIndex = STAGES.indexOf(order.status);
  const delivered = order.status === "Delivered";
  const scheduled = order.status === "Scheduled";
  const cancelled = order.status === "Cancelled";
  const slot = order.scheduled_for;

  function itemName(item) {
    const menuItem = menu?.items?.find((i) => i.id === item.item_id);
    return menuItem?.name || `Item #${item.item_id}`;
  }

  let headline = "Order sent to the restaurant";
  if (cancelled) headline = "This order was cancelled";
  else if (scheduled) headline = `Booked for ${formatDay(slot.date, { weekday: "long", month: "long", day: "numeric" })}`;
  else if (delivered) headline = "Delivered. Enjoy!";
  else if (order.status === "On the way") headline = "On its way to you";
  else if (order.status === "Ready") headline = "Packed and waiting for a driver";
  else if (order.status === "Preparing") headline = "The kitchen is cooking";
  else if (order.status === "Accepted") headline = "The restaurant said yes";

  const restaurantName = menu?.restaurant?.name || `Restaurant #${order.restaurant_id}`;

  return (
    <main className="page page-narrow">
      <Link to="/customer/orders" className="back-link">
        <Icon name="arrowLeft" size={16} stroke={2.6} /> My orders
      </Link>

      {/* A refresh failed, but the last known status is still shown. */}
      {error && (
        <Alert kind="warn">
          Connection problem. Showing the last known status and retrying...
        </Alert>
      )}

      <section className="panel track" aria-labelledby="order-heading">
        <div className="track-top">
          <div>
            <p className="order-no">
              Order #{order.order_id} from {restaurantName}
            </p>
            <h1 id="order-heading">{headline}</h1>
            <div style={{ marginTop: 14 }}>
              <StatusBadge status={order.status} />
            </div>
            {scheduled && (
              <>
                <p className="muted small" style={{ marginTop: 12 }}>
                  Delivered between {prettyWindow(slot.window)}. The restaurant starts cooking on the day.
                  You can cancel until then.
                </p>
                <div style={{ marginTop: 12 }}>
                  <CancelBooking order={order} customerId={user.id} onCancelled={(o) => setOrder(o)} />
                </div>
              </>
            )}
            {cancelled && (
              <p className="muted small" style={{ marginTop: 12 }}>
                You cancelled this booking, so you won't be charged.
              </p>
            )}
            {!scheduled && !delivered && eta && (
              <p className="muted small" style={{ marginTop: 12 }}>
                {eta.prep_minutes} min to prepare, {eta.travel_minutes} min on the road
              </p>
            )}
          </div>

          {cancelled ? null : scheduled ? (
            <div className="eta-sticker date" role="img" aria-label={`Scheduled for ${formatDay(slot.date)}`}>
              <span className="about">{formatDay(slot.date, { weekday: "short" })}</span>
              <span className="num">{formatDay(slot.date, { day: "numeric" })}</span>
              <span className="unit">{formatDay(slot.date, { month: "short" })}</span>
            </div>
          ) : delivered ? (
            <div className="eta-sticker done" aria-hidden="true">
              <Icon name="check" size={64} stroke={3.2} />
            </div>
          ) : (
            eta && (
              <div className="eta-sticker" role="img" aria-label={`Arriving in about ${eta.eta_minutes} minutes`}>
                <span className="about">about</span>
                <span className="num">{eta.eta_minutes}</span>
                <span className="unit">minutes</span>
              </div>
            )
          )}
        </div>

        {!delivered && order.delivery_status === "Assigned" && (
          <Alert kind="info">A driver has been assigned to your order.</Alert>
        )}

        {/* Progress uses icons and text, not colour alone (accessibility). */}
        <h2 className="sr-only">Progress</h2>
        <ol className="stepper" hidden={cancelled}>
          {STAGES.map((stage, index) => {
            const done = index < currentIndex || delivered;
            const current = index === currentIndex && !delivered;
            const state = done ? "done" : current ? "current" : "";

            return (
              <li
                key={stage}
                className={`step ${state}`}
                aria-current={index === currentIndex ? "step" : undefined}
              >
                <span className="dot">
                  {done ? (
                    <Icon name="check" size={20} stroke={3.2} />
                  ) : (
                    <StatusIcon status={stage} size={19} />
                  )}
                </span>
                <span className="label-wrap">
                  <span>{stage}</span>
                  {(done || current) && (
                    <span className="state">{done ? "done" : "now"}</span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="two-col">
        <section className="panel">
          <h2 style={{ marginBottom: 8 }}>In your bag</h2>
          <ul className="list-reset lines">
            {order.items.map((item) => (
              <li key={item.item_id}>
                <span>
                  <span className="q">{item.quantity}×</span>
                  {itemName(item)}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel facts">
          <div className="fact">
            <div className="k">Total</div>
            <div className="v big">{money(order.total)}</div>
            {order.discount > 0 && !cancelled && (
              <p className="saved">
                You saved {money(order.discount)} ({order.discount_percent}% off for booking ahead)
              </p>
            )}
          </div>
          {slot && (
            <div className="fact">
              <div className="k">Delivery</div>
              <div className="v">
                {formatDay(slot.date)}, {prettyWindow(slot.window)}
              </div>
            </div>
          )}
          <div className="fact">
            <div className="k">From</div>
            <div className="v">{restaurantName}</div>
          </div>
          <div className="fact">
            <div className="k">Updates</div>
            <div className="v" style={{ fontWeight: 500 }}>
              {delivered ? "This order is complete." : "This page updates by itself."}
            </div>
          </div>
          <Link to={`/customer/order/${order.order_id}/report`} className="btn btn-sm report-link">
            <Icon name="flag" size={15} stroke={2.4} /> Report a problem
          </Link>
        </section>
      </div>
    </main>
  );
}
