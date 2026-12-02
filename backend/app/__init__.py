import os
from flask import Flask, jsonify, send_from_directory
from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import JWTManager
from flask_migrate import Migrate
from flask_cors import CORS

db, jwt, migrate = SQLAlchemy(), JWTManager(), Migrate()

class ApiError(Exception):
    def __init__(self, msg, code=400): self.msg, self.code = msg, code

def create_app():
    app = Flask(__name__)
    app.config.update(
        SQLALCHEMY_DATABASE_URI=os.environ["DATABASE_URL"],
        JWT_SECRET_KEY=os.environ["JWT_SECRET_KEY"],
        JWT_ACCESS_TOKEN_EXPIRES=60 * 60 * 24)
    CORS(app, origins=os.getenv("CORS_ORIGIN", "http://localhost:5173"))
    db.init_app(app); jwt.init_app(app); migrate.init_app(app, db)
    from .routes import bp
    app.register_blueprint(bp, url_prefix="/api")
    dist = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "dist"))
    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def spa(path):  # serve the built React app; client-side routes fall back to index.html
        if path.startswith("api/"): return jsonify(error="Not found"), 404
        if path and os.path.isfile(os.path.join(dist, path)): return send_from_directory(dist, path)
        if not os.path.isfile(os.path.join(dist, "index.html")): return "Frontend not built. Run: cd frontend && npm install && npm run build", 404
        return send_from_directory(dist, "index.html")
    @app.errorhandler(ApiError)
    def api_err(e): return jsonify(error=e.msg), e.code
    @app.errorhandler(404)
    def nf(e): return jsonify(error="Not found"), 404
    return app
