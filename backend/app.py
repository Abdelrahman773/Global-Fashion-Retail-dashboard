from flask import Flask, jsonify, request
from analysis.transactions_analysis import TransactionsAnalysis
from analysis.customers_analysis import CustomersAnalysis
from analysis.stores_analysis import StoresAnalysis

app = Flask(__name__)
app.json.ensure_ascii = False

transaction_analysis = TransactionsAnalysis()
customer_analysis = CustomersAnalysis()
stores_analysis = StoresAnalysis()


# ---------------- TRANSACTIONS ROUTES ----------------
@app.route("/api/kpi_summary")
def transactions_kpis():
    return jsonify(transaction_analysis.get_kpi_summeries())


@app.route("/api/transaction-types")
def transactions_types():
    return jsonify(transaction_analysis.transaction_type_count())


@app.route("/api/payment-methods")
def transactions_payment_methods():
    return jsonify(transaction_analysis.payment_method_count())


@app.route("/api/sizes")
def transactions_sizes():
    return jsonify(transaction_analysis.get_size_count())


@app.route("/api/monthly-revenue")
def transactions_monthly_revenue():
    try:
        rows = transaction_analysis.monthly_revenue_linechart(
            start_month=request.args.get("start_month"),
            end_month=request.args.get("end_month"),
        )
    except ValueError as error:
        return jsonify({"error": str(error)}), 400
    return jsonify(rows)


@app.route("/api/monthly-revenue/date-range")
def transactions_monthly_revenue_date_range():
    try:
        return jsonify(transaction_analysis.monthly_revenue_date_range())
    except ValueError as error:
        return jsonify({"error": str(error)}), 503


@app.route("/api/best-sub-categories")
def transactions_sub_categories():
    return jsonify(transaction_analysis.best_sub_Catagories_barchart())


@app.route("/api/top-selling-categories")
def transactions_categories():
    return jsonify(transaction_analysis.top_selling_categories())


@app.route("/api/top-selling-products")
def transactions_top_products():
    return jsonify(transaction_analysis.top_selling_products())


# ---------------- CUSTOMERS ROUTES ----------------
@app.route("/api/customers/kpis")
def customers_kpis():
    return jsonify(customer_analysis.kpi_summary())


@app.route("/api/customers/gender")
def customers_gender():
    return jsonify(customer_analysis.gender_count())


@app.route("/api/customers/age-groups")
def customers_age_groups():
    return jsonify(customer_analysis.age_groups_barchart())


@app.route("/api/customers/top-cities")
def customers_top_cities():
    return jsonify(customer_analysis.top_cities_barchart())


@app.route("/api/customers/top-jobs")
def customers_top_jobs():
    return jsonify(customer_analysis.top_jobs_barchart())


@app.route("/api/customers/privacy-stats")
def customers_privacy_stats():
    return jsonify(customer_analysis.data_privacy_by_country_and_gender())


@app.route("/api/customers/world-heatmap")
def customers_world_heatmap():
    return jsonify(customer_analysis.world_purchases_heatmap())


# ---------------- STORES ROUTES ----------------
@app.route("/api/stores/summary")
def stores_summary():
    return jsonify(stores_analysis.summary())


@app.route("/api/stores/per-country")
@app.route("/api/stores/by-country")
def stores_per_country():
    return jsonify(stores_analysis.stores_per_country())


@app.route("/api/stores/employees-by-country")
@app.route("/api/stores/employees-per-country")
def stores_employees_per_country():
    return jsonify(stores_analysis.employees_per_country())


@app.route("/api/stores/employee-distribution")
def stores_employee_distribution():
    return jsonify(stores_analysis.employee_distribution())


@app.route("/api/stores/employees-per-store")
@app.route("/api/stores/employees-by-store")
def stores_employees_per_store():
    return jsonify(stores_analysis.employees_per_store())


@app.route("/api/stores/locations")
def stores_locations():
    return jsonify(stores_analysis.store_locations())


if __name__ == "__main__":
    app.run(debug=True)