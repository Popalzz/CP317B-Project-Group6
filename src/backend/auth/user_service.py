"""AUTH-1 demo accounts and sign-in.

Demo-level authentication for the final submission: accounts are kept in
memory and passwords are stored only as salted hashes (Werkzeug, which ships
with Flask). The frontend uses the returned role to show only that user's
screens. The other API routes do not check who is calling yet, so this is
role-based navigation, not a security boundary.
"""

from werkzeug.security import check_password_hash, generate_password_hash

ROLES = ("customer", "restaurant", "driver", "admin")

# Demo passwords (also shown on the sign-in page):
#   urvin@mukmuk.ca    customer123
#   pizza@mukmuk.ca   restaurant123   (owner_id 101 -> Pizza Palace, restaurant 1)
#   burger@mukmuk.ca  restaurant123   (owner_id 102 -> Burger Fact, restaurant 2)
#   emir@mukmuk.ca     driver123
#   admin@mukmuk.ca   admin123      (Group 6 admin: reviews complaints)
users = {
    "urvin@mukmuk.ca": {
        "id": 1,
        "name": "Urvin Agary",
        "role": "customer",
        "password_hash": generate_password_hash("customer123"),
    },
    "pizza@mukmuk.ca": {
        "id": 101,
        "name": "Pizza Palace",
        "role": "restaurant",
        "restaurant_id": 1,
        "password_hash": generate_password_hash("restaurant123"),
    },
    "burger@mukmuk.ca": {
        "id": 102,
        "name": "Burger Fact",
        "role": "restaurant",
        "restaurant_id": 2,
        "password_hash": generate_password_hash("restaurant123"),
    },
    "emir@mukmuk.ca": {
        "id": 1,
        "name": "Emir Sed",
        "role": "driver",
        "password_hash": generate_password_hash("driver123"),
    },
    "admin@mukmuk.ca": {
        "id": 1,
        "name": "Group 6 Admin",
        "role": "admin",
        "password_hash": generate_password_hash("admin123"),
    },
}


def public_user(email, user):
    """The user as sent to the browser: never includes the password hash."""
    data = {
        "id": user["id"],
        "email": email,
        "name": user["name"],
        "role": user["role"],
    }
    if "restaurant_id" in user:
        data["restaurant_id"] = user["restaurant_id"]
    return data


def authenticate(email, password):
    """Return the public user for a correct email/password, otherwise None.

    Emails are matched case-insensitively and ignore surrounding spaces.
    """
    if not isinstance(email, str) or not isinstance(password, str):
        return None

    key = email.strip().lower()
    user = users.get(key)

    if user is None or not check_password_hash(user["password_hash"], password):
        return None

    return public_user(key, user)
