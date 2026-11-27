import os
import sys
import tempfile
import subprocess

from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS

from ollama_service import OllamaService
from speech_processor import SpeechRecognizer
from code_analyzer import CodeAnalyzer
from user_profiles import UserProfileManager


# This assumes app.py is inside the backend directory and frontend is its sibling.
FRONTEND_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "frontend")
)

app = Flask(__name__, static_folder=FRONTEND_DIR)
CORS(app)

# Ollama must be installed and its local service must be running.
# The model must already be downloaded with: ollama pull qwen3.5:4b
ollama_service = OllamaService(model="qwen3.5:4b")

speech_recognizer = SpeechRecognizer()
code_analyzer = CodeAnalyzer()
user_profile_manager = UserProfileManager()


@app.route("/", defaults={"path": "index.html"})
@app.route("/<path:path>")
def serve_frontend(path):
    requested_path = os.path.join(app.static_folder, path)
    if path and os.path.isfile(requested_path):
        return send_from_directory(app.static_folder, path)
    return send_from_directory(app.static_folder, "index.html")


@app.route("/api/generate_test_cases", methods=["POST"])
def generate_test_cases():
    data = request.get_json(silent=True) or {}
    code = data.get("code", "")
    language = data.get("language", "python")

    if not code.strip():
        return jsonify({"status": "error", "error": "Code cannot be empty"}), 400

    try:
        test_cases = ollama_service.generate_test_cases(code, language)
        return jsonify({"status": "success", "test_cases": test_cases})
    except Exception:
        app.logger.exception("Test-case generation failed")
        return jsonify({
            "status": "error",
            "error": "Could not generate test cases. Check that Ollama is running."
        }), 500


@app.route("/api/generate_documentation", methods=["POST"])
def generate_documentation():
    data = request.get_json(silent=True) or {}
    code = data.get("code", "")
    language = data.get("language", "python")

    if not code.strip():
        return jsonify({"status": "error", "error": "Code cannot be empty"}), 400

    try:
        documentation = ollama_service.generate_documentation(code, language)
        return jsonify({"status": "success", "documentation": documentation})
    except Exception:
        app.logger.exception("Documentation generation failed")
        return jsonify({
            "status": "error",
            "error": "Could not generate documentation. Check that Ollama is running."
        }), 500


@app.route("/api/process_voice", methods=["POST"])
def process_voice():
    audio_data = request.files.get("audio")
    user_id = request.form.get("user_id")

    if audio_data is None:
        return jsonify({"status": "error", "error": "Audio file is required"}), 400

    try:
        text = speech_recognizer.transcribe(audio_data)
        user_context = user_profile_manager.get_user_context(user_id)
        response = ollama_service.generate_code_response(text, user_context)

        return jsonify({"text": text, "response": response})
    except Exception:
        app.logger.exception("Voice processing failed")
        return jsonify({
            "status": "error",
            "error": "Could not process the voice request. Check the Flask terminal."
        }), 500


@app.route("/api/format_code", methods=["POST"])
def format_code():
    data = request.get_json(silent=True) or {}
    code = data.get("code", "")
    language = data.get("language", "python")

    if not code.strip():
        return jsonify({"status": "error", "error": "Code cannot be empty"}), 400

    try:
        formatted_code = ollama_service.format_code(code, language)
        return jsonify({"status": "success", "formatted_code": formatted_code})
    except Exception:
        app.logger.exception("Code formatting failed")
        return jsonify({
            "status": "error",
            "error": "Could not format code. Check that Ollama is running."
        }), 500


@app.route("/api/explain_code", methods=["POST"])
def explain_code():
    data = request.get_json(silent=True) or {}
    code = data.get("code", "")
    language = data.get("language", "python")

    if not code.strip():
        return jsonify({"status": "error", "error": "Code cannot be empty"}), 400

    try:
        explanation = ollama_service.explain_code(code, language)
        return jsonify({"status": "success", "explanation": explanation})
    except Exception:
        app.logger.exception("Code explanation failed")
        return jsonify({
            "status": "error",
            "error": "Could not explain code. Check that Ollama is running."
        }), 500


@app.route("/api/improve_code", methods=["POST"])
def improve_code():
    data = request.get_json(silent=True) or {}
    code = data.get("code", "")
    language = data.get("language", "python")

    if not code.strip():
        return jsonify({"status": "error", "error": "Code cannot be empty"}), 400

    try:
        improved_code, explanation = ollama_service.improve_code(code, language)
        return jsonify({
            "status": "success",
            "improved_code": improved_code,
            "explanation": explanation
        })
    except Exception:
        app.logger.exception("Code improvement failed")
        return jsonify({
            "status": "error",
            "error": "Could not improve code. Check that Ollama is running."
        }), 500


@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.get_json(silent=True) or {}
    query = data.get("query", "").strip()
    language = data.get("language", "python")

    if not query:
        return jsonify({"status": "error", "error": "Message cannot be empty"}), 400

    try:
        response = ollama_service.answer_general_question(query, language)
        return jsonify({"status": "success", "response": response})
    except Exception:
        app.logger.exception("Chat request failed")
        return jsonify({
            "status": "error",
            "error": "Failed to generate AI response. Check that Ollama is running."
        }), 500


@app.route("/api/analyze_code", methods=["POST"])
def analyze_code():
    data = request.get_json(silent=True) or {}
    code = data.get("code", "")
    language = data.get("language", "python")

    if not code.strip():
        return jsonify({"status": "error", "error": "Code cannot be empty"}), 400

    try:
        # Keep deterministic/static analysis separate from the LLM review.
        analysis = code_analyzer.analyze(code, language)
        suggestions = ollama_service.get_code_improvements(code, language)
        return jsonify({"analysis": analysis, "suggestions": suggestions})
    except Exception:
        app.logger.exception("Code analysis failed")
        return jsonify({
            "status": "error",
            "error": "Could not analyse code. Check that Ollama is running."
        }), 500


@app.route("/api/get_preferences", methods=["GET"])
def get_preferences():
    user_id = request.args.get("user_id")

    if not user_id:
        return jsonify({"error": "User ID is required"}), 400

    preferences = user_profile_manager.get_user_context(user_id)
    return jsonify({"status": "success", "preferences": preferences})


@app.route("/api/run_code", methods=["POST"])
def run_code():
    """Execute a Python snippet locally and return its captured output."""
    # Do not expose code execution to other machines or cross-origin websites.
    if request.remote_addr not in {"127.0.0.1", "::1", "::ffff:127.0.0.1"}:
        return jsonify({"status": "error", "error": "Code execution is available only from this computer."}), 403
    origin = request.headers.get("Origin")
    if origin and origin.rstrip("/") != request.host_url.rstrip("/"):
        return jsonify({"status": "error", "error": "Cross-origin code execution is not allowed."}), 403

    data = request.get_json(silent=True) or {}
    code = data.get("code", "")
    stdin_text = data.get("stdin", "")

    if not isinstance(code, str) or not code.strip():
        return jsonify({"status": "error", "error": "There is no code to run."}), 400
    if len(code.encode("utf-8")) > 100_000:
        return jsonify({"status": "error", "error": "Code exceeds the 100 KB execution limit."}), 413
    if not isinstance(stdin_text, str) or len(stdin_text) > 10_000:
        return jsonify({"status": "error", "error": "Program input is too large."}), 400

    filename = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", suffix=".py",
            prefix="ide_run_", delete=False
        ) as temp_file:
            temp_file.write(code)
            filename = temp_file.name

        completed = subprocess.run(
            [sys.executable, "-u", filename],
            input=stdin_text,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            cwd=FRONTEND_DIR if os.path.isdir(FRONTEND_DIR) else None,
            timeout=10,
            shell=False
        )
        return jsonify({
            "status": "success",
            "stdout": completed.stdout[-200_000:],
            "stderr": completed.stderr[-200_000:],
            "return_code": completed.returncode,
            "timed_out": False
        })
    except subprocess.TimeoutExpired as exc:
        stdout = exc.stdout or ""
        stderr = exc.stderr or ""
        if isinstance(stdout, bytes):
            stdout = stdout.decode("utf-8", errors="replace")
        if isinstance(stderr, bytes):
            stderr = stderr.decode("utf-8", errors="replace")
        return jsonify({
            "status": "success",
            "stdout": stdout[-200_000:],
            "stderr": (stderr + "\nExecution stopped: time limit of 10 seconds exceeded.")[-200_000:],
            "return_code": None,
            "timed_out": True
        })
    except Exception:
        app.logger.exception("Code execution failed")
        return jsonify({
            "status": "error",
            "error": "Could not execute this program. Check the Flask server console."
        }), 500
    finally:
        if filename and os.path.exists(filename):
            try:
                os.remove(filename)
            except OSError:
                app.logger.warning("Could not remove temporary execution file: %s", filename)


if __name__ == "__main__":
    app.run(debug=True)
