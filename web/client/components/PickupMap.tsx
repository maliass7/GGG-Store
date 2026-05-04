import React, { useState, useRef, useEffect } from "react";
import { YMaps, Map as YandexMap, Placemark, useYMaps } from "@pbe/react-yandex-maps";
import { PickupPoint } from "@/shared/pickup-points/pickup-points.data";

interface PickupMapProps {
  points: PickupPoint[];
  selectedPointId: string | null;
  onSelect: (point: PickupPoint) => void;
  height?: string;
  mode?: "courier" | "pvz";
  onCourierSelect?: (address: { city: string; street: string; house: string }) => void;
}

function InnerMap({ points, selectedPointId, onSelect, mode, onCourierSelect, setIsGeocoding }: any) {
  const mapRef = useRef<any>(null);
  const ymaps = useYMaps(['geocode']);
  const [courierLocation, setCourierLocation] = useState<number[] | null>(null);

  const center = points[0]
      ? [points[0].lat, points[0].lng]
      : [55.7887, 49.1221];

  useEffect(() => {
    if (mode === "pvz" && selectedPointId && mapRef.current) {
      const selected = points.find((p: any) => p.id === selectedPointId);
      if (selected) {
        mapRef.current.panTo([selected.lat, selected.lng], {
          duration: 400,
          flying: true
        });
      }
    }
  }, [selectedPointId, points, mode]);

  const handleMapClick = async (e: any) => {
    if (mode !== "courier") return;
    const coords = e.get("coords");
    setCourierLocation(coords);

    if (ymaps && ymaps.geocode) {
      setIsGeocoding(true);
      try {
         const res = await ymaps.geocode(coords);
         const firstGeoObject = res.geoObjects.get(0) as any;
         if (firstGeoObject && onCourierSelect) {
            let city = "";
            let street = "";
            let house = "";

            // Safely get Address.Components
            let components: any[] = [];
            try {
              components = firstGeoObject.properties.get('metaDataProperty.GeocoderMetaData.Address.Components') 
                           || firstGeoObject.properties.get('metaDataProperty')?.GeocoderMetaData?.Address?.Components 
                           || [];
            } catch (e) {
               console.warn(e);
            }
            
            components.forEach((comp: any) => {
               if (comp.kind === 'locality' || comp.kind === 'area' || comp.kind === 'province') {
                   // Prefer locality over province
                   if (!city || comp.kind === 'locality') city = comp.name;
               }
               if (comp.kind === 'street') street = comp.name;
               if (comp.kind === 'house') house = comp.name;
            });

            // Yandex often puts street in different places or local parts
            if (!city && typeof firstGeoObject.getLocalities === 'function') {
                city = firstGeoObject.getLocalities().join(', ') || firstGeoObject.getAdministrativeAreas().join(', ') || '';
            }
            if (!street && typeof firstGeoObject.getThoroughfare === 'function') {
                street = firstGeoObject.getThoroughfare() || '';
            }
            if (!house && typeof firstGeoObject.getPremiseNumber === 'function') {
                house = firstGeoObject.getPremiseNumber() || '';
            }

            // Absolute fallback to getAddressLine if everything fails
            if (!city && !street) {
                const fullAddress = typeof firstGeoObject.getAddressLine === 'function' ? firstGeoObject.getAddressLine() : '';
                city = fullAddress; // Dump everything in city to avoid empty form
            }
            
            onCourierSelect({ city, street, house });
         }
      } catch (err) {
         console.error("Yandex Geocoding error:", err);
      } finally {
         setIsGeocoding(false);
      }
    }
  };

  return (
    <YandexMap
      defaultState={{ center, zoom: 12 }}
      instanceRef={mapRef}
      onClick={handleMapClick}
      width="100%"
      height="100%"
      options={{ suppressMapOpenBlock: true }}
    >
      {mode === "pvz" && points.map((point: any) => {
        const isSelected = point.id === selectedPointId;
        return (
          <Placemark
            key={point.id}
            geometry={[point.lat, point.lng]}
            options={{
              preset: isSelected ? "islands#violetDotIcon" : "islands#blueDotIcon"
            }}
            properties={{
              balloonContentHeader: point.name,
              balloonContentBody: `<div>${point.addressText}</div><div style="color: gray; font-size: 12px; margin-top: 4px;">⏰ ${point.hours}</div>`,
            }}
            onClick={() => onSelect(point)}
          />
        )
      })}

      {mode === "courier" && courierLocation && (
        <Placemark
          geometry={courierLocation}
          options={{ preset: "islands#redDotIcon" }}
        />
      )}
    </YandexMap>
  );
}

export default function PickupMap(props: PickupMapProps) {
  const [isGeocoding, setIsGeocoding] = useState(false);
  const { height = "360px" } = props;

  return (
    <div className="relative w-full rounded-xl overflow-hidden border border-ggg-gray-100 dark:border-zinc-700" style={{ height }}>
      {isGeocoding && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[400] bg-white dark:bg-zinc-800 text-ggg-purple font-medium px-4 py-2 rounded-full shadow-lg text-sm flex items-center gap-2">
           <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-ggg-purple" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
           </svg>
           Определяем адрес...
        </div>
      )}
      {/* We load 'package.full' so geocode is available */}
      <YMaps query={{ apikey: import.meta.env.VITE_YANDEX_MAP_API_KEY || '', load: 'package.full' }}>
         <InnerMap {...props} setIsGeocoding={setIsGeocoding} />
      </YMaps>
    </div>
  );
}

