// Only used in the isolated Next.js browser fixture. No production URL accepted.
const { PGlite } = require("@electric-sql/pglite");
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto");
module.exports = async function exercise(api, base, connect) {
  assert.equal(new URL(base).hostname, "localhost");
  const db = new PGlite();
  try {
    await db.exec(
      "create role anon;create role authenticated;create role service_role;",
    );
    for (const path of [
      "schema.sql",
      ...fs
        .readdirSync("supabase/migrations")
        .filter((p) => p.endsWith(".sql"))
        .sort()
        .map((p) => "migrations/" + p),
    ])
      await db.exec(fs.readFileSync("supabase/" + path, "utf8"));
    const orderId = crypto.randomUUID();
    await db.query(
      "insert into orders(id,user_name,user_phone,user_email,standard_count,total_amount,payment_status) values($1,'Fixture','000','guest@example.test',3000,1950000,'paid')",
      [orderId],
    );
    const codes = Array.from({ length: 3000 }, (_, i) => {
      const ticketId = crypto.randomUUID(),
        timestamp = Date.now();
      const sig = crypto
        .createHmac("sha256", process.env.QR_SIGNING_SECRET)
        .update([ticketId, orderId, timestamp].join(":"))
        .digest("hex");
      return {
        id: ticketId,
        idx: i,
        qr: JSON.stringify({
          ticketId,
          orderId,
          timestamp,
          type: "standard",
          name: "Fixture",
          sig,
        }),
      };
    });
    await db.query(
      "insert into tickets(id,order_id,ticket_index,qr_code,ticket_type) select id,$1,idx,qr,'standard' from jsonb_to_recordset($2::jsonb) x(id uuid,idx int,qr text)",
      [orderId, JSON.stringify(codes)],
    );
    connect(async (id, method, body, params, rows) => {
      if (method === "PATCH") {
        assert.equal(params.get("is_used"), "eq.false");
        return rows(
          (
            await db.query(
              "update tickets set is_used=true,used_at=$2,gate=$3,scanned_by=$4 where id=$1 and not is_used returning *",
              [id, body.used_at, body.gate, body.scanned_by],
            )
          ).rows[0],
        );
      }
      return rows(
        (
          await db.query(
            'select t.*,row_to_json(o) as "order" from tickets t join orders o on t.order_id=o.id where t.id=$1',
            [id],
          )
        ).rows[0],
      );
    });
    let index = 0;
    const scan = async (ticket, i) => {
      const start = performance.now();
      const r = await api[i % api.length].post(base + "/api/ticket/verify", {
        data: { qrPayload: ticket.qr, gate: "Lane " + i },
        timeout: 8500,
      });
      const value = { ms: performance.now() - start, status: r.status() };
      await r.dispose();
      return value;
    };
    for (const lanes of process.env.COVRA_LOAD === "six"
      ? [6]
      : [1, 5, 6, 10, 20, 40, 80]) {
      const times = [],
        start = performance.now();
      for (
        let wave = 0;
        wave < (process.env.COVRA_LOAD === "six" ? 50 : 10);
        wave++
      ) {
        const batch = await Promise.all(
          Array.from({ length: lanes }, (_, i) => scan(codes[index++], i)),
        );
        for (const r of batch) {
          assert.equal(r.status, 200);
          times.push(r.ms);
        }
      }
      const elapsed = performance.now() - start;
      times.sort((a, b) => a - b);
      const same = codes[index++],
        race = await Promise.all(
          Array.from({ length: lanes }, (_, i) => scan(same, i)),
        );
      assert.equal(race.filter((r) => r.status === 200).length, 1);
      assert.equal(race.filter((r) => r.status === 409).length, lanes - 1);
      console.log(
        "SCAN",
        JSON.stringify({
          lanes,
          n: times.length,
          p50: Math.round(times[Math.ceil(times.length * 0.5) - 1]),
          p95: Math.round(times[Math.ceil(times.length * 0.95) - 1]),
          max: Math.round(times.at(-1)),
          perSecond: Math.round((times.length * 1000) / elapsed),
          duplicatesRejected: lanes - 1,
        }),
      );
    }
    assert.equal(
      (await db.query("select count(*)::int as n from tickets where is_used"))
        .rows[0].n,
      index,
    );
  } finally {
    connect(null);
    await db.close();
  }
};
