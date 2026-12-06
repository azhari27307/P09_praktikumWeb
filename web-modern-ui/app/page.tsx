"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Search,
  MapPin,
  Wind,
  Droplets,
  Thermometer,
  Sun,
  Moon,
  Cloud,
  CloudSun,
  CloudMoon,
  CloudRain,
  CloudFog,
  CloudSnow,
  CloudLightning,
  RefreshCw,
  LocateFixed,
  Umbrella,
  ChevronDown,
  X,
} from "lucide-react";

import { AnimatedCard } from "@/components/aceternity/AnimatedCard";

/* ---------- Types ---------- */

type Place = {
  name: string;
  country?: string;
  latitude: number;
  longitude: number;
};

type WeatherData = {
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    weather_code: number;
    is_day: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: number[];
    weather_code: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    uv_index_max: number[];
  };
};

type Unit = "C" | "F";
type Fx = "rain" | "storm" | "snow" | "stars" | "none";

/* ---------- Helpers ---------- */

const weatherInfo = (code: number, isDay = 1) => {
  if (code === 0)
    return { label: "Cerah", Icon: isDay ? Sun : Moon, accent: isDay ? "#fbbf24" : "#a5b4fc" };
  if (code <= 2)
    return { label: "Cerah Berawan", Icon: isDay ? CloudSun : CloudMoon, accent: isDay ? "#fcd34d" : "#a5b4fc" };
  if (code === 3) return { label: "Berawan", Icon: Cloud, accent: "#7dd3fc" };
  if (code <= 48) return { label: "Berkabut", Icon: CloudFog, accent: "#94a3b8" };
  if (code <= 67) return { label: "Hujan", Icon: CloudRain, accent: "#60a5fa" };
  if (code <= 77) return { label: "Salju", Icon: CloudSnow, accent: "#bae6fd" };
  if (code <= 82) return { label: "Hujan", Icon: CloudRain, accent: "#60a5fa" };
  if (code <= 86) return { label: "Hujan Es", Icon: CloudSnow, accent: "#bae6fd" };
  if (code <= 99) return { label: "Badai Petir", Icon: CloudLightning, accent: "#a78bfa" };
  return { label: "Tidak diketahui", Icon: Cloud, accent: "#7dd3fc" };
};

const fxFor = (code: number, isDay: number): Fx => {
  if (code >= 95) return "storm";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code <= 2 && !isDay) return "stars";
  return "none";
};

const formatDay = (date: string) =>
  new Date(date + "T12:00:00").toLocaleDateString("id-ID", { weekday: "long" });

const formatHour = (date: string) =>
  new Date(date).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

const stagger = (i: number) => ({ "--i": i } as React.CSSProperties);

const RECENT_KEY = "weathernow:recent";
const UNIT_KEY = "weathernow:unit";
const DEFAULT_PLACE: Place = {
  name: "Bandung",
  country: "Indonesia",
  latitude: -6.9175,
  longitude: 107.6191,
};

/* ---------- Small building blocks ---------- */

/** Animates a number from its previous value to the new one. */
function useCountUp(target: number, duration = 800) {
  const [value, setValue] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      from.current = target;
      setValue(target);
      return;
    }
    const start = performance.now();
    const begin = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = begin + (target - begin) * eased;
      from.current = next;
      setValue(next);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return Math.round(value);
}

/** Card with a spotlight that follows the cursor and optional 3D tilt. */
function Card({
  children,
  className = "",
  tilt = 0,
}: {
  children: React.ReactNode;
  className?: string;
  tilt?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    el.style.setProperty("--mx", `${x}px`);
    el.style.setProperty("--my", `${y}px`);
    if (tilt && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.transform = `perspective(1100px) rotateX(${(0.5 - y / r.height) * tilt}deg) rotateY(${
        (x / r.width - 0.5) * tilt
      }deg) scale(1.01)`;
    }
  };

  const onLeave = () => {
    if (ref.current) ref.current.style.transform = "";
  };

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className={`group relative transition-[transform,border-color] duration-300 ease-out hover:border-white/20 ${className}`}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(420px circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,.09), transparent 45%)",
        }}
      />
      {children}
    </div>
  );
}

/** Falling rain / snow / twinkling stars behind the page. Deterministic, so no hydration mismatch. */
function Particles({ kind }: { kind: Fx }) {
  if (kind === "none") return null;

  const count = kind === "stars" ? 46 : kind === "snow" ? 34 : 44;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {kind === "storm" && <div className="fx-flash absolute inset-0 bg-white" />}
      {Array.from({ length: count }, (_, i) => {
        if (kind === "stars") {
          const size = 1 + (i % 3);
          return (
            <span
              key={i}
              className="fx-twinkle absolute rounded-full bg-white"
              style={{
                left: `${(i * 47) % 100}%`,
                top: `${(i * 29) % 70}%`,
                width: size,
                height: size,
                animationDelay: `${-((i * 0.41) % 4)}s`,
                animationDuration: `${2.5 + (i % 4)}s`,
              }}
            />
          );
        }
        if (kind === "snow") {
          const size = 3 + (i % 4);
          return (
            <span
              key={i}
              className="fx-snow absolute rounded-full bg-white/80"
              style={{
                left: `${(i * 37) % 100}%`,
                width: size,
                height: size,
                animationDelay: `${-((i * 0.9) % 9)}s`,
                animationDuration: `${7 + (i % 5)}s`,
              }}
            />
          );
        }
        return (
          <span
            key={i}
            className="fx-drop absolute w-px"
            style={{
              left: `${(i * 53) % 100}%`,
              height: 14 + (i % 4) * 5,
              animationDelay: `${-((i * 0.37) % 2)}s`,
              animationDuration: `${0.7 + (i % 5) * 0.12}s`,
            }}
          />
        );
      })}
    </div>
  );
}

/* ---------- Page ---------- */

export default function HomePage() {
  const [place, setPlace] = useState<Place>(DEFAULT_PLACE);
  const [search, setSearch] = useState("");
  const [suggestions, setSuggestions] = useState<Place[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [unit, setUnit] = useState<Unit>("C");
  const [recent, setRecent] = useState<Place[]>([]);
  const [selectedHour, setSelectedHour] = useState(0);
  const [openDay, setOpenDay] = useState<number | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const requestId = useRef(0);

  const toUnit = (c: number) => Math.round(unit === "F" ? (c * 9) / 5 + 32 : c);

  const tempTarget = weather ? toUnit(weather.current.temperature_2m) : 0;
  const animatedTemp = useCountUp(tempTarget);

  /* Restore preferences */
  useEffect(() => {
    try {
      const savedUnit = localStorage.getItem(UNIT_KEY);
      if (savedUnit === "C" || savedUnit === "F") setUnit(savedUnit);
      const savedRecent = localStorage.getItem(RECENT_KEY);
      if (savedRecent) setRecent(JSON.parse(savedRecent));
    } catch {
      /* ignore storage errors */
    }
  }, []);

  function changeUnit(next: Unit) {
    setUnit(next);
    try {
      localStorage.setItem(UNIT_KEY, next);
    } catch {
      /* ignore */
    }
  }

  function rememberPlace(p: Place) {
    setRecent((prev) => {
      const next = [p, ...prev.filter((r) => !(r.name === p.name && r.country === p.country))].slice(0, 5);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  const loadWeather = useCallback(async (target: Place, remember = true) => {
    const id = ++requestId.current;
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        latitude: String(target.latitude),
        longitude: String(target.longitude),
        current:
          "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day",
        hourly: "temperature_2m,precipitation_probability,weather_code",
        daily:
          "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max",
        timezone: "auto",
        forecast_days: "7",
      });

      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
      if (!response.ok) throw new Error("Gagal mengambil data cuaca.");

      const data: WeatherData = await response.json();
      if (id !== requestId.current) return;

      setWeather(data);
      setPlace(target);
      setSelectedHour(0);
      setOpenDay(null);
      setUpdatedAt(new Date());
      if (remember) rememberPlace(target);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWeather(DEFAULT_PLACE, false);
  }, [loadWeather]);

  /* Live city suggestions while typing */
  useEffect(() => {
    const query = search.trim();
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=id&format=json`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        setSuggestions(
          (data.results ?? []).map((r: any) => ({
            name: r.name,
            country: r.country,
            latitude: r.latitude,
            longitude: r.longitude,
          }))
        );
      } catch {
        /* aborted or offline */
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search]);

  function pickPlace(p: Place) {
    setSearch("");
    setSuggestions([]);
    setShowSuggestions(false);
    loadWeather(p);
  }

  async function handleSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const query = search.trim();
    if (!query) return;

    if (suggestions[0]) {
      pickPlace(suggestions[0]);
      return;
    }

    setError("Kota tidak ditemukan. Coba nama kota lain.");
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError("Browser tidak mendukung deteksi lokasi.");
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        loadWeather({
          name: "Lokasi saya",
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        }),
      () => {
        setLoading(false);
        setError("Izin lokasi ditolak. Aktifkan izin lokasi di browser.");
      }
    );
  }

  /* Page-wide cursor glow (CSS variables, no re-render) */
  function handlePageMove(e: React.MouseEvent<HTMLElement>) {
    e.currentTarget.style.setProperty("--px", `${e.clientX}px`);
    e.currentTarget.style.setProperty("--py", `${e.clientY}px`);
  }

  /* ---------- Derived data ---------- */

  const current = weather?.current;
  const condition = current ? weatherInfo(current.weather_code, current.is_day) : null;
  const MainIcon = condition?.Icon ?? CloudSun;
  const accent = condition?.accent ?? "#7dd3fc";
  const fx = current ? fxFor(current.weather_code, current.is_day) : "none";
  const animKey = updatedAt?.getTime() ?? 0;
  const spinIcon = current?.weather_code === 0 && current.is_day === 1;

  // 24 hours starting from the current hour
  let hours: { time: string; temp: number; rain: number; code: number }[] = [];
  if (weather && current) {
    const start = Math.max(0, weather.hourly.time.findIndex((t) => t >= current.time.slice(0, 13)));
    hours = weather.hourly.time.slice(start, start + 24).map((time, i) => ({
      time,
      temp: weather.hourly.temperature_2m[start + i],
      rain: weather.hourly.precipitation_probability[start + i],
      code: weather.hourly.weather_code[start + i],
    }));
  }

  const weekMin = weather ? Math.min(...weather.daily.temperature_2m_min) : 0;
  const weekMax = weather ? Math.max(...weather.daily.temperature_2m_max) : 1;

  /* ---------- Hourly chart geometry ---------- */

  const W = 720;
  const H = 170;
  const PAD = { top: 34, bottom: 34, x: 24 };
  const temps = hours.map((h) => h.temp);
  const tMin = temps.length ? Math.min(...temps) : 0;
  const tMax = temps.length ? Math.max(...temps) : 1;
  const span = Math.max(tMax - tMin, 1);
  const px = (i: number) => PAD.x + (i * (W - PAD.x * 2)) / Math.max(hours.length - 1, 1);
  const py = (t: number) => PAD.top + (1 - (t - tMin) / span) * (H - PAD.top - PAD.bottom);
  const linePath = hours.map((h, i) => `${i === 0 ? "M" : "L"}${px(i)},${py(h.temp)}`).join(" ");
  const areaPath = hours.length
    ? `${linePath} L${px(hours.length - 1)},${H - PAD.bottom} L${px(0)},${H - PAD.bottom} Z`
    : "";

  function handleChartPointer(e: React.PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const idx = Math.round(((x - PAD.x) / (W - PAD.x * 2)) * (hours.length - 1));
    setSelectedHour(Math.min(Math.max(idx, 0), hours.length - 1));
  }

  function handleChartKey(e: React.KeyboardEvent<SVGSVGElement>) {
    if (e.key === "ArrowRight") setSelectedHour((h) => Math.min(h + 1, hours.length - 1));
    if (e.key === "ArrowLeft") setSelectedHour((h) => Math.max(h - 1, 0));
  }

  const picked = hours[selectedHour];
  const PickedIcon = picked ? weatherInfo(picked.code, 1).Icon : Cloud;

  const stats = current
    ? [
        {
          Icon: Droplets,
          label: "Kelembapan",
          value: `${current.relative_humidity_2m}%`,
          meter: current.relative_humidity_2m / 100,
        },
        {
          Icon: Wind,
          label: "Kecepatan Angin",
          value: `${current.wind_speed_10m} km/jam`,
          meter: Math.min(current.wind_speed_10m / 60, 1),
        },
        {
          Icon: Thermometer,
          label: "Suhu Terasa",
          value: `${toUnit(current.apparent_temperature)}°${unit}`,
          meter: Math.min(Math.max((current.apparent_temperature + 10) / 55, 0), 1),
        },
      ]
    : [];

  /* ---------- Render ---------- */

  return (
    <main
      onMouseMove={handlePageMove}
      className="relative min-h-screen overflow-hidden bg-[#0a0f1c] px-4 py-6 text-slate-200 md:px-10"
    >
      <style>{`
        @keyframes rise { from { opacity: 0; transform: translateY(20px) } to { opacity: 1; transform: none } }
        @keyframes floaty { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-12px) } }
        @keyframes spinSlow { to { transform: rotate(360deg) } }
        @keyframes drop { to { transform: translateY(115vh) } }
        @keyframes snow { 0% { transform: translate(0,-6vh) } 50% { transform: translate(26px,50vh) } 100% { transform: translate(-12px,110vh) } }
        @keyframes twinkle { 0%,100% { opacity: .12 } 50% { opacity: .9 } }
        @keyframes flash { 0%,88%,100% { opacity: 0 } 89% { opacity: .22 } 90% { opacity: 0 } 92% { opacity: .14 } 94% { opacity: 0 } }
        @keyframes draw { from { stroke-dashoffset: 1 } to { stroke-dashoffset: 0 } }
        @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes grow { from { transform: scaleX(0) } to { transform: scaleX(1) } }
        @keyframes growY { from { transform: scaleY(0) } to { transform: scaleY(1) } }
        @keyframes ring { from { transform: scale(1); opacity: .7 } to { transform: scale(3.2); opacity: 0 } }
        @keyframes pop { from { opacity: .4; transform: scale(.92) } to { opacity: 1; transform: none } }
        @keyframes wiggle { 0%,100% { transform: rotate(0) } 25% { transform: rotate(-14deg) } 75% { transform: rotate(14deg) } }
        @keyframes shimmer { to { background-position: -200% 0 } }

        .rise { animation: rise .7s cubic-bezier(.2,.7,.2,1) backwards; animation-delay: calc(var(--i,0) * 80ms) }
        .floaty { animation: floaty 5s ease-in-out infinite }
        .spin-slow { animation: spinSlow 40s linear infinite }
        .fx-drop { top: -8vh; background: linear-gradient(transparent, rgba(147,197,253,.65)); animation: drop linear infinite }
        .fx-snow { top: -6vh; animation: snow linear infinite }
        .fx-twinkle { animation: twinkle ease-in-out infinite }
        .fx-flash { animation: flash 7s infinite; opacity: 0 }
        .draw { stroke-dasharray: 1; animation: draw 1.4s ease-out .2s backwards }
        .fade-in { animation: fadeIn 1s ease .5s backwards }
        .grow { transform-origin: left; animation: grow .9s cubic-bezier(.2,.7,.2,1) backwards; animation-delay: calc(var(--i,0) * 70ms + .35s) }
        .grow-y { transform-box: fill-box; transform-origin: bottom; animation: growY .6s ease-out backwards; animation-delay: calc(var(--i,0) * 25ms + .5s) }
        .ring { transform-box: fill-box; transform-origin: center; animation: ring 1.6s ease-out infinite }
        .pop { animation: pop .25s ease-out }
        .shimmer { background: linear-gradient(90deg, rgba(255,255,255,.04) 25%, rgba(255,255,255,.12) 50%, rgba(255,255,255,.04) 75%); background-size: 200% 100%; animation: shimmer 1.4s linear infinite }

        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after { animation: none !important; transition: none !important }
        }
      `}</style>

      {/* Weather particles */}
      <Particles key={fx} kind={fx} />

      {/* Ambient glow follows the current weather */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full opacity-25 blur-[120px] transition-colors duration-700"
        style={{ backgroundColor: accent }}
      />

      {/* Cursor glow */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "radial-gradient(360px circle at var(--px,50%) var(--py,20%), rgba(255,255,255,.06), transparent 60%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-6xl">
        {/* Navbar */}
        <header className="rise mb-8 flex flex-wrap items-center justify-between gap-4" style={stagger(0)}>
          <div className="group flex items-center gap-3">
            <div
              className="rounded-xl border border-white/10 bg-white/5 p-2 transition-all duration-300 group-hover:rotate-12 group-hover:scale-110"
              style={{ color: accent }}
            >
              <CloudSun size={25} />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-white">WeatherNow</h1>
              <p className="text-xs text-slate-400">Your daily weather companion</p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Satuan suhu"
            className="relative flex rounded-xl border border-white/10 bg-white/5 p-1 text-sm font-semibold"
          >
            {/* sliding pill */}
            <span
              aria-hidden
              className="absolute bottom-1 top-1 w-[calc(50%-4px)] rounded-lg bg-white transition-transform duration-300 ease-out"
              style={{ transform: unit === "C" ? "translateX(0)" : "translateX(100%)" }}
            />
            {(["C", "F"] as Unit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => changeUnit(u)}
                aria-pressed={unit === u}
                className={`relative z-10 rounded-lg px-4 py-1.5 transition-colors duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                  unit === u ? "text-slate-900" : "text-slate-400 hover:text-white"
                }`}
              >
                °{u}
              </button>
            ))}
          </div>
        </header>

        {/* Search */}
        <div className="rise relative z-20 mb-4" style={stagger(1)}>
          <form
            onSubmit={handleSearch}
            className="flex gap-2 rounded-2xl border border-white/10 bg-white/5 p-2 backdrop-blur transition-all duration-300 focus-within:border-white/30 focus-within:shadow-[0_0_0_5px_rgba(255,255,255,.05)] hover:border-white/20"
          >
            <Search className="ml-3 self-center text-slate-500" size={20} />

            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
              onKeyDown={(e) => e.key === "Escape" && setShowSuggestions(false)}
              placeholder="Cari nama kota..."
              aria-label="Cari nama kota"
              className="min-w-0 flex-1 bg-transparent px-2 py-3 text-sm text-white outline-none placeholder:text-slate-500"
            />

            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSuggestions([]);
                }}
                aria-label="Hapus pencarian"
                className="self-center rounded-lg p-2 text-slate-500 transition hover:rotate-90 hover:text-white"
              >
                <X size={16} />
              </button>
            )}

            <button
              type="button"
              onClick={useMyLocation}
              aria-label="Gunakan lokasi saya"
              title="Gunakan lokasi saya"
              className="group rounded-xl border border-white/10 px-3 text-slate-300 transition active:scale-95 hover:bg-white/10 hover:text-white"
            >
              <LocateFixed size={18} className="transition-transform duration-500 group-hover:rotate-180" />
            </button>

            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition active:scale-95 hover:-translate-y-0.5 hover:bg-slate-200 hover:shadow-lg hover:shadow-white/10 disabled:opacity-50"
            >
              Cari
            </button>
          </form>

          {showSuggestions && suggestions.length > 0 && (
            <ul className="pop absolute mt-2 w-full overflow-hidden rounded-2xl border border-white/10 bg-[#121a2e] shadow-2xl">
              {suggestions.map((s, i) => (
                <li key={`${s.latitude}-${s.longitude}-${i}`} className="rise" style={stagger(i * 0.5)}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickPlace(s)}
                    className="group flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition-all hover:bg-white/10 hover:pl-6"
                  >
                    <MapPin size={16} className="text-slate-500 transition group-hover:text-white" />
                    <span className="font-medium text-white">{s.name}</span>
                    <span className="text-slate-500">{s.country}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recent cities */}
        {recent.length > 0 && (
          <div className="mb-8 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-xs text-slate-500">Terakhir dilihat</span>
            {recent.map((r, i) => {
              const active = r.name === place.name && r.country === place.country;
              return (
                <button
                  key={`${r.name}-${r.country}`}
                  type="button"
                  onClick={() => loadWeather(r)}
                  style={stagger(i + 2)}
                  className={`rise rounded-full border px-3 py-1 transition-all duration-200 active:scale-95 hover:-translate-y-0.5 hover:scale-105 ${
                    active
                      ? "border-white/40 bg-white/15 text-white"
                      : "border-white/10 text-slate-400 hover:border-white/30 hover:text-white"
                  }`}
                >
                  {r.name}
                </button>
              );
            })}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="pop mb-6 flex items-center justify-between gap-4 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"
          >
            <span>{error}</span>
            <button type="button" onClick={() => setError("")} aria-label="Tutup pesan" className="transition hover:rotate-90">
              <X size={16} />
            </button>
          </div>
        )}

        {loading && !weather ? (
          <div className="space-y-6" aria-busy="true">
            <div className="shimmer h-80 rounded-[30px] border border-white/10" />
            <div className="shimmer h-56 rounded-3xl border border-white/10" />
            <div className="shimmer h-72 rounded-3xl border border-white/10" />
          </div>
        ) : weather && current && condition ? (
          <div key={animKey} className={`space-y-6 transition-opacity ${loading ? "opacity-60" : "opacity-100"}`}>
            {/* Main Weather Card */}
            <div className="rise" style={stagger(2)}>
              <AnimatedCard>
                <Card
                  tilt={5}
                  className="overflow-hidden rounded-[30px] border border-white/10 bg-[#101729] p-7 shadow-2xl md:p-10"
                >
                  <div
                    aria-hidden
                    className="absolute -right-20 -top-24 h-80 w-80 rounded-full opacity-30 blur-3xl transition-colors duration-700"
                    style={{ backgroundColor: accent }}
                  />

                  <div className="relative z-10 flex flex-col justify-between gap-8 md:flex-row md:items-center">
                    <div>
                      <div className="mb-5 flex items-center gap-2 text-sm text-slate-400">
                        <MapPin size={17} />
                        {place.name}
                        {place.country ? `, ${place.country}` : ""}
                      </div>

                      <p className="text-sm text-slate-400">Cuaca saat ini</p>

                      <h2 className="mt-2 text-7xl font-bold tabular-nums tracking-tight text-white">
                        {animatedTemp}°
                      </h2>

                      <p className="mt-3 text-xl font-semibold" style={{ color: accent }}>
                        {condition.label}
                      </p>

                      <p className="mt-2 text-sm text-slate-400">
                        Terasa seperti {toUnit(current.apparent_temperature)}°{unit}
                      </p>
                    </div>

                    <div className="cursor-pointer self-center transition-transform duration-500 ease-out hover:scale-110 hover:-rotate-6">
                      <div className={spinIcon ? "spin-slow" : "floaty"}>
                        <MainIcon
                          size={150}
                          strokeWidth={1.2}
                          style={{ color: accent, filter: `drop-shadow(0 0 28px ${accent}66)` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="relative z-10 mt-10 flex flex-wrap items-end justify-between gap-6 border-t border-white/10 pt-6 text-sm">
                    <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
                      {stats.map(({ Icon, label, value, meter }, i) => (
                        <div
                          key={label}
                          className="group cursor-default rounded-2xl p-3 transition-all duration-300 hover:-translate-y-1 hover:bg-white/5"
                        >
                          <div className="flex items-center gap-3">
                            <Icon
                              size={22}
                              className="text-slate-400 transition-all duration-300 group-hover:scale-125 group-hover:text-white group-hover:animate-[wiggle_0.5s_ease-in-out]"
                              style={{ transitionProperty: "color, transform" }}
                            />
                            <div>
                              <p className="text-slate-400">{label}</p>
                              <p className="font-bold text-white">{value}</p>
                            </div>
                          </div>
                          <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="grow h-full rounded-full"
                              style={{
                                ...stagger(i),
                                width: `${Math.round(meter * 100)}%`,
                                backgroundColor: accent,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => loadWeather(place, false)}
                      disabled={loading}
                      className="group flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-slate-300 transition active:scale-95 hover:bg-white/10 hover:text-white disabled:opacity-50"
                    >
                      <RefreshCw
                        size={15}
                        className={loading ? "animate-spin" : "transition-transform duration-500 group-hover:rotate-180"}
                      />
                      {updatedAt
                        ? `Diperbarui ${updatedAt.toLocaleTimeString("id-ID", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}`
                        : "Perbarui"}
                    </button>
                  </div>
                </Card>
              </AnimatedCard>
            </div>

            {/* Hourly Forecast - interactive chart */}
            <div className="rise" style={stagger(3)}>
              <Card className="rounded-3xl border border-white/10 bg-white/5 p-6">
                <div className="relative mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-lg font-bold text-white">Prakiraan 24 Jam</h3>
                  {picked && (
                    <div
                      key={selectedHour}
                      className="pop flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm"
                    >
                      <PickedIcon size={20} style={{ color: accent }} />
                      <span className="text-slate-400">{formatHour(picked.time)}</span>
                      <span className="font-bold text-white">
                        {toUnit(picked.temp)}°{unit}
                      </span>
                      <span className="flex items-center gap-1 text-slate-400">
                        <Umbrella size={14} />
                        {picked.rain}%
                      </span>
                    </div>
                  )}
                </div>

                <div className="relative overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${W} ${H}`}
                    role="img"
                    tabIndex={0}
                    aria-label="Grafik suhu 24 jam ke depan. Gunakan tombol panah kiri dan kanan untuk memilih jam."
                    className="min-w-[560px] w-full cursor-crosshair touch-pan-y select-none rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                    onPointerMove={handleChartPointer}
                    onPointerDown={handleChartPointer}
                    onKeyDown={handleChartKey}
                  >
                    <defs>
                      <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={accent} stopOpacity="0.35" />
                        <stop offset="100%" stopColor={accent} stopOpacity="0" />
                      </linearGradient>
                    </defs>

                    <path className="fade-in" d={areaPath} fill="url(#areaFill)" />
                    <path
                      className="draw"
                      pathLength={1}
                      d={linePath}
                      fill="none"
                      stroke={accent}
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />

                    {/* Rain probability bars */}
                    {hours.map((h, i) => (
                      <rect
                        key={h.time}
                        className="grow-y"
                        style={{ ...stagger(i), transition: "opacity .2s" }}
                        x={px(i) - 3}
                        y={H - PAD.bottom + 4 - (h.rain / 100) * 18}
                        width="6"
                        height={Math.max((h.rain / 100) * 18, 1)}
                        rx="2"
                        fill="#60a5fa"
                        opacity={i === selectedHour ? 0.95 : 0.35}
                      />
                    ))}

                    {/* Hour labels every 4 hours */}
                    {hours.map((h, i) =>
                      i % 4 === 0 ? (
                        <text
                          key={`l-${h.time}`}
                          x={px(i)}
                          y={H - 4}
                          textAnchor="middle"
                          fontSize="11"
                          fill="#64748b"
                        >
                          {formatHour(h.time)}
                        </text>
                      ) : null
                    )}

                    {/* Selected point */}
                    {picked && (
                      <g style={{ transition: "transform .2s ease-out" }}>
                        <line
                          x1={px(selectedHour)}
                          x2={px(selectedHour)}
                          y1={PAD.top - 12}
                          y2={H - PAD.bottom}
                          stroke="#fff"
                          strokeOpacity="0.2"
                          strokeDasharray="3 4"
                        />
                        <circle
                          className="ring"
                          cx={px(selectedHour)}
                          cy={py(picked.temp)}
                          r="6"
                          fill={accent}
                        />
                        <circle
                          cx={px(selectedHour)}
                          cy={py(picked.temp)}
                          r="6"
                          fill="#0a0f1c"
                          stroke={accent}
                          strokeWidth="3"
                        />
                        <text
                          x={px(selectedHour)}
                          y={py(picked.temp) - 14}
                          textAnchor="middle"
                          fontSize="13"
                          fontWeight="700"
                          fill="#fff"
                        >
                          {toUnit(picked.temp)}°
                        </text>
                      </g>
                    )}
                  </svg>
                </div>

                <p className="mt-3 text-xs text-slate-500">
                  Geser, ketuk, atau pakai tombol panah untuk melihat detail tiap jam. Batang biru menunjukkan peluang hujan.
                </p>
              </Card>
            </div>

            {/* 7 Day Forecast */}
            <div className="rise" style={stagger(4)}>
              <Card className="rounded-3xl border border-white/10 bg-white/5 p-6">
                <h3 className="relative mb-4 text-lg font-bold text-white">Prakiraan 7 Hari</h3>

                <div className="relative space-y-1">
                  {weather.daily.time.map((date, index) => {
                    const info = weatherInfo(weather.daily.weather_code[index]);
                    const Icon = info.Icon;
                    const max = weather.daily.temperature_2m_max[index];
                    const min = weather.daily.temperature_2m_min[index];
                    const left = ((min - weekMin) / Math.max(weekMax - weekMin, 1)) * 100;
                    const width = ((max - min) / Math.max(weekMax - weekMin, 1)) * 100;
                    const isOpen = openDay === index;

                    return (
                      <div
                        key={date}
                        className={`rise rounded-xl transition-colors duration-300 hover:bg-white/5 ${isOpen ? "bg-white/5" : ""}`}
                        style={stagger(index * 0.6 + 5)}
                      >
                        <button
                          type="button"
                          onClick={() => setOpenDay(isOpen ? null : index)}
                          aria-expanded={isOpen}
                          className="group flex w-full items-center justify-between gap-3 rounded-xl p-3 text-left transition-transform duration-300 hover:translate-x-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                        >
                          <span className="w-24 text-sm font-medium text-white">
                            {index === 0 ? "Hari ini" : formatDay(date)}
                          </span>

                          <div className="flex flex-1 items-center gap-2">
                            <Icon
                              size={22}
                              style={{ color: info.accent }}
                              className="transition-transform duration-300 group-hover:scale-125 group-hover:animate-[wiggle_0.5s_ease-in-out]"
                            />
                            <span className="hidden text-xs text-slate-400 sm:inline">{info.label}</span>
                          </div>

                          <div className="flex items-center gap-3 text-sm">
                            <span className="w-8 text-right text-slate-400">{toUnit(min)}°</span>
                            <div className="relative hidden h-1.5 w-28 overflow-hidden rounded-full bg-white/10 sm:block">
                              <div
                                className="grow absolute h-full origin-left rounded-full transition-[filter] duration-300 group-hover:brightness-125"
                                style={{
                                  ...stagger(index),
                                  left: `${left}%`,
                                  width: `${Math.max(width, 6)}%`,
                                  backgroundColor: info.accent,
                                }}
                              />
                            </div>
                            <span className="w-8 font-bold text-white">{toUnit(max)}°</span>
                            <ChevronDown
                              size={16}
                              className={`text-slate-500 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
                            />
                          </div>
                        </button>

                        {/* Smooth accordion */}
                        <div
                          className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                            isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                          }`}
                        >
                          <div className="overflow-hidden">
                            <div
                              className={`mx-3 mb-3 grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-white/5 p-4 text-sm transition-all duration-300 sm:grid-cols-4 ${
                                isOpen ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
                              }`}
                            >
                              <div>
                                <p className="text-xs text-slate-500">Kondisi</p>
                                <p className="font-semibold text-white">{info.label}</p>
                              </div>
                              <div>
                                <p className="text-xs text-slate-500">Suhu</p>
                                <p className="font-semibold text-white">
                                  {toUnit(min)}° / {toUnit(max)}°{unit}
                                </p>
                              </div>
                              <div>
                                <p className="text-xs text-slate-500">Peluang hujan</p>
                                <p className="font-semibold text-white">
                                  {weather.daily.precipitation_probability_max[index]}%
                                </p>
                              </div>
                              <div>
                                <p className="text-xs text-slate-500">Indeks UV maks</p>
                                <p className="font-semibold text-white">
                                  {Math.round(weather.daily.uv_index_max[index])}
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>

            <footer className="py-6 text-center text-xs text-slate-500">
              WeatherNow © 2026 | Data cuaca oleh Open-Meteo
            </footer>
          </div>
        ) : null}
      </div>
    </main>
  );
}
