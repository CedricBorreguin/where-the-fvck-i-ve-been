import { useState } from "react";
import TimelineProvider from "./providers/Timeline/Provider";
import CitiesProvider from "./providers/Cities/Provider";
import I18nProvider from "./i18n/provider";
import MapLayer from "./components/MapLayer";
import MapBar from "./components/MapBar";
import Panel from "./components/Panel";
import ShareDialog from "./components/ShareDialog";
import TripCard from "./components/TripCard";

function App() {
    const [panelOpen, setPanelOpen] = useState(true);
    const [shareOpen, setShareOpen] = useState(false);
    const openShare = () => setShareOpen(true);

    return (
        <I18nProvider>
            <TimelineProvider>
                <CitiesProvider>
                    <MapLayer panelOpen={panelOpen} />
                    <TripCard panelOpen={panelOpen} />
                    <MapBar
                        visible={!panelOpen}
                        onOpenPanel={() => setPanelOpen(true)}
                        onShare={openShare}
                    />
                    <Panel
                        open={panelOpen}
                        onClose={() => setPanelOpen(false)}
                        onShare={openShare}
                    />
                    {shareOpen && <ShareDialog onClose={() => setShareOpen(false)} />}
                </CitiesProvider>
            </TimelineProvider>
        </I18nProvider>
    );
}

export default App;
