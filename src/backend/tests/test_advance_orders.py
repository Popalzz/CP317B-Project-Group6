from datetime import date, timedelta

import pytest

from app import app
from orders import advance_order_service as advance
from orders.order_service import orders

TODAY = date(2026, 12, 9)


def day(n):
    """The date n days after TODAY, as the API expects it."""
    return (TODAY + timedelta(days=n)).isoformat()


@pytest.fixture
def client(monkeypatch):
    app.config["TESTING"] = True
    monkeypatch.setattr(advance, "_today", lambda: TODAY)
    with app.test_client() as client:
        orders.clear()
        yield client


def order_body(scheduled_for=None, quantity=2, **extra):
    body = {
        "customer_id": 1,
        "restaurant_id": 1,
        "items": [{"item_id": 1, "quantity": quantity}],
        "delivery_location": {"latitude": 43.4643, "longitude": -80.5204},
    }
    if scheduled_for is not None:
        body["scheduled_for"] = scheduled_for
    body.update(extra)
    return body


def place(client, days_ahead=None, window="6:00-6:30 PM", **kw):
    scheduled = None if days_ahead is None else {"date": day(days_ahead), "window": window}
    return client.post("/orders", json=order_body(scheduled, **kw))


# ---------- Discount rule ----------

@pytest.mark.parametrize(
    "days_ahead, percent",
    [(0, 0), (1, 5), (2, 5), (3, 15), (6, 15), (7, 15), (8, 0)],
)
def test_discount_tiers(days_ahead, percent):
    assert advance.discount_percent(days_ahead) == percent


def test_discount_rounds_to_cents():
    assert advance.apply_discount(25.98, 15) == (3.9, 22.08)


# ---------- Placing orders ----------

def test_asap_order_is_unchanged_full_price(client):
    data = place(client).get_json()

    assert data["status"] == "Pending"
    assert data["scheduled_for"] is None
    assert data["discount"] == 0
    assert data["total"] == data["subtotal"]


@pytest.mark.parametrize("days_ahead, percent", [(1, 5), (2, 5), (3, 15), (7, 15)])
def test_scheduled_order_gets_discount_for_days_ahead(client, days_ahead, percent):
    response = place(client, days_ahead)

    data = response.get_json()
    assert response.status_code == 201
    assert data["status"] == "Scheduled"
    assert data["scheduled_for"] == {"date": day(days_ahead), "window": "6:00-6:30 PM"}
    assert data["discount_percent"] == percent
    assert data["discount"] == round(data["subtotal"] * percent / 100, 2)
    assert data["total"] == round(data["subtotal"] - data["discount"], 2)


def test_browser_cannot_choose_its_own_discount_or_total(client):
    response = client.post(
        "/orders",
        json=order_body({"date": day(1), "window": "6:00-6:30 PM"},
                        discount_percent=90, discount=100, total=0.01),
    )

    data = response.get_json()
    assert data["discount_percent"] == 5
    assert data["total"] > 1


@pytest.mark.parametrize("days_ahead", [0, -1])
def test_cannot_schedule_for_today_or_the_past(client, days_ahead):
    response = place(client, days_ahead)

    assert response.status_code == 400
    assert "tomorrow or later" in response.get_json()["error"]


def test_cannot_schedule_more_than_seven_days_ahead(client):
    response = place(client, 8)

    assert response.status_code == 400


@pytest.mark.parametrize(
    "scheduled_for",
    [
        {"date": "12/12/2026", "window": "6:00-6:30 PM"},
        {"date": None, "window": "6:00-6:30 PM"},
        {"window": "6:00-6:30 PM"},
        "tomorrow",
    ],
)
def test_bad_dates_are_rejected(client, scheduled_for):
    response = client.post("/orders", json=order_body(scheduled_for))

    assert response.status_code == 400


def test_unknown_window_is_rejected(client):
    assert place(client, 3, window="3:00 AM").status_code == 400


def test_full_window_is_rejected_but_others_are_open(client):
    for _ in range(advance.CAPACITY_PER_WINDOW):
        assert place(client, 3).status_code == 201

    full = place(client, 3)
    other_window = place(client, 3, window="5:00-5:30 PM")
    other_day = place(client, 4)

    assert full.status_code == 409
    assert other_window.status_code == 201
    assert other_day.status_code == 201


def test_invalid_order_still_rejected_when_scheduled(client):
    response = place(client, 3, quantity=0)

    assert response.status_code == 400


# ---------- Options for the customer ----------

def test_options_list_next_seven_days_with_discounts_and_spots(client):
    place(client, 3)

    data = client.get("/restaurants/1/schedule-ahead").get_json()

    assert data["today"] == TODAY.isoformat()
    assert [d["date"] for d in data["days"]] == [day(n) for n in range(1, 8)]
    assert [d["discount_percent"] for d in data["days"]] == [5, 5, 15, 15, 15, 15, 15]
    windows = {w["window"]: w["spots_left"] for w in data["days"][2]["windows"]}
    assert windows["6:00-6:30 PM"] == advance.CAPACITY_PER_WINDOW - 1
    assert windows["5:00-5:30 PM"] == advance.CAPACITY_PER_WINDOW


def test_options_for_unknown_restaurant(client):
    assert client.get("/restaurants/999/schedule-ahead").status_code == 404


# ---------- Kitchen flow ----------

def test_scheduled_order_cannot_skip_ahead_in_the_kitchen(client):
    order_id = place(client, 3).get_json()["order_id"]

    response = client.patch(f"/orders/{order_id}/status", json={"status": "Accepted"})

    assert response.status_code == 400


def test_scheduled_order_is_not_offered_to_drivers(client):
    place(client, 3)

    assert client.get("/deliveries/available").get_json()["deliveries"] == []


def test_order_is_released_when_its_day_arrives(client, monkeypatch):
    order_id = place(client, 2).get_json()["order_id"]

    assert client.get(f"/orders/{order_id}").get_json()["status"] == "Scheduled"

    monkeypatch.setattr(advance, "_today", lambda: TODAY + timedelta(days=2))
    kitchen = client.get("/restaurants/1/orders").get_json()["orders"]

    assert kitchen[0]["status"] == "Pending"
    assert kitchen[0]["discount_percent"] == 5  # discount kept after release


def test_restaurant_can_start_a_scheduled_order_early_demo(client):
    order_id = place(client, 5).get_json()["order_id"]

    response = client.post(f"/orders/{order_id}/release")

    assert response.status_code == 200
    assert response.get_json()["status"] == "Pending"
    assert client.patch(f"/orders/{order_id}/status",
                        json={"status": "Accepted"}).status_code == 200


def test_release_only_works_on_scheduled_orders(client):
    asap_id = place(client).get_json()["order_id"]

    assert client.post(f"/orders/{asap_id}/release").status_code == 409
    assert client.post("/orders/999/release").status_code == 404
