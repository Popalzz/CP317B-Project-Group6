export const LOCATIONS = [
    { label: "Waterloo", lat: 43.4643, lon: -80.5204 },
    { label: "Kitchener", lat: 43.4516, lon: -80.4925 },
    { label: "Toronto (out of range)", lat: 43.6532, lon: -79.3832 },
  ];
  
  export async function login(email, password) {
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Sign-in failed. Please try again.");
    return data;
  }

  export async function fetchRestaurants(lat, lon) {
    const res = await fetch(`/api/restaurants?lat=${lat}&lon=${lon}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Request failed");
    return data;
  }
  
  export async function fetchMenu(restaurantId) {
    const res = await fetch(`/api/restaurants/${restaurantId}/menu`);
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Failed to load menu");
    }

    return data;
  }

  export async function createOrder(orderData) {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(orderData),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Failed to place order");
    }

    return data;
  }

  export async function fetchOrder(orderId) {
    const res = await fetch(`/api/orders/${orderId}`);
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Failed to load order");
    }

    return data;
  }

  export async function fetchRestaurantOrders(restaurantId) {
  const res = await fetch(`/api/restaurants/${restaurantId}/orders`);
  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "Failed to load restaurant orders");
  }

  return data;
}

export async function updateOrderStatus(orderId, status) {
  const res = await fetch(`/api/orders/${orderId}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "Failed to update order status");
  }

  return data;
}

export async function fetchAvailableDeliveries() {
  const res = await fetch("/api/deliveries/available");
  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "Failed to load deliveries");
  }

  return data;
}

export async function acceptDelivery(orderId, driverId) {
  const res = await fetch(`/api/orders/${orderId}/accept-delivery`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ driver_id: driverId }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "Failed to accept delivery");
  }

  return data;
}

export async function fetchOrderEta(orderId) {
  const res = await fetch(`/api/orders/${orderId}/eta`);
  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "Failed to load delivery estimate");
  }

  return data;
}

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

async function scheduleRequest(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

const JSON_HEADERS = { "Content-Type": "application/json" };

export const fetchScheduleSlots = (restaurantId, weekday) =>
  scheduleRequest(`/api/schedule-slots?restaurant_id=${restaurantId}&weekday=${weekday}`);

export const createSchedule = (payload) =>
  scheduleRequest("/api/schedules", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });

export const fetchSchedules = (customerId) =>
  scheduleRequest(`/api/schedules?customer_id=${customerId}`);

export const updateSchedule = (id, action) =>
  scheduleRequest(`/api/schedules/${id}`, {
    method: "PATCH",
    headers: JSON_HEADERS,
    body: JSON.stringify({ action }),
  });

export const runScheduledOrders = () =>
  scheduleRequest("/api/schedules/run-demo", { method: "POST" });
// ---------- Complaints (ADM-1) ----------

export const fetchComplaintCategories = () => scheduleRequest("/api/complaints/categories");

export const createComplaint = (payload) =>
  scheduleRequest("/api/complaints", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });

export const fetchMyComplaints = (customerId) =>
  scheduleRequest(`/api/complaints?customer_id=${customerId}`);

export const fetchAllComplaints = () => scheduleRequest("/api/complaints");

export const fetchComplaintSummary = () => scheduleRequest("/api/complaints/summary");

export const updateComplaint = (id, action, note = "") =>
  scheduleRequest(`/api/complaints/${id}`, {
    method: "PATCH",
    headers: JSON_HEADERS,
    body: JSON.stringify({ action, note }),
  });

// ---------- Schedule-ahead orders (ORD-2) ----------

export const fetchScheduleAheadOptions = (restaurantId) =>
  scheduleRequest(`/api/restaurants/${restaurantId}/schedule-ahead`);

export const releaseScheduledOrder = (orderId) =>
  scheduleRequest(`/api/orders/${orderId}/release`, { method: "POST" });

// ---------- My orders (ORD-3) ----------

export const fetchCustomerOrders = (customerId) =>
  scheduleRequest(`/api/customers/${customerId}/orders`);

export const cancelOrder = (orderId, customerId) =>
  scheduleRequest(`/api/orders/${orderId}/cancel`, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ customer_id: customerId }),
  });

// ---------- Sold out (MENU-2) and restaurant complaints ----------

export const setMenuItemAvailable = (restaurantId, itemId, available) =>
  scheduleRequest(`/api/restaurants/${restaurantId}/menu/${itemId}`, {
    method: "PATCH",
    headers: JSON_HEADERS,
    body: JSON.stringify({ available }),
  });

export const fetchRestaurantComplaints = (restaurantId) =>
  scheduleRequest(`/api/restaurants/${restaurantId}/complaints`);
