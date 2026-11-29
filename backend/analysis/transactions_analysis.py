import pandas as pd
from sqlalchemy import text
from sqlalchemy import create_engine
from pathlib import Path


class TransactionsAnalysis:
    def __init__(self, sales_path, products_path):
        self.sales_df = pd.read_csv(sales_path)
        self.products_df = pd.read_csv(products_path)
        BASE_DIR = Path(__file__).resolve().parent.parent
        DB_PATH = BASE_DIR / "database" / "dash.db"
        self.engine = create_engine(f"sqlite:///{DB_PATH}")

        

        self.sales_df["Product ID"] = self.sales_df["Product ID"].astype(str)
        self.products_df["Product ID"] = self.products_df["Product ID"].astype(str)

        self.merged_df = self.sales_df.merge(
            self.products_df,
            on="Product ID",
            how="left"
        )

        self.sales_df["Date"] = pd.to_datetime(self.sales_df["Date"])

    def transaction_type_count(self):
        query = """
        SELECT Transaction_Type, COUNT(*) AS count
        FROM sales
        GROUP BY Transaction_Type
        ORDER BY count DESC;
        """
        transaction_type_count = pd.read_sql(text(query), self.engine).set_index("Transaction_Type")["count"]
        print(transaction_type_count)
        data = [
            {
                "transaction_type": transaction_type,
                "count": count
            }
            for transaction_type, count in transaction_type_count.items()
        ]

        return data

    def payment_method_count(self):
        query = """
               SELECT Payment_Method,COUNT(*) AS count
                FROM sales
                GROUP BY Payment_Method
                ORDER BY count DESC;
        """
        payment_method_count = pd.read_sql(text(query), self.engine).set_index("Payment_Method")["count"]

        data = [
            {
                "payment_method": payment_method,
                "count": count
            }
            for payment_method, count in payment_method_count.items()
        ]

        return data

    def get_size_count(self):
        query = """
           SELECT COALESCE(Size, '40') AS Size, COUNT(*) AS count
            FROM sales
            GROUP BY COALESCE(Size, '40')
            ORDER BY count DESC;
        """

        sizes_count = pd.read_sql(text(query), self.engine).set_index("Size")["count"]

        data = [
            {
                "size": size,
                "count": count
            }
            for size, count in sizes_count.items()
        ]
        print(data)

        return data

    

    def monthly_revenue_linechart(self):
        query = """
        SELECT
            SUM(line_total) AS sales_total,
            CASE strftime('%m', line_date)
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
            END || '-' || strftime('%Y', line_date) AS sales_month
        FROM sales
        WHERE date(line_date) BETWEEN date('2023-01-01') AND date('2025-12-31')
        GROUP BY strftime('%Y-%m', line_date)
        ORDER BY strftime('%Y-%m', line_date);
        """
        monthly_revenue = pd.read_sql(text(query), self.engine)

        data = [
            {
                "date": row["sales_month"],
                "revenue": row["sales_total"]
            }
            for _, row in monthly_revenue.iterrows()
        ]

        return data

    def best_sub_Catagories_barchart(self):
        query = """
        SELECT Sub_Category,SUM(Line_Total) AS sales_by_Sub_Category
        FROM sales AS s,products AS p
        WHERE s.Product_ID = p.Product_ID
        GROUP BY Sub_Category
        ORDER BY sales_by_Sub_Category DESC
        LIMIT 15;
        """
        top_15 = pd.read_sql(text(query), self.engine)

        data = [
            {
                "Sub_Category": row["Sub_Category"],
                "sales_by_Sub_Category": row["sales_by_Sub_Category"]
            }
            for _, row in top_15.iterrows()
        ]

        return data

    def top_selling_categories(self):
        query = """
        SELECT Category,SUM(Line_Total) AS sales_by_Category
        FROM sales AS s,products AS p
        WHERE s.Product_ID = p.Product_ID
        GROUP BY Category
        ORDER BY sales_by_Category DESC;
        """
        categories_by_revenue = pd.read_sql(text(query), self.engine)

        data = [
            {
                "category": row["Category"],
                "sales_by_Category": row["sales_by_Category"]
            }
            for _, row in categories_by_revenue.iterrows()
        ]

        return data

    def top_selling_products(self):
        query = """
        SELECT Description_EN,SUM(Line_Total) AS sales_by_product
        FROM sales AS s,products AS p
        WHERE s.Product_ID = p.Product_ID
        GROUP BY p.Product_ID,Description_EN
        ORDER BY sales_by_product DESC
        LIMIT 20;
        """
        products_by_revenue = pd.read_sql(text(query), self.engine)

        data = [
            {
                "product_description": "-".join(row["Description_EN"].split()[:6]),
                "sales_by_product": row["sales_by_product"]
            }
            for _, row in products_by_revenue.iterrows()
        ]

        return data
    def get_kpi_summeries(self):
        query = """
        SELECT SUM(Line_Total) AS TOTAL_SALES, AVG(Line_total) AS AVG_SALES, SUM(Quantity) AS UNITS_COUNT from sales;
        """
        kpi_summaries = pd.read_sql(text(query), self.engine)
        data = [
            {
                "total_sales": int(row["TOTAL_SALES"]),
                "average_sales": int(row["AVG_SALES"]),
                "units_count": int(row["UNITS_COUNT"])
            }
            for _, row in kpi_summaries.iterrows()
        ]
        return data
