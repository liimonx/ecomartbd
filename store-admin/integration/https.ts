import { expect, type Browser } from "@playwright/test";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { request } from "node:http";
import { createServer } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";

// An isolated TLS terminator and a second, trusted browser origin. No system trust changes.
export async function verifyHttps(browser:Browser, cwd:string, env:NodeJS.ProcessEnv, email:string, password:string) {
  const admin="https://127.0.0.1:3192";
  const api="https://127.0.0.1:18443";
  const directory=mkdtempSync(join(tmpdir(),"staff-tls-"));
  const tls=()=>{
    try {
      execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-days","1",
        "-subj","/CN=127.0.0.1","-keyout","key.pem","-out","cert.pem"],{cwd:directory,stdio:"pipe"});
      return {key:readFileSync(join(directory,"key.pem")),cert:readFileSync(join(directory,"cert.pem"))};
    } finally {
      rmSync(directory,{recursive:true,force:true});
    }
  };
  const options=tls();
  const site=createServer(options,(_,res)=>res.end("<!doctype html><title>Staff session test</title>"));
  const proxy=createServer(options,(req,res)=>{
    const upstream=request({host:"127.0.0.1",port:18004,path:req.url,method:req.method,headers:req.headers},reply=>{
      res.writeHead(reply.statusCode ?? 500,reply.headers);
      reply.pipe(res);
    });
    upstream.on("error",()=>{res.writeHead(502);res.end();});
    req.pipe(upstream);
  });
  const server=spawn("php",["-S","127.0.0.1:18004","-t","public"],{
    cwd,stdio:"ignore",env:{...env,APP_URL:api,ADMIN_URL:admin,SANCTUM_STATEFUL_DOMAINS:"127.0.0.1:3192",
      SESSION_SECURE_COOKIE:"true",STAFF_WRITE_PERMISSIONS:"none"},
  });
  const context=await browser.newContext({ignoreHTTPSErrors:true});
  try {
    await once(site.listen(3192,"127.0.0.1"),"listening");
    await once(proxy.listen(18443,"127.0.0.1"),"listening");
    await expect.poll(async()=> {
      if(server.exitCode!==null) throw new Error("Cannot start HTTPS test backend");
      return context.request.get(api+"/up").then(r=>r.status()).catch(()=>0);
    }).toBe(200);
    const page=await context.newPage();
    await page.goto(admin);
    const result=await page.evaluate(async({api,email,password})=>{
      await fetch(api+"/sanctum/csrf-cookie",{credentials:"include"});
      const token=()=>decodeURIComponent(document.cookie.split("; ").find(c=>c.startsWith("XSRF-TOKEN="))?.slice(11) ?? "");
      const write=(path:string,body:object)=>fetch(api+"/api/"+path,{credentials:"include",method:"POST",
        headers:{"Content-Type":"application/json",Accept:"application/json","X-XSRF-TOKEN":token()},body:JSON.stringify(body)});
      const login=await write("staff/login",{email,password});
      const me=await fetch(api+"/api/staff/me",{credentials:"include",headers:{Accept:"application/json"}});
      const blocked=await write("staff/variants/1/adjustments",{delta:1,expected_stock:1,reason:"Read-only check"});
      return [login.status,me.status,(await me.json()).data?.write_abilities,blocked.status];
    },{api,email,password});
    expect(result).toEqual([200,200,[],403]);
    const cookies=await context.cookies(api);
    expect(cookies.find(c=>c.name===env.SESSION_COOKIE)).toMatchObject({secure:true,httpOnly:true,sameSite:"Lax"});
    expect(cookies.find(c=>c.name==="XSRF-TOKEN")).toMatchObject({secure:true,httpOnly:false});
    const denied=await context.request.get(api+"/api/staff/me",{headers:{Origin:"https://untrusted.example",Accept:"application/json"}});
    expect(denied.headers()["access-control-allow-origin"]).toBeUndefined();
    expect(denied.status()).toBe(401);
  } finally {
    await context.close();
    server.kill();
    site.close();
    proxy.close();
  }
}
