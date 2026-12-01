"""Weekly scheduled orders (in-memory demo). Reuses order_service for validation and creation."""
from datetime import date, timedelta
from orders.order_service import create_order, validate_order

WINDOWS = ["5:00-5:30 PM", "5:30-6:00 PM", "6:00-6:30 PM", "6:30-7:00 PM"]
CAPACITY_PER_WINDOW = 2  # max schedules per restaurant, weekday and window

schedules = {}


def _next_occurrence(weekday):
    days_ahead = (weekday - date.today().weekday()) % 7
    if days_ahead == 0:
        days_ahead = 7
    return date.today() + timedelta(days=days_ahead)


def spots_left(restaurant_id, weekday, window):
    used = sum(
        1 for s in schedules.values()
        if s["status"] != "cancelled"
        and s["restaurant_id"] == restaurant_id
        and s["weekday"] == weekday
        and s["window"] == window
    )
    return CAPACITY_PER_WINDOW - used


def get_slots(restaurant_id, weekday):
    return [
        {"window": w, "spots_left": spots_left(restaurant_id, weekday, w)}
        for w in WINDOWS
    ]


def create_schedule(customer_id, restaurant_id, restaurant_name, items,
                    delivery_location, weekday, window,
                    payment_label="Saved card (demo)"):
    """Returns (schedule, None) on success or (None, error_message)."""
    if type(weekday) is not int or weekday < 0 or weekday > 6:
        return None, "Invalid weekday"
    if window not in WINDOWS:
        return None, "Invalid delivery window"
    if not validate_order(restaurant_id, items, delivery_location):
        return None, ("These items can't be scheduled. Check that the delivery "
                      "location is within 35 km and every item is available.")
    if spots_left(restaurant_id, weekday, window) <= 0:
        return None, "That delivery window is full. Please choose another window."

    schedule_id = max(schedules) + 1 if schedules else 1
    schedule = {
        "schedule_id": schedule_id,
        "customer_id": customer_id,
        "restaurant_id": restaurant_id,
        "restaurant_name": restaurant_name,
        "items": [dict(i) for i in items],
        "delivery_location": delivery_location,
        "weekday": weekday,
        "window": window,
        "payment_label": payment_label,
        "status": "active",
        "next_date": _next_occurrence(weekday).isoformat(),
        "skipped": [],
        "orders": [],
        "failed": [],
    }
    schedules[schedule_id] = schedule
    return schedule, None


def list_schedules(customer_id=None):
    return [
        s for s in schedules.values()
        if customer_id is None or s["customer_id"] == customer_id
    ]


def update_schedule(schedule_id, action):
    """Returns (schedule, None) or (None, error_message)."""
    s = schedules.get(schedule_id)
    if s is None:
        return None, "Schedule not found"

    if action == "pause" and s["status"] == "active":
        s["status"] = "paused"
    elif action == "resume" and s["status"] == "paused":
        s["status"] = "active"
    elif action == "skip" and s["status"] == "active":
        s["skipped"].append(s["next_date"])
        s["next_date"] = (date.fromisoformat(s["next_date"]) + timedelta(days=7)).isoformat()
    elif action == "cancel" and s["status"] != "cancelled":
        s["status"] = "cancelled"
    else:
        return None, "That action is not available for this schedule"
    return s, None


def run_due_orders_demo():
    """Demo only: pretend the delivery day has arrived for every active schedule."""
    created, failed = [], []
    for s in schedules.values():
        if s["status"] != "active":
            continue
        order = create_order(
            s["customer_id"], s["restaurant_id"],
            [dict(i) for i in s["items"]], s["delivery_location"],
        )
        if order is None:
            reason = "An item is unavailable or the delivery location is out of range."
            s["failed"].append({"date": s["next_date"], "reason": reason})
            failed.append({"schedule_id": s["schedule_id"], "reason": reason})
        else:
            order["note"] = f"Weekly scheduled order, window {s['window']}"
            s["orders"].append(order["order_id"])
            created.append(order)
        s["next_date"] = (date.fromisoformat(s["next_date"]) + timedelta(days=7)).isoformat()
    return {"created": created, "failed": failed}