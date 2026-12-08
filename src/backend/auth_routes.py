"""Flask route for signing in.

  POST /login   body {"email": "...", "password": "..."}
                200 -> {"id", "email", "name", "role", ["restaurant_id"]}
                400 -> missing fields, 401 -> wrong email or password
"""

from flask import Blueprint, jsonify, request
from auth.user_service import authenticate

auth_bp = Blueprint("auth", __name__)


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        return jsonify({"error": "Enter your email and password."}), 400

    user = authenticate(email, password)

    # Same message for unknown email and wrong password, so the response
    # doesn't reveal which accounts exist.
    if user is None:
        return jsonify({"error": "That email and password don't match an account."}), 401

    return jsonify(user), 200
