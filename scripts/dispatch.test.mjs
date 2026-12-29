import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
const base = new URL('../src/app/api/razorpay/', import.meta.url);
let valid=true, reads=0;
globalThis.dispatchDB={
  async rpc(name,{candidate}) {
    assert.equal(name,'tt_consume_dispatch');
    assert.equal(candidate,'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
    const data=valid;valid=false;return {data};
  },
  from() {reads++;return this;},select(){return this},eq(){return this},neq(){return this},
  not(){return this},lte(){return this},order(){return this},limit(){return {data:[]}}
};
registerHooks({
  resolve(name,ctx,next) {
    if(ctx.parentURL?.startsWith(base.href)&&name.startsWith('.'))
      return {url:new URL(name+'.ts',ctx.parentURL).href,shortCircuit:true};
    return next(name,ctx);
  },
  load(url,ctx,next) {
    if(url===new URL('server.ts',base).href)return {format:'module',shortCircuit:true,
      source:'export const backend=()=>globalThis.dispatchDB, capture=null, recordFailure=null, razorpayCredentials=null'};
    return next(url,ctx)
  }
});
const {POST}=await import(new URL('expire/route.ts',base));
test('reject missing, invalid and reused dispatches before reading orders',async()=>{
  const check=t=>POST(new Request('https://example.org',{method:'POST',headers:{'x-tabletalk-dispatch':t}}));
  for(const t of ['', 'invalid'])assert.equal((await check(t)).status,401);
  assert.equal(reads,0);
  const ticket='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  assert.equal((await check(ticket)).status,200);
  assert.equal((await check(ticket)).status,401);
  assert.equal(reads,1);
});
