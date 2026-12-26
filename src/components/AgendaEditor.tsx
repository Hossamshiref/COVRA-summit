"use client";
import { useSchedule } from "@/components/Schedule";
import { useEffect, useState } from "react";
import type { Session } from "@/lib/event";
type Content = { agenda: Session[]; published: boolean; poster: string | null };
export default function AgendaEditor() {
  const clock = useSchedule();
  const [data, set] = useState<Content>(),
    [message, say] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    fetch("/api/admin/agenda", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(set)
      .catch(() => say("Could not load agenda. Check the migration."));
  }, []);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    fd.set("agenda", JSON.stringify(data?.agenda));
    fd.set(
      "published",
      (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") || "no",
    );
    wait(true);
    say("");
    try {
      const r = await fetch("/api/admin/agenda", { method: "POST", body: fd });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      set(d);
      form.reset();
      say(
        d.published
          ? "Published on the homepage."
          : "Saved privately. Hidden on the homepage.",
      );
    } catch (err) {
      say(String(err));
    } finally {
      wait(false);
    }
  }
  return (
    <details className="cv-panel">
      <summary className="font-bold cursor-pointer">
        Agenda · {data?.published ? "Published" : "Hidden"}
      </summary>
      {data && (
        <form onSubmit={save} className="cv-stack mt-5">
          <p>
            Upload a poster or add sessions in Cairo time. Saving privately also
            hides any previous version.
          </p>
          {data.poster && (
            <>
              <img
                src={data.poster}
                className="max-h-64 object-contain"
                alt="Current agenda"
              />
              <label>
                <input type="checkbox" name="remove" /> Remove poster
              </label>
            </>
          )}
          <label>
            Agenda image · JPEG, PNG or WebP up to 4 MB
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              name="poster"
              className="cv-field"
            />
          </label>
          {data.agenda.map((item, i) => (
            <fieldset
              key={i}
              className="grid gap-3 sm:grid-cols-2 border rounded-xl p-4"
            >
              {(
                [
                  "time",
                  "title",
                  "titleAr",
                  "speaker",
                  "details",
                  "detailsAr",
                ] as const
              ).map((k, j) => (
                <label key={k}>
                  {
                    [
                      "Time",
                      "Session title",
                      "العنوان",
                      "Speaker",
                      "Description",
                      "التفاصيل",
                    ][j]
                  }
                  <input
                    className="cv-field"
                    type={j === 0 ? "time" : "text"}
                    dir="auto"
                    required={j < 2}
                    value={item[k] || ""}
                    onChange={(e) =>
                      set({
                        ...data,
                        agenda: data.agenda.map((a, n) =>
                          i === n ? { ...a, [k]: e.target.value } : a,
                        ),
                      })
                    }
                  />
                </label>
              ))}
              <button
                type="button"
                className="text-red-700"
                onClick={() =>
                  set({
                    ...data,
                    agenda: data.agenda.filter((_, n) => n !== i),
                  })
                }
              >
                Remove session
              </button>
            </fieldset>
          ))}
          <div className="flex gap-3 flex-wrap">
            <button
              type="button"
              className="cv-alt"
              onClick={() =>
                set({
                  ...data,
                  agenda: [
                    ...data.agenda,
                    { time: clock.startISO.slice(11, 16), title: "" },
                  ],
                })
              }
            >
              + Add session
            </button>
            <button disabled={busy} className="cv-alt" value="no">
              Save privately
            </button>
            <button disabled={busy} className="cv-btn" value="yes">
              Publish agenda
            </button>
          </div>
        </form>
      )}
      <p role="status">{message}</p>
    </details>
  );
}
