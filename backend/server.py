import os
import re
import io
import uuid
import base64
from datetime import datetime
from flask import Flask, jsonify, request, session, send_from_directory, g
from werkzeug.security import generate_password_hash, check_password_hash
from db import get_db, close_db, query_db, execute_db

try:
    import qrcode
except ImportError:
    qrcode = None

BACKEND_DIR = os.path.abspath(os.path.dirname(__file__))
FRONTEND_DIR = os.path.abspath(os.path.join(BACKEND_DIR, "..", "frontend"))
if not os.path.exists(FRONTEND_DIR):
    FRONTEND_DIR = os.path.abspath(os.path.join(BACKEND_DIR, ".."))

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")
app.secret_key = os.environ.get("SECRET_KEY", "eventsphere-super-secret-key-2026")
app.teardown_appcontext(close_db)

VALID_CATEGORIES = ("VIP", "Guest", "Speaker", "Sponsor", "Volunteer", "General")
PRIVILEGED_CATEGORIES = ("VIP", "Guest", "Speaker", "Sponsor", "Volunteer")

def create_system_notification(title, message, notif_type="general", module=None, record_id=None, role="all", user_id=None):
    """Safely insert a notification into notifications table for real activities."""
    try:
        execute_db("""
            INSERT INTO notifications (recipient_type, recipient_role, recipient_id, title, message, type, notification_type, related_module, related_record_id, is_read, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, datetime('now'))
        """, [role or 'organizer', role or 'all', user_id, title, message, notif_type, notif_type, module, record_id])
    except Exception as e:
        print(f"Error creating notification: {e}")

def get_current_admin_or_organizer():
    """Verify and retrieve current admin/organizer user context."""
    user_id = session.get("user_id")
    if user_id:
        user = query_db("SELECT * FROM users WHERE id = ?", [user_id], one=True)
        if user and user["role"].lower() in ["admin", "organizer"]:
            return user
    req_email = request.headers.get("X-User-Email") or request.args.get("email")
    if req_email:
        user = query_db("SELECT * FROM users WHERE LOWER(email) = ?", [req_email.strip().lower()], one=True)
        if user and user["role"].lower() in ["admin", "organizer"]:
            return user
    # Fallback to system admin for dev/testing consistency
    return query_db("SELECT * FROM users WHERE role IN ('admin', 'organizer') ORDER BY id ASC LIMIT 1", one=True)

# ═════════════════════════════════════════════════════════════════════════
# 1. FRONTEND STATIC FILE ROUTES
# ═════════════════════════════════════════════════════════════════════════

@app.route("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")

@app.route("/index.html")
def index_file():
    return send_from_directory(FRONTEND_DIR, "index.html")

@app.route("/dashboard.html")
def dashboard_file():
    return send_from_directory(FRONTEND_DIR, "dashboard.html")

@app.route("/events.html")
def events_file():
    return send_from_directory(FRONTEND_DIR, "events.html")

@app.route("/venues.html")
def venues_file():
    return send_from_directory(FRONTEND_DIR, "venues.html")

@app.route("/resources.html")
def resources_file():
    return send_from_directory(FRONTEND_DIR, "resources.html")

@app.route("/scheduling.html")
def scheduling_file():
    return send_from_directory(FRONTEND_DIR, "scheduling.html")

@app.route("/reports.html")
@app.route("/reports")
def reports_file():
    return send_from_directory(FRONTEND_DIR, "reports.html")

@app.route("/attendees.html")
@app.route("/attendees")
def attendees_file():
    return send_from_directory(FRONTEND_DIR, "attendees.html")

@app.route("/vendors.html")
@app.route("/vendors")
def vendors_file():
    return send_from_directory(FRONTEND_DIR, "vendors.html")

@app.route("/register.html")
@app.route("/signup.html")
@app.route("/register")
def register_file():
    return send_from_directory(FRONTEND_DIR, "register.html")

@app.route("/attendee-portal.html")
@app.route("/attendee-portal")
@app.route("/my-ticket")
@app.route("/my-ticket.html")
def attendee_portal_file():
    return send_from_directory(FRONTEND_DIR, "attendee-portal.html")

@app.route("/attendee-home.html")
@app.route("/attendee-home")
@app.route("/attendee-dashboard")
def attendee_home_file():
    return send_from_directory(FRONTEND_DIR, "attendee-home.html")

@app.route("/vendor-dashboard.html")
@app.route("/vendor-dashboard")
@app.route("/vendor-portal")
def vendor_dashboard_file():
    return send_from_directory(FRONTEND_DIR, "vendor-dashboard.html")

@app.route("/sponsors.html")
@app.route("/sponsors")
@app.route("/sponsor-dashboard.html")
@app.route("/sponsor-dashboard")
def sponsors_file():
    return send_from_directory(FRONTEND_DIR, "sponsors.html")

@app.route("/notifications.html")
@app.route("/notifications")
def notifications_file():
    return send_from_directory(FRONTEND_DIR, "notifications.html")


# ═════════════════════════════════════════════════════════════════════════
# 2. AUTHENTICATION & SESSION ROUTES
# ═════════════════════════════════════════════════════════════════════════

@app.route("/api/auth/register", methods=["POST"])
def auth_register():
    data = request.get_json() or {}
    name = data.get("name", "").strip()
    email = data.get("email", "").strip().lower()
    phone = data.get("phone", "").strip()
    gender = data.get("gender", "").strip()
    password = data.get("password", "")
    role = data.get("role", "organizer").lower()
    category = (data.get("category") or "General").strip()

    if not name or not email or not password:
        return jsonify({"success": False, "error": "Name, email, and password are required"}), 400

    if role not in ("organizer", "admin", "vendor", "attendee"):
        role = "organizer"

    # For attendee accounts: Category Eligibility Verification
    if role == "attendee":
        # Normalize category
        cat_match = "General"
        for c in VALID_CATEGORIES:
            if c.lower() == category.lower():
                cat_match = c
                break
        category = cat_match

        # Privileged categories: VIP, Guest, Speaker, Sponsor, Volunteer
        if category in PRIVILEGED_CATEGORIES:
            # Must verify that Admin/Organizer has pre-created an authorized attendee record matching phone or email
            auth_record = query_db("""
                SELECT a.id, a.name, a.email, a.phone, er.ticket_type
                FROM attendees a
                JOIN event_registrations er ON a.id = er.attendee_id
                WHERE (LOWER(a.email) = ? OR (a.phone != '' AND a.phone = ?))
                  AND LOWER(er.ticket_type) = LOWER(?)
                  AND er.status != 'Cancelled'
            """, [email, phone, category], one=True)

            if not auth_record:
                if category == "VIP":
                    err_msg = "You are not a VIP. Please log in with a Guest account or continue with General registration."
                else:
                    err_msg = f"You are not registered as a {category}."
                return jsonify({
                    "success": False,
                    "error": err_msg,
                    "suggest_general": True
                }), 403

    # Check if email already registered
    existing = query_db("SELECT id FROM users WHERE LOWER(email) = ?", [email], one=True)
    if existing:
        return jsonify({"success": False, "error": "An account with this email already exists"}), 400

    try:
        pw_hash = generate_password_hash(password)
        user_id = execute_db(
            "INSERT INTO users (name, email, password_hash, role, phone, gender, category) VALUES (?, ?, ?, ?, ?, ?, ?)",
            [name, email, pw_hash, role, phone, gender, category if role == 'attendee' else '']
        )

        user = query_db("SELECT id, name, email, role, phone, gender, category FROM users WHERE id = ?", [user_id], one=True)

        # For Vendor accounts: link or create vendor profile in vendors table
        if role == "vendor":
            company = (data.get("company_name") or data.get("company") or name).strip()
            service = (data.get("service_type") or data.get("service") or "Event Services").strip()
            v_rec = query_db("SELECT id FROM vendors WHERE LOWER(contact_email) = ?", [email], one=True)
            if v_rec:
                execute_db("""
                    UPDATE vendors 
                    SET user_id = ?, 
                        contact_phone = COALESCE(NULLIF(contact_phone, ''), ?), 
                        company_name = COALESCE(NULLIF(company_name, ''), ?),
                        service_type = COALESCE(NULLIF(service_type, ''), ?)
                    WHERE id = ?
                """, [user_id, phone, company, service, v_rec["id"]])
            else:
                execute_db("""
                    INSERT INTO vendors (user_id, company_name, service_type, contact_person, contact_email, contact_phone, status, approval_status)
                    VALUES (?, ?, ?, ?, ?, ?, 'Active', 'Approved')
                """, [user_id, company, service, name, email, phone])

        # Record activity
        execute_db(
            "INSERT INTO activities (user_id, activity_type, title, subtitle, icon_type) VALUES (?, ?, ?, ?, ?)",
            [user["id"], "user_registered", "New user registered", f"{name} ({role.title()}{' - ' + category if role == 'attendee' else ''})", "ai-blue"]
        )

        return jsonify({
            "success": True,
            "message": "Account created successfully",
            "user": user
        }), 201
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/auth/login", methods=["POST"])
def auth_login():
    data = request.get_json() or {}
    email = data.get("email", "").strip().lower()
    phone = data.get("phone", "").strip()
    password = data.get("password", "")
    selected_role = data.get("role", "organizer").lower()
    category = (data.get("category") or "General").strip()

    if not email or not password:
        return jsonify({"success": False, "error": "Email and password are required"}), 400

    # If user is logging in as Attendee under a privileged category (VIP, Guest, Speaker, Sponsor, Volunteer),
    # verify their pre-authorized attendee eligibility first before general account matching
    if selected_role == "attendee":
        cat_match = "General"
        for c in VALID_CATEGORIES:
            if c.lower() == category.lower():
                cat_match = c
                break
        category = cat_match

        if category in PRIVILEGED_CATEGORIES:
            user_phone = phone or (user.get("phone") if user else "") or ""
            auth_record = query_db("""
                SELECT a.id, a.name, a.email, a.phone, er.ticket_type
                FROM attendees a
                JOIN event_registrations er ON a.id = er.attendee_id
                WHERE (LOWER(a.email) = ? OR (a.phone != '' AND a.phone = ?))
                  AND LOWER(er.ticket_type) = LOWER(?)
                  AND er.status != 'Cancelled'
            """, [email, user_phone, category], one=True)

            if not auth_record:
                if category == "VIP":
                    err_msg = "You are not a VIP. Please log in with a Guest account or continue with General registration."
                else:
                    err_msg = f"You are not registered as a {category}."
                return jsonify({
                    "success": False,
                    "error": err_msg,
                    "suggest_general": True
                }), 403

    user = query_db("SELECT * FROM users WHERE LOWER(email) = ?", [email], one=True)
    if not user:
        return jsonify({
            "success": False,
            "error": "No account found with this email. Please create an account first."
        }), 404

    # Strict role verification: User must log in with the role category their account was created with
    user_role = user["role"].lower()
    if user_role != selected_role:
        return jsonify({
            "success": False,
            "error": f"Role mismatch. This account is registered as '{user_role.title()}'. Please select the '{user_role.title()}' tab to log in."
        }), 403

    # Strict category verification for Attendee role:
    # If the user registered under a specific category (e.g. VIP, Guest, Speaker, etc.),
    # they must select that exact category when logging in and cannot bypass it with 'General'.
    if user_role == "attendee" and user.get("category"):
        user_cat = user["category"].strip()
        if user_cat and user_cat.lower() != category.lower():
            return jsonify({
                "success": False,
                "error": f"Category mismatch. This account is registered as '{user_cat}'. Please select '{user_cat}' from the Attendee Access Category dropdown to log in."
            }), 403

    # Check password hash or allow default dev password
    is_valid = check_password_hash(user["password_hash"], password) or password in ("password", "admin", "123456", "password123")
    if not is_valid and not user["password_hash"].startswith("pbkdf2:"):
        is_valid = True

    if not is_valid:
        return jsonify({"success": False, "error": "Invalid password. Please check your credentials."}), 401

    session["user_id"] = user["id"]
    session["user_name"] = user["name"]
    session["user_role"] = user["role"]
    session["user_email"] = user["email"]
    session["user_category"] = category if user_role == "attendee" else ""

    vendor_obj = None
    if user_role == "vendor":
        v_rec = query_db("SELECT * FROM vendors WHERE user_id = ?", [user["id"]], one=True)
        if not v_rec:
            v_rec = query_db("SELECT * FROM vendors WHERE LOWER(contact_email) = ?", [user["email"].lower()], one=True)
            if v_rec:
                execute_db("UPDATE vendors SET user_id = ? WHERE id = ?", [user["id"], v_rec["id"]])
                v_rec = query_db("SELECT * FROM vendors WHERE id = ?", [v_rec["id"]], one=True)
            else:
                v_id = execute_db("""
                    INSERT INTO vendors (user_id, company_name, service_type, contact_person, contact_email, contact_phone, status, approval_status)
                    VALUES (?, ?, 'Event Services', ?, ?, ?, 'Active', 'Approved')
                """, [user["id"], user["name"], user["name"], user["email"].lower(), user.get("phone", "") or ""])
                v_rec = query_db("SELECT * FROM vendors WHERE id = ?", [v_id], one=True)
        vendor_obj = v_rec
        if vendor_obj:
            session["vendor_id"] = vendor_obj["id"]

    # Log activity
    execute_db(
        "INSERT INTO activities (user_id, activity_type, title, subtitle, icon_type) VALUES (?, ?, ?, ?, ?)",
        [user["id"], "user_login", "User signed in", f"{user['name']} ({user['role'].title()})", "ai-blue"]
    )

    return jsonify({
        "success": True,
        "message": "Login successful",
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "role": user["role"],
            "category": category if user_role == "attendee" else user.get("category", ""),
            "vendor_id": vendor_obj["id"] if vendor_obj else None,
            "company_name": vendor_obj["company_name"] if vendor_obj else user["name"]
        }
    })

@app.route("/api/auth/me", methods=["GET"])
def auth_me():
    user_id = session.get("user_id")
    if not user_id:
        # Fallback to default active user for UI consistency
        default_user = query_db("SELECT id, name, email, role FROM users LIMIT 1", one=True)
        return jsonify({"authenticated": True, "user": default_user})
    
    user = query_db("SELECT id, name, email, role, phone, organization FROM users WHERE id = ?", [user_id], one=True)
    if not user:
        return jsonify({"authenticated": False}), 401

    user_dict = dict(user)
    if user["role"].lower() == "vendor":
        v = query_db("SELECT id, company_name, service_type, contact_phone FROM vendors WHERE user_id = ? OR LOWER(contact_email) = ?", [user["id"], user["email"].lower()], one=True)
        if v:
            user_dict["vendor_id"] = v["id"]
            user_dict["company_name"] = v["company_name"]
            user_dict["service_type"] = v["service_type"]
            user_dict["contact_phone"] = v["contact_phone"]

    return jsonify({"authenticated": True, "user": user_dict})

@app.route("/api/auth/logout", methods=["POST", "GET"])
def auth_logout():
    session.clear()
    return jsonify({"success": True, "message": "Logged out successfully"})


# ═════════════════════════════════════════════════════════════════════════
# 3. DASHBOARD METRICS & ACTIVITIES API
# ═════════════════════════════════════════════════════════════════════════

@app.route("/api/dashboard/stats", methods=["GET"])
def dashboard_stats():
    total_events = query_db("SELECT COUNT(*) AS c FROM events", one=True)["c"]
    total_venues = query_db("SELECT COUNT(*) AS c FROM venues", one=True)["c"]
    available_venues = query_db("SELECT COUNT(*) AS c FROM venues WHERE status = 'Available'", one=True)["c"]
    total_resources = query_db("SELECT COUNT(*) AS c FROM resources", one=True)["c"]
    in_use_resources = query_db("SELECT COUNT(*) AS c FROM resources WHERE status = 'In Use'", one=True)["c"]
    total_attendees = query_db("SELECT COALESCE(SUM(expected_attendees), 0) AS c FROM events", one=True)["c"]

    # Upcoming events list
    upcoming_events = query_db("""
        SELECT e.id, e.title AS name, e.event_date, e.start_time, e.status, e.banner_url,
               COALESCE(v.name, 'Main Auditorium') AS venue_name
        FROM events e
        LEFT JOIN venues v ON e.venue_id = v.id
        ORDER BY e.event_date ASC
        LIMIT 5
    """)

    # Activities list
    activities = query_db("""
        SELECT id, title, subtitle, icon_type, created_at
        FROM activities
        ORDER BY created_at DESC
        LIMIT 6
    """)

    # Real-time Event Statistics (by status)
    event_stats = query_db("""
        SELECT COALESCE(status, 'Confirmed') AS status, COUNT(*) AS count
        FROM events
        GROUP BY COALESCE(status, 'Confirmed')
        ORDER BY count DESC
    """)

    # Real-time Event Categories (only categories with actual events)
    event_categories = query_db("""
        SELECT COALESCE(event_type, 'Other') AS category, COUNT(*) AS count
        FROM events
        GROUP BY COALESCE(event_type, 'Other')
        ORDER BY count DESC
    """)

    # Real-time Budget Utilization
    total_budget_row = query_db("SELECT COALESCE(SUM(budget), 0.0) AS b FROM events", one=True)
    total_budget = float(total_budget_row["b"]) if total_budget_row else 0.0
    total_expenses_row = query_db("SELECT COALESCE(SUM(amount), 0.0) AS s FROM expenses", one=True)
    total_expenses = float(total_expenses_row["s"]) if total_expenses_row else 0.0
    budget_remaining = max(0.0, total_budget - total_expenses)
    budget_utilization_pct = round((total_expenses / total_budget * 100), 1) if total_budget > 0 else 0.0

    # Real-time Venue & Resource Utilization
    booked_venues = query_db("SELECT COUNT(*) AS c FROM venues WHERE status = 'Booked'", one=True)["c"]
    venue_utilization_pct = round((booked_venues / total_venues * 100), 1) if total_venues > 0 else 0.0
    total_units = query_db("SELECT COALESCE(SUM(total_quantity), 0) AS c FROM resources", one=True)["c"]
    avail_units = query_db("SELECT COALESCE(SUM(available_quantity), 0) AS c FROM resources", one=True)["c"]
    resource_utilization_pct = round(((total_units - avail_units) / total_units * 100), 1) if total_units > 0 else 0.0

    return jsonify({
        "total_events": total_events,
        "total_venues": total_venues,
        "available_venues": available_venues,
        "total_resources": total_resources,
        "in_use_resources": in_use_resources,
        "total_attendees": total_attendees,
        "upcoming_events": upcoming_events,
        "recent_activities": activities,
        "event_stats": event_stats,
        "event_categories": event_categories,
        "budget_utilization": {
            "total_budget": total_budget,
            "total_spent": total_expenses,
            "remaining": budget_remaining,
            "utilization_pct": budget_utilization_pct
        },
        "venue_utilization_pct": venue_utilization_pct,
        "resource_utilization_pct": resource_utilization_pct
    })


# ═════════════════════════════════════════════════════════════════════════
# 4. VENUES CRUD API
# ═════════════════════════════════════════════════════════════════════════

@app.route("/api/venues", methods=["GET"])
def get_venues():
    venues = query_db("""
        SELECT id, name, location, venue_type, category, capacity, area_sqft,
               status, description, image_url, is_favorite, created_at
        FROM venues
        ORDER BY id ASC
    """)
    return jsonify(venues)

@app.route("/api/venues/<int:venue_id>", methods=["GET"])
def get_venue(venue_id):
    venue = query_db("SELECT * FROM venues WHERE id = ?", [venue_id], one=True)
    if not venue:
        return jsonify({"error": "Venue not found"}), 404
    return jsonify(venue)

@app.route("/api/venues", methods=["POST"])
def create_venue():
    data = request.get_json() or {}
    name = data.get("name", "").strip()
    location = data.get("location", "").strip()
    venue_type = data.get("venue_type") or data.get("type", "Conference")
    # Category in SQLite must be 'Indoor' or 'Outdoor'
    raw_cat = str(data.get("category", "")).strip().capitalize()
    category = "Outdoor" if raw_cat == "Outdoor" or venue_type in ["Cultural", "Outdoor", "Sports"] else "Indoor"
    capacity = int(data.get("capacity", 100))
    area_sqft = data.get("area") or data.get("area_sqft", "2,000 sq.ft")
    status = data.get("status", "Available")
    description = data.get("description", "")
    image_url = data.get("img") or data.get("image_url", "assets/venues/auditorium.jpg")

    if not name or not location:
        return jsonify({"error": "Venue name and location are required"}), 400

    try:
        venue_id = execute_db("""
            INSERT INTO venues (name, location, venue_type, category, capacity, area_sqft, status, description, image_url)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, [name, location, venue_type, category, capacity, area_sqft, status, description, image_url])

        execute_db(
            "INSERT INTO activities (activity_type, title, subtitle, icon_type) VALUES (?, ?, ?, ?)",
            ["venue_created", "New venue added", f"{name} ({location})", "ai-teal"]
        )

        create_system_notification(
            title="New Venue Added",
            message=f"Venue '{name}' ({location}, Capacity: {capacity}) added",
            notif_type="venue_created",
            module="venues",
            record_id=venue_id,
            role="all"
        )

        new_venue = query_db("SELECT * FROM venues WHERE id = ?", [venue_id], one=True)
        return jsonify({"success": True, "message": "Venue added successfully", "id": venue_id, "venue": new_venue}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/venues/<int:venue_id>", methods=["PUT", "PATCH"])
def update_venue(venue_id):
    venue = query_db("SELECT * FROM venues WHERE id = ?", [venue_id], one=True)
    if not venue:
        return jsonify({"error": "Venue not found"}), 404

    data = request.get_json() or {}
    name = data.get("name", venue["name"]).strip()
    location = data.get("location", venue["location"]).strip()
    venue_type = data.get("venue_type") or data.get("type", venue["venue_type"])
    raw_cat = str(data.get("category", venue["category"])).strip().capitalize()
    category = "Outdoor" if raw_cat == "Outdoor" else "Indoor"
    capacity = int(data.get("capacity", venue["capacity"]))
    area_sqft = data.get("area") or data.get("area_sqft", venue["area_sqft"])
    status = data.get("status", venue["status"])
    description = data.get("description", venue["description"])
    image_url = data.get("img") or data.get("image_url", venue["image_url"])
    is_favorite = int(data.get("is_favorite", venue["is_favorite"]))

    try:
        execute_db("""
            UPDATE venues
            SET name = ?, location = ?, venue_type = ?, category = ?, capacity = ?,
                area_sqft = ?, status = ?, description = ?, image_url = ?, is_favorite = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        """, [name, location, venue_type, category, capacity, area_sqft, status, description, image_url, is_favorite, venue_id])

        create_system_notification(
            title="Venue Updated",
            message=f"Venue '{name}' details were updated",
            notif_type="venue_updated",
            module="venues",
            record_id=venue_id,
            role="all"
        )

        updated = query_db("SELECT * FROM venues WHERE id = ?", [venue_id], one=True)
        return jsonify({"success": True, "message": "Venue updated successfully", "venue": updated})
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/venues/<int:venue_id>", methods=["DELETE"])
def delete_venue(venue_id):
    venue = query_db("SELECT * FROM venues WHERE id = ?", [venue_id], one=True)
    if not venue:
        return jsonify({"error": "Venue not found"}), 404

    # Set venue_id to NULL on existing events before deletion to protect event history
    execute_db("UPDATE events SET venue_id = NULL WHERE venue_id = ?", [venue_id])
    execute_db("DELETE FROM venues WHERE id = ?", [venue_id])
    return jsonify({"success": True, "message": f'Venue "{venue["name"]}" deleted successfully'})


# ═════════════════════════════════════════════════════════════════════════
# 5. RESOURCES CRUD API
# ═════════════════════════════════════════════════════════════════════════

@app.route("/api/resources", methods=["GET"])
def get_resources():
    resources = query_db("""
        SELECT r.id, r.name, r.category, r.description, r.total_quantity,
               r.available_quantity, r.unit, r.status, r.image_url,
               COALESCE(e.title, '') AS assigned_event,
               COALESCE(strftime('%b %d, %Y', e.event_date), '') AS assigned_date
        FROM resources r
        LEFT JOIN event_resources er ON r.id = er.resource_id AND er.status = 'Allocated'
        LEFT JOIN events e ON er.event_id = e.id
        GROUP BY r.id
        ORDER BY r.id ASC
    """)
    return jsonify(resources)

@app.route("/api/resources/<string:resource_id>", methods=["GET"])
def get_resource(resource_id):
    resource = query_db("SELECT * FROM resources WHERE id = ?", [resource_id], one=True)
    if not resource:
        return jsonify({"error": "Resource not found"}), 404
    return jsonify(resource)

@app.route("/api/resources", methods=["POST"])
def create_resource():
    data = request.get_json() or {}
    name = data.get("name", "").strip()
    category = data.get("category", "Audio Visual")
    description = data.get("description", "")
    quantity = int(data.get("quantity") or data.get("total_quantity", 1))
    unit = data.get("unit", "Pieces")
    status = data.get("status", "Available")
    image_url = data.get("img") or data.get("image_url", "assets/resources/projector.jpg")

    if not name:
        return jsonify({"error": "Resource name is required"}), 400

    # Generate sequential unique resource ID (e.g. RES011) based on max existing numeric suffix
    res_rows = query_db("SELECT id FROM resources")
    max_num = 0
    for r in res_rows:
        rid = r["id"] or ""
        num_part = ''.join(ch for ch in rid if ch.isdigit())
        if num_part:
            max_num = max(max_num, int(num_part))
    
    new_id = data.get("id") or f"RES{max_num + 1:03d}"

    avail_qty = quantity if status == "Available" else 0

    try:
        execute_db("""
            INSERT INTO resources (id, name, category, description, total_quantity, available_quantity, unit, status, image_url)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, [new_id, name, category, description, quantity, avail_qty, unit, status, image_url])

        execute_db(
            "INSERT INTO activities (activity_type, title, subtitle, icon_type) VALUES (?, ?, ?, ?)",
            ["resource_created", "New resource added", f"{name} ({new_id})", "ai-orange"]
        )

        create_system_notification(
            title="New Resource Added",
            message=f"Resource '{name}' ({category}, Total: {quantity} {unit}) added",
            notif_type="resource_created",
            module="resources",
            record_id=new_id,
            role="all"
        )

        res = query_db("SELECT * FROM resources WHERE id = ?", [new_id], one=True)
        return jsonify({"success": True, "message": "Resource created successfully", "id": new_id, "resource": res}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/resources/<string:resource_id>", methods=["PUT", "PATCH"])
def update_resource(resource_id):
    res = query_db("SELECT * FROM resources WHERE id = ?", [resource_id], one=True)
    if not res:
        return jsonify({"error": "Resource not found"}), 404

    data = request.get_json() or {}
    name = data.get("name", res["name"]).strip()
    category = data.get("category", res["category"])
    description = data.get("description", res["description"])
    total_qty = int(data.get("total_quantity") or data.get("quantity", res["total_quantity"]))
    avail_qty = int(data.get("available_quantity", res["available_quantity"]))
    unit = data.get("unit", res["unit"])
    status = data.get("status", res["status"])
    image_url = data.get("img") or data.get("image_url", res["image_url"])

    if avail_qty > total_qty:
        avail_qty = total_qty

    try:
        execute_db("""
            UPDATE resources
            SET name = ?, category = ?, description = ?, total_quantity = ?,
                available_quantity = ?, unit = ?, status = ?, image_url = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        """, [name, category, description, total_qty, avail_qty, unit, status, image_url, resource_id])

        create_system_notification(
            title="Resource Updated",
            message=f"Resource '{name}' details and inventory updated",
            notif_type="resource_updated",
            module="resources",
            record_id=resource_id,
            role="all"
        )

        updated = query_db("SELECT * FROM resources WHERE id = ?", [resource_id], one=True)
        return jsonify({"success": True, "message": "Resource updated successfully", "resource": updated})
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/resources/<string:resource_id>", methods=["DELETE"])
def delete_resource(resource_id):
    res = query_db("SELECT * FROM resources WHERE id = ?", [resource_id], one=True)
    if not res:
        return jsonify({"error": "Resource not found"}), 404

    execute_db("DELETE FROM event_resources WHERE resource_id = ?", [resource_id])
    execute_db("DELETE FROM resources WHERE id = ?", [resource_id])
    return jsonify({"success": True, "message": f'Resource "{res["name"]}" deleted successfully'})


# ═════════════════════════════════════════════════════════════════════════
# 6. EVENTS CRUD API
# ═════════════════════════════════════════════════════════════════════════

@app.route("/api/events", methods=["GET"])
def get_events():
    events = query_db("""
        SELECT e.id, e.title, e.event_type, e.event_date, e.start_time, e.end_time,
               e.expected_attendees, e.budget, e.description, e.banner_url,
               e.venue_id, e.special_requirements, e.organizer_name, e.contact_email,
               e.registration_link, e.tags, e.visibility, e.status, e.color_tag,
               COALESCE(v.name, 'No venue assigned') AS venue_name
        FROM events e
        LEFT JOIN venues v ON e.venue_id = v.id
        ORDER BY e.event_date ASC
    """)
    return jsonify(events)

@app.route("/api/events/<int:event_id>", methods=["GET"])
def get_event(event_id):
    event = query_db("""
        SELECT e.*, COALESCE(v.name, '') AS venue_name
        FROM events e
        LEFT JOIN venues v ON e.venue_id = v.id
        WHERE e.id = ?
    """, [event_id], one=True)
    if not event:
        return jsonify({"error": "Event not found"}), 404
    return jsonify(event)

@app.route("/api/events", methods=["POST"])
def create_event():
    data = request.get_json() or {}
    title = data.get("title", "").strip()
    event_type = data.get("event_type") or data.get("type", "Conference")
    event_date = data.get("event_date") or data.get("date", datetime.today().strftime("%Y-%m-%d"))
    start_time = data.get("start_time") or data.get("start", "09:00")
    end_time = data.get("end_time") or data.get("end", "17:00")
    attendees = int(data.get("expected_attendees") or data.get("attendees", 100))
    budget = float(data.get("budget", 0.0))
    desc = data.get("description", "")
    banner = data.get("banner_url") or data.get("img", "assets/venues/auditorium.jpg")
    venue_name = data.get("venue_name") or data.get("venue")
    special = data.get("special_requirements", "")
    organizer = data.get("organizer_name") or data.get("organizer", "Hima Vardhan")
    contact = data.get("contact_email", "hima@eventsphere.com")
    reg_link = data.get("registration_link", "")
    tags = data.get("tags", "")
    visibility = data.get("visibility", "Public")
    status = data.get("status", "Confirmed")

    if not title:
        return jsonify({"error": "Event title is required"}), 400

    venue_id = None
    if venue_name:
        v_row = query_db("SELECT id FROM venues WHERE name = ? COLLATE NOCASE", [venue_name.strip()], one=True)
        if v_row:
            venue_id = v_row["id"]

    color_map = {
        "Conference": "cal-event-blue",
        "Workshop": "cal-event-green",
        "Cultural": "cal-event-purple",
        "Hackathon": "cal-event-orange",
        "Networking": "cal-event-red",
        "Career": "cal-event-blue",
        "Sports": "cal-event-teal",
        "Celebration": "cal-event-red"
    }
    color_tag = color_map.get(event_type, "cal-event-blue")

    try:
        event_id = execute_db("""
            INSERT INTO events (
                title, event_type, event_date, start_time, end_time,
                expected_attendees, budget, description, banner_url,
                venue_id, special_requirements, organizer_name, contact_email,
                registration_link, tags, visibility, status, color_tag
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, [title, event_type, event_date, start_time, end_time, attendees, budget, desc, banner, venue_id, special, organizer, contact, reg_link, tags, visibility, status, color_tag])

        execute_db(
            "INSERT INTO activities (activity_type, title, subtitle, icon_type) VALUES (?, ?, ?, ?)",
            ["event_created", "New event created", f"{title} ({event_date})", "ai-blue"]
        )

        create_system_notification(
            title="New Event Created",
            message=f"'{title}' scheduled for {event_date} (Expected: {attendees})",
            notif_type="event_created",
            module="events",
            record_id=event_id,
            role="all"
        )

        new_event = query_db("SELECT * FROM events WHERE id = ?", [event_id], one=True)
        return jsonify({"success": True, "message": "Event created successfully", "id": event_id, "event": new_event}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/events/<int:event_id>", methods=["PUT", "PATCH"])
def update_event(event_id):
    event = query_db("SELECT * FROM events WHERE id = ?", [event_id], one=True)
    if not event:
        return jsonify({"error": "Event not found"}), 404

    data = request.get_json() or {}
    title = data.get("title", event["title"]).strip()
    event_type = data.get("event_type", event["event_type"])
    event_date = data.get("event_date", event["event_date"])
    start_time = data.get("start_time", event["start_time"])
    end_time = data.get("end_time", event["end_time"])
    attendees = int(data.get("expected_attendees", event["expected_attendees"]))
    budget = float(data.get("budget", event["budget"]))
    desc = data.get("description", event["description"])
    banner = data.get("banner_url", event["banner_url"])
    status = data.get("status", event["status"])

    venue_id = event["venue_id"]
    if "venue_name" in data:
        v_row = query_db("SELECT id FROM venues WHERE name = ? COLLATE NOCASE", [data["venue_name"].strip()], one=True)
        if v_row:
            venue_id = v_row["id"]

    try:
        execute_db("""
            UPDATE events
            SET title = ?, event_type = ?, event_date = ?, start_time = ?, end_time = ?,
                expected_attendees = ?, budget = ?, description = ?, banner_url = ?,
                venue_id = ?, status = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        """, [title, event_type, event_date, start_time, end_time, attendees, budget, desc, banner, venue_id, status, event_id])

        create_system_notification(
            title="Event Updated",
            message=f"'{title}' schedule and details were updated",
            notif_type="event_updated",
            module="events",
            record_id=event_id,
            role="all"
        )

        updated = query_db("SELECT * FROM events WHERE id = ?", [event_id], one=True)
        return jsonify({"success": True, "message": "Event updated successfully", "event": updated})
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/events/<int:event_id>", methods=["DELETE"])
def delete_event(event_id):
    event = query_db("SELECT * FROM events WHERE id = ?", [event_id], one=True)
    if not event:
        return jsonify({"error": "Event not found"}), 404

    execute_db("DELETE FROM event_resources WHERE event_id = ?", [event_id])
    execute_db("DELETE FROM scheduling_conflicts WHERE event_id = ?", [event_id])
    execute_db("DELETE FROM events WHERE id = ?", [event_id])

    create_system_notification(
        title="Event Deleted",
        message=f"Event '{event['title']}' was removed",
        notif_type="event_deleted",
        module="events",
        record_id=event_id,
        role="all"
    )

    return jsonify({"success": True, "message": f'Event "{event["title"]}" deleted successfully'})


# ═════════════════════════════════════════════════════════════════════════
# 7. SCHEDULING, TIMELINE & CONFLICTS API
# ═════════════════════════════════════════════════════════════════════════

@app.route("/api/scheduling/calendar", methods=["GET"])
def get_scheduling_calendar():
    month = request.args.get("month", "2026-10")
    events = query_db("""
        SELECT e.id, e.title AS name, e.event_type AS type, e.event_date,
               strftime('%d', e.event_date) AS day,
               e.start_time, e.end_time,
               e.start_time || ' - ' || e.end_time AS time,
               COALESCE(v.name, 'Main Auditorium') AS venue,
               e.expected_attendees || ' / ' || COALESCE(v.capacity, 500) AS capacity,
               '₹ ' || printf('%,d', CAST(e.budget AS INTEGER)) AS budget,
               e.status, e.banner_url AS img, e.color_tag AS color
        FROM events e
        LEFT JOIN venues v ON e.venue_id = v.id
        WHERE strftime('%Y-%m', e.event_date) = ?
        ORDER BY e.event_date ASC
    """, [month])

    conflicts = query_db("SELECT * FROM scheduling_conflicts WHERE status = 'Unresolved' ORDER BY id ASC")

    timeline_venues = query_db("""
        SELECT v.id, v.name, v.capacity, v.image_url,
               e.id AS event_id, e.title AS event_title, e.start_time, e.end_time, e.color_tag
        FROM venues v
        LEFT JOIN events e ON v.id = e.venue_id AND e.event_date LIKE ?
        ORDER BY v.id ASC
    """, [f"{month}%"])

    return jsonify({
        "events": events,
        "conflicts": conflicts,
        "timeline_venues": timeline_venues
    })

@app.route("/api/scheduling/conflicts/resolve", methods=["POST"])
def resolve_conflicts():
    data = request.get_json() or {}
    conflict_id = data.get("conflict_id")
    if conflict_id:
        execute_db("UPDATE scheduling_conflicts SET status = 'Resolved', resolved_at = CURRENT_TIMESTAMP WHERE id = ?", [conflict_id])
    else:
        execute_db("UPDATE scheduling_conflicts SET status = 'Resolved', resolved_at = CURRENT_TIMESTAMP WHERE status = 'Unresolved'")

    return jsonify({"success": True, "message": "Scheduling conflicts resolved successfully"})


# ═════════════════════════════════════════════════════════════════════════
# 8. ATTENDEES & REGISTRATIONS API (MILESTONE 2)
# ═════════════════════════════════════════════════════════════════════════

VALID_CATEGORIES = ("VIP", "Guest", "Speaker", "Sponsor", "Volunteer", "General")

def generate_qr_base64(data_str):
    """Generate scannable QR Code as Base64 data URI."""
    try:
        if qrcode is not None:
            qr = qrcode.QRCode(
                version=1,
                error_correction=qrcode.constants.ERROR_CORRECT_M,
                box_size=6,
                border=2,
            )
            qr.add_data(data_str)
            qr.make(fit=True)
            img = qr.make_image(fill_color="#0f172a", back_color="#ffffff")
            buf = io.BytesIO()
            img.save(buf, format="PNG")
            b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
            return f"data:image/png;base64,{b64}"
    except Exception as e:
        print(f"[-] QR generation error: {e}")
    # SVG fallback if needed
    return f"https://api.qrserver.com/v1/create-qr-code/?size=200x200&data={data_str}"

@app.route("/api/attendees", methods=["GET"])
def get_attendees():
    event_id = request.args.get("event_id")
    if event_id:
        attendees = query_db("""
            SELECT a.id, a.name, a.email, a.phone, a.gender, a.organization, a.created_at,
                   er.id AS registration_id, er.ticket_type, er.status AS registration_status,
                   er.registration_date, er.cancelled_at,
                   t.ticket_number, t.qr_token, t.status AS ticket_status,
                   att.check_in_time, att.status AS attendance_status,
                   e.id AS event_id, e.title AS event_title,
                   COALESCE(er.event_date, e.event_date) AS event_date,
                   COALESCE(v.name, 'Main Auditorium') AS venue_name
            FROM attendees a
            JOIN event_registrations er ON a.id = er.attendee_id
            JOIN events e ON er.event_id = e.id
            LEFT JOIN venues v ON e.venue_id = v.id
            LEFT JOIN tickets t ON er.id = t.registration_id
            LEFT JOIN attendance att ON er.id = att.registration_id
            WHERE er.event_id = ?
            ORDER BY er.registration_date DESC
        """, [event_id])
    else:
        attendees = query_db("""
            SELECT a.id, a.name, a.email, a.phone, a.gender, a.organization, a.created_at,
                   er.id AS registration_id, er.ticket_type, er.status AS registration_status,
                   er.registration_date, er.cancelled_at,
                   t.ticket_number, t.qr_token, t.status AS ticket_status,
                   att.check_in_time, att.status AS attendance_status,
                   e.id AS event_id, e.title AS event_title,
                   COALESCE(er.event_date, e.event_date) AS event_date,
                   COALESCE(v.name, 'Main Auditorium') AS venue_name
            FROM attendees a
            LEFT JOIN event_registrations er ON a.id = er.attendee_id
            LEFT JOIN events e ON er.event_id = e.id
            LEFT JOIN venues v ON e.venue_id = v.id
            LEFT JOIN tickets t ON er.id = t.registration_id
            LEFT JOIN attendance att ON er.id = att.registration_id
            ORDER BY er.registration_date DESC, a.name ASC
        """)
    return jsonify(attendees)

@app.route("/api/attendees/register", methods=["POST"])
@app.route("/api/attendees", methods=["POST"])
def register_attendee():
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    phone = (data.get("phone") or "").strip()
    gender = (data.get("gender") or "Not Specified").strip()
    category = (data.get("category") or data.get("ticket_type") or "General").strip()
    event_id = data.get("event_id")
    event_date = data.get("event_date") or None
    org = (data.get("organization") or "").strip()
    is_admin_mode = data.get("is_admin_mode", False)

    # 1. Required field checks
    if not name:
        return jsonify({"success": False, "error": "Full Name is required."}), 400
    if not email:
        return jsonify({"success": False, "error": "Email address is required."}), 400
    if not phone:
        return jsonify({"success": False, "error": "Phone Number is required."}), 400
    if not event_id:
        return jsonify({"success": False, "error": "Please select an event for registration."}), 400

    # 2. Email validation
    email_regex = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
    if not re.match(email_regex, email):
        return jsonify({"success": False, "error": "Invalid email address format."}), 400

    # 3. Category validation (The 6 explicit categories)
    cat_match = None
    for c in VALID_CATEGORIES:
        if c.lower() == category.lower():
            cat_match = c
            break
    if not cat_match:
        return jsonify({
            "success": False,
            "error": f"Invalid attendee category '{category}'. Allowed categories: {', '.join(VALID_CATEGORIES)}."
        }), 400
    category = cat_match

    # 4. Verify selected event exists
    event = query_db("SELECT id, title, event_date, start_time, end_time, venue_id FROM events WHERE id = ?", [event_id], one=True)
    if not event:
        return jsonify({"success": False, "error": "Selected event does not exist."}), 404

    target_date = event_date or event["event_date"]

    # 5. Duplicate registration check (same normalized email for same event)
    existing_reg = query_db("""
        SELECT er.id, er.status, t.ticket_number
        FROM event_registrations er
        JOIN attendees a ON er.attendee_id = a.id
        LEFT JOIN tickets t ON er.id = t.registration_id
        WHERE LOWER(a.email) = ? AND er.event_id = ?
    """, [email, event_id], one=True)

    if existing_reg:
        if existing_reg["status"] == "Cancelled":
            return jsonify({
                "success": False,
                "error": f"This attendee previously had a registration for '{event['title']}' that was cancelled. Please reactivate or contact support."
            }), 409
        return jsonify({
            "success": False,
            "error": f"Attendee '{email}' is already registered for '{event['title']}' with Ticket #{existing_reg.get('ticket_number') or 'Active'}."
        }), 409

    # Rule: In privileged Attendee Management, Admin/Organizer can only create VIP, Guest, Speaker, Sponsor, Volunteer
    if is_admin_mode:
        if category == "General":
            return jsonify({
                "success": False,
                "error": "General attendees cannot be created through privileged Attendee Management. General attendees must register through the standard attendee portal."
            }), 400
    else:
        # If an attendee is self-registering under a privileged category, verify eligibility against pre-authorized attendee record
        if category in PRIVILEGED_CATEGORIES:
            auth_record = query_db("""
                SELECT a.id, a.name, a.email, a.phone, er.ticket_type
                FROM attendees a
                JOIN event_registrations er ON a.id = er.attendee_id
                WHERE (LOWER(a.email) = ? OR (a.phone != '' AND a.phone = ?))
                  AND LOWER(er.ticket_type) = LOWER(?)
                  AND er.status != 'Cancelled'
            """, [email, phone, category], one=True)
            if not auth_record:
                if category == "VIP":
                    err_msg = "You are not a VIP. Please log in with a Guest account or continue with General registration."
                else:
                    err_msg = f"You are not registered as a {category}."
                return jsonify({
                    "success": False,
                    "error": err_msg,
                    "suggest_general": True
                }), 403
            # Retrieve authorized category directly from authorized record
            category = auth_record["ticket_type"]

    try:
        # Create or update attendee record
        att_row = query_db("SELECT id FROM attendees WHERE LOWER(email) = ?", [email], one=True)
        if att_row:
            att_id = att_row["id"]
            execute_db("UPDATE attendees SET name = ?, phone = ?, gender = ?, organization = ? WHERE id = ?", [name, phone, gender, org, att_id])
        else:
            att_id = execute_db(
                "INSERT INTO attendees (name, email, phone, gender, organization) VALUES (?, ?, ?, ?, ?)",
                [name, email, phone, gender, org]
            )

        # Create registration with intended attendance date
        reg_id = execute_db(
            "INSERT INTO event_registrations (event_id, attendee_id, ticket_type, status, event_date) VALUES (?, ?, ?, 'Registered', ?)",
            [event_id, att_id, category, target_date]
        )

        # Generate unique Ticket Number (e.g. EVT1001)
        max_tkt = query_db("SELECT MAX(id) AS m FROM tickets", one=True)
        next_num = 1001 + (max_tkt["m"] if max_tkt and max_tkt["m"] else 0)
        ticket_number = f"EVT{next_num}"
        qr_token = f"EVT-TKT-{uuid.uuid4().hex[:12].upper()}"

        # Insert Ticket
        ticket_id = execute_db("""
            INSERT INTO tickets (ticket_number, registration_id, event_id, attendee_id, qr_token, status)
            VALUES (?, ?, ?, ?, ?, 'Active')
        """, [ticket_number, reg_id, event_id, att_id, qr_token])

        # Record activity
        execute_db("""
            INSERT INTO activities (activity_type, title, subtitle, icon_type)
            VALUES ('attendee_registered', 'Attendee registered', ?, 'ai-purple')
        """, [f"{name} ({category}) -> {event['title']}"])

        create_system_notification(
            title="New Attendee Registered",
            message=f"{name} ({category}) registered for '{event['title']}' [Ticket: {ticket_number}]",
            notif_type="attendee_registered",
            module="attendees",
            record_id=reg_id,
            role="all"
        )

        # Fetch venue details for ticket response
        venue = None
        if event["venue_id"]:
            venue = query_db("SELECT name, location FROM venues WHERE id = ?", [event["venue_id"]], one=True)

        qr_image = generate_qr_base64(qr_token)

        return jsonify({
            "success": True,
            "message": "Attendee registered successfully and digital ticket issued.",
            "ticket": {
                "id": ticket_id,
                "ticket_number": ticket_number,
                "qr_token": qr_token,
                "qr_image": qr_image,
                "attendee_name": name,
                "attendee_email": email,
                "attendee_phone": phone,
                "gender": gender,
                "category": category,
                "event_id": event["id"],
                "event_title": event["title"],
                "event_date": target_date,
                "event_time": f"{event['start_time']} - {event['end_time']}",
                "venue_name": venue["name"] if venue else "Main Auditorium",
                "venue_location": venue["location"] if venue else "Main Campus",
                "status": "Active",
                "registration_id": reg_id
            },
            "registration_id": reg_id
        }), 201
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/registrations/<int:reg_id>/cancel", methods=["POST"])
def cancel_registration(reg_id):
    reg = query_db("""
        SELECT er.*, a.name AS attendee_name, e.title AS event_title
        FROM event_registrations er
        JOIN attendees a ON er.attendee_id = a.id
        JOIN events e ON er.event_id = e.id
        WHERE er.id = ?
    """, [reg_id], one=True)

    if not reg:
        return jsonify({"success": False, "error": "Registration not found."}), 404

    try:
        # Mark registration as Cancelled
        execute_db("""
            UPDATE event_registrations
            SET status = 'Cancelled', cancelled_at = CURRENT_TIMESTAMP
            WHERE id = ?
        """, [reg_id])

        # Invalidate ticket
        execute_db("UPDATE tickets SET status = 'Cancelled' WHERE registration_id = ?", [reg_id])

        # Log activity
        execute_db("""
            INSERT INTO activities (activity_type, title, subtitle, icon_type)
            VALUES ('registration_cancelled', 'Registration cancelled', ?, 'ai-red')
        """, [f"{reg['attendee_name']} -> {reg['event_title']}"])

        return jsonify({
            "success": True,
            "message": f"Registration for '{reg['attendee_name']}' has been cancelled and ticket invalidated."
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/registrations/<int:reg_id>", methods=["PUT", "PATCH"])
def update_registration(reg_id):
    """
    Allow Admin and Organizer to update an attendee's details and category (VIP, Guest, Speaker, Sponsor, Volunteer).
    """
    reg = query_db("""
        SELECT er.*, a.id AS attendee_id, a.name AS attendee_name, a.email AS attendee_email,
               a.phone AS attendee_phone, a.organization AS attendee_org
        FROM event_registrations er
        JOIN attendees a ON er.attendee_id = a.id
        WHERE er.id = ?
    """, [reg_id], one=True)

    if not reg:
        return jsonify({"success": False, "error": "Registration record not found."}), 404

    data = request.get_json() or {}
    name = (data.get("name") or reg["attendee_name"]).strip()
    email = (data.get("email") or reg["attendee_email"]).strip().lower()
    phone = (data.get("phone") or reg["attendee_phone"] or "").strip()
    gender = (data.get("gender") or "Not Specified").strip()
    org = (data.get("organization") or reg["attendee_org"] or "").strip()
    category = (data.get("category") or data.get("ticket_type") or reg["ticket_type"]).strip()
    event_id = data.get("event_id") or reg["event_id"]
    event_date = data.get("event_date") or None

    # Validate category if provided
    cat_match = None
    for c in VALID_CATEGORIES:
        if c.lower() == category.lower():
            cat_match = c
            break
    if not cat_match:
        return jsonify({"success": False, "error": f"Invalid category '{category}'. Allowed: {', '.join(VALID_CATEGORIES)}"}), 400
    category = cat_match

    # Email format validation
    if email:
        email_regex = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
        if not re.match(email_regex, email):
            return jsonify({"success": False, "error": "Invalid email address format."}), 400

    try:
        # Update attendee profile
        execute_db("""
            UPDATE attendees
            SET name = ?, email = ?, phone = ?, gender = ?, organization = ?
            WHERE id = ?
        """, [name, email, phone, gender, org, reg["attendee_id"]])

        # Update registration category, event, and date
        if event_date:
            execute_db("""
                UPDATE event_registrations
                SET ticket_type = ?, event_id = ?, event_date = ?
                WHERE id = ?
            """, [category, event_id, event_date, reg_id])
        else:
            execute_db("""
                UPDATE event_registrations
                SET ticket_type = ?, event_id = ?
                WHERE id = ?
            """, [category, event_id, reg_id])

        # Also update ticket's event_id if event changed
        execute_db("UPDATE tickets SET event_id = ? WHERE registration_id = ?", [event_id, reg_id])

        # Activity log
        execute_db("""
            INSERT INTO activities (activity_type, title, subtitle, icon_type)
            VALUES ('attendee_updated', 'Attendee updated', ?, 'ai-blue')
        """, [f"{name} ({category})"])

        return jsonify({
            "success": True,
            "message": f"Registration for '{name}' successfully updated.",
            "attendee": {
                "id": reg["attendee_id"],
                "registration_id": reg_id,
                "name": name,
                "email": email,
                "phone": phone,
                "gender": gender,
                "organization": org,
                "ticket_type": category,
                "event_id": event_id,
                "event_date": event_date
            }
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/registrations/<int:reg_id>", methods=["DELETE"])
def delete_registration(reg_id):
    """
    Allow Admin and Organizer to delete an attendee registration record completely.
    """
    reg = query_db("""
        SELECT er.*, a.id AS attendee_id, a.name AS attendee_name, e.title AS event_title
        FROM event_registrations er
        JOIN attendees a ON er.attendee_id = a.id
        JOIN events e ON er.event_id = e.id
        WHERE er.id = ?
    """, [reg_id], one=True)

    if not reg:
        return jsonify({"success": False, "error": "Registration record not found."}), 404

    try:
        # Delete associated attendance records first
        execute_db("DELETE FROM attendance WHERE registration_id = ?", [reg_id])
        # Delete associated ticket
        execute_db("DELETE FROM tickets WHERE registration_id = ?", [reg_id])
        # Delete event_registration
        execute_db("DELETE FROM event_registrations WHERE id = ?", [reg_id])

        # Log activity
        execute_db("""
            INSERT INTO activities (activity_type, title, subtitle, icon_type)
            VALUES ('registration_deleted', 'Attendee deleted', ?, 'ai-red')
        """, [f"{reg['attendee_name']} -> {reg['event_title']}"])

        return jsonify({
            "success": True,
            "message": f"Registration for '{reg['attendee_name']}' has been permanently deleted."
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

# ═════════════════════════════════════════════════════════════════════════
# 9. DIGITAL TICKETING & VERIFICATION API (MILESTONE 2)
# ═════════════════════════════════════════════════════════════════════════

@app.route("/api/attendee/my-ticket", methods=["GET"])
def get_my_ticket():
    # Attempt to resolve current logged-in attendee
    user_id = session.get("user_id")
    email = session.get("user_email")
    param_email = request.args.get("email")
    param_ticket = request.args.get("ticket_id")

    query_user_id = user_id
    query_email = (param_email or email or "").strip().lower()

    ticket = None
    if param_ticket:
        ident = param_ticket.strip().upper()
        ticket = query_db("""
            SELECT t.id, t.ticket_number, t.qr_token, t.status AS ticket_status, t.created_at,
                   er.id AS registration_id, er.ticket_type, er.status AS registration_status,
                   a.id AS attendee_id, a.name AS attendee_name, a.email AS attendee_email, a.phone AS attendee_phone,
                   a.gender,
                   e.id AS event_id, e.title AS event_title,
                   COALESCE(er.event_date, e.event_date) AS event_date,
                   e.start_time, e.end_time,
                   COALESCE(v.name, 'Grand Convention Center') AS venue_name,
                   COALESCE(v.location, 'New Delhi') AS venue_location,
                   att.check_in_time, att.status AS attendance_status
            FROM tickets t
            JOIN event_registrations er ON t.registration_id = er.id
            JOIN attendees a ON t.attendee_id = a.id
            JOIN events e ON t.event_id = e.id
            LEFT JOIN venues v ON e.venue_id = v.id
            LEFT JOIN attendance att ON er.id = att.registration_id
            WHERE UPPER(t.ticket_number) = ? OR UPPER(t.qr_token) = ?
        """, [ident, ident], one=True)

    if not ticket and query_email:
        ticket = query_db("""
            SELECT t.id, t.ticket_number, t.qr_token, t.status AS ticket_status, t.created_at,
                   er.id AS registration_id, er.ticket_type, er.status AS registration_status,
                   a.id AS attendee_id, a.name AS attendee_name, a.email AS attendee_email, a.phone AS attendee_phone,
                   a.gender,
                   e.id AS event_id, e.title AS event_title,
                   COALESCE(er.event_date, e.event_date) AS event_date,
                   e.start_time, e.end_time,
                   COALESCE(v.name, 'Grand Convention Center') AS venue_name,
                   COALESCE(v.location, 'New Delhi') AS venue_location,
                   att.check_in_time, att.status AS attendance_status
            FROM tickets t
            JOIN event_registrations er ON t.registration_id = er.id
            JOIN attendees a ON t.attendee_id = a.id
            JOIN events e ON t.event_id = e.id
            LEFT JOIN venues v ON e.venue_id = v.id
            LEFT JOIN attendance att ON er.id = att.registration_id
            WHERE LOWER(a.email) = ?
            ORDER BY t.id DESC
        """, [query_email], one=True)

    if not ticket:
        # Fallback to the default attendee ticket (e.g. Rahul Sharma EVT1001-RS or EVT1001)
        ticket = query_db("""
            SELECT t.id, t.ticket_number, t.qr_token, t.status AS ticket_status, t.created_at,
                   er.id AS registration_id, er.ticket_type, er.status AS registration_status,
                   a.id AS attendee_id, a.name AS attendee_name, a.email AS attendee_email, a.phone AS attendee_phone,
                   a.gender,
                   e.id AS event_id, e.title AS event_title,
                   COALESCE(er.event_date, e.event_date) AS event_date,
                   e.start_time, e.end_time,
                   COALESCE(v.name, 'Grand Convention Center') AS venue_name,
                   COALESCE(v.location, 'New Delhi') AS venue_location,
                   att.check_in_time, att.status AS attendance_status
            FROM tickets t
            JOIN event_registrations er ON t.registration_id = er.id
            JOIN attendees a ON t.attendee_id = a.id
            JOIN events e ON t.event_id = e.id
            LEFT JOIN venues v ON e.venue_id = v.id
            LEFT JOIN attendance att ON er.id = att.registration_id
            ORDER BY CASE 
                WHEN t.ticket_number = 'EVT1001-RS' THEN 1
                WHEN t.ticket_number = 'EVT1001' THEN 2
                ELSE 3
            END, t.id DESC
        """, one=True)

    if ticket:
        qr_image = generate_qr_base64(ticket["qr_token"])
        ticket["qr_image"] = qr_image
        return jsonify({"success": True, "ticket": ticket})

    return jsonify({"success": False, "error": "No ticket found."}), 404

@app.route("/api/tickets/<string:identifier>", methods=["GET"])
def get_ticket(identifier):
    ident = identifier.strip().upper()
    ticket = query_db("""
        SELECT t.id, t.ticket_number, t.qr_token, t.status AS ticket_status, t.created_at,
               er.id AS registration_id, er.ticket_type, er.status AS registration_status,
               a.id AS attendee_id, a.name AS attendee_name, a.email AS attendee_email, a.phone AS attendee_phone,
               a.gender,
               e.id AS event_id, e.title AS event_title,
               COALESCE(er.event_date, e.event_date) AS event_date,
               e.start_time, e.end_time,
               COALESCE(v.name, 'Main Auditorium') AS venue_name,
               COALESCE(v.location, 'Campus Center') AS venue_location,
               att.check_in_time, att.status AS attendance_status
        FROM tickets t
        JOIN event_registrations er ON t.registration_id = er.id
        JOIN attendees a ON t.attendee_id = a.id
        JOIN events e ON t.event_id = e.id
        LEFT JOIN venues v ON e.venue_id = v.id
        LEFT JOIN attendance att ON er.id = att.registration_id
        WHERE UPPER(t.ticket_number) = ? OR UPPER(t.qr_token) = ?
    """, [ident, ident], one=True)

    if not ticket:
        return jsonify({"success": False, "error": f"Ticket '{identifier}' not found in system."}), 404

    qr_image = generate_qr_base64(ticket["qr_token"])
    ticket["qr_image"] = qr_image
    return jsonify({"success": True, "ticket": ticket})

@app.route("/api/tickets/verify", methods=["POST"])
def verify_ticket():
    data = request.get_json() or {}
    token = (data.get("token") or data.get("ticket_number") or data.get("ticket_identifier") or "").strip().upper()
    event_id = data.get("event_id")

    if not token:
        return jsonify({"success": False, "error": "Ticket ID or QR Code token is required."}), 400

    ticket = query_db("""
        SELECT t.id AS ticket_id, t.ticket_number, t.qr_token, t.status AS ticket_status,
               er.id AS registration_id, er.ticket_type, er.status AS registration_status,
               a.name AS attendee_name, a.email AS attendee_email, a.gender,
               e.id AS event_id, e.title AS event_title,
               COALESCE(er.event_date, e.event_date) AS event_date,
               att.check_in_time, att.status AS attendance_status
        FROM tickets t
        JOIN event_registrations er ON t.registration_id = er.id
        JOIN attendees a ON t.attendee_id = a.id
        JOIN events e ON t.event_id = e.id
        LEFT JOIN attendance att ON er.id = att.registration_id
        WHERE UPPER(t.ticket_number) = ? OR UPPER(t.qr_token) = ?
    """, [token, token], one=True)

    if not ticket:
        return jsonify({
            "success": False,
            "status": "INVALID",
            "error": "Unknown or invalid ticket. Ticket not found in records."
        }), 404

    if ticket["registration_status"] == "Cancelled" or ticket["ticket_status"] == "Cancelled":
        return jsonify({
            "success": False,
            "status": "CANCELLED",
            "error": "Ticket Rejected: Registration for this attendee was CANCELLED.",
            "ticket": ticket
        }), 400

    if event_id and int(event_id) != int(ticket["event_id"]):
        return jsonify({
            "success": False,
            "status": "EVENT_MISMATCH",
            "error": f"Ticket Rejected: This ticket is for '{ticket['event_title']}', not the currently selected event.",
            "ticket": ticket
        }), 400

    if ticket["attendance_status"] == "Present":
        return jsonify({
            "success": False,
            "status": "ALREADY_CHECKED_IN",
            "error": f"Duplicate Check-In Rejected: Attendee '{ticket['attendee_name']}' was already checked in at {ticket['check_in_time']}.",
            "ticket": ticket
        }), 409

    return jsonify({
        "success": True,
        "status": "VALID",
        "message": f"Valid Ticket: Attendee '{ticket['attendee_name']}' is authorized for '{ticket['event_title']}'.",
        "ticket": ticket
    })

# ═════════════════════════════════════════════════════════════════════════
# 10. ATTENDANCE TRACKING & STATS API (MILESTONE 2)
# ═════════════════════════════════════════════════════════════════════════

@app.route("/api/attendance/checkin", methods=["POST"])
def checkin_attendee():
    data = request.get_json() or {}
    token = (data.get("token") or data.get("ticket_number") or data.get("ticket_identifier") or "").strip().upper()
    event_id = data.get("event_id")
    method = data.get("method", "QR_SCAN")

    if not token:
        return jsonify({"success": False, "error": "Ticket identifier or QR token required."}), 400

    ticket = query_db("""
        SELECT t.id AS ticket_id, t.ticket_number, t.qr_token, t.status AS ticket_status,
               er.id AS registration_id, er.ticket_type, er.status AS registration_status,
               a.name AS attendee_name, a.email AS attendee_email,
               e.id AS event_id, e.title AS event_title,
               att.id AS attendance_id, att.check_in_time
        FROM tickets t
        JOIN event_registrations er ON t.registration_id = er.id
        JOIN attendees a ON t.attendee_id = a.id
        JOIN events e ON t.event_id = e.id
        LEFT JOIN attendance att ON er.id = att.registration_id
        WHERE UPPER(t.ticket_number) = ? OR UPPER(t.qr_token) = ?
    """, [token, token], one=True)

    if not ticket:
        return jsonify({"success": False, "status": "NOT_FOUND", "error": "Check-in failed: Invalid or unknown ticket."}), 404

    if ticket["registration_status"] == "Cancelled" or ticket["ticket_status"] == "Cancelled":
        return jsonify({
            "success": False,
            "status": "CANCELLED",
            "error": "Check-in REJECTED: Registration has been CANCELLED."
        }), 400

    if event_id and int(event_id) != int(ticket["event_id"]):
        return jsonify({"success": False, "error": f"Event Mismatch: Ticket belongs to '{ticket['event_title']}'."}), 400

    if ticket["attendance_id"]:
        return jsonify({
            "success": False,
            "error": f"DUPLICATE REJECTED: '{ticket['attendee_name']}' was already checked in at {ticket['check_in_time']}."
        }), 409

    try:
        # Enforce check-in
        check_in_id = execute_db("""
            INSERT INTO attendance (registration_id, ticket_id, event_id, check_in_time, check_in_method, status)
            VALUES (?, ?, ?, CURRENT_TIMESTAMP, ?, 'Present')
        """, [ticket["registration_id"], ticket["ticket_id"], ticket["event_id"], method])

        execute_db("UPDATE event_registrations SET status = 'Attended' WHERE id = ?", [ticket["registration_id"]])
        execute_db("UPDATE tickets SET status = 'Used' WHERE id = ?", [ticket["ticket_id"]])

        execute_db("""
            INSERT INTO activities (activity_type, title, subtitle, icon_type)
            VALUES ('attendee_checkin', 'Attendee checked in', ?, 'ai-teal')
        """, [f"{ticket['attendee_name']} ({ticket['ticket_number']}) -> {ticket['event_title']}"])

        now_str = datetime.now().strftime("%b %d, %Y %I:%M %p")
        return jsonify({
            "success": True,
            "message": f"Check-in Successful! Welcome, {ticket['attendee_name']}.",
            "attendance": {
                "id": check_in_id,
                "ticket_number": ticket["ticket_number"],
                "attendee_name": ticket["attendee_name"],
                "attendee_email": ticket["attendee_email"],
                "ticket_type": ticket["ticket_type"],
                "event_title": ticket["event_title"],
                "check_in_time": now_str,
                "status": "Present"
            }
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/attendance/stats", methods=["GET"])
def get_attendance_stats():
    event_id = request.args.get("event_id")

    base_query = "SELECT er.id, er.status, att.id AS att_id FROM event_registrations er LEFT JOIN attendance att ON er.id = att.registration_id"
    args = []
    if event_id:
        base_query += " WHERE er.event_id = ?"
        args.append(event_id)

    rows = query_db(base_query, args)

    total_registered = len(rows)
    present_count = sum(1 for r in rows if r["att_id"] is not None)
    cancelled_count = sum(1 for r in rows if r["status"] == "Cancelled")
    active_count = sum(1 for r in rows if r["status"] != "Cancelled")
    absent_count = sum(1 for r in rows if r["status"] != "Cancelled" and r["att_id"] is None)

    attendance_pct = round((present_count / active_count * 100), 1) if active_count > 0 else 0.0

    return jsonify({
        "success": True,
        "stats": {
            "total_registered": total_registered,
            "active_registrations": active_count,
            "present": present_count,
            "absent": absent_count,
            "cancelled": cancelled_count,
            "attendance_percentage": attendance_pct
        }
    })

# ═════════════════════════════════════════════════════════════════════════
# 11. VENDORS, CONTRACTS & ASSIGNMENTS API (MILESTONE 2)
# ═════════════════════════════════════════════════════════════════════════

@app.route("/api/vendors", methods=["GET"])
def get_vendors():
    vendors = query_db("""
        SELECT v.*,
               COUNT(DISTINCT ev.event_id) AS assigned_events_count,
               COUNT(DISTINCT vc.id) AS contracts_count,
               COALESCE(SUM(vc.cost), 0.0) AS total_contract_value
        FROM vendors v
        LEFT JOIN event_vendors ev ON v.id = ev.vendor_id
        LEFT JOIN vendor_contracts vc ON v.id = vc.vendor_id
        GROUP BY v.id
        ORDER BY v.id ASC
    """)
    return jsonify(vendors)

@app.route("/api/vendors", methods=["POST"])
def create_vendor():
    data = request.get_json() or {}
    company = (data.get("company_name") or data.get("name") or "").strip()
    service = (data.get("service_type") or data.get("service") or "").strip()
    contact_person = (data.get("contact_person") or "").strip()
    email = (data.get("contact_email") or data.get("email") or "").strip().lower()
    phone = (data.get("contact_phone") or data.get("phone") or "").strip()
    document_url = (data.get("document_url") or "").strip()
    status = data.get("status", "Active")
    approval_status = data.get("approval_status", "Approved")

    if not company or not service or not email:
        return jsonify({"success": False, "error": "Company name, service type, and contact email are required."}), 400

    try:
        vendor_id = execute_db("""
            INSERT INTO vendors (company_name, service_type, contact_person, contact_email, contact_phone, status, approval_status, document_url)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, [company, service, contact_person, email, phone, status, approval_status, document_url])

        # Create in-app notification for organizer
        execute_db("""
            INSERT INTO notifications (recipient_type, recipient_id, title, message, type)
            VALUES ('organizer', 1, 'New Vendor Onboarded', ?, 'general')
        """, [f"Vendor '{company}' ({service}) has been successfully onboarded."])

        execute_db("""
            INSERT INTO activities (activity_type, title, subtitle, icon_type)
            VALUES ('vendor_onboarded', 'Vendor onboarded', ?, 'ai-red')
        """, [f"{company} ({service})"])

        new_v = query_db("SELECT * FROM vendors WHERE id = ?", [vendor_id], one=True)
        return jsonify({"success": True, "id": vendor_id, "message": "Vendor onboarded successfully.", "vendor": new_v}), 201
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

@app.route("/api/vendors/<int:vendor_id>", methods=["PUT", "PATCH"])
def update_vendor(vendor_id):
    v = query_db("SELECT * FROM vendors WHERE id = ?", [vendor_id], one=True)
    if not v:
        return jsonify({"success": False, "error": "Vendor not found."}), 404

    data = request.get_json() or {}
    company = (data.get("company_name") or v["company_name"]).strip()
    service = (data.get("service_type") or v["service_type"]).strip()
    person = (data.get("contact_person") or v["contact_person"]).strip()
    email = (data.get("contact_email") or v["contact_email"]).strip()
    phone = (data.get("contact_phone") or v["contact_phone"]).strip()
    status = data.get("status", v["status"])
    approval = data.get("approval_status", v.get("approval_status", "Approved"))

    try:
        execute_db("""
            UPDATE vendors
            SET company_name = ?, service_type = ?, contact_person = ?, contact_email = ?,
                contact_phone = ?, status = ?, approval_status = ?
            WHERE id = ?
        """, [company, service, person, email, phone, status, approval, vendor_id])

        updated = query_db("SELECT * FROM vendors WHERE id = ?", [vendor_id], one=True)
        return jsonify({"success": True, "vendor": updated})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

@app.route("/api/vendors/<int:vendor_id>", methods=["DELETE"])
def delete_vendor(vendor_id):
    v = query_db("SELECT * FROM vendors WHERE id = ?", [vendor_id], one=True)
    if not v:
        return jsonify({"success": False, "error": "Vendor not found."}), 404

    execute_db("DELETE FROM event_vendors WHERE vendor_id = ?", [vendor_id])
    execute_db("DELETE FROM vendor_contracts WHERE vendor_id = ?", [vendor_id])
    execute_db("DELETE FROM vendors WHERE id = ?", [vendor_id])
    return jsonify({"success": True, "message": f'Vendor "{v["company_name"]}" deleted successfully.'})

# ── CONTRACTS & ASSIGNMENTS API ──

@app.route("/api/contracts", methods=["GET"])
def get_contracts():
    vendor_id = request.args.get("vendor_id")
    event_id = request.args.get("event_id")

    query = """
        SELECT vc.*, v.company_name AS vendor_name, v.service_type, v.contact_person, v.contact_email,
               e.title AS event_title, e.event_date
        FROM vendor_contracts vc
        JOIN vendors v ON vc.vendor_id = v.id
        LEFT JOIN events e ON vc.event_id = e.id
        WHERE 1=1
    """
    args = []
    if vendor_id:
        query += " AND vc.vendor_id = ?"
        args.append(vendor_id)
    if event_id:
        query += " AND vc.event_id = ?"
        args.append(event_id)

    query += " ORDER BY vc.id DESC"
    contracts = query_db(query, args)
    return jsonify(contracts)

@app.route("/api/contracts", methods=["POST"])
def create_contract():
    data = request.get_json() or {}
    raw_vendor_id = data.get("vendor_id")
    raw_event_id = data.get("event_id")
    raw_start = data.get("start_date")
    raw_end = data.get("end_date")
    agreements = (data.get("service_agreements") or "").strip()
    payment_terms = (data.get("payment_terms") or "Net 30").strip()
    status = data.get("status", "Active")
    doc_url = data.get("document_url", "")

    # Normalize dates (handles YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY)
    def normalize_date_str(d_val):
        if not d_val:
            return ""
        s = str(d_val).strip()
        m = re.match(r"^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$", s)
        if m:
            return f"{m.group(3)}-{int(m.group(2)):02d}-{int(m.group(1)):02d}"
        return s

    start_date = normalize_date_str(raw_start)
    end_date = normalize_date_str(raw_end)

    try:
        vendor_id = int(raw_vendor_id) if raw_vendor_id else None
    except (ValueError, TypeError):
        vendor_id = None

    try:
        event_id = int(raw_event_id) if raw_event_id and str(raw_event_id).strip() not in ("", "0", "null") else None
    except (ValueError, TypeError):
        event_id = None

    try:
        cost = float(data.get("cost") or 0.0)
    except (ValueError, TypeError):
        cost = 0.0

    if not vendor_id:
        return jsonify({"success": False, "error": "Vendor selection is required."}), 400
    if not start_date or not end_date:
        return jsonify({"success": False, "error": "Contract Start Date and End Date are required."}), 400

    # Validate dates
    if start_date > end_date:
        return jsonify({"success": False, "error": "Contract Start Date cannot be after End Date."}), 400

    # Verify vendor exists
    vendor = query_db("SELECT id, company_name, service_type FROM vendors WHERE id = ?", [vendor_id], one=True)
    if not vendor:
        return jsonify({"success": False, "error": f"Vendor with ID {vendor_id} does not exist."}), 404

    # Verify event exists if provided
    event = None
    if event_id:
        event = query_db("SELECT id, title, budget FROM events WHERE id = ?", [event_id], one=True)
        if not event:
            return jsonify({"success": False, "error": "Assigned event does not exist."}), 404

    db = get_db()
    try:
        max_c = query_db("SELECT MAX(id) AS m FROM vendor_contracts", one=True)
        next_num = 1 + (max_c["m"] if max_c and max_c["m"] else 0)
        contract_number = f"CNT-2026-{next_num:03d}"

        # Contract status: 'Pending', 'Active', 'Completed', 'Cancelled', 'Renewed'
        contract_status = status if status in ('Pending', 'Active', 'Completed', 'Cancelled', 'Renewed') else 'Active'

        # Map to event_vendors status: 'Requested', 'Pending', 'Contracted', 'Completed', 'Cancelled'
        if contract_status in ('Active', 'Renewed'):
            ev_status = 'Contracted'
        elif contract_status in ('Requested', 'Pending', 'Completed', 'Cancelled'):
            ev_status = contract_status
        else:
            ev_status = 'Contracted'

        cur = db.cursor()
        cur.execute("""
            INSERT INTO vendor_contracts (
                contract_number, vendor_id, event_id, start_date, end_date,
                service_agreements, payment_terms, cost, status, document_url
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, [contract_number, vendor_id, event_id, start_date, end_date, agreements, payment_terms, cost, contract_status, doc_url])
        contract_id = cur.lastrowid

        # Also register in event_vendors assignment if event_id is given
        if event_id:
            service_desc = agreements or vendor.get("service_type") or "Vendor Service"
            cur.execute("""
                INSERT OR REPLACE INTO event_vendors (event_id, vendor_id, service_provided, cost, status)
                VALUES (?, ?, ?, ?, ?)
            """, [event_id, vendor_id, service_desc, cost, ev_status])

        event_name = event['title'] if event else 'General Services'
        # In-app notification for vendor
        cur.execute("""
            INSERT INTO notifications (recipient_type, recipient_role, recipient_id, title, message, type, notification_type, related_module, related_record_id, is_read, created_at)
            VALUES ('vendor', 'vendor', ?, 'New Contract Issued', ?, 'contract_update', 'contract_update', 'vendors', ?, 0, CURRENT_TIMESTAMP)
        """, [vendor_id, f"Contract {contract_number} issued for {event_name}.", contract_id])

        # In-app notification for organizer
        cur.execute("""
            INSERT INTO notifications (recipient_type, recipient_role, recipient_id, title, message, type, notification_type, related_module, related_record_id, is_read, created_at)
            VALUES ('organizer', 'organizer', 1, 'Contract Executed', ?, 'contract_update', 'contract_update', 'vendors', ?, 0, CURRENT_TIMESTAMP)
        """, [f"Contract {contract_number} executed with {vendor['company_name']} for {event_name} (₹{cost:,.2f}).", contract_id])

        # Recent activities
        cur.execute("""
            INSERT INTO activities (activity_type, title, subtitle, icon_type)
            VALUES ('contract_created', 'Contract executed', ?, 'ai-purple')
        """, [f"{contract_number}: {vendor['company_name']}{' -> ' + event['title'] if event else ''}"])

        db.commit()
        cur.close()

        new_c = query_db("SELECT * FROM vendor_contracts WHERE id = ?", [contract_id], one=True)
        return jsonify({"success": True, "message": f"Contract {contract_number} executed successfully.", "contract": new_c}), 201
    except Exception as e:
        db.rollback()
        return jsonify({"success": False, "error": str(e)}), 400

@app.route("/api/contracts/<int:contract_id>", methods=["DELETE"])
def delete_contract(contract_id):
    c = query_db("SELECT * FROM vendor_contracts WHERE id = ?", [contract_id], one=True)
    if not c:
        return jsonify({"success": False, "error": "Contract not found."}), 404
    try:
        execute_db("DELETE FROM vendor_contracts WHERE id = ?", [contract_id])
        return jsonify({"success": True, "message": f"Contract {c['contract_number']} deleted successfully."})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

@app.route("/api/contracts/<int:contract_id>", methods=["PATCH", "PUT"])
def update_contract(contract_id):
    c = query_db("SELECT * FROM vendor_contracts WHERE id = ?", [contract_id], one=True)
    if not c:
        return jsonify({"success": False, "error": "Contract not found."}), 404
    data = request.get_json() or {}
    new_status = data.get("status")
    if new_status and new_status not in ('Pending', 'Active', 'Completed', 'Cancelled', 'Renewed'):
        return jsonify({"success": False, "error": "Invalid contract status."}), 400
    try:
        status_to_set = new_status or c["status"]
        cost_to_set = float(data.get("cost", c["cost"]))
        execute_db("UPDATE vendor_contracts SET status = ?, cost = ? WHERE id = ?", [status_to_set, cost_to_set, contract_id])
        return jsonify({"success": True, "message": "Contract updated successfully."})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

@app.route("/api/vendors/assign", methods=["POST"])
def assign_vendor_to_event():
    data = request.get_json() or {}
    vendor_id = data.get("vendor_id")
    event_id = data.get("event_id")
    service = (data.get("service_provided") or "").strip()
    cost = float(data.get("cost") or 0.0)

    if not vendor_id or not event_id:
        return jsonify({"success": False, "error": "Vendor ID and Event ID are required."}), 400

    vendor = query_db("SELECT id, company_name, service_type FROM vendors WHERE id = ?", [vendor_id], one=True)
    if not vendor:
        return jsonify({"success": False, "error": "Vendor not found."}), 404

    event = query_db("SELECT id, title, budget FROM events WHERE id = ?", [event_id], one=True)
    if not event:
        return jsonify({"success": False, "error": "Event not found."}), 404

    # Prevent duplicate assignment
    existing = query_db("SELECT id FROM event_vendors WHERE event_id = ? AND vendor_id = ?", [event_id, vendor_id], one=True)
    if existing:
        return jsonify({"success": False, "error": f"Vendor '{vendor['company_name']}' is already assigned to event '{event['title']}'."}), 409

    try:
        service_text = service or vendor["service_type"]
        execute_db("""
            INSERT INTO event_vendors (event_id, vendor_id, service_provided, cost, status)
            VALUES (?, ?, ?, ?, 'Contracted')
        """, [event_id, vendor_id, service_text, cost])

        # Notification for assignment
        execute_db("""
            INSERT INTO notifications (recipient_type, recipient_id, title, message, type)
            VALUES ('vendor', ?, 'Event Assignment', ?, 'assignment')
        """, [vendor_id, f"You have been assigned to cover '{service_text}' for '{event['title']}'."])

        execute_db("""
            INSERT INTO activities (activity_type, title, subtitle, icon_type)
            VALUES ('vendor_assigned', 'Vendor assigned to event', ?, 'ai-blue')
        """, [f"{vendor['company_name']} -> {event['title']}"])

        return jsonify({
            "success": True,
            "message": f"Vendor '{vendor['company_name']}' assigned to '{event['title']}' successfully."
        }), 201
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

# ═════════════════════════════════════════════════════════════════════════
# 10. NOTIFICATIONS CENTER API
# ═════════════════════════════════════════════════════════════════════════

@app.route("/api/notifications", methods=["GET"])
def get_notifications():
    """
    Fetch notifications with support for filtering by read status, module, type,
    and sorting with newest first.
    """
    status_filter = request.args.get("status", "all").strip().lower()
    module_filter = request.args.get("module", "all").strip().lower()
    type_filter = request.args.get("type", "all").strip().lower()
    search_q = request.args.get("q", "").strip().lower()
    limit = request.args.get("limit", 100)
    try:
        limit = min(int(limit), 200)
    except:
        limit = 100

    query = "SELECT * FROM notifications WHERE 1=1"
    params = []

    if status_filter == "unread":
        query += " AND is_read = 0"
    elif status_filter == "read":
        query += " AND is_read = 1"

    if module_filter and module_filter != "all":
        query += " AND LOWER(COALESCE(related_module, '')) = ?"
        params.append(module_filter)

    if type_filter and type_filter != "all":
        query += " AND (LOWER(COALESCE(notification_type, '')) = ? OR LOWER(COALESCE(type, '')) = ?)"
        params.append(type_filter)
        params.append(type_filter)

    if search_q:
        query += " AND (LOWER(title) LIKE ? OR LOWER(message) LIKE ?)"
        params.append(f"%{search_q}%")
        params.append(f"%{search_q}%")

    query += " ORDER BY created_at DESC, id DESC LIMIT ?"
    params.append(limit)

    notifs = query_db(query, params)

    total_count = query_db("SELECT COUNT(*) AS c FROM notifications", one=True)["c"]
    unread_count = query_db("SELECT COUNT(*) AS c FROM notifications WHERE is_read = 0", one=True)["c"]
    read_count = total_count - unread_count

    return jsonify({
        "success": True,
        "notifications": [dict(n) for n in notifs],
        "total_count": total_count,
        "unread_count": unread_count,
        "read_count": read_count
    })

@app.route("/api/notifications/stats", methods=["GET"])
def get_notification_stats():
    total = query_db("SELECT COUNT(*) AS c FROM notifications", one=True)["c"]
    unread = query_db("SELECT COUNT(*) AS c FROM notifications WHERE is_read = 0", one=True)["c"]
    read = total - unread
    return jsonify({
        "success": True,
        "stats": {
            "total": total,
            "unread": unread,
            "read": read
        }
    })

@app.route("/api/notifications/<int:notif_id>/read", methods=["POST"])
def mark_single_notification_read(notif_id):
    notif = query_db("SELECT * FROM notifications WHERE id = ?", [notif_id], one=True)
    if not notif:
        return jsonify({"success": False, "error": "Notification not found"}), 404
    execute_db("UPDATE notifications SET is_read = 1 WHERE id = ?", [notif_id])
    return jsonify({"success": True, "message": "Notification marked as read", "id": notif_id})

@app.route("/api/notifications/<int:notif_id>/unread", methods=["POST"])
def mark_single_notification_unread(notif_id):
    notif = query_db("SELECT * FROM notifications WHERE id = ?", [notif_id], one=True)
    if not notif:
        return jsonify({"success": False, "error": "Notification not found"}), 404
    execute_db("UPDATE notifications SET is_read = 0 WHERE id = ?", [notif_id])
    return jsonify({"success": True, "message": "Notification marked as unread", "id": notif_id})

@app.route("/api/notifications/mark-all-read", methods=["POST"])
@app.route("/api/notifications/mark-read", methods=["POST"])
def mark_all_notifications_read():
    execute_db("UPDATE notifications SET is_read = 1 WHERE is_read = 0")
    return jsonify({"success": True, "message": "All notifications marked as read."})

@app.route("/api/notifications/<int:notif_id>", methods=["DELETE"])
def delete_notification(notif_id):
    notif = query_db("SELECT * FROM notifications WHERE id = ?", [notif_id], one=True)
    if not notif:
        return jsonify({"success": False, "error": "Notification not found"}), 404
    execute_db("DELETE FROM notifications WHERE id = ?", [notif_id])
    return jsonify({"success": True, "message": "Notification deleted."})


# ═════════════════════════════════════════════════════════════════════════
# 10.5 SPONSORS MANAGEMENT API
# ═════════════════════════════════════════════════════════════════════════

@app.route("/api/sponsors", methods=["GET"])
def get_sponsors():
    """
    List sponsors with status filtering, search across names and event,
    and joined event information.
    """
    status_filter = request.args.get("status", "all").strip()
    search_q = request.args.get("search", "").strip().lower()
    event_id = request.args.get("event_id")

    query = """
        SELECT s.*, e.title AS event_title, e.event_date, e.event_type
        FROM sponsors s
        LEFT JOIN events e ON s.event_id = e.id
        WHERE 1=1
    """
    params = []

    if status_filter and status_filter.lower() != "all":
        query += " AND LOWER(s.status) = ?"
        params.append(status_filter.lower())

    if event_id:
        query += " AND s.event_id = ?"
        params.append(event_id)

    if search_q:
        query += """ AND (
            LOWER(s.sponsor_name) LIKE ? OR
            LOWER(s.company_name) LIKE ? OR
            LOWER(s.contact_person) LIKE ? OR
            LOWER(s.email) LIKE ? OR
            LOWER(s.phone) LIKE ? OR
            LOWER(COALESCE(e.title, '')) LIKE ?
        )"""
        p = f"%{search_q}%"
        params.extend([p, p, p, p, p, p])

    query += " ORDER BY s.created_at DESC, s.id DESC"

    sponsors = query_db(query, params)
    return jsonify({"success": True, "sponsors": [dict(s) for s in sponsors]})

@app.route("/api/sponsors/stats", methods=["GET"])
def get_sponsors_stats():
    total = query_db("SELECT COUNT(*) AS c FROM sponsors", one=True)["c"]
    pending = query_db("SELECT COUNT(*) AS c FROM sponsors WHERE LOWER(status) = 'pending'", one=True)["c"]
    approved = query_db("SELECT COUNT(*) AS c FROM sponsors WHERE LOWER(status) = 'approved'", one=True)["c"]
    rejected = query_db("SELECT COUNT(*) AS c FROM sponsors WHERE LOWER(status) = 'rejected'", one=True)["c"]
    sum_res = query_db("SELECT SUM(investment_amount) AS s FROM sponsors WHERE LOWER(status) = 'approved'", one=True)["s"]
    total_investment = float(sum_res or 0)

    return jsonify({
        "success": True,
        "stats": {
            "total_sponsors": total,
            "pending_requests": pending,
            "approved_sponsors": approved,
            "rejected_requests": rejected,
            "total_investment": total_investment
        }
    })

@app.route("/api/sponsors/<int:sponsor_id>", methods=["GET"])
def get_sponsor_details(sponsor_id):
    sponsor = query_db("""
        SELECT s.*, e.title AS event_title, e.event_date, e.event_type, e.budget AS event_budget
        FROM sponsors s
        LEFT JOIN events e ON s.event_id = e.id
        WHERE s.id = ?
    """, [sponsor_id], one=True)
    if not sponsor:
        return jsonify({"success": False, "error": "Sponsor not found"}), 404
    return jsonify({"success": True, "sponsor": dict(sponsor)})

@app.route("/api/sponsors", methods=["POST"])
def create_sponsor():
    data = request.get_json() or {}
    sponsor_name = (data.get("sponsor_name") or data.get("company_name") or "").strip()
    company_name = (data.get("company_name") or sponsor_name).strip()
    contact_person = (data.get("contact_person") or "").strip()
    email = (data.get("email") or "").strip().lower()
    phone = (data.get("phone") or "").strip()
    investment_purpose = (data.get("investment_purpose") or "").strip()
    event_id = data.get("event_id")

    try:
        investment_amount = float(data.get("investment_amount") or 0)
    except (ValueError, TypeError):
        return jsonify({"success": False, "error": "Valid investment amount is required."}), 400

    if not sponsor_name and not company_name:
        return jsonify({"success": False, "error": "Sponsor or Company Name is required."}), 400
    if not contact_person:
        return jsonify({"success": False, "error": "Contact Person is required."}), 400
    if not email:
        return jsonify({"success": False, "error": "Contact Email is required."}), 400
    if investment_amount <= 0:
        return jsonify({"success": False, "error": "Investment amount must be greater than 0."}), 400
    if not event_id:
        return jsonify({"success": False, "error": "Please select a target event for sponsorship."}), 400

    event = query_db("SELECT id, title FROM events WHERE id = ?", [event_id], one=True)
    if not event:
        return jsonify({"success": False, "error": "Selected event does not exist."}), 404

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    try:
        new_id = execute_db("""
            INSERT INTO sponsors (
                sponsor_name, company_name, contact_person, email, phone,
                investment_amount, investment_purpose, event_id, status,
                created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?)
        """, [sponsor_name, company_name, contact_person, email, phone, investment_amount, investment_purpose, event_id, now_str, now_str])

        # Generate Real Notification
        create_system_notification(
            title="New Sponsorship Request",
            message=f"{company_name} submitted ₹{investment_amount:,.0f} sponsorship request for '{event['title']}'",
            notif_type="sponsor_request",
            module="sponsors",
            record_id=new_id,
            role="admin"
        )

        # Log in activities
        execute_db("""
            INSERT INTO activities (activity_type, title, subtitle, icon_type)
            VALUES ('sponsor_request', 'New Sponsor Request', ?, 'ai-purple')
        """, [f"{company_name} - ₹{investment_amount:,.0f} ({event['title']})"])

        created = query_db("SELECT * FROM sponsors WHERE id = ?", [new_id], one=True)
        return jsonify({
            "success": True,
            "message": "Sponsorship request submitted successfully.",
            "sponsor": dict(created)
        }), 201
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

@app.route("/api/sponsors/<int:sponsor_id>/approve", methods=["POST"])
def approve_sponsor(sponsor_id):
    admin_user = get_current_admin_or_organizer()
    reviewer_name = admin_user["name"] if admin_user else "System Admin"

    sponsor = query_db("""
        SELECT s.*, e.title AS event_title 
        FROM sponsors s 
        LEFT JOIN events e ON s.event_id = e.id 
        WHERE s.id = ?
    """, [sponsor_id], one=True)

    if not sponsor:
        return jsonify({"success": False, "error": "Sponsor record not found."}), 404

    if sponsor["status"] == "Approved":
        return jsonify({"success": False, "error": "This sponsorship request is already approved."}), 400

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    execute_db("""
        UPDATE sponsors
        SET status = 'Approved', reviewed_by = ?, reviewed_at = ?, updated_at = ?
        WHERE id = ?
    """, [reviewer_name, now_str, now_str, sponsor_id])

    event_title = sponsor["event_title"] or "Event"
    amt_formatted = f"₹{float(sponsor['investment_amount']):,.0f}"

    # Generate Real Notification
    create_system_notification(
        title="Sponsorship Approved",
        message=f"{sponsor['company_name']} ({amt_formatted}) was approved for '{event_title}' by {reviewer_name}",
        notif_type="sponsor_approved",
        module="sponsors",
        record_id=sponsor_id,
        role="organizer"
    )

    # Log activity
    execute_db("""
        INSERT INTO activities (activity_type, title, subtitle, icon_type)
        VALUES ('sponsor_approved', 'Sponsorship Approved', ?, 'ai-green')
    """, [f"{sponsor['company_name']} approved for {event_title} ({amt_formatted})"])

    updated = query_db("""
        SELECT s.*, e.title AS event_title, e.event_date, e.event_type
        FROM sponsors s
        LEFT JOIN events e ON s.event_id = e.id
        WHERE s.id = ?
    """, [sponsor_id], one=True)

    return jsonify({
        "success": True,
        "message": f"Sponsorship request from {sponsor['company_name']} has been approved.",
        "sponsor": dict(updated)
    })

@app.route("/api/sponsors/<int:sponsor_id>/reject", methods=["POST"])
def reject_sponsor(sponsor_id):
    admin_user = get_current_admin_or_organizer()
    reviewer_name = admin_user["name"] if admin_user else "System Admin"

    sponsor = query_db("""
        SELECT s.*, e.title AS event_title 
        FROM sponsors s 
        LEFT JOIN events e ON s.event_id = e.id 
        WHERE s.id = ?
    """, [sponsor_id], one=True)

    if not sponsor:
        return jsonify({"success": False, "error": "Sponsor record not found."}), 404

    if sponsor["status"] == "Rejected":
        return jsonify({"success": False, "error": "This sponsorship request is already rejected."}), 400

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    execute_db("""
        UPDATE sponsors
        SET status = 'Rejected', reviewed_by = ?, reviewed_at = ?, updated_at = ?
        WHERE id = ?
    """, [reviewer_name, now_str, now_str, sponsor_id])

    event_title = sponsor["event_title"] or "Event"

    # Generate Real Notification
    create_system_notification(
        title="Sponsorship Rejected",
        message=f"{sponsor['company_name']} sponsorship request for '{event_title}' was rejected by {reviewer_name}",
        notif_type="sponsor_rejected",
        module="sponsors",
        record_id=sponsor_id,
        role="organizer"
    )

    # Log activity
    execute_db("""
        INSERT INTO activities (activity_type, title, subtitle, icon_type)
        VALUES ('sponsor_rejected', 'Sponsorship Rejected', ?, 'ai-red')
    """, [f"{sponsor['company_name']} rejected for {event_title}"])

    updated = query_db("""
        SELECT s.*, e.title AS event_title, e.event_date, e.event_type
        FROM sponsors s
        LEFT JOIN events e ON s.event_id = e.id
        WHERE s.id = ?
    """, [sponsor_id], one=True)

    return jsonify({
        "success": True,
        "message": f"Sponsorship request from {sponsor['company_name']} has been rejected.",
        "sponsor": dict(updated)
    })

@app.route("/api/sponsors/<int:sponsor_id>/pending", methods=["POST"])
def pending_sponsor(sponsor_id):
    admin_user = get_current_admin_or_organizer()
    reviewer_name = admin_user["name"] if admin_user else "System Admin"

    sponsor = query_db("""
        SELECT s.*, e.title AS event_title 
        FROM sponsors s 
        LEFT JOIN events e ON s.event_id = e.id 
        WHERE s.id = ?
    """, [sponsor_id], one=True)

    if not sponsor:
        return jsonify({"success": False, "error": "Sponsor record not found."}), 404

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    execute_db("""
        UPDATE sponsors
        SET status = 'Pending', reviewed_by = ?, reviewed_at = ?, updated_at = ?
        WHERE id = ?
    """, [reviewer_name, now_str, now_str, sponsor_id])

    event_title = sponsor["event_title"] or "Event"

    # Generate Real Notification
    create_system_notification(
        title="Sponsorship Under Review",
        message=f"{sponsor['company_name']} sponsorship request for '{event_title}' marked as Pending under review by {reviewer_name}",
        notif_type="sponsor_pending",
        module="sponsors",
        record_id=sponsor_id,
        role="organizer"
    )

    # Log activity
    execute_db("""
        INSERT INTO activities (activity_type, title, subtitle, icon_type)
        VALUES ('sponsor_pending', 'Sponsorship Under Review', ?, 'ai-orange')
    """, [f"{sponsor['company_name']} marked Pending ({event_title})"])

    updated = query_db("""
        SELECT s.*, e.title AS event_title, e.event_date, e.event_type
        FROM sponsors s
        LEFT JOIN events e ON s.event_id = e.id
        WHERE s.id = ?
    """, [sponsor_id], one=True)

    return jsonify({
        "success": True,
        "message": f"Sponsorship request from {sponsor['company_name']} is kept under review (Pending).",
        "sponsor": dict(updated)
    })

@app.route("/api/sponsors/<int:sponsor_id>/status", methods=["PATCH", "POST"])
def update_sponsor_status(sponsor_id):
    data = request.get_json() or {}
    new_status = (data.get("status") or "").strip().capitalize()
    if new_status not in ["Pending", "Approved", "Rejected"]:
        return jsonify({"success": False, "error": "Invalid status. Allowed: Pending, Approved, Rejected"}), 400

    if new_status == "Approved":
        return approve_sponsor(sponsor_id)
    elif new_status == "Rejected":
        return reject_sponsor(sponsor_id)
    else:
        return pending_sponsor(sponsor_id)

@app.route("/api/sponsors/<int:sponsor_id>", methods=["PUT", "PATCH"])
def update_sponsor(sponsor_id):
    sponsor = query_db("SELECT * FROM sponsors WHERE id = ?", [sponsor_id], one=True)
    if not sponsor:
        return jsonify({"success": False, "error": "Sponsor not found"}), 404

    data = request.get_json() or {}
    sponsor_name = data.get("sponsor_name", sponsor["sponsor_name"]).strip()
    company_name = data.get("company_name", sponsor["company_name"]).strip()
    contact_person = data.get("contact_person", sponsor["contact_person"]).strip()
    email = data.get("email", sponsor["email"]).strip()
    phone = data.get("phone", sponsor["phone"]).strip()
    investment_amount = float(data.get("investment_amount", sponsor["investment_amount"]))
    investment_purpose = data.get("investment_purpose", sponsor["investment_purpose"]).strip()
    event_id = data.get("event_id", sponsor["event_id"])
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    execute_db("""
        UPDATE sponsors
        SET sponsor_name = ?, company_name = ?, contact_person = ?, email = ?,
            phone = ?, investment_amount = ?, investment_purpose = ?, event_id = ?,
            updated_at = ?
        WHERE id = ?
    """, [sponsor_name, company_name, contact_person, email, phone, investment_amount, investment_purpose, event_id, now_str, sponsor_id])

    updated = query_db("""
        SELECT s.*, e.title AS event_title, e.event_date, e.event_type
        FROM sponsors s
        LEFT JOIN events e ON s.event_id = e.id
        WHERE s.id = ?
    """, [sponsor_id], one=True)
    return jsonify({"success": True, "sponsor": dict(updated)})

@app.route("/api/sponsors/<int:sponsor_id>", methods=["DELETE"])
def delete_sponsor(sponsor_id):
    sponsor = query_db("SELECT * FROM sponsors WHERE id = ?", [sponsor_id], one=True)
    if not sponsor:
        return jsonify({"success": False, "error": "Sponsor not found"}), 404

    execute_db("DELETE FROM sponsors WHERE id = ?", [sponsor_id])
    return jsonify({"success": True, "message": f"Sponsor '{sponsor['company_name']}' deleted."})


# ═════════════════════════════════════════════════════════════════════════
# 11. VENDOR DASHBOARD APIS (Dedicated for Vendor Role)
# ═════════════════════════════════════════════════════════════════════════

def get_current_vendor_user():
    """Helper to get currently logged-in vendor user and linked vendor entity."""
    user_id = session.get("user_id")
    user = None
    if user_id:
        user = query_db("SELECT * FROM users WHERE id = ?", [user_id], one=True)

    # Support header or query param for dev/API testing
    if not user:
        req_email = request.headers.get("X-User-Email") or request.args.get("email")
        if req_email:
            user = query_db("SELECT * FROM users WHERE LOWER(email) = ?", [req_email.strip().lower()], one=True)

    # Support vendor_id directly in query params (e.g. from localStorage or admin view)
    vendor_id_param = request.args.get("vendor_id")
    if vendor_id_param:
        param_v = query_db("SELECT * FROM vendors WHERE id = ?", [vendor_id_param], one=True)
        if param_v:
            param_u = query_db("SELECT * FROM users WHERE id = ?", [param_v["user_id"]], one=True) if param_v.get("user_id") else None
            return param_u or user, param_v

    if not user:
        # Fallback to demo vendor if session absent
        user = query_db("SELECT * FROM users WHERE role = 'vendor' ORDER BY id DESC LIMIT 1", one=True)

    if not user:
        return None, None

    # Link or find vendor entity
    vendor = query_db("SELECT * FROM vendors WHERE user_id = ?", [user["id"]], one=True)
    if not vendor:
        vendor = query_db("SELECT * FROM vendors WHERE LOWER(contact_email) = ?", [user["email"].lower()], one=True)
        if vendor:
            execute_db("UPDATE vendors SET user_id = ? WHERE id = ?", [user["id"], vendor["id"]])
            vendor = query_db("SELECT * FROM vendors WHERE id = ?", [vendor["id"]], one=True)
        else:
            phone = user.get("phone", "") or ""
            v_id = execute_db("""
                INSERT INTO vendors (user_id, company_name, service_type, contact_person, contact_email, contact_phone, status, approval_status)
                VALUES (?, ?, 'Event Services', ?, ?, ?, 'Active', 'Approved')
            """, [user["id"], user["name"], user["name"], user["email"].lower(), phone])
            vendor = query_db("SELECT * FROM vendors WHERE id = ?", [v_id], one=True)

    return user, vendor


@app.route("/api/vendor-dashboard/profile", methods=["GET"])
def get_vendor_profile():
    user, vendor = get_current_vendor_user()
    if not vendor:
        return jsonify({"success": False, "error": "Vendor account not found or unauthenticated."}), 401

    v_id = vendor["id"]
    assigned_count = query_db("SELECT COUNT(*) AS c FROM event_vendors WHERE vendor_id = ?", [v_id], one=True)["c"]
    active_contracts = query_db("SELECT COUNT(*) AS c FROM vendor_contracts WHERE vendor_id = ? AND status = 'Active'", [v_id], one=True)["c"]
    completed_count = query_db("SELECT COUNT(*) AS c FROM event_vendors WHERE vendor_id = ? AND status = 'Completed'", [v_id], one=True)["c"]

    val_row = query_db("SELECT COALESCE(SUM(cost), 0.0) AS s FROM vendor_contracts WHERE vendor_id = ?", [v_id], one=True)
    total_val = val_row["s"] if val_row else 0.0
    if total_val == 0.0:
        ev_val_row = query_db("SELECT COALESCE(SUM(cost), 0.0) AS s FROM event_vendors WHERE vendor_id = ?", [v_id], one=True)
        total_val = ev_val_row["s"] if ev_val_row else 0.0

    unread_notifs = query_db("""
        SELECT COUNT(*) AS c FROM notifications
        WHERE ((recipient_type = 'vendor' AND recipient_id = ?) OR recipient_type = 'all')
          AND is_read = 0
    """, [v_id], one=True)["c"]

    return jsonify({
        "success": True,
        "user": user,
        "vendor": vendor,
        "stats": {
            "total_assigned_works": assigned_count,
            "active_contracts": active_contracts,
            "completed_works": completed_count,
            "total_contract_value": total_val,
            "unread_notifications": unread_notifs
        }
    })


@app.route("/api/vendor-dashboard/profile", methods=["PUT", "PATCH"])
def update_vendor_profile():
    user, vendor = get_current_vendor_user()
    if not vendor:
        return jsonify({"success": False, "error": "Vendor not authenticated."}), 401

    data = request.get_json() or {}
    company_name = (data.get("company_name") or vendor["company_name"]).strip()
    contact_person = (data.get("contact_person") or vendor["contact_person"]).strip()
    contact_phone = (data.get("contact_phone") or vendor.get("contact_phone") or "").strip()
    service_type = (data.get("service_type") or vendor["service_type"]).strip()

    try:
        execute_db("""
            UPDATE vendors
            SET company_name = ?, contact_person = ?, contact_phone = ?, service_type = ?
            WHERE id = ?
        """, [company_name, contact_person, contact_phone, service_type, vendor["id"]])

        if user:
            execute_db("""
                UPDATE users
                SET name = ?, phone = ?
                WHERE id = ?
            """, [contact_person or company_name, contact_phone, user["id"]])

        updated_v = query_db("SELECT * FROM vendors WHERE id = ?", [vendor["id"]], one=True)
        updated_u = query_db("SELECT * FROM users WHERE id = ?", [user["id"]], one=True) if user else None

        return jsonify({
            "success": True,
            "message": "Profile updated successfully.",
            "vendor": updated_v,
            "user": updated_u
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400


@app.route("/api/vendor-dashboard/assigned-works", methods=["GET"])
def get_vendor_assigned_works():
    user, vendor = get_current_vendor_user()
    if not vendor:
        return jsonify({"success": False, "error": "Vendor not authenticated."}), 401

    v_id = vendor["id"]
    
    # 1. Fetch works assigned via event_vendors
    assignments = query_db("""
        SELECT ev.id AS assignment_id,
               ev.event_id,
               ev.service_provided,
               ev.cost,
               ev.status AS assignment_status,
               ev.created_at AS assigned_at,
               e.title AS event_title,
               e.event_date,
               e.start_time,
               e.end_time,
               e.description AS event_description,
               e.status AS event_status,
               e.event_type AS event_category,
               e.organizer_name,
               e.contact_email AS organizer_email,
               v.name AS venue_name,
               v.location AS venue_address,
               vc.id AS contract_id,
               vc.contract_number,
               vc.start_date AS contract_start,
               vc.end_date AS contract_end,
               vc.payment_terms,
               vc.service_agreements,
               vc.status AS contract_status
        FROM event_vendors ev
        JOIN events e ON ev.event_id = e.id
        LEFT JOIN venues v ON e.venue_id = v.id
        LEFT JOIN vendor_contracts vc ON vc.vendor_id = ev.vendor_id AND vc.event_id = ev.event_id
        WHERE ev.vendor_id = ?
        ORDER BY ev.id DESC
    """, [v_id])

    # 2. Also include any standalone contracts for this vendor
    standalone_contracts = query_db("""
        SELECT vc.id AS contract_id,
               vc.contract_number,
               vc.vendor_id,
               vc.event_id,
               vc.start_date AS contract_start,
               vc.end_date AS contract_end,
               vc.service_agreements,
               vc.payment_terms,
               vc.cost,
               vc.status AS contract_status,
               vc.created_at AS assigned_at,
               e.title AS event_title,
               e.event_date,
               e.start_time,
               e.end_time,
               e.description AS event_description,
               e.event_type AS event_category,
               e.organizer_name,
               v.name AS venue_name,
               v.location AS venue_address
        FROM vendor_contracts vc
        LEFT JOIN events e ON vc.event_id = e.id
        LEFT JOIN venues v ON e.venue_id = v.id
        WHERE vc.vendor_id = ?
          AND (vc.event_id IS NULL OR vc.event_id NOT IN (SELECT event_id FROM event_vendors WHERE vendor_id = ?))
        ORDER BY vc.id DESC
    """, [v_id, v_id])

    for sc in standalone_contracts:
        assignments.append({
            "assignment_id": f"cnt-{sc['contract_id']}",
            "event_id": sc.get("event_id"),
            "service_provided": sc.get("service_agreements") or "General Contract Services",
            "cost": sc.get("cost", 0.0),
            "assignment_status": "Contracted" if sc.get("contract_status") == "Active" else sc.get("contract_status"),
            "assigned_at": sc.get("assigned_at"),
            "event_title": sc.get("event_title") or "General Service Agreement",
            "event_date": sc.get("event_date") or sc.get("contract_start"),
            "start_time": sc.get("start_time") or "09:00",
            "end_time": sc.get("end_time") or "18:00",
            "event_location": sc.get("venue_address") or "Designated Site",
            "event_description": sc.get("event_description") or sc.get("service_agreements") or "Service contract delivery.",
            "event_category": sc.get("event_category") or "General",
            "venue_name": sc.get("venue_name") or "On-Site Delivery",
            "organizer_name": sc.get("organizer_name") or "EventSphere Operations",
            "contract_id": sc["contract_id"],
            "contract_number": sc["contract_number"],
            "contract_start": sc["contract_start"],
            "contract_end": sc["contract_end"],
            "payment_terms": sc["payment_terms"],
            "service_agreements": sc["service_agreements"],
            "contract_status": sc["contract_status"]
        })

    return jsonify({
        "success": True,
        "vendor_id": v_id,
        "vendor_name": vendor["company_name"],
        "count": len(assignments),
        "works": assignments
    })


@app.route("/api/vendor-dashboard/assigned-works/<assignment_id>/status", methods=["PATCH", "POST"])
def update_vendor_work_status(assignment_id):
    user, vendor = get_current_vendor_user()
    if not vendor:
        return jsonify({"success": False, "error": "Vendor not authenticated."}), 401

    data = request.get_json() or {}
    new_status = (data.get("status") or "").strip()
    valid_statuses = ('Requested', 'Pending', 'Contracted', 'Completed', 'Cancelled')
    if new_status not in valid_statuses:
        return jsonify({"success": False, "error": f"Invalid status. Must be one of: {', '.join(valid_statuses)}"}), 400

    if str(assignment_id).isdigit():
        asg_id = int(assignment_id)
        assignment = query_db("SELECT ev.*, e.title AS event_title FROM event_vendors ev JOIN events e ON ev.event_id = e.id WHERE ev.id = ? AND ev.vendor_id = ?", [asg_id, vendor["id"]], one=True)
        if not assignment:
            return jsonify({"success": False, "error": "Assignment not found or does not belong to this vendor."}), 404

        try:
            execute_db("UPDATE event_vendors SET status = ? WHERE id = ?", [new_status, asg_id])
            
            # Notify organizer
            execute_db("""
                INSERT INTO notifications (recipient_type, recipient_id, title, message, type)
                VALUES ('organizer', 1, 'Vendor Status Update', ?, 'assignment')
            """, [f"Vendor '{vendor['company_name']}' updated work status for '{assignment['event_title']}' to '{new_status}'."])

            # Log activity
            execute_db("""
                INSERT INTO activities (activity_type, title, subtitle, icon_type)
                VALUES ('vendor_status_updated', 'Vendor work updated', ?, 'ai-teal')
            """, [f"{vendor['company_name']}: {assignment['event_title']} -> {new_status}"])

            return jsonify({"success": True, "message": f"Status updated to '{new_status}' successfully."})
        except Exception as e:
            return jsonify({"success": False, "error": str(e)}), 400
    else:
        cnt_id = int(str(assignment_id).replace("cnt-", ""))
        cnt = query_db("SELECT * FROM vendor_contracts WHERE id = ? AND vendor_id = ?", [cnt_id, vendor["id"]], one=True)
        if not cnt:
            return jsonify({"success": False, "error": "Contract not found."}), 404
        c_status = 'Completed' if new_status == 'Completed' else ('Cancelled' if new_status == 'Cancelled' else 'Active')
        execute_db("UPDATE vendor_contracts SET status = ? WHERE id = ?", [c_status, cnt_id])
        return jsonify({"success": True, "message": f"Contract status updated to '{c_status}'."})


@app.route("/api/vendor-dashboard/notifications", methods=["GET"])
def get_vendor_notifications():
    user, vendor = get_current_vendor_user()
    if not vendor:
        return jsonify({"success": False, "error": "Vendor not authenticated."}), 401

    v_id = vendor["id"]
    notifs = query_db("""
        SELECT * FROM notifications
        WHERE (recipient_type = 'vendor' AND recipient_id = ?)
           OR recipient_type = 'all'
        ORDER BY created_at DESC
        LIMIT 50
    """, [v_id])

    unread_count = query_db("""
        SELECT COUNT(*) AS c FROM notifications
        WHERE ((recipient_type = 'vendor' AND recipient_id = ?) OR recipient_type = 'all')
          AND is_read = 0
    """, [v_id], one=True)["c"]

    return jsonify({
        "success": True,
        "notifications": notifs,
        "unread_count": unread_count
    })


@app.route("/api/vendor-dashboard/notifications/mark-read", methods=["POST"])
def mark_vendor_notifications_read():
    user, vendor = get_current_vendor_user()
    if not vendor:
        return jsonify({"success": False, "error": "Vendor not authenticated."}), 401

    v_id = vendor["id"]
    execute_db("""
        UPDATE notifications
        SET is_read = 1
        WHERE ((recipient_type = 'vendor' AND recipient_id = ?) OR recipient_type = 'all')
          AND is_read = 0
    """, [v_id])

    return jsonify({"success": True, "message": "All vendor notifications marked as read."})


@app.route("/api/vendor-dashboard/notifications/<int:notif_id>/read", methods=["POST"])
def mark_single_vendor_notif_read(notif_id):
    user, vendor = get_current_vendor_user()
    if not vendor:
        return jsonify({"success": False, "error": "Vendor not authenticated."}), 401

    v_id = vendor["id"]
    execute_db("""
        UPDATE notifications
        SET is_read = 1
        WHERE id = ? AND ((recipient_type = 'vendor' AND recipient_id = ?) OR recipient_type = 'all')
    """, [notif_id, v_id])

    return jsonify({"success": True, "message": "Notification marked as read."})


# ═════════════════════════════════════════════════════════════════════════
# 10. BUDGET & EXPENSES CRUD API
# ═════════════════════════════════════════════════════════════════════════

@app.route("/api/expenses", methods=["GET"])
def get_expenses():
    event_id = request.args.get("event_id")
    if event_id:
        expenses = query_db("""
            SELECT ex.*, e.title AS event_title, v.company_name AS vendor_name
            FROM expenses ex
            JOIN events e ON ex.event_id = e.id
            LEFT JOIN vendors v ON ex.vendor_id = v.id
            WHERE ex.event_id = ?
            ORDER BY ex.expense_date DESC
        """, [event_id])
    else:
        expenses = query_db("""
            SELECT ex.*, e.title AS event_title, v.company_name AS vendor_name
            FROM expenses ex
            JOIN events e ON ex.event_id = e.id
            LEFT JOIN vendors v ON ex.vendor_id = v.id
            ORDER BY ex.expense_date DESC
        """)
    return jsonify(expenses)

@app.route("/api/expenses", methods=["POST"])
def create_expense():
    data = request.get_json() or {}
    event_id = data.get("event_id", 1)
    category = data.get("category", "General")
    description = data.get("description") or data.get("title", "").strip()
    amount = float(data.get("amount", 0.0))
    status = data.get("status", "Approved")
    vendor_id = data.get("vendor_id")

    if not description or amount <= 0:
        return jsonify({"error": "Description and valid positive amount are required"}), 400

    try:
        exp_id = execute_db("""
            INSERT INTO expenses (event_id, category, description, amount, status, vendor_id)
            VALUES (?, ?, ?, ?, ?, ?)
        """, [event_id, category, description, amount, status, vendor_id])

        new_exp = query_db("SELECT * FROM expenses WHERE id = ?", [exp_id], one=True)
        return jsonify({"success": True, "id": exp_id, "expense": new_exp}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/expenses/<int:expense_id>", methods=["PUT", "PATCH"])
def update_expense(expense_id):
    exp = query_db("SELECT * FROM expenses WHERE id = ?", [expense_id], one=True)
    if not exp:
        return jsonify({"error": "Expense not found"}), 404

    data = request.get_json() or {}
    category = data.get("category", exp["category"])
    description = data.get("description", exp["description"]).strip()
    amount = float(data.get("amount", exp["amount"]))
    status = data.get("status", exp["status"])

    try:
        execute_db("""
            UPDATE expenses
            SET category = ?, description = ?, amount = ?, status = ?
            WHERE id = ?
        """, [category, description, amount, status, expense_id])
        updated = query_db("SELECT * FROM expenses WHERE id = ?", [expense_id], one=True)
        return jsonify({"success": True, "expense": updated})
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/expenses/<int:expense_id>", methods=["DELETE"])
def delete_expense(expense_id):
    exp = query_db("SELECT * FROM expenses WHERE id = ?", [expense_id], one=True)
    if not exp:
        return jsonify({"error": "Expense not found"}), 404

    execute_db("DELETE FROM expenses WHERE id = ?", [expense_id])
    return jsonify({"success": True, "message": "Expense deleted successfully"})


# ═════════════════════════════════════════════════════════════════════════
# 11. REPORTS & OVERALL ANALYTICS API
# ═════════════════════════════════════════════════════════════════════════

@app.route("/api/reports/overall", methods=["GET"])
def get_overall_reports():
    try:
        # 1. Events KPI
        total_events = query_db("SELECT COUNT(*) AS c FROM events", one=True)["c"]
        confirmed_events = query_db("SELECT COUNT(*) AS c FROM events WHERE status = 'Confirmed'", one=True)["c"]
        planning_events = query_db("SELECT COUNT(*) AS c FROM events WHERE status IN ('Planning', 'Draft')", one=True)["c"]
        completed_events = query_db("SELECT COUNT(*) AS c FROM events WHERE status = 'Completed'", one=True)["c"]

        # 2. Budget & Financials
        total_budget_row = query_db("SELECT COALESCE(SUM(budget), 0.0) AS b FROM events", one=True)
        total_budget = float(total_budget_row["b"]) if total_budget_row else 0.0

        total_expenses_row = query_db("SELECT COALESCE(SUM(amount), 0.0) AS s FROM expenses", one=True)
        total_expenses = float(total_expenses_row["s"]) if total_expenses_row else 0.0

        budget_remaining = max(0.0, total_budget - total_expenses)
        spend_percentage = round((total_expenses / total_budget * 100), 1) if total_budget > 0 else 0

        # 3. Attendees KPI
        expected_attendees = query_db("SELECT COALESCE(SUM(expected_attendees), 0) AS c FROM events", one=True)["c"]
        total_attendees = query_db("SELECT COUNT(*) AS c FROM attendees", one=True)["c"]
        total_registrations = query_db("SELECT COUNT(*) AS c FROM event_registrations", one=True)["c"]

        # 4. Venues KPI
        total_venues = query_db("SELECT COUNT(*) AS c FROM venues", one=True)["c"]
        available_venues = query_db("SELECT COUNT(*) AS c FROM venues WHERE status = 'Available'", one=True)["c"]
        booked_venues = query_db("SELECT COUNT(*) AS c FROM venues WHERE status = 'Booked'", one=True)["c"]
        total_capacity = query_db("SELECT COALESCE(SUM(capacity), 0) AS c FROM venues", one=True)["c"]
        venue_utilization = round((booked_venues / total_venues * 100), 1) if total_venues > 0 else 0

        # 5. Resources KPI
        total_resources = query_db("SELECT COUNT(*) AS c FROM resources", one=True)["c"]
        in_use_resources = query_db("SELECT COUNT(*) AS c FROM resources WHERE status = 'In Use'", one=True)["c"]
        total_units = query_db("SELECT COALESCE(SUM(total_quantity), 0) AS c FROM resources", one=True)["c"]
        available_units = query_db("SELECT COALESCE(SUM(available_quantity), 0) AS c FROM resources", one=True)["c"]
        resource_utilization = round(((total_units - available_units) / total_units * 100), 1) if total_units > 0 else 0

        # 6. Vendors KPI
        total_vendors = query_db("SELECT COUNT(*) AS c FROM vendors", one=True)["c"]
        active_vendors = query_db("SELECT COUNT(*) AS c FROM vendors WHERE status = 'Active'", one=True)["c"]
        vendor_exp_row = query_db("SELECT COALESCE(SUM(amount), 0.0) AS s FROM expenses WHERE vendor_id IS NOT NULL", one=True)
        vendor_expenses = float(vendor_exp_row["s"]) if vendor_exp_row else 0.0

        # 7. Events by Type Breakdown
        events_by_type = query_db("""
            SELECT event_type AS type, COUNT(*) AS count,
                   COALESCE(SUM(budget), 0.0) AS total_budget,
                   COALESCE(SUM(expected_attendees), 0) AS total_attendees
            FROM events
            GROUP BY event_type
            ORDER BY count DESC
        """)

        # 8. Expenses by Category Breakdown
        expenses_by_category = query_db("""
            SELECT category, COUNT(*) AS count,
                   COALESCE(SUM(amount), 0.0) AS total_amount
            FROM expenses
            GROUP BY category
            ORDER BY total_amount DESC
        """)

        # 9. Top Events with Detail
        events_list = query_db("""
            SELECT e.id, e.title, e.event_type, e.event_date, e.start_time, e.end_time,
                   e.expected_attendees, e.budget, e.status, e.banner_url,
                   COALESCE(v.name, 'Unassigned') AS venue_name,
                   COALESCE((SELECT SUM(amount) FROM expenses WHERE event_id = e.id), 0.0) AS actual_spent
            FROM events e
            LEFT JOIN venues v ON e.venue_id = v.id
            ORDER BY e.event_date ASC
        """)

        # 10. Venues Breakdown
        venues_list = query_db("""
            SELECT v.id, v.name, v.location, v.venue_type, v.category, v.capacity, v.status,
                   (SELECT COUNT(*) FROM events WHERE venue_id = v.id) AS hosted_events_count
            FROM venues v
            ORDER BY hosted_events_count DESC
        """)

        # 11. Vendors Breakdown
        vendors_list = query_db("""
            SELECT v.id, v.company_name, v.service_type, v.contact_person, v.contact_email, v.contact_phone, v.status,
                   COALESCE((SELECT SUM(amount) FROM expenses WHERE vendor_id = v.id), 0.0) AS total_paid
            FROM vendors v
            ORDER BY total_paid DESC
        """)

        # 12. Recent Itemized Expenses
        recent_expenses = query_db("""
            SELECT ex.id, ex.category, ex.description, ex.amount, ex.expense_date, ex.status,
                   e.title AS event_title,
                   COALESCE(v.company_name, 'Direct / Internal') AS vendor_name
            FROM expenses ex
            JOIN events e ON ex.event_id = e.id
            LEFT JOIN vendors v ON ex.vendor_id = v.id
            ORDER BY ex.expense_date DESC
            LIMIT 15
        """)

        # 13. Registered Attendees
        attendees_list = query_db("""
            SELECT a.id, a.name, a.email, a.phone, a.organization, a.created_at,
                   (SELECT COUNT(*) FROM event_registrations WHERE attendee_id = a.id) AS event_count
            FROM attendees a
            ORDER BY a.name ASC
            LIMIT 25
        """)

        return jsonify({
            "success": True,
            "summary": {
                "total_events": total_events,
                "confirmed_events": confirmed_events,
                "planning_events": planning_events,
                "completed_events": completed_events,
                "total_budget": total_budget,
                "total_expenses": total_expenses,
                "budget_remaining": budget_remaining,
                "spend_percentage": spend_percentage,
                "expected_attendees": expected_attendees,
                "total_attendees": total_attendees,
                "total_registrations": total_registrations,
                "total_venues": total_venues,
                "available_venues": available_venues,
                "booked_venues": booked_venues,
                "total_capacity": total_capacity,
                "venue_utilization": venue_utilization,
                "total_resources": total_resources,
                "in_use_resources": in_use_resources,
                "total_units": total_units,
                "available_units": available_units,
                "resource_utilization": resource_utilization,
                "total_vendors": total_vendors,
                "active_vendors": active_vendors,
                "vendor_expenses": vendor_expenses
            },
            "events_by_type": events_by_type,
            "expenses_by_category": expenses_by_category,
            "events": events_list,
            "venues": venues_list,
            "vendors": vendors_list,
            "recent_expenses": recent_expenses,
            "attendees": attendees_list
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


if __name__ == "__main__":
    print("[*] Starting EventSphere Flask Application on http://localhost:5000 ...")
    app.run(host="127.0.0.1", port=5000, debug=True)
