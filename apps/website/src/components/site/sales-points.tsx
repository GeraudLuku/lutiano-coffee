import { useEffect, useRef } from "react";
import { ArrowUpRight, MapPin } from "lucide-react";
import "leaflet/dist/leaflet.css";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { groupHours } from "@/lib/opening-hours";
import type { SalesPoint } from "@/lib/types";

/** OpenStreetMap tiles, as in the app; their usage policy requires the attribution. */
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';

const anchor = (id: string) => `point-${id}`;

function SalesPointMap({ points }: { points: SalesPoint[] }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let remove: (() => void) | undefined;
    let gone = false;
    // Leaflet needs a browser, so it is loaded here and never on the server.
    void import("leaflet").then(({ default: L }) => {
      if (gone || !box.current) return;
      const map = L.map(box.current, { scrollWheelZoom: false });
      remove = () => map.remove();
      L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map);
      // The marker is placed by its transform, so the pin is turned in a child. Its tip is 31 px down.
      const icon = L.divIcon({
        className: "map-pin",
        html: "<span></span>",
        iconSize: [26, 26],
        iconAnchor: [13, 31],
      });
      const placed = points.flatMap((p) => (p.position ? [{ ...p, position: p.position }] : []));
      for (const p of placed) {
        L.marker(p.position, { icon, title: p.name, alt: p.name })
          .addTo(map)
          .on("click", () =>
            document.getElementById(anchor(p.id))?.scrollIntoView({ block: "center" }),
          );
      }
      map.fitBounds(L.latLngBounds(placed.map((p) => p.position)), {
        padding: [40, 40],
        maxZoom: 15,
      });
    });
    return () => {
      gone = true;
      remove?.();
    };
  }, [points]);
  return <div className="map" ref={box} role="region" aria-label={t.findUs.map} />;
}

function Hours({ point }: { point: SalesPoint }) {
  const { t } = useI18n();
  if (!point.hours.length) return null;
  const day = (weekday: number) => t.findUs.days[weekday - 1];
  return (
    <dl className="hours">
      {groupHours(point.hours).map((line) => (
        <div key={line.from}>
          <dt>{line.from === line.to ? day(line.from) : `${day(line.from)} – ${day(line.to)}`}</dt>
          <dd>{line.periods.join(", ") || t.findUs.closedDay}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SalesPoints({ points }: { points: SalesPoint[] }) {
  const { t } = useI18n();
  if (!points.length) return <p>{t.findUs.empty}</p>;
  return (
    <>
      {points.some((p) => p.position) && <SalesPointMap points={points} />}
      <ul className="points-grid">
        {points.map((p) => (
          <li key={p.id} id={anchor(p.id)}>
            <p className={p.openNow ? "status open" : "status"}>
              {p.openNow ? t.findUs.open : t.findUs.closed}
              {p.mobile && ` · ${t.findUs.mobile}`}
            </p>
            <h2>{p.name}</h2>
            {(p.address || p.city) && (
              <p className="point-address">
                <MapPin size={15} aria-hidden />
                {p.address || p.city}
              </p>
            )}
            <Hours point={p} />
            {p.position && (
              <Button asChild variant="outline">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${p.position.join(",")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${t.findUs.directions}${t.common.colon}${p.name}`}
                >
                  {t.findUs.directions}
                  <ArrowUpRight />
                </a>
              </Button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
