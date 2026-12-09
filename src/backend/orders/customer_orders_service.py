"""ORD-3 "My orders": a customer's own orders, and cancelling a booked one.

Orders are returned newest first, each with the restaurant's name and the
item names filled in so the page doesn't need extra lookups. Only an order
that is still "Scheduled" (booked ahead, not started) can be cancelled, and
only by the customer who placed it. Cancelling frees its delivery-window spot.
"""

from menus.menu_service import get_menu_item
from orders.advance_order_service import SCHEDULED
from restaurants import get_restaurant_by_id

CANCELLED = "Cancelled"


def with_names(order):
    """A copy of the order with restaurant_name and each item's name filled in."""
    restaurant = get_restaurant_by_id(order["restaurant_id"]) or {}
    items = []
    for item in order["items"]:
        menu_item = get_menu_item(order["restaurant_id"], item["item_id"]) or {}
        items.append({**item, "name": menu_item.get("name", f"Item #{item['item_id']}")})
    return {
        **order,
        "restaurant_name": restaurant.get("name", f"Restaurant #{order['restaurant_id']}"),
        "items": items,
    }


def list_for_customer(orders, customer_id):
    mine = [o for o in orders.values() if o["customer_id"] == customer_id]
    mine.sort(key=lambda o: o["order_id"], reverse=True)
    return [with_names(o) for o in mine]


def cancel_order(order, customer_id):
    """Returns (order, None) or (None, (message, http_status))."""
    # Same answer for "no such order" and "not yours", so ids can't be probed.
    if order is None or order["customer_id"] != customer_id:
        return None, ("We couldn't find that order on your account.", 404)
    if order["status"] != SCHEDULED:
        return None, ("Only orders booked ahead can be cancelled, before their delivery day.", 409)

    order["status"] = CANCELLED
    return order, None
