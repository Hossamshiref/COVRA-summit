"use client";

import { useEffect, useRef, useState } from "react";
import { useGate } from "@/components/Gate";
import Link from "next/link";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { cameraReader } from "./camera-reader";
import {
  ScanLine,
  XCircle,
  Loader2,
  Camera,
  StopCircle,
  Lock,
  Eye,
  EyeOff,
  Search,
  UserCheck,
  ArrowLeft,
} from "lucide-react";

type ScanStatus = "VERIFIED" | "ALREADY_USED" | "INVALID" | "NOT_FOUND" | null;

interface ScanResult {
  success: boolean;
  status: ScanStatus;
  message: string;
  attendeeName?: string;
  ticketType?: string;
  usedAt?: string;
  ticketId?: string;
  verifiedAt?: string;
}

interface SearchHit {
  ticketId: string;
  ticketType: string;
  isUsed: boolean;
  revoked?: boolean;
  usedAt?: string | null;
  orderId: string;
  attendeeName: string;
  attendeeEmail: string;
  attendeePhone: string;
  passNumber?: number;
  ticketCountOnOrder: number;
  paymentStatus: string;
}

export default function StaffScanPage() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [requiresId, setRequiresId] = useState(true);
  const [user, setUser] = useState("");
  const { gate, panel, offline, clearGate, used } = useGate(isAuthenticated);
  const locked = useRef(false);
  const recent = useRef(new Map<string, number>());
  const [starting, start] = useState(false);
  const [cameras, setCameras] = useState<{ id: string; label: string }[]>([]);
  const [selection, selectCamera] = useState("");
  const [disconnected, setDisconnected] = useState(false);
  const [cameraName, camera] = useState("");
  const [basicReader, setBasicReader] = useState(false);
  const reader = useRef<ReturnType<typeof cameraReader>>(null);
  function nextGuest() {
    reader.current?.reset();
    locked.current = false;
    setResult(null);
    setError("");
    setSearchError("");
    setSearchHits([]);
    setSearchQuery("");
  }
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [mode, setMode] = useState<"scan" | "search">("scan");
  const [scanning, setScanning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [searchError, setSearchError] = useState("");
  const [checkInLoadingId, setCheckInLoadingId] = useState<string | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isProcessing = useRef(false);

  useEffect(() => {
    fetch("/api/staff/session")
      .then((res) => res.json())
      .then((data) => {
        setRequiresId(data.requiresId !== false);
        if (data.authenticated) setIsAuthenticated(true);
      })
      .catch(() => {})
      .finally(() => setCheckingSession(false));
  }, []);

  useEffect(() => {
    return () => {
      stopScanner();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError("");
    try {
      const res = await fetch("/api/staff/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, user }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Incorrect password.");
      } else {
        setIsAuthenticated(true);
      }
    } catch {
      setAuthError("Network error. Please try again.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (!clearGate()) return;
    await stopScanner();
    await fetch("/api/staff/logout", { method: "POST" }).catch(() => {});
    setIsAuthenticated(false);
    setPassword("");
    setResult(null);
    setSearchHits([]);
  };

  const stopScanner = async () => {
    reader.current?.stop();
    reader.current = null;
    try {
      if (scannerRef.current) {
        const s = scannerRef.current;
        scannerRef.current = null;
        if (s.isScanning) await s.stop();
        await s.clear();
      }
    } catch {
      // ignore
    }
    setScanning(false);
  };

  const verifyPayload = async (qrPayload: string) => {
    if (locked.current || isProcessing.current) return;
    const now = Date.now();
    for (const [payload, until] of recent.current)
      if (until <= now) recent.current.delete(payload);
    if (recent.current.has(qrPayload)) return;
    locked.current = true;
    isProcessing.current = true;
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await fetch("/api/ticket/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrPayload, gate: gate.current }),
        signal: AbortSignal.timeout(8500),
      });
      const data = await res.json();
      if (res.status === 401) {
        await stopScanner();
        setIsAuthenticated(false);
        return;
      }
      if (res.status >= 500) {
        setError("Service unavailable · راجع المشرف قبل الدخول");
        return;
      }
      if (data.success || data.status === "ALREADY_USED")
        recent.current.set(qrPayload, Date.now() + 60000);
      if (data.success) used(data.ticketId);
      navigator.vibrate?.(data.success ? 120 : [160, 80, 160]);
      setResult({
        success: Boolean(data.success),
        status: data.status || (data.success ? "VERIFIED" : "INVALID"),
        message: data.message || "Unknown result",
        attendeeName: data.attendeeName,
        ticketType: data.ticketType,
        usedAt: data.usedAt || data.verifiedAt,
        ticketId: data.ticketId,
        verifiedAt: data.verifiedAt,
      });
    } catch {
      const message = await offline(qrPayload);
      if (message.startsWith("PROVISIONAL"))
        recent.current.set(qrPayload, Date.now() + 60000);
      setError(message);
    } finally {
      setLoading(false);
      isProcessing.current = false;
    }
  };

  const startScanner = async () => {
    if (starting || scanning) return;
    start(true);
    setBasicReader(false);
    setDisconnected(false);
    nextGuest();
    try {
      const devices = await Html5Qrcode.getCameras();
      if (!devices?.length) {
        setError("No camera found on this device");
        return;
      }
      setCameras(devices);
      const backCamera =
        devices.find((d) => d.id === selection) ||
        devices.find(
          (d) =>
            d.label.toLowerCase().includes("back") ||
            d.label.toLowerCase().includes("rear") ||
            d.label.toLowerCase().includes("environment"),
        ) ||
        devices[devices.length - 1];

      selectCamera(backCamera.id);
      const scanner = new Html5Qrcode("qr-reader", {
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        verbose: false,
      });
      scannerRef.current = scanner;
      const accept = (text: string) => {
        if (scannerRef.current === scanner) void verifyPayload(text);
      };
      await scanner.start(
        backCamera.id,
        {
          fps: 8,
          videoConstraints: {
            deviceId: { exact: backCamera.id },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          qrbox: (width, height) => {
            const side = Math.min(
              300,
              Math.floor(0.86 * Math.min(width, height)),
            );
            return { width: side, height: side };
          },
        },
        accept,
        () => {
          if (scannerRef.current === scanner && !locked.current)
            reader.current?.retry();
        },
      );
      if (scannerRef.current !== scanner) {
        if (scanner.isScanning) await scanner.stop();
        return;
      }
      const video =
        document.querySelector<HTMLVideoElement>("#qr-reader video");
      if (video)
        reader.current = cameraReader(video, accept, () =>
          setBasicReader(true),
        );
      if (!reader.current) setBasicReader(true);
      const stream = video?.srcObject;
      if (stream instanceof MediaStream) {
        const track = stream.getVideoTracks()[0];
        const onEnded = () => {
          if (scannerRef.current !== scanner) return;
          setDisconnected(true);
          void stopScanner();
        };
        if (track?.readyState === "ended") return onEnded();
        track?.addEventListener("ended", onEnded, { once: true });
      }
      camera(backCamera.label || "Camera");
      setScanning(true);
    } catch (err: unknown) {
      await stopScanner();
      setError(
        "Allow camera access or use guest search · فعّل الكاميرا أو ابحث بالاسم",
      );
      setScanning(false);
    } finally {
      start(false);
    }
  };

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError("");
    setSearchHits([]);
    setResult(null);
    setSearchLoading(true);
    try {
      const res = await fetch("/api/staff/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setIsAuthenticated(false);
        return;
      }
      if (!res.ok) throw new Error(data.error || "Search failed");
      setSearchHits(data.results || []);
      if (!(data.results || []).length) {
        setSearchError("No tickets found for this name, email, or phone.");
      }
    } catch (err: unknown) {
      setSearchError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setSearchLoading(false);
    }
  };

  const confirmAttend = async (ticketId: string) => {
    const hit = searchHits.find((h) => h.ticketId === ticketId);
    if (
      checkInLoadingId ||
      !hit ||
      !window.confirm(
        "Confirm entry · " +
          hit.attendeeName +
          " · " +
          hit.attendeePhone +
          " · " +
          ticketId.slice(0, 8),
      )
    )
      return;
    setError("");
    setCheckInLoadingId(ticketId);
    setResult(null);
    try {
      const res = await fetch("/api/staff/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketId, gate: gate.current }),
        signal: AbortSignal.timeout(8500),
      });
      const data = await res.json();
      if (res.status === 401) {
        setIsAuthenticated(false);
        return;
      }
      if (data.success) used(data.ticketId);
      navigator.vibrate?.(data.success ? 120 : [160, 80, 160]);
      setResult({
        success: Boolean(data.success),
        status: data.status || (data.success ? "VERIFIED" : "INVALID"),
        message: data.message || "Done",
        attendeeName: data.attendeeName,
        ticketType: data.ticketType,
        usedAt: data.usedAt || data.verifiedAt,
        ticketId: data.ticketId,
        verifiedAt: data.verifiedAt,
      });
      setSearchHits((prev) =>
        prev.map((h) =>
          h.ticketId === ticketId
            ? {
                ...h,
                isUsed:
                  data.success || data.status === "ALREADY_USED"
                    ? true
                    : h.isUsed,
                usedAt: data.verifiedAt || data.usedAt || h.usedAt,
              }
            : h,
        ),
      );
    } catch {
      setError("Check-in request failed");
    } finally {
      setCheckInLoadingId(null);
    }
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#0b1220] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-teal-400" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#0b1220] flex flex-col items-center justify-center px-4">
        <div className="w-full max-w-sm">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white mb-4"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to COVRA Summit
          </Link>
          <form
            onSubmit={handleLogin}
            className="bg-[#121a2b] border border-slate-700 rounded-2xl p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center gap-3 text-white">
              <div className="w-10 h-10 rounded-xl bg-[#0f2744] flex items-center justify-center border border-white/10">
                <Lock className="w-5 h-5 text-teal-300" />
              </div>
              <div>
                <h1 className="font-bold">Staff Gate Access</h1>
                <p className="text-xs text-slate-400">COVRA Summit check-in</p>
              </div>
            </div>
            <div>
              {requiresId && (
                <label className="text-sm text-slate-200">
                  Staff ID
                  <input
                    className="cv-field mb-4"
                    autoComplete="username"
                    required
                    value={user}
                    onChange={(e) => setUser(e.target.value)}
                  />
                </label>
              )}
              <label
                htmlFor="gate-password"
                className="text-xs text-slate-400 block mb-1"
              >
                Staff Password
              </label>
              <div className="relative">
                <input
                  id="gate-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0b1220] border border-slate-600 text-white text-sm pr-10 focus:outline-none focus:border-teal-500"
                  placeholder="Enter staff password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
            {authError && <p className="text-sm text-red-400">{authError}</p>}
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 rounded-xl bg-teal-500 text-[#0b1220] font-semibold text-sm disabled:opacity-50"
            >
              {authLoading ? "Checking…" : "Unlock Gate Scanner"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b1220] text-white">
      <div className="max-w-lg mx-auto px-4 py-6 pb-24 space-y-5 min-h-[100dvh]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/media/logo-mark-white.svg"
              alt="COVRA"
              width={28}
              height={28}
              className="w-7 h-7 object-contain"
            />
            <div>
              <h1 className="font-bold text-lg leading-tight">Gate Check-in</h1>
              <p className="text-xs text-slate-400">Scan QR or search guest</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" className="text-xs text-slate-400 hover:text-white">
              Home
            </Link>
            <button
              type="button"
              disabled={starting || loading || !!checkInLoadingId}
              onClick={handleLogout}
              className="text-xs text-slate-400 hover:text-white underline"
            >
              Logout
            </button>
          </div>
        </div>

        {panel}
        {(result || error) && (
          <section
            className={
              "sticky top-2 z-20 rounded-2xl p-5 shadow-xl text-white " +
              (result?.success
                ? "bg-emerald-800"
                : error || result?.status === "ALREADY_USED"
                  ? "bg-amber-900"
                  : "bg-red-900")
            }
            role="alert"
          >
            <div className="text-2xl font-black">
              {result?.success
                ? "Admit · اتفضل"
                : result?.status === "ALREADY_USED"
                  ? "Already used · مستخدمة"
                  : error
                    ? "Hold · راجع المشرف"
                    : "Stop · غير صالحة"}
            </div>
            {result?.attendeeName && (
              <p className="font-bold text-xl my-1">{result.attendeeName}</p>
            )}
            <p className="text-sm">{error || result?.message}</p>
            {result && (
              <p className="text-xs mt-2">
                {gate.current} · {result.ticketType} ·{" "}
                {result.ticketId?.slice(0, 8)}{" "}
                {result.usedAt &&
                  new Date(result.usedAt).toLocaleTimeString("en-GB", {
                    timeZone: "Africa/Cairo",
                  })}
              </p>
            )}
            <button
              onClick={nextGuest}
              className="bg-white text-slate-950 p-3 font-bold rounded-xl mt-4 w-full"
            >
              Next guest · الضيف التالي
            </button>
          </section>
        )}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#121a2b] border border-slate-700">
          <button
            type="button"
            aria-pressed={mode === "scan"}
            disabled={starting || loading || !!checkInLoadingId}
            onClick={() => {
              nextGuest();
              setMode("scan");
              setSearchHits([]);
              setSearchError("");
            }}
            className={`py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 ${
              mode === "scan" ? "bg-[#0f2744] text-white" : "text-slate-400"
            }`}
          >
            <Camera className="w-4 h-4" />
            Scan QR
          </button>
          <button
            type="button"
            aria-pressed={mode === "search"}
            disabled={starting || loading || !!checkInLoadingId}
            onClick={() => {
              nextGuest();
              setMode("search");
              stopScanner();
              setResult(null);
            }}
            className={`py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 ${
              mode === "search" ? "bg-[#0f2744] text-white" : "text-slate-400"
            }`}
          >
            <Search className="w-4 h-4" />
            Search
          </button>
        </div>

        {mode === "scan" && (
          <div className="space-y-4">
            {disconnected && (
              <p
                role="alert"
                className="rounded-xl border border-amber-300/50 bg-amber-950 p-3 text-sm text-amber-100"
              >
                Camera disconnected. Restart or search for the guest.
                <span dir="rtl" className="block mt-1">
                  الكاميرا فصلت. شغّلها تاني أو ابحث عن الضيف.
                </span>
              </p>
            )}
            {!scanning && !starting && !disconnected && !result && !error && (
              <div className="rounded-2xl bg-teal-950/50 border border-teal-800 p-5 text-center">
                <ScanLine
                  aria-hidden="true"
                  className="mx-auto mb-3 text-teal-300"
                  size={42}
                />
                <p className="font-semibold">One guest per scan</p>
                <p className="text-sm mt-1 text-teal-100" dir="rtl">
                  دخّل الضيف بس لما تظهر علامة «اتفضل» باللون الأخضر.
                </p>
              </div>
            )}
            {!scanning && cameras.length > 1 && (
              <label className="block text-sm text-teal-100">
                Choose camera · اختار الكاميرا
                <select
                  value={selection}
                  onChange={(e) => selectCamera(e.target.value)}
                  disabled={starting}
                  className="mt-1 w-full rounded-lg p-3 bg-slate-800 text-white"
                >
                  {cameras.map((d, i) => (
                    <option value={d.id} key={d.id}>
                      {d.label || "Camera " + (i + 1)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {scanning && (
              <p className="text-xs font-semibold text-teal-200">
                {cameraName} ·{" "}
                {loading ? "Verifying…" : result || error ? "Paused" : "Ready"}
                {!loading && !result && !error && (
                  <span dir="rtl" className="block mt-1 text-sm">
                    {basicReader
                      ? "القارئ الأساسي شغّال. لو القراءة صعبة، أعد تشغيل الكاميرا مع اتصال بالنت أو ابحث عن الضيف."
                      : "خلّي كود واحد كامل جوّه الإطار. لو القراءة اتأخرت، كبّر الكود وحرّك الموبايل شوية."}
                  </span>
                )}
              </p>
            )}
            <div
              id="qr-reader"
              className={
                scanning || starting
                  ? "rounded-2xl overflow-hidden bg-black border border-slate-700 min-h-[260px]"
                  : "hidden"
              }
            />
            <div className="flex gap-2">
              {!scanning ? (
                <button
                  type="button"
                  disabled={starting || loading}
                  onClick={startScanner}
                  className="flex-1 py-3.5 rounded-xl bg-teal-500 text-[#0b1220] font-semibold text-base flex items-center justify-center gap-2 min-h-[48px]"
                >
                  <Camera className="w-4 h-4" />
                  {starting
                    ? "Starting…"
                    : disconnected
                      ? "Restart camera"
                      : "Start camera"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopScanner}
                  className="flex-1 py-3 rounded-xl border border-slate-600 font-semibold text-sm flex items-center justify-center gap-2"
                >
                  <StopCircle className="w-4 h-4" />
                  Stop
                </button>
              )}
            </div>
            {loading && (
              <div className="flex items-center justify-center gap-2 text-sm text-slate-300">
                <Loader2 className="w-4 h-4 animate-spin" />
                Verifying…
              </div>
            )}
          </div>
        )}

        {mode === "search" && (
          <div className="space-y-4">
            <form onSubmit={runSearch} className="space-y-3">
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search by guest or booking reference"
                placeholder="Name, phone, email or CV- reference"
                className="w-full px-4 py-3 rounded-xl bg-[#121a2b] border border-slate-600 text-white text-sm focus:outline-none focus:border-teal-500"
              />
              <button
                type="submit"
                disabled={searchLoading || searchQuery.trim().length < 4}
                className="w-full py-3.5 rounded-xl bg-teal-500 text-[#0b1220] font-semibold text-base disabled:opacity-50 flex items-center justify-center gap-2 min-h-[48px]"
              >
                {searchLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                Search guest
              </button>
            </form>
            <p className="text-xs text-slate-300">
              4+ characters or full CV reference · اكتب ٤ حروف أو رقم الحجز
            </p>
            {searchError && (
              <p className="text-sm text-amber-400">{searchError}</p>
            )}
            <div className="space-y-3">
              {searchHits.map((h) => (
                <div
                  key={h.ticketId}
                  className="p-4 rounded-xl bg-[#121a2b] border border-slate-700 space-y-2"
                >
                  <div className="flex justify-between gap-2">
                    <div>
                      <div className="font-semibold">
                        {h.attendeeName} · #{h.ticketId.slice(0, 8)}
                      </div>
                      <div className="text-xs text-slate-400">
                        {h.attendeeEmail}
                      </div>
                      <div className="text-xs text-slate-500">
                        {h.attendeePhone}
                      </div>
                    </div>
                    <div className="text-right text-xs">
                      <div className="text-sky-400 font-medium capitalize">
                        {h.ticketType} pass
                      </div>
                      <div className="text-slate-500">
                        {h.passNumber
                          ? "Pass " +
                            h.passNumber +
                            " of " +
                            h.ticketCountOnOrder
                          : h.ticketCountOnOrder + " ticket(s)"}{" "}
                        · {h.ticketId.slice(0, 8)}
                      </div>
                      <div
                        className={`mt-0.5 font-semibold uppercase ${
                          h.paymentStatus === "paid"
                            ? "text-emerald-400"
                            : "text-amber-400"
                        }`}
                      >
                        {h.paymentStatus}
                      </div>
                    </div>
                  </div>
                  {h.isUsed ? (
                    <div className="text-xs text-red-400 flex items-start gap-1.5">
                      <XCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      {h.revoked ? "Cancelled · ملغاة" : "Already checked in"}
                      {h.usedAt
                        ? ` · ${new Date(h.usedAt).toLocaleString()}`
                        : ""}
                    </div>
                  ) : h.paymentStatus !== "paid" ? (
                    <div className="text-xs text-amber-400">
                      Unpaid order — confirm payment in Admin before check-in.
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => confirmAttend(h.ticketId)}
                      disabled={!!checkInLoadingId || !!result}
                      className="w-full py-2.5 rounded-lg bg-emerald-500 text-[#0b1220] text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {checkInLoadingId === h.ticketId ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <UserCheck className="w-4 h-4" />
                      )}
                      Confirm attend
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
