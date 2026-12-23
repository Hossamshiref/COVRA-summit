"use client";

import { useEffect, useState } from "react";
import { AdminHeader } from "@/components/AdminHeader";
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  X,
  ToggleLeft,
  ToggleRight,
  Copy,
  Check,
  Link2,
} from "lucide-react";

interface ReferralLink {
  id: string;
  code: string;
  name: string;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  tickets_sold?: number;
  orders_count?: number;
  revenue?: number;
}

const emptyForm = {
  code: "",
  name: "",
  notes: "",
  is_active: true,
};

const BASE_URL =
  typeof window !== "undefined"
    ? window.location.origin
    : process.env.NEXT_PUBLIC_BASE_URL || "https://summit.covra.site";

export default function AdminReferralLinksPage() {
  const [links, setLinks] = useState<ReferralLink[]>([]);
  const [directStats, setDirectStats] = useState<{
    tickets: number;
    orders: number;
    revenue: number;
  }>({ tickets: 0, orders: 0, revenue: 0 });
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchLinks = async () => {
    try {
      const res = await fetch("/api/admin/referral-links");
      const data = await res.json();
      if (res.ok) {
        setLinks(data.links || []);
        if (data.directStats) setDirectStats(data.directStats);
      } else setError(data.error || "Failed to load");
    } catch {
      setError("Failed to load referral links");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLinks();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setShowForm(true);
  };

  const openEdit = (link: ReferralLink) => {
    setEditingId(link.id);
    setForm({
      code: link.code,
      name: link.name,
      notes: link.notes || "",
      is_active: link.is_active,
    });
    setError("");
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      if (editingId) {
        const res = await fetch("/api/admin/referral-links", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editingId,
            name: form.name.trim(),
            notes: form.notes.trim() || null,
            is_active: form.is_active,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to save");
      } else {
        const res = await fetch("/api/admin/referral-links", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: form.code.trim().toLowerCase(),
            name: form.name.trim(),
            notes: form.notes.trim() || null,
            is_active: form.is_active,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to create");
      }

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      fetchLinks();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (id: string, current: boolean) => {
    try {
      await fetch("/api/admin/referral-links", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, is_active: !current }),
      });
      fetchLinks();
    } catch {
      alert("Failed to update");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this referral link? Past orders keep their referral code."))
      return;
    try {
      await fetch(`/api/admin/referral-links?id=${id}`, { method: "DELETE" });
      fetchLinks();
    } catch {
      alert("Failed to delete");
    }
  };

  const copyLink = async (code: string, id: string) => {
    const url = `${BASE_URL}/ref/${code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      prompt("Copy this link:", url);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <AdminHeader />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Referral Links</h1>
            <p className="text-sm text-gray-500 mt-1">
              Main website direct sales + unique links for each salesperson
            </p>
          </div>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0f2744] text-sm font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Link
          </button>
        </div>

        {/* Built-in Main Website Direct Sales */}
        <div className="bg-white rounded-2xl border border-[#0f2744]/20 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div>
            <div className="inline-flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#0f2744] text-white">
                Main Website
              </span>
              <span className="font-bold text-gray-900 text-sm">
                Direct Organic / Main Link
              </span>
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(BASE_URL);
                  setCopiedId("direct");
                  setTimeout(() => setCopiedId(null), 2000);
                } catch {
                  // ignore
                }
              }}
              className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-teal-700 hover:text-teal-900 font-medium"
            >
              {copiedId === "direct" ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Copied {BASE_URL}
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  {BASE_URL}
                </>
              )}
            </button>
          </div>
          <div className="sm:text-right">
            <div className="text-lg font-extrabold text-[#0f2744]">
              {directStats.tickets} tickets
            </div>
            <div className="text-xs text-gray-500">
              {directStats.orders} orders · {directStats.revenue.toLocaleString()} EGP
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-[#0f2744]" />
          </div>
        ) : links.length === 0 ? (
          <div className="text-center py-20 text-gray-500 bg-white rounded-2xl border border-gray-200">
            <Link2 className="w-10 h-10 mx-auto mb-3 text-gray-300" />
            <p className="font-medium text-gray-700">No referral links yet</p>
            <p className="text-sm mt-1">
              Create one for each salesperson (e.g. ahmed, mohamed, social)
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
            <table className="w-full text-sm min-w-[720px]">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">
                    Name
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">
                    Code / Link
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">
                    Sales
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">
                    Status
                  </th>
                  <th className="text-right px-4 py-3 font-medium text-gray-600">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {links.map((link) => (
                  <tr
                    key={link.id}
                    className="border-b border-gray-100 last:border-0"
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold text-gray-900">{link.name}</div>
                      {link.notes && (
                        <div className="text-xs text-gray-500 mt-0.5">
                          {link.notes}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-gray-900">
                        {link.code}
                      </div>
                      <button
                        type="button"
                        onClick={() => copyLink(link.code, link.id)}
                        className="mt-1 inline-flex items-center gap-1.5 text-xs text-teal-700 hover:text-teal-900 font-medium"
                      >
                        {copiedId === link.id ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            {BASE_URL}/ref/{link.code}
                          </>
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      <div className="font-semibold">
                        {link.tickets_sold ?? 0} tickets
                      </div>
                      <div className="text-xs text-gray-500">
                        {link.orders_count ?? 0} orders ·{" "}
                        {(link.revenue ?? 0).toLocaleString()} EGP
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => toggleActive(link.id, link.is_active)}
                        className={`flex items-center gap-1 text-xs font-medium ${
                          link.is_active ? "text-emerald-600" : "text-gray-400"
                        }`}
                      >
                        {link.is_active ? (
                          <ToggleRight className="w-5 h-5" />
                        ) : (
                          <ToggleLeft className="w-5 h-5" />
                        )}
                        {link.is_active ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEdit(link)}
                          className="p-1.5 text-gray-600 hover:bg-gray-100 rounded"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(link.id)}
                          className="p-1.5 text-red-500 hover:bg-red-50 rounded"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">
                {editingId ? "Edit referral link" : "New referral link"}
              </h2>
              <button type="button" onClick={() => setShowForm(false)}>
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              {!editingId && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Code
                  </label>
                  <input
                    value={form.code}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        code: e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9_-]/g, ""),
                      }))
                    }
                    placeholder="e.g. ahmed, mohamed, social"
                    required
                    minLength={2}
                    maxLength={40}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm font-mono focus:outline-none focus:border-[#0f2744]"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Link will be: {BASE_URL}/ref/
                    {form.code || "…"}
                  </p>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Display name
                </label>
                <input
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="e.g. Ahmed — Cairo University"
                  required
                  maxLength={120}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#0f2744]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Notes (optional)
                </label>
                <textarea
                  value={form.notes}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, notes: e.target.value }))
                  }
                  rows={2}
                  maxLength={500}
                  placeholder="University page, social media, etc."
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#0f2744] resize-none"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, is_active: e.target.checked }))
                  }
                  className="rounded border-gray-300"
                />
                Active
              </label>

              {error && (
                <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">
                  {error}
                </p>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#0f2744] text-white text-sm font-semibold hover:bg-[#1a3a5c] disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingId ? "Save" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
