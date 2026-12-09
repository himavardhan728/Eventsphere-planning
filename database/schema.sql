-- =====================================================================
-- EventSphere - Smart Event Planning and Resource Management System
-- Database Schema (SQLite 3.x)
-- =====================================================================

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------
-- 1. USERS & ROLES TABLE
-- Supported Roles from index.html: organizer, admin, vendor, attendee
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'organizer' 
        CHECK (role IN ('organizer', 'admin', 'vendor', 'attendee')),
    phone TEXT,
    organization TEXT,
    avatar_url TEXT,
    remember_token TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- ---------------------------------------------------------------------
-- 2. VENUES TABLE
-- Matches venues.html form, filters, and cards
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS venues (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    location TEXT NOT NULL,
    venue_type TEXT NOT NULL 
        CHECK (venue_type IN ('Conference', 'Seminar', 'Cultural', 'Meeting', 'Exhibition', 'Workshop', 'Sports', 'Outdoor', 'Other')),
    category TEXT NOT NULL DEFAULT 'Indoor'
        CHECK (category IN ('Indoor', 'Outdoor')),
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    area_sqft TEXT, -- e.g. '8,000 sq.ft' or '2 Acres'
    status TEXT NOT NULL DEFAULT 'Available'
        CHECK (status IN ('Available', 'Booked', 'Maintenance')),
    description TEXT,
    image_url TEXT,
    is_favorite INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0, 1)),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_venues_status ON venues(status);
CREATE INDEX IF NOT EXISTS idx_venues_type ON venues(venue_type);
CREATE INDEX IF NOT EXISTS idx_venues_capacity ON venues(capacity);

-- ---------------------------------------------------------------------
-- 3. EVENTS TABLE
-- Matches events.html (Create Event panel, tabs, and filters),
-- dashboard.html, and scheduling.html
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    event_type TEXT NOT NULL 
        CHECK (event_type IN ('Conference', 'Workshop', 'Cultural', 'Hackathon', 'Networking', 'Career', 'Sports', 'Celebration', 'Other')),
    event_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    expected_attendees INTEGER NOT NULL DEFAULT 0 CHECK (expected_attendees >= 0),
    budget REAL NOT NULL DEFAULT 0.0 CHECK (budget >= 0.0),
    description TEXT,
    banner_url TEXT,
    venue_id INTEGER REFERENCES venues(id) ON DELETE SET NULL,
    special_requirements TEXT,
    organizer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    organizer_name TEXT NOT NULL DEFAULT 'Hima Vardhan',
    contact_email TEXT,
    registration_link TEXT,
    tags TEXT, -- e.g. 'tech, networking, 2026'
    visibility TEXT NOT NULL DEFAULT 'Public' 
        CHECK (visibility IN ('Public', 'Private', 'Invite Only')),
    status TEXT NOT NULL DEFAULT 'Draft' 
        CHECK (status IN ('Confirmed', 'Planning', 'Draft', 'Upcoming', 'Completed', 'Cancelled')),
    color_tag TEXT DEFAULT 'cal-event-blue', -- e.g. cal-event-blue, cal-event-green, etc.
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_events_date ON events(event_date);
CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);
CREATE INDEX IF NOT EXISTS idx_events_venue ON events(venue_id);
CREATE INDEX IF NOT EXISTS idx_events_type ON events(event_type);

-- ---------------------------------------------------------------------
-- 4. RESOURCES (INVENTORY / ASSETS) TABLE
-- Matches resources.html form, filters, units, and inventory status
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS resources (
    id TEXT PRIMARY KEY, -- e.g. 'RES001', 'RES002' as shown in UI
    name TEXT NOT NULL,
    category TEXT NOT NULL 
        CHECK (category IN ('Audio Visual', 'Furniture', 'Stage', 'Electrical', 'Staff', 'Transport', 'Other')),
    description TEXT,
    total_quantity INTEGER NOT NULL DEFAULT 1 CHECK (total_quantity >= 0),
    available_quantity INTEGER NOT NULL DEFAULT 1 CHECK (available_quantity >= 0),
    unit TEXT NOT NULL DEFAULT 'Pieces' 
        CHECK (unit IN ('Pieces', 'Sets', 'Persons', 'Units')),
    status TEXT NOT NULL DEFAULT 'Available' 
        CHECK (status IN ('Available', 'In Use', 'Maintenance')),
    image_url TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    CHECK (available_quantity <= total_quantity)
);

CREATE INDEX IF NOT EXISTS idx_resources_category ON resources(category);
CREATE INDEX IF NOT EXISTS idx_resources_status ON resources(status);

-- ---------------------------------------------------------------------
-- 5. EVENT RESOURCE ALLOCATIONS TABLE (Many-to-Many Relationship)
-- Tracks allocation of specific resources to events with quantities
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_resources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    resource_id TEXT NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
    quantity_allocated INTEGER NOT NULL DEFAULT 1 CHECK (quantity_allocated > 0),
    allocated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    status TEXT NOT NULL DEFAULT 'Allocated'
        CHECK (status IN ('Requested', 'Allocated', 'Released')),
    UNIQUE (event_id, resource_id)
);

CREATE INDEX IF NOT EXISTS idx_event_resources_event ON event_resources(event_id);
CREATE INDEX IF NOT EXISTS idx_event_resources_resource ON event_resources(resource_id);

-- ---------------------------------------------------------------------
-- 6. ATTENDEES TABLE
-- Supports attendee registration (from index role, dashboard stat,
-- events attendance tracking)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attendees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    organization TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_attendees_email ON attendees(email);

-- ---------------------------------------------------------------------
-- 7. EVENT REGISTRATIONS TABLE (Many-to-Many: Event <-> Attendee)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    attendee_id INTEGER NOT NULL REFERENCES attendees(id) ON DELETE CASCADE,
    registration_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    ticket_type TEXT DEFAULT 'General',
    status TEXT NOT NULL DEFAULT 'Registered' 
        CHECK (status IN ('Registered', 'Attended', 'Cancelled')),
    UNIQUE (event_id, attendee_id)
);

CREATE INDEX IF NOT EXISTS idx_registrations_event ON event_registrations(event_id);
CREATE INDEX IF NOT EXISTS idx_registrations_attendee ON event_registrations(attendee_id);

-- ---------------------------------------------------------------------
-- 8. VENDORS TABLE
-- Supports vendor requests (shown on dashboard recent activities
-- and sidebar role)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vendors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    company_name TEXT NOT NULL,
    service_type TEXT NOT NULL, -- e.g. 'Catering', 'Lighting', 'Sound', 'Security'
    contact_person TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    contact_phone TEXT,
    status TEXT NOT NULL DEFAULT 'Active' 
        CHECK (status IN ('Active', 'Pending', 'Inactive')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vendors_service ON vendors(service_type);

-- ---------------------------------------------------------------------
-- 9. EVENT VENDOR CONTRACTS / BOOKINGS (Many-to-Many: Event <-> Vendor)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_vendors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    vendor_id INTEGER NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
    service_provided TEXT,
    cost REAL DEFAULT 0.0 CHECK (cost >= 0.0),
    status TEXT NOT NULL DEFAULT 'Pending' 
        CHECK (status IN ('Requested', 'Pending', 'Contracted', 'Completed', 'Cancelled')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (event_id, vendor_id)
);

CREATE INDEX IF NOT EXISTS idx_event_vendors_event ON event_vendors(event_id);
CREATE INDEX IF NOT EXISTS idx_event_vendors_vendor ON event_vendors(vendor_id);

-- ---------------------------------------------------------------------
-- 10. BUDGET & EXPENSES TABLE
-- Tracks actual itemized expenditures against the event budget
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    category TEXT NOT NULL, -- e.g. 'Venue', 'Equipment', 'Catering', 'Marketing'
    description TEXT NOT NULL,
    amount REAL NOT NULL CHECK (amount >= 0.0),
    expense_date DATE DEFAULT (DATE('now')),
    status TEXT NOT NULL DEFAULT 'Approved' 
        CHECK (status IN ('Estimated', 'Pending', 'Approved', 'Paid')),
    vendor_id INTEGER REFERENCES vendors(id) ON DELETE SET NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_expenses_event ON expenses(event_id);

-- ---------------------------------------------------------------------
-- 11. SCHEDULING CONFLICTS TABLE
-- Matches scheduling.html Conflict Detection card (3 detected conflicts)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS scheduling_conflicts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,
    conflict_type TEXT NOT NULL 
        CHECK (conflict_type IN ('Venue Double Booking', 'Resource Unavailable', 'Resource Overlap', 'Time Overlap', 'Other')),
    message TEXT NOT NULL,
    scheduled_date DATE NOT NULL,
    time_slot TEXT NOT NULL, -- e.g. '9:00 AM - 12:00 PM'
    conflicting_event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
    venue_id INTEGER REFERENCES venues(id) ON DELETE SET NULL,
    resource_id TEXT REFERENCES resources(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'Unresolved' 
        CHECK (status IN ('Unresolved', 'Resolved', 'Dismissed')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    resolved_at DATETIME
);

CREATE INDEX IF NOT EXISTS idx_conflicts_status ON scheduling_conflicts(status);
CREATE INDEX IF NOT EXISTS idx_conflicts_event ON scheduling_conflicts(event_id);

-- ---------------------------------------------------------------------
-- 12. RECENT ACTIVITIES TABLE
-- Matches dashboard.html Recent Activities feed
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,
    activity_type TEXT NOT NULL, -- 'event_created', 'venue_booked', 'resource_allocated', etc.
    title TEXT NOT NULL,
    subtitle TEXT,
    icon_type TEXT DEFAULT 'ai-blue', -- ai-blue, ai-teal, ai-orange, ai-purple, ai-red
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_activities_created ON activities(created_at DESC);

-- ---------------------------------------------------------------------
-- 13. VENDOR CONTRACTS TABLE
-- Supports formal service agreement contracts
-- ---------------------------------------------------------------------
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
);

CREATE INDEX IF NOT EXISTS idx_contracts_vendor ON vendor_contracts(vendor_id);
CREATE INDEX IF NOT EXISTS idx_contracts_event ON vendor_contracts(event_id);

-- ---------------------------------------------------------------------
-- 14. IN-APP NOTIFICATIONS TABLE
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recipient_type TEXT DEFAULT 'all',
    recipient_role TEXT DEFAULT 'all',
    recipient_id INTEGER,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT DEFAULT 'general',
    notification_type TEXT DEFAULT 'general',
    related_module TEXT,
    related_record_id INTEGER,
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notifications_type ON notifications(type);
CREATE INDEX IF NOT EXISTS idx_notifications_notif_type ON notifications(notification_type);
CREATE INDEX IF NOT EXISTS idx_notifications_module ON notifications(related_module);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);

-- ---------------------------------------------------------------------
-- 15. TICKETS TABLE
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_number TEXT UNIQUE NOT NULL,
    registration_id INTEGER NOT NULL REFERENCES event_registrations(id) ON DELETE CASCADE,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    attendee_id INTEGER NOT NULL REFERENCES attendees(id) ON DELETE CASCADE,
    qr_token TEXT UNIQUE NOT NULL,
    status TEXT DEFAULT 'Active' CHECK(status IN ('Active', 'Used', 'Cancelled')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tickets_ticket_number ON tickets(ticket_number);
CREATE INDEX IF NOT EXISTS idx_tickets_qr_token ON tickets(qr_token);
CREATE INDEX IF NOT EXISTS idx_tickets_reg_id ON tickets(registration_id);

-- ---------------------------------------------------------------------
-- 16. ATTENDANCE TABLE
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    registration_id INTEGER NOT NULL UNIQUE REFERENCES event_registrations(id) ON DELETE CASCADE,
    ticket_id INTEGER REFERENCES tickets(id) ON DELETE SET NULL,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    check_in_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    check_in_method TEXT DEFAULT 'QR_SCAN',
    status TEXT DEFAULT 'Present'
);

CREATE INDEX IF NOT EXISTS idx_attendance_event ON attendance(event_id);
CREATE INDEX IF NOT EXISTS idx_attendance_reg ON attendance(registration_id);

-- ---------------------------------------------------------------------
-- 17. SPONSORS TABLE
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sponsors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sponsor_name TEXT NOT NULL,
    company_name TEXT NOT NULL,
    contact_person TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    investment_amount REAL NOT NULL DEFAULT 0.0,
    investment_purpose TEXT,
    event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
    status TEXT DEFAULT 'Pending' CHECK(status IN ('Pending', 'Approved', 'Rejected')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    reviewed_by TEXT,
    reviewed_at DATETIME
);

CREATE INDEX IF NOT EXISTS idx_sponsors_status ON sponsors(status);
CREATE INDEX IF NOT EXISTS idx_sponsors_event ON sponsors(event_id);
