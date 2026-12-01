from flask import Blueprint, jsonify, request
from orders import schedule_service

schedule_bp = Blueprint("schedule", __name__)


@schedule_bp.route("/schedule-slots", methods=["GET"])
def get_slots():
    restaurant_id = request.args.get("restaurant_id", type=int)
    weekday = request.args.get("weekday", type=int)
    if restaurant_id is None or weekday is None or weekday < 0 or weekday > 6:
        return jsonify({"error": "Invalid restaurant or weekday"}), 400
    return jsonify(schedule_service.get_slots(restaurant_id, weekday))


@schedule_bp.route("/schedules", methods=["POST"])
def create_schedule():
    data = request.get_json(silent=True) or {}
    schedule, error = schedule_service.create_schedule(
        data.get("customer_id"),
        data.get("restaurant_id"),
        data.get("restaurant_name", ""),
        data.get("items"),
        data.get("delivery_location"),
        data.get("weekday"),
        data.get("window"),
        data.get("payment_label", "Saved card (demo)"),
    )
    if error:
        return jsonify({"error": error}), (409 if "full" in error else 400)
    return jsonify(schedule), 201


@schedule_bp.route("/schedules", methods=["GET"])
def list_schedules():
    customer_id = request.args.get("customer_id", type=int)
    return jsonify(schedule_service.list_schedules(customer_id))


@schedule_bp.route("/schedules/<int:schedule_id>", methods=["PATCH"])
def update_schedule(schedule_id):
    action = (request.get_json(silent=True) or {}).get("action")
    schedule, error = schedule_service.update_schedule(schedule_id, action)
    if error:
        return jsonify({"error": error}), (404 if error == "Schedule not found" else 400)
    return jsonify(schedule)


# Demo only: pretend the delivery day has arrived
@schedule_bp.route("/schedules/run-demo", methods=["POST"])
def run_demo():
    return jsonify(schedule_service.run_due_orders_demo()), 201
