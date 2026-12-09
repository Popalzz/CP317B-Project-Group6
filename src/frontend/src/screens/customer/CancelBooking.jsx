import { useState } from "react";
import { cancelOrder } from "../../api";
import { Alert } from "../../components/ui";

// "Cancel booking" with an inline "are you sure?" step (no browser pop-up).
// Only shown for orders that are still booked ahead ("Scheduled").
export default function CancelBooking({ order, customerId, onCancelled }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      const updated = await cancelOrder(order.order_id, customerId);
      onCancelled(updated);
    } catch (err) {
      setError(err.message || "Could not cancel this order.");
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <div className="cancel-booking">
      {confirming ? (
        <div className="confirm" role="group" aria-label="Confirm cancelling">
          <span>Cancel order #{order.order_id}? You won't be charged.</span>
          <button className="btn btn-sm btn-danger" onClick={confirm} disabled={busy}>
            {busy ? "Cancelling..." : "Yes, cancel it"}
          </button>
          <button className="btn btn-sm btn-ghost" onClick={() => setConfirming(false)} disabled={busy}>
            Keep it
          </button>
        </div>
      ) : (
        <button className="btn btn-sm btn-danger" onClick={() => setConfirming(true)}>
          Cancel booking
        </button>
      )}
      {error && <Alert>{error}</Alert>}
    </div>
  );
}
