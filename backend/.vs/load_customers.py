import sqlite3
import pandas as pd
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "Data set"
DB_PATH = BASE_DIR / "database" / "dash.db"

conn = sqlite3.connect(DB_PATH)


def import_csv_fast(csv_filename, table_name):
    csv_path = DATA_DIR / csv_filename
    if not csv_path.exists():
        print(f"⚠️ Skipping {csv_filename} (not found in {DATA_DIR})")
        return

    print(f"⏳ Importing {csv_filename} into '{table_name}'...")
    first_chunk = True
    total_rows = 0

    for chunk in pd.read_csv(csv_path, chunksize=100_000, low_memory=False):
        # Convert spaces in headers like 'Store ID' -> 'Store_ID'
        chunk.columns = [c.strip().replace(" ", "_") for c in chunk.columns]
        chunk.to_sql(
            table_name,
            conn,
            if_exists="replace" if first_chunk else "append",
            index=False,
        )
        first_chunk = False
        total_rows += len(chunk)
        print(f"   ... {total_rows:,} rows inserted")

    print(f"✅ Finished '{table_name}' ({total_rows:,} total rows)\n")


import_csv_fast("stores.csv", "stores")
import_csv_fast("transactions.csv", "transactions")

print("⚡ Creating database indexes for fast queries...")
cursor = conn.cursor()
cursor.executescript("""
    CREATE INDEX IF NOT EXISTS idx_tx_store ON transactions(Store_ID);
    CREATE INDEX IF NOT EXISTS idx_tx_customer ON transactions(Customer_ID);
    CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions(Date);
    CREATE INDEX IF NOT EXISTS idx_stores_id ON stores(Store_ID);
""")
conn.commit()
conn.close()
print("🎉 All tables & indexes are ready in dash.db!")