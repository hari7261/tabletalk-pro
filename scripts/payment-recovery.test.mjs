import { registerHooks } from "node:module";
import assert from "node:assert/strict";
import test from "node:test";

const base = new URL("../src/app/api/razorpay/",import.meta.url);
let order, row, attempts, failures, created, captures, providerDown, dbDown;
const db = {
  from(table) {
    return {
      select(){ return this; }, eq(){ return this; },
      async maybeSingle(){ return { data: table === "payments" ? row :
        table === "restaurants" ? {is_active:true} : {online:true,ordering:true} }; },
      async single(){return {data:order};},
      async insert(){return {};}
    };
  },
  async rpc(name) {
    assert.equal(name,"tt_fail_online");
    failures++;
    return dbDown ? {error:{code:"unavailable"}} : {data:"failed"};
  }
};
globalThis.mockGateway = {
  backend:()=>db, matches:()=>true,
  orderContext:async()=>({db,o:order,headers:{},keyId:"test"}),
  razorpayCredentials:()=>({headers:{}}),
  capture:async()=>{captures++;return {};},
  recordFailure:async()=>assert.fail("unexpected fallback")
};
registerHooks({
  resolve(specifier,ctx,next) {
    if (ctx.parentURL?.startsWith(base.href) && specifier.startsWith(".")) {
      return {url:new URL(specifier+".ts",ctx.parentURL).href,shortCircuit:true};
    }
    return next(specifier,ctx);
  },
  load(url,ctx,next) {
    if(url===new URL("server.ts",base).href)
      return {format:"module",shortCircuit:true,source:"export const { backend, matches, orderContext, razorpayCredentials, capture, recordFailure } = globalThis.mockGateway"};
    return next(url,ctx);
  }
});
const {reconcile} = await import(new URL("reconcile.ts",base));
const {POST:create} = await import(new URL("create-order/route.ts",base));
const {POST:webhook} = await import(new URL("webhook/route.ts",base));
const original = globalThis.fetch;
test.after(()=>{globalThis.fetch=original;delete globalThis.mockGateway;});
test.beforeEach(()=>{
  order={id:"local",restaurant_id:"venue",payment_method:"upi",payment_status:"pending",grand_total:2,tt_request:[],created_at:new Date(Date.now()-30000).toISOString()};
  row={order_id:"local",status:"created",provider_order_id:"order_test"};
  attempts=[]; failures=created=captures=0; providerDown=dbDown=false;
  globalThis.fetch=async(url)=>{
    if(url.endsWith("/orders")) created++;
    assert.ok(url.endsWith("/orders/order_test/payments"));
    const items=attempts.map((status,i)=>({id:"pay_"+i,status,order_id:"order_test",amount:200,currency:"INR"}));
    return Response.json({count:items.length,items},{status:providerDown?503:200});
  };
});
const expire=()=>{order.created_at=new Date(Date.now()-121000).toISOString();};
test("retry existing untouched intent preserves ID and deadline",async()=>{
  const result=await create({});
  assert.equal(result.status,200);
  const data=await result.json();
  assert.equal(data.razorpayOrderId,"order_test");
  assert.ok(data.remainingSeconds>0 && data.remainingSeconds<=90);
  assert.equal(created,0);
});
test("created debit blocks retry after timeout",async()=>{
  expire();attempts=["created"];
  const result=await create({});
  assert.equal(result.status,409);
  assert.equal((await result.json()).status,"pending");
  assert.equal(failures,0);
});
test("no provider order expires safely",async()=>{
  row=null;
  assert.equal((await reconcile(db,order)).status,"not_started");
  expire();
  assert.equal((await reconcile(db,order)).status,"failed");
});
test("empty provider order expires after deadline",async()=>{
  expire();
  assert.equal((await reconcile(db,order)).status,"failed");
  assert.equal(failures,1);
});
test("provider and DB errors never imply successful expiry",async()=>{
  expire();providerDown=true;
  await assert.rejects(reconcile(db,order),/Provider unavailable/);
  providerDown=false;dbDown=true;
  await assert.rejects(reconcile(db,order),/unavailable/);
});
test("background checks never capture authorizations",async()=>{
  expire();attempts=["authorized"];
  assert.equal((await reconcile(db,order,true)).status,"pending");
  assert.equal(captures,0);
});
test("late failure event reconciles the complete payment list",async()=>{
  attempts=["failed","captured"];
  const res=await webhook(new Request("https://example.org",{method:"POST",headers:{"x-razorpay-event-id":"event"},body:JSON.stringify({event:"payment.failed",payload:{payment:{entity:{id:"pay_0",order_id:"order_test"}}}})}));
  assert.equal(res.status,200);
  assert.equal(captures,1);
  assert.equal(failures,0);
});
test("paid orders and counter orders never fail on expiry",async()=>{
  expire();order.payment_status="paid";
  assert.equal((await reconcile(db,order)).paid,true);
  order.payment_method="counter";
  await assert.rejects(reconcile(db,order));
  assert.equal(failures,0);
});
