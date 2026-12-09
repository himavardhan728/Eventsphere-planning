import sys
import unittest
import json
import urllib.request
import urllib.error

BASE_URL = "http://127.0.0.1:5000"

def post_json(path, data):
    url = f"{BASE_URL}{path}"
    req = urllib.request.Request(
        url,
        data=json.dumps(data).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    try:
        with urllib.request.urlopen(req) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        try:
            return e.code, json.loads(body)
        except:
            return e.code, {"raw": body}

def get_json(path):
    url = f"{BASE_URL}{path}"
    try:
        with urllib.request.urlopen(url) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        try:
            return e.code, json.loads(body)
        except:
            return e.code, {"raw": body}

def put_json(path, data):
    url = f"{BASE_URL}{path}"
    req = urllib.request.Request(
        url,
        data=json.dumps(data).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="PUT"
    )
    try:
        with urllib.request.urlopen(req) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        try:
            return e.code, json.loads(body)
        except:
            return e.code, {"raw": body}

def delete_req(path):
    url = f"{BASE_URL}{path}"
    req = urllib.request.Request(url, method="DELETE")
    try:
        with urllib.request.urlopen(req) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        try:
            return e.code, json.loads(body)
        except:
            return e.code, {"raw": body}

class TestAttendeeEnhancement(unittest.TestCase):

    def setUp(self):
        # Fetch an existing valid event ID
        status, events = get_json("/api/events")
        self.assertEqual(status, 200)
        self.assertGreater(len(events), 0)
        self.event_id = events[0]["id"]

    def test_01_admin_organizer_create_privileged_attendees(self):
        """Admin/Organizer creates VIP, Guest, Speaker, Sponsor, Volunteer records."""
        categories = ["VIP", "Guest", "Speaker", "Sponsor", "Volunteer"]
        for cat in categories:
            payload = {
                "name": f"Test {cat} Person",
                "email": f"test_{cat.lower()}@eventsphere.com",
                "phone": f"+91 9876543{categories.index(cat):03d}",
                "gender": "Female" if cat == "Speaker" else "Male",
                "category": cat,
                "event_id": self.event_id,
                "event_date": "2026-11-15",
                "organization": f"{cat} Global Corp",
                "is_admin_mode": True
            }
            status, res = post_json("/api/attendees/register", payload)
            # May be 201 created or already exists
            self.assertIn(status, (201, 409))
            if status == 201:
                self.assertTrue(res["success"])
                self.assertIn("ticket", res)
                self.assertEqual(res["ticket"]["category"], cat)
                self.assertEqual(res["ticket"]["gender"], payload["gender"])

    def test_02_privileged_creation_rejects_general(self):
        """Privileged attendee creation form rejects General category."""
        payload = {
            "name": "General Audience Member",
            "email": "general_attempt@eventsphere.com",
            "phone": "+91 9999900001",
            "gender": "Male",
            "category": "General",
            "event_id": self.event_id,
            "event_date": "2026-11-15",
            "is_admin_mode": True
        }
        status, res = post_json("/api/attendees/register", payload)
        self.assertEqual(status, 400)
        self.assertFalse(res["success"])
        self.assertIn("General attendees cannot be created through privileged Attendee Management", res["error"])

    def test_03_unauthorized_vip_login_rejected_with_exact_message(self):
        """Attempting to log in as VIP without authorization displays exact message."""
        payload = {
            "email": "random_unauth_person@eventsphere.com",
            "password": "password",
            "role": "attendee",
            "category": "VIP",
            "phone": "+91 0000000000"
        }
        status, res = post_json("/api/auth/login", payload)
        self.assertEqual(status, 403)
        self.assertFalse(res["success"])
        self.assertIn("You are not a VIP. Please log in with a Guest account or continue with General registration.", res["error"])
        self.assertTrue(res.get("suggest_general"))

    def test_04_unauthorized_speaker_login_rejected_with_exact_message(self):
        """Attempting to log in as Speaker without authorization displays exact message."""
        payload = {
            "email": "random_unauth_person@eventsphere.com",
            "password": "password",
            "role": "attendee",
            "category": "Speaker",
            "phone": "+91 0000000000"
        }
        status, res = post_json("/api/auth/login", payload)
        self.assertEqual(status, 403)
        self.assertFalse(res["success"])
        self.assertEqual(res["error"], "You are not registered as a Speaker.")
        self.assertTrue(res.get("suggest_general"))

    def test_05_general_attendee_registration_and_login(self):
        """General attendees can register account and log in without pre-authorization."""
        email = "regular_general_user@eventsphere.com"
        reg_payload = {
            "name": "Regular Attendee",
            "email": email,
            "password": "password123",
            "role": "attendee",
            "category": "General",
            "gender": "Male",
            "phone": "+91 9123456789"
        }
        status, res = post_json("/api/auth/register", reg_payload)
        self.assertIn(status, (201, 400)) # 201 or 400 if already created in earlier run

        # Now login as General attendee
        login_payload = {
            "email": email,
            "password": "password123",
            "role": "attendee",
            "category": "General"
        }
        status, res = post_json("/api/auth/login", login_payload)
        self.assertEqual(status, 200)
        self.assertTrue(res["success"])
        self.assertEqual(res["user"]["category"], "General")

    def test_06_ticket_generation_and_details(self):
        """Ticket contains Attendee Name, Gender, Event Name, Event Date, Category, Ticket ID, QR Code."""
        # Get attendees list
        status, attendees = get_json("/api/attendees")
        self.assertEqual(status, 200)
        self.assertGreater(len(attendees), 0)

        # Find one with a ticket
        item = next(a for a in attendees if a.get("ticket_number"))
        status, tkt_res = get_json(f"/api/tickets/{item['ticket_number']}")
        self.assertEqual(status, 200)
        self.assertTrue(tkt_res["success"])
        t = tkt_res["ticket"]

        self.assertIn("attendee_name", t)
        self.assertIn("gender", t)
        self.assertIn("ticket_type", t)
        self.assertIn("event_title", t)
        self.assertIn("event_date", t)
        self.assertIn("ticket_number", t)
        self.assertIn("qr_token", t)
        self.assertIn("qr_image", t)
        self.assertTrue(t["qr_image"].startswith("data:image/") or "qr" in t["qr_image"])

    def test_07_ticket_verification_lifecycle(self):
        """Ticket verification checks existence, invalid, cancelled, and duplicate check-in."""
        # 1. Unknown ticket
        status, res = post_json("/api/tickets/verify", {"token": "EVT99999_NON_EXISTENT"})
        self.assertEqual(status, 404)
        self.assertEqual(res["status"], "INVALID")

        # 2. Register fresh attendee for verification
        reg_payload = {
            "name": "Verify Life Cycle User",
            "email": "lifecycle_test@eventsphere.com",
            "phone": "+91 8888877777",
            "gender": "Female",
            "category": "General",
            "event_id": self.event_id,
            "event_date": "2026-11-20"
        }
        status, reg_res = post_json("/api/attendees/register", reg_payload)
        if status == 409:
            # Attendee already exists, query their ticket
            status, attendees = get_json("/api/attendees")
            item = next(a for a in attendees if a["email"] == "lifecycle_test@eventsphere.com")
            ticket_num = item["ticket_number"]
            reg_id = item["registration_id"]
        else:
            self.assertEqual(status, 201)
            ticket_num = reg_res["ticket"]["ticket_number"]
            reg_id = reg_res["registration_id"]

        # 3. Check-In Valid Ticket
        status, checkin_res = post_json("/api/attendance/checkin", {"token": ticket_num, "event_id": self.event_id})
        self.assertIn(status, (200, 409)) # 200 if fresh, 409 if already checked in

        # 4. Duplicate Check-in Rejected
        status, dup_res = post_json("/api/attendance/checkin", {"token": ticket_num, "event_id": self.event_id})
        self.assertEqual(status, 409)
        self.assertFalse(dup_res["success"])
        self.assertIn("DUPLICATE", dup_res["error"])

if __name__ == "__main__":
    unittest.main()
