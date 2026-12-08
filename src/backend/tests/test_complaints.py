import pytest

from app import app
from auth.user_service import users
from complaints.complaint_service import complaints
from orders.order_service import orders


@pytest.fixture
def client():
    app.config["TESTING"] = True
    with app.test_client() as client:
        orders.clear()
        complaints.clear()
        yield client


def place_order(client, customer_id=1, restaurant_id=1):
    response = client.post(
        "/orders",
        json={
            "customer_id": customer_id,
            "restaurant_id": restaurant_id,
            "items": [{"item_id": 1, "quantity": 1}],
            "delivery_location": {"latitude": 43.4643, "longitude": -80.5204},
        },
    )
    assert response.status_code == 201
    return response.get_json()["order_id"]


def file_complaint(client, order_id, customer_id=1, category="Food quality",
                   details="The pizza arrived cold and soggy."):
    return client.post(
        "/complaints",
        json={"customer_id": customer_id, "order_id": order_id,
              "category": category, "details": details},
    )


# ---------- Filing a complaint (customer) ----------

def test_customer_can_file_complaint_about_their_order(client):
    order_id = place_order(client)

    response = file_complaint(client, order_id)

    assert response.status_code == 201
    data = response.get_json()
    assert data["status"] == "Open"
    assert data["restaurant_id"] == 1
    assert data["restaurant_name"] == "Pizza Palace"
    # Name comes from the accounts in auth/user_service.py, whatever they're called
    customer_names = [u["name"] for u in users.values() if u["role"] == "customer" and u["id"] == 1]
    assert data["customer_name"] == customer_names[0]
    assert len(data["history"]) == 1


def test_restaurant_comes_from_the_order_not_the_request(client):
    order_id = place_order(client, restaurant_id=1)

    response = client.post(
        "/complaints",
        json={"customer_id": 1, "order_id": order_id, "restaurant_id": 2,
              "category": "Other", "details": "Trying to blame someone else."},
    )

    assert response.get_json()["restaurant_id"] == 1


def test_cannot_complain_about_someone_elses_order(client):
    order_id = place_order(client, customer_id=1)

    response = file_complaint(client, order_id, customer_id=2)

    assert response.status_code == 404


def test_unknown_order_is_rejected(client):
    assert file_complaint(client, 999).status_code == 404


@pytest.mark.parametrize("category", ["", "Bad vibes", None])
def test_category_must_be_from_the_list(client, category):
    order_id = place_order(client)

    assert file_complaint(client, order_id, category=category).status_code == 400


@pytest.mark.parametrize("details", ["", "too short", "x" * 1001, None])
def test_details_length_is_checked(client, details):
    order_id = place_order(client)

    assert file_complaint(client, order_id, details=details).status_code == 400


def test_one_open_complaint_per_order(client):
    order_id = place_order(client)
    file_complaint(client, order_id)

    response = file_complaint(client, order_id)

    assert response.status_code == 409


def test_new_complaint_allowed_once_previous_is_closed(client):
    order_id = place_order(client)
    first = file_complaint(client, order_id).get_json()
    client.patch(f"/complaints/{first['complaint_id']}",
                 json={"action": "resolve", "note": "Refunded."})

    assert file_complaint(client, order_id).status_code == 201


def test_customer_only_sees_their_own_complaints(client):
    mine = place_order(client, customer_id=1)
    theirs = place_order(client, customer_id=2)
    file_complaint(client, mine, customer_id=1)
    file_complaint(client, theirs, customer_id=2)

    data = client.get("/complaints?customer_id=1").get_json()

    assert [c["customer_id"] for c in data] == [1]


def test_categories_endpoint(client):
    data = client.get("/complaints/categories").get_json()

    assert "Late delivery" in data


# ---------- Reviewing complaints (admin) ----------

def test_admin_list_is_newest_first_and_filters_by_status(client):
    a = file_complaint(client, place_order(client)).get_json()
    b = file_complaint(client, place_order(client)).get_json()
    client.patch(f"/complaints/{a['complaint_id']}", json={"action": "start_review"})

    all_ids = [c["complaint_id"] for c in client.get("/complaints").get_json()]
    open_ids = [c["complaint_id"] for c in client.get("/complaints?status=Open").get_json()]

    assert all_ids == [b["complaint_id"], a["complaint_id"]]
    assert open_ids == [b["complaint_id"]]


def test_unknown_status_filter_is_rejected(client):
    assert client.get("/complaints?status=Lost").status_code == 400


def test_full_review_flow_records_history_and_note(client):
    cid = file_complaint(client, place_order(client)).get_json()["complaint_id"]

    client.patch(f"/complaints/{cid}", json={"action": "start_review"})
    response = client.patch(f"/complaints/{cid}",
                            json={"action": "resolve", "note": "  Refund issued.  "})

    data = response.get_json()
    assert response.status_code == 200
    assert data["status"] == "Resolved"
    assert data["admin_note"] == "Refund issued."
    assert [h["status"] for h in data["history"]] == ["Open", "In review", "Resolved"]


@pytest.mark.parametrize("action", ["resolve", "dismiss"])
def test_closing_needs_a_note_for_the_customer(client, action):
    cid = file_complaint(client, place_order(client)).get_json()["complaint_id"]

    response = client.patch(f"/complaints/{cid}", json={"action": action, "note": "  "})

    assert response.status_code == 400


def test_invalid_transitions_are_rejected(client):
    cid = file_complaint(client, place_order(client)).get_json()["complaint_id"]
    client.patch(f"/complaints/{cid}", json={"action": "dismiss", "note": "Not enough detail."})

    assert client.patch(f"/complaints/{cid}", json={"action": "start_review"}).status_code == 409
    assert client.patch(f"/complaints/{cid}", json={"action": "reopen"}).status_code == 200


def test_reopen_clears_the_reply_but_keeps_it_in_history(client):
    cid = file_complaint(client, place_order(client)).get_json()["complaint_id"]
    client.patch(f"/complaints/{cid}", json={"action": "resolve", "note": "Refunded."})

    data = client.patch(f"/complaints/{cid}", json={"action": "reopen"}).get_json()

    assert data["status"] == "In review"
    assert data["admin_note"] == ""
    assert data["history"][1]["note"] == "Refunded."


def test_unknown_action_and_complaint(client):
    cid = file_complaint(client, place_order(client)).get_json()["complaint_id"]

    assert client.patch(f"/complaints/{cid}", json={"action": "delete"}).status_code == 400
    assert client.patch("/complaints/999", json={"action": "resolve"}).status_code == 404


def test_summary_counts_unresolved_per_restaurant(client):
    file_complaint(client, place_order(client, restaurant_id=1))
    closed = file_complaint(client, place_order(client, restaurant_id=1)).get_json()
    file_complaint(client, place_order(client, restaurant_id=2))
    client.patch(f"/complaints/{closed['complaint_id']}",
                 json={"action": "dismiss", "note": "Duplicate."})

    rows = {r["restaurant_id"]: r for r in client.get("/complaints/summary").get_json()}

    assert rows[1]["total"] == 2 and rows[1]["unresolved"] == 1
    assert rows[2]["total"] == 1 and rows[2]["unresolved"] == 1


def test_admin_can_sign_in(client):
    response = client.post("/login", json={"email": "admin@mukmuk.ca", "password": "admin123"})

    assert response.status_code == 200
    assert response.get_json()["role"] == "admin"
