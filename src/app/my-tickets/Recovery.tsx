"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";

export default function Recovery({emailForm}: {emailForm: ReactNode}) {
  const [mobile, setMobile] = useState(false);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tickets, setTickets] = useState<{id:string}[]>([]);
  function reset() {
    setWaiting(false); setError(""); setCode(""); setTickets([]);
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/tickets/phone", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phone,code,action:waiting ? "check" : "send"})});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (waiting) setTickets(data.tickets);
      else setWaiting(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally { setBusy(false); }
  }
  return <div className="bg-gray-50 min-h-screen">
    <div className="mx-auto flex max-w-lg gap-2 px-4 pt-8">{["Email my links","Text me a code"].map((label,i) => <button key={label} disabled={busy} aria-pressed={mobile === Boolean(i)} onClick={() => {reset();setMobile(Boolean(i));}} className={`flex-1 rounded-xl border px-4 py-3 font-semibold ${mobile === Boolean(i) ? "border-teal-700 bg-teal-50" : "bg-white"}`}>{label}</button>)}</div>
    {!mobile ? emailForm : <main className="mx-auto mt-6 max-w-lg rounded-2xl bg-white p-6">
      <h1 className="mb-5 text-2xl font-bold">{tickets.length ? "Your confirmed tickets" : "Find tickets by mobile"}</h1>
      {tickets.length ? tickets.map((t,i) => <Link className="mb-2 block rounded-xl bg-teal-50 p-4 underline" key={t.id} href={`/ticket/${t.id}`}>Open ticket {i+1}</Link>) :
      <form onSubmit={submit} className="space-y-4">
        {waiting && <p role="status">If {phone} has confirmed tickets, check your text messages for a code.</p>}
        <label className="block">{waiting ? "Verification code" : "Mobile number used when booking"}
          <input key={String(waiting)} required disabled={busy} type={waiting ? "text" : "tel"} inputMode={waiting ? "numeric" : "tel"} autoComplete={waiting ? "one-time-code" : "tel"} value={waiting ? code : phone} onChange={e => waiting ? setCode(e.target.value) : setPhone(e.target.value)} className="mt-2 block w-full rounded-xl border p-3" />
        </label>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button disabled={busy} className="w-full rounded-xl bg-[#0f2744] p-3 text-white">{busy ? "Please wait…" : waiting ? "Verify and open tickets" : "Send SMS code"}</button>
        {waiting && <button type="button" disabled={busy} className="underline" onClick={reset}>Change number or request another code</button>}
      </form>}
      <Link className="mt-5 block text-sm underline" href="/contact">Need help? Contact the team</Link>
    </main>}
  </div>;
}
