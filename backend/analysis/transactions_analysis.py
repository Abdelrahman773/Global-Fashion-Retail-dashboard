import sqlite3
import pandas as pd
from datetime import datetime
from pathlib import Path


class TransactionsAnalysis:
    def __init__(self, sales_path=None, products_path=None):
        BASE_DIR = Path(__file__).resolve().parent.parent
        self.db_path = BASE_DIR / "database" / "dash.db"

    def _query(self, sql, params=()):
        with sqlite3.connect(self.db_path) as conn:
            return pd.read_sql_query(sql, conn, params=params)

    def transaction_type_count(self):
        query = """
        SELECT Transaction_Type, COUNT(*) AS count
        FROM transactions
        GROUP BY Transaction_Type
        ORDER BY count DESC;
        """
        df = self._query(query)
        return [
            {"transaction_type": row["Transaction_Type"], "count": int(row["count"])}
            for _, row in df.iterrows()
        ]

    def payment_method_count(self):
        query = """
        SELECT Payment_Method, COUNT(*) AS count
        FROM transactions
        GROUP BY Payment_Method
        ORDER BY count DESC;
        """
        df = self._query(query)
        return [
            {"payment_method": row["Payment_Method"], "count": int(row["count"])}
            for _, row in df.iterrows()
        ]

    def get_size_count(self):
        query = """
        SELECT COALESCE(NULLIF(TRIM(Size), ''), '40') AS Size, COUNT(*) AS count
        FROM transactions
        GROUP BY COALESCE(NULLIF(TRIM(Size), ''), '40')
        ORDER BY count DESC;
        """
        df = self._query(query)
        return [
            {"size": row["Size"], "count": int(row["count"])}
            for _, row in df.iterrows()
        ]

    def monthly_revenue_date_range(self):
        dates = self._query("""
            SELECT MIN(Date) AS earliest_date, MAX(Date) AS latest_date
            FROM transactions
        """).iloc[0]
        if pd.isna(dates["earliest_date"]) or pd.isna(dates["latest_date"]):
            raise ValueError("No transaction dates are available")
        return {
            "start_month": str(dates["earliest_date"])[:7],
            "end_month": str(dates["latest_date"])[:7],
        }

    def monthly_revenue_linechart(self, start_month=None, end_month=None):
        date_range = self.monthly_revenue_date_range()
        start_month = start_month or date_range["start_month"]
        end_month = end_month or date_range["end_month"]

        try:
            start_date = datetime.strptime(start_month, "%Y-%m")
            end_date = datetime.strptime(end_month, "%Y-%m")
        except ValueError as error:
            raise ValueError("start_month and end_month must use YYYY-MM format") from error

        if start_date.strftime("%Y-%m") != start_month or end_date.strftime("%Y-%m") != end_month:
            raise ValueError("start_month and end_month must use YYYY-MM format")
        if start_date > end_date:
            raise ValueError("start_month must be before or equal to end_month")
        if start_month < date_range["start_month"] or end_month > date_range["end_month"]:
            raise ValueError(
                f"Date range must be between {date_range['start_month']} and {date_range['end_month']}"
            )

        params = [f"{start_month}-01", f"{end_month}-01"]

        query = """
        SELECT
            strftime('%Y-%m', Date) AS month_key,
            SUM(Line_Total) AS sales_total,
            CASE strftime('%m', Date)
                WHEN '01' THEN 'JAN'
                WHEN '02' THEN 'FEB'
                WHEN '03' THEN 'MAR'
                WHEN '04' THEN 'APR'
                WHEN '05' THEN 'MAY'
                WHEN '06' THEN 'JUN'
                WHEN '07' THEN 'JUL'
                WHEN '08' THEN 'AUG'
                WHEN '09' THEN 'SEP'
                WHEN '10' THEN 'OCT'
                WHEN '11' THEN 'NOV'
                WHEN '12' THEN 'DEC'
            END || '-' || strftime('%Y', Date) AS sales_month
        FROM transactions
        WHERE date(Date) >= date(?)
          AND date(Date) < date(?, '+1 month')
        GROUP BY month_key
        ORDER BY month_key;
        """
        df = self._query(query, params)
        return [
            {"date": row["sales_month"], "revenue": float(row["sales_total"] or 0)}
            for _, row in df.iterrows()
        ]

    def best_sub_Catagories_barchart(self):
        query = """
        SELECT p.Sub_Category, SUM(s.Line_Total) AS sales_by_Sub_Category
        FROM transactions AS s
        JOIN products AS p ON s.Product_ID = p.Product_ID
        GROUP BY p.Sub_Category
        ORDER BY sales_by_Sub_Category DESC
        LIMIT 15;
        """
        df = self._query(query)
        return [
            {"Sub_Category": row["Sub_Category"], "sales_by_Sub_Category": float(row["sales_by_Sub_Category"] or 0)}
            for _, row in df.iterrows()
        ]

    def top_selling_categories(self):
        query = """
        SELECT p.Category, SUM(s.Line_Total) AS sales_by_Category
        FROM transactions AS s
        JOIN products AS p ON s.Product_ID = p.Product_ID
        GROUP BY p.Category
        ORDER BY sales_by_Category DESC;
        """
        df = self._query(query)
        return [
            {"category": row["Category"], "sales_by_Category": float(row["sales_by_Category"] or 0)}
            for _, row in df.iterrows()
        ]

    def top_selling_products(self):
        query = """
        SELECT p.Description_EN, SUM(s.Line_Total) AS sales_by_product
        FROM transactions AS s
        JOIN products AS p ON s.Product_ID = p.Product_ID
        GROUP BY p.Product_ID, p.Description_EN
        ORDER BY sales_by_product DESC
        LIMIT 20;
        """
        df = self._query(query)
        return [
            {
                "product_description": "-".join(str(row["Description_EN"]).split()[:6]),
                "sales_by_product": float(row["sales_by_product"] or 0),
            }
            for _, row in df.iterrows()
        ]

    def get_kpi_summeries(self):
        query = """
        SELECT SUM(Line_Total) AS TOTAL_SALES, AVG(Line_Total) AS AVG_SALES, SUM(Quantity) AS UNITS_COUNT
        FROM transactions;
        """
        df = self._query(query)
        return [
            {
                "total_sales": int(row["TOTAL_SALES"] or 0),
                "average_sales": int(row["AVG_SALES"] or 0),
                "units_count": int(row["UNITS_COUNT"] or 0),
            }
            for _, row in df.iterrows()
        ]
