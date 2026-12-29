import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { spawnSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createDemoServer, createLimiter, LIMITS } from './demo.mjs';

const routes = ['/v1/demo/normalized','/v1/demo/ambiguous','/v1/demo/rejected'];
const marker='DO_NOT_ECHO_TEST_SENTINEL';
async function withServer(fn,options={localTest:true}){
  const s=createDemoServer(options);
  await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve)});
  try{await fn(s.address().port,s)}finally{await new Promise(resolve=>{s.close(resolve);s.closeAllConnections()})}
}
function request(port,path,{method='GET',headers={},body}={}){
  return new Promise((resolve,reject)=>{
    const q=http.request({host:'127.0.0.1',port,path,method,headers,agent:false},r=>{
      const chunks=[];
      r.on('data',x=>chunks.push(x));
      r.on('end',()=>{
        const raw=Buffer.concat(chunks).toString('utf8');
        try{resolve({status:r.statusCode,headers:r.headers,raw,data:raw?JSON.parse(raw):null})}catch(e){reject(e)}
      })
    });
    q.on('error',reject);
    q.end(body);
  })
}
function error(r,status,code){
  assert.equal(r.status,status);
  assert.equal(r.data.error.code,code);
  assert.equal(r.data.canAuthorizeDeployment,false);
  assert.equal(r.headers['cache-control'],'no-store');
  assert(!r.raw.includes(marker));
}
test('no flag does not run or listen',()=>{
  const r=spawnSync(process.execPath,['demo.mjs'],{cwd:new URL('.',import.meta.url),encoding:'utf8',timeout:3000});
  assert.equal(r.status,2);assert.match(r.stderr,/DEMO_DISABLED/);
});
test('wrong flag or non-local address not accepted',()=>{
  for(const args of [['--host','0.0.0.0'],['--local-test','0.0.0.0'],['--local-test','100','x']]){
    const r=spawnSync(process.execPath,['demo.mjs',...args],{cwd:new URL('.',import.meta.url),encoding:'utf8',timeout:3000});
    assert.equal(r.status,2);assert.match(r.stderr,/DEMO_DISABLED/);
  }
});
test('disabled handler rejects fixed route',()=>withServer(async p=>error(await request(p,routes[0]),503,'DEMO_DISABLED'),{}));
test('fixed output is repeatable and never authorizes deployment',()=>withServer(async p=>{
  for(let i=0;i<routes.length;i++){
    const a=await request(p,routes[i]), b=await request(p,routes[i]);
    assert.equal(a.status,200);assert.equal(a.raw,b.raw);assert.equal(a.data.synthetic,true);
    assert.equal(a.data.mode,'SYNTHETIC_SAMPLE_ONLY');assert.equal(a.data.status,['UNVERIFIED','UNKNOWN','REJECT'][i]);
    assert.equal(a.data.canAuthorizeDeployment,false);
    assert.equal(a.headers['cache-control'],'no-store');assert.equal(a.headers['access-control-allow-origin'],undefined);
  }
}));
test('arbitrary path rejected without echo',()=>withServer(async p=>error(await request(p,'/v1/demo/do-not-echo-test-sentinel'),404,'NOT_FOUND')));
test('query strings and encoded path rejected',()=>withServer(async p=>{
  for(const x of [routes[0]+'?token='+marker,routes[0]+'?', '/v1/demo/%6eormalized','/v1//demo/normalized','/v1/demo/../normalized','/v1/demo/normalized%00'])error(await request(p,x),400,'INVALID_PATH')
}));
test('malformed absolute-form URL rejected',()=>withServer(async p=>error(await request(p,'http://example.invalid/v1/demo/normalized'),400,'INVALID_PATH')));
test('non-GET methods rejected',()=>withServer(async p=>{
  error(await request(p,routes[0],{method:'POST',headers:{'Content-Length':marker.length},body:marker}),405,'UNSUPPORTED_METHOD');
  error(await request(p,routes[0],{method:'PUT',headers:{'Content-Length':0}}),405,'UNSUPPORTED_METHOD');
}));
test('GET body rejected without reflected data',()=>withServer(async p=>error(await request(p,routes[0],{headers:{'Content-Length':Buffer.byteLength(marker)},body:marker}),400,'BODY_NOT_SUPPORTED')));
test('GET oversized body rejected',()=>withServer(async p=>{
  const body=marker.padEnd(LIMITS.bodyBytes+1,'X');
  error(await request(p,routes[0],{headers:{'Content-Length':Buffer.byteLength(body)},body}),413,'BODY_TOO_LARGE');
}));
test('chunked input rejected',()=>withServer(async p=>error(await request(p,routes[0],{headers:{'Transfer-Encoding':'chunked'},body:marker}),400,'BODY_NOT_SUPPORTED')));
test('no identity bypass and no secret echo',()=>withServer(async p=>{
  for(const k of ['x-magicapi-user','x-magicapi-plan','x-api-market-key','x-magicapi-key','x-request-id','x-forwarded-for','x-forwarded-host','forwarded']){
    error(await request(p,routes[0],{headers:{[k]:marker}}),400,'PROXY_IDENTITY_NOT_SUPPORTED');
  }
  for(const k of ['Authorization','Proxy-Authorization','Cookie'])error(await request(p,routes[0],{headers:{[k]:marker}}),400,'PROXY_IDENTITY_NOT_SUPPORTED');
}));
test('host header cannot pretend to be external origin',()=>withServer(async p=>error(await request(p,routes[0],{headers:{Host:'example.invalid'}}),403,'INVALID_HOST')));
test('minute cap covers invalid requests and is not client-header-based',()=>withServer(async p=>{
  error(await request(p,routes[0]+'?x='+marker),400,'INVALID_PATH');
  assert.equal((await request(p,routes[0])).status,200);
  const r=await request(p,routes[0],{headers:{'x-magicapi-user':'other-user'}});
  error(r,429,'RATE_LIMIT');assert.equal(r.headers['retry-after'],'60');
},{localTest:true,limitOptions:{perMinute:2,perUtcDay:4,clock:()=>0}}));
test('day cap reset and minute cap reset, backward clock fail closed',()=>{
  let now=0;const a=createLimiter({perMinute:2,perUtcDay:3,clock:()=>now});
  assert(a());assert(a());assert(!a());now=60000;assert(a());assert(!a());
  now=86400000;assert(a());now=0;assert(!a());
});
test('cannot configure higher local caps',()=>{
  assert.throws(()=>createLimiter({perMinute:31}));assert.throws(()=>createLimiter({perUtcDay:101}));assert.throws(()=>createLimiter({perMinute:0}));
});
test('malformed HTTP is fixed and does not reveal input',()=>withServer(async p=>{
  const r=await new Promise((resolve,reject)=>{
    const socket=net.connect(p,'127.0.0.1');let raw='';
    socket.setTimeout(3000,()=>{socket.destroy();reject(Error('timeout'))});
    socket.on('connect',()=>socket.write('GET / HTTP/1.1\r\nBad Header: '+marker+'\r\n\r\n'));
    socket.on('data',x=>raw+=x.toString());socket.on('end',()=>resolve(raw));socket.on('error',reject);
  });
  assert.match(r,/HTTP\/1.1 400/);assert.match(r,/MALFORMED_HTTP/);assert(!r.includes(marker));
}));
test('oversized header is fixed and no echo',()=>withServer(async p=>{
  const r=await request(p,routes[0],{headers:{'X-Example':marker.padEnd(LIMITS.headersBytes+10,'x')}});
  error(r,400,'MALFORMED_HTTP')
}));

test('100-continue not granted and body rejected without waiting for payload',()=>withServer(async p=>{
  const r=await new Promise((resolve,reject)=>{
    const q=http.request({host:'127.0.0.1',port:p,path:routes[0],method:'GET',headers:{'Expect':'100-continue','Content-Length':marker.length},agent:false},res=>{
      const chunks=[];res.on('data',x=>chunks.push(x));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,raw:Buffer.concat(chunks).toString(),data:JSON.parse(Buffer.concat(chunks).toString())}))
    });
    q.setTimeout(3000,()=>{q.destroy();reject(Error('timeout'))});
    q.on('continue',()=>{q.destroy();reject(Error('Unexpected 100 Continue'))});
    q.on('error',reject);q.flushHeaders();
  });
  error(r,400,'BODY_NOT_SUPPORTED');
}));
test('OpenAPI advertises exactly the local fixed GET cases and no inputs',()=>withServer(async p=>{
  const spec=JSON.parse(readFileSync(new URL('./openapi.json',import.meta.url),'utf8'));
  assert.deepEqual(Object.keys(spec.paths),routes);
  assert.deepEqual(spec.servers.map(x=>x.url),['http://127.0.0.1:8789']);
  assert.equal(spec.security,undefined);
  for(const path of routes){
    const item=spec.paths[path];
    assert.deepEqual(Object.keys(item),['get']);
    assert.equal(item.get.parameters,undefined);
    assert.equal(item.get.requestBody,undefined);
    const r=await request(p,path);
    const example=item.get.responses['200'].content['application/json'].example;
    for(const k of ['product','version','mode','case','status','code','synthetic','canAuthorizeDeployment'])assert.equal(r.data[k],example[k]);
  }
}));

test('actual explicit CLI binds loopback and exits after controlled test',async()=>{
  const reserve=net.createServer();
  await new Promise((resolve,reject)=>{reserve.once('error',reject);reserve.listen(0,'127.0.0.1',resolve)});
  const port=reserve.address().port;
  await new Promise(resolve=>reserve.close(resolve));
  const child=spawn(process.execPath,['demo.mjs','--local-test',String(port)],{cwd:new URL('.',import.meta.url),stdio:['ignore','pipe','pipe'],windowsHide:true});
  const exited=new Promise(resolve=>child.once('exit',resolve));
  try{
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('local CLI start timeout')),3000);
      child.once('error',e=>{clearTimeout(timer);reject(e)});
      child.once('exit',()=>{clearTimeout(timer);reject(Error('local CLI exited early'))});
      child.stdout.on('data',b=>{if(b.toString().includes('127.0.0.1:'+port)){clearTimeout(timer);resolve()}});
    });
    const r=await request(port,routes[0]);
    assert.equal(r.status,200);assert.equal(r.data.synthetic,true);assert.equal(r.data.canAuthorizeDeployment,false);
  }finally{
    child.kill();await exited;
  }
});
