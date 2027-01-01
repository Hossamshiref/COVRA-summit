import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { runInNewContext } from "node:vm";

// Load the actual templates with only fixture dependencies, never a network client.
function fixture(name, modules = {}, env = {}) {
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
    setTimeout: (resolve) => resolve(),
    process: { env: { RESEND_API_KEY: "fixture", ...env } },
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
    "./mail-transport": fixture("mail-transport", {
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
    }),
  });
  for (const amount of [0, 585, 650]) {
    const result = await sendTicketEmail({
      order: {
        id: "abcdef12-1234-5678-9012-345678901234",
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
    assert(html.includes("CV-ABCDEF12"));
    assert(html.includes("/calendar.ics"));
    assert(html.includes("/my-tickets"));
    assert(html.includes("calendar.google.com"));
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

  await sendTicketEmail({
    order: {
      user_name: "مريم",
      user_email: "buyer@example.test",
      total_amount: 650,
      guests: [{ locale: "ar" }],
    },
    tickets: [{ guest_name: "مريم" }],
    ticketLinks: [
      {
        ticketId: "test",
        type: "standard",
        url: "https://example.test/ticket",
      },
    ],
  });
  const { html } = sent.at(-1);
  for (const text of [
    "تذاكرك جاهزة",
    "٨:١٥ صباحًا",
    "٩:٤٥ صباحًا",
    "قصر السلطان حسين كامل، ٣٠ شارع العروبة",
    "افتح التذكرة",
    "650 جنيه",
    'dir="rtl"',
    "/calendar.ics",
    "/my-tickets",
  ])
    assert(html.includes(text), text);
  const { phone } = fixture("event").summit;
  for (const message of sent) {
    assert(message.html.includes(`href="tel:${phone}"`));
    assert(message.html.includes(`>${phone}</a>`));
  }
});

test("One reminder per eligible buyer during the Jan 29 Cairo noon window only", async () => {
  const event = fixture("event"),
    schedule = fixture("schedule", { "./event": event });
  const { reminderKind, reminderList } = fixture("reminders", {
    "./event": event,
    "./schedule": schedule,
    "node:crypto": await import("node:crypto"),
  });
  const config = JSON.parse(
    readFileSync(new URL("../vercel.json", import.meta.url), "utf8"),
  );
  assert.deepEqual(
    config.crons.filter((c) => c.path === "/api/reminders"),
    [{ path: "/api/reminders", schedule: "0 10 29 1 *" }],
  );
  for (const date of [
    "2027-01-23T10:00Z",
    "2027-01-29T09:59:59Z",
    "2027-01-29T11:00Z",
    "2027-01-30T10:00Z",
    "2028-01-29T10:00Z",
  ]) {
    assert.equal(reminderKind(new Date(date)), null);
  }
  for (const date of ["2027-01-29T10:00Z", "2027-01-29T10:59:59Z"]) {
    assert.equal(reminderKind(new Date(date)), "tomorrow");
  }
  const a = {
    id: "1",
    user_email: "a@example.test",
    tickets: [{ id: "x" }],
    guests: [{ locale: "ar" }],
  };
  const rows = [
    a,
    { ...a, id: "2", user_email: "A@example.test" },
    { ...a, id: "3", tickets: [], user_email: "b@example.test" },
  ];
  const first = reminderList(rows, "tomorrow", schedule.defaults);
  assert.equal(first.length, 1);
  assert.equal(
    first[0].claim.id,
    reminderList(rows, "tomorrow", schedule.defaults)[0].claim.id,
  );
  assert.equal(first[0].claim.kind, "reminder-tomorrow");
  assert.equal(first[0].message.subject, "قمة كوفرا بكرة");
  assert.equal(
    reminderList([{ ...a, guests: [] }], "tomorrow", schedule.defaults)[0]
      .message.subject,
    "COVRA Summit is tomorrow",
  );
  assert.match(first[0].message.text, /قصر السلطان حسين كامل/);
  assert(!first[0].message.text.includes("token="));
});

test("Reminder endpoint claims each buyer once even with concurrent jobs and multiple batches", async () => {
  const event = fixture("event"),
    schedule = fixture("schedule", { "./event": event });
  const reminders = fixture("reminders", {
    "./event": event,
    "./schedule": schedule,
    "node:crypto": await import("node:crypto"),
  });
  const log = new Map(),
    delivered = new Set();
  const rows = Array.from({ length: 3000 }, (_, i) => ({
    id: String(i),
    user_email: "test" + i + "@example.test",
    tickets: [{ id: String(i) }],
  }));
  const fakeDb = {
    from(table) {
      if (table === "orders")
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          is() {
            return this;
          },
          order() {
            return this;
          },
          range: async (i, j) => ({ data: rows.slice(i, j + 1) }),
        };
      assert.equal(table, "mail_log");
      return {
        upsert(batch, { ignoreDuplicates }) {
          const data = [];
          for (const item of batch) {
            if (ignoreDuplicates && log.has(item.id)) continue;
            log.set(item.id, item);
            data.push(item);
          }
          return { select: () => ({ data }) };
        },
      };
    },
  };
  let current = new Date("2027-01-23T10:00Z");
  const { GET } = fixture(
    "../app/api/reminders/route",
    {
      "next/server": { NextResponse: Response },
      "@/lib/supabase": { supabaseAdmin: fakeDb },
      "@/lib/reminders": {
        ...reminders,
        reminderKind: () => reminders.reminderKind(current),
      },
      "@/lib/schedule-server": { readSchedule: async () => schedule.defaults },
      resend: {
        Resend: class {
          batch = {
            send: async (batch, opts) => {
              assert(batch.length <= 100);
              assert(opts.idempotencyKey);
              return {
                data: {
                  data: batch.map((m) => {
                    assert(!delivered.has(m.to));
                    delivered.add(m.to);
                    return { id: "message-" + delivered.size };
                  }),
                },
              };
            },
          };
        },
      },
    },
    { COVRA_REMINDERS_ENABLED: "true", CRON_SECRET: "dummy" },
  );
  assert.equal((await GET({ headers: new Headers() })).status, 404);
  const request = { headers: new Headers({ authorization: "Bearer dummy" }) };
  assert.equal((await GET(request)).status, 204);
  assert.equal(log.size, 0);
  current = new Date("2027-01-29T10:15Z");
  const jobs = await Promise.all([GET(request), GET(request)]);
  for (const job of jobs) assert.equal(job.status, 200);
  assert.equal(delivered.size, rows.length);
  assert.equal(log.size, rows.length);
  for (const item of log.values()) assert.equal(item.state, "accepted");
  assert.equal((await (await GET(request)).json()).sent, 0);
});

test("Primary SMTP, safe fallback, and ambiguous delivery handling", async () => {
  const sent = [],
    backup = [];
  let failure;
  const modules = {
    nodemailer: {
      createTransport: (options) => ({
        sendMail: async (mail) => {
          sent.push({ mail, options });
          if (failure) throw failure;
          return {
            accepted: [mail.to.address],
            messageId: "<abc@example.test>",
          };
        },
      }),
    },
    resend: {
      Resend: class {
        emails = {
          send: async (mail) => {
            backup.push(mail);
            return { data: { id: "fallback-id" } };
          },
        };
      },
    },
  };
  const env = {
    SENDPULSE_SMTP_USER: "fixture",
    SENDPULSE_SMTP_PASSWORD: "dummy",
    SENDPULSE_FROM_EMAIL: "tickets@notify.covra.site",
  };
  const smtp = fixture("mail-transport", modules, env);
  const message = {
    to: "buyer@example.test",
    subject: "Ticket",
    html: "<p>Private ticket</p>",
  };
  assert.equal(smtp.sendPulseReady(), true);
  assert.equal((await smtp.sendMail(message)).id, "sp:<abc@example.test>");
  assert.equal(sent[0].options.secure, true);
  assert.equal(sent[0].options.port, 465);
  assert.equal(sent[0].mail.from.address, env.SENDPULSE_FROM_EMAIL);
  assert.equal(sent[0].mail.to.address, message.to);
  assert.equal(backup.length, 0);
  failure = { responseCode: 451, command: "DATA" };
  assert.equal((await smtp.sendMail(message)).id, "fallback-id");
  assert.equal(backup[0].html, message.html);
  assert.equal(backup[0].to, message.to);
  assert.match(backup[0].from, /tickets@mail\.covra\.site/);
  for (failure of [
    { code: "ECONNECTION", command: "CONN" },
    { code: "ETIMEDOUT", command: "DATA" },
    { responseCode: 550, command: "RCPT TO" },
  ]) {
    failure.message = "secret-data";
    const result = await smtp.sendMail(message);
    assert.equal(result.success, false);
    assert(!JSON.stringify(result).includes("secret-data"));
  }
  assert.equal(backup.length, 1);
  failure = { code: "EAUTH" };
  const text = { to: message.to, subject: "Verification", text: "Your code" };
  assert.equal((await smtp.sendMail(text)).success, true);
  assert.equal(backup[1].text, text.text);
  failure = {
    responseCode: 554,
    response: "554 5.9.3 Sending quota exceeded.",
  };
  assert.equal((await smtp.sendMail(message)).id, "fallback-id");
  backup.pop();
  const primaryOnly = fixture("mail-transport", modules, {
    ...env,
    RESEND_API_KEY: "",
  });
  assert.equal(primaryOnly.mailReady(), true);
  assert.equal((await primaryOnly.sendMail(message)).success, false);
  assert.equal(backup.length, 2);
  assert.equal(
    (await smtp.sendMail({ ...message, to: "a@example.test,b@example.test" }))
      .success,
    false,
  );
  assert.equal(
    (
      await smtp.sendMail({
        ...message,
        subject: "Title\r\nBcc: bad@example.test",
      })
    ).success,
    false,
  );
  assert.equal(backup.length, 2);
  assert.equal(
    fixture("mail-transport", modules, { RESEND_API_KEY: "" }).mailReady(),
    false,
  );
});

test("Mail surge: 50 SMTP + 100 backup then 50 durable, no duplicates during concurrent retries", async () => {
  const rows = [],
    orders = new Map(),
    sends = [],
    wakes = [];
  let smtp = 50,
    backup = 100;
  const transport = fixture(
    "mail-transport",
    {
      nodemailer: {
        createTransport: () => ({
          sendMail: async ({ to }) => {
            if (smtp <= 0) throw { responseCode: 451 };
            smtp--;
            sends.push(to.address);
            return { accepted: [to.address], messageId: to.address };
          },
        }),
      },
      resend: {
        Resend: class {
          emails = {
            send: async ({ to }) => {
              if (backup <= 0)
                return {
                  error: { statusCode: 429, name: "daily_quota_exceeded" },
                };
              backup--;
              sends.push(to);
              return { data: { id: "backup-" + to } };
            },
          };
        },
      },
    },
    {
      SENDPULSE_SMTP_USER: "fixture",
      SENDPULSE_SMTP_PASSWORD: "fixture",
      SENDPULSE_FROM_EMAIL: "tickets@notify.covra.site",
    },
  );
  const store = {
    from(table) {
      assert.equal(table, "mail_log");
      let patch,
        insert,
        limit = Infinity;
      const filters = [];
      return {
        select() {
          return this;
        },
        order() {
          return this;
        },
        eq(k, v) {
          filters.push((r) => r[k] === v);
          return this;
        },
        lt(k, v) {
          filters.push((r) => r[k] < v);
          return this;
        },
        like(k, v) {
          filters.push((r) => r[k].startsWith(v.slice(0, -1)));
          return this;
        },
        limit(n) {
          limit = n;
          return this;
        },
        upsert(values, opts) {
          assert.equal(opts.onConflict, "provider_id");
          assert(opts.ignoreDuplicates);
          insert = values;
          return this;
        },
        update(values) {
          patch = values;
          return this;
        },
        then(resolve) {
          if (insert) {
            const added = insert.filter(
              (a) => !rows.some((r) => r.provider_id === a.provider_id),
            );
            rows.push(...added);
            resolve({ data: added });
            return;
          }
          const matches = rows
            .filter((r) => filters.every((f) => f(r)))
            .slice(0, limit);
          if (patch) matches.forEach((r) => Object.assign(r, patch));
          resolve({ data: matches.map((r) => ({ ...r })) });
        },
      };
    },
  };
  const modules = {
    "node:crypto": await import("node:crypto"),
    "@vercel/queue": {
      send: async (topic, body, options) => {
        assert.equal(topic, "booking-mail");
        assert.equal(JSON.stringify(body), '{"wake":true}');
        wakes.push(options);
      },
    },
    "./supabase": {
      supabaseAdmin: store,
      db: {
        getOrderById: async (id) => orders.get(id),
        getTicketsByOrderId: async (id) => orders.get(id).tickets,
      },
    },
    "./access": { privateLink: () => "fresh-link" },
    "./event": { reference: (id) => id },
    "./resend": {
      sendTicketEmail: ({ order }) =>
        transport.sendMail({
          to: order.user_email,
          subject: "Test",
          text: "test",
        }),
      sendNotice: (to) =>
        transport.sendMail({ to, subject: "Test", text: "test" }),
    },
  };
  const loadWorker = () =>
    fixture("booking-mail", modules, { VERCEL_ENV: "production" });
  const worker = loadWorker();
  const booking = (n) => {
    const order = {
      id: "id" + n,
      payment_status: "paid",
      payment_method: "paymob",
      user_email: "customer" + n + "@example.test",
      tickets: [{ id: "t" + n, qr_code: "valid" }],
    };
    orders.set(order.id, order);
    return order;
  };
  for (let i = 0; i < 200; i++) {
    const order = booking(i);
    assert.equal(
      await worker.deliver(order, order.tickets),
      i < 150 ? "sent" : "queued",
    );
  }
  const waiting = () => rows.filter((r) => r.state === "waiting").length;
  assert.equal(waiting(), 50);
  assert.equal(sends.length, 150);
  await worker.deliver(orders.get("id199"), orders.get("id199").tickets);
  assert.equal(waiting(), 50);
  await worker.drainMail();
  assert.equal(wakes.at(-1).delaySeconds, 120);
  smtp = 50;
  const restarted = loadWorker();
  await Promise.all([worker.drainMail(), restarted.drainMail()]);
  for (let i = 0; i < 6; i++) await restarted.drainMail();
  assert.equal(waiting(), 0);
  assert.equal(new Set(sends).size, 200);
  assert.equal(sends.length, 200);
  assert.equal(rows.filter((r) => r.state === "accepted").length, 200);
  assert(wakes.some((w) => w.delaySeconds === 5));

  const mixed = booking(210);
  mixed.tickets.push(
    { id: "a", qr_code: "valid", guest_email: "a@example.test" },
    { id: "b", qr_code: "valid", guest_email: "b@example.test" },
  );
  smtp = 1;
  assert.equal(await worker.deliver(mixed, mixed.tickets), "queued");
  mixed.tickets[2].revoked_at = "cancelled";
  const receipt = booking(211);
  receipt.payment_status = "pending";
  receipt.payment_method = "instapay";
  await worker.notifyOrder(receipt, "receipt");
  receipt.payment_status = "paid";
  smtp = 5;
  await restarted.drainMail();
  assert.equal(sends.filter((v) => v === mixed.user_email).length, 1);
  assert.equal(sends.at(-1), "a@example.test");
  assert(!sends.includes("b@example.test"));
  assert(!sends.includes(receipt.user_email));
  assert.equal(rows.filter((r) => r.state === "obsolete").length, 2);
  assert.equal(waiting(), 0);
  rows.push({
    id: "stuck",
    state: "sending:" + (Date.now() - 700000),
    provider_id: "pending:x",
  });
  await worker.drainMail();
  assert.equal(rows.at(-1).state, "failed");
  assert.equal(sends.length, 202);
});
