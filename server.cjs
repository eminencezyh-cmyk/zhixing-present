const http=require('node:http'),https=require('node:https'),dns=require('node:dns').promises,ip=require('ipaddr.js')
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process')
const make=require('./export.cjs'),ai=require('./ai.cjs')
async function readUrl(link,n=0){
 const url=new URL(link)
 if(n>4||url.port||url.username||url.password||!['http:','https:'].includes(url.protocol))throw Error('仅支持标准端口的公开网页')
 const {address}=await dns.lookup(url.hostname,{family:4})
 const dest=ip.parse(address)
 // On a desktop with a TUN proxy, DNS returns a synthetic address even for public sites.
 // Only accept those results for normal public domain names, never for a literal address.
 const proxied=dest.match(ip.parse('198.18.0.0'),15)&&/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname)&&
  !/\.(local|localhost|test|internal|home|lan|invalid)$/i.test(url.hostname)
 if(dest.range()!=='unicast'&&!proxied)throw Error('仅支持公开网页')
 const res=await new Promise((resolve,reject)=>{
  const request=(url.protocol==='https:'?https:http).get(url,{family:4,autoSelectFamily:false,lookup:(_,o,cb)=>cb(null,address,4),headers:{'user-agent':'Mozilla/5.0 ZhixingReader','accept':'text/html, text/plain'},signal:AbortSignal.timeout(12000)},resolve)
  request.on('error',reject)
 })
 if([301,302,303,307,308].includes(res.statusCode)&&res.headers.location){res.destroy();return readUrl(new URL(res.headers.location,url),n+1)}
 if(res.statusCode!==200||!/^text\/(plain|html)/i.test(res.headers['content-type']||'')){res.destroy();throw Error('未获取公开正文，请改用粘贴资料')}
 const parts=[];let len=0
 for await(const data of res){if((len+=data.length)>4500000){res.destroy();throw Error('网页过大')}parts.push(data)}
 const {JSDOM}=require('jsdom'),{Readability}=require('@mozilla/readability')
 const doc=new JSDOM(Buffer.concat(parts),{url:url.href,contentType:res.headers['content-type']})
 try{const result=new Readability(doc.window.document.cloneNode(true)).parse()
  const text=(result?.textContent||doc.window.document.body.textContent).trim().replace(/[ \t]+/g,' ').replace(/\n\s*\n/g,'\n')
  if(!text||text.length>50000)throw Error('无有效正文或网页超过 5 万字，请粘贴所需段落')
  return {text,title:result?.title||url.hostname}
 }finally{doc.window.close()}
}
const assets={'/':'web/index.html','/app.js':'web/app.js','/engine.js':'web/engine.js','/style.css':'web/style.css','/cover.jpg':'web/cover.jpg','/local.js':'web/local.js','/icons.js':'node_modules/lucide/dist/umd/lucide.min.js','/zip.js':'node_modules/jszip/dist/jszip.min.js'}
const PORT=Number(process.env.ZX_PPT_PORT||3198),at='http://127.0.0.1:'+PORT
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
 const json=(data,code=200)=>{res.writeHead(code,{'Content-Type':'application/json;charset=utf-8'});res.end(JSON.stringify(data))}
 try{
  if(req.headers.host!=='127.0.0.1:'+PORT)return json({error:'本机访问地址错误'},403)
  const p=new URL(req.url,at).pathname
  if(req.method==='GET'){
   if(p==='/api/status')return json({app:'zhixing-present',codex:ai.available})
   if(!Object.hasOwn(assets,p))return json({},404)
   const mime={html:'text/html;charset=utf-8',js:'application/javascript;charset=utf-8',css:'text/css;charset=utf-8',jpg:'image/jpeg'}
   const f=assets[p],bytes=await fs.promises.readFile(path.join(__dirname,f))
   res.writeHead(200,{'Content-Type':mime[f.split('.').pop()]});return res.end(bytes)
  }
  if(req.method!=='POST'||req.headers.origin!==at||!req.headers['content-type']?.startsWith('application/json'))return json({error:'请求来源错误'},403)
  const buf=[];let len=0
  for await(const part of req){if((len+=part.length)>65*1024*1024)throw Error('项目超过 65 MB，请减少大图');buf.push(part)}
  const b=JSON.parse(Buffer.concat(buf).toString('utf8'))
  if(p==='/api/export'){
   const bytes=await make(b)
   res.writeHead(200,{'Content-Type':'application/vnd.openxmlformats-officedocument.presentationml.presentation','Content-Disposition':'attachment; filename="slides.pptx"'})
   return res.end(bytes)
  }
  if(p==='/api/read'){try{return json(await readUrl(b.url))}catch{throw Error('网页读取失败。请检查公开链接，或直接粘贴所需内容。')}}
  if(p==='/api/ai'){const abort=new AbortController();res.on('close',()=>{if(!res.writableEnded)abort.abort()});return json(await ai.run(b,abort.signal))}
  return json({},404)
 }catch(e){if(!res.headersSent)json({error:e.message},400)}
})
function launch(){if(process.argv.includes('--open'))spawn('rundll32.exe',['url.dll,FileProtocolHandler',at],{windowsHide:true,detached:true,stdio:'ignore'}).unref()}
server.on('error',async e=>{if(e.code==='EADDRINUSE'&&(await fetch(at+'/api/status').then(r=>r.json()).catch(()=>null))?.app==='zhixing-present'){launch();return}console.error(e.message);process.exitCode=1})
server.listen(PORT,'127.0.0.1',()=>{console.log('知行 PPT 工作台  '+at);launch()})
