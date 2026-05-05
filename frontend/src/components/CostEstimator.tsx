import React, { useState } from "react";
import jsPDF from "jspdf";
import type { EstimateCostRequest, EstimateCostResponse } from "../types";

interface Props {
  disabled: boolean;
  initialDamageType: string | null;
  initialSeverity: "light" | "moderate" | "severe" | null;
  onEstimate: (payload: EstimateCostRequest) => Promise<EstimateCostResponse>;
}

const brands = [
  "Maruti", "Hyundai", "Tata", "Mahindra", "Honda", "Toyota",
  "Kia", "Volkswagen", "Skoda", "BMW", "Mercedes", "Audi"
];

const parts = [
  "front_bumper",
  "rear_bumper",
  "front_door",
  "rear_door",
  "windshield_front",
  "windshield_rear",
  "headlight",
  "taillight",
  "hood",
  "trunk",
  "roof",
  "tyre"
];

const CostEstimator: React.FC<Props> = ({
  disabled,
  initialDamageType,
  initialSeverity,
  onEstimate
}) => {
  const [brand, setBrand] = useState("Hyundai");
  const [segment, setSegment] = useState<"affordable" | "moderate" | "expensive">("affordable");
  const [vehiclePart, setVehiclePart] = useState("front_bumper");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EstimateCostResponse | null>(null);

  const handleExportPdf = () => {
    if (!result || !initialDamageType || !initialSeverity) return;

    const doc = new jsPDF();
    const lineHeight = 8;
    let y = 15;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("DENTRACK - Damage & Cost Report", 10, y);
    y += lineHeight + 2;

    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 10, y);
    y += lineHeight * 2;

    doc.setFont("helvetica", "bold");
    doc.text("Damage Analysis", 10, y);
    y += lineHeight;
    doc.setFont("helvetica", "normal");
    doc.text(`Damage type: ${initialDamageType}`, 10, y);
    y += lineHeight;
    doc.text(`Severity: ${initialSeverity}`, 10, y);
    y += lineHeight * 2;

    doc.setFont("helvetica", "bold");
    doc.text("Vehicle & Repair Context", 10, y);
    y += lineHeight;
    doc.setFont("helvetica", "normal");
    doc.text(`Brand: ${result.brand}`, 10, y);
    y += lineHeight;
    doc.text(`Segment: ${result.segment}`, 10, y);
    y += lineHeight;
    doc.text(`Vehicle part: ${result.vehicle_part}`, 10, y);
    y += lineHeight * 2;

    doc.setFont("helvetica", "bold");
    doc.text("Estimated Repair Cost (INR)", 10, y);
    y += lineHeight;
    doc.setFont("helvetica", "normal");
    doc.text(
      `Average: INR ${result.cost_estimate.avg_inr}`,
      10,
      y
    );
    y += lineHeight;
    doc.text(
      `Range:   INR ${result.cost_estimate.min_inr} - INR ${result.cost_estimate.max_inr}`,
      10,
      y
    );

    doc.save("dentrack_damage_cost_report.pdf");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    if (!initialDamageType || !initialSeverity) {
      setError("Damage type is required (run analysis first).");
      return;
    }
    setLoading(true);
    try {
      const payload: EstimateCostRequest = {
        brand,
        segment,
        vehicle_part: vehiclePart,
        damage_type: initialDamageType,
        severity: initialSeverity
      };
      const res = await onEstimate(payload);
      setResult(res);
    } catch (err: any) {
      setError(err?.message || "Failed to estimate cost.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Repair Estimate</p>
          <h2 className="text-xl font-semibold mt-1">Cost Estimation</h2>
        </div>
      </div>

      {initialDamageType && initialSeverity && (
        <div className="grid grid-cols-2 gap-4 text-xs md:text-sm">
          <div className="space-y-1">
            <p className="text-slate-400 text-[11px] uppercase tracking-[0.2em]">Detected Type</p>
            <p className="font-medium">{initialDamageType}</p>
          </div>
          <div className="space-y-1">
            <p className="text-slate-400 text-[11px] uppercase tracking-[0.2em]">Detected Severity</p>
            <p className="font-medium capitalize">{initialSeverity}</p>
          </div>
        </div>
      )}

      <form className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm" onSubmit={handleSubmit}>
        <div className="space-y-1">
          <label className="text-xs text-slate-400">Brand</label>
          <select
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent/60"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
          >
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-xs text-slate-400">Segment</label>
          <select
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent/60"
            value={segment}
            onChange={(e) => setSegment(e.target.value as any)}
          >
            <option value="affordable">Affordable</option>
            <option value="moderate">Moderate</option>
            <option value="expensive">Expensive</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-xs text-slate-400">Vehicle Part</label>
          <select
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent/60"
            value={vehiclePart}
            onChange={(e) => setVehiclePart(e.target.value)}
          >
            {parts.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={disabled || loading}
            className="w-full inline-flex items-center justify-center rounded-full bg-accent text-slate-950 font-semibold py-2.5 text-sm hover:bg-accentSoft transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Estimating..." : "Estimate Repair Cost"}
          </button>
        </div>
      </form>

      {error && <p className="text-xs text-red-400">{error}</p>}

      {result && (
        <div className="mt-2 rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-3">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Estimated Range</p>
            <div className="flex items-baseline gap-3">
              <p className="text-2xl font-semibold text-emerald-300">
                ₹{result.cost_estimate.avg_inr.toLocaleString("en-IN")}
              </p>
              <p className="text-xs text-slate-400">
                (₹{result.cost_estimate.min_inr.toLocaleString("en-IN")} - ₹
                {result.cost_estimate.max_inr.toLocaleString("en-IN")})
              </p>
            </div>
            <p className="text-xs text-slate-500">
              Based on {result.brand} · {result.segment} segment · {result.vehicle_part}
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportPdf}
            className="w-full inline-flex items-center justify-center rounded-full border border-slate-700 text-slate-200 font-semibold py-2 text-xs hover:border-accent hover:text-accent transition-colors"
          >
            Export report as PDF
          </button>
        </div>
      )}
    </div>
  );
};

export default CostEstimator;


