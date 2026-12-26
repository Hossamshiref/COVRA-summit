import { test } from "node:test";
import { strict as assert } from "node:assert";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
test("booking integrity in an isolated PostgreSQL database", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role anon; create role authenticated;create role service_role;",
    );
    for (const path of [
      "schema.sql",
      ...readdirSync("supabase/migrations")
        .filter((p) => p.endsWith(".sql"))
        .sort()
        .map((p) => "migrations/" + p),
    ])
      await db.exec(readFileSync("supabase/" + path, "utf8"));
    await db.exec(
      "create schema storage; create table storage.buckets (id text primary key,public boolean); insert into storage.buckets values ('receipts',false),('speakers',true),('sponsors',true)",
    );
    const preflight = readFileSync("supabase/preflight.sql", "utf8");
    assert((await db.query(preflight)).rows.every((r) => r.status === "OK"));
    await db.exec("update storage.buckets set public=true where id='receipts'");
    assert(
      (await db.query(preflight)).rows.some(
        (r) => r.item === "Storage receipts" && r.status === "CHECK VISIBILITY",
      ),
    );
    const reconciliation = readFileSync("supabase/reconcile.sql", "utf8");
    const summary = async () => (await db.query(reconciliation)).rows[0];
    assert.equal((await summary()).paid_orders_with_mismatch, 0);
    const scalar = async (sql, ...args) =>
      Object.values((await db.query(sql, args)).rows[0])[0];
    assert.equal((await scalar("select summit_overview()")).capacity, 3000);
    await db.exec("set role anon");
    await assert.rejects(
      db.query("select summit_overview()"),
      /permission denied/,
    );
    await db.exec("reset role;update summit_settings set capacity=2");
    const hold = (id, qty = 1, code = null) =>
      scalar("select (hold_seats($1,$2,$3,650)).amount", id, qty, code);
    const first = randomUUID(),
      second = randomUUID();
    assert.equal(await hold(first), 650);
    assert.equal(await hold(first), 650);
    const race = await Promise.allSettled([
      hold(second),
      ...Array.from({ length: 40 }, () => hold(randomUUID())),
    ]);
    assert.equal(race.filter((r) => r.status === "fulfilled").length, 1);
    const order = {
      id: first,
      user_name: "Demo",
      user_email: "test@example.test",
      user_phone: "01011111111",
      standard_count: 1,
      total_amount: 650,
      payment_method: "instapay",
      instapay_receipt_path: "file.jpg",
      instapay_receipt_hash: "hash",
      instapay_reference: "ABC123",
    };
    const passes = () =>
      JSON.stringify([
        { id: randomUUID(), ticket_type: "standard", qr_code: randomUUID() },
      ]);
    const submit = (o) =>
      scalar("select submit_booking($1,$2)", JSON.stringify(o), passes());
    await db.exec("begin");
    await submit(order);
    await db.exec(
      "update orders set created_at=now()-interval '3 hours', replacement_requested=true",
    );
    await db.query(
      "update seat_holds set expires=now()+interval '2 minutes' where id=$1",
      [second],
    );
    const deadline = await scalar(
      "select expires from seat_holds where id=$1",
      second,
    );
    await submit({
      ...order,
      id: second,
      payment_method: "paymob",
      instapay_receipt_path: null,
      instapay_receipt_hash: null,
      instapay_reference: null,
    });
    assert.deepEqual(
      await scalar("select payment_deadline from orders where id=$1", second),
      deadline,
    );
    await db.query("update orders set paymob_order_id='123' where id=$1", [
      second,
    ]);
    await db.query(
      "insert into paymob_sessions(order_id,checkout_url) values ($1,'checkout')",
      [second],
    );
    const resume = () => scalar("select resume_paymob($1)", second);
    assert.equal((await resume()).url, "checkout");
    assert.equal((await resume()).url, "checkout");
    assert.ok((await resume()).wait >= 299);
    await db.query(
      "update paymob_sessions set retry_at=clock_timestamp()-interval '1 second' where order_id=$1",
      [second],
    );
    assert.equal((await resume()).url, "checkout");
    await db.exec("savepoint before_full");
    await assert.rejects(hold(randomUUID()), /capacity/);
    await db.exec("rollback to before_full");
    await db.query("update orders set payment_deadline=now() where id=$1", [
      second,
    ]);
    assert.deepEqual(await resume(), {});
    assert.equal((await scalar("select summit_overview()")).reserved, 1);
    await hold(randomUUID());
    assert.equal(await scalar("select count(*)::int from paymob_sessions"), 0);
    assert.equal(
      await scalar("select payment_status from orders where id=$1", second),
      "failed",
    );
    assert.equal(
      await scalar("select payment_status from orders where id=$1", first),
      "pending",
    );
    await db.exec("savepoint before_late");
    await assert.rejects(
      scalar("select confirm_booking($1,$2,'paymob','late')", second, passes()),
      /review/,
    );
    await db.exec("rollback to before_late");
    await assert.rejects(hold(randomUUID()), /capacity/);
    await db.exec("rollback");
    assert.equal(await submit(order), true);
    assert.equal(await submit(order), false);
    await assert.rejects(
      submit({ ...order, id: second, instapay_receipt_hash: "alt" }),
      /active_transfer/,
    );
    await assert.rejects(
      submit({ ...order, id: second, instapay_reference: "DIFFERENT" }),
      /active_receipt/,
    );
    const approve = () =>
      scalar("select confirm_booking($1,$2,'admin')", first, passes());
    await db.exec("update orders set replacement_requested=true");
    await assert.rejects(approve(), /review/);
    await db.exec("update orders set replacement_requested=false");
    await assert.rejects(
      scalar("select confirm_booking($1,'[]','admin')", first),
      /ticket count/,
    );
    assert.equal(await scalar("select payment_status from orders"), "pending");
    assert.deepEqual(await Promise.all([approve(), approve()]), [true, false]);
    await db.exec(
      "update orders set payment_deadline=now()-interval '1 day'; select release_unpaid_seats()",
    );
    assert.equal(await scalar("select payment_status from orders"), "paid");
    await db.exec(
      "update seat_holds set expires=now();insert into promo_codes(code,discount_type,discount_value,max_uses) values('FREE','percentage',100,1)",
    );
    const free = randomUUID();
    assert.equal(await hold(free, 1, "FREE"), 0);
    await submit({
      ...order,
      id: free,
      total_amount: 0,
      promo_code: "FREE",
      payment_method: "free",
      instapay_reference: null,
      instapay_receipt_hash: null,
    });
    assert.equal(await scalar("select used_count from promo_codes"), 1);
    assert.equal(await scalar("select count(*) from tickets"), 2);
    await db.exec("begin");
    const passId = await scalar("select id from tickets limit 1");
    const cancel = () =>
      scalar("select revoke_refunded_pass($1,$2,'REF-123')", first, passId);
    assert.equal(await cancel(), true);
    assert.equal(await cancel(), false);
    assert.equal(
      await scalar(
        "select count(*) from activity where action='refund-revocation'",
      ),
      1,
    );
    await assert.rejects(
      db.query("update tickets set is_used=true where id=$1", [passId]),
      /revoked/,
    );
    await db.exec("rollback");
    await db.exec(
      "update tickets set is_used=true,scanned_by='tester',gate='B';update summit_settings set capacity=3",
    );
    await assert.rejects(hold(randomUUID(), 1, "FREE"), /promo/);
    assert.equal((await scalar("select summit_overview()")).arrived, 2);
    assert.equal(await cancel(), false);
    await assert.rejects(
      db.exec("update tickets set is_used=false"),
      /permanent/,
    );
    assert.equal(
      await scalar("select total from gate_snapshot() where label='B'"),
      2,
    );
    await db.exec(
      "select count_visit('register');select count_visit('register')",
    );
    assert.equal((await scalar("select summit_overview()")).register, 2);
    assert.equal(
      await scalar(
        "select count(*) from activity where action='check-in' and actor='tester' and detail='B'",
      ),
      2,
    );
    const expired = randomUUID();
    await hold(expired);
    await db.exec("update seat_holds set expires=now()");
    await assert.rejects(submit({ ...order, id: expired }), /expired/);
    const replacement = randomUUID();
    await hold(replacement);
    await assert.rejects(
      submit({ ...order, id: replacement, total_amount: 0 }),
      /expired/,
    );
    await db.exec("update summit_settings set agenda='[]', published=false");
    await db.exec("set role authenticated");
    await assert.rejects(
      db.query("select * from summit_settings"),
      /permission denied/,
    );
    await assert.rejects(
      db.query("select confirm_booking(gen_random_uuid(),'[]','admin')"),
      /permission denied/,
    );
    await assert.rejects(
      db.query("select resume_paymob(gen_random_uuid())"),
      /permission denied/,
    );
    await assert.rejects(
      db.query("select * from paymob_sessions"),
      /permission denied/,
    );
    await db.exec("reset role");
    await assert.rejects(
      db.query("delete from tickets where order_id=$1", [first]),
      /protected/,
    );
    await assert.rejects(
      db.query("delete from orders where id=$1", [first]),
      /protected/,
    );
    await assert.rejects(db.query("truncate orders cascade"), /disabled/);
    await db.exec("begin");
    await db.query(
      "insert into tickets(order_id,ticket_index,ticket_type,qr_code) select $1,n,'standard','sim-'||n from generate_series(10,3009) n",
      [first],
    );
    const burst =
      "update tickets set is_used=true,used_at=now(),scanned_by='sim',gate='Desk '||(ticket_index%6) where qr_code like 'sim-%' and not is_used";
    assert.equal((await db.query(burst)).affectedRows, 3000);
    assert.equal((await db.query(burst)).affectedRows, 0);
    assert.equal(
      await scalar(
        "select count(*) from gate_snapshot() where label like 'Desk %' and recent=500",
      ),
      6,
    );
    await db.exec("commit");
    assert.equal((await summary()).paid_orders_with_mismatch, 1);
    const backup = await db.dumpDataDir("none");
    const restored = await PGlite.create({ loadDataDir: backup });
    try {
      const tickets =
        "select id,order_id,qr_code,is_used,used_at,revoked_at from tickets order by id";
      const source = (await db.query(tickets)).rows;
      assert(source.length >= 3000);
      assert.deepEqual((await restored.query(tickets)).rows, source);
      assert.equal((await restored.query(burst)).affectedRows, 0);
      await assert.rejects(
        restored.query("delete from tickets where order_id=$1", [first]),
        /protected/,
      );
    } finally {
      await restored.close();
    }
    for (const expected of [true, true, false])
      assert.equal(await scalar("select take_attempt('x',60,2)"), expected);
  } finally {
    await db.close();
  }
});
