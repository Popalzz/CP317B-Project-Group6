import { useEffect, useState } from "react";
import { fetchMenu, setMenuItemAvailable } from "../../api";
import { useAuth } from "../../auth.jsx";
import { Alert, Empty, Loading, money } from "../../components/ui";

// MENU-2: the restaurant marks dishes sold out (or back on). Customers see a
// sold-out dish greyed out and can't add it; the backend refuses it too.
export default function MenuManagement() {
  const { user } = useAuth();
  const restaurantId = user.restaurant_id;

  const [restaurant, setRestaurant] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchMenu(restaurantId)
      .then((data) => {
        if (cancelled) return;
        setRestaurant(data.restaurant);
        setItems(data.items);
      })
      .catch((err) => !cancelled && setError(err.message || "Could not load your menu."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [restaurantId]);

  async function toggle(item) {
    setBusyId(item.id);
    setError("");
    try {
      const updated = await setMenuItemAvailable(restaurantId, item.id, !item.available);
      setItems((list) => list.map((i) => (i.id === item.id ? { ...i, available: updated.available } : i)));
    } catch (err) {
      setError(err.message || "Could not update that dish.");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <main className="page page-narrow">
        <Loading>Loading your menu...</Loading>
      </main>
    );
  }

  const soldOut = items.filter((i) => !i.available).length;

  return (
    <main className="page page-narrow">
      <div className="page-head">
        <div>
          <h1>{restaurant?.name || "Your"} menu</h1>
          <p className="lede">
            Ran out of something? Switch it off and customers will see it as sold out until you
            switch it back on.
          </p>
        </div>
      </div>

      {error && <Alert>{error}</Alert>}
      {soldOut > 0 && (
        <Alert kind="warn" role="status">
          {soldOut} {soldOut === 1 ? "dish is" : "dishes are"} sold out right now.
        </Alert>
      )}

      {items.length === 0 ? (
        <Empty icon="receipt" title="No dishes yet">
          Your menu has no dishes.
        </Empty>
      ) : (
        <section className="panel menu-board" aria-label="Dishes">
          <ul className="list-reset">
            {items.map((item) => (
              <li key={item.id} className={`menu-row${item.available ? "" : " sold-out"}`}>
                <div>
                  <div className="name-line">
                    <h3 id={`dish-${item.id}`}>{item.name}</h3>
                    <span className="price">{money(item.price)}</span>
                  </div>
                  <p className="desc">{item.available ? "On sale" : "Sold out: customers can't order it"}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={item.available}
                  aria-labelledby={`dish-${item.id}`}
                  className={`switch${item.available ? " on" : ""}`}
                  onClick={() => toggle(item)}
                  disabled={busyId === item.id}
                >
                  <span className="knob" aria-hidden="true" />
                  <span className="switch-text">{item.available ? "On sale" : "Sold out"}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
