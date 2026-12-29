import http from 'node:http';
import { pathToFileURL } from 'node:url';

export const LIMITS = Object.freeze({ perMinute: 30, perUtcDay: 100, bodyBytes: 1024, headersBytes: 4096 });
// These are process-local experimental limits only. They do not represent a
// marketplace or account-wide hard quota and reset when this process exits.
const fixed = Object.freeze({
  '/v1/demo/normalized': JSON.stringify({ product:'ExceptionGuard Market Demo', version:'0.1.0-local', mode:'SYNTHETIC_SAMPLE_ONLY', case:'normalized', status:'UNVERIFIED', code:'NORMALIZED_LOCAL_ONLY', synthetic:true, canAuthorizeDeployment:false, summary:{rawFindingCount:2,normalizedRows:2,unknownRows:0}, note:'Example of normalization only; source is not verified.' }),
  '/v1/demo/ambiguous': JSON.stringify({ product:'ExceptionGuard Market Demo', version:'0.1.0-local', mode:'SYNTHETIC_SAMPLE_ONLY', case:'ambiguous', status:'UNKNOWN', code:'INCOMPLETE_OR_AMBIGUOUS_REPORT', synthetic:true, canAuthorizeDeployment:false, summary:{rawFindingCount:2,normalizedRows:2,unknownRows:1}, note:'Example of an ambiguous finding; cannot authorize deployment.' }),
  '/v1/demo/rejected': JSON.stringify({ product:'ExceptionGuard Market Demo', version:'0.1.0-local', mode:'SYNTHETIC_SAMPLE_ONLY', case:'rejected', status:'REJECT', code:'REPORT_LIMIT_EXAMPLE', synthetic:true, canAuthorizeDeployment:false, note:'Example of a rejected oversized report; no report was received or scanned.' })
});
const errors = Object.freeze({
  DEMO_DISABLED:[503,'Demo is disabled.'],
  LOCAL_ONLY:[403,'Local testing only.'],
  INVALID_HOST:[403,'Local testing only.'],
  PROXY_IDENTITY_NOT_SUPPORTED:[400,'Proxy identity is not accepted by this local candidate.'],
  RATE_LIMIT:[429,'Local experimental request limit reached.'],
  UNSUPPORTED_METHOD:[405,'Only GET is supported.'],
  INVALID_PATH:[400,'Parameters, encodings and query strings are not accepted.'],
  NOT_FOUND:[404,'Unknown fixed demo route.'],
  BODY_NOT_SUPPORTED:[400,'Request bodies are not accepted.'],
  BODY_TOO_LARGE:[413,'Request body exceeds local rejection threshold.'],
  MALFORMED_HTTP:[400,'Malformed HTTP request.'],
  INTERNAL:[503,'Demo unavailable.'],
});
const errorBody = code => JSON.stringify({error:{code,message:errors[code][1]},mode:'SYNTHETIC_SAMPLE_ONLY',canAuthorizeDeployment:false});
function response(res,status,body,extra={}){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Content-Length':Buffer.byteLength(body),
    'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',Connection:'close',...extra});
  res.end(body);
}
function reject(res,code,extra={}){
  response(res,errors[code][0],errorBody(code),extra);
}
export function createLimiter({perMinute=LIMITS.perMinute,perUtcDay=LIMITS.perUtcDay,clock=Date.now}={}){
  if(!Number.isInteger(perMinute)||!Number.isInteger(perUtcDay)||perMinute<1||perUtcDay<1||
    perMinute>LIMITS.perMinute||perUtcDay>LIMITS.perUtcDay) throw new TypeError('Invalid local cap');
  let last=-1, minute=-1, day=-1, minuteCount=0, dayCount=0;
  return () => {
    const t=clock();
    if(!Number.isSafeInteger(t)||t<0||t<last)return false;
    last=t;
    const m=Math.floor(t/60000), d=Math.floor(t/86400000);
    if(m!==minute){minute=m;minuteCount=0;}
    if(d!==day){day=d;dayCount=0;}
    if(minuteCount>=perMinute||dayCount>=perUtcDay)return false;
    minuteCount++;dayCount++;return true;
  };
}
function validLocalHost(req){
  const port=req.socket.localPort;
  return Number.isInteger(port) && req.headers.host===`127.0.0.1:${port}`;
}
export function createDemoServer({localTest=false,limitOptions}={}){
  const admit=createLimiter(limitOptions);
  const handleRequest=(req,res)=>{
    try{
      if(localTest!==true)return reject(res,'DEMO_DISABLED');
      if(req.socket.remoteAddress!=='127.0.0.1')return reject(res,'LOCAL_ONLY');
      if(!admit())return reject(res,'RATE_LIMIT',{'Retry-After':'60'});
      if(!validLocalHost(req))return reject(res,'INVALID_HOST');
      const identityKeys=['x-magicapi-user','x-magicapi-plan','x-request-id','x-forwarded-for','x-forwarded-host','forwarded','x-api-market-key','x-magicapi-key','authorization','proxy-authorization','cookie'];
      if(identityKeys.some(k=>Object.hasOwn(req.headers,k)))return reject(res,'PROXY_IDENTITY_NOT_SUPPORTED');
      if(req.method!=='GET')return reject(res,'UNSUPPORTED_METHOD',{Allow:'GET'});
      const length=req.headers['content-length'];
      // Do not parse or retain a body, including chunked input. Close connection.
      if(length!==undefined && Number(length)>LIMITS.bodyBytes)return reject(res,'BODY_TOO_LARGE');
      if(Object.hasOwn(req.headers,'transfer-encoding') || (length!==undefined && length!=='0'))return reject(res,'BODY_NOT_SUPPORTED');
      if(typeof req.url!=='string'||!/^[a-z0-9/-]+$/.test(req.url)||req.url.includes('//'))return reject(res,'INVALID_PATH');
      if(!Object.hasOwn(fixed,req.url))return reject(res,'NOT_FOUND');
      response(res,200,fixed[req.url]);
    } catch {
      if(!res.headersSent)reject(res,'INTERNAL');
      else res.destroy();
    }
  };
  const server=http.createServer({maxHeaderSize:LIMITS.headersBytes,requestTimeout:3000,headersTimeout:3000,keepAliveTimeout:1000},handleRequest);
  // Never issue an informational 100 Continue; reject non-empty bodies up front.
  server.on('checkContinue',handleRequest);
  server.on('checkExpectation',(req,res)=>{
    if(!localTest)return reject(res,'DEMO_DISABLED');
    if(!admit())return reject(res,'RATE_LIMIT',{'Retry-After':'60'});
    reject(res,'BODY_NOT_SUPPORTED');
  });
  server.maxRequestsPerSocket=1;
  server.maxConnections=10; // local process only, no global distributed guarantee
  server.on('clientError',(_error,socket)=>{
    if(socket.writable){
      const body=errorBody('MALFORMED_HTTP');
      socket.end('HTTP/1.1 400 Bad Request\r\nContent-Type: application/json; charset=utf-8\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: '+Buffer.byteLength(body)+'\r\n\r\n'+body);
    }else socket.destroy();
  });
  return server;
}
function parsePort(value){
  if(value===undefined)return 8789;
  if(!/^\d{1,5}$/.test(value))return null;
  const port=Number(value);
  return Number.isInteger(port)&&port>=1024&&port<=65535?port:null;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2);
  const port=parsePort(args[1]);
  if(args[0]!=='--local-test'||args.length>2||port===null){
    process.stderr.write('DEMO_DISABLED: No external server. To test locally: node demo.mjs --local-test [port]\n');
    process.exitCode=2;
  }else{
    const server=createDemoServer({localTest:true});
    server.on('error',()=>{process.stderr.write('Local demo could not start.\n');process.exitCode=2;});
    server.listen(port,'127.0.0.1',()=>process.stdout.write('Local synthetic demo listening on 127.0.0.1:'+port+' (test only)\n'));
  }
}
