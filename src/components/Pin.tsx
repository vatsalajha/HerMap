"use client";
import { MapView } from "./MapView";
export const Pin = ({ lat, lon, label }: { lat: number; lon: number; label: string }) => <div style={{ height: 280, borderRadius: 14, overflow: "hidden" }}><MapView at={{ lat, lon, zoom: 16 }} pin label={label} /></div>;
