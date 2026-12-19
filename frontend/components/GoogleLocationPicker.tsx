"use client";

import { useEffect, useRef, useState } from "react";
import { Search, MapPin, Navigation } from "lucide-react";
import { NearbyPlace } from "@/lib/api";

interface GoogleLocationPickerProps {
  lat: number;
  lng: number;
  label: string;
  onChange: (coords: { lat: number; lng: number; label: string }) => void;
  markers?: NearbyPlace[];
}

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    google?: any;
  }
}

const API_KEY = process.env.NEXT_PUBLIC_GOOGLE_GEOCODING_API || "";

export function GoogleLocationPicker({
  lat,
  lng,
  label,
  onChange,
  markers = [],
}: GoogleLocationPickerProps) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapInstance = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pinInstance = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const placeMarkers = useRef<any[]>([]);

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");

  async function reverseGeocode(nLat: number, nLng: number) {
    if (!API_KEY) return `${nLat.toFixed(4)}, ${nLng.toFixed(4)}`;
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${nLat},${nLng}&key=${API_KEY}`
      );
      const data = await res.json();
      if (data.status === "OK" && data.results?.[0]?.formatted_address) {
        return data.results[0].formatted_address as string;
      }
    } catch {
      // ignore
    }
    return `${nLat.toFixed(4)}, ${nLng.toFixed(4)}`;
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim() || !API_KEY) return;
    setSearching(true);
    setMapError("");
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
          query.trim() + ", India"
        )}&key=${API_KEY}`
      );
      const data = await res.json();
      if (data.status === "OK" && data.results?.[0]) {
        const loc = data.results[0].geometry.location;
        const formatted = data.results[0].formatted_address;
        onChange({ lat: loc.lat, lng: loc.lng, label: formatted });
      } else {
        setMapError("Location not found. Try a landmark or city name.");
      }
    } catch {
      setMapError("Search failed. Please check network.");
    } finally {
      setSearching(false);
    }
  }

  function handleGps() {
    if (!navigator.geolocation) {
      setMapError("GPS not supported in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nLat = Number(pos.coords.latitude.toFixed(6));
        const nLng = Number(pos.coords.longitude.toFixed(6));
        const addr = await reverseGeocode(nLat, nLng);
        onChange({ lat: nLat, lng: nLng, label: addr });
      },
      () => setMapError("GPS permission denied. Search or tap on the map.")
    );
  }

  // Load Google Maps script once
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.google?.maps) {
      setMapReady(true);
      return;
    }
    if (!API_KEY) {
      setMapError("Google Maps API key missing.");
      return;
    }
    const existing = document.getElementById("google-maps-sdk");
    if (existing) {
      existing.addEventListener("load", () => setMapReady(true));
      return;
    }
    const script = document.createElement("script");
    script.id = "google-maps-sdk";
    script.src = `https://maps.googleapis.com/maps/api/js?key=${API_KEY}`;
    script.async = true;
    script.defer = true;
    script.onload = () => setMapReady(true);
    script.onerror = () => setMapError("Failed to load Google Maps.");
    document.head.appendChild(script);
  }, []);

  // Initialize map
  useEffect(() => {
    if (!mapReady || !mapRef.current || !window.google?.maps) return;

    if (!mapInstance.current) {
      const map = new window.google.maps.Map(mapRef.current, {
        center: { lat, lng },
        zoom: 13,
        disableDefaultUI: true,
        zoomControl: true,
        gestureHandling: "greedy",
      });

      const marker = new window.google.maps.Marker({
        position: { lat, lng },
        map,
        draggable: true,
        title: "Incident / Hospital Location",
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      map.addListener("click", async (ev: any) => {
        const nLat = ev.latLng.lat();
        const nLng = ev.latLng.lng();
        const addr = await reverseGeocode(nLat, nLng);
        onChange({ lat: nLat, lng: nLng, label: addr });
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      marker.addListener("dragend", async (ev: any) => {
        const nLat = ev.latLng.lat();
        const nLng = ev.latLng.lng();
        const addr = await reverseGeocode(nLat, nLng);
        onChange({ lat: nLat, lng: nLng, label: addr });
      });

      mapInstance.current = map;
      pinInstance.current = marker;
    } else {
      mapInstance.current.panTo({ lat, lng });
      pinInstance.current?.setPosition({ lat, lng });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, lat, lng]);

  // Render nearby garages/hospitals markers
  useEffect(() => {
    if (!mapInstance.current || !window.google?.maps) return;
    placeMarkers.current.forEach((m) => m.setMap(null));
    placeMarkers.current = [];

    markers.forEach((place, idx) => {
      const m = new window.google.maps.Marker({
        position: { lat: place.lat, lng: place.lng },
        map: mapInstance.current,
        label: `${idx + 1}`,
        title: `${place.name} (${place.distance_km} km)`,
      });
      placeMarkers.current.push(m);
    });
  }, [markers, mapReady]);

  return (
    <div className="space-y-3">
      {/* Search + GPS Bar */}
      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search area, street, or city (e.g. Connaught Place)"
            className="w-full pl-10 pr-3 py-2.5 rounded-full border border-[#E2E8F0] bg-[#F5F6F8] focus:bg-white focus:border-[#004299] text-sm text-[#0F172A] outline-none transition"
          />
        </div>
        <button
          type="submit"
          disabled={searching}
          className="px-4 py-2.5 rounded-full bg-[#004299] hover:bg-[#002E6E] text-white text-xs sm:text-sm font-semibold transition shrink-0"
        >
          {searching ? "..." : "Search"}
        </button>
        <button
          type="button"
          onClick={handleGps}
          className="p-2.5 rounded-full bg-[#EBF8FE] text-[#004299] hover:bg-[#00BAF2] hover:text-white transition shrink-0"
          title="Use my GPS location"
        >
          <Navigation className="w-4 h-4" />
        </button>
      </form>

      {mapError && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          {mapError}
        </p>
      )}

      {/* Interactive Google Map */}
      <div className="relative rounded-2xl overflow-hidden border border-[#E2E8F0] bg-[#EBF8FE]">
        <div ref={mapRef} className="w-full h-64 sm:h-80" />
        {!mapReady && (
          <div className="absolute inset-0 flex items-center justify-center text-xs font-medium text-[#004299]">
            Loading Google Map...
          </div>
        )}
      </div>

      {/* Selected Pin Pill */}
      <div className="flex items-start gap-2 rounded-xl bg-[#F5F6F8] border border-[#E2E8F0] px-3.5 py-2.5 text-xs">
        <MapPin className="w-4 h-4 text-[#004299] shrink-0 mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-[#0F172A] truncate">{label}</p>
          <p className="font-mono text-[11px] text-[#64748B]">
            {lat.toFixed(5)}, {lng.toFixed(5)} • Tap anywhere on map or drag pin
          </p>
        </div>
      </div>
    </div>
  );
}
