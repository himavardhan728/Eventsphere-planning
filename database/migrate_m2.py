"""
EventSphere Database Migration for Milestone 2
Safely applies new tables and columns without destroying existing data.
"""
import sqlite3
import os

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
DB_PATH = os.path.join(BASE_DIR, "eventsphere.db")

def run_migrations(db_path=DB_PATH):
    print(f"[*] Running Milestone 2 migrations on: {db_path}")
    conn = sqlite3.connect(db_path)
    conn.execute("PRAGMA foreign_keys = ON;")
    cur = conn.cursor()

    # 1. Create tickets table
    cur.execute("""
        CREATE TABLE IF NOT EXISTS tickets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ticket_number TEXT UNIQUE NOT NULL,
            registration_id INTEGER NOT NULL REFERENCES event_registrations(id) ON DELETE CASCADE,
            event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
            attendee_id INTEGER NOT NULL REFERENCES attendees(id) ON DELETE CASCADE,
            qr_token TEXT UNIQUE NOT NULL,
            status TEXT DEFAULT 'Active' CHECK(status IN ('Active', 'Used', 'Cancelled')),
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    cur.execute("CREATE INDEX IF NOT EXISTS idx_tickets_ticket_number ON tickets(ticket_number)")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_tickets_qr_token ON tickets(qr_token)")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_tickets_reg_id ON tickets(registration_id)")

    # 2. Create attendance table
    cur.execute("""
        CREATE TABLE IF NOT EXISTS attendance (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            registration_id INTEGER NOT NULL UNIQUE REFERENCES event_registrations(id) ON DELETE CASCADE,
            ticket_id INTEGER REFERENCES tickets(id) ON DELETE SET NULL,
            event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
            check_in_time DATETIME DEFAULT CURRENT_TIMESTAMP,
            check_in_method TEXT DEFAULT 'QR_SCAN',
            status TEXT DEFAULT 'Present'
        )
    """)
    cur.execute("CREATE INDEX IF NOT EXISTS idx_attendance_event ON attendance(event_id)")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_attendance_reg ON attendance(registration_id)")

    # 3. Create vendor_contracts table
    cur.execute("""
        CREATE TABLE IF NOT EXISTS vendor_contracts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            contract_number TEXT UNIQUE NOT NULL,
            vendor_id INTEGER NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
            event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
            start_date DATE NOT NULL,
            end_date DATE NOT NULL,
            service_agreements TEXT,
            payment_terms TEXT,
            cost REAL DEFAULT 0.0,
            status TEXT DEFAULT 'Active' CHECK(status IN ('Pending', 'Active', 'Completed', 'Cancelled', 'Renewed')),
            document_url TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    cur.execute("CREATE INDEX IF NOT EXISTS idx_contracts_vendor ON vendor_contracts(vendor_id)")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_contracts_event ON vendor_contracts(event_id)")

    # 4. Create notifications table
    cur.execute("""
        CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            recipient_type TEXT NOT NULL CHECK(recipient_type IN ('organizer', 'vendor', 'attendee', 'all')),
            recipient_id INTEGER,
            title TEXT NOT NULL,
            message TEXT NOT NULL,
            type TEXT NOT NULL CHECK(type IN ('assignment', 'schedule_change', 'contract_update', 'payment_reminder', 'general')),
            is_read INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    cur.execute("CREATE INDEX IF NOT EXISTS idx_notifications_type ON notifications(type)")

    # 5. Check and add columns to event_registrations if not present
    reg_cols = [c[1] for c in cur.execute("PRAGMA table_info(event_registrations)").fetchall()]
    if "cancelled_at" not in reg_cols:
        print("[+] Adding cancelled_at to event_registrations")
        cur.execute("ALTER TABLE event_registrations ADD COLUMN cancelled_at DATETIME")

    # 6. Check and add columns to vendors if not present
    ven_cols = [c[1] for c in cur.execute("PRAGMA table_info(vendors)").fetchall()]
    if "approval_status" not in ven_cols:
        print("[+] Adding approval_status to vendors")
        cur.execute("ALTER TABLE vendors ADD COLUMN approval_status TEXT DEFAULT 'Approved'")
    if "rating" not in ven_cols:
        print("[+] Adding rating to vendors")
        cur.execute("ALTER TABLE vendors ADD COLUMN rating REAL DEFAULT 5.0")
    if "document_url" not in ven_cols:
        print("[+] Adding document_url to vendors")
        cur.execute("ALTER TABLE vendors ADD COLUMN document_url TEXT")

    # 7. Generate tickets for existing registrations that don't have tickets yet
    existing_regs = cur.execute("""
        SELECT r.id, r.event_id, r.attendee_id, r.status
        FROM event_registrations r
        LEFT JOIN tickets t ON r.id = t.registration_id
        WHERE t.id IS NULL
    """).fetchall()

    for idx, reg in enumerate(existing_regs, start=1001):
        reg_id, event_id, att_id, status = reg
        t_num = f"EVT{idx}"
        # Unique QR token
        import uuid
        qr_token = f"EVT-TKT-{uuid.uuid4().hex[:12].upper()}"
        t_status = 'Active' if status != 'Cancelled' else 'Cancelled'
        cur.execute("""
            INSERT INTO tickets (ticket_number, registration_id, event_id, attendee_id, qr_token, status)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (t_num, reg_id, event_id, att_id, qr_token, t_status))

    # 8. Seed sample vendor contracts if table is empty
    contract_count = cur.execute("SELECT COUNT(*) FROM vendor_contracts").fetchone()[0]
    if contract_count == 0:
        # Use verified existing vendor and event IDs
        v_ids = [r[0] for r in cur.execute("SELECT id FROM vendors").fetchall()]
        e_ids = [r[0] for r in cur.execute("SELECT id FROM events").fetchall()]
        if len(v_ids) >= 2 and len(e_ids) >= 2:
            cur.executemany("""
                INSERT INTO vendor_contracts (contract_number, vendor_id, event_id, start_date, end_date, service_agreements, payment_terms, cost, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, [
                ("CNT-2026-001", v_ids[0], e_ids[0], "2026-10-01", "2026-10-15", "Complete banquet catering with fresh buffet stations", "50% advance, 50% on completion", 65000.0, "Active"),
                ("CNT-2026-002", v_ids[1], e_ids[1], "2026-10-05", "2026-10-16", "Main auditorium line array audio and dynamic stage lighting", "100% net 30 upon invoice", 85000.0, "Active"),
                ("CNT-2026-003", v_ids[0], e_ids[1], "2026-10-25", "2026-11-06", "Surround audio setups, presenter microphones & mixers", "30% advance, 70% post-event", 45000.0, "Active"),
                ("CNT-2026-004", v_ids[1], e_ids[0], "2027-01-05", "2027-01-16", "Perimeter security, crowd flow & VIP escort protocols", "Net 15 upon contract signing", 60000.0, "Pending")
            ])

    # 9. Seed sample notifications if table is empty
    notif_count = cur.execute("SELECT COUNT(*) FROM notifications").fetchone()[0]
    if notif_count == 0:
        cur.executemany("""
            INSERT INTO notifications (recipient_type, recipient_id, title, message, type)
            VALUES (?, ?, ?, ?, ?)
        """, [
            ("organizer", 1, "Vendor Assigned", "Fresh Bites Catering assigned to Cultural Fest", "assignment"),
            ("vendor", 1, "Contract Update", "Contract CNT-2026-001 approved and active", "contract_update"),
            ("organizer", 1, "Schedule Reminder", "AI Workshop schedule confirmed for Nov 05, 2026", "schedule_change"),
            ("vendor", 2, "Payment Reminder", "Milestone payment for Apex Stage & Lighting processed", "payment_reminder")
        ])

    conn.commit()
    conn.close()
    print("[+] Milestone 2 migrations completed successfully!")

if __name__ == "__main__":
    run_migrations()
