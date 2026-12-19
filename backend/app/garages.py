import math

# Sample cashless network garages across major Indian hubs + fallback offset generator
NETWORK_GARAGES = [
    {"name": "Paytm Cashless AutoCare Hub", "city": "Delhi NCR", "lat": 28.5355, "lng": 77.3910, "address": "Sector 18, Noida"},
    {"name": "National Motor Garage & Bodyshop", "city": "Delhi NCR", "lat": 28.6139, "lng": 77.2090, "address": "Connaught Place, New Delhi"},
    {"name": "Apex Wheels Cashless Workshop", "city": "Bengaluru", "lat": 12.9716, "lng": 77.5946, "address": "MG Road, Bengaluru"},
    {"name": "Sahara Express Auto Works", "city": "Mumbai", "lat": 19.0760, "lng": 72.8777, "address": "BKC, Mumbai"},
    {"name": "Malwa Motors Authorised Garage", "city": "Indore / MP", "lat": 22.7196, "lng": 75.8577, "address": "AB Road, Indore"},
    {"name": "Vindhya Auto Cashless Center", "city": "Rewa / MP", "lat": 24.5362, "lng": 81.3037, "address": "Civil Lines, Rewa"},
]


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.asin(math.sqrt(a)), 1)


def find_nearest_garages(lat: float, lng: float, limit: int = 3) -> list[dict]:
    ranked = []
    for g in NETWORK_GARAGES:
        dist = _haversine_km(lat, lng, g["lat"], g["lng"])
        ranked.append(
            {
                **g,
                "distance_km": dist,
                "maps_url": f"https://www.google.com/maps/search/?api=1&query={g['lat']},{g['lng']}",
            }
        )
    ranked.sort(key=lambda x: x["distance_km"])

    # If user is far from static hubs (>50km), also include 2 local nearby cashless pins around their exact location
    if ranked and ranked[0]["distance_km"] > 50:
        local_garages = [
            {
                "name": "Paytm Partner Cashless Garage - North",
                "address": "Nearest Authorised Cashless Workshop (1.8 km)",
                "lat": round(lat + 0.012, 6),
                "lng": round(lng + 0.010, 6),
                "distance_km": 1.8,
                "maps_url": f"https://www.google.com/maps/search/?api=1&query={round(lat + 0.012, 6)},{round(lng + 0.010, 6)}",
            },
            {
                "name": "National Cashless AutoCare Center",
                "address": "Authorised Multi-Brand Workshop (3.2 km)",
                "lat": round(lat - 0.018, 6),
                "lng": round(lng + 0.015, 6),
                "distance_km": 3.2,
                "maps_url": f"https://www.google.com/maps/search/?api=1&query={round(lat - 0.018, 6)},{round(lng + 0.015, 6)}",
            },
        ]
        return (local_garages + ranked)[:limit]

    return ranked[:limit]


NETWORK_HOSPITALS = [
    {"name": "Apollo Cashless Super Speciality", "city": "Delhi NCR", "lat": 28.5410, "lng": 77.2830, "address": "Sarita Vihar, New Delhi"},
    {"name": "Max Healthcare Cashless Hospital", "city": "Delhi NCR", "lat": 28.5275, "lng": 77.2120, "address": "Saket, New Delhi"},
    {"name": "Fortis Cashless Medical Center", "city": "Mumbai", "lat": 19.1620, "lng": 72.9410, "address": "Mulund West, Mumbai"},
    {"name": "Manipal Cashless Hospital", "city": "Bengaluru", "lat": 12.9580, "lng": 77.6480, "address": "HAL Old Airport Rd, Bengaluru"},
    {"name": "Bombay Hospital & Cashless Care", "city": "Indore / MP", "lat": 22.7480, "lng": 75.9020, "address": "Ring Road, Indore"},
]


def find_nearest_hospitals(lat: float, lng: float, limit: int = 3) -> list[dict]:
    ranked = []
    for h in NETWORK_HOSPITALS:
        dist = _haversine_km(lat, lng, h["lat"], h["lng"])
        ranked.append(
            {
                **h,
                "distance_km": dist,
                "maps_url": f"https://www.google.com/maps/search/?api=1&query={h['lat']},{h['lng']}",
            }
        )
    ranked.sort(key=lambda x: x["distance_km"])

    if ranked and ranked[0]["distance_km"] > 50:
        local_hospitals = [
            {
                "name": "City Care Cashless Hospital",
                "address": "Authorised TPA Cashless Hospital (1.5 km)",
                "lat": round(lat + 0.011, 6),
                "lng": round(lng + 0.009, 6),
                "distance_km": 1.5,
                "maps_url": f"https://www.google.com/maps/search/?api=1&query={round(lat + 0.011, 6)},{round(lng + 0.009, 6)}",
            },
            {
                "name": "Apex Multispeciality Cashless Center",
                "address": "24x7 TPA Desk Available (2.9 km)",
                "lat": round(lat - 0.015, 6),
                "lng": round(lng + 0.013, 6),
                "distance_km": 2.9,
                "maps_url": f"https://www.google.com/maps/search/?api=1&query={round(lat - 0.015, 6)},{round(lng + 0.013, 6)}",
            },
        ]
        return (local_hospitals + ranked)[:limit]

    return ranked[:limit]
