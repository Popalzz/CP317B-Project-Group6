from datetime import date, timedelta

import pytest

from app import app
from orders import advance_order_service as advance
from orders.order_service import orders

TODAY = date(2026, 12, 9)


@pytest.fixture
def client(monkeypatch):
    app.config["TESTING"] = True
    monkeypatch.setattr(advance, "_today", lambda: TODAY)
    with app.test_client() as client:
        orders.clear()
        yield client


def place(client, customer_id=1, restaurant_id=1, days_ahead=None, window="6:00-6:30 PM"):
    body = {
        "customer_id": customer_id,
        "restaurant_id": restaurant_id,
        "items": [{"item_id": 1, "quantity": 2}],
        "delivery_location": {"latitude": 43.4643, "longitude": -80.5204},
    }
    if days_ahead is not None:
        body["scheduled_for"] = {
            "date": (TODAY + timedelta(days=days_ahead)).isoformat(),
            "window": window,
        }
    response = client.post("/orders", json=body)
    assert response.status_code == 201
    return response.get_json()["order_id"]


def cancel(client, order_id, customer_id=1):
    return client.post(f"/orders/{order_id}/cancel", json={"customer_id": customer_id})


# ---------- My orders list ----------

def test_lists_only_my_orders_newest_first(client):
    first = place(client, customer_id=1)
    place(client, customer_id=2)
    second = place(client, customer_id=1, days_ahead=3)

    data = client.get("/customers/1/orders").get_json()["orders"]

    assert [o["order_id"] for o in data] == [second, first]


def test_orders_include_restaurant_and_item_names(client):
    place(client, restaurant_id=1)

    order = client.get("/customers/1/orders").get_json()["orders"][0]

    assert order["restaurant_name"] == "Pizza Palace"
    assert order["items"][0]["name"] == "Cheese Pizza"


def test_list_shows_booked_order_with_its_discount(client):
    place(client, days_ahead=3)

    order = client.get("/customers/1/orders").get_json()["orders"][0]

    assert order["status"] == "Scheduled"
    assert order["discount_percent"] == 15
    assert order["scheduled_for"]["window"] == "6:00-6:30 PM"


def test_customer_with_no_orders_gets_empty_list(client):
    assert client.get("/customers/5/orders").get_json()["orders"] == []


def test_list_releases_orders_whose_day_has_arrived(client, monkeypatch):
    place(client, days_ahead=1)
    monkeypatch.setattr(advance, "_today", lambda: TODAY + timedelta(days=1))

    order = client.get("/customers/1/orders").get_json()["orders"][0]

    assert order["status"] == "Pending"


# ---------- Cancelling ----------

def test_can_cancel_a_booked_order(client):
    order_id = place(client, days_ahead=3)

    response = cancel(client, order_id)

    assert response.status_code == 200
    assert response.get_json()["status"] == "Cancelled"


def test_cannot_cancel_an_order_that_is_not_booked_ahead(client):
    order_id = place(client)

    assert cancel(client, order_id).status_code == 409


def test_cannot_cancel_once_the_kitchen_has_started(client):
    order_id = place(client, days_ahead=3)
    client.post(f"/orders/{order_id}/release")

    assert cancel(client, order_id).status_code == 409


def test_cannot_cancel_twice(client):
    order_id = place(client, days_ahead=3)
    cancel(client, order_id)

    assert cancel(client, order_id).status_code == 409


def test_cannot_cancel_someone_elses_order(client):
    order_id = place(client, customer_id=1, days_ahead=3)

    assert cancel(client, order_id, customer_id=2).status_code == 404
    assert client.get(f"/orders/{order_id}").get_json()["status"] == "Scheduled"


@pytest.mark.parametrize("body", [{}, {"customer_id": "1"}])
def test_cancel_needs_the_customer(client, body):
    order_id = place(client, days_ahead=3)

    assert client.post(f"/orders/{order_id}/cancel", json=body).status_code == 404


def test_unknown_order(client):
    assert cancel(client, 999).status_code == 404


def test_cancelling_frees_the_delivery_window(client):
    ids = [place(client, days_ahead=3) for _ in range(advance.CAPACITY_PER_WINDOW)]
    full = client.post("/orders", json={
        "customer_id": 1, "restaurant_id": 1,
        "items": [{"item_id": 1, "quantity": 1}],
        "delivery_location": {"latitude": 43.4643, "longitude": -80.5204},
        "scheduled_for": {"date": (TODAY + timedelta(days=3)).isoformat(), "window": "6:00-6:30 PM"},
    })
    assert full.status_code == 409

    cancel(client, ids[0])

    assert place(client, days_ahead=3)  # the freed spot can be booked again


def test_cancelled_order_is_never_released_or_moved_by_the_kitchen(client, monkeypatch):
    order_id = place(client, days_ahead=1)
    cancel(client, order_id)
    monkeypatch.setattr(advance, "_today", lambda: TODAY + timedelta(days=2))

    assert client.get(f"/orders/{order_id}").get_json()["status"] == "Cancelled"
    assert client.patch(f"/orders/{order_id}/status",
                        json={"status": "Accepted"}).status_code == 400
    assert client.post(f"/orders/{order_id}/release").status_code == 409
