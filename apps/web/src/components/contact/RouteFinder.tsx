"use client";

import React, { useState } from "react";
import { ExternalLink, Loader2, LocateFixed, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  CAMPUSES,
  mapDirectionsUrl,
  mapEmbedUrl,
  TRAVEL_MODES,
  type Route,
  type TravelMode,
} from "@/lib/contact";

/** Map of a campus with a search for the way to it from an address or the current position. */
export function RouteFinder() {
  const [campusIndex, setCampusIndex] = useState(0);
  const [origin, setOrigin] = useState("");
  const [mode, setMode] = useState<TravelMode>("driving");
  /** Start of the route on the map; null shows the campus only. */
  const [searched, setSearched] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const campus = CAMPUSES[campusIndex];
  const route: Route | undefined = searched ? { origin: searched, mode } : undefined;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const address = origin.trim();
    setError(address ? null : "Vui lòng nhập địa chỉ xuất phát.");
    if (address) setSearched(address);
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setError("Trình duyệt không hỗ trợ định vị. Bạn hãy nhập địa chỉ.");
      return;
    }
    setIsLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const position = `${coords.latitude.toFixed(6)},${coords.longitude.toFixed(6)}`;
        setOrigin(position);
        setSearched(position);
        setIsLocating(false);
      },
      () => {
        setError("Không lấy được vị trí. Hãy cho phép truy cập vị trí hoặc nhập địa chỉ.");
        setIsLocating(false);
      },
      { timeout: 10_000 }
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <form onSubmit={handleSearch} noValidate className="p-5 sm:p-6 space-y-5">
        <div className="space-y-1.5">
          <Label htmlFor="route-origin" className="text-sm font-semibold text-school-navy dark:text-slate-200">
            Điểm xuất phát
          </Label>
          <Input
            id="route-origin"
            value={origin}
            onChange={(e) => {
              setOrigin(e.target.value);
              setError(null);
            }}
            maxLength={200}
            placeholder="VD: Bến xe Mỹ Đình, Hà Nội"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "route-error" : undefined}
            className="h-11 text-sm"
          />
          {error && (
            <p id="route-error" role="alert" className="text-xs text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={locate}
            disabled={isLocating}
            className="inline-flex items-center gap-1.5 py-1 text-sm font-medium text-school-navy dark:text-amber-400 hover:underline disabled:opacity-60"
          >
            {isLocating ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
            {isLocating ? "Đang định vị..." : "Dùng vị trí hiện tại"}
          </button>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="route-campus" className="text-sm font-semibold text-school-navy dark:text-slate-200">
            Điểm đến
          </Label>
          <select
            id="route-campus"
            value={campusIndex}
            onChange={(e) => setCampusIndex(Number(e.target.value))}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {CAMPUSES.map((item, index) => (
              <option key={item.label} value={index}>
                {item.label} - {item.address}
              </option>
            ))}
          </select>
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{campus.address}</p>
        </div>

        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-school-navy dark:text-slate-200">Phương tiện</legend>
          <div className="flex flex-wrap gap-2">
            {TRAVEL_MODES.map(({ id, label }) => (
              <label
                key={id}
                className={cn(
                  "cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-ring",
                  mode === id
                    ? "border-school-navy bg-school-navy text-white dark:border-amber-400 dark:bg-amber-400 dark:text-amber-950"
                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400"
                )}
              >
                <input
                  type="radio"
                  name="route-mode"
                  value={id}
                  checked={mode === id}
                  onChange={() => setMode(id)}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="space-y-2">
          <Button
            type="submit"
            className="h-11 w-full gap-2 bg-school-navy text-white hover:bg-school-navy/90 dark:bg-amber-400 dark:text-amber-950 dark:hover:bg-amber-300"
          >
            <Navigation className="h-4 w-4" />
            Tìm đường
          </Button>
          <a
            href={mapDirectionsUrl(campus, route)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-11 items-center justify-center gap-2 rounded-md border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ExternalLink className="h-4 w-4" />
            Mở trong Google Maps
          </a>
        </div>
      </form>

      <iframe
        key={mapEmbedUrl(campus, route)}
        src={mapEmbedUrl(campus, route)}
        title={route ? `Đường đi tới ${campus.label}` : `Bản đồ ${campus.label}`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
        className="h-[420px] w-full border-0 bg-slate-100 dark:bg-slate-800 lg:h-full lg:min-h-[520px]"
      />
    </div>
  );
}
