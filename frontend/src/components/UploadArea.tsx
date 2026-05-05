import React, { useCallback, useEffect, useRef, useState } from "react";

interface Props {
  onFileSelected: (file: File) => void;
  loading: boolean;
}

const UploadArea: React.FC<Props> = ({ onFileSelected, loading }) => {
  const [dragActive, setDragActive] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const file = files[0];
      if (!file.type.startsWith("image/")) return;
      onFileSelected(file);
      setPreviewUrl(URL.createObjectURL(file));
    },
    [onFileSelected]
  );

  const startCamera = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert("Camera access is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      console.error("Error accessing camera:", err);
      alert("Could not access camera. Please check permissions.");
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const captureFromCamera = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 800;
    canvas.height = video.videoHeight || 600;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], "capture.png", { type: "image/png" });
      onFileSelected(file);
      setPreviewUrl(URL.createObjectURL(file));
      stopCamera();
    }, "image/png");
  };

  useEffect(() => {
    return () => {
      // Cleanup on unmount
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDragActive(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center transition-colors ${
          dragActive ? "border-accent bg-slate-900/60" : "border-slate-700 bg-slate-900/40"
        }`}
      >
        <div className="w-14 h-14 rounded-full bg-accent/10 flex items-center justify-center mb-3">
          <span className="text-accent text-2xl">🚗</span>
        </div>
        <p className="text-lg font-semibold">Drop a vehicle image here</p>
        <p className="text-sm text-slate-400 mt-1">or click to browse from your device</p>
        <input
          type="file"
          accept="image/*"
          className="hidden"
          id="file-input"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <label
            htmlFor="file-input"
            className="inline-flex items-center justify-center px-4 py-2 rounded-full bg-accent text-slate-950 text-sm font-semibold cursor-pointer hover:bg-accentSoft transition-colors"
          >
            {loading ? "Analyzing..." : "Select Image"}
          </label>
          <button
            type="button"
            onClick={cameraActive ? stopCamera : startCamera}
            className="inline-flex items-center justify-center px-4 py-2 rounded-full border border-slate-700 text-slate-200 text-sm font-semibold hover:border-accent hover:text-accent transition-colors"
          >
            {cameraActive ? "Close Camera" : "Use Camera"}
          </button>
        </div>
      </div>

      {cameraActive && (
        <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 p-3 space-y-3">
          <p className="text-xs text-slate-400">Align the damaged area in frame, then capture.</p>
          <div className="aspect-video bg-black rounded-xl overflow-hidden flex items-center justify-center">
            <video ref={videoRef} className="w-full h-full object-cover" />
          </div>
          <button
            type="button"
            onClick={captureFromCamera}
            className="w-full inline-flex items-center justify-center rounded-full bg-accent text-slate-950 font-semibold py-2 text-sm hover:bg-accentSoft transition-colors"
          >
            Capture Photo
          </button>
        </div>
      )}

      {previewUrl && (
        <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900">
          <img src={previewUrl} alt="Preview" className="w-full object-cover max-h-72" />
        </div>
      )}
    </div>
  );
};

export default UploadArea;


