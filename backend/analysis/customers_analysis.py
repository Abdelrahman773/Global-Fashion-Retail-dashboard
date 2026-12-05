import sqlite3
from datetime import datetime
from pathlib import Path

NAME_TO_ENGLISH = {
    # Cities (Chinese, Japanese, European, etc.)
    "深圳": "Shenzhen",
    "北京": "Beijing",
    "上海": "Shanghai",
    "广州": "Guangzhou",
    "重庆": "Chongqing",
    "成都": "Chengdu",
    "天津": "Tianjin",
    "武汉": "Wuhan",
    "东莞": "Dongguan",
    "西安": "Xi'an",
    "杭州": "Hangzhou",
    "佛山": "Foshan",
    "南京": "Nanjing",
    "沈阳": "Shenyang",
    "青岛": "Qingdao",
    "济南": "Jinan",
    "长沙": "Changsha",
    "哈尔滨": "Harbin",
    "郑州": "Zhengzhou",
    "昆明": "Kunming",
    "大连": "Dalian",
    "苏州": "Suzhou",
    "東京": "Tokyo",
    "大阪": "Osaka",
    "名古屋": "Nagoya",
    "札幌": "Sapporo",
    "福岡": "Fukuoka",
    "神戸": "Kobe",
    "京都": "Kyoto",
    "横浜": "Yokohama",
    "München": "Munich",
    "Köln": "Cologne",
    "Nürnberg": "Nuremberg",
    "Düsseldorf": "Dusseldorf",
    "Zürich": "Zurich",
    "Genève": "Geneva",
    "Sevilla": "Seville",
    "Zaragoza": "Saragossa",
    "Málaga": "Malaga",
    "A Coruña": "Corunna",
    "São Paulo": "Sao Paulo",
    "Bogotá": "Bogota",
    "Ciudad de México": "Mexico City",
    "Moscú": "Moscow",
    "Москва": "Moscow",
    "القاهرة": "Cairo",
    # Countries
    "España": "Spain",
    "Deutschland": "Germany",
    "中国": "China",
    "日本": "Japan",
    "Brasil": "Brazil",
    "México": "Mexico",
    "Italia": "Italy",
    "Éire": "Ireland",
    "Nederland": "Netherlands",
    "Sverige": "Sweden",
    "Norge": "Norway",
    "Danmark": "Denmark",
    "Suomi": "Finland",
    "Polska": "Poland",
    "Россия": "Russia",
}


def to_english(name):
    if not name:
        return ""
    cleaned = str(name).strip()
    return NAME_TO_ENGLISH.get(cleaned, cleaned)


class CustomersAnalysis:
    def __init__(self, customers_path=None):
        backend_dir = Path(__file__).resolve().parent.parent
        self.db_path = backend_dir / "database" / "dash.db"

    def _get_connection(self):
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def kpi_summary(self):
        current_year = datetime.now().year
        query = f"""
            SELECT
                COUNT(*) AS totalCustomers,
                COUNT(DISTINCT NULLIF(TRIM(Country), '')) AS totalCountries,
                COUNT(DISTINCT NULLIF(TRIM(City), '')) AS totalCities,
                ROUND(AVG(
                    CASE
                        WHEN Date_Of_Birth IS NOT NULL
                             AND LENGTH(TRIM(Date_Of_Birth)) >= 4
                             AND SUBSTR(Date_Of_Birth, 1, 4) GLOB '[0-9][0-9][0-9][0-9]'
                             AND ({current_year} - CAST(SUBSTR(Date_Of_Birth, 1, 4) AS INTEGER)) BETWEEN 1 AND 120
                        THEN ({current_year} - CAST(SUBSTR(Date_Of_Birth, 1, 4) AS INTEGER))
                    END
                ), 1) AS avgAge
            FROM customers
        """
        with self._get_connection() as conn:
            row = conn.execute(query).fetchone()

        return {
            "totalCustomers": int(row["totalCustomers"] or 0),
            "totalCountries": int(row["totalCountries"] or 0),
            "totalCities": int(row["totalCities"] or 0),
            "avgAge": float(row["avgAge"] or 0),
        }

    def gender_count(self):
        query = """
            SELECT
                CASE
                    WHEN UPPER(TRIM(Gender)) IN ('M', 'MALE') THEN 'Male'
                    WHEN UPPER(TRIM(Gender)) IN ('F', 'FEMALE') THEN 'Female'
                    ELSE 'Other'
                END AS gender,
                COUNT(*) AS count
            FROM customers
            GROUP BY gender
            ORDER BY count DESC
        """
        with self._get_connection() as conn:
            rows = conn.execute(query).fetchall()

        return [{"gender": row["gender"], "count": int(row["count"])} for row in rows]

    def age_groups_barchart(self):
        current_year = datetime.now().year
        query = f"""
            WITH ages AS (
                SELECT ({current_year} - CAST(SUBSTR(Date_Of_Birth, 1, 4) AS INTEGER)) AS age
                FROM customers
                WHERE Date_Of_Birth IS NOT NULL
                  AND LENGTH(TRIM(Date_Of_Birth)) >= 4
                  AND SUBSTR(Date_Of_Birth, 1, 4) GLOB '[0-9][0-9][0-9][0-9]'
            )
            SELECT
                CASE
                    WHEN age > 0  AND age <= 18  THEN '<18'
                    WHEN age > 18 AND age <= 25  THEN '18-25'
                    WHEN age > 25 AND age <= 35  THEN '26-35'
                    WHEN age > 35 AND age <= 45  THEN '36-45'
                    WHEN age > 45 AND age <= 55  THEN '46-55'
                    WHEN age > 55 AND age <= 120 THEN '56+'
                END AS ageGroup,
                COUNT(*) AS count
            FROM ages
            WHERE age > 0 AND age <= 120
            GROUP BY ageGroup
        """
        with self._get_connection() as conn:
            rows = conn.execute(query).fetchall()

        counts = {row["ageGroup"]: int(row["count"]) for row in rows if row["ageGroup"]}
        ordered_labels = ["<18", "18-25", "26-35", "36-45", "46-55", "56+"]
        return [{"ageGroup": label, "count": counts.get(label, 0)} for label in ordered_labels]

    def top_cities_barchart(self):
        query = """
            SELECT City, COUNT(*) AS cnt
            FROM customers
            WHERE City IS NOT NULL AND TRIM(City) != ''
            GROUP BY City
            ORDER BY cnt DESC
            LIMIT 20
        """
        with self._get_connection() as conn:
            rows = conn.execute(query).fetchall()

        merged = {}
        for row in rows:
            en_city = to_english(row["City"])
            merged[en_city] = merged.get(en_city, 0) + int(row["cnt"])

        sorted_cities = sorted(merged.items(), key=lambda x: x[1], reverse=True)[:10]
        return [{"city": city, "count": cnt} for city, cnt in sorted_cities]

    def top_jobs_barchart(self):
        query = """
            SELECT TRIM(Job_Title) AS job, COUNT(*) AS count
            FROM customers
            WHERE Job_Title IS NOT NULL
              AND TRIM(Job_Title) != ''
              AND LOWER(TRIM(Job_Title)) != 'unknown'
            GROUP BY job
            ORDER BY count DESC
            LIMIT 10
        """
        with self._get_connection() as conn:
            rows = conn.execute(query).fetchall()

        return [{"job": row["job"], "count": int(row["count"])} for row in rows]

    def data_privacy_by_country_and_gender(self):
        query = """
            SELECT
                COALESCE(NULLIF(TRIM(Country), ''), 'Unknown') AS country,
                CASE
                    WHEN UPPER(TRIM(Gender)) IN ('M', 'MALE') THEN 'Male'
                    WHEN UPPER(TRIM(Gender)) IN ('F', 'FEMALE') THEN 'Female'
                    ELSE 'Other'
                END AS gender,
                COUNT(*) AS total,
                SUM(CASE WHEN Email IS NOT NULL AND TRIM(Email) LIKE '%_@_%._%' THEN 1 ELSE 0 END) AS validEmails,
                SUM(CASE WHEN Email IS NULL OR TRIM(Email) NOT LIKE '%_@_%._%' THEN 1 ELSE 0 END) AS missingEmails,
                SUM(CASE WHEN Job_Title IS NOT NULL AND TRIM(Job_Title) != '' AND LOWER(TRIM(Job_Title)) != 'unknown' THEN 1 ELSE 0 END) AS disclosedJobs,
                SUM(CASE WHEN Job_Title IS NULL OR TRIM(Job_Title) = '' OR LOWER(TRIM(Job_Title)) = 'unknown' THEN 1 ELSE 0 END) AS undisclosedJobs,
                SUM(
                    CASE
                        WHEN Email IS NOT NULL AND TRIM(Email) LIKE '%_@_%._%'
                             AND Job_Title IS NOT NULL AND TRIM(Job_Title) != '' AND LOWER(TRIM(Job_Title)) != 'unknown'
                             AND Telephone IS NOT NULL AND TRIM(Telephone) != '' AND LOWER(TRIM(Telephone)) != 'unknown'
                        THEN 1 ELSE 0
                    END
                ) AS completeProfiles
            FROM customers
            GROUP BY country, gender
        """
        with self._get_connection() as conn:
            rows = conn.execute(query).fetchall()

        data_by_country = {"All": {}}

        for r in rows:
            country = to_english(r["country"])
            gender = r["gender"]
            if gender not in ("Male", "Female"):
                continue

            if country not in data_by_country:
                data_by_country[country] = {}

            for target_country in ("All", country):
                bucket = data_by_country[target_country].setdefault(
                    gender,
                    {
                        "gender": gender,
                        "total": 0,
                        "validEmails": 0,
                        "missingEmails": 0,
                        "disclosedJobs": 0,
                        "undisclosedJobs": 0,
                        "completeProfiles": 0,
                    },
                )
                bucket["total"] += int(r["total"] or 0)
                bucket["validEmails"] += int(r["validEmails"] or 0)
                bucket["missingEmails"] += int(r["missingEmails"] or 0)
                bucket["disclosedJobs"] += int(r["disclosedJobs"] or 0)
                bucket["undisclosedJobs"] += int(r["undisclosedJobs"] or 0)
                bucket["completeProfiles"] += int(r["completeProfiles"] or 0)

        formatted = {}
        for country, genders_dict in data_by_country.items():
            rows_list = []
            mix = {
                "gender": "All (Mix)",
                "total": 0,
                "validEmails": 0,
                "missingEmails": 0,
                "disclosedJobs": 0,
                "undisclosedJobs": 0,
                "completeProfiles": 0,
            }
            for g in ("Male", "Female"):
                if g in genders_dict:
                    item = genders_dict[g]
                    item["incompleteProfiles"] = max(0, item["total"] - item["completeProfiles"])
                    item["completePct"] = round(100.0 * item["completeProfiles"] / item["total"], 1) if item["total"] else 0
                    rows_list.append(item)
                    for k in ("total", "validEmails", "missingEmails", "disclosedJobs", "undisclosedJobs", "completeProfiles"):
                        mix[k] += item[k]

            mix["incompleteProfiles"] = max(0, mix["total"] - mix["completeProfiles"])
            mix["completePct"] = round(100.0 * mix["completeProfiles"] / mix["total"], 1) if mix["total"] else 0
            formatted[country] = [mix] + rows_list

        countries_list = ["All"] + sorted([c for c in formatted.keys() if c != "All"])
        return {"countries": countries_list, "data": formatted}

    def world_purchases_heatmap(self):
        # Join transactions with stores to get geographic coordinates (Latitude, Longitude) & purchase counts per year
        query = """
            SELECT
                s.City AS city,
                s.Country AS country,
                AVG(CAST(s.Latitude AS REAL)) AS latitude,
                AVG(CAST(s.Longitude AS REAL)) AS longitude,
                SUBSTR(t.Date, 1, 4) AS year,
                COUNT(*) AS purchases
            FROM transactions t
            JOIN stores s ON t.Store_ID = s.Store_ID
            WHERE s.Latitude IS NOT NULL AND s.Longitude IS NOT NULL
              AND t.Date IS NOT NULL AND LENGTH(TRIM(t.Date)) >= 4
              AND SUBSTR(t.Date, 1, 4) GLOB '[0-9][0-9][0-9][0-9]'
            GROUP BY s.City, s.Country, year
        """
        with self._get_connection() as conn:
            rows = conn.execute(query).fetchall()

        years_set = set()
        # by_year[year][city_key] = { city, country, latitude, longitude, purchases }
        by_year = {"All Years": {}}

        for r in rows:
            city = to_english(r["city"])
            country = to_english(r["country"])
            lat = float(r["latitude"])
            lng = float(r["longitude"])
            yr = str(r["year"])
            cnt = int(r["purchases"] or 0)

            years_set.add(yr)
            city_key = f"{city}|{country}"

            for target_yr in ("All Years", yr):
                yr_map = by_year.setdefault(target_yr, {})
                if city_key not in yr_map:
                    yr_map[city_key] = {
                        "city": city,
                        "country": country,
                        "latitude": round(lat, 4),
                        "longitude": round(lng, 4),
                        "purchases": 0,
                    }
                yr_map[city_key]["purchases"] += cnt

        years_list = ["All Years"] + sorted(years_set)
        formatted = {}
        for yr in years_list:
            points = list(by_year.get(yr, {}).values())
            points.sort(key=lambda x: x["purchases"], reverse=True)
            formatted[yr] = points

        return {"years": years_list, "data": formatted}