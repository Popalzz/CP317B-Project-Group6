"""ORD-2 schedule-ahead orders with an early-booking discount.

A customer can place a one-off order for a delivery window on a later day.
Booking ahead lets the restaurant plan, so it is cheaper:

    1-2 days ahead  ->  5% off
    3-7 days ahead  -> 15% off      (7 days is the furthest you can book)

The discount is always worked out here, on the server, from the date the
customer picked; any discount or total sent by the browser is ignored.

A scheduled order has status "Scheduled". It does not reach the kitchen's
normal flow until its day: then it becomes "Pending" and moves through the
usual statuses. Because the backend has no background clock, due orders are
released whenever orders are read; restaurants also get a demo button that
releases one early so the flow can be shown in class.
"""

from datetime import date, datetime, timedelta

from orders.delivery_windows import WINDOWS

SCHEDULED = "Scheduled"
MAX_DAYS_AHEAD = 7
CAPACITY_PER_WINDOW = 3  # scheduled orders per restaurant, day and window

# (first day, last day, percent off), checked in order
DISCOUNT_TIERS = [
    (1, 2, 5),
    (3, MAX_DAYS_AHEAD, 15),
]


def _today():
    """Today's date. Tests replace this to pretend it's a particular day."""
    return date.today()


def discount_percent(days_ahead):
    """Percent off for an order booked this many days ahead (0 if none)."""
    for first, last, percent in DISCOUNT_TIERS:
        if first <= days_ahead <= last:
            return percent
    return 0


def apply_discount(subtotal, percent):
    """Return (discount, total), both rounded to cents."""
    discount = round(subtotal * percent / 100, 2)
    return discount, round(subtotal - discount, 2)


def _scheduled_orders(orders, restaurant_id, day, window):
    return [
        o for o in orders.values()
        if o["restaurant_id"] == restaurant_id
        and (o.get("scheduled_for") or {}).get("date") == day
        and o["scheduled_for"]["window"] == window
        and o["status"] != "Cancelled"  # a cancelled booking frees its spot
    ]


def spots_left(orders, restaurant_id, day, window):
    return CAPACITY_PER_WINDOW - len(_scheduled_orders(orders, restaurant_id, day, window))


def get_options(orders, restaurant_id):
    """Days the customer can book (tomorrow to 7 days ahead), with each day's
    discount and the spots left in each delivery window."""
    today = _today()
    days = []
    for ahead in range(1, MAX_DAYS_AHEAD + 1):
        day = today + timedelta(days=ahead)
        iso = day.isoformat()
        days.append({
            "date": iso,
            "days_ahead": ahead,
            "discount_percent": discount_percent(ahead),
            "windows": [
                {"window": w, "spots_left": spots_left(orders, restaurant_id, iso, w)}
                for w in WINDOWS
            ],
        })
    return {"today": today.isoformat(), "tiers": [
        {"from_days": a, "to_days": b, "percent": p} for a, b, p in DISCOUNT_TIERS
    ], "days": days}


def check_schedule(orders, restaurant_id, scheduled_for):
    """Validate a requested slot.

    Returns ({"date", "window", "days_ahead", "discount_percent"}, None)
    or (None, (message, http_status)).
    """
    if not isinstance(scheduled_for, dict):
        return None, ("scheduled_for must be an object with a date and a window.", 400)

    raw_date = scheduled_for.get("date")
    window = scheduled_for.get("window")

    try:
        day = datetime.strptime(raw_date, "%Y-%m-%d").date()
    except (TypeError, ValueError):
        return None, ("Choose a delivery date (YYYY-MM-DD).", 400)

    if window not in WINDOWS:
        return None, ("Choose one of the delivery windows.", 400)

    days_ahead = (day - _today()).days
    if days_ahead < 1:
        return None, ("Scheduled orders must be for tomorrow or later.", 400)
    if days_ahead > MAX_DAYS_AHEAD:
        return None, (f"You can schedule up to {MAX_DAYS_AHEAD} days ahead.", 400)

    if spots_left(orders, restaurant_id, day.isoformat(), window) <= 0:
        return None, ("That delivery window is full. Please choose another.", 409)

    return {
        "date": day.isoformat(),
        "window": window,
        "days_ahead": days_ahead,
        "discount_percent": discount_percent(days_ahead),
    }, None


def release_due_orders(orders):
    """Move scheduled orders whose day has arrived into the normal flow."""
    today = _today().isoformat()
    released = []
    for order in orders.values():
        if order["status"] == SCHEDULED and order["scheduled_for"]["date"] <= today:
            order["status"] = "Pending"
            released.append(order)
    return released


def release_now(order):
    """Demo: let the restaurant start a scheduled order before its day."""
    if order is None:
        return None, ("Order not found", 404)
    if order["status"] != SCHEDULED:
        return None, ("Only scheduled orders can be started early.", 409)
    order["status"] = "Pending"
    return order, None
