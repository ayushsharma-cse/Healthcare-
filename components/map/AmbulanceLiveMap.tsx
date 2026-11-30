"use client";

import React, { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface AmbulanceLiveMapProps {
  pickupLocation: { lat: number; lng: number; address?: string };
  ambulanceLocation?: { lat: number; lng: number; driverName?: string; plate?: string } | null;
  hospitalLocation?: { lat: number; lng: number; name?: string } | null;
}

// Controller component to auto-fit map view to include both pickup and ambulance
function MapBoundsController({
  pickup,
  ambulance,
}: {
  pickup: { lat: number; lng: number };
  ambulance?: { lat: number; lng: number } | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;

    if (ambulance && ambulance.lat && ambulance.lng) {
      const bounds = L.latLngBounds([
        [pickup.lat, pickup.lng],
        [ambulance.lat, ambulance.lng],
      ]);
      map.fitBounds(bounds, { padding: [60, 60], maxZoom: 16 });
    } else {
      map.setView([pickup.lat, pickup.lng], 15);
    }
  }, [map, pickup.lat, pickup.lng, ambulance?.lat, ambulance?.lng]);

  return null;
}

// Custom Leaflet Icons using L.divIcon
const createPatientPin = () =>
  L.divIcon({
    className: "custom-patient-pin",
    html: `
      <div style="position: relative; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center;">
        <span style="position: absolute; width: 32px; height: 32px; border-radius: 50%; background: rgba(239, 68, 68, 0.4); animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></span>
        <div style="position: relative; width: 22px; height: 22px; border-radius: 50%; background: #dc2626; border: 3px solid #ffffff; box-shadow: 0 4px 8px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; color: white;">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path>
            <circle cx="12" cy="7" r="4"></circle>
          </svg>
        </div>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });

const createAmbulanceIcon = () =>
  L.divIcon({
    className: "custom-ambulance-pin",
    html: `
      <div style="position: relative; width: 38px; height: 38px; display: flex; align-items: center; justify-content: center;">
        <span style="position: absolute; width: 38px; height: 38px; border-radius: 50%; background: rgba(16, 185, 129, 0.35); animation: ping 2s cubic-bezier(0, 0, 0.2, 1) infinite;"></span>
        <div style="position: relative; width: 30px; height: 30px; border-radius: 10px; background: #059669; border: 2.5px solid #ffffff; box-shadow: 0 4px 10px rgba(0,0,0,0.35); display: flex; align-items: center; justify-content: center; color: white;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M10 10H6"></path>
            <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"></path>
            <path d="M19 18h2a1 1 0 0 0 1-1v-3.28a1 1 0 0 0-.684-.948l-1.923-.641a1 1 0 0 1-.578-.502l-1.539-2.564A1 1 0 0 0 16.42 9H14"></path>
            <circle cx="17" cy="18" r="2"></circle>
            <circle cx="7" cy="18" r="2"></circle>
          </svg>
        </div>
      </div>
    `,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
  });

const createHospitalIcon = () =>
  L.divIcon({
    className: "custom-hospital-pin",
    html: `
      <div style="position: relative; width: 30px; height: 30px; border-radius: 8px; background: #2563eb; border: 2.5px solid #ffffff; box-shadow: 0 4px 8px rgba(0,0,0,0.25); display: flex; align-items: center; justify-content: center; color: white;">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 6v12M6 12h12"/>
        </svg>
      </div>
    `,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });

export default function AmbulanceLiveMap({
  pickupLocation,
  ambulanceLocation,
  hospitalLocation,
}: AmbulanceLiveMapProps) {
  const center: [number, number] = [pickupLocation.lat, pickupLocation.lng];

  // Route path polyline points
  const polylinePositions: [number, number][] = [];
  if (ambulanceLocation && ambulanceLocation.lat && ambulanceLocation.lng) {
    polylinePositions.push([ambulanceLocation.lat, ambulanceLocation.lng]);
    polylinePositions.push([pickupLocation.lat, pickupLocation.lng]);
    if (hospitalLocation && hospitalLocation.lat && hospitalLocation.lng) {
      polylinePositions.push([hospitalLocation.lat, hospitalLocation.lng]);
    }
  }

  return (
    <div className="relative w-full h-[400px] sm:h-[480px] rounded-3xl overflow-hidden border border-slate-200 shadow-inner">
      <MapContainer
        center={center}
        zoom={14}
        scrollWheelZoom={true}
        className="w-full h-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Map Controller for auto-fit */}
        <MapBoundsController pickup={pickupLocation} ambulance={ambulanceLocation} />

        {/* Route Line */}
        {polylinePositions.length >= 2 && (
          <Polyline
            positions={polylinePositions}
            pathOptions={{
              color: "#059669",
              weight: 4,
              dashArray: "8, 8",
              opacity: 0.8,
            }}
          />
        )}

        {/* 1. Patient Pickup Pin */}
        <Marker position={[pickupLocation.lat, pickupLocation.lng]} icon={createPatientPin()}>
          <Popup>
            <div className="text-xs p-1">
              <strong className="text-red-600 block mb-0.5">Patient Pickup Spot</strong>
              <p className="text-slate-600">{pickupLocation.address || "Emergency Location"}</p>
            </div>
          </Popup>
        </Marker>

        {/* 2. Ambulance Live Pin */}
        {ambulanceLocation && ambulanceLocation.lat && ambulanceLocation.lng && (
          <Marker
            position={[ambulanceLocation.lat, ambulanceLocation.lng]}
            icon={createAmbulanceIcon()}
          >
            <Popup>
              <div className="text-xs p-1">
                <strong className="text-emerald-700 block mb-0.5">Ambulance On Route</strong>
                <p className="font-semibold text-slate-800">
                  {ambulanceLocation.plate || "108 Emergency"}
                </p>
                <p className="text-slate-500">Driver: {ambulanceLocation.driverName || "Assigned"}</p>
              </div>
            </Popup>
          </Marker>
        )}

        {/* 3. Destination Hospital Pin */}
        {hospitalLocation && hospitalLocation.lat && hospitalLocation.lng && (
          <Marker
            position={[hospitalLocation.lat, hospitalLocation.lng]}
            icon={createHospitalIcon()}
          >
            <Popup>
              <div className="text-xs p-1">
                <strong className="text-blue-700 block mb-0.5">Destination Hospital</strong>
                <p className="font-semibold text-slate-800">{hospitalLocation.name || "Medical Center"}</p>
              </div>
            </Popup>
          </Marker>
        )}
      </MapContainer>
    </div>
  );
}
