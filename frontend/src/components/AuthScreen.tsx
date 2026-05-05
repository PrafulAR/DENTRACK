import React, { useState } from "react";

interface Props {
  onAuthenticated: (profile: { name: string; email: string }) => void;
}

const AuthScreen: React.FC<Props> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");

  const title = mode === "login" ? "Welcome back to DENTRACK" : "Create your DENTRACK account";
  const subtitle =
    mode === "login"
      ? "Sign in to access damage analysis and repair cost estimation."
      : "Register to explore vehicle damage detection and cost estimation.";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Placeholder for real auth – for now, just mark as authenticated
    const profile = {
      name: mode === "register" && name ? name : email?.split("@")[0] || "User",
      email
    };
    onAuthenticated(profile);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-950/90 p-6 shadow-2xl space-y-5">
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

        <div>
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="text-xs text-slate-400 mt-1">{subtitle}</p>
        </div>

        <div className="flex text-xs rounded-full border border-slate-800 bg-slate-950 p-1">
          <button
            className={`flex-1 py-1.5 rounded-full ${
              mode === "login"
                ? "bg-accent text-slate-950 font-semibold"
                : "text-slate-300 hover:text-white"
            }`}
            onClick={() => setMode("login")}
          >
            Login
          </button>
          <button
            className={`flex-1 py-1.5 rounded-full ${
              mode === "register"
                ? "bg-accent text-slate-950 font-semibold"
                : "text-slate-300 hover:text-white"
            }`}
            onClick={() => setMode("register")}
          >
            Register
          </button>
        </div>

        <form className="space-y-3" onSubmit={handleSubmit}>
          {mode === "register" && (
            <div className="space-y-1">
              <label className="text-xs text-slate-400">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent/60"
                placeholder="Your name"
                required
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs text-slate-400">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent/60"
              placeholder="you@example.com"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-slate-400">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent/60"
              placeholder="••••••••"
              required
            />
          </div>

          <button
            type="submit"
            className="mt-2 w-full inline-flex items-center justify-center rounded-full bg-accent text-slate-950 font-semibold py-2.5 text-sm hover:bg-accentSoft transition-colors"
          >
            {mode === "login" ? "Continue" : "Create account & continue"}
          </button>
        </form>

        <p className="text-[11px] text-slate-500 text-center">
          This screen is UI-only. Connect it to your auth backend when ready.
        </p>
      </div>
    </div>
  );
};

export default AuthScreen;


