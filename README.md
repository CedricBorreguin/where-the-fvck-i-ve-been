# ¿A Dónde Fui a Parar? / Where the Fvck I've Been?

Una pequeña aplicación web que visualiza los datos de tu Historial de Rutas de Google Maps en un mapa interactivo, ayudándote a descubrir y recordar todas las ciudades que has visitado.

A small web application that visualizes your Google Maps Timeline data on an interactive map, helping you discover and remember all the cities you've visited.

## 🌍 Demo en Vivo / Live Demo

[adondefuiaparar.com](https://adondefuiaparar.com) | [where-the-fvck-i-ve-been.web.app](https://where-the-fvck-i-ve-been.web.app)

## ✨ Características / Features

- 📍 Visualiza tus viajes - Ve todas las ciudades que has visitado en un mapa interactivo
- 📅 Filtra por fecha - Ve visitas por año o mes
- ✈️ Viajes - Ve cada viaje, con sus escalas y su ruta en el mapa
- 🏳️ Banderas de países - Cada ciudad está marcada con la bandera de su país
- 🔒 Privacidad primero - Tus datos de rutas se procesan localmente en tu navegador, sólo se envían geohashes (zonas de alrededor de 1 km) para encontrar las ciudades con la API de Geocoding de Google.
- 🌐 Multi-idoma - Disponible en inglés y español

---

- 📍 Visualize your travels - See all the cities you've visited on an interactive map
- 📅 Filter by date - View visits by year or month
- ✈️ Trips - See each trip, with its stops and its route on the map
- 🏳️ Country flags - Each city is marked with its country's flag
- 🔒 Privacy first - Your timeline data is processed locally in your browser, only geohashes (areas of about 1 km) are sent to find the cities with the Google Geocoding API.
- 🌐 Multilingual - Available in English and Spanish

## 🔐 Aviso de Privacidad / Privacy Notice

> No se recopilan ni almacenan datos de tu historial de rutas. Tu archivo JSON del Historial de Rutas de Google Maps se procesa completamente en tu navegador. Para encontrar las ciudades sólo se envían geohashes (zonas de alrededor de 1 km), y los resultados se guardan en una caché (Firebase Firestore) para minimizar las solicitudes. El mapa se carga desde MapTiler y la tipografía desde Google Fonts, así que estos servicios ven tu dirección IP, y MapTiler también las zonas del mapa que se muestran.

> No timeline data is collected or stored. Your Google Maps Timeline JSON file is processed entirely in your browser. To find the cities, only geohashes (areas of about 1 km) are sent, and the results are cached (Firebase Firestore) to minimize requests. The map loads from MapTiler and the font from Google Fonts, so these services see your IP address, and MapTiler also sees the map areas shown.

## 🏠 Aviso de Alojamiento / Self-Hosted Notice

Esta aplicación está auto-alojada en Firebase. Aunque mi intención es mantenerla funcionando, puede ser desactivada si los costos de alojamiento aumentan demasiado. Si deseas ejecutar tu propia instancia, consulta las instrucciones de despliegue a continuación.

This application is self-hosted on Firebase. While I intend to keep it running, it may be shut down if hosting costs rise too much. If you'd like to run your own instance, see the deployment instructions below.

## 🛠️ Tech Stack

| Layer    | Technology                                |
| -------- | ----------------------------------------- |
| Frontend | React 19, TypeScript, Vite, Leaflet, Sass |
| Backend  | Firebase Cloud Functions (Node.js)        |
| Database | Firebase Firestore (geohash cache)        |
| Hosting  | Firebase Hosting                          |
| Maps     | MapTiler, Google Geocoding API            |

## 📁 Project Structure

```
├── frontend/ # React frontend application
│ ├── src/
│ │ ├── components/ # UI components
│ │ ├── providers/ # React context providers
│ │ ├── i18n/ # Internationalization
│ │ └── timeline/ # Timeline file parsing
│ └── public/ # Static assets (flags, icons)
├── functions/ # Firebase Cloud Functions
│ └── src/
│ ├── services/ # Firestore & geocoding services
│ ├── utils/ # Geohash utilities
│ └── types/ # TypeScript types
└── scripts/ # Utility scripts (flag processing)
```

## 🏙️ Cómo se encuentran las ciudades / How cities are found

Las ciudades se identifican por el ID de Google, nunca por su nombre, y las mismas reglas aplican en todos los países:

1. Cada zona visitada se busca por sus coordenadas.
2. La ciudad es el primer nivel que se encuentre en la respuesta de la API de Google: ciudad, pueblo postal, municipio, estado. Si Google da varias ciudades para un punto, se usa la más amplia (Ej. Tokio, no Shibuya).
3. Un punto fuera de cualquier ciudad, como una parada en carretera, se cuenta como la ciudad más cercana de su municipio a menos de 30 km. Los aeropuertos cuentan como la ciudad a la que sirven, no como el pueblo donde están (el de Monterrey está en Apodaca, pero cuenta como Monterrey).

Los aeropuertos y las ciudades a las que sirven vienen de [OurAirports](https://ourairports.com) y [Wikidata](https://www.wikidata.org). Para actualizar la lista, corre `node functions/scripts/build-airports.mjs`.

Cities are identified by Google's ID, never by name, and the same rules apply in every country:

1. Each area visited is looked up by its coordinates.
2. The city resolves to the first level found in the Google's api response: city, postal town, municipality, state. When Google lists several cities for a point, the broader one is used (e.g. Tokyo, not Shibuya).
3. A spot outside any city, such as a highway stop, counts as the nearest city of its municipality within 30 km. Airports count as the city they serve, not the town they're in (E.g. Monterrey's airport is in Apodaca, but counts as Monterrey).

Airports and the cities they serve come from [OurAirports](https://ourairports.com) and [Wikidata](https://www.wikidata.org). To update the list, run `node functions/scripts/build-airports.mjs`.

## 🚀 Comenzar / Getting Started

### Requisitos / Prerequisites

- Node.js 22+
- Firebase CLI
- Google Cloud account with the Geocoding API enabled
- MapTiler account (for map tiles)

### Instalación / Installation

1. Clona el repositorio / Clone the repository:

```bash
git clone https://github.com/cedricborreguin/where-the-fvck-ive-been.git
cd where-the-fvck-ive-been
```

2. Instala las dependencias / Install dependencies:

```bash
cd frontend && npm install
cd ../functions && npm install
```

3. Configura las variables de entorno / Configure environment variables:

```bash
# frontend/.env.local
VITE_BACKEND_URL='http://127.0.0.1:5001/your-project/us-central1/fetchGeohashDetails'
VITE_MAP_TILER_KEY='your_maptiler_key'
```

4. Configura los secretos de Firebase / Set up Firebase secrets:

```bash
firebase functions:secrets:set GOOGLE_MAPS_API_KEY
```

5. Ejecuta localmente / Run locally:

```bash
npm --prefix functions run build
firebase emulators:exec --ui --only functions,firestore \
  --import=.emulator-data --export-on-exit=.emulator-data \
  "npm --prefix frontend run dev"
```

La app estará disponible en http://localhost:5173 y el panel de los emuladores, con sus registros, en http://localhost:4000.

Ctrl+C detiene tanto la app como los emuladores y guarda las ciudades encontradas en `.emulator-data` para la siguiente ejecución. Si quieres editar las funciones en tiempo real, usa otra terminal para correr:

```bash
npm --prefix functions run build:watch
```

The app will be available at http://localhost:5173 and the emulators' dashboard, with their logs, at http://localhost:4000.

Ctrl+C stops both the app and the emulators and saves the cities found in `.emulator-data` for the next run. If you want to edit the functions in real time, use another terminal to run:

```bash
npm --prefix functions run build:watch
```

6. 📦 Despliegue / Deployment

```bash
# Build and deploy everything
firebase deploy

# Deploy only functions
firebase deploy --only functions

# Deploy only hosting
cd frontend && npm run build
firebase deploy --only hosting
```

## 🎉 PS. Esto fue por diversión / This is for fun

¡Este fue un proyecto divertido de fin de semana! Comenzó cómo una forma para que yo pudiera visualizar mis propios viajes, pero creí que otras personas podrían encontrarlo de utilidad.

This was a fun weekend project! It started as a way for me to visualize my own travels, but I thought others might find it useful.

## 📄 Licencia / License

Este proyecto está licenciado bajo la **GNU General Public License v3.0 (GPL-3.0)**. Consulta el archivo [LICENSE](./LICENSE) para más detalles.

This project is licensed under the **GNU General Public License v3.0 (GPL-3.0)**. See the [LICENSE](./LICENSE) file for details.

## 👨‍💻 Autor / Author

Cedric Borreguín

[cedricborreguin.com](https://cedricborreguin.com) | [Instagram](https://www.instagram.com/cedricborreguin/) | [LinkedIn](https://www.linkedin.com/in/cedricborreguin/) | [TikTok](https://www.tiktok.com/@cedricborreguin)
