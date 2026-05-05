import React, { useEffect, useState } from "react";
import UploadArea from "./components/UploadArea";
import ResultCard from "./components/ResultCard";
import CostEstimator from "./components/CostEstimator";
import AuthScreen from "./components/AuthScreen";
import { predictDamage, estimateCost, fetchNearbyCenters } from "./api";
import type {
  PredictResponse,
  EstimateCostRequest,
  EstimateCostResponse,
  NearbyCenter
} from "./types";

const App: React.FC = () => {
  const [predictResult, setPredictResult] = useState<PredictResponse | null>(null);
  const [loadingPredict, setLoadingPredict] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [distanceM, setDistanceM] = useState<number>(2);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [userProfile, setUserProfile] = useState<{ name: string; email: string } | null>(null);
  const [activeTab, setActiveTab] = useState<"home" | "analysis" | "nearby" | "settings">("home");
  const [userLocation, setUserLocation] = useState<{ lat: number; lon: number } | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [nearbyCenters, setNearbyCenters] = useState<NearbyCenter[] | null>(null);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState<string | null>(null);

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude
        });
        setLocationError(null);
      },
      (err) => {
        setLocationError("Location access denied or unavailable.");
        console.warn("Geolocation error:", err);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }, []);

  useEffect(() => {
    const loadCenters = async () => {
      if (!userLocation) return;
      setNearbyLoading(true);
      setNearbyError(null);
      try {
        const centers = await fetchNearbyCenters(userLocation.lat, userLocation.lon, 5000);
        setNearbyCenters(centers);
      } catch (err: any) {
        const errorMsg = err?.message || "Failed to load nearby service centers.";
        setNearbyError(errorMsg);
        console.error("Nearby centers error:", err);
      } finally {
        setNearbyLoading(false);
      }
    };
    loadCenters();
  }, [userLocation]);

  const haversineKm = (
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number => {
    const R = 6371;
    const toRad = (v: number) => (v * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const handleFileSelected = (file: File) => {
    setSelectedFile(file);
    setPredictResult(null);
    setApiError(null);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) {
      setApiError("Please select an image first.");
      return;
    }
    setApiError(null);
    setLoadingPredict(true);
    try {
      const res = await predictDamage(selectedFile, distanceM);
      setPredictResult(res);
    } catch (err: any) {
      setApiError(err?.message || "Failed to analyze image.");
    } finally {
      setLoadingPredict(false);
    }
  };

  const handleEstimate = async (
    payload: EstimateCostRequest
  ): Promise<EstimateCostResponse> => {
    return estimateCost(payload);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setUserProfile(null);
    setPredictResult(null);
    setSelectedFile(null);
    setActiveTab("home");
  };

  if (!isAuthenticated || !userProfile) {
    return (
      <AuthScreen
        onAuthenticated={(profile) => {
          setUserProfile(profile);
          setIsAuthenticated(true);
        }}
      />
    );
  }

  const renderContent = () => {
    if (activeTab === "home") {
      return (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Overview</p>
            <h1 className="text-2xl font-semibold">Welcome to DENTRACK</h1>
            <p className="text-sm text-slate-400">
              Capture your vehicle, analyze visible damage, understand severity, and estimate repair
              costs in INR – all from your phone.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-1">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Quick Action</p>
              <p className="font-medium">Start a new damage analysis</p>
              <p className="text-xs text-slate-500">
                Go to the Analysis tab to upload or capture an image and see detailed results.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-1">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Tip</p>
              <p className="font-medium">Best capture distance: 1.5–2.5 m</p>
              <p className="text-xs text-slate-500">
                Keeps the damaged area fully in frame and improves severity estimation accuracy.
              </p>
            </div>
          </div>
        </div>
      );
    }

    if (activeTab === "analysis") {
      return (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
                Step 1 · Upload
              </p>
              <h1 className="text-2xl font-semibold mt-1">
                Vehicle Damage Detection & Severity
              </h1>
              <p className="text-sm text-slate-400 mt-2">
                Drop or capture a vehicle image to analyze visible damages, predict severity, and
                prepare for repair cost estimation.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <div className="space-y-1">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500">
                    Camera Distance (m)
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0.5}
                      max={10}
                      step={0.5}
                      value={distanceM}
                      onChange={(e) =>
                        setDistanceM(
                          Math.min(10, Math.max(0.5, Number(e.target.value) || 0))
                        )
                      }
                      className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-accent/60"
                    />
                    <span className="text-[11px] text-slate-500">
                      Recommended: 1.5–2.5 m for best severity estimates
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <UploadArea onFileSelected={handleFileSelected} loading={loadingPredict} />

            <button
              onClick={handleAnalyze}
              disabled={!selectedFile || loadingPredict}
              className="inline-flex items-center justify-center rounded-full bg-accent text-slate-950 font-semibold px-6 py-2.5 text-sm hover:bg-accentSoft transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loadingPredict ? "Analyzing Damage..." : "Analyze Damage"}
            </button>

            {apiError && (
              <p className="text-xs text-red-400 border border-red-900/60 bg-red-950/40 rounded-lg px-3 py-2">
                {apiError}
              </p>
            )}
          </div>

          <div className="space-y-4">
            <ResultCard result={predictResult} />
            <CostEstimator
              disabled={!predictResult?.damage_type}
              initialDamageType={predictResult?.damage_type ?? null}
              initialSeverity={predictResult?.severity ?? null}
              onEstimate={handleEstimate}
            />
          </div>
        </section>
      );
    }

    if (activeTab === "nearby") {
      return (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-2">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Nearby Service Centers
            </p>
            {locationError && (
              <p className="text-sm text-slate-400">{locationError}</p>
            )}
            {!locationError && (
              <p className="text-sm text-slate-400">
                Showing centers closest to your current location via Google Places.
              </p>
            )}
          </div>
          <div className="space-y-3 text-sm">
            {nearbyLoading && (
              <p className="text-xs text-slate-400">Loading nearby centers...</p>
            )}
            {nearbyError && (
              <p className="text-xs text-red-400">{nearbyError}</p>
            )}
            {!nearbyLoading && !nearbyError && nearbyCenters && nearbyCenters.length === 0 && (
              <p className="text-xs text-slate-400">No service centers found nearby.</p>
            )}
            {!nearbyLoading && !nearbyError && nearbyCenters && nearbyCenters.map((c) => (
              <div
                key={c.name}
                className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-xs text-slate-500">
                    {c.address || "Address unavailable"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Rating</p>
                  <p className="text-sm font-semibold text-emerald-300">
                    {c.rating != null ? `${c.rating}★` : "N/A"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // settings
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Profile</p>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm">
            <div>
              <p className="font-semibold text-base">{userProfile.name}</p>
              <p className="text-slate-400">{userProfile.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center rounded-full border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-red-400 hover:text-red-300 transition-colors"
            >
              Logout
            </button>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-2 text-sm text-slate-400">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Session Info</p>
          <p>Logged in locally. Connect to MongoDB later to persist profile and history.</p>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 pb-20">
      <header className="border-b border-slate-800 bg-slate-950/70 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-accent/10 flex items-center justify-center">
              <span className="text-accent text-xl">DT</span>
            </div>
            <div>
              <p className="text-sm font-semibold">DENTRACK</p>
              <p className="text-[11px] uppercase tracking-[0.25em] text-slate-400">
                Damage · Severity · Cost
              </p>
            </div>
          </div>
          <p className="hidden sm:block text-xs text-slate-400">
            Logged in · Powered by your trained CarDD Faster R-CNN model
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 space-y-6">
        {renderContent()}

        <section className="text-[11px] text-slate-500 flex flex-wrap items-center gap-3 justify-between">
          <span>
            Severity scale: light / moderate / severe · Costs are approximate INR ranges based on
            brand, segment & part complexity.
          </span>
          <span>API base URL: {import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"}</span>
        </section>
      </main>

      <footer className="fixed inset-x-0 bottom-0 border-t border-slate-800 bg-slate-950/95 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-2 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => setActiveTab("home")}
            className={`flex-1 flex flex-col items-center py-1 ${
              activeTab === "home" ? "text-accent" : "text-slate-400"
            }`}
          >
            <span>Home</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("analysis")}
            className={`flex-1 flex flex-col items-center py-1 ${
              activeTab === "analysis" ? "text-accent" : "text-slate-400"
            }`}
          >
            <span>Analysis</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("nearby")}
            className={`flex-1 flex flex-col items-center py-1 ${
              activeTab === "nearby" ? "text-accent" : "text-slate-400"
            }`}
          >
            <span>Nearby</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            className={`flex-1 flex flex-col items-center py-1 ${
              activeTab === "settings" ? "text-accent" : "text-slate-400"
            }`}
          >
            <span>Settings</span>
          </button>
        </div>
      </footer>
    </div>
  );
};

export default App;


