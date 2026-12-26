import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { runInNewContext } from "node:vm";

// Load the actual templates with only fixture dependencies, never a network client.
function fixture(name, modules = {}) {
  const source = readFileSync(
    new URL("../src/lib/" + name + ".ts", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports,
    URLSearchParams,
    process: { env: { RESEND_API_KEY: "fixture" } },
    require: (id) => modules[id],
  });
  return exports;
}
test("Free, 10% off and full price share the buyer email, including updated Cairo times", async () => {
  const sent = [];
  const schedule = fixture("schedule", { "./event": fixture("event") });
  const { sendTicketEmail } = fixture("resend", {
    "@/lib/event": fixture("event"),
    "@/lib/schedule": schedule,
    "@/lib/schedule-server": {
      currentSchedule: async () => ({
        doors: "08:15",
        start: "09:45",
        end: "17:30",
      }),
    },
    resend: {
      Resend: class {
        emails = {
          send: async (message) => {
            sent.push(message);
            return { data: { id: "test" } };
          },
        };
      },
    },
  });
  for (const amount of [0, 585, 650]) {
    const result = await sendTicketEmail({
      order: {
        user_name: "Buyer",
        user_email: "buyer@example.test",
        total_amount: amount,
      },
      tickets: [{ guest_name: "Buyer" }],
      ticketLinks: [
        {
          ticketId: "test",
          type: "standard",
          url: "https://example.test/ticket",
        },
      ],
    });
    assert(result.success);
  }
  for (const [i, label] of ["Free", "585 EGP", "650 EGP"].entries()) {
    const { subject, html } = sent[i];
    assert.equal(subject, sent[0].subject);
    assert(html.includes(label));
    assert(html.includes("Your tickets are ready"));
    assert(
      html.includes(
        "Sultan Hussein Kamel Palace, 30 El-Orouba Street, Heliopolis, Cairo",
      ),
    );
    assert(html.includes("https://maps.app.goo.gl/GifhGVLbdc3GxsDb6"));
    assert(html.includes("8:15 AM · Program 9:45 AM – 5:30 PM"));
    assert(html.includes("https://example.test/ticket"));
    assert.equal(
      html.replace(label, "AMOUNT"),
      sent[0].html.replace("Free", "AMOUNT"),
    );
  }
});
