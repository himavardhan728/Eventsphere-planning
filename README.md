# EventSphere - Campus & Community Event Management Platform

EventSphere is an all-in-one event management platform providing scheduling, venue booking, resource allocation, and attendee registration.

---

## 🛠️ Requirements & Setup Guide

### 1. Prerequisites
- **Python 3.10+** (Tested with Python 3.13)
- PowerShell or Terminal on Windows

---

### 2. Environment Setup

#### Step 1: Create Virtual Environment
Run the following command in the project root (`c:\eventsphere`):
```powershell
python -m venv venv
```

#### Step 2: Activate the Virtual Environment
On Windows PowerShell:
```powershell
.\venv\Scripts\Activate.ps1
```
*(If PowerShell blocks script execution due to execution policy, run: `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`)*

On Command Prompt (cmd.exe):
```cmd
venv\Scripts\activate.bat
```

#### Step 3: Install Dependencies
```powershell
pip install -r requirements.txt
```

---

### 3. Initialize the Database
Before running the application, make sure the SQLite database is initialized with tables and sample data:
```powershell
python database\init_db.py
```
*(This sets up `database\eventsphere.db` with sample venues, events, resources, and users)*

---

### 4. Running the Application
Start the backend Flask development server:
```powershell
python backend\server.py
```

Once started, open your web browser and navigate to:
**[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 📁 Project Structure

```
eventsphere/
│
├── backend/
│   ├── db.py              # SQLite connection and helper functions
│   └── server.py          # Flask REST API endpoints and static routing
│
├── database/
│   ├── eventsphere.db     # SQLite database
│   ├── init_db.py         # Database initialization and sample data seed
│   └── schema.sql         # Database schema
│
├── frontend/              # HTML, CSS, and JavaScript UI pages
│   ├── index.html         # Homepage / landing page
│   ├── dashboard.html     # Analytics and management dashboard
│   ├── events.html        # Event browsing and booking
│   ├── scheduling.html    # Calendar and scheduling view
│   ├── venues.html        # Venue management
│   ├── resources.html     # Resource and equipment tracking
│   └── register.html      # User authentication
│
├── requirements.txt       # Python dependencies
└── README.md              # Project documentation & run guide
```
