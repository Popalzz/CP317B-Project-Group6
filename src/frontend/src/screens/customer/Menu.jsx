import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { fetchMenu, createOrder } from "../../api";
import ScheduleForm from "./ScheduleForm";
import { Alert, Empty, Icon, Loading, money, toneClass } from "../../components/ui";

import { useAuth } from "../../auth.jsx";

// Demo value until address entry exists
const DELIVERY_LOCATION = { latitude: 43.4643, longitude: -80.5204 };

export default function Menu() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [restaurant, setRestaurant] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cart, setCart] = useState({}); // { itemId: quantity }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    fetchMenu(id)
      .then((data) => {
        if (cancelled) return;
        setRestaurant(data.restaurant);
        setItems(data.items);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Something went wrong.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  function addItem(itemId) {
    setCart((c) => ({ ...c, [itemId]: (c[itemId] || 0) + 1 }));
  }

  function removeItem(itemId) {
    setCart((c) => {
      const qty = (c[itemId] || 0) - 1;
      const next = { ...c };
      if (qty <= 0) delete next[itemId];
      else next[itemId] = qty;
      return next;
    });
  }

  const cartItems = items.filter((i) => cart[i.id]);
  const total = cartItems.reduce((sum, i) => sum + i.price * cart[i.id], 0);

  async function handlePlaceOrder() {
    const orderItems = cartItems.map((item) => ({
      item_id: item.id,
      quantity: cart[item.id],
    }));

    const orderData = {
      customer_id: user.id,
      restaurant_id: Number(id),
      items: orderItems,
      delivery_location: DELIVERY_LOCATION,
    };

    try {
      const order = await createOrder(orderData);
      navigate(`/customer/order/${order.order_id}`);
    } catch (err) {
      setError(err.message || "Failed to place order.");
    }
  }

  const itemCount = cartItems.reduce((n, i) => n + cart[i.id], 0);

  return (
    <main className="page">
      <Link to="/customer" className="back-link">
        <Icon name="arrowLeft" size={16} stroke={2.6} /> All restaurants
      </Link>

      {restaurant && (
        <header className={`storefront ${toneClass(id)}`}>
          <div className="awning" aria-hidden="true" />
          <div className="storefront-sign">
            <h1>{restaurant.name}</h1>
            <span className="chip chip-open">
              <Icon name="clock" size={14} stroke={2.6} /> Open now
            </span>
          </div>
        </header>
      )}

      {loading && <Loading>Loading menu...</Loading>}
      {error && <Alert>{error}</Alert>}

      {!loading && !error && items.length === 0 && (
        <Empty icon="receipt" title="Nothing on the menu yet">
          This restaurant hasn't added any dishes. Check back soon or pick another restaurant.
        </Empty>
      )}

      {items.length > 0 && (
        <div className="menu-layout">
          <section className="panel menu-board" aria-labelledby="menu-heading">
            <h2 id="menu-heading">Menu</h2>
            <ul className="list-reset">
              {items.map((item) => (
                <li key={item.id} className={`menu-row${cart[item.id] ? " in-bag" : ""}`}>
                  <div>
                    <div className="name-line">
                      <h3>{item.name}</h3>
                      <span className="price">{money(item.price)}</span>
                    </div>
                    {item.description && <p className="desc">{item.description}</p>}
                  </div>
                  <div className="qty">
                    <button
                      onClick={() => removeItem(item.id)}
                      disabled={!cart[item.id]}
                      aria-label={`Remove one ${item.name}`}
                    >
                      −
                    </button>
                    <output aria-live="polite" aria-label={`${item.name} quantity`}>
                      {cart[item.id] || 0}
                    </output>
                    <button
                      className="qty-add"
                      onClick={() => addItem(item.id)}
                      aria-label={`Add one ${item.name}`}
                    >
                      +
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <aside className="receipt" aria-label="Your order">
            <div className="receipt-paper">
              <h2>
                Your bag
                {itemCount > 0 && <span className="count">{itemCount}</span>}
              </h2>

              {cartItems.length === 0 ? (
                <p className="receipt-empty">Nothing here yet. Tap + next to a dish to add it.</p>
              ) : (
                <>
                  <ul className="list-reset receipt-lines">
                    {cartItems.map((i) => (
                      <li key={i.id}>
                        <span>
                          <span className="q">{cart[i.id]}×</span>
                          {i.name}
                        </span>
                        <span className="price">{money(i.price * cart[i.id])}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="receipt-total">
                    <span>Total</span>
                    <span className="price">{money(total)}</span>
                  </div>
                  <button className="btn btn-primary btn-lg btn-block" onClick={handlePlaceOrder}>
                    Place order
                  </button>

                  <ScheduleForm
                    restaurantId={Number(id)}
                    restaurantName={restaurant ? restaurant.name : ""}
                    lines={cartItems.map((i) => ({
                      item_id: i.id,
                      name: i.name,
                      quantity: cart[i.id],
                    }))}
                    deliveryLocation={DELIVERY_LOCATION}
                    customerId={user.id}
                  />
                </>
              )}
            </div>
            <div className="receipt-edge" aria-hidden="true" />
          </aside>
        </div>
      )}
    </main>
  );
}
