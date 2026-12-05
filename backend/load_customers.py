import sqlite3
import pandas as pd
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "Data set"
DB_PATH = BASE_DIR / "database" / "dash.db"

conn = sqlite3.connect(DB_PATH)

def find_file(stem):
    for p in DATA_DIR.iterdir():
        if p.is_file() and p.stem.lower() == stem.lower():
            return p
    return None

def import_fast(stem, table_name):
    file_path = find_file(stem)
    if not file_path:
        print(f"Skipping '{stem}' (not found in {DATA_DIR})")
        return

    print(f"Importing {file_path.name} into '{table_name}'...")
    first_chunk = True
    total_rows = 0

    for chunk in pd.read_csv(file_path, chunksize=100_000, low_memory=False):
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

    print(f"Finished '{table_name}' ({total_rows:,} total rows)\n")

import_fast("stores", "stores")
import_fast("transactions", "transactions")

print("Creating database indexes...")
cursor = conn.cursor()
cursor.executescript("""
    CREATE INDEX IF NOT EXISTS idx_tx_store ON transactions(Store_ID);
    CREATE INDEX IF NOT EXISTS idx_tx_customer ON transactions(Customer_ID);
    CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions(Date);
    CREATE INDEX IF NOT EXISTS idx_stores_id ON stores(Store_ID);
""")
conn.commit()
conn.close()
print("All tables & indexes are ready in dash.db!")
