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
    const scalar = async (sql, ...args) =>
      Object.values((await db.query(sql, args)).rows[0])[0];
    assert.equal((await scalar("select summit_overview()")).capacity, 2000);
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
    await db.exec("savepoint before_full");
    await assert.rejects(hold(randomUUID()), /capacity/);
    await db.exec("rollback to before_full");
    await db.query("update orders set payment_deadline=now() where id=$1", [
      second,
    ]);
    assert.equal((await scalar("select summit_overview()")).reserved, 1);
    await hold(randomUUID());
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
    await db.exec(
      "update tickets set is_used=true,scanned_by='tester',gate='B';update summit_settings set capacity=3",
    );
    await assert.rejects(hold(randomUUID(), 1, "FREE"), /promo/);
    assert.equal((await scalar("select summit_overview()")).arrived, 2);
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
    await db.exec("reset role");
    for (const expected of [true, true, false])
      assert.equal(await scalar("select take_attempt('x',60,2)"), expected);
  } finally {
    await db.close();
  }
});
