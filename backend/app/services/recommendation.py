"""Explainable rule-based crop recommendation for Pakistani agriculture.

Scores are weighted closeness to each crop's typical ideal ranges. These are
general agronomic guidelines only — they do not guarantee yield or income.
"""

UNCERTAINTY_NOTE = (
    "These scores are general guidance based on typical crop requirements and "
    "the values you provided. They do not guarantee yield, quality, or income. "
    "Local soil tests, water quality, seed variety, pest pressure, and market "
    "prices also matter — confirm with your local agriculture extension officer "
    "before sowing."
)

# ideal ranges: ph, temperature (C), humidity (%), seasonal rainfall (mm)
CROP_PROFILES = [
    {"crop": "Wheat", "ph": (6.0, 7.5), "temp": (15, 25), "humidity": (40, 70),
     "rainfall": (300, 600), "soils": ["loam", "clay loam", "silt loam"],
     "seasons": ["rabi"], "irrigation": "moderate"},
    {"crop": "Rice", "ph": (5.5, 7.0), "temp": (25, 35), "humidity": (70, 90),
     "rainfall": (1000, 2000), "soils": ["clay", "clay loam", "loam"],
     "seasons": ["kharif"], "irrigation": "high"},
    {"crop": "Cotton", "ph": (6.0, 8.0), "temp": (25, 35), "humidity": (50, 80),
     "rainfall": (500, 1000), "soils": ["loam", "sandy loam", "clay loam"],
     "seasons": ["kharif"], "irrigation": "moderate"},
    {"crop": "Maize", "ph": (5.8, 7.5), "temp": (21, 30), "humidity": (50, 80),
     "rainfall": (500, 900), "soils": ["loam", "silt loam", "sandy loam"],
     "seasons": ["kharif", "rabi", "zaid"], "irrigation": "moderate"},
    {"crop": "Sugarcane", "ph": (6.0, 7.5), "temp": (26, 35), "humidity": (65, 90),
     "rainfall": (1100, 1800), "soils": ["loam", "clay loam", "silt loam"],
     "seasons": ["kharif", "rabi"], "irrigation": "high"},
    {"crop": "Potato", "ph": (5.0, 6.5), "temp": (15, 22), "humidity": (60, 85),
     "rainfall": (400, 700), "soils": ["sandy loam", "loam", "silt loam"],
     "seasons": ["rabi"], "irrigation": "moderate"},
    {"crop": "Onion", "ph": (6.0, 7.5), "temp": (15, 28), "humidity": (50, 75),
     "rainfall": (350, 650), "soils": ["sandy loam", "loam", "silt loam"],
     "seasons": ["rabi", "kharif"], "irrigation": "moderate"},
    {"crop": "Tomato", "ph": (6.0, 7.0), "temp": (20, 30), "humidity": (55, 80),
     "rainfall": (400, 800), "soils": ["loam", "sandy loam", "clay loam"],
     "seasons": ["rabi", "kharif", "zaid"], "irrigation": "moderate"},
    {"crop": "Mango", "ph": (5.5, 7.5), "temp": (24, 35), "humidity": (50, 80),
     "rainfall": (600, 1200), "soils": ["loam", "sandy loam", "alluvial"],
     "seasons": ["year_round"], "irrigation": "moderate"},
    {"crop": "Citrus", "ph": (5.5, 7.0), "temp": (20, 32), "humidity": (50, 80),
     "rainfall": (600, 1100), "soils": ["loam", "sandy loam", "alluvial"],
     "seasons": ["year_round"], "irrigation": "moderate"},
    {"crop": "Mustard", "ph": (6.0, 7.5), "temp": (15, 25), "humidity": (40, 70),
     "rainfall": (250, 500), "soils": ["loam", "sandy loam", "clay loam"],
     "seasons": ["rabi"], "irrigation": "low"},
    {"crop": "Chickpea", "ph": (6.0, 8.0), "temp": (15, 28), "humidity": (35, 65),
     "rainfall": (300, 600), "soils": ["loam", "sandy loam", "clay loam"],
     "seasons": ["rabi"], "irrigation": "low"},
]


def _range_score(value: float, low: float, high: float, weight: float,
                 tolerance: float) -> float:
    if low <= value <= high:
        return weight
    distance = low - value if value < low else value - high
    return max(0.0, weight * (1 - distance / tolerance))


def _suitability(score: float) -> str:
    if score >= 75:
        return "Highly Suitable"
    if score >= 55:
        return "Suitable"
    if score >= 35:
        return "Moderately Suitable"
    return "Low Suitability"


def score_crops(inputs: dict) -> list[dict]:
    soil = str(inputs.get("soil_type", "")).strip().lower()
    season = inputs.get("season", "year_round")
    irrigation = bool(inputs.get("irrigation_available"))
    results = []
    for profile in CROP_PROFILES:
        reasons: list[str] = []
        cautions: list[str] = []
        score = 0.0

        ph = inputs["soil_ph"]
        score += _range_score(ph, *profile["ph"], 25, 2.0)
        if profile["ph"][0] <= ph <= profile["ph"][1]:
            reasons.append(f"Soil pH {ph} is within the ideal {profile['ph'][0]}–{profile['ph'][1]} range.")
        else:
            cautions.append(f"Soil pH {ph} is outside the ideal {profile['ph'][0]}–{profile['ph'][1]} range.")

        temp = inputs["temperature"]
        score += _range_score(temp, *profile["temp"], 25, 12)
        if profile["temp"][0] <= temp <= profile["temp"][1]:
            reasons.append(f"Temperature {temp}°C suits {profile['crop']} ({profile['temp'][0]}–{profile['temp'][1]}°C).")
        else:
            cautions.append(f"Temperature {temp}°C is outside the preferred {profile['temp'][0]}–{profile['temp'][1]}°C range.")

        humidity = inputs["humidity"]
        score += _range_score(humidity, *profile["humidity"], 15, 40)
        if profile["humidity"][0] <= humidity <= profile["humidity"][1]:
            reasons.append(f"Humidity {humidity}% is in the preferred range.")
        else:
            cautions.append(f"Humidity {humidity}% differs from the preferred {profile['humidity'][0]}–{profile['humidity'][1]}%.")

        rainfall = inputs["rainfall_mm"]
        score += _range_score(rainfall, *profile["rainfall"], 15, 800)
        if profile["rainfall"][0] <= rainfall <= profile["rainfall"][1]:
            reasons.append(f"Rainfall {rainfall} mm matches typical seasonal needs.")
        elif rainfall < profile["rainfall"][0]:
            cautions.append(
                f"Rainfall {rainfall} mm is below typical needs "
                f"({profile['rainfall'][0]}–{profile['rainfall'][1]} mm); irrigation may be needed."
            )
        else:
            cautions.append(f"Rainfall {rainfall} mm is above typical needs; ensure drainage.")

        if soil in profile["soils"]:
            score += 10
            reasons.append(f"{soil.title()} soil is well suited to {profile['crop']}.")
        elif soil and any(soil in s or s in soil for s in profile["soils"]):
            score += 6
            reasons.append(f"{soil.title()} soil is partly suitable.")
        else:
            score += 2
            cautions.append(
                f"{soil.title() or 'This'} soil is not ideal; preferred: "
                + ", ".join(profile["soils"]) + "."
            )

        if season in profile["seasons"] or "year_round" in profile["seasons"]:
            score += 5
            reasons.append(f"Fits the {season} season.")
        elif season == "year_round":
            score += 3
            cautions.append(f"Best sown in {'/'.join(profile['seasons'])} season.")
        else:
            cautions.append(f"Usually grown in {'/'.join(profile['seasons'])}, not {season}.")

        need = profile["irrigation"]
        if irrigation:
            score += 5
            reasons.append("Irrigation is available, which supports this crop.")
        elif need == "low":
            score += 5
            reasons.append("Low irrigation need suits rain-fed conditions.")
        elif need == "moderate":
            score += 2
            cautions.append("Moderate irrigation need but no irrigation reported.")
        else:
            cautions.append("High water need but no irrigation reported — risky.")

        rounded = round(min(100.0, score), 1)
        explanation = (
            f"{profile['crop']} scored {rounded}/100 ({_suitability(rounded)}). "
            + (" ".join(reasons[:3]) if reasons else "Few conditions match well.")
        )
        results.append({
            "crop": profile["crop"],
            "score": rounded,
            "suitability": _suitability(rounded),
            "explanation": explanation,
            "reasons": reasons,
            "cautions": cautions,
        })
    results.sort(key=lambda item: item["score"], reverse=True)
    return results
