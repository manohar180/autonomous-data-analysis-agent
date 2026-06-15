"""Generates a marketing-campaigns dataset as CSV and JSON for testing CSV/JSON ingestion."""
import csv
import json
import os
import random
from datetime import date, timedelta

random.seed(7)
HERE = os.path.dirname(__file__)

channels = ["Email", "Paid Search", "Social", "Display", "Affiliate"]
regions = ["North America", "Europe", "APAC", "LATAM"]

rows = []
start = date(2024, 1, 1)
for i in range(140):
    d = start + timedelta(days=i)
    channel = random.choice(channels)
    region = random.choice(regions)
    impressions = random.randint(2000, 60000)
    ctr = random.uniform(0.005, 0.06)
    clicks = int(impressions * ctr)
    spend = round(clicks * random.uniform(0.4, 2.5), 2)
    conv_rate = random.uniform(0.01, 0.08)
    conversions = int(clicks * conv_rate)
    rows.append({
        "campaign_date": d.isoformat(),
        "channel": channel,
        "region": region,
        "impressions": impressions,
        "clicks": clicks,
        "spend_usd": spend,
        "conversions": conversions,
    })

# Inject a few outliers (viral spike) and some nulls
rows.append({"campaign_date": "2024-06-18", "channel": "Social", "region": "APAC",
             "impressions": 980000, "clicks": 58000, "spend_usd": 41000.00, "conversions": 4200})
rows.append({"campaign_date": "2024-07-22", "channel": "Display", "region": "Europe",
             "impressions": 1200000, "clicks": 61000, "spend_usd": 52000.00, "conversions": 3900})
# Rows with missing values to exercise null-rate profiling
rows.append({"campaign_date": "2024-08-05", "channel": "Email", "region": "",
             "impressions": 15000, "clicks": 600, "spend_usd": None, "conversions": 45})
rows.append({"campaign_date": "2024-08-09", "channel": "Affiliate", "region": "LATAM",
             "impressions": 8000, "clicks": None, "spend_usd": 220.50, "conversions": None})

fields = ["campaign_date", "channel", "region", "impressions", "clicks", "spend_usd", "conversions"]

csv_path = os.path.join(HERE, "marketing_campaigns.csv")
with open(csv_path, "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    for r in rows:
        w.writerow({k: ("" if r.get(k) is None else r.get(k)) for k in fields})

json_path = os.path.join(HERE, "marketing_campaigns.json")
with open(json_path, "w") as f:
    json.dump(rows, f, indent=2)

print(f"Wrote {len(rows)} rows to:")
print(" ", csv_path)
print(" ", json_path)
