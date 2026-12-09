#!/usr/bin/env python3
"""
=============================================================================
EventSphere - Database Initialization Script
=============================================================================
This script safely initializes the SQLite database `eventsphere.db` based
strictly on the existing EventSphere frontend UI modules.

Key features:
- Uses SQLite transactional execution with foreign key enforcement.
- Idempotent: Can be run repeatedly without destroying existing tables or data.
- Seeds initial mock data (matching events.js, venues.js, resources.js,
  and scheduling.js) ONLY if tables are currently empty.
=============================================================================
"""

import os
import sqlite3
import sys

DB_FILENAME = "eventsphere.db"
BASE_DIR = os.path.abspath(os.path.dirname(__file__))
DB_PATH = os.path.join(BASE_DIR, DB_FILENAME)
SCHEMA_PATH = os.path.join(BASE_DIR, "schema.sql")


def get_db_connection(db_path=DB_PATH):
    """Establish connection to SQLite database with foreign keys enabled."""
    conn = sqlite3.connect(db_path)
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path=DB_PATH, schema_path=SCHEMA_PATH):
    """Create all required tables from schema.sql idempotently."""
    db_existed = os.path.exists(db_path)
    print(f"[*] Target database path: {db_path}")
    if db_existed:
        print("[!] Existing database found. Preserving all existing records.")
    else:
        print("[+] Creating new database file...")

    if not os.path.exists(schema_path):
        raise FileNotFoundError(f"Schema file not found at: {schema_path}")

    with open(schema_path, "r", encoding="utf-8") as f:
        schema_sql = f.read()

    conn = get_db_connection(db_path)
    try:
        with conn:
            conn.executescript(schema_sql)
        print("[+] Database schema verified and applied successfully.")
    except sqlite3.Error as e:
        print(f"[-] Database initialization error: {e}")
        conn.close()
        raise e

    # Check and optionally seed initial data if tables are empty
    seed_initial_data(conn)
    conn.close()
    print("[+] Database initialization complete.")


def seed_initial_data(conn):
    """Seed initial data matching existing frontend fixtures if empty."""
    cursor = conn.cursor()

    # 1. Users
    cursor.execute("SELECT COUNT(*) FROM users")
    if cursor.fetchone()[0] == 0:
        print("[+] Seeding default users...")
        users = [
            (
                "Hima Vardhan",
                "hima@eventsphere.com",
                "pbkdf2:sha256:default_hash_for_dev",
                "organizer",
                "+91 9876543210",
                "EventSphere Core",
                None,
            ),
            (
                "System Admin",
                "admin@eventsphere.com",
                "pbkdf2:sha256:default_hash_for_dev",
                "admin",
                "+91 9876543211",
                "EventSphere Ops",
                None,
            ),
            (
                "Rahul Kumar",
                "rahul@example.com",
                "pbkdf2:sha256:default_hash_for_dev",
                "attendee",
                "+91 9876543212",
                "Tech University",
                None,
            ),
            (
                "Fresh Bites Catering",
                "contact@freshbites.com",
                "pbkdf2:sha256:default_hash_for_dev",
                "vendor",
                "+91 9876543213",
                "Fresh Bites Ltd",
                None,
            ),
        ]
        cursor.executemany(
            """
            INSERT INTO users (name, email, password_hash, role, phone, organization, avatar_url)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
            users,
        )

    # 2. Venues
    cursor.execute("SELECT COUNT(*) FROM venues")
    if cursor.fetchone()[0] == 0:
        print("[+] Seeding default venues (from venues.js)...")
        venues = [
            (
                "Main Auditorium",
                "Main Campus",
                "Conference",
                "Indoor",
                500,
                "8,000 sq.ft",
                "Available",
                "Premier central auditorium with stage lighting and theater seating.",
                "assets/venues/auditorium.jpg",
                0,
            ),
            (
                "Seminar Hall",
                "Academic Block",
                "Seminar",
                "Indoor",
                200,
                "3,000 sq.ft",
                "Booked",
                "Well equipped hall with presentation setups and roundtable seating.",
                "assets/venues/seminar.jpg",
                0,
            ),
            (
                "Open Ground",
                "Main Campus",
                "Cultural",
                "Outdoor",
                1000,
                "2 Acres",
                "Available",
                "Spacious lawn for cultural festivals and open-air ceremonies.",
                "assets/venues/openground.jpg",
                0,
            ),
            (
                "Conference Room",
                "Admin Block",
                "Meeting",
                "Indoor",
                100,
                "1,200 sq.ft",
                "Available",
                "Executive board room with high definition video conferencing.",
                "assets/venues/conferenceroom.jpg",
                0,
            ),
            (
                "Convention Center",
                "City Center",
                "Exhibition",
                "Indoor",
                800,
                "12,000 sq.ft",
                "Maintenance",
                "Grand convention ballroom for exhibitions and galas.",
                "assets/venues/conventioncenter.jpg",
                0,
            ),
            (
                "Innovation Lab",
                "Research Block",
                "Workshop",
                "Indoor",
                150,
                "2,000 sq.ft",
                "Available",
                "Collaborative tech workshop area with research equipment.",
                "assets/venues/innovationlab.jpg",
                0,
            ),
            (
                "Exhibition Hall",
                "West Block",
                "Exhibition",
                "Indoor",
                500,
                "6,000 sq.ft",
                "Available",
                "Expansive hall suitable for career and product expos.",
                "assets/venues/auditorium.jpg",
                0,
            ),
            (
                "Sports Ground",
                "East Campus",
                "Sports",
                "Outdoor",
                600,
                "3 Acres",
                "Available",
                "Full-size athletic arena for tournaments and track meets.",
                "assets/venues/openground.jpg",
                0,
            ),
        ]
        cursor.executemany(
            """
            INSERT INTO venues (name, location, venue_type, category, capacity, area_sqft, status, description, image_url, is_favorite)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
            venues,
        )

    # 3. Resources
    cursor.execute("SELECT COUNT(*) FROM resources")
    if cursor.fetchone()[0] == 0:
        print("[+] Seeding default resources (from resources.js)...")
        resources = [
            (
                "RES001",
                "Projector - Epson X1",
                "Audio Visual",
                "High brightness projector for auditoriums",
                10,
                10,
                "Pieces",
                "Available",
                "assets/resources/projector.jpg",
            ),
            (
                "RES002",
                "Sound System - JBL",
                "Audio Visual",
                "Concert sound system line array",
                6,
                5,
                "Sets",
                "In Use",
                "assets/resources/soundsystem.jpg",
            ),
            (
                "RES003",
                "Microphone - Shure",
                "Audio Visual",
                "Wireless handheld microphones",
                15,
                12,
                "Pieces",
                "Available",
                "assets/resources/microphone.jpg",
            ),
            (
                "RES004",
                "LED Screen (4K)",
                "Audio Visual",
                "Modular 4K LED backdrop screen",
                4,
                2,
                "Sets",
                "Maintenance",
                "assets/resources/ledscreen.jpg",
            ),
            (
                "RES005",
                "Chairs (Premium)",
                "Furniture",
                "Cushioned banquet chairs",
                500,
                200,
                "Pieces",
                "Available",
                "assets/resources/chairs.jpg",
            ),
            (
                "RES006",
                "Tables (Round)",
                "Furniture",
                "Round dining and banquet tables",
                100,
                50,
                "Pieces",
                "In Use",
                "assets/resources/tables.jpg",
            ),
            (
                "RES007",
                "Stage Setup",
                "Stage",
                "Adjustable aluminum platform truss stage",
                5,
                3,
                "Sets",
                "Available",
                "assets/resources/stagesetup.jpg",
            ),
            (
                "RES008",
                "Generator (25 kVA)",
                "Electrical",
                "Backup diesel silent power generator",
                3,
                2,
                "Units",
                "In Use",
                "assets/resources/generator.jpg",
            ),
            (
                "RES009",
                "AC Unit (Portable)",
                "Electrical",
                "Portable spot coolers and fans",
                6,
                4,
                "Units",
                "Available",
                "assets/resources/acunit.jpg",
            ),
            (
                "RES010",
                "Event Staff",
                "Staff",
                "Trained event coordinators and ushers",
                20,
                15,
                "Persons",
                "Available",
                "assets/resources/eventstaff.jpg",
            ),
        ]
        cursor.executemany(
            """
            INSERT INTO resources (id, name, category, description, total_quantity, available_quantity, unit, status, image_url)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
            resources,
        )

    # 4. Events
    cursor.execute("SELECT COUNT(*) FROM events")
    if cursor.fetchone()[0] == 0:
        print("[+] Seeding default events (from events.js & scheduling.js)...")
        # Lookup venue IDs
        cursor.execute("SELECT id, name FROM venues")
        venue_map = {row["name"]: row["id"] for row in cursor.fetchall()}

        events = [
            (
                "Tech Conference 2026",
                "Conference",
                "2026-10-18",
                "09:00",
                "17:00",
                350,
                500000.0,
                "Annual flagship technology conference with keynote speakers and tech exhibits.",
                "assets/venues/auditorium.jpg",
                venue_map.get("Main Auditorium", 1),
                "Projector, Sound System, 10 Mics",
                1,
                "Hima Vardhan",
                "hima@eventsphere.com",
                "https://eventsphere.com/register/tech2026",
                "tech, AI, innovation",
                "Public",
                "Confirmed",
                "cal-event-blue",
            ),
            (
                "Cultural Fest",
                "Cultural",
                "2026-10-25",
                "10:00",
                "18:00",
                420,
                300000.0,
                "Inter-college cultural extravaganza with music and dance performances.",
                "assets/venues/openground.jpg",
                venue_map.get("Open Ground", 3),
                "Stage Setup, Outdoor Lighting",
                1,
                "Hima Vardhan",
                "hima@eventsphere.com",
                "https://eventsphere.com/register/cultfest",
                "music, dance, festival",
                "Public",
                "Planning",
                "cal-event-purple",
            ),
            (
                "AI Workshop",
                "Workshop",
                "2026-11-05",
                "11:00",
                "16:00",
                120,
                150000.0,
                "Hands-on workshop exploring LLMs and intelligent agent architectures.",
                "assets/venues/seminar.jpg",
                venue_map.get("Seminar Hall", 2),
                "High Speed Wi-Fi, Projectors",
                1,
                "Hima Vardhan",
                "hima@eventsphere.com",
                "https://eventsphere.com/register/ai2026",
                "AI, python, machine-learning",
                "Public",
                "Confirmed",
                "cal-event-green",
            ),
            (
                "Hackathon",
                "Hackathon",
                "2026-11-20",
                "09:00",
                "18:00",
                180,
                200000.0,
                "24-hour coding challenge building next-generation applications.",
                "assets/venues/innovationlab.jpg",
                venue_map.get("Innovation Lab", 6),
                "Power backup, 30 Extension Spools",
                1,
                "Hima Vardhan",
                "hima@eventsphere.com",
                "https://eventsphere.com/register/hack2026",
                "coding, hackathon, prizes",
                "Public",
                "Draft",
                "cal-event-orange",
            ),
            (
                "Alumni Meet",
                "Networking",
                "2026-12-10",
                "18:00",
                "21:00",
                250,
                250000.0,
                "Annual gathering of distinguished alumni and faculty networking dinner.",
                "assets/venues/conventioncenter.jpg",
                venue_map.get("Convention Center", 5),
                "Round Tables, Buffet Catering",
                1,
                "Hima Vardhan",
                "hima@eventsphere.com",
                "https://eventsphere.com/register/alumni2026",
                "networking, alumni, dinner",
                "Invite Only",
                "Planning",
                "cal-event-red",
            ),
            (
                "Career Fair",
                "Career",
                "2027-01-15",
                "10:00",
                "17:00",
                400,
                180000.0,
                "Recruitment drives connecting students and professionals with top employers.",
                "assets/venues/auditorium.jpg",
                venue_map.get("Exhibition Hall", 7),
                "Booth Partitions, Tables, Chairs",
                1,
                "Hima Vardhan",
                "hima@eventsphere.com",
                "https://eventsphere.com/register/career2027",
                "jobs, careers, recruitment",
                "Public",
                "Upcoming",
                "cal-event-blue",
            ),
        ]
        cursor.executemany(
            """
            INSERT INTO events (
                title, event_type, event_date, start_time, end_time,
                expected_attendees, budget, description, banner_url,
                venue_id, special_requirements, organizer_id, organizer_name,
                contact_email, registration_link, tags, visibility, status, color_tag
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
            events,
        )

    # 5. Scheduling Conflicts
    cursor.execute("SELECT COUNT(*) FROM scheduling_conflicts")
    if cursor.fetchone()[0] == 0:
        print("[+] Seeding default scheduling conflicts (from scheduling.js)...")
        conflicts = [
            (
                1,
                "Venue Double Booking",
                "Main Auditorium is already booked",
                "2026-10-01",
                "9:00 AM - 12:00 PM",
                "Unresolved",
            ),
            (
                1,
                "Resource Unavailable",
                "Projector - Epson X1 is unavailable",
                "2026-10-01",
                "10:00 AM - 1:00 PM",
                "Unresolved",
            ),
            (
                1,
                "Resource Overlap",
                "Sound System overlaps with another event",
                "2026-10-01",
                "2:00 PM - 5:00 PM",
                "Unresolved",
            ),
        ]
        cursor.executemany(
            """
            INSERT INTO scheduling_conflicts (
                event_id, conflict_type, message, scheduled_date, time_slot, status
            ) VALUES (?, ?, ?, ?, ?, ?)
        """,
            conflicts,
        )

    # 6. Activities
    cursor.execute("SELECT COUNT(*) FROM activities")
    if cursor.fetchone()[0] == 0:
        print("[+] Seeding default activities (from dashboard.html)...")
        activities = [
            (
                1,
                1,
                "event_created",
                "New event created",
                "Tech Conference 2026",
                "ai-blue",
            ),
            (
                1,
                1,
                "venue_booked",
                "Venue booked",
                "Main Auditorium",
                "ai-teal",
            ),
            (
                1,
                1,
                "resource_allocated",
                "Resource allocated",
                "Projector, Sound System",
                "ai-orange",
            ),
            (
                3,
                1,
                "attendee_registered",
                "New attendee registered",
                "Rahul Kumar",
                "ai-purple",
            ),
            (
                4,
                1,
                "vendor_request",
                "Vendor request received",
                "Fresh Bites Catering",
                "ai-red",
            ),
        ]
        cursor.executemany(
            """
            INSERT INTO activities (user_id, event_id, activity_type, title, subtitle, icon_type)
            VALUES (?, ?, ?, ?, ?, ?)
        """,
            activities,
        )

    # 7. Vendors
    cursor.execute("SELECT COUNT(*) FROM vendors")
    if cursor.fetchone()[0] == 0:
        print("[+] Seeding default vendors...")
        vendors = [
            (
                4,
                "Fresh Bites Catering",
                "Catering",
                "Anand Sharma",
                "contact@freshbites.com",
                "+91 9876500001",
                "Active",
            ),
            (
                None,
                "Apex Stage & Lighting",
                "Stage & Lighting",
                "Vikram Rao",
                "info@apexstage.com",
                "+91 9876500002",
                "Active",
            ),
        ]
        cursor.executemany(
            """
            INSERT INTO vendors (user_id, company_name, service_type, contact_person, contact_email, contact_phone, status)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
            vendors,
        )

    # 8. Event-Resource Allocations (Many-to-Many)
    cursor.execute("SELECT COUNT(*) FROM event_resources")
    if cursor.fetchone()[0] == 0:
        print("[+] Seeding event resource allocations...")
        allocations = [
            (1, "RES001", 1, "Allocated"),
            (1, "RES002", 1, "Allocated"),
            (1, "RES010", 5, "Allocated"),
            (2, "RES007", 1, "Allocated"),
            (3, "RES006", 10, "Allocated"),
            (4, "RES008", 1, "Allocated"),
        ]
        cursor.executemany(
            """
            INSERT INTO event_resources (event_id, resource_id, quantity_allocated, status)
            VALUES (?, ?, ?, ?)
        """,
            allocations,
        )

    conn.commit()


if __name__ == "__main__":
    init_db()
