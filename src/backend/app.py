import math
from distance_utils import calculate_dist
from flask import Flask, jsonify, request
from api_routes import order_bp
from schedule_routes import schedule_bp
from auth_routes import auth_bp
from complaint_routes import complaint_bp
from restaurants import get_restaurants as get_all_restaurants


app = Flask(__name__)
app.register_blueprint(order_bp)
app.register_blueprint(schedule_bp)
app.register_blueprint(auth_bp)
app.register_blueprint(complaint_bp)
#temp restaurants for testing

# Home endpoint
@app.route("/")
def home():
	return jsonify({
		"message": "Food Delivery System API is running"
	})

#Restaurant browse endpoint
@app.route("/restaurants", methods=["GET"])
def get_restaurants():
	customer_lat = request.args.get("lat", type=float)
	customer_lon = request.args.get("lon", type=float)
	
	if customer_lat is None or customer_lon is None:
		return jsonify({"error": "Missing or invalid coordinates"}), 400
	
	if customer_lat < -90 or customer_lat > 90:
		return jsonify({"error": "Coordinates out of range"}), 400

	if customer_lon < -180 or customer_lon > 180:
		return jsonify({"error": "Coordinates out of range"}), 400

	if math.isfinite(customer_lat) is not True or math.isfinite(customer_lon) is not True:
		return jsonify({"error": "Invalid coordinates"}), 400

	eligible_rest = []
		
	for restaurant_id, restaurant in get_all_restaurants().items():
		if not restaurant["is_open"]:
			continue

		distance = calculate_dist(
			customer_lat, customer_lon,
			restaurant["latitude"], restaurant["longitude"]
		)

		if distance <= 35:
			eligible_rest.append({
				"id": restaurant_id,
				"name": restaurant["name"],
				"latitude": restaurant["latitude"],
				"longitude": restaurant["longitude"],
			})	
	return jsonify(eligible_rest)

print("test distance", calculate_dist(43.45, -80.49, 43.45, -80.49))
if __name__ == "__main__":
	app.run(debug=True, port=5001)

