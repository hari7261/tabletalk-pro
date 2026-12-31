import { JWT } from "npm:google-auth-library@9.15.1";
type Alert = {device:string;registration:string;recipient:string;order_id:string;revision:string;event:string};
async function rpc(name:string, data:object) {
  const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const r=await fetch(Deno.env.get("SUPABASE_URL")+"/rest/v1/rpc/tt_"+name,{
    method:"POST",signal:AbortSignal.timeout(5000),
    headers:{"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key},
    body:JSON.stringify(data)
  });
  if (!r.ok) throw Error("RPC rejected");
  return r.status===204?null:await r.json();
}
Deno.serve(async(req:Request)=>{
  const candidate=req.headers.get("X-Dispatch");
  if(req.method!=="POST" || !candidate || !/^[a-f0-9-]{36}$/.test(candidate)) return new Response(null,{status:401});
  // Only a single-use DB ticket can claim jobs. No externally specified recipients.
  let rows:Alert[];
  try { rows=await rpc("claim_alerts",{candidate}); }
  catch { return new Response(null,{status:403}); }
  if (!rows.length) return new Response(null,{status:204});
  const secret=Deno.env.get("FCM_SERVICE_ACCOUNT_JSON");
  if (!secret) return new Response(null,{status:503});
  try {
    const account=JSON.parse(secret);
    if(account.project_id!=="tabletalkpro-455c6") throw Error("Wrong project");
    const auth=new JWT({email:account.client_email,key:account.private_key,scopes:["https://www.googleapis.com/auth/firebase.messaging"]});
    const access=(await auth.authorize()).access_token;
    if(!access) throw Error("No credentials");
    const done:Array<{revision:string;device:string;invalid?:string}>=[];
    const total=rows.length;
    await Promise.all(Array.from({length:8},async()=>{
      while(rows.length) {
        const row=rows.shift()!;
        try {
          const {order_id,recipient,event,revision,device}=row;
          const r=await fetch("https://fcm.googleapis.com/v1/projects/tabletalkpro-455c6/messages:send",{
            method:"POST",signal:AbortSignal.timeout(6500),
            headers:{"Content-Type":"application/json",Authorization:"Bearer "+access},
            body:JSON.stringify({message:{token:row.registration,data:{order_id,recipient,event,revision},
              android:{priority:"high",ttl:"300s",collapse_key:"meal-"+order_id}}})
          });
          if(r.ok) done.push({device,revision});
          else if(r.status===404 && (await r.json()).error?.details?.some((e:{errorCode:string})=>e.errorCode==="UNREGISTERED"))
            done.push({device,revision,invalid:row.registration});
        } catch { /* Leave unacknowledged deliveries for scheduled backoff. */ }
      }
    }));
    if(done.length) await rpc("finish_alerts",{sent:done});
    return Response.json({total,acknowledged:done.length},{status:total===done.length?200:503});
  } catch { return new Response(null,{status:503}); }
});

