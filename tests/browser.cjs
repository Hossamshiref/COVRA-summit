// Run only after building with the local dummy values in REVIEW.md.
const http = require("node:http"),
  assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const next = require("next");
let checkoutSession,
  schedule = { doors: "09:00", start: "10:00", end: "18:00" };
const base = "http://localhost:3217";
Object.assign(process.env, {
  NODE_ENV: "production",
  VERCEL_ENV: "development",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:39999",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "dummy-local-anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "fake-service-key",
  TWILIO_ACCOUNT_SID: "fake",
  TWILIO_AUTH_TOKEN: "fake",
  TWILIO_VERIFY_SERVICE_SID: "fake",
  ADMIN_EMAIL: "admin@example.test",
  ADMIN_PASSWORD: "temporary-test-only",
  ADMIN_AUTH_SECRET: "test-secret-for-local-browser-check",
  QR_SIGNING_SECRET: "test-only-local-signing-secret",
  TICKET_ACCESS_SECRET: "dummy-test-access-secret",
  SENDPULSE_SMTP_USER: "",
  SENDPULSE_SMTP_PASSWORD: "",
  SENDPULSE_FROM_EMAIL: "",
  RESEND_API_KEY: "re_local_dummy",
  STAFF_ACCOUNTS:
    process.env.COVRA_LOAD === "six"
      ? ""
      : JSON.stringify({ testGate: "fake-gate-pass" }),
  STAFF_PASSWORD: "fake-gate-pass",
  COVRA_REMINDERS_ENABLED: "false",
  CRON_SECRET: "",
  ADMIN_TOTP_SECRET: "JBSWY3DPEHPK3PXP",
  NEXT_PUBLIC_BASE_URL: base,
  INSTAPAY_HANDLE: "demo@instapay",
  INSTAPAY_LINK: "https://example.test/dummy",
  INSTAPAY_ACCOUNT_NAME: "Test merchant",
  PAYMOB_ENABLED: "true",
  PAYMOB_ALLOW_LIVE: "false",
  PAYMOB_SECRET_KEY: "egy_sk_test_fixture",
  PAYMOB_PUBLIC_KEY: "egy_pk_test_fixture",
  PAYMOB_INTEGRATION_ID: "123,456",
  PAYMOB_HMAC_SECRET: "local-only-fixture",
  NEXT_TELEMETRY_DISABLED: "1",
});
let hold,
  order,
  tickets = [],
  agenda = { published: false, agenda: [], poster: null };
const mail = [];
const browserEvents = [],
  visitSteps = [];
let intention,
  scannerDB,
  sponsors = [],
  pendingRows = [];
const native = global.fetch;
const stub = async (input, opts = {}) => {
  const u = new URL(input.url || input);
  if (u.hostname === "localhost" && u.port === "3217")
    return native(input, opts);
  if (u.hostname !== "127.0.0.1" || u.port !== "39999")
    throw Error("Non-test network blocked");
  const table = u.pathname.split("/").pop();
  const method = opts.method || input.method || "GET";
  const payload = opts.body || input.body;
  const body =
    payload && u.pathname.startsWith("/rest/")
      ? await new Response(payload).json()
      : {};

  const json = Response.json.bind(Response);
  const one = new Headers(opts.headers || input.headers)
    .get("accept")
    ?.includes("vnd.pgrst.object");
  const rows = (r) => json(one ? r : r ? [r] : []);
  if (table === "schedule.json") {
    if (method === "GET") return json(schedule);
    schedule = JSON.parse(payload.toString());
    return json({ Key: "schedule.json" });
  }
  if (table === "paymob_sessions") {
    checkoutSession = body;
    return json([]);
  }
  if (table === "resume_paymob")
    return json(
      body.booking === checkoutSession.order_id
        ? { url: checkoutSession.checkout_url }
        : {},
    );
  if (table === "gate_snapshot")
    return json([
      {
        label: "North desk",
        total: 10,
        recent: 3,
        last_scan: new Date().toISOString(),
      },
    ]);
  if (table === "summit_overview")
    return json({
      capacity: 3000,
      held: 28,
      reserved: 864,
      paid: 836,
      pending: 17,
      overdue: 1,
      arrived: 10,
      revenue: 543400,
      failedMail: 0,
      unissued: 1,
      home: 4102,
      register: 1870,
      checkout: 1254,
      submitted: 626,
      errors: 0,
    });
  if (table === "take_attempt") return json(true);
  if (table === "count_visit") {
    visitSteps.push(body.step);
    return json(null);
  }
  if (table === "activity") {
    if (method === "POST") {
      browserEvents.push(body);
      return json(null);
    }
    const diagnostics = u.searchParams.get("action") === "eq.browser_error";
    return json(
      browserEvents
        .filter((e) => (e.action === "browser_error") === diagnostics)
        .map((e) => ({ ...e, created_at: new Date().toISOString() })),
    );
  }
  if (table === "promo_codes") {
    const code = u.searchParams.get("code")?.slice(3);
    return rows(
      code === "SAVE10" || code === "FREE"
        ? {
            code,
            discount_type: "percentage",
            discount_value: code === "FREE" ? 100 : 10,
          }
        : null,
    );
  }
  if (table === "summit_settings") {
    if (method === "PATCH") Object.assign(agenda, body);
    return rows(
      u.searchParams.has("published") && !agenda.published ? null : agenda,
    );
  }
  if (table === "hold_seats") {
    hold = {
      qty: body.quantity,
      id: body.hold_id,
      promo: body.discount_code,
      amount:
        body.quantity *
        (body.discount_code === "FREE"
          ? 0
          : body.discount_code === "SAVE10"
            ? 585
            : 650),
      expires: new Date(Date.now() + 1200000).toISOString(),
    };
    return json(hold);
  }
  if (table === "seat_holds") return rows(hold);
  if (table === "submit_booking") {
    order = {
      ...body.payload,
      payment_status: body.passes.length ? "paid" : "pending",
      created_at: new Date().toISOString(),
    };
    tickets = body.passes.map((t) => ({
      ...t,
      order_id: order.id,
      is_used: false,
    }));
    return json(true);
  }
  if (table === "confirm_booking") {
    order.payment_status = "paid";
    tickets = body.passes.map((t) => ({
      ...t,
      order_id: order.id,
      is_used: false,
    }));
    return json(true);
  }
  if (table === "sponsor_inquiries") {
    if (method === "POST") {
      const row = {
        ...body[0],
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
      };
      sponsors.push(row);
      return rows(row);
    }
    return json(sponsors);
  }
  if (table === "orders") {
    if (
      u.searchParams.get("select") === "id,replacement_requested,created_at"
    ) {
      const q = u.searchParams;
      assert.equal(q.get("payment_status"), "eq.pending");
      assert.equal(q.get("payment_method"), "eq.instapay");
      assert(q.getAll("instapay_receipt_path").includes("not.is.null"));
      return json(
        [order, ...pendingRows]
          .filter(
            (o) =>
              o &&
              (q.has("user_email")
                ? o.user_email === q.get("user_email").slice(3)
                : q
                    .get("user_phone")
                    ?.slice(4, -1)
                    .split(",")
                    .includes(o.user_phone)) &&
              o.payment_method === "instapay" &&
              o.payment_status === "pending" &&
              o.instapay_receipt_path,
          )
          .map(({ id, replacement_requested, created_at }) => ({
            id,
            replacement_requested,
            created_at,
          })),
      );
    }
    if (
      !order &&
      !one &&
      !u.searchParams.has("id") &&
      u.searchParams.has("order")
    ) {
      return json(
        [7, 4, 8, 12, 5, 10, 14, 11, 3, 8, 5, 10, 4, 6].flatMap((qty, day) =>
          Array.from({ length: qty }, (_, i) => ({
            id: crypto.randomUUID(),
            created_at: new Date(
              Date.now() - day * 86400000 - i * 60000,
            ).toISOString(),
            payment_method: i % 2 ? "instapay" : "paymob",
            payment_status: day === 0 && i === 1 ? "pending" : "paid",
            standard_count: 1,
            total_amount: 650,
          })),
        ),
      );
    }
    if (order && u.searchParams.get("select") === "*,tickets(id)") {
      return json([
        { ...order, tickets },
        ...["01011111111", "+201011111111"].map((instapay_sender, i) => ({
          ...order,
          id: "cccc000" + i + "-1111-4444-8888-000000000000",
          instapay_sender,
          user_email: "sender" + i + "@example.test",
          payment_status: "failed",
          tickets: [],
        })),
        {
          ...order,
          id: "dddd0000-1111-4444-8888-000000000000",
          user_name: "Late settlement",
          payment_status: "failed",
          payment_method: "paymob",
          transaction_id: "test-late",
          tickets: [],
        },
        ...["failed", "failed", "failed", "pending", "pending"].map(
          (status, i) => ({
            ...order,
            id: "bbbb000" + i + "-1111-4444-8888-000000000000",
            payment_status: status,
            payment_method: "paymob",
            instapay_receipt_path: null,
            tickets: [],
          }),
        ),
        {
          ...order,
          id: "abba0123-1111-4444-8888-000000000000",
          user_name: "Delayed test",
          tickets: [],
          created_at: new Date(Date.now() - 8100000).toISOString(),
        },
        {
          ...order,
          id: "ffff0123-1111-4444-8888-000000000000",
          user_name: "Unissued test",
          tickets: [],
          payment_status: "paid",
        },
      ]);
    }
    if (method === "PATCH") Object.assign(order, body);
    return rows(order ? { ...order, tickets } : null);
  }
  if (table === "recovery_ticket_ids")
    return json(tickets.map(({ id }) => ({ id })));
  if (table === "mail_log" && method === "POST") return json(body);
  if (table === "mail_log" && method === "PATCH")
    return json([{ id: "claimed" }]);
  if (table === "mail_log" && u.searchParams.get("kind") === "eq.tickets")
    return json([{ order_id: order.id, state: "accepted" }]);
  if (
    table === "mail_log" &&
    method === "GET" &&
    u.searchParams.get("state") === "eq.waiting" &&
    u.searchParams.get("limit") === "30"
  )
    return json([
      {
        id: "waiting",
        order_id: "abc45678-1234-1234-1234-123456789012",
        kind: "guest:private-id",
        state: "waiting",
        provider_id: "pending:private-id",
      },
    ]);
  if (table === "mail_log" && method === "GET" && !u.searchParams.has("state"))
    return json([
      {
        id: "first",
        order_id: "12345678-1234-1234-1234-123456789012",
        kind: "tickets",
        state: "accepted",
        provider_id: "sp:<test@example.test>",
      },
      {
        id: "second",
        order_id: "12345678-1234-1234-1234-123456789013",
        kind: "receipt",
        state: "accepted",
        provider_id: "resend-example",
      },
    ]);
  if (table === "tickets") {
    if (
      u.searchParams
        .get("select")
        ?.includes("orders!inner(user_name,user_email,payment_status)")
    )
      return json(
        tickets.map((t, i) => ({
          ...t,
          ticket_index: i,
          created_at: order.created_at,
          orders: order,
        })),
      );
    if (
      u.searchParams.get("select") ===
      "id,qr_code,order:orders!inner(payment_status)"
    ) {
      const params = u.searchParams;
      if (
        params.get("order.payment_status") !== "eq.paid" ||
        params.get("revoked_at") !== "is.null"
      )
        return json({ message: "Unsafe lookup" }, { status: 400 });
      if (order.payment_status !== "paid") return json([]);
      const buyer = params.get("order.user_email") === "eq." + order.user_email;
      const guest = params.get("guest_email") === "eq." + order.user_email;
      const result =
        buyer || params.get("id")?.startsWith("in.(")
          ? tickets
          : guest
            ? tickets.slice(0, 1)
            : [];
      return json([
        ...result.filter((t) => !t.revoked_at),
        { id: crypto.randomUUID(), qr_code: "  " },
      ]);
    }
    const id = u.searchParams.get("id")?.slice(3);
    if (scannerDB) return scannerDB(id, method, body, u.searchParams, rows);
    if (!id) return json(tickets);
    const t = tickets.find((x) => x.id === id);
    if (method === "PATCH") Object.assign(t, body);
    return rows({ ...t, order });
  }
  if (u.pathname.startsWith("/storage/")) return json({ Key: "dummy" });
  return json([]);
};

// Browser Auto Dark can change the painted pixels without changing computed CSS.
async function checkPalette(page, region, name) {
  const meta = page.locator('head meta[name="color-scheme"]');
  assert.equal(await meta.getAttribute("content"), "only light");
  const cdp = await page.context().newCDPSession(page);
  const snap = () => region.screenshot({ animations: "disabled" });
  try {
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    await page.evaluate(() => document.fonts.ready);
    const light = await snap();
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    assert(light.equals(await snap()), name + " changed in dark mode");
    await cdp.send("Emulation.setAutoDarkModeOverride", { enabled: true });
    assert(light.equals(await snap()), name + " changed in Auto Dark");
    console.log(name + " matches in light, dark and Auto Dark modes");
  } finally {
    await cdp.send("Emulation.setAutoDarkModeOverride", {});
    await cdp.detach();
    await page.emulateMedia({ colorScheme: null, reducedMotion: null });
  }
}

(async () => {
  const mock = http.createServer(async (req, res) => {
    try {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const response = await stub("http://127.0.0.1:39999" + req.url, {
        headers: req.headers,
        method: req.method,
        body: chunks.length ? Buffer.concat(chunks) : undefined,
      });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (err) {
      console.log(err.message);
      res.writeHead(500);
      res.end();
    }
  });
  await new Promise((r) => mock.listen(39999, "127.0.0.1", r));
  global.fetch = async (input, opts) => {
    const u = new URL(input.url || input);
    if (u.href === "https://accept.paymob.com/v1/intention/") {
      intention = await new Response(opts?.body || input.body).json();
      return Response.json(
        { intention_order_id: 901, client_secret: "fixture-secret" },
        { status: 201 },
      );
    }
    if (u.hostname === "verify.twilio.com") {
      const params = new URLSearchParams(
        await new Response(opts?.body || input.body).text(),
      );
      return Response.json({
        status: params.get("Code") === "123456" ? "approved" : "pending",
        to: "+201012345678",
      });
    }
    if (u.hostname === "api.resend.com") {
      const body = await new Response(opts?.body || input.body).json();
      mail.push(body);
      return Response.json({ id: crypto.randomUUID() });
    }
    if (u.hostname === "127.0.0.1" || u.hostname === "localhost")
      return native(input, opts);
    throw Error("External service disabled");
  };
  const app = next({ dev: false, dir: process.cwd(), hostname: "localhost" });
  await app.prepare();
  const server = http.createServer(app.getRequestHandler());
  await new Promise((r) => server.listen(3217, "127.0.0.1", r));
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH ||
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    await page.route("**/*", (route) =>
      new URL(route.request().url()).origin === base
        ? route.continue()
        : route.abort(),
    );
    page.setDefaultTimeout(18000);
    page.on("pageerror", (e) => console.log("client", e.message.slice(0, 160)));
    page.on("response", async (r) => {
      if (r.status() >= 400 && r.url().includes("/api/"))
        console.log(
          "api",
          r.status(),
          (await r.text().catch(() => "")).slice(0, 100),
        );
    });
    const shot = async (target, name, fullPage = true) => {
      if (!process.env.COVRA_PREVIEW_DIR) return;
      await target.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.images]
            .filter((i) => i.getClientRects().length > 0)
            .map((i) => {
              i.loading = "eager";
              return i.decode().catch(() => {});
            }),
        );
      });
      await target.screenshot({
        path: require("node:path").join(
          process.env.COVRA_PREVIEW_DIR,
          name + ".png",
        ),
        fullPage,
        animations: "disabled",
      });
    };
    const pairShot = async (target, name) => {
      if (!process.env.COVRA_PREVIEW_DIR) return;
      const original = target.viewportSize();
      try {
        await target.setViewportSize({ width: 390, height: 844 });
        await shot(target, name);
        await target.setViewportSize({ width: 1366, height: 900 });
        await shot(target, name + "-desktop");
      } finally {
        await target.setViewportSize(original);
      }
    };
    for (const [from, to] of [
      ["/registration", "/register"],
      ["/partnership", "/sponsor"],
      ["/partners", "/sponsor"],
      ["/be-a-sponsor", "/sponsor"],
      ["/favicon.ico", "/media/icon.png"],
    ]) {
      const r = await page.request.get(base + from + "?utm_source=ig", {
        maxRedirects: 0,
      });
      assert.equal(r.status(), 307, from);
      const link = new URL(r.headers().location, base);
      assert.equal(link.pathname, to);
      assert.equal(link.searchParams.get("utm_source"), "ig");
    }
    assert.equal((await page.request.get(base + "/meta.json")).status(), 200);
    assert.equal(
      (
        await page.request.post(base + "/api/promo/validate", {
          data: { code: "bad", quantity: 1 },
        })
      ).status(),
      404,
    );
    await page.goto(base + "/my-tickets?email=private%40example.test");
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => {
      const fire = () =>
        window.dispatchEvent(
          new ErrorEvent("error", {
            error: new TypeError("private@example.test"),
            filename:
              location.origin +
              "/_next/static/chunks/demo-1234567890abcdef.js?secret=private",
            lineno: 12,
            colno: 34,
          }),
        );
      fire();
      fire();
      window.dispatchEvent(
        new PromiseRejectionEvent("unhandledrejection", {
          promise: Promise.resolve(),
          reason: new Error("Failed to fetch private@example.test"),
        }),
      );
    });
    const reports = () =>
      browserEvents.filter((e) => e.action === "browser_error");
    for (let i = 0; i < 60 && reports().length < 2; i++)
      await page.waitForTimeout(80);
    assert.equal(reports().length, 2);
    assert(reports().every((e) => e.subject === "Ticket lookup"));
    assert(
      reports().some((e) =>
        /TypeError.*Mobile.*1234567890abcdef 12:34/.test(e.detail),
      ),
    );
    assert(reports().some((e) => e.detail.includes("Network")));
    assert.doesNotMatch(
      JSON.stringify(reports()),
      /private|example|secret|my-tickets|@/,
    );
    const eventData = {
      screen: "Home",
      kind: "Promise",
      cause: "Network",
      browser: "Other",
      layout: "Mobile",
      language: "en",
      source: "Unknown",
      line: 0,
      column: 0,
    };
    for (const options of [
      { data: { ...eventData, message: "private" } },
      { data: eventData, headers: { dnt: "1" } },
      { data: eventData, headers: { "sec-fetch-site": "cross-site" } },
    ])
      await page.request.post(base + "/api/count", options);
    assert.equal(reports().length, 2);
    await page.request.post(base + "/api/count", { data: "error" });
    assert.equal(visitSteps.filter((s) => s === "error").length, 3);
    console.log(
      "Shared links, old tabs, private diagnostics and duplicate suppression passed",
    );
    const admin = await browser.newContext();
    const login = await admin.request.post(base + "/api/admin/login", {
      data: {
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
        otp: new (require("otpauth").TOTP)({
          secret: process.env.ADMIN_TOTP_SECRET,
        }).generate(),
      },
    });
    assert.equal(login.status(), 200);
    for (const endpoint of ["referral-links", "promo-codes"]) {
      const path = base + "/api/admin/" + endpoint;
      assert.equal((await page.request.post(path, { data: {} })).status(), 401);
      const rejected = await admin.request.post(path, {
        data: { code: "", name: "" },
      });
      assert.equal(rejected.status(), 400, endpoint);
      assert((await rejected.json()).error);
    }
    console.log("Admin form validation and access passed");
    const agendaUrl = base + "/api/admin/agenda";
    assert.equal((await page.request.get(agendaUrl)).status(), 401);
    const protectedReads = [
      "/api/admin/operations",
      "/api/admin/orders",
      "/api/admin/backup",
      "/api/admin/agenda",
    ];
    for (const path of protectedReads)
      assert.equal((await page.request.get(base + path)).status(), 401, path);
    for (const path of [
      "/api/staff/check-in",
      "/api/staff/search",
      "/api/ticket/verify",
    ])
      assert.equal(
        (await page.request.post(base + path, { data: {} })).status(),
        401,
        path,
      );
    for (const path of ["/admin", "/admin/tickets", "/admin/orders"]) {
      const res = await page.request.get(base + path);
      assert.equal(new URL(res.url()).pathname, "/admin/login", path);
    }
    console.log("Guest access boundaries passed");
    const dashboard = await admin.newPage();
    dashboard.setDefaultTimeout(10000);
    await dashboard.route("**/*", (route) =>
      new URL(route.request().url()).origin === base
        ? route.continue()
        : route.abort(),
    );
    await dashboard.goto(base + "/admin");
    await dashboard.getByText("Review queue").waitFor();
    const adminShot = (name) => shot(dashboard, name, false);
    await dashboard.setViewportSize({ width: 1440, height: 1000 });
    await checkPalette(dashboard, dashboard.locator(".ops-nav"), "Dashboard");
    await adminShot("dashboard");
    await dashboard.getByLabel("Sales period").selectOption("7");
    assert.equal(await dashboard.locator(".bars > div").count(), 7);
    const tab = (label) =>
      dashboard
        .locator(".ops-nav")
        .getByRole("button", { name: label, exact: true })
        .click();
    await tab("Gate activity");
    await dashboard.getByText("North desk").waitFor();
    await adminShot("ops-gates");
    assert.equal(
      await dashboard
        .getByRole("link", { name: /Unused tickets/ })
        .getAttribute("href"),
      "/admin/tickets?view=unused",
    );
    await tab("Payments");
    await dashboard.getByText("Gross payments · EGP").waitFor();
    await adminShot("ops-payments");
    await tab("Reports");
    await dashboard.locator("#reports").waitFor();
    await adminShot("ops-reports");
    await tab("Readiness");
    await dashboard.getByText("Service configuration").waitFor();
    await adminShot("readiness");
    await tab("Activity");
    await dashboard
      .getByText("Browser errors · latest 25", { exact: true })
      .click();
    await dashboard
      .getByText(/Script · TypeError/)
      .first()
      .waitFor();
    await adminShot("ops-activity");
    await tab("Overview");
    await dashboard
      .getByRole("button", { name: "tickets", exact: true })
      .click();
    await dashboard
      .getByRole("button", { name: "Email delivery", exact: true })
      .click();
    await dashboard.locator("#delivery[open]").waitFor();
    const logSearch = dashboard.getByLabel("Search email log");
    await dashboard.getByText("1 waiting for delivery").waitFor();
    await logSearch.fill("waiting");
    assert.equal(
      await dashboard
        .locator("#delivery")
        .getByRole("button", { name: "Check Resend" })
        .count(),
      0,
    );
    assert(
      !(await dashboard.locator("#delivery").innerText()).includes(
        "private-id",
      ),
    );
    await logSearch.fill("sendpulse");
    assert.equal(
      await dashboard
        .getByRole("link", { name: "SendPulse history ↗", exact: true })
        .getAttribute("href"),
      "https://login.sendpulse.com/smtp/statistic/my-index/show/statlist/",
    );
    assert.equal(
      await dashboard
        .getByRole("button", { name: "Check Resend", exact: true })
        .count(),
      0,
    );
    await logSearch.fill("resend");
    await dashboard
      .getByRole("button", { name: "Check Resend", exact: true })
      .waitFor();
    await logSearch.fill("");
    await adminShot("ops-delivery");
    await dashboard.getByRole("button", { name: /Reminder capacity/ }).click();
    await dashboard.getByText("Service configuration").waitFor();
    await tab("Overview");
    await dashboard.evaluate(() => window.scrollTo(0, 0));
    await dashboard.waitForTimeout(600);
    await dashboard.setViewportSize({ width: 390, height: 844 });
    await adminShot("admin-mobile");
    await dashboard.setViewportSize({ width: 1280, height: 850 });
    await tab("Event setup");
    const scheduleURL = base + "/api/schedule";
    assert.equal(
      (await page.request.post(scheduleURL, { data: schedule })).status(),
      401,
    );
    assert.equal(
      (
        await admin.request.post(scheduleURL, {
          data: { ...schedule, start: "08:00" },
        })
      ).status(),
      400,
    );
    await dashboard.getByLabel("Doors open").fill("08:15");
    await dashboard.getByLabel("Summit starts").fill("09:45");
    await dashboard.getByLabel("Summit ends").fill("17:30");
    await dashboard.getByRole("button", { name: "Save event times" }).click();
    await dashboard.getByText("Times saved.", { exact: false }).waitFor();
    await adminShot("ops-setup");
    const ics = await (await page.request.get(base + "/calendar.ics")).text();
    assert(
      ics.includes("DTSTART:20270130T074500Z") &&
        ics.includes("DTEND:20270130T153000Z") &&
        ics.includes("8:15 AM"),
    );
    const unfolded = ics.replace(/\r\n /g, "");
    const palace =
      "Sultan Hussein Kamel Palace, 30 El-Orouba Street, Heliopolis, Cairo, Egypt";
    const mapURL = "https://maps.app.goo.gl/GifhGVLbdc3GxsDb6";
    assert(unfolded.includes("GEO:30.0887613;31.3292584"));
    assert(unfolded.includes("LOCATION:" + palace.replaceAll(",", "\\,")));
    assert(unfolded.includes("URL:" + mapURL));
    assert(ics.split("\r\n").every((line) => Buffer.byteLength(line) <= 75));
    console.log("Admin time controls and Cairo calendar passed");
    const editor = dashboard
      .locator("details")
      .filter({ has: dashboard.locator("summary", { hasText: "Agenda ·" }) })
      .first();
    await editor.locator("summary").click();
    await editor.getByRole("button", { name: "+ Add session" }).click();
    await editor.getByLabel("Session title").fill("Test session");
    await editor.getByLabel("العنوان").fill("جلسة تجريبية");
    const postAgenda = async (published) => {
      const visible = published === "yes";
      await editor
        .getByText(visible ? "Publish agenda" : "Save privately", {
          exact: true,
        })
        .click();
      await editor
        .getByText(
          visible
            ? "Published on the homepage."
            : "Saved privately. Hidden on the homepage.",
        )
        .waitFor();
      if (!visible && process.env.COVRA_PREVIEW_DIR) {
        await editor.screenshot({
          path: require("node:path").join(
            process.env.COVRA_PREVIEW_DIR,
            "agenda.png",
          ),
        });
      }
    };
    await postAgenda("no");
    await page.goto(base);
    await checkPalette(page, page.locator("#people"), "Mobile homepage");
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    const checkHeroTimer = async () => {
      const clock = page.locator(".lab-clock");
      await clock.getByRole("timer").waitFor();
      assert.equal(await clock.locator('[role="timer"] strong').count(), 4);
      assert.doesNotMatch(
        await clock.innerText(),
        /Doors|Starts\s+\d|الدخول|البداية/,
      );
      const photo = await page.locator(".lab-art").boundingBox();
      const bar = await clock.boundingBox();
      assert(Math.abs(photo.y + photo.height - bar.y) <= 1);
    };
    const checkShortPhones = async () => {
      const original = page.viewportSize();
      for (const [width, height] of [
        [320, 568],
        [375, 667],
      ]) {
        await page.setViewportSize({ width, height });
        await checkHeroTimer();
        const timer = await page.locator(".lab-clock").boundingBox();
        const booking = await page.locator(".fixed a.cv-btn").boundingBox();
        assert(
          timer.y + timer.height <= booking.y + 1,
          "Booking covers countdown at " + width,
        );
      }
      await page.setViewportSize(original);
    };
    await checkHeroTimer();
    await checkShortPhones();
    assert.match(
      await page.locator("#venue").innerText(),
      /Doors open at 8:15 AM/,
    );
    assert.equal(
      await page
        .locator("#agenda,a[href='#agenda'],#speakers,#sponsors")
        .count(),
      0,
    );
    assert(
      !/2000|2,000|3000|3,000|Test session/.test(
        await page.locator("body").innerText(),
      ),
    );
    const fits = async () =>
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    const capture = (name, fullPage = true) => shot(page, name, fullPage);
    await fits();
    if (process.env.COVRA_PREVIEW_DIR) {
      await page.setViewportSize({ width: 1366, height: 880 });
      await capture("home", false);
      await capture("home-full");
      await page.locator("#venue").screenshot({
        path: require("node:path").join(
          process.env.COVRA_PREVIEW_DIR,
          "directions.png",
        ),
      });
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.setViewportSize({ width: 390, height: 844 });
    }
    assert.equal(
      await page.locator("#venue h2").innerText(),
      "Sultan Hussein Kamel Palace",
    );
    assert.equal(
      await page.locator("#venue a.cv-btn").getAttribute("href"),
      mapURL,
    );
    const calendar = new URL(
      await page
        .locator("#venue a[href^='https://calendar.google.com']")
        .getAttribute("href"),
    );
    assert.equal(calendar.searchParams.get("location"), palace);
    await capture("mobile-en", false);
    await page.getByRole("button", { name: "عربي" }).click();
    await page.locator("html[dir=rtl]").waitFor();
    await checkHeroTimer();
    await checkShortPhones();
    assert.equal(await page.getByText("Before you book").count(), 0);
    assert.equal(
      await page.locator("#venue h2").innerText(),
      "قصر السلطان حسين كامل",
    );
    assert(
      (await page.locator("#venue").innerText()).includes("٣٠ شارع العروبة"),
    );
    await capture("mobile-ar", false);
    await fits();
    await page.getByRole("button", { name: "EN", exact: true }).click();
    await postAgenda("yes");
    await page.reload();
    await page.locator("#agenda").waitFor({ timeout: 12000 });
    await page.getByLabel("Search sessions").fill("xxnomatch");
    await page.getByText(/No matches/).click();
    await page.getByRole("button", { name: "Save session" }).first().click();
    await page.getByText("My saved sessions").click();
    assert.equal(await page.locator(".agenda-slot").count(), 1);
    await postAgenda("no");
    await page.reload();
    assert.equal(await page.locator("#agenda, a[href='#agenda']").count(), 0);
    const poster = await admin.request.post(agendaUrl, {
      multipart: {
        published: "yes",
        agenda: "[]",
        poster: {
          name: "poster.png",
          mimeType: "image/png",
          buffer: require("node:fs").readFileSync("public/media/icon.png"),
        },
      },
    });
    assert.equal(poster.status(), 200);
    await page.reload();
    await page.locator("#agenda img").waitFor({ timeout: 5000 });
    const empty = await admin.request.post(agendaUrl, {
      multipart: { published: "yes", agenda: "[]", remove: "on" },
    });
    assert.equal((await empty.json()).published, false);
    await page.reload();
    assert.equal(await page.locator("#agenda, a[href='#agenda']").count(), 0);
    console.log(
      "Private draft, published timeline and poster, empty agenda and mobile RTL passed",
    );
    await page.locator(".sponsor-call a").click();
    await page.getByRole("heading", { name: "Be a Sponsor" }).waitFor();
    for (const [key, value] of Object.entries({
      name: "Test Partner",
      email: "contact@example.test",
      phone: "٠١٠١٢٣٤٥٦٧٨",
      company: "Fixture Co",
    }))
      await page.fill("[name=" + key + "]", value);
    await fits();
    await capture("sponsor");
    await page.getByRole("button", { name: "Send inquiry" }).click();
    await page.getByText("Request received").waitFor();
    await capture("sponsor-sent");
    const inbox = await admin.request.get(
      base + "/api/admin/sponsor-inquiries",
    );
    assert.equal((await inbox.json()).inquiries[0].company, "Fixture Co");
    assert.equal(sponsors.length, 1);
    console.log("Sponsorship request received by admin inbox");
    schedule = { doors: "09:00", start: "10:00", end: "18:00" };
    await page.goto(base);
    await page.locator('a[href="/register"]:visible').first().click();
    await page.waitForURL("**/register");
    await page.locator('[name="tel"]').waitFor();
    await capture("registration");
    if (process.env.COVRA_PREVIEW_DIR) {
      await page.setViewportSize({ width: 1366, height: 880 });
      await capture("booking-desktop", false);
    }
    await page.setViewportSize({ width: 320, height: 720 });
    await fits();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Add ticket" }).click();
    await page.fill('[name="name"]', "Test Customer");
    await page.fill('[name="email"]', "buyer@example.test");
    await page.fill('[name="tel"]', "01012345678");
    await pairShot(page, "registration-group");
    await page.getByText("Continue to payment", { exact: false }).click();
    await page.getByText("Edit", { exact: true }).click();

    await page.waitForURL("**/register");
    await page.getByText("Continue to payment", { exact: false }).waitFor();
    assert.equal(await page.inputValue('[name="email"]'), "buyer@example.test");
    await page.getByText("Continue to payment", { exact: false }).click();
    await page
      .getByRole("checkbox", { name: /checked my ticket email/ })
      .check();
    await page.getByText("Have a promo code?").click();
    await pairShot(page, "review");
    const promo = page.getByLabel("Promo code", { exact: true });
    const invalidQuote = page.waitForResponse((res) =>
      res.url().endsWith("/api/promo/validate"),
    );
    await promo.fill("bad");
    assert.equal((await invalidQuote).status(), 200);
    await page.waitForTimeout(120);
    assert.equal(
      await page.getByText("Code unavailable for this booking.").count(),
      0,
    );
    await promo.press("Enter");
    await page.getByText("Code unavailable for this booking.").waitFor();
    await capture("promo-invalid");
    assert(
      await page.getByText("Check availability", { exact: false }).isDisabled(),
    );
    await promo.fill("save10");
    await page.getByText("Code applied. You save 130 EGP.").waitFor();
    await capture("promo10");
    assert((await page.locator("body").innerText()).includes("1170"));
    await promo.fill("FREE");
    await page.getByRole("button", { name: "Apply", exact: true }).click();
    await page.getByText("Code applied. You save 1300 EGP.").waitFor();
    await capture("promo-free");
    assert(!hold);
    await page.getByText("Remove code").click();
    console.log(
      "Invalid, discounted and free codes checked without reserving seats",
    );
    await page.getByText("Check availability", { exact: false }).click();
    await page.getByText("Paymob Test Mode", { exact: false }).waitFor();
    assert(await page.locator('input[value="paymob"]').isChecked());
    await page.setViewportSize({ width: 1280, height: 840 });
    const choice = page.locator("label:has(input[name=payment-choice])");
    assert(
      (await choice.first().boundingBox()).x >
        (await choice.last().boundingBox()).x,
    );
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(hold.amount, 1300);
    await page.getByText("CV-" + hold.id.slice(0, 8).toUpperCase()).waitFor();
    await checkPalette(page, choice.first(), "Payment choice");
    await pairShot(page, "checkout");
    await fits();
    await page.locator("label").filter({ hasText: "Paymob" }).first().click();
    await page.getByText("Paymob Test Mode", { exact: false }).waitFor();
    await page.locator("label").filter({ hasText: "InstaPay" }).first().click();
    await page.getByText("Test merchant").waitFor();
    await pairShot(page, "instapay");
    const markTransfer = () =>
      page.evaluate(() => sessionStorage.setItem("cv-transfer", "started"));
    await markTransfer();
    await page.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await page.getByText(/Already transferred\? Upload the receipt/).waitFor();
    await markTransfer();
    await page.reload();
    await page.getByText("Test merchant").waitFor();
    await page.getByText(/Already transferred\? Upload the receipt/).waitFor();
    await page.waitForFunction(() => {
      const y = document
        .getElementById("submit-receipt")
        ?.getBoundingClientRect().top;
      return y > 0 && y < innerHeight;
    });
    assert(await page.locator('input[value="instapay"]').isChecked());
    const upload = async () => {
      await page
        .locator("input[type=file]")
        .setInputFiles("public/media/icon.png");
      await page.fill('[name="sender"]', "Test Buyer");
      await page.fill('[name="reference"]', "ABC12345678");
      await page.fill('[name="amount"]', "1300");
      await page.locator("img[alt='Receipt preview']").waitFor();
    };
    await upload();
    await page
      .getByText("Check the details and fill", { exact: false })
      .waitFor({ timeout: 35000 });
    console.log("Local OCR worker loaded and read a test image");
    await pairShot(page, "receipt");
    await page.getByText("Submit for review").click();
    await page.getByRole("heading", { name: "Under review" }).waitFor();
    await page.getByText("Copy reference").click();
    await dashboard.getByText("Review InstaPay").click();
    await dashboard.getByRole("button", { name: "InstaPay queue" }).waitFor();
    assert.equal(
      await dashboard.locator("select").first().inputValue(),
      "instapay_pending",
    );
    const ref = "CV-" + order.id.slice(0, 8).toUpperCase();
    await dashboard
      .getByPlaceholder("CV- reference", { exact: false })
      .fill(ref);
    await dashboard.getByText(ref, { exact: true }).last().waitFor();
    await dashboard.setViewportSize({ width: 390, height: 844 });
    await dashboard.getByText(ref, { exact: true }).first().waitFor();
    await dashboard
      .getByText(ref, { exact: true })
      .first()
      .scrollIntoViewIfNeeded();
    await dashboard.evaluate(() =>
      window.scrollTo({ top: 0, behavior: "instant" }),
    );
    await adminShot("orders-mobile");
    assert(
      await dashboard.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await dashboard.getByRole("button", { name: "Over 2 hours" }).click();
    await dashboard.getByText("No matching orders.").waitFor();
    await dashboard.getByRole("button", { name: "Clear filters" }).click();
    const repeated = dashboard
      .locator("summary:visible")
      .filter({ hasText: "Failed × 3" });
    await dashboard
      .locator("summary:visible")
      .filter({ hasText: "Failed × 2" })
      .waitFor();
    await dashboard
      .getByText("Late settlement", { exact: true })
      .first()
      .waitFor();
    await repeated.click();
    await dashboard
      .locator("details[open]:visible button")
      .filter({ hasText: "CV-BBBB0001" })
      .waitFor();
    await repeated.click();
    await dashboard
      .locator("summary:visible")
      .filter({ hasText: "Pending × 2" })
      .waitFor();
    await dashboard.setViewportSize({ width: 1366, height: 768 });
    await dashboard.evaluate(() =>
      window.scrollTo({ top: 0, behavior: "instant" }),
    );
    await dashboard.waitForTimeout(300);
    await adminShot("orders-desktop");
    const checkNav = await admin.newPage();
    await checkNav.setViewportSize({ width: 1280, height: 800 });
    await checkNav.route("**/*", (r) =>
      new URL(r.request().url()).origin === base ? r.continue() : r.abort(),
    );
    for (const section of [
      "speakers",
      "sponsors",
      "sponsor-inquiries",
      "promo-codes",
      "referral-links",
    ]) {
      await checkNav.goto(base + "/admin/" + section);
      const active = checkNav.locator(
        '.board > header nav a[aria-current="page"]',
      );
      await active.waitFor({ timeout: 9000 });
      await shot(checkNav, "admin-" + section, false);
      assert.equal(await active.getAttribute("href"), "/admin/" + section);
      assert.equal(
        await checkNav
          .locator("header")
          .first()
          .evaluate((el) => getComputedStyle(el).position),
        "fixed",
      );
    }
    await checkNav.close();
    assert.equal(
      await dashboard
        .locator(".board > header")
        .evaluate((el) => getComputedStyle(el).position),
      "fixed",
    );
    assert(
      await dashboard
        .locator(".order-table")
        .evaluate(
          (el) => el.parentElement.scrollWidth <= el.parentElement.clientWidth,
        ),
    );
    assert(
      await dashboard.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await repeated.click();
    assert.equal(
      await dashboard
        .locator("details[open]:visible button")
        .filter({ hasText: "CV-BBBB" })
        .count(),
      3,
    );
    await repeated.click();
    await dashboard.setViewportSize({ width: 390, height: 844 });
    await dashboard.getByText(ref, { exact: true }).first().waitFor();
    await dashboard.getByRole("button", { name: "Over 2 hours" }).click();
    await dashboard
      .getByText("Delayed test", { exact: true })
      .first()
      .waitFor();
    assert.equal(await dashboard.getByText(ref, { exact: true }).count(), 0);
    await dashboard
      .getByRole("button", { name: "Paid without tickets" })
      .click();
    await dashboard
      .getByText("Unissued test", { exact: true })
      .first()
      .waitFor();
    assert.equal(
      await dashboard.getByText("Delayed test", { exact: true }).count(),
      0,
    );
    console.log(
      "Dashboard, review queue, reference lookup and overdue filter passed",
    );
    const stranger = await browser.newContext();
    assert.equal(
      (
        await stranger.request.get(
          base + "/api/orders/" + order.id + "/tickets",
        )
      ).status(),
      403,
    );
    for (const path of [
      "/checkout/complete?order=",
      "/tickets/success?orderId=",
    ]) {
      const r = await page.request.get(base + path + order.id, {
        maxRedirects: 0,
      });
      assert([307, 308].includes(r.status()));
      assert.equal(
        new URL(r.headers().location, base).pathname,
        "/order/" + order.id,
      );
    }
    const change = async (action) =>
      assert.equal(
        (
          await admin.request.patch(base + "/api/admin/orders", {
            data: {
              action,
              orderId: order.id,
              note: "Please send the full receipt",
            },
          })
        ).status(),
        200,
      );
    await change("request_replacement");
    await page.getByText("Refresh status").click();
    await page.getByText("New receipt needed").waitFor();
    await capture("replacement");
    await upload();
    await page.getByText("Replace receipt", { exact: true }).click();
    await page.getByRole("heading", { name: "Under review" }).waitFor();
    console.log(
      "2 passes, hold reload, receipt replacement and access scope passed",
    );
    await pairShot(page, "under-review");
    const beforeLookup = mail.length;
    assert.equal(
      (
        await page.request.post(base + "/api/tickets/lookup", {
          data: { email: order.user_email, action: "links" },
        })
      ).status(),
      200,
    );
    assert.equal(mail.length, beforeLookup + 1);
    assert(mail.at(-1).html.includes("/access/order/" + order.id));
    assert(!mail.at(-1).html.includes("/access/ticket/"));
    const client = await browser.newPage({
      viewport: { width: 360, height: 740 },
    });
    client.setDefaultTimeout(10000);
    await client.goto(base + "/my-tickets");
    const lookup = async () => {
      await client.getByLabel("Booking email").fill(order.user_email);
      await client.getByText("Send a code to open here").click();
      const field = client.getByLabel(/6-digit email code/);
      await field.waitFor();
      await shot(client, "recovery-code");
      const pin = mail.at(-1).text.match(/[0-9]{6}/)[0];
      await field.fill(pin);
      await client.getByText("Verify and open").click();
    };
    await lookup();
    await client.locator(".review-link").waitFor();
    assert.equal(
      await client.locator("a[href*='/access/ticket/'],img[alt='QR']").count(),
      0,
    );
    if (process.env.COVRA_PREVIEW_DIR)
      await client.screenshot({
        path: process.env.COVRA_PREVIEW_DIR + "/pending-recovery.png",
        fullPage: true,
      });
    const phoneLookup = async (code) =>
      client.request.post(base + "/api/tickets/phone", {
        data: { phone: "01012345678", code, action: "check" },
      });
    assert.equal((await phoneLookup("000000")).status(), 400);
    const fromPhone = await (await phoneLookup("123456")).json();
    assert.equal(fromPhone.tickets.length, 0);
    assert.equal(fromPhone.reviews.length, 1);
    assert(
      fromPhone.reviews[0].url.startsWith(
        base + "/api/access/order/" + order.id + "?",
      ),
    );
    await client.locator(".review-link").click();
    await client.getByRole("heading", { name: "Under review" }).waitFor();
    console.log(
      "InstaPay recovery via private link and email code, pending without QR passed",
    );
    await change("mark_paid");
    await page.getByText("Your tickets are ready").waitFor();
    await page.reload();
    const links = page.locator("a[href^='/ticket/']");
    await links.first().waitFor();
    assert.equal(await links.count(), 2);
    pendingRows = [
      {
        ...order,
        id: crypto.randomUUID(),
        payment_status: "pending",
        replacement_requested: true,
      },
      {
        ...order,
        id: crypto.randomUUID(),
        payment_status: "pending",
        user_email: "other@example.test",
        user_phone: "01111111111",
      },
      { ...order, id: crypto.randomUUID(), payment_status: "failed" },
      {
        ...order,
        id: crypto.randomUUID(),
        payment_status: "pending",
        instapay_receipt_path: null,
      },
    ];
    await client.goto(base + "/my-tickets");
    await lookup();
    await client.getByText("New receipt needed").waitFor();
    assert.equal(await client.locator(".review-link").count(), 1);
    assert.equal(await client.locator("a[href*='/access/ticket/']").count(), 2);
    if (process.env.COVRA_PREVIEW_DIR)
      await client.screenshot({
        path: process.env.COVRA_PREVIEW_DIR + "/mixed-recovery.png",
        fullPage: true,
      });
    await client.getByRole("button", { name: "Text me a code" }).click();
    await client
      .getByLabel("Mobile number used when booking")
      .fill("٠١٠١٢٣٤٥٦٧٨");
    await client.getByRole("button", { name: "Send SMS code" }).click();
    await client.getByLabel("Verification code").fill("١٢٣٤٥٦");
    await client
      .getByRole("button", { name: "Verify and open tickets" })
      .click();
    await client.getByText("New receipt needed").waitFor();
    assert.equal(await client.locator(".review-link").count(), 1);
    assert.equal(await client.locator("a[href*='/access/ticket/']").count(), 2);
    console.log(
      "SMS test: confirmed passes and pending receipt only after verified mobile",
    );
    await client.close();
    pendingRows = [];
    console.log(
      "Mixed confirmed and replacement recovery with buyer isolation passed",
    );
    await pairShot(page, "confirmed");
    await links.first().click();
    await page.locator("img[alt=QR]").waitFor();
    await page.getByRole("button", { name: /Enlarge QR/ }).click();
    await page.locator("dialog[open]").waitFor();
    await checkPalette(page, page.locator("dialog[open]"), "Ticket QR");
    await capture("qr-large", false);
    const largeCode = await page.locator("dialog[open] img").screenshot();
    await page.keyboard.press("Escape");
    const smallCode = await page.locator("img[alt=QR]").screenshot();
    const storedQR = await page.locator("img[alt=QR]").getAttribute("src");
    await page.context().setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
    await page.getByText(/Showing the last loaded pass/).waitFor();
    await capture("offline-ticket", false);
    assert.equal(
      await page.locator("img[alt=QR]").getAttribute("src"),
      storedQR,
    );
    await page.context().setOffline(false);
    await page
      .getByText(/Showing the last loaded pass/)
      .waitFor({ state: "hidden" });
    console.log("Open pass preserved through loss of connection and reconnect");
    await dashboard.setViewportSize({ width: 1366, height: 800 });
    const overview = async () => {
      await dashboard.goto(base + "/admin");
      await dashboard.getByText("Review queue").waitFor();
    };
    for (const [label, filter] of [
      ["Pending orders", "pending"],
      ["InstaPay over 2h", "overdue"],
      ["Paid without tickets", "unissued"],
      ["Review InstaPay", "instapay_pending"],
      ["Revenue · EGP", "paid"],
      ["All orders", "all"],
    ]) {
      await overview();
      await dashboard
        .getByRole("link", { name: new RegExp("^" + label) })
        .first()
        .click();
      await dashboard.locator("#filter-status").waitFor();
      assert.equal(
        await dashboard.locator("#filter-status").inputValue(),
        filter,
        label,
      );
    }
    await overview();
    await tab("Payments");
    for (const [selector, filter] of [
      [".board-actions", "paymob"],
      ["#payments", "paymob_pending"],
      ["#payments", "paymob_late"],
    ]) {
      if (selector === "#payments")
        await dashboard.locator("#payments summary").click();
      await dashboard
        .locator(
          selector + ' a[href="/admin/orders?view=' + filter + '"]:visible',
        )
        .first()
        .click();
      await dashboard.locator("#filter-status").waitFor();
      assert.equal(
        await dashboard.locator("#filter-status").inputValue(),
        filter,
      );
      await overview();
      await tab("Payments");
    }
    await dashboard
      .locator(".metrics a")
      .filter({ hasText: "Available now" })
      .click();
    await dashboard.locator("#allocation:focus").waitFor();
    await dashboard
      .locator(".review a")
      .filter({ hasText: "Failed or bounced" })
      .click();
    await dashboard.getByText("No failed or bounced emails.").waitFor();
    await dashboard
      .locator(".metrics a")
      .filter({ hasText: "Checked in" })
      .click();
    await dashboard
      .locator('button[aria-pressed="true"]')
      .filter({ hasText: "Checked in" })
      .waitFor();
    await overview();
    await dashboard
      .locator(".metrics a")
      .filter({ hasText: "Confirmed seats" })
      .click();
    await dashboard
      .locator('button[aria-pressed="true"]')
      .filter({ hasText: "All issued" })
      .waitFor();
    console.log(
      "Overview links, allocation, mail alerts, Paymob filters and ticket destinations passed",
    );
    await dashboard.goto(base + "/admin/tickets?view=unused");
    await dashboard
      .getByRole("button", { name: /Unused/, pressed: true })
      .waitFor();
    await dashboard.getByText("2 matches").waitFor();
    await adminShot("unused-admin");
    await dashboard.goto(base + "/admin/tickets");
    await dashboard.getByText("2 matches").waitFor();
    await dashboard.getByLabel("Booking email").selectOption("Sent");
    await dashboard.getByText("2 matches").waitFor();
    await adminShot("ticket-admin");
    await dashboard.getByRole("button", { name: /Checked in/ }).click();
    await dashboard.getByText("0 matches").waitFor();
    await dashboard.getByRole("button", { name: /Unused/ }).click();
    await dashboard.getByText("2 matches").waitFor();
    await fits();
    await page
      .locator('a[href^="mailto:covra.team@gmail.com"]')
      .first()
      .waitFor();
    await page.getByText("Save a social card").waitFor();
    const target = page.getByRole("button", {
      name: "Your photo",
      exact: true,
    });
    await page.waitForFunction(
      () =>
        document.querySelector("button[aria-label='Your photo']")?.disabled ===
        false,
    );
    assert(await page.getByText("Save a social card").isDisabled());
    await page
      .getByRole("link", {
        name: /Sultan Hussein Kamel Palace, 30 El-Orouba Street/,
      })
      .first()
      .waitFor();
    const preview = () =>
      page.locator("canvas").evaluate((el) => el.toDataURL());
    const original = await preview();
    await capture("ticket-default");
    await page.setViewportSize({ width: 1366, height: 1080 });
    await capture("photo-prompt");
    const [picker] = await Promise.all([
      page.waitForEvent("filechooser"),
      target.click(),
    ]);
    await picker.setFiles("public/media/icon.png");
    await page.getByLabel("Zoom").waitFor();
    assert((await preview()) !== original);
    await page.getByLabel("Zoom").press("End");
    await page.getByLabel("Horizontal").press("ArrowRight");
    await page.getByLabel("Vertical").press("ArrowLeft");
    const [shared] = await Promise.all([
      page.waitForEvent("download"),
      page.getByText("Save a social card").click(),
    ]);
    const bytes = require("node:fs").readFileSync(await shared.path());
    assert.equal(
      "data:image/png;base64," + bytes.toString("base64"),
      await preview(),
    );
    await page.getByLabel("Zoom").press("Home");
    await page.setViewportSize({ width: 1366, height: 1080 });
    await capture("pass");
    await page.setViewportSize({ width: 390, height: 844 });
    await fits();
    await capture("pass-mobile");
    await page.getByRole("button", { name: "Remove photo" }).click();
    await page.getByLabel("Zoom").waitFor({ state: "hidden" });
    assert((await preview()) === original);
    await target.waitFor();
    await page.getByText("Use the venue photo instead").click();
    await target.waitFor({ state: "hidden" });
    for (const [label, height] of [
      ["9:16", 1920],
      ["1:1", 1080],
      ["4:5", 1350],
    ]) {
      await page.getByRole("button", { name: label, exact: true }).click();
      await page.waitForFunction(
        (h) => document.querySelector("canvas").height === h,
        height,
      );
      const [card] = await Promise.all([
        page.waitForEvent("download"),
        page.getByText("Save a social card").click(),
      ]);
      const file = await card.path();
      const meta = await require("sharp")(file).metadata();
      const readImage = await require("sharp")(file)
        .removeAlpha()
        .raw()
        .toBuffer();
      const corner = [...readImage.subarray(0, 3)];
      assert(
        corner.every((channel) => channel < 110),
        "The attendance card has its dark background",
      );
      assert.equal(
        "data:image/png;base64," +
          require("node:fs").readFileSync(file).toString("base64"),
        await preview(),
      );
      assert.equal(meta.width, 1080);
      assert.equal(meta.height, height);
      if (process.env.COVRA_PREVIEW_DIR)
        await card.saveAs(
          process.env.COVRA_PREVIEW_DIR + "/card-" + height + ".png",
        );
    }
    for (const label of ["Save PNG", "Save PDF"]) {
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.getByText(label, { exact: false }).first().click(),
      ]);
      assert.equal(await download.failure(), null);
      if (process.env.COVRA_PREVIEW_DIR)
        await download.saveAs(
          process.env.COVRA_PREVIEW_DIR +
            "/saved." +
            label.slice(-3).toLowerCase(),
        );
    }
    assert.equal(
      (
        await stranger.request.get(base + "/api/ticket/" + tickets[0].id)
      ).status(),
      403,
    );
    const recovery = base + "/api/tickets/lookup";
    const email = order.user_email;
    tickets[1].revoked_at = new Date().toISOString();
    assert.equal(
      (
        await admin.request.post(base + "/api/ticket/send-email", {
          data: { ticketId: tickets[1].id },
        })
      ).status(),
      403,
    );
    assert.equal(
      (
        await admin.request.get(
          base + "/api/ticket/" + tickets[1].id + "/wallet?vendor=google",
        )
      ).status(),
      403,
    );
    await stranger.request.post(recovery, { data: { email, action: "links" } });
    assert(mail.at(-1).html.includes("/access/ticket/" + tickets[0].id));
    assert(!mail.at(-1).html.includes(tickets[1].id));
    assert(!mail.at(-1).html.includes("/access/order/"));
    const phoneCheck = await stranger.request.post(
      base + "/api/tickets/phone",
      { data: { phone: "01012345678", code: "123456", action: "check" } },
    );
    assert.deepEqual(
      (await phoneCheck.json()).tickets.map((t) => t.id),
      [tickets[0].id],
    );
    delete tickets[1].revoked_at;
    const request = await stranger.request.post(recovery, {
      data: { email, action: "send" },
    });
    assert.equal(request.status(), 200);
    const code = mail.at(-1)?.text?.match(/[0-9]{6}/)?.[0];
    assert(code, "Expected local verification message");
    const verify = (pin) =>
      stranger.request.post(recovery, {
        data: { email, action: "check", code: pin },
      });
    assert.equal(
      (await verify(code === "111111" ? "222222" : "111111")).status(),
      400,
    );
    const result = await verify(code);
    assert.equal(result.status(), 200);
    const urls = (await result.json()).urls;
    assert.equal(urls.length, 2);
    const [url] = urls;
    assert(url.startsWith(base + "/api/access/ticket/" + tickets[0].id + "?"));
    assert(
      urls[1].startsWith(base + "/api/access/ticket/" + tickets[1].id + "?"),
    );
    await stranger.request.get(url);
    assert.equal(
      (
        await stranger.request.get(base + "/api/ticket/" + tickets[0].id)
      ).status(),
      200,
    );
    assert.equal(
      (
        await stranger.request.get(
          base + "/api/orders/" + order.id + "/tickets",
        )
      ).status(),
      403,
    );
    assert.equal((await verify(code)).status(), 400);
    const sharedLogin = !process.env.STAFF_ACCOUNTS;
    const lanes = await Promise.all(
      Array.from({ length: sharedLogin ? 6 : 1 }, async () => {
        const context = await browser.newContext();
        const access = await context.request.post(base + "/api/staff/login", {
          data: {
            user: sharedLogin ? "" : "testGate",
            password: "fake-gate-pass",
          },
        });
        assert.equal(access.status(), 200);
        const session = await (
          await context.request.get(base + "/api/staff/session")
        ).json();
        assert.equal(session.authenticated, true);
        assert.equal(session.requiresId, !sharedLogin);
        return context;
      }),
    );
    const gate = lanes[0];
    assert.equal(
      (await gate.request.get(base + "/api/reminders")).status(),
      404,
    );
    for (const path of protectedReads)
      assert.equal((await gate.request.get(base + path)).status(), 401, path);
    console.log(
      "Gate role isolation, authenticator, emailed OTP and scoped recovery passed",
    );

    const screen = await gate.newPage();
    screen.setDefaultTimeout(9000);
    await screen.setViewportSize({ width: 390, height: 844 });
    await screen.goto(base + "/staff/scan");
    await screen.getByText("Start camera").waitFor();
    await shot(screen, "gate-ready");
    await screen.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException("Permission denied", "NotAllowedError");
      };
    });
    await screen.getByText("Start camera").click();
    await screen
      .getByText(/Allow camera access|No camera found/)
      .first()
      .waitFor();
    console.log("Camera denied provides a fallback");
    await shot(screen, "gate-denied");
    await screen.getByText("Offline contingency").click();
    await screen.getByText("Sync & prepare list for 4 hours").click();
    await screen.getByText("List ready until", { exact: false }).waitFor();
    await shot(screen, "gate-offline");
    console.log(
      "gate mobile overflow",
      await screen.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    );
    const data = await require("qrcode").toDataURL(tickets[1].qr_code, {
      errorCorrectionLevel: "H",
      scale: 6,
    });
    await screen.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 800;
      canvas.height = 640;
      const c = canvas.getContext("2d");
      let side = 0;
      window.showPass = async (png, size) => {
        side = 0;
        img.src = png || src;
        await img.decode();
        side = size;
      };
      setInterval(() => {
        c.fillStyle = "#fff";
        c.fillRect(0, 0, 800, 640);
        if (side) c.drawImage(img, 400 - side / 2, 320 - side / 2, side, side);
      }, 50);
      navigator.mediaDevices.getUserMedia = async () =>
        canvas.captureStream(15);
      navigator.mediaDevices.enumerateDevices = async () => [
        { kind: "videoinput", deviceId: "def", label: "Test front camera" },
        { kind: "videoinput", deviceId: "abc", label: "Test back camera" },
      ];
    }, data);
    // Feed the actual rendered ticket back through the camera at five distances.
    // Intercept verification so these reads cannot consume either test ticket.
    const reads = [];
    const intercept = async (route) => {
      reads.push(route.request().postDataJSON().qrPayload);
      await route.fulfill({ json: { success: false, status: "INVALID" } });
    };
    await screen.route("**/api/ticket/verify", intercept);
    const decoder = screen.waitForResponse(
      (response) =>
        response.url().startsWith(base + "/_next/") &&
        response.url().endsWith(".wasm"),
    );
    await screen.getByText("Offline contingency").click();
    await screen.getByText("Start camera").click();
    assert.equal((await decoder).status(), 200);
    const nextGuest = screen.getByRole("button", { name: /Next guest/ });
    for (const code of [smallCode, largeCode]) {
      const png = "data:image/png;base64," + code.toString("base64");
      for (const size of [360, 400, 440, 480, 520]) {
        const before = reads.length;
        await screen.evaluate(
          ([img, s]) => window.showPass(img, s),
          [png, size],
        );
        await nextGuest.waitFor({ timeout: 3500 });
        await screen.evaluate(() => window.showPass(null, 0));
        await screen.waitForTimeout(200);
        assert.equal(reads.length, before + 1);
        assert(tickets.some((ticket) => ticket.qr_code === reads.at(-1)));
        await nextGuest.click();
      }
    }
    assert.equal(new Set(reads).size, 1);
    console.log("Both rendered QR sizes scanned once at all five distances");
    await screen.unroute("**/api/ticket/verify", intercept);
    const observed = [];
    screen.on("response", (r) => {
      if (r.url().endsWith("/verify")) observed.push(r.status());
    });
    await screen.evaluate(() => window.showPass(null, 480));
    await screen.waitForTimeout(3200);
    await screen.waitForTimeout(5000);
    assert.deepEqual(observed, [200]);
    await shot(screen, "gate-admit");
    await screen.getByText("Next guest", { exact: false }).click();
    await screen.waitForTimeout(1500);
    assert.deepEqual(observed, [200]);
    await screen.evaluate(() => {
      const old = Date.now;
      Date.now = () => old() + 61000;
    });
    await screen.getByText("Already used · مستخدمة", { exact: true }).waitFor();
    assert.deepEqual(observed, [200, 409]);
    await shot(screen, "gate-repeat");
    await screen.getByRole("button", { name: "Stop", exact: true }).click();
    await screen.getByLabel(/Choose camera/).selectOption("def");
    await screen.getByText("Start camera").click();
    await screen.getByRole("button", { name: "Stop", exact: true }).waitFor();
    await screen
      .locator("#qr-reader video")
      .evaluate((video) =>
        video.srcObject.getVideoTracks()[0].dispatchEvent(new Event("ended")),
      );
    await screen.getByText(/Camera disconnected/).waitFor();
    await screen.getByText("Restart camera").waitFor();
    await shot(screen, "gate-disconnected");
    await screen.getByText("Restart camera").click();
    await screen.getByRole("button", { name: "Stop", exact: true }).waitFor();
    await screen.getByRole("button", { name: "Search", exact: true }).click();
    await screen.getByRole("button", { name: "Search guest" }).waitFor();
    await shot(screen, "gate-search");
    assert.deepEqual(observed, [200, 409]);
    console.log(
      "Camera stream interruption, restart and manual fallback passed",
    );

    await screen.close();
    for (const status of [200, 409]) {
      const r = await gate.request.post(base + "/api/ticket/verify", {
        data: { qrPayload: tickets[0].qr_code, gate: "Test" },
      });
      assert.equal(r.status(), status);
    }
    assert.equal(tickets[0].scanned_by, sharedLogin ? "staff" : "testGate");
    assert.equal(tickets[0].gate, "Test");
    if (["1", "six"].includes(process.env.COVRA_LOAD))
      await require(process.cwd() + "/tests/scanner-load.cjs")(
        lanes.map((context) => context.request),
        base,
        (fn) => {
          scannerDB = fn;
        },
      );
    console.log(
      "Auto-refresh, reload, QR privacy, PNG/PDF/social downloads and check-in replay passed",
    );
    {
      order = hold = undefined;
      tickets = [];
      const api = page.request;
      const config = await (
        await api.get(base + "/api/checkout/config")
      ).json();
      assert(config.paymobEnabled && !config.paymobIsLive);
      const startBooking = async (free = false) => {
        await page.goto(base + "/register");
        await page.fill('[name="name"]', "Test Buyer");
        await page.fill('[name="email"]', "buyer@example.test");
        await page.fill('[name="tel"]', "01000000000");
        await page.getByText("Continue to payment", { exact: false }).click();
        await page
          .getByRole("checkbox", { name: /checked my ticket email/ })
          .check();
        if (free) {
          await page.getByText("Have a promo code?").click();
          await page.getByLabel("Promo code", { exact: true }).fill("FREE");
          await page.getByText("Code applied. You save 650 EGP.").waitFor();
        }
        await page.getByText("Check availability", { exact: false }).click();
      };
      await startBooking();
      // Never contact the gateway. Inspect the outgoing navigation and return via the fixture.
      let opens = 0;
      await page.route("https://accept.paymob.com/**", async (route) => {
        opens++;
        if (opens === 1) await new Promise((r) => setTimeout(r, 1900));
        await route.fulfill({
          status: 200,
          contentType: "text/html",
          body: "",
        });
      });
      await page.getByRole("button", { name: "Pay online" }).waitFor();
      await pairShot(page, "paymob-single");
      const navigations = [];
      const rememberNavigation = (frame) => {
        if (frame === page.mainFrame())
          navigations.push(new URL(frame.url()).pathname);
      };
      page.on("framenavigated", rememberNavigation);
      await page.getByRole("button", { name: "Pay online" }).click();
      await page.waitForURL("https://accept.paymob.com/**");
      const result = { paymentUrl: page.url() };
      await page.goBack({ waitUntil: "commit" });
      await page.waitForURL(base + "/order/" + order.id);
      await page.getByRole("button", { name: "Return to Paymob" }).waitFor();
      assert(
        !navigations.includes("/register"),
        "Slow gateway must never return to registration",
      );
      assert.equal(opens, 1);
      assert.equal(
        await page.evaluate(() => sessionStorage.getItem("cv-draft")),
        null,
      );
      assert(
        !(await page.evaluate(() =>
          JSON.stringify(sessionStorage).includes("fixture-secret"),
        )),
      );
      await page.getByRole("button", { name: "Return to Paymob" }).click();
      await page.waitForURL("https://accept.paymob.com/**");
      assert.equal(page.url(), result.paymentUrl);
      assert.equal(opens, 2);
      await page.goBack({ waitUntil: "commit" });
      await page.getByRole("button", { name: "Return to Paymob" }).waitFor();
      page.off("framenavigated", rememberNavigation);
      assert.equal(opens, 2);
      console.log(
        "Slow Paymob navigation, browser Back and same-session retry passed",
      );
      assert.equal(order.payment_method, "paymob");
      assert.equal(
        new URL(result.paymentUrl).origin,
        "https://accept.paymob.com",
      );
      assert.equal(
        new URL(result.paymentUrl).searchParams.get("clientSecret"),
        "fixture-secret",
      );
      const endpoint = base + "/api/orders/" + order.id + "/resume";
      assert.equal(
        (
          await gate.request.post(endpoint, { headers: { Origin: base } })
        ).status(),
        403,
      );
      const resumed = await api.post(endpoint, { headers: { Origin: base } });
      assert.equal(resumed.status(), 200);
      assert.equal((await resumed.json()).url, result.paymentUrl);
      assert.equal(intention.amount, 65000);
      assert.equal(intention.special_reference, order.id);
      assert.deepEqual(intention.payment_methods, [123, 456]);
      assert.equal(intention.notification_url, base + "/api/paymob/webhook");
      const returned = await api.get(
        intention.redirection_url + "&order=901&success=true",
        { maxRedirects: 0 },
      );
      assert(returned.headers().location.endsWith("/order/" + order.id));
      assert.equal(order.payment_status, "pending");
      await page.goto(base + "/order/" + order.id);
      await page
        .getByRole("heading", { name: "Waiting for Paymob confirmation" })
        .waitFor();
      await page.getByRole("button", { name: "Refresh status" }).click();
      await page
        .getByText("Checked just now. Still waiting for Paymob.")
        .waitFor();
      await pairShot(page, "paymob-pending");
      const callback = async (changes = {}, bad = false) => {
        const obj = {
          amount_cents: 65000,
          created_at: "2026-12-24",
          currency: "EGP",
          error_occured: false,
          has_parent_transaction: false,
          id: 999,
          integration_id: 123,
          is_3d_secure: true,
          is_auth: false,
          is_capture: false,
          is_refunded: false,
          is_standalone_payment: true,
          is_voided: false,
          order: { id: 901, merchant_order_id: order.id },
          owner: 21,
          pending: false,
          source_data: { pan: "1234", sub_type: "Visa", type: "card" },
          success: true,
          ...changes,
        };
        const parts = Object.values({
          ...obj,
          order: obj.order.id,
          source_data:
            obj.source_data.pan +
            obj.source_data.sub_type +
            obj.source_data.type,
        }).join("");
        const sig = require("node:crypto")
          .createHmac("sha512", "local-only-fixture")
          .update(parts)
          .digest("hex");
        return (
          await api.post(
            intention.notification_url + "?hmac=" + (bad ? "invalid" : sig),
            { data: { obj } },
          )
        ).status();
      };
      const sentBefore = mail.length;
      await api.post(recovery, {
        data: { email: order.user_email, action: "links" },
      });
      assert.equal(mail.length, sentBefore);
      assert.equal(await callback({}, true), 401);
      for (const invalid of [
        { amount_cents: 1 },
        { currency: "USD" },
        { integration_id: 333 },
        { order: { id: 902, merchant_order_id: order.id } },
      ])
        assert.equal(await callback(invalid), 400);
      for (const attempt of [
        { pending: true },
        { success: false },
        { is_auth: true },
        { is_voided: true },
        { is_refunded: true },
      ])
        assert.equal(await callback(attempt), 200);
      assert.equal(tickets.length, 0);
      assert.equal(await callback(), 200);
      assert.equal(order.payment_status, "paid");
      await page
        .getByRole("heading", { name: "Your tickets are ready" })
        .waitFor();
      await pairShot(page, "paymob-confirmed");
      assert.equal(tickets.length, 1);
      const pass = tickets[0].id;
      assert.equal(await callback(), 200);
      assert.equal(tickets[0].id, pass);
      const original = order;
      order = {
        ...original,
        id: crypto.randomUUID(),
        payment_status: "pending",
        total_amount: 585,
        guests: [{ name: "مستخدم", locale: "ar" }],
      };
      tickets = [];
      const wallet = {
        amount_cents: 58500,
        id: 1000,
        integration_id: 456,
        source_data: {
          pan: "01000000000",
          sub_type: "vodafone_cash",
          type: "wallet",
        },
      };
      const beforeWallet = mail.length;

      assert.equal(await callback(wallet), 200);
      assert.equal(tickets.length, 1);
      assert.equal(mail.length, beforeWallet + 1);
      const inbox = await browser.newPage({
        viewport: { width: 390, height: 844 },
      });
      await inbox.route("**/*", (route) =>
        new URL(route.request().url()).origin === base
          ? route.continue()
          : route.abort(),
      );
      await inbox.setContent(mail.at(-1).html);
      const openPass = inbox.locator('a[href*="/api/access/ticket/"]').first();
      assert(
        (await openPass.getAttribute("href")).startsWith(
          base + "/api/access/ticket/" + tickets[0].id + "?",
        ),
      );
      await shot(inbox, "wallet-email");
      await openPass.click();
      await inbox.locator("img[alt=QR]").first().waitFor({ timeout: 15000 });
      await shot(inbox, "wallet-open");
      await inbox.close();
      console.log(
        "Wallet ticket opened in a fresh browser from the Arabic email",
      );
      assert(
        mail.at(-1).html.includes("تذاكرك جاهزة") &&
          mail.at(-1).html.includes("585 جنيه") &&
          mail.at(-1).html.includes("calendar.ics"),
      );
      assert.equal(await callback(wallet), 200);
      assert.equal(mail.length, beforeWallet + 1);
      order = original;
      order.payment_status = "failed";
      tickets = [];
      const beforeLate = mail.length;
      assert.equal(await callback({ id: 1001 }), 200);
      assert.equal(order.transaction_id, "1001");
      assert.equal(order.reviewed_by, "paymob-late");
      assert.equal(order.payment_status, "failed");
      assert.equal(tickets.length, 0);
      assert.equal(mail.length, beforeLate);
      console.log(
        "Paymob fixture: intention, redirect, signed callbacks, retry, amount, integration and replay passed",
      );
      order = hold = undefined;
      const beforeFree = mail.length;
      await startBooking(true);
      await page.getByRole("button", { name: "Get tickets" }).waitFor();
      await capture("free-checkout");
      await page.getByRole("button", { name: "Get tickets" }).click();
      await page
        .getByRole("heading", { name: "Your tickets are ready" })
        .waitFor();
      assert.equal(order.total_amount, 0);
      assert.equal(order.payment_method, "free");
      assert.equal(tickets.length, 1);
      assert.equal(mail.length, beforeFree + 1);
      assert(mail.at(-1).html.includes("/access/ticket/" + tickets[0].id));
      await capture("free-confirmed");
      console.log(
        "Free booking through the UI, pass and confirmation email passed",
      );
      order = hold = undefined;
      tickets = [];
      await startBooking();
      await page.getByRole("button", { name: "Pay online" }).waitFor();
      const secretKey = await page.evaluate(
        () => JSON.parse(sessionStorage.getItem("cv-hold")).id,
      );
      const lookup = (id, origin = base) =>
        api.post(base + "/api/orders/recover", {
          headers: { Origin: origin },
          data: { id },
        });
      assert.equal(
        (await lookup(secretKey, "https://example.test")).status(),
        403,
      );
      assert.equal((await lookup("CV-NOT-A-KEY")).status(), 400);
      assert.equal((await lookup(secretKey)).status(), 204);
      let attempts = 0;
      await page.route("**/api/orders/create", async (route) => {
        attempts++;
        if (attempts === 1) return route.abort("failed");
        const res = await route.fetch();
        assert.equal(res.status(), 200);
        // Simulate a lost response after commit with no order access cookie.
        await page.context().clearCookies({ name: "cv_order_" + order.id });
        await route.abort("failed");
      });
      await page.getByRole("button", { name: "Pay online" }).click();
      await page.getByText(/No order found yet/).waitFor();
      assert(!order);
      await page.getByRole("button", { name: "Pay online" }).click();
      await page.getByRole("button", { name: "Return to Paymob" }).waitFor();
      assert.equal(page.url(), base + "/order/" + order.id);
      assert.equal(attempts, 2);
      assert.equal(opens, 2);
      assert.equal((await lookup(order.id)).status(), 204);
      assert.equal((await lookup(crypto.randomUUID())).status(), 204);
      assert.equal((await lookup(secretKey)).status(), 200);
      await page.goto(base + "/register");
      assert.equal(
        await page
          .getByRole("link", { name: "View recent order" })
          .getAttribute("href"),
        "/order/" + order.id,
      );
      await page.evaluate(() => sessionStorage.clear());
      await page.goto(base + "/checkout");
      await page
        .getByRole("heading", { name: "Continue your booking" })
        .waitFor();
      await page.getByRole("link", { name: "View recent order" }).click();
      await page.getByRole("button", { name: "Return to Paymob" }).waitFor();
      assert.equal(attempts, 2);
      assert.equal(opens, 2);
      console.log(
        "Lost responses before and after commit, access recovery and fresh tab passed",
      );
    }
  } finally {
    await browser.close();
    server.close();
    mock.close();
    await app.close();
  }
})().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
