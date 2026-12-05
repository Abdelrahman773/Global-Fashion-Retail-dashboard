"""SQL-based analysis helpers for the Global Fashion Retail stores dataset."""
import sqlite3
from pathlib import Path


class StoresAnalysis:
    """Query and summarize store locations and staffing data using SQLite."""

    COUNTRY_LABELS = {
        "中国": "China",
        "Deutschland": "Germany",
        "España": "Spain",
    }

    def __init__(self, database_path: str | Path | None = None):
        self.database_path = (
            Path(database_path) if database_path
            else Path(__file__).resolve().parents[1] / "database" / "dash.db"
        )

    def _connect(self):
        connection = sqlite3.connect(self.database_path)
        connection.row_factory = sqlite3.Row
        return connection

    @classmethod
    def display_country(cls, country: str) -> str:
        return cls.COUNTRY_LABELS.get(country, country)

    def summary(self):
        with self._connect() as connection:
            totals = connection.execute("""
                SELECT
                    COUNT(DISTINCT Store_ID) AS total_stores,
                    COUNT(DISTINCT Country) AS total_countries,
                    COALESCE(SUM(Number_of_Employees), 0) AS total_employees,
                    COALESCE(AVG(Number_of_Employees), 0) AS average_employees,
                    COALESCE(MIN(Number_of_Employees), 0) AS min_employees,
                    COALESCE(MAX(Number_of_Employees), 0) AS max_employees
                FROM stores
            """).fetchone()
            per_country = connection.execute("""
                SELECT COUNT(DISTINCT store_count) AS distinct_counts,
                       MIN(store_count) AS common_count
                FROM (
                    SELECT Country, COUNT(DISTINCT Store_ID) AS store_count
                    FROM stores
                    GROUP BY Country
                )
            """).fetchone()
            top_country = connection.execute("""
                SELECT Country, SUM(Number_of_Employees) AS employee_total
                FROM stores
                GROUP BY Country
                ORDER BY employee_total DESC, Country ASC
                LIMIT 1
            """).fetchone()

        total_stores = int(totals["total_stores"])
        equal_counts = bool(per_country and per_country["distinct_counts"] == 1)
        return {
            "total_stores": total_stores,
            "total_countries": int(totals["total_countries"]),
            "total_employees": int(totals["total_employees"]),
            "average_employees_per_store": round(float(totals["average_employees"]), 2),
            "min_employees_per_store": int(totals["min_employees"]),
            "max_employees_per_store": int(totals["max_employees"]),
            "stores_per_country_are_equal": equal_counts,
            "stores_per_country": int(per_country["common_count"]) if equal_counts else None,
            "top_employee_country": self.display_country(top_country["country"]) if top_country else None,
            "top_employee_country_total": int(top_country["employee_total"]) if top_country else 0,
        }

    def stores_per_country(self):
        with self._connect() as connection:
            rows = connection.execute("""
                SELECT Country, COUNT(DISTINCT Store_ID) AS store_count
                FROM stores
                GROUP BY Country
                ORDER BY store_count DESC, Country ASC
            """).fetchall()
        return [
            {"country": self.display_country(row["Country"]), "count": int(row["store_count"])}
            for row in rows
        ]

    def employees_per_country(self):
        with self._connect() as connection:
            rows = connection.execute("""
                SELECT Country, SUM(Number_of_Employees) AS employee_total
                FROM stores
                GROUP BY Country
                ORDER BY employee_total DESC, Country ASC
            """).fetchall()
        return [
            {"country": self.display_country(row["Country"]), "employees": int(row["employee_total"])}
            for row in rows
        ]

    def employee_distribution(self):
        """Number of stores grouped by their employee count."""
        with self._connect() as connection:
            rows = connection.execute("""
                SELECT Number_of_Employees, COUNT(DISTINCT Store_ID) AS store_count
                FROM stores
                GROUP BY Number_of_Employees
                ORDER BY Number_of_Employees ASC
            """).fetchall()
        return [
            {
                "employee_level": f"{int(row['Number_of_Employees'])} employees",
                "store_count": int(row["store_count"]),
            }
            for row in rows
        ]

    def employees_per_store(self):
        with self._connect() as connection:
            rows = connection.execute("""
                SELECT Store_Name, City, Country, Number_of_Employees
                FROM stores
                ORDER BY Number_of_Employees DESC, Store_ID ASC
            """).fetchall()
        return [
            {
                "store": str(row["Store_Name"]),
                "city": str(row["City"]),
                "country": self.display_country(str(row["Country"])),
                "employees": int(row["Number_of_Employees"]),
            }
            for row in rows
        ]

    def store_locations(self):
        with self._connect() as connection:
            rows = connection.execute("""
                SELECT Store_ID, Store_Name, City, Country, Latitude, Longitude
                FROM stores
                ORDER BY Store_ID ASC
            """).fetchall()
        return [
            {
                "store_id": int(row["Store_ID"]),
                "store": str(row["Store_Name"]),
                "city": str(row["City"]),
                "country": self.display_country(str(row["Country"])),
                "latitude": float(row["Latitude"]),
                "longitude": float(row["Longitude"]),
            }
            for row in rows
        ]