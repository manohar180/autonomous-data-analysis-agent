"""Generates a realistic sample SQLite database for testing the agent's SQL ingestion."""
import sqlite3
import os
import random
from datetime import date, timedelta

random.seed(42)

OUT = os.path.join(os.path.dirname(__file__), "business_sales.db")
if os.path.exists(OUT):
    os.remove(OUT)

conn = sqlite3.connect(OUT)
cur = conn.cursor()

# --- Large primary table: monthly_sales (the agent should auto-pick this one) ---
cur.execute("""
CREATE TABLE monthly_sales (
    order_date TEXT,
    region TEXT,
    product TEXT,
    units_sold INTEGER,
    revenue REAL,
    discount_pct REAL
)
""")

regions = ["North", "South", "East", "West"]
products = ["Widget", "Gadget", "Gizmo", "Doohickey", "Sprocket"]
start = date(2024, 1, 1)

rows = []
for i in range(180):
    d = start + timedelta(days=i)
    region = random.choice(regions)
    product = random.choice(products)
    units = random.randint(5, 120)
    price = round(random.uniform(9.99, 79.99), 2)
    revenue = round(units * price, 2)
    discount = round(random.choice([0, 0, 0, 5, 10, 15]), 1)
    rows.append((d.isoformat(), region, product, units, revenue, discount))

# Inject a handful of clear outliers so IQR anomaly detection has something to flag
rows.append(("2024-07-04", "West", "Gizmo", 999, 84210.50, 0.0))   # huge spike
rows.append(("2024-08-15", "East", "Widget", 1, 1.50, 90.0))        # tiny/oddball
rows.append(("2024-09-01", "North", "Gadget", 850, 71050.00, 0.0))  # spike

cur.executemany(
    "INSERT INTO monthly_sales VALUES (?, ?, ?, ?, ?, ?)", rows
)

# --- Small secondary table (to verify largest-table selection ignores it) ---
cur.execute("CREATE TABLE regions (region TEXT, manager TEXT, target REAL)")
cur.executemany("INSERT INTO regions VALUES (?, ?, ?)", [
    ("North", "A. Sharma", 500000),
    ("South", "B. Lee",    420000),
    ("East",  "C. Gomez",  610000),
    ("West",  "D. Khan",   555000),
])

conn.commit()
conn.close()
print(f"Created {OUT} with {len(rows)} rows in monthly_sales and 4 rows in regions.")
