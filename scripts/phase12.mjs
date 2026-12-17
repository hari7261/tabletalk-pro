import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const run = async (s) => {
  try {
    return await db.exec(s);
  } catch (e) {
    console.error(
      e.message,
      e.detail,
      e.where,
      s.slice(Math.max(0, e.position - 100), Number(e.position) + 80),
    );
    process.exit(1);
  }
};
const admin = crypto.randomUUID(),
  customer = crypto.randomUUID(),
  other = crypto.randomUUID();
await run(`create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz default now(),deleted_at timestamptz);
create function auth.jwt() returns jsonb language sql as $$ select current_setting('request.jwt.claims',true)::jsonb $$;
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to authenticated,anon;
insert into auth.users(id,email) values ('${admin}','admin@example.test'),('${customer}','customer@example.test'),('${other}','other@example.test');
create publication supabase_realtime;`);
for (const file of readdirSync("supabase/migrations")
  .filter((x) => x.endsWith(".sql"))
  .sort()) {
  if (process.env.LEGACY && file.includes("short_code")) continue;
  console.log(file);
  await run(
    "begin;\n" +
      readFileSync("supabase/migrations/" + file, "utf8") +
      "\ncommit;",
  );
}
const one = async (s) => (await run(s)).at(-1).rows[0];
const login = (id) =>
  run(`reset role; set role authenticated;set request.jwt.claim.sub='${id}'`);
const denied = async (s) => assert.rejects(db.exec(s));
const r = (await one("select id from restaurants limit 1")).id;
await run(
  `insert into tt_private.first_owner(email,restaurant_id) values ('admin@example.test','${r}');set role anon`,
);
await denied("select * from orders");
await denied("select * from payments");
const permissions = async () =>
  (await one(`select tt_permissions('${r}') as p`)).p;
await login(other);
assert.equal((await permissions()).platform, false);
await denied(`select tt_private.assign_reserved_owner('${admin}')`);
await login(admin);
await run(
  `set request.jwt.claims='{"email":"admin@example.test","amr":[{"method":"password"}]}'`,
);
assert.equal((await permissions()).platform, false);
await denied(`select tt_private.assign_reserved_owner('${admin}')`);
await run("reset role");
await denied(`select tt_private.assign_reserved_owner('${other}')`);
await run(`update auth.users set email_confirmed_at=null where id='${admin}'`);
await denied(`select tt_private.assign_reserved_owner('${admin}')`);
await run(`update auth.users set email_confirmed_at=now() where id='${admin}'`);
await run(`select tt_private.assign_reserved_owner('${admin}')`);
await denied(`select tt_private.assign_reserved_owner('${admin}')`);
assert.equal(
  (await one("select count(*)::int n from tt_private.first_owner")).n,
  0,
);
assert.equal(
  (await one("select count(*)::int n from tt_audit where action='ASSIGN'")).n,
  1,
);
await login(admin);
assert.equal((await permissions()).platform, true);
assert.equal((await permissions()).admin, true);
assert.equal((await permissions()).kitchen, true);
await login(admin);
await run(`select tt_platform('plan','{"name":"Test","price":10,"orders":5,"tables":2}');
select tt_platform('create','{"name":"Test cafe","slug":"test-cafe","plan":"Test","email":"other@example.test","days":10,"tables":2,"trial":true}')`);
const r2 = (await one("select id from restaurants where slug='test-cafe'")).id;
await login(other);
await denied("select tt_platform('list')");
assert.equal(
  (await one(`select tt_permissions('${r2}')->'admin' as ok`)).ok,
  true,
);
assert.equal(
  (await one(`select tt_permissions('${r}')->'admin' as ok`)).ok,
  false,
);
await login(customer);
await run(
  `insert into customer_profiles(id,name,email) values('${customer}','test','customer@example.test')`,
);
const seat = (await one(`select table_number from tt_tables('${r}') limit 1`))
  .table_number;
const item = await one(
  `select id,price from menu_items where restaurant_id='${r}' and is_available limit 1`,
);
const price = +item.price + Math.round(+item.price * 0.05);
const token = crypto.randomUUID();
const checkout = (
  qty = 1,
  total = price,
  t = token,
  venue = r,
  method = "counter",
) =>
  `select tt_checkout('${venue}','${seat}','[{"itemId":"${item.id}","qty":${qty},"options":[]}]',null,'${method}','${t}',${total}) as o`;
await denied(checkout(0));
await denied(checkout(1.5));
await denied(checkout(1, 1));
await denied(checkout(1, price, token, r2));
const order = (await one(checkout())).o.id;
assert.equal((await one(checkout())).o.id, order);
assert.equal((await one("select count(*)::int as n from order_items")).n, 1);
await denied("update orders set payment_status='paid'");
await login(other);
assert.equal((await one("select count(*)::int as n from orders")).n, 0);
await login(admin);
await run(`select tt_platform('toggle','{"id":"${r2}","active":false}')`);
assert.equal(
  (await one(`select count(*)::int as n from tt_tables('${r2}')`)).n,
  0,
);
await run(`select tt_platform('toggle','{"id":"${r2}","active":true}');
select tt_platform('renew','{"id":"${r2}","days":30,"plan":"Test"}')`);
await run(
  `select tt_platform('owner','{"id":"${r2}","email":"customer@example.test"}')`,
);
await login(other);
assert.equal(
  (await one(`select tt_permissions('${r2}')->'admin' as ok`)).ok,
  false,
);
await login(customer);
assert.equal(
  (await one(`select tt_permissions('${r2}')->'admin' as ok`)).ok,
  true,
);
await denied(`select tt_metrics('${r}')`);
const online = (await one(checkout(1, price, crypto.randomUUID(), r, "upi"))).o
  .id;
await denied(`select tt_capture('test','pay1',${price * 100},null)`);
await run(
  `reset role;insert into payments(restaurant_id,order_id,provider_order_id,amount,status) values('${r}','${online}','test',${price * 100},'created');set role service_role`,
);
await denied("select tt_capture('test','pay1',1,null)");
await run(
  `select tt_capture('test','pay1',${price * 100},'evt'); select tt_capture('test','pay1',${price * 100},'evt')`,
);
await login(admin);
assert.equal((await one(`select tt_metrics('${r}') as m`)).m[6].revenue, price);
await run(`update orders set kitchen_stage='preparing' where id='${order}'`);
await denied(`update orders set kitchen_stage='served' where id='${order}'`);
await run(
  `reset role;create function reject_item() returns trigger language plpgsql as $$begin raise exception 'test interruption';end$$;create trigger reject before insert on order_items for each row execute function reject_item()`,
);
await login(customer);
await denied(checkout(1, price, crypto.randomUUID()));
assert.equal((await one("select count(*)::int as n from orders")).n, 2);
await denied("select tt_console()");
await denied("select tt_private.console_core('list','{}')");
await login(admin);
const consoleCall = async (op, p = {}) =>
  (await one(`select tt_console('${op}','${JSON.stringify(p)}') as d`)).d;
assert.equal((await consoleCall("list")).owner, true);
await consoleCall("plan", { name: "New", price: 1, orders: 2, tables: 5 });
await consoleCall("archive", { name: "New", archive: true });
await denied(
  `select tt_console('renew','{"id":"${r}","plan":"New","days":3}')`,
);
const inv = (
  await consoleCall("invoice", {
    id: r,
    message: "Plan",
    amount: 90,
    due: "2027-01-01",
  })
).records[0];
assert.equal(inv.body.amount, 90);
await consoleCall("payment", { parent: inv.id, amount: 60, message: "test" });
await denied(
  `select tt_console('payment','{"parent":"${inv.id}","amount":31,"message":"test"}')`,
);
await consoleCall("assign", { email: "other@example.test", role: "Support" });
await login(other);
assert.equal((await consoleCall("list")).records.length, 0);
await denied("select tt_console('assign','{}')");
await denied("select tt_console('toggle','{}')");
await denied("select tt_console('invoice','{}')");
await denied("select tt_platform('list')");
const ticket = (await consoleCall("ticket", { id: r, message: "hello" }))
  .records[0];
await consoleCall("note", { parent: ticket.id, message: "private" });
await consoleCall("reply", { parent: ticket.id, message: "visible" });
await login(admin);
const inbox = (await one(`select tt_inbox('${r}') as d`)).d;
assert.equal(inbox.items.length, 2);
assert(!JSON.stringify(inbox).includes("private"));
await consoleCall("remove", { email: "other@example.test" });
await login(other);
await denied("select tt_console()");
await denied(`select tt_inbox('${r}')`);
const target = (n) =>
  "select tt_owner_target('" + r2 + "','" + customer + "'," + n + ") as target";
await denied(target(1));
await login(admin);
await denied(target(1));
await run(
  "reset role; insert into tt_private.original_owners values ('" +
    customer +
    "')",
);
await login(admin);
await denied(target(2));
assert.equal((await one(target(1))).target, customer);
await consoleCall("assign", {
  email: "customer@example.test",
  role: "Support",
});
await denied(target(1));
await login(admin);
const workspace=async(section,id=null,op="list",fields={})=>(await one(`select tt_workspace('${section}',${id?"'"+id+"'":"null"},0,'','','${op}','${JSON.stringify(fields)}') as result`)).result;
assert.equal((await one(`select tt_permissions('${r2}')->'admin' as ok`)).ok,false);
assert.equal((await one(`select count(*)::int as n from tables where restaurant_id='${r2}'`)).n,0)
assert.equal((await workspace("settings")).venues.length,0)
assert.equal((await workspace("plans")).records.length,0)
assert.equal((await workspace("overview")).history.length,0)
await workspace("new",null,"create",{name:"Child",parent:r,slug:"child",email:"other@example.test",tables:1,trial:true,plan:"Test",days:30});
const child=(await one("select id from restaurants where slug='child'")).id
const enable=(id,active)=>workspace("restaurants",id,"toggle",{id,active})
assert.equal((await workspace("restaurants",r)).venues.length,2)
assert.equal((await workspace("restaurants")).venues.some(x=>x.restaurant_id===child),false)
await enable(r,false)
assert.equal((await workspace("restaurants",child)).venues[0].parent_blocked,true)
await login(other)
await denied("select tt_workspace('overview')")
assert.equal((await one(`select tt_permissions('${child}')->'admin' as ok`)).ok,false)
assert.equal((await one(`select count(*)::int as n from tt_tables('${child}')`)).n,0)
await login(admin)
await enable(r,true)
await login(other)
assert.equal((await one(`select tt_permissions('${child}')->'admin' as ok`)).ok,true)
await login(admin)
await enable(child,false)
await enable(r,false)
await enable(r,true)
assert.equal((await workspace("restaurants",child)).venues[0].active,false)
await denied(`select tt_workspace('restaurants','${r}',0,'','','toggle','{"id":"${child}","active":true}')`)
await run("set role anon")
await denied("select tt_workspace('settings')")
console.log("PASS");
await db.close();
