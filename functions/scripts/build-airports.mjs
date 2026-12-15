// Builds src/data/airports.json: each airport with scheduled flights and the city it serves.
// Airports come from OurAirports and the cities they serve from Wikidata, both public domain.
// Run with: node scripts/build-airports.mjs
import { writeFile } from "node:fs/promises";

const AIRPORTS_URL = "https://davidmegginson.github.io/ourairports-data/airports.csv";
const WIKIDATA_URL = "https://query.wikidata.org/sparql";
const OUTPUT = new URL("../src/data/airports.json", import.meta.url);
const HEADERS = { "User-Agent": "where-the-fvck-ive-been airport list" };

const MAX_CITY_KM = 70;
// Whole words: a "megacity" is how Wikidata tags a metro area as well as a city.
const CITY_TYPE =
    /\b(city|town|municipality|commune|comune|village|settlement|locality|capital|metropolis|borough|hamlet|seat|place|posyolok|polis)\b/i;

const QUERY = `SELECT ?iata ?place ?point ?population ?typeLabel ?capitalPoint ?capitalPopulation WHERE {
  ?airport wdt:P238 ?iata; wdt:P931 ?place.
  ?place wdt:P625 ?point.
  OPTIONAL { ?place wdt:P31 ?type }
  OPTIONAL { ?place wdt:P1082 ?population }
  OPTIONAL { ?place wdt:P36 ?capital. ?capital wdt:P625 ?capitalPoint. OPTIONAL { ?capital wdt:P1082 ?capitalPopulation } }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}`;

const parsePoint = (wkt) => {
    const [lng, lat] = wkt.replace("Point(", "").replace(")", "").split(" ").map(Number);
    return { lat, lng };
};

const parseCsv = (text) => {
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (quoted) {
            if (char === '"' && text[i + 1] === '"') {
                field += '"';
                i++;
            } else if (char === '"') {
                quoted = false;
            } else {
                field += char;
            }
        } else if (char === '"') {
            quoted = true;
        } else if (char === ",") {
            row.push(field);
            field = "";
        } else if (char === "\n") {
            row.push(field);
            rows.push(row);
            row = [];
            field = "";
        } else if (char !== "\r") {
            field += char;
        }
    }
    const [header, ...records] = rows;
    return records.map((record) => Object.fromEntries(header.map((name, i) => [name, record[i]])));
};

const distanceKm = (a, b) => {
    const toRadians = (degrees) => (degrees * Math.PI) / 180;
    const h =
        Math.sin(toRadians(b.lat - a.lat) / 2) ** 2 +
        Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(toRadians(b.lng - a.lng) / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
};

const round = (value) => Math.round(value * 1e4) / 1e4;

const fetchAirports = async () => {
    const response = await fetch(AIRPORTS_URL, { headers: HEADERS });
    const airports = new Map();
    for (const airport of parseCsv(await response.text())) {
        const hasFlights = airport.scheduled_service === "yes";
        const isMajor = airport.type === "large_airport" || airport.type === "medium_airport";
        if (airport.iata_code && hasFlights && isMajor) {
            airports.set(airport.iata_code, { lat: +airport.latitude_deg, lng: +airport.longitude_deg });
        }
    }
    return airports;
};

const fetchServedPlaces = async () => {
    const response = await fetch(`${WIKIDATA_URL}?query=${encodeURIComponent(QUERY)}`, {
        headers: { ...HEADERS, Accept: "application/sparql-results+json" },
    });
    const { results } = await response.json();
    const places = new Map();
    for (const binding of results.bindings) {
        const key = `${binding.iata.value} ${binding.place.value}`;
        const place = places.get(key) ?? {
            iata: binding.iata.value,
            ...parsePoint(binding.point.value),
            population: 0,
            types: [],
            capital: null,
        };
        place.population = Math.max(place.population, Number(binding.population?.value ?? 0));
        if (binding.typeLabel) place.types.push(binding.typeLabel.value);
        if (binding.capitalPoint && !place.capital) {
            place.capital = {
                ...parsePoint(binding.capitalPoint.value),
                population: Number(binding.capitalPopulation?.value ?? 0),
            };
        }
        places.set(key, place);
    }
    return [...places.values()];
};

const isCity = (place) => place.types.some((type) => CITY_TYPE.test(type));

// Airports often list a metro area or a region next to the city. A region counts as its capital, as Querétaro's
// airport serves the state of Querétaro; a metro area doesn't count.
const toCity = (place) => {
    if (isCity(place)) return place;
    return place.capital;
};

const [airports, places] = await Promise.all([fetchAirports(), fetchServedPlaces()]);
const cityByIata = new Map();
for (const place of places) {
    const airport = airports.get(place.iata);
    const city = airport && toCity(place);
    if (!city || distanceKm(airport, city) > MAX_CITY_KM) continue;
    const current = cityByIata.get(place.iata);
    if (!current || city.population > current.population) cityByIata.set(place.iata, city);
}

const list = [...cityByIata]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([iata, city]) => {
        const airport = airports.get(iata);
        return [round(airport.lat), round(airport.lng), round(city.lat), round(city.lng)];
    });
await writeFile(OUTPUT, JSON.stringify(list) + "\n");
console.log(`${list.length} airports`);
