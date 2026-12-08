import pytest

from app import app


@pytest.fixture
def client():
    app.config["TESTING"] = True
    with app.test_client() as client:
        yield client


@pytest.mark.parametrize(
    "email, password, role",
    [
        ("urvin@mukmuk.ca", "customer123", "customer"),
        ("pizza@mukmuk.ca", "restaurant123", "restaurant"),
        ("emir@mukmuk.ca", "driver123", "driver"),
    ],
)
def test_login_returns_role_for_each_demo_account(client, email, password, role):
    response = client.post("/login", json={"email": email, "password": password})

    assert response.status_code == 200
    data = response.get_json()
    assert data["role"] == role
    assert data["email"] == email


def test_login_never_returns_password_hash(client):
    response = client.post(
        "/login", json={"email": "urvin@mukmuk.ca", "password": "customer123"}
    )

    data = response.get_json()
    assert "password_hash" not in data
    assert "password" not in data


def test_restaurant_login_includes_its_restaurant(client):
    response = client.post(
        "/login", json={"email": "burger@mukmuk.ca", "password": "restaurant123"}
    )

    assert response.get_json()["restaurant_id"] == 2


def test_login_email_is_case_and_space_insensitive(client):
    response = client.post(
        "/login", json={"email": "  Urvin@MukMuk.ca ", "password": "customer123"}
    )

    assert response.status_code == 200


def test_wrong_password_is_rejected(client):
    response = client.post(
        "/login", json={"email": "urvin@mukmuk.ca", "password": "nope"}
    )

    assert response.status_code == 401
    assert "error" in response.get_json()


def test_unknown_email_gets_same_error_as_wrong_password(client):
    wrong_pw = client.post("/login", json={"email": "urvin@mukmuk.ca", "password": "x"})
    unknown = client.post("/login", json={"email": "nobody@mukmuk.ca", "password": "x"})

    assert unknown.status_code == 401
    assert unknown.get_json() == wrong_pw.get_json()


@pytest.mark.parametrize("body", [{}, {"email": "urvin@mukmuk.ca"}, {"password": "x"}])
def test_missing_fields_are_rejected(client, body):
    response = client.post("/login", json=body)

    assert response.status_code == 400


def test_no_json_body_is_rejected(client):
    response = client.post("/login", data="not json", content_type="text/plain")

    assert response.status_code == 400
