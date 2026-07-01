import os
from flask import Flask, request, jsonify

app = Flask(__name__)

API_KEY = os.environ.get("API_KEY", "postman")

# In-memory data store with seed data
vehicles = [
    {"id": 1, "nickName": "The Lisa Marie", "vin": "4M2DV11W4RDJ53329", "make": "Mercury", "model": "Villager", "year": "1994", "miles": 159864},
    {"id": 2, "nickName": "Dolly", "vin": "JN8AZ2KR1AT169594", "make": "Nissan", "model": "Cube", "year": "2010", "miles": 59000},
    {"id": 3, "nickName": "Fred", "vin": "JN8AZ2KR1AT169545", "make": "Ford", "model": "Explorer", "year": "2016", "miles": 6400}
]

next_id = 4


def authenticate():
    """Check for valid API key in X-API-Key header."""
    api_key = request.headers.get("X-API-Key")
    if not api_key or api_key != API_KEY:
        return False
    return True


@app.before_request
def check_auth():
    if not authenticate():
        return jsonify({"message": "Unauthorized. Invalid or missing API key."}), 401


@app.route("/vehicles", methods=["GET"])
def get_vehicles():
    try:
        return jsonify(vehicles), 200
    except Exception:
        return jsonify({"message": "An unexpected error occurred."}), 500


@app.route("/vehicles", methods=["POST"])
def create_vehicle():
    global next_id
    try:
        data = request.get_json()

        if not data or "vin" not in data:
            return jsonify({"message": "Request body missing required attribute: vin"}), 400

        # Check for duplicate VIN
        for v in vehicles:
            if v["vin"] == data["vin"]:
                return jsonify({"message": f"Vehicle with VIN {data['vin']} already exists. Existing vehicle ID: {v['id']}"}), 409

        new_vehicle = {
            "id": next_id,
            "nickName": data.get("nickName", ""),
            "vin": data["vin"],
            "make": data.get("make", ""),
            "model": data.get("model", ""),
            "year": data.get("year", ""),
            "miles": data.get("miles", 0)
        }
        next_id += 1
        vehicles.append(new_vehicle)
        return jsonify(new_vehicle), 201
    except Exception:
        return jsonify({"message": "An unexpected error occurred."}), 500


@app.route("/vehicles/<int:id>", methods=["GET"])
def get_vehicle(id):
    try:
        for v in vehicles:
            if v["id"] == id:
                return jsonify(v), 200
        return jsonify({"message": f"Vehicle with id: {id} not found."}), 404
    except Exception:
        return jsonify({"message": "An unexpected error occurred."}), 500


@app.route("/vehicles/<int:id>", methods=["PATCH"])
def update_vehicle(id):
    try:
        data = request.get_json()
        if data is None:
            return jsonify({"message": "Bad request body."}), 400

        for v in vehicles:
            if v["id"] == id:
                # Only update fields that are provided
                for key in data:
                    if key in v and key != "id":
                        v[key] = data[key]
                return jsonify(v), 200

        return jsonify({"message": f"Vehicle with id: {id} not found."}), 404
    except Exception:
        return jsonify({"message": "An unexpected error occurred."}), 500


@app.route("/vehicles/<int:id>", methods=["DELETE"])
def delete_vehicle(id):
    try:
        global vehicles
        for i, v in enumerate(vehicles):
            if v["id"] == id:
                vehicles.pop(i)
                return "", 204
        return jsonify({"message": f"Vehicle with id: {id} not found."}), 404
    except Exception:
        return jsonify({"message": "An unexpected error occurred."}), 500


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
