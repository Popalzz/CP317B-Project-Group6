"""Flask routes for complaints (ADM-1).

  GET   /complaints/categories            -> list of complaint categories
  POST  /complaints                       body {customer_id, order_id, category, details}
  GET   /complaints?customer_id=1         -> that customer's complaints
  GET   /complaints?status=Open           -> admin list (all customers), optional status
  GET   /complaints/summary               -> counts per restaurant (admin)
  GET   /restaurants/<id>/complaints      -> complaints about one restaurant,
                                             without customer names (restaurant view)
  PATCH /complaints/<id>                  body {action, note}
        action: start_review | resolve | dismiss | reopen (resolve/dismiss need a note)
"""

from flask import Blueprint, jsonify, request
from complaints import complaint_service as svc

complaint_bp = Blueprint("complaints", __name__)


def _error(err):
    message, status = err
    return jsonify({"error": message}), status


@complaint_bp.route("/complaints/categories", methods=["GET"])
def categories():
    return jsonify(list(svc.CATEGORIES)), 200


@complaint_bp.route("/complaints", methods=["POST"])
def create():
    data = request.get_json(silent=True) or {}
    complaint, err = svc.create_complaint(
        data.get("customer_id"), data.get("order_id"), data.get("category"), data.get("details")
    )
    if err:
        return _error(err)
    return jsonify(complaint), 201


@complaint_bp.route("/complaints", methods=["GET"])
def list_all():
    customer_id = request.args.get("customer_id", type=int)
    status = request.args.get("status")
    if status is not None and status not in svc.STATUSES:
        return jsonify({"error": f"status must be one of: {', '.join(svc.STATUSES)}"}), 400
    return jsonify(svc.list_complaints(customer_id=customer_id, status=status)), 200


@complaint_bp.route("/complaints/summary", methods=["GET"])
def summary():
    return jsonify(svc.summary_by_restaurant()), 200


@complaint_bp.route("/complaints/<int:complaint_id>", methods=["PATCH"])
def update(complaint_id):
    data = request.get_json(silent=True) or {}
    complaint, err = svc.update_complaint(complaint_id, data.get("action"), data.get("note", ""))
    if err:
        return _error(err)
    return jsonify(complaint), 200


@complaint_bp.route("/restaurants/<int:restaurant_id>/complaints", methods=["GET"])
def restaurant_complaints(restaurant_id):
    return jsonify(svc.for_restaurant(restaurant_id)), 200
