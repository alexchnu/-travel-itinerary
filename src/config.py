OVERPASS_URL = "https://overpass-api.de/api/interpreter"
OSRM_BASE_URL = "https://router.project-osrm.org"
NOMINATIM_URL = "https://nominatim.openstreetmap.org"

POI_CATEGORIES = {
    "culture": {
        "label": "Museums & Culture",
        "icon": "🏛️",
        "osm_tags": [
            {"tourism": "museum"},
            {"tourism": "gallery"},
            {"amenity": "arts_centre"},
            {"amenity": "library"},
        ],
        "visit_minutes": 60,
    },
    "history": {
        "label": "Historic Sites",
        "icon": "🏰",
        "osm_tags": [
            {"historic": "castle"},
            {"historic": "monument"},
            {"historic": "memorial"},
            {"historic": "ruins"},
            {"historic": "archaeological_site"},
        ],
        "visit_minutes": 30,
    },
    "nature": {
        "label": "Parks & Nature",
        "icon": "🌳",
        "osm_tags": [
            {"leisure": "park"},
            {"leisure": "garden"},
            {"tourism": "viewpoint"},
        ],
        "visit_minutes": 40,
    },
    "food": {
        "label": "Restaurants & Cafes",
        "icon": "🍽️",
        "osm_tags": [
            {"amenity": "restaurant"},
            {"amenity": "cafe"},
        ],
        "visit_minutes": 50,
    },
    "nightlife": {
        "label": "Bars & Nightlife",
        "icon": "🍸",
        "osm_tags": [
            {"amenity": "bar"},
            {"amenity": "pub"},
            {"amenity": "nightclub"},
        ],
        "visit_minutes": 60,
    },
    "entertainment": {
        "label": "Entertainment",
        "icon": "🎭",
        "osm_tags": [
            {"amenity": "theatre"},
            {"amenity": "cinema"},
            {"leisure": "water_park"},
            {"tourism": "theme_park"},
            {"tourism": "zoo"},
        ],
        "visit_minutes": 120,
    },
    "religion": {
        "label": "Religious Sites",
        "icon": "⛪",
        "osm_tags": [
            {"amenity": "place_of_worship"},
        ],
        "visit_minutes": 20,
    },
    "shopping": {
        "label": "Shopping",
        "icon": "🛍️",
        "osm_tags": [
            {"shop": "mall"},
            {"shop": "department_store"},
            {"amenity": "marketplace"},
        ],
        "visit_minutes": 60,
    },
}

# More specific visit times by OSM tag value (overrides category default)
TAG_VISIT_MINUTES = {
    "museum": 75,
    "gallery": 45,
    "arts_centre": 40,
    "library": 30,
    "castle": 90,
    "monument": 10,
    "memorial": 10,
    "ruins": 45,
    "archaeological_site": 60,
    "park": 45,
    "garden": 30,
    "viewpoint": 15,
    "restaurant": 60,
    "cafe": 30,
    "bar": 45,
    "pub": 45,
    "nightclub": 90,
    "theatre": 120,
    "cinema": 120,
    "water_park": 150,
    "theme_park": 180,
    "zoo": 150,
    "place_of_worship": 20,
    "mall": 90,
    "department_store": 60,
    "marketplace": 40,
}

SCORING_WEIGHTS = {
    "popularity": 0.4,
    "diversity": 0.4,
    "distance_penalty": 0.2,
}

DEFAULT_RADIUS_KM = 3.0
MAX_RADIUS_KM = 10.0
