"""Kitchen dish names, sold-out dishes, and restaurants seeing their complaints."""

import pytest

from app import app
from complaints.complaint_service import complaints
from menus.menu_service import menus
from orders.order_service import orders


@pytest.fixture
def client():
    app.config["TESTING"] = True
    with app.test_client() as client:
        orders.clear()
        complaints.clear()
        yield client
        # menus are module-level demo data: put every dish back on sale
        for menu in menus.values():
            for item in menu.values():
                item["available"] = True


def place(client, restaurant_id=1, item_id=1, customer_id=1):
    return client.post("/orders", json={
        "customer_id": customer_id,
        "restaurant_id": restaurant_id,
        "items": [{"item_id": item_id, "quantity": 1}],
        "delivery_location": {"latitude": 43.4643, "longitude": -80.5204},
    })


def set_available(client, available, restaurant_id=1, item_id=1):
    return client.patch(f"/restaurants/{restaurant_id}/menu/{item_id}",
                        json={"available": available})


# ---------- Kitchen sees dish names ----------

def test_kitchen_orders_include_dish_names(client):
    place(client, item_id=2)

    order = client.get("/restaurants/1/orders").get_json()["orders"][0]

    assert order["items"][0]["name"] == "Pepperoni Pizza"


# ---------- Sold out ----------

def test_restaurant_can_mark_a_dish_sold_out_and_back(client):
    response = set_available(client, False)

    assert response.status_code == 200
    assert response.get_json()["available"] is False
    menu = client.get("/restaurants/1/menu").get_json()["items"]
    assert [i["available"] for i in menu if i["id"] == 1] == [False]

    set_available(client, True)
    menu = client.get("/restaurants/1/menu").get_json()["items"]
    assert [i["available"] for i in menu if i["id"] == 1] == [True]


def test_sold_out_dish_cannot_be_ordered(client):
    set_available(client, False)

    assert place(client, item_id=1).status_code == 400
    assert place(client, item_id=2).status_code == 201  # the rest of the menu still works


@pytest.mark.parametrize("value", ["false", 0, None])
def test_available_must_be_true_or_false(client, value):
    assert set_available(client, value).status_code == 400


def test_unknown_dish_or_restaurant(client):
    assert set_available(client, False, item_id=99).status_code == 404
    assert set_available(client, False, restaurant_id=999).status_code == 404


# ---------- Restaurants see complaints about them ----------

def file_complaint(client, restaurant_id):
    order_id = place(client, restaurant_id=restaurant_id).get_json()["order_id"]
    return client.post("/complaints", json={
        "customer_id": 1, "order_id": order_id,
        "category": "Food quality", "details": "The food arrived cold.",
    }).get_json()


def test_restaurant_sees_only_its_own_complaints(client):
    mine = file_complaint(client, 1)
    file_complaint(client, 2)

    data = client.get("/restaurants/1/complaints").get_json()

    assert [c["complaint_id"] for c in data] == [mine["complaint_id"]]


def test_restaurant_view_hides_who_complained(client):
    file_complaint(client, 1)

    complaint = client.get("/restaurants/1/complaints").get_json()[0]

    assert "customer_name" not in complaint
    assert "customer_id" not in complaint
    assert complaint["details"] == "The food arrived cold."


def test_restaurant_sees_the_admin_outcome(client):
    c = file_complaint(client, 1)
    client.patch(f"/complaints/{c['complaint_id']}", json={"action": "resolve", "note": "Refunded."})

    complaint = client.get("/restaurants/1/complaints").get_json()[0]

    assert complaint["status"] == "Resolved"
    assert complaint["admin_note"] == "Refunded."
