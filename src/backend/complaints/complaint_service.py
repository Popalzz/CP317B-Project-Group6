"""ADM-1 complaints about restaurants.

Customers file a complaint about one of their own orders. The restaurant is
taken from the order (never from the request), so a complaint always points at
a restaurant the customer really ordered from. Group 6 admins then review it:

    Open -> In review -> Resolved
                      -> Dismissed      (Open can also go straight to either)

Resolving or dismissing needs a note to the customer, which the customer sees
on their complaints page. Every change is kept in the complaint's history.
"""

from datetime import datetime, timezone

from auth.user_service import users
from orders.order_service import get_order
from restaurants import get_restaurant_by_id

CATEGORIES = (
    "Wrong or missing items",
    "Food quality",
    "Late delivery",
    "Hygiene or food safety",
    "Rude or unhelpful staff",
    "Other",
)

OPEN, IN_REVIEW, RESOLVED, DISMISSED = "Open", "In review", "Resolved", "Dismissed"
STATUSES = (OPEN, IN_REVIEW, RESOLVED, DISMISSED)
CLOSED = (RESOLVED, DISMISSED)

# action -> (statuses it can start from, status it moves to, note required?)
ACTIONS = {
    "start_review": ((OPEN,), IN_REVIEW, False),
    "resolve": ((OPEN, IN_REVIEW), RESOLVED, True),
    "dismiss": ((OPEN, IN_REVIEW), DISMISSED, True),
    "reopen": (CLOSED, IN_REVIEW, False),
}

MIN_DETAILS, MAX_DETAILS = 10, 1000
MAX_NOTE = 1000

complaints = {}


def _now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _customer_name(customer_id):
    for user in users.values():
        if user["role"] == "customer" and user["id"] == customer_id:
            return user["name"]
    return f"Customer #{customer_id}"


def create_complaint(customer_id, order_id, category, details):
    """Create a complaint. Returns (complaint, None) or (None, (message, http_status))."""
    if not isinstance(customer_id, int) or customer_id < 1:
        return None, ("customer_id must be a positive integer", 400)
    if not isinstance(order_id, int) or order_id < 1:
        return None, ("order_id must be a positive integer", 400)
    if category not in CATEGORIES:
        return None, ("Choose what the problem was about.", 400)
    if not isinstance(details, str) or not (MIN_DETAILS <= len(details.strip()) <= MAX_DETAILS):
        return None, (f"Describe what happened in {MIN_DETAILS} to {MAX_DETAILS} characters.", 400)

    order = get_order(order_id)
    # Same answer for "no such order" and "not your order", so ids can't be probed.
    if order is None or order.get("customer_id") != customer_id:
        return None, ("We couldn't find that order on your account.", 404)

    for existing in complaints.values():
        if existing["order_id"] == order_id and existing["status"] not in CLOSED:
            return None, ("You already have an open complaint about this order.", 409)

    restaurant = get_restaurant_by_id(order["restaurant_id"]) or {}
    now = _now()
    complaint_id = len(complaints) + 1
    complaint = {
        "complaint_id": complaint_id,
        "customer_id": customer_id,
        "customer_name": _customer_name(customer_id),
        "order_id": order_id,
        "restaurant_id": order["restaurant_id"],
        "restaurant_name": restaurant.get("name", f"Restaurant #{order['restaurant_id']}"),
        "category": category,
        "details": details.strip(),
        "status": OPEN,
        "admin_note": "",
        "created_at": now,
        "updated_at": now,
        "history": [{"at": now, "status": OPEN, "by": "customer", "note": ""}],
    }
    complaints[complaint_id] = complaint
    return complaint, None


def list_complaints(customer_id=None, status=None):
    """Newest first. Filter by customer (customer view) and/or status (admin view)."""
    result = [
        c for c in complaints.values()
        if (customer_id is None or c["customer_id"] == customer_id)
        and (status is None or c["status"] == status)
    ]
    return sorted(result, key=lambda c: c["complaint_id"], reverse=True)


def for_restaurant(restaurant_id):
    """Complaints about one restaurant, as the restaurant sees them: newest
    first and without the customer's name or id (privacy, Milestone 2)."""
    hidden = {"customer_id", "customer_name"}
    return [
        {k: v for k, v in c.items() if k not in hidden}
        for c in list_complaints()
        if c["restaurant_id"] == restaurant_id
    ]


def summary_by_restaurant():
    """Complaint counts per restaurant, most complained-about first."""
    rows = {}
    for c in complaints.values():
        row = rows.setdefault(
            c["restaurant_id"],
            {"restaurant_id": c["restaurant_id"], "restaurant_name": c["restaurant_name"], "total": 0, "unresolved": 0},
        )
        row["total"] += 1
        if c["status"] not in CLOSED:
            row["unresolved"] += 1
    return sorted(rows.values(), key=lambda r: (-r["unresolved"], -r["total"], r["restaurant_name"]))


def update_complaint(complaint_id, action, note=""):
    """Apply an admin action. Returns (complaint, None) or (None, (message, http_status))."""
    complaint = complaints.get(complaint_id)
    if complaint is None:
        return None, ("Complaint not found", 404)
    if action not in ACTIONS:
        return None, (f"action must be one of: {', '.join(ACTIONS)}", 400)

    allowed_from, new_status, note_required = ACTIONS[action]
    if complaint["status"] not in allowed_from:
        return None, (f"A complaint that is {complaint['status']} can't be changed that way.", 409)

    note = note.strip() if isinstance(note, str) else ""
    if note_required and not note:
        return None, ("Add a note for the customer explaining the outcome.", 400)
    if len(note) > MAX_NOTE:
        return None, (f"Keep the note under {MAX_NOTE} characters.", 400)

    now = _now()
    complaint["status"] = new_status
    if note:
        complaint["admin_note"] = note
    elif action == "reopen":
        # The old reply stays in the history, but the customer no longer sees it
        # as the answer while the complaint is being looked at again.
        complaint["admin_note"] = ""
    complaint["updated_at"] = now
    complaint["history"].append({"at": now, "status": new_status, "by": "admin", "note": note})
    return complaint, None
