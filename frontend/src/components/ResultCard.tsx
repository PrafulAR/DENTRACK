import React from "react";
import type { PredictResponse, Detection } from "../types";

interface Props {
  result: PredictResponse | null;
}

const ResultCard = ({ result }: Props): JSX.Element | null => {
  if (!result) return null;

  const { damage_type, severity, confidence, annotated_image_base64, extra_info } = result;

  const severityColor =
    severity === "severe" ? "bg-red-500/20 text-red-300 border-red-500/40" :
    severity === "moderate" ? "bg-amber-500/20 text-amber-200 border-amber-500/40" :
    "bg-emerald-500/20 text-emerald-200 border-emerald-500/40";

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Analysis Result</p>
          <h2 className="text-xl font-semibold mt-1">Detected Damage</h2>
        </div>
        {severity && (
          <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${severityColor}`}>
            {severity.toUpperCase()}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 text-sm">
        <div className="space-y-1">
          <p className="text-slate-400 text-xs">Damage Type</p>
          <p className="text-base font-medium">{damage_type ?? "No damage detected"}</p>
        </div>
        <div className="space-y-1">
          <p className="text-slate-400 text-xs">Model Confidence</p>
          <p className="text-base font-medium">
            {confidence != null ? `${(confidence * 100).toFixed(1)} %` : "-"}
          </p>
        </div>
      </div>

      {annotated_image_base64 && (
        <div className="mt-2 rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
          <img
            src={`data:image/png;base64,${annotated_image_base64}`}
            alt="Annotated damage"
            className="w-full object-cover max-h-80"
          />
        </div>
      )}

      {extra_info?.detections && extra_info.detections.length > 0 && (
        <div className="mt-2 space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Detections</p>
          <div className="grid gap-2">
            {extra_info.detections.map((d: Detection, idx: number) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs"
              >
                <span className="font-medium">{d.damage_type}</span>
                <span className="text-slate-400">{d.severity_raw}</span>
                <span className="text-slate-400">{(d.score * 100).toFixed(1)}%</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ResultCard;


