"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  Handshake,
  ExternalLink,
  Mail,
  Phone,
  Building2,
  X,
} from "lucide-react";

interface Inquiry {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  social_link: string | null;
  message: string | null;
  status: string;
  created_at: string;
}

export default function AdminSponsorInquiriesPage() {
  const [list, setList] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Inquiry | null>(null);
  const [updating, setUpdating] = useState(false);

  const load = async () => {
    try {
      const res = await fetch("/api/admin/sponsor-inquiries");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load");
      setList(data.inquiries || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const setStatus = async (id: string, status: string) => {
    setUpdating(true);
    try {
      const res = await fetch("/api/admin/sponsor-inquiries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setList((prev) =>
        prev.map((i) => (i.id === id ? { ...i, status } : i))
      );
      if (selected?.id === id) {
        setSelected({ ...selected, status });
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Update failed");
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-[#0f2744] text-white px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center gap-4">
          <Link href="/admin" className="text-blue-200 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-lg font-bold">Sponsor inquiries</h1>
            <p className="text-xs text-blue-200">From the Be a Sponsor form</p>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-8">
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-6 h-6 animate-spin text-[#0f2744]" />
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
            <p className="mt-2 text-xs">
              If the table is missing, run the SQL for <code>sponsor_inquiries</code> in
              Supabase (see setup notes).
            </p>
          </div>
        ) : list.length === 0 ? (
          <div className="text-center py-20 text-gray-500">
            <Handshake className="w-10 h-10 mx-auto mb-3 text-gray-300" />
            <p>No sponsor inquiries yet.</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Company</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600"></th>
                </tr>
              </thead>
              <tbody>
                {list.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-gray-100 last:border-0 hover:bg-gray-50/80"
                  >
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {row.company || "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{row.name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          row.status === "new"
                            ? "bg-amber-100 text-amber-800"
                            : row.status === "contacted"
                            ? "bg-blue-100 text-blue-800"
                            : row.status === "closed"
                            ? "bg-gray-100 text-gray-600"
                            : "bg-teal-100 text-teal-800"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {row.created_at
                        ? new Date(row.created_at).toLocaleString()
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(row)}
                        className="text-sm font-semibold text-[#0f2744] underline"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail panel */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="font-bold text-gray-900">Sponsor request</h2>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1 text-gray-400 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <Building2 className="w-4 h-4 text-gray-400 mt-0.5" />
                <div>
                  <div className="text-xs text-gray-400">Company</div>
                  <div className="font-semibold text-gray-900">
                    {selected.company || "—"}
                  </div>
                </div>
              </div>
              <div>
                <div className="text-xs text-gray-400">Contact name</div>
                <div className="font-medium text-gray-900">{selected.name}</div>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-gray-400" />
                <a
                  href={`mailto:${selected.email}`}
                  className="text-teal-700 underline"
                >
                  {selected.email}
                </a>
              </div>
              {selected.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-gray-400" />
                  <a href={`tel:${selected.phone}`} className="text-gray-900">
                    {selected.phone}
                  </a>
                </div>
              )}
              {selected.social_link && (
                <div>
                  <div className="text-xs text-gray-400 mb-1">Social media</div>
                  <a
                    href={
                      selected.social_link.startsWith("http")
                        ? selected.social_link
                        : `https://${selected.social_link}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-teal-700 underline break-all"
                  >
                    {selected.social_link}
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </div>
              )}
              <div>
                <div className="text-xs text-gray-400 mb-1">Message</div>
                <p className="text-gray-800 whitespace-pre-wrap bg-gray-50 rounded-xl p-3 border border-gray-100">
                  {selected.message || "—"}
                </p>
              </div>
              <div>
                <div className="text-xs text-gray-400 mb-2">Status</div>
                <div className="flex flex-wrap gap-2">
                  {["new", "reviewed", "contacted", "closed"].map((s) => (
                    <button
                      key={s}
                      type="button"
                      disabled={updating}
                      onClick={() => setStatus(selected.id, s)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        selected.status === s
                          ? "bg-[#0f2744] text-white border-[#0f2744]"
                          : "bg-white text-gray-700 border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
