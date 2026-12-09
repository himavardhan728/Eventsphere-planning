import os
import sqlite3
from flask import g

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
# Check database/eventsphere.db first, then root fallback
DB_DIR_PATH = os.path.abspath(os.path.join(BASE_DIR, "..", "database", "eventsphere.db"))
ROOT_DB_PATH = os.path.abspath(os.path.join(BASE_DIR, "..", "eventsphere.db"))
DATABASE = DB_DIR_PATH if os.path.exists(DB_DIR_PATH) else ROOT_DB_PATH

def get_db():
    """
    Open a new database connection if there is none yet for the
    current application context. Enforces foreign key constraints.
    """
    if 'db' not in g:
        g.db = sqlite3.connect(DATABASE)
        g.db.execute("PRAGMA foreign_keys = ON;")
        g.db.row_factory = sqlite3.Row
    return g.db

def close_db(e=None):
    """Close the database at the end of the request."""
    db = g.pop('db', None)
    if db is not None:
        db.close()

def query_db(query, args=(), one=False):
    """Helper to query database and return dictionary/dictionaries."""
    cur = get_db().execute(query, args)
    rv = cur.fetchall()
    cur.close()
    return (dict(rv[0]) if rv else None) if one else [dict(r) for r in rv]

def execute_db(query, args=(), commit=True):
    """Helper to execute INSERT/UPDATE/DELETE with parameters."""
    db = get_db()
    cur = db.execute(query, args)
    if commit:
        db.commit()
    last_id = cur.lastrowid
    cur.close()
    return last_id
