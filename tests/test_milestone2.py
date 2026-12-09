"""
Comprehensive Integration & Verification Test Suite for EventSphere Milestone 2
Covers:
1. Registration & Category checks (VIP, Guest, Speaker, Sponsor, Volunteer, General)
2. Server-side validation (email, phone, required fields)
3. Duplicate registration prevention per event
4. Unique Ticket generation & QR Token creation
5. Ticket Verification (Valid, Cancelled, Unknown)
6. QR / Identifier Attendance Check-in
7. Duplicate Check-in Prevention (409 Conflict)
8. Registration Cancellation & Invalidation of Ticket
9. Cancelled Ticket Check-in Rejection
10. Accurate Attendance Statistics (Total, Present, Absent, Cancelled, Attendance %)
11. Vendor Onboarding & Categories
12. Vendor Contract Management & Date Validation
13. Vendor-to-Event Assignment & Duplicate Assignment Prevention
14. In-App Notifications generation & retrieval
15. Existing application regression checks (Events, Venues, Resources, Dashboard, Reports)
"""

import sys
import os
import json
import uuid

# Add project root and backend to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'backend')))

from backend.server import app

def run_tests():
    client = app.test_client()
    print("======================================================================")
    print(" RUNNING EVENTSPHERE MILESTONE 2 COMPREHENSIVE TEST SUITE")
    print("======================================================================")
    passed = 0
    failed = 0

    def assert_test(condition, test_name, extra=""):
        nonlocal passed, failed
        if condition:
            passed += 1
            print(f" [PASS] {test_name}")
        else:
            failed += 1
            print(f" [FAIL] {test_name} -> {extra}")

    # Helper: get an existing event ID
    events_res = client.get('/api/events')
    assert events_res.status_code == 200, "Events API must return 200"
    events_data = json.loads(events_res.data)
    assert len(events_data) > 0, "There must be at least one event in DB"
    test_event_id = events_data[0]['id']
    test_event_title = events_data[0]['title']
    print(f"\n[*] Using Event ID {test_event_id} ('{test_event_title}') for testing\n")

    # -------------------------------------------------------------------------
    # SCENARIO 1: ATTENDEE REGISTRATION & VALIDATION
    # -------------------------------------------------------------------------
    print("--- 1. ATTENDEE REGISTRATION & VALIDATION ---")
    
    # 1.1 Missing fields
    res = client.post('/api/attendees/register', json={"name": ""})
    assert_test(res.status_code == 400, "Validation: Missing required fields rejected with 400")

    # 1.2 Invalid email
    res = client.post('/api/attendees/register', json={
        "name": "Jane Tester", "email": "invalid-email-no-at", "phone": "1234567890",
        "event_id": test_event_id, "ticket_type": "VIP"
    })
    assert_test(res.status_code == 400, "Validation: Malformed email rejected with 400")

    # 1.3 Invalid category
    res = client.post('/api/attendees/register', json={
        "name": "Jane Tester", "email": "valid@example.com", "phone": "1234567890",
        "event_id": test_event_id, "ticket_type": "PlatinumExecutive"
    })
    assert_test(res.status_code == 400, "Validation: Non-PowerPoint category rejected with 400")

    # 1.4 Valid registration for each of the 6 explicit PowerPoint categories
    categories = ['VIP', 'Guest', 'Speaker', 'Sponsor', 'Volunteer', 'General']
    registered_tickets = []
    registered_reg_ids = []

    for cat in categories:
        u_email = f"attendee_{cat.lower()}_{uuid.uuid4().hex[:6]}@eventsphere.io"
        res = client.post('/api/attendees/register', json={
            "name": f"Test {cat}",
            "email": u_email,
            "phone": "+1-555-0199",
            "event_id": test_event_id,
            "ticket_type": cat
        })
        is_ok = res.status_code == 201
        data = json.loads(res.data) if is_ok else {}
        assert_test(is_ok and 'ticket' in data, f"Registration: Created attendee in '{cat}' tier")
        if is_ok:
            registered_tickets.append(data['ticket'])
            registered_reg_ids.append(data['registration_id'])

    # 1.5 Duplicate registration prevention for same email & same event
    # Let's register with a fixed test email twice
    fixed_email = f"duplicate_check_{uuid.uuid4().hex[:6]}@eventsphere.io"
    res1 = client.post('/api/attendees/register', json={
        "name": "Original User",
        "email": fixed_email,
        "phone": "+1-555-0100",
        "event_id": test_event_id,
        "ticket_type": "General"
    })
    assert_test(res1.status_code == 201, "Registration: Initial attendee registered")

    res2 = client.post('/api/attendees/register', json={
        "name": "Duplicate Attempt",
        "email": fixed_email,
        "phone": "+1-555-0100",
        "event_id": test_event_id,
        "ticket_type": "VIP"
    })
    assert_test(res2.status_code == 409, "Duplicate Registration: Attempt rejected with 409 Conflict")

    # -------------------------------------------------------------------------
    # SCENARIO 2: DIGITAL TICKETING & QR VERIFICATION
    # -------------------------------------------------------------------------
    print("\n--- 2. DIGITAL TICKETING & QR VERIFICATION ---")
    test_ticket = registered_tickets[0]
    ticket_id = test_ticket['ticket_number']
    qr_token = test_ticket['qr_token']

    # 2.1 Ticket format inspection (e.g. EVT10xx)
    assert_test(ticket_id.startswith('EVT'), f"Ticket ID format follows EVTxxxx standard ({ticket_id})")

    # 2.2 Get ticket details
    res_ticket = client.get(f'/api/tickets/{ticket_id}')
    assert_test(res_ticket.status_code == 200, "Ticketing: Fetch ticket details by ticket_id returns 200")
    t_data = json.loads(res_ticket.data)
    ticket_obj = t_data.get('ticket', {})
    assert_test(ticket_obj.get('qr_image', '').startswith('data:image/png;base64,'), "Ticketing: QR code base64 image generated correctly")

    # 2.3 Verify valid ticket
    res_v = client.post('/api/tickets/verify', json={"ticket_identifier": ticket_id, "event_id": test_event_id})
    v_data = json.loads(res_v.data)
    assert_test(v_data.get('status') == 'VALID', "Verification: Valid active ticket returns status VALID")

    # 2.4 Verify ticket by QR token
    res_v_qr = client.post('/api/tickets/verify', json={"ticket_identifier": qr_token, "event_id": test_event_id})
    v_qr_data = json.loads(res_v_qr.data)
    assert_test(v_qr_data.get('status') == 'VALID', "Verification: Valid ticket verified via QR token")

    # 2.5 Unknown ticket verification
    res_fake = client.post('/api/tickets/verify', json={"ticket_identifier": "EVT99999999"})
    fake_data = json.loads(res_fake.data)
    assert_test(fake_data.get('status') == 'INVALID', "Verification: Unknown ticket returns status INVALID")

    # -------------------------------------------------------------------------
    # SCENARIO 3: ATTENDANCE TRACKING & CHECK-IN
    # -------------------------------------------------------------------------
    print("\n--- 3. ATTENDANCE TRACKING & CHECK-IN ---")
    
    # 3.1 Initial check-in
    res_ci1 = client.post('/api/attendance/checkin', json={"ticket_identifier": ticket_id, "event_id": test_event_id})
    assert_test(res_ci1.status_code == 200, "Attendance: Attendee checked in successfully")
    ci1_data = json.loads(res_ci1.data)
    assert_test('check_in_time' in ci1_data.get('attendance', {}), "Attendance: Check-in timestamp recorded")

    # 3.2 Duplicate check-in prevention
    res_ci2 = client.post('/api/attendance/checkin', json={"ticket_identifier": ticket_id, "event_id": test_event_id})
    assert_test(res_ci2.status_code == 409, "Attendance: Duplicate check-in attempt rejected with 409 Conflict")

    # 3.3 Ticket status verification after check-in
    res_v_checked = client.post('/api/tickets/verify', json={"ticket_identifier": ticket_id, "event_id": test_event_id})
    v_ch_data = json.loads(res_v_checked.data)
    assert_test(v_ch_data.get('status') == 'ALREADY_CHECKED_IN', "Verification: Verified ticket now reflects ALREADY_CHECKED_IN")

    # 3.4 Registration cancellation
    cancel_reg_id = registered_reg_ids[1]
    cancel_ticket = registered_tickets[1]
    res_cancel = client.post(f'/api/registrations/{cancel_reg_id}/cancel')
    assert_test(res_cancel.status_code == 200, "Cancellation: Registration cancelled successfully")

    # 3.5 Check-in rejection on cancelled registration
    res_ci_cancel = client.post('/api/attendance/checkin', json={"ticket_identifier": cancel_ticket['ticket_number']})
    assert_test(res_ci_cancel.status_code == 400, "Attendance: Check-in rejected for cancelled registration")
    ci_cancel_data = json.loads(res_ci_cancel.data)
    assert_test(ci_cancel_data.get('status') == 'CANCELLED', "Attendance: Cancellation message correctly identified")

    # 3.6 Attendance statistics accuracy
    res_stats = client.get(f'/api/attendance/stats?event_id={test_event_id}')
    assert_test(res_stats.status_code == 200, "Attendance Stats: Statistics endpoint returns 200")
    stats_data = json.loads(res_stats.data)
    stats = stats_data.get('stats', {})
    print(f"    -> Stats: Total: {stats['total_registered']}, Present: {stats['present']}, Absent: {stats['absent']}, Cancelled: {stats['cancelled']}, Rate: {stats['attendance_percentage']}%")
    assert_test(stats['present'] >= 1, "Attendance Stats: Present count includes recent check-in")
    assert_test(stats['cancelled'] >= 1, "Attendance Stats: Cancelled count includes recent cancellation")
    assert_test(0 <= stats['attendance_percentage'] <= 100, "Attendance Stats: Percentage properly bounded")

    # -------------------------------------------------------------------------
    # SCENARIO 4: VENDOR MANAGEMENT & CONTRACTS
    # -------------------------------------------------------------------------
    print("\n--- 4. VENDOR MANAGEMENT & CONTRACTS ---")

    # 4.1 Onboard vendor
    u_vname = f"Apex Catering Co. {uuid.uuid4().hex[:4]}"
    res_vendor = client.post('/api/vendors', json={
        "name": u_vname,
        "service_type": "Catering",
        "contact_person": "Chef Gordon",
        "email": f"chef_{uuid.uuid4().hex[:4]}@apexcatering.com",
        "phone": "+1-555-4321",
        "approval_status": "Approved"
    })
    assert_test(res_vendor.status_code == 201, "Vendor: Onboarded new vendor successfully")
    v_new_data = json.loads(res_vendor.data)
    new_vendor_id = v_new_data.get('id')

    # 4.2 Create contract with date validation
    # Invalid dates: end before start
    res_c_bad = client.post('/api/contracts', json={
        "vendor_id": new_vendor_id,
        "contract_number": f"CNT-{uuid.uuid4().hex[:6].upper()}",
        "start_date": "2026-12-31",
        "end_date": "2026-01-01",
        "cost": 5000.0,
        "payment_terms": "Net 30"
    })
    assert_test(res_c_bad.status_code == 400, "Contract: End date earlier than start date rejected with 400")

    # Valid contract
    res_c_good = client.post('/api/contracts', json={
        "vendor_id": new_vendor_id,
        "contract_number": f"CNT-{uuid.uuid4().hex[:6].upper()}",
        "start_date": "2026-11-01",
        "end_date": "2026-11-30",
        "cost": 4500.0,
        "payment_terms": "50% Advance, 50% Post-Event",
        "service_agreements": "Full corporate luncheon buffet catering for 250 guests",
        "status": "Active"
    })
    assert_test(res_c_good.status_code == 201, "Contract: Valid contract created and stored")

    # 4.3 Assign vendor to event
    res_assign = client.post('/api/vendors/assign', json={
        "vendor_id": new_vendor_id,
        "event_id": test_event_id,
        "service": "Catering Services",
        "cost": 4500.0
    })
    assert_test(res_assign.status_code == 201, "Vendor Assignment: Assigned vendor to event")

    # 4.4 Duplicate assignment prevention
    res_assign_dup = client.post('/api/vendors/assign', json={
        "vendor_id": new_vendor_id,
        "event_id": test_event_id,
        "service": "Catering Services",
        "cost": 4500.0
    })
    assert_test(res_assign_dup.status_code == 409, "Vendor Assignment: Duplicate assignment rejected with 409")

    # 4.5 Notifications verification
    res_notif = client.get('/api/notifications')
    assert_test(res_notif.status_code == 200, "Notifications: Fetched in-app notifications")
    notifs = json.loads(res_notif.data)
    assert_test(len(notifs) >= 1, "Notifications: In-app notifications generated for actions")

    # -------------------------------------------------------------------------
    # SCENARIO 5: REGRESSION & EXISTING SYSTEM INTEGRITY
    # -------------------------------------------------------------------------
    print("\n--- 5. REGRESSION & EXISTING SYSTEM INTEGRITY ---")
    
    # 5.1 Events API
    r_ev = client.get('/api/events')
    assert_test(r_ev.status_code == 200 and len(json.loads(r_ev.data)) > 0, "Regression: /api/events functional")

    # 5.2 Venues API
    r_vn = client.get('/api/venues')
    assert_test(r_vn.status_code == 200 and len(json.loads(r_vn.data)) > 0, "Regression: /api/venues functional")

    # 5.3 Resources API
    r_rs = client.get('/api/resources')
    assert_test(r_rs.status_code == 200 and len(json.loads(r_rs.data)) > 0, "Regression: /api/resources functional")

    # 5.4 Dashboard Stats
    r_db = client.get('/api/dashboard/stats')
    assert_test(r_db.status_code == 200, "Regression: /api/dashboard/stats counters functional")

    # 5.5 Static page serving
    pages = ['dashboard.html', 'events.html', 'venues.html', 'resources.html', 'scheduling.html', 'reports.html', 'attendees.html', 'vendors.html']
    all_pages_ok = True
    for p in pages:
        res_p = client.get(f'/{p}')
        if res_p.status_code != 200:
            all_pages_ok = False
            print(f"      Missing page: {p}")
    assert_test(all_pages_ok, f"Static Pages: All {len(pages)} primary HTML routes serve 200 OK")

    print("\n======================================================================")
    print(f" TEST RESULTS SUMMARY: {passed} PASSED, {failed} FAILED")
    print("======================================================================")

    return failed == 0

if __name__ == '__main__':
    success = run_tests()
    sys.exit(0 if success else 1)
