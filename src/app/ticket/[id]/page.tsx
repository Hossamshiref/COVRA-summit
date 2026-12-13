"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Download,
  Mail,
  CheckCircle,
  MapPin,
  Calendar,
  Clock,
  AlertTriangle,
  Loader2,
  Ticket as TicketIcon,
} from "lucide-react";

const MAPS_URL = "https://maps.app.goo.gl/5X8kghvh6QyU7oDJ8";

interface TicketData {
  ticket: {
    id: string;
    orderId: string;
    ticketType: "standard" | "premium";
    isUsed: boolean;
    usedAt?: string | null;
    createdAt: string;
    qrPayload: string;
    qrDataUrl: string;
  };
  order: {
    id: string;
    userName: string;
    userEmail: string;
    userPhone: string;
    jobTitle?: string;
    company?: string;
    standardCount: number;
    premiumCount: number;
    totalAmount: number;
    paymentStatus: string;
  } | null;
  event: {
    name: string;
    tagline: string;
    venue: string;
    location: string;
    date: string;
    time: string;
  };
}

export default function TicketDetailPage() {
  const params = useParams();
  const ticketId = params.id as string;

  const [data, setData] = useState<TicketData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [emailStatus, setEmailStatus] = useState<string | null>(null);
  const [emailSending, setEmailSending] = useState(false);
  const [autoEmailTried, setAutoEmailTried] = useState(false);

  useEffect(() => {
    if (!ticketId) return;

    fetch(`/api/ticket/${ticketId}`)
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "Failed to fetch ticket");
        }
        return res.json();
      })
      .then((ticketRes: TicketData) => {
        setData(ticketRes);
        setLoading(false);
      })
      .catch((err) => {
        setErrorMsg(err.message || "Failed to load ticket");
        setLoading(false);
      });
  }, [ticketId]);

  useEffect(() => {
    if (!data || autoEmailTried) return;
    setAutoEmailTried(true);
    const key = `covra_email_sent_${data.ticket.id}`;
    if (typeof window !== "undefined" && sessionStorage.getItem(key)) return;

    (async () => {
      try {
        const res = await fetch("/api/ticket/send-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ticketId: data.ticket.id }),
        });
        if (res.ok) {
          sessionStorage.setItem(key, "1");
          setEmailStatus(
            "Ticket emailed to " + (data.order?.userEmail || "your inbox")
          );
        }
      } catch {
        // ignore
      }
    })();
  }, [data, autoEmailTried]);

  const handleDownloadQrPng = async () => {
    if (!data?.ticket.qrDataUrl) return;

    const qrImg = new Image();
    qrImg.crossOrigin = "anonymous";
    qrImg.src = data.ticket.qrDataUrl;
    await new Promise<void>((resolve, reject) => {
      qrImg.onload = () => resolve();
      qrImg.onerror = () => reject(new Error("QR load failed"));
    });

    const padding = 24;
    const textBlock = 72;
    const size = 320;
    const canvas = document.createElement("canvas");
    canvas.width = size + padding * 2;
    canvas.height = size + padding * 2 + textBlock;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(qrImg, padding, padding, size, size);

    ctx.fillStyle = "#0f2744";
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("COVRA Summit", canvas.width / 2, size + padding + 28);
    ctx.font = "13px system-ui, sans-serif";
    ctx.fillStyle = "#334155";
    ctx.fillText(
      "30 January 2027 · Creativa Giza",
      canvas.width / 2,
      size + padding + 48
    );
    ctx.fillStyle = "#0d9488";
    ctx.fillText("Giza, Egypt", canvas.width / 2, size + padding + 66);

    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `covra-summit-ticket-${data.ticket.id.slice(0, 8)}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSendEmail = async () => {
    if (!data) return;
    setEmailSending(true);
    setEmailStatus(null);
    try {
      const res = await fetch("/api/ticket/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketId: data.ticket.id }),
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Failed to send email");
      setEmailStatus(
        "Ticket sent successfully to " + (data.order?.userEmail || "your email")
      );
    } catch (err: unknown) {
      setEmailStatus(
        err instanceof Error ? err.message : "Failed to send email."
      );
    } finally {
      setEmailSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center space-y-4 bg-[#0b1220]">
        <Loader2 className="w-10 h-10 animate-spin text-teal-400" />
        <p className="text-sm text-slate-400">Loading your digital pass…</p>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 bg-[#0b1220]">
        <div className="max-w-md w-full p-6 rounded-2xl bg-[#121a2b] border border-red-500/30 text-center space-y-4">
          <AlertTriangle className="w-12 h-12 text-red-400 mx-auto" />
          <h2 className="text-xl font-bold text-white">Ticket Not Found</h2>
          <p className="text-sm text-slate-400">{errorMsg}</p>
          <Link
            href="/my-tickets"
            className="inline-block px-5 py-2.5 rounded-lg bg-[#0f2744] text-white text-sm font-semibold"
          >
            Find my tickets
          </Link>
        </div>
      </div>
    );
  }

  const { ticket, order, event } = data;
  const totalCount = (order?.standardCount || 0) + (order?.premiumCount || 0);

  return (
    <div className="min-h-screen bg-[#0b1220] text-white">
      <div className="max-w-3xl mx-auto px-4 py-10 sm:px-6 space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-bold border border-emerald-500/30">
            <CheckCircle className="w-4 h-4" />
            CONFIRMED · PASS ACTIVE
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold">Your COVRA Summit ticket</h1>
          <p className="text-sm text-slate-400">
            Present this QR at the entrance on {event.date}.
          </p>
        </div>

        <div className="rounded-3xl bg-[#121a2b] border border-slate-700/80 overflow-hidden shadow-2xl">
          <div className="p-6 sm:p-8 border-b border-slate-700/80 bg-gradient-to-r from-[#0f2744]/80 to-[#121a2b]">
            <div className="flex flex-col sm:flex-row justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-[10px] text-slate-400 tracking-wider">
                    OFFICIAL DIGITAL PASS
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase bg-teal-400 text-[#0b1220]">
                    Summit Pass
                  </span>
                </div>
                <h2 className="text-2xl font-black text-white">{event.name}</h2>
                <p className="text-xs text-slate-400 mt-1">{event.tagline}</p>
              </div>
              <div className="sm:text-right">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                  Admission status
                </span>
                {ticket.isUsed ? (
                  <span className="inline-flex mt-1 text-xs font-bold text-red-400 bg-red-500/10 px-2.5 py-0.5 rounded-full border border-red-500/30">
                    USED / CHECKED-IN
                  </span>
                ) : (
                  <span className="inline-flex mt-1 text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                    VALID & UNCLAIMED
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-8 items-center">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="p-3 bg-white rounded-2xl shadow-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ticket.qrDataUrl}
                  alt="Ticket QR Code"
                  className="w-48 h-48 object-contain"
                />
              </div>
              <span className="text-[10px] font-mono text-slate-500 max-w-[200px] truncate">
                {ticket.id}
              </span>
            </div>

            <div className="md:col-span-2 space-y-5">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-slate-500 text-[10px] uppercase tracking-wider block">
                    Attendee
                  </span>
                  <span className="font-bold text-white block mt-0.5">
                    {order?.userName || "Attendee"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] uppercase tracking-wider block">
                    Pass type
                  </span>
                  <span className="font-bold text-teal-300 block mt-0.5">
                    Summit Pass
                  </span>
                  <span className="text-[11px] text-slate-500">
                    This order: {totalCount} ticket(s)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <a
                  href={MAPS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-start gap-2 p-3 rounded-xl bg-[#0b1220] border border-slate-800 hover:border-teal-500/50 transition-colors"
                >
                  <MapPin className="w-4 h-4 text-teal-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-[10px] text-slate-500 uppercase">Venue</div>
                    <div className="font-medium text-teal-300 underline">
                      {event.venue}
                    </div>
                    <div className="text-xs text-slate-500">
                      {event.location} · Open Maps
                    </div>
                  </div>
                </a>
                <div className="flex items-start gap-2 p-3 rounded-xl bg-[#0b1220] border border-slate-800">
                  <Calendar className="w-4 h-4 text-teal-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-[10px] text-slate-500 uppercase">
                      Date & time
                    </div>
                    <div className="font-medium">{event.date}</div>
                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {event.time}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleDownloadQrPng}
            className="flex items-center justify-center gap-2 py-3 rounded-xl bg-white text-[#0b1220] font-semibold text-sm hover:bg-slate-100 transition-colors"
          >
            <Download className="w-4 h-4" />
            Download QR image
          </button>
          <button
            type="button"
            onClick={handleSendEmail}
            disabled={emailSending}
            className="flex items-center justify-center gap-2 py-3 rounded-xl border border-slate-600 text-white font-semibold text-sm hover:bg-white/5 transition-colors disabled:opacity-50"
          >
            {emailSending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Mail className="w-4 h-4" />
            )}
            {emailSending ? "Sending…" : "Send to email"}
          </button>
        </div>

        {emailStatus && (
          <p className="text-center text-sm text-emerald-400">{emailStatus}</p>
        )}

        {order?.id && totalCount > 1 && (
          <div className="p-4 rounded-xl bg-[#121a2b] border border-slate-700 text-sm text-slate-300">
            <div className="flex items-center gap-2 font-semibold text-white mb-1">
              <TicketIcon className="w-4 h-4 text-teal-400" />
              Multiple tickets on this order
            </div>
            <p className="text-slate-400 text-xs mb-3">
              Each ticket has its own QR. Open the full list:
            </p>
            <Link
              href={`/order/${order.id}`}
              className="inline-flex text-sm font-semibold text-teal-300 underline"
            >
              View all tickets for this order →
            </Link>
          </div>
        )}

        <p className="text-center text-xs text-slate-500">
          Lost this page?{" "}
          <Link href="/my-tickets" className="text-teal-400 underline">
            Find my tickets
          </Link>
        </p>
      </div>
    </div>
  );
}
