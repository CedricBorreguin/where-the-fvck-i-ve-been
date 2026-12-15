import type React from "react";
import { MapContainer, TileLayer, ZoomControl } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import MapContent from "./MapContent";
import { MAP_TILER_KEY } from "../../config";
import useI18n from "../../i18n/useI18n";
import "./styles.scss";

const center = {
    lat: 21.338859,
    lng: -101.355622,
};

const MapLayer: React.FC<{ panelOpen: boolean }> = ({ panelOpen }) => {
    const { selectedLang, translate } = useI18n();

    return (
        <MapContainer center={center} zoom={5} scrollWheelZoom zoomControl={false}>
            <TileLayer
                attribution='<a href="https://www.maptiler.com/copyright/" target="_blank">&copy; MapTiler</a> <a href="https://www.openstreetmap.org/copyright" target="_blank">&copy; OpenStreetMap contributors</a> | <a href="https://cedricborreguin.com" target="_blank">&copy; Cedric Borreguín</a> '
                url={`https://api.maptiler.com/maps/dataviz-v4/{z}/{x}/{y}.png?key=${MAP_TILER_KEY}`}
            />
            <ZoomControl
                key={selectedLang}
                position="bottomright"
                zoomInTitle={translate("zoom_in")}
                zoomOutTitle={translate("zoom_out")}
            />
            <MapContent panelOpen={panelOpen} />
        </MapContainer>
    );
};

export default MapLayer;
