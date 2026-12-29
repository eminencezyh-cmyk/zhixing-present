'use strict'
const $=id=>document.getElementById(id), $all=(s,root=document)=>[...root.querySelectorAll(s)]
const esc=(s='')=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const I=(name,size=18)=>`<i data-lucide="${name}" width="${size}" height="${size}" stroke-width="1.7"></i>`
const B=(action,label='',icon='',cls='',title='',disabled=false)=>`<button type="button" data-do="${action}" class="${cls}" title="${esc(title||label)}" aria-label="${esc(title||label)}" ${disabled?'disabled':''}>${icon?I(icon):''}${label}</button>`
const num=n=>String(n).padStart(2,'0')
const icons=()=>lucide.createIcons()
const clock=n=>Math.floor(n/60)+' 分 '+num(n%60)+' 秒'
const time=()=>d.slides.reduce((v,s)=>v+E.seconds(s),0)
const current=()=>d.slides[d.index]
const spaces=['资料分析','架构生成','风格定稿','单页编辑','导出交付']
const dlg=$('dialog'), busy=$('busy')
let d,db,controller,revision=0,saved=0,history=[],future=[],panel=0,mode='演讲稿',search='',timer,typing='',cast=0,hasAI=false,mem=false
let customPrompts={},artTarget='pic'
function toast(s){$('message').textContent=s;$('message').className='on';clearTimeout(timer);timer=setTimeout(()=>$('message').className='',4200)}
function put(id,x){$(id).innerHTML=x}
function openDB(){
 return new Promise((res,rej)=>{
  const req=indexedDB.open('zhixing-ppt-v1',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('decks',{keyPath:'id'})
  req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error)
 })
}
function transact(k,...args){
 return new Promise((res,rej)=>{
  const tx=db.transaction('decks',['get','getAll'].includes(k)?'readonly':'readwrite')
  const req=tx.objectStore('decks')[k](...args)
  tx.oncomplete=()=>res(req.result);tx.onabort=()=>rej(tx.error)
 })
}
async function persist(){
 const rev=++revision
 d.updated=Date.now()
 if(!mem){if($('save'))$('save').textContent='正在保存'
  try{await transact('put',d);saved=rev;if(rev===revision&&$('save'))$('save').textContent='已自动保存'}
  catch{mem=true;toast('自动保存不可用，请下载项目备份');if($('save'))$('save').textContent='仅在内存'}
 }
}
function checkpoint(field=''){
 if(!field||typing!==field){
  history.push(structuredClone(d));if(history.length>25)history.shift()
  future=[]
 }
 typing=field
}
function commit(fn,opt={}){checkpoint();fn();normalize();persist();render(opt)}
function normalize(){
 d.index=Math.max(0,Math.min(d.slides.length-1,Number(d.index)||0))
 if(!d.slides.length)d.stage=0
 if(!spaces[d.stage])d.stage=0
}
function switchDeck(deck){d=deck;normalize();panel=0;mode='演讲稿';typing='';history=[];future=[];customPrompts={};dlg.close();persist();render()}
function navigate(i){
 if(!d.slides.length&&i!==0){toast('先到资料分析生成大纲');return}
 d.stage=i;typing='';persist();render()
}
function modal(title,body,cls=''){
 dlg.className=cls;dlg.innerHTML=`<div class="row modalTitle"><h2>${esc(title)}</h2>${B('close','','x','icon','关闭')}</div><div class="modalBody">${body}</div>`
 icons();if(!dlg.open)dlg.showModal()
}
function confirmBox(title,msg,label,fn){
 modal(title,`<p>${esc(msg)}</p><div class="actions">${B('close','取消')}<button id="confirm" class="gold">${esc(label)}</button></div>`)
 $('confirm').onclick=()=>{dlg.close();safely(fn)}
}
async function safely(fn){try{await fn()}catch(e){toast(e.name==='AbortError'?'已取消，原稿已保留':e.message||'操作失败')}}
async function api(key,body,title,help=''){
 if(busy.open)throw Error('请等待当前任务完成')
 controller=new AbortController();$('task').textContent=title;$('detail').textContent=help;busy.showModal()
 try{
  const r=await fetch('/api/'+key,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal})
  if(!r.ok)throw Error((await r.json()).error||'请求失败')
  return await (key==='export'?r.blob():r.json())
 }finally{busy.close();controller=null}
}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name.replace(/[\\/:*?"<>|]/g,'-');document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),90000)
}
const logo=`<svg width="44" height="42" viewBox="0 0 48 46"><defs><linearGradient id="g" x2="0.85" y2=".8"><stop stop-color="#fff5ce"/><stop offset=".45" stop-color="#ffda9f"/><stop offset="1" stop-color="#c57e48"/></linearGradient></defs><path d="M5 6h38l-9 9H12Z" fill="url(#g)"/><path d="M43 6v10L5 40V30Z" fill="url(#g)"/><path d="M5 40l9-9h22l7 9Z" fill="url(#g)"/><path d="M29 15h5l9-9Z" fill="#b47a52"/></svg>`
function shell(){
 const nav=[['new','新建文稿','square-plus'],['library','我的文稿','folder-open'],['stage0','项目资料','files'],['stage2','主题风格','palette'],['stage3','幻灯片','presentation'],['stage4','导出检查','file-check-2']]
 put('rail',`<div class="logo">${logo}<b>知行 PPT</b></div><div class="navBtns">${nav.map(([a,t,i])=>B(a,'',i,'navIcon '+(a==='stage'+d.stage?'active':''),t)).join('')}</div><div class="bottomBtns">${B('help','','circle-help','navIcon','使用帮助')+B('settings','','settings','navIcon','偏好设置')}<div class="avatar">知</div></div>`)
 put('top',`<div class="crumb"><strong>知行工作台</strong>${I('chevron-right',14)}<button data-do="library">我的文稿</button></div>
 <button class="search" data-do="find">${I('search',17)}<span>搜索文稿、页面或内容</span><kbd>Ctrl K</kbd></button>
 <div class="row topEnd"><span class="saved">${I('cloud-check',16)}<span id="save">${mem?'仅在内存':saved===revision?'已自动保存':'正在保存'}</span></span>${B('settings','Codex','bot','status '+(hasAI?'available':''),hasAI?'检测到 Codex 命令行':'未找到 Codex')+B('new','新建文稿','plus','dark')}</div>`)
 put('heading',`<div class="row title"><button class="projectName" data-do="rename" title="修改文稿名称">${esc(d.name)}${I('pencil-line',16)}</button><span class="badge">${d.sample?'示例项目':d.slides.length?'编辑中':'新建'}</span></div>
 <div class="row tools">${B('undo','','undo-2','icon','撤销 Ctrl Z',!history.length)+B('redo','','redo-2','icon','重做 Ctrl Y',!future.length)}<i class="sep"></i>${B('play','放映','play','dark','从当前页放映',!d.slides.length)}${B('export','导出 PPTX','download','gold','导出为 PowerPoint',!d.slides.length)}</div>`)
 put('steps',spaces.map((n,i)=>`<button data-do="stage${i}" class="step ${d.stage===i?'selected':''}"><span>${I(['files','list-tree','palette','panels-top-left','file-output'][i],21)}</span><b>${n}</b><small>${num(i+1)}</small></button>`).join(''))
}
function view(s,i=0,edit=false,deck=d){
 const p=E.page(deck,s,i)
 return `<div class="board" style="background:#${p.bg}">${p.background?`<img class="wall" src="${p.background}" alt="">`:''}${p.shade?'<div class="shade"></div>':''}${p.nodes.map(n=>{
 const xy=`left:${n.x/12.8}%;top:${n.y/7.2}%;width:${n.w/12.8}%;height:${n.h/7.2}%`
 if(n.kind==='pic')return `<img class="figure" style="${xy}" src="${n.src}" alt="插图">`
 if(n.kind==='line')return `<div class="stroke" style="${xy};background:#${n.color}"></div>`
 return `<div ${edit&&n.key!=='n'?`data-edit="${n.key}" title="点击修改文字"`:''} class="word" style="${xy};color:#${n.color};font-family:'${esc(n.font)}',sans-serif;font-size:${n.size/12.8}cqw;text-align:${n.align};font-weight:${n.bold?700:400}"><span>${esc(n.value)}</span></div>`
 }).join('')}</div>`
}
function thumb(s,i){
 return `<button class="thumb ${d.index===i?'active':''}" data-do="go:${i}" title="${esc(s.title)}"><span>${num(i+1)}</span><div>${view(s,i)}${s.locked?I('lock-keyhole',13):''}</div></button>`
}
const fld=(label,k,value,rows=0,hint='',extra='')=>`<label class="field"><span>${label}${extra}</span>${rows?`<textarea rows="${rows}" data-bind="${k}" placeholder="${esc(hint)}">${esc(value)}</textarea>`:`<input data-bind="${k}" value="${esc(value)}" placeholder="${esc(hint)}">`}</label>`
const tabs=(arr,n,op)=>`<div class="tabs">${arr.map((v,i)=>B(op+':'+i,v,'',i===n?'on':'')).join('')}</div>`
function issues(s){return E.page(d,s,d.index).issues}
function property(){
 const s=current()
 let body=''
 if(panel===0)body=`${fld('标题','title',s.title,2,'输入本页标题')+fld('副标题','subtitle',s.subtitle,2,'补充一句说明')}
 <div class="row fieldHead"><b>正文要点</b>${B('addPoint','添加','plus','textbtn','添加要点',s.points.length>=24)}</div>
 <div class="points">${s.points.map((v,i)=>`<div class="point"><span>${num(i+1)}</span><textarea rows="2" data-bind="p${i}" placeholder="输入要点">${esc(v)}</textarea>${B('rmPoint:'+i,'','x','mini','删除要点')}</div>`).join('')||'<div class="empty">本页暂无要点</div>'}</div>
 ${s.points.length>1?B('split','拆分为两页','columns-2','textbtn'):''}
 <div class="driver">${fld('改写要求','ai',customPrompts[s.id]||'',2,'例如，保留关键数字，缩短标题')}</div>
 <div class="row lockrow">${B('lock',s.locked?'已锁定本页':'锁定本页',s.locked?'lock-keyhole':'lock-open','textbtn')}<small>${s.locked?'整稿重写时保留':'手动改字后自动锁定'}</small></div>`
 else if(panel===1)body=`<h4>页面版式</h4><div class="layGrid">${Object.entries(E.layouts).map(([k,v])=>B('layout:'+k,v,({cover:'panel-top',split:'columns-2',columns:'columns-3',steps:'list-ordered',list:'list',end:'align-center'})[k],s.layout===k?'picked':'')).join('')}</div><p>添加插图后优先使用图文布局。要点超过 4 条时自动改用列表。</p><h4>整套文稿主题</h4>${palette()}${B('stage2','完整风格设置','palette','dark fill')}`
 else body=`<h4>当前页素材</h4>${['pic','bg'].map((k,j)=>`<div class="asset"><div class="row"><b>${j?'背景图':'内容插图'}</b>${s[k]?B('remove:'+k,'','trash-2','mini','移除图片'):''}</div>${s[k]?`<img src="${s[k]}" alt="当前素材">`:''}${B('upload:'+k,s[k]?'替换图片':'上传图片','image-plus','dark fill')}</div>`).join('')}
 <h4>AI 生图</h4>${tabs(['插图','背景图'],artTarget==='pic'?0:1,'art')+fld('画面描述','prompt',s.prompt||'',3,'留空时根据本页内容构思')}<p>调用本机 Codex 生图，使用账号额度。生成后先预览再插入。</p>`
 return `<div class="bar"><h3>页面设置</h3><span class="tag">${esc(s.role)}</span></div>${tabs(['内容','版式','配图'],panel,'panel')}<div class="inspectorBody">${body}</div>
 ${panel===1?'':`<div class="inspectorEnd">${B(panel===0?'rewrite':'makePic',panel===0?'AI 改写本页':'AI 生成图片','sparkles','gold fill')}</div>`}`
}
function editor(){
 const s=current()
 return `<div class="editor">
 <div class="card film"><div class="bar"><h3>幻灯片 <small>${d.slides.length}</small></h3>${B('add','','plus','mini','在后面添加一页')}</div>
 <div id="thumbs">${d.slides.map(thumb).join('')}</div><div class="footButtons">${B('add','添加页面','plus','dark fill')}</div></div>
 <div class="center">
 <div class="card canvas"><div class="bar"><div class="row"><h3>画布</h3><span class="position">${num(d.index+1)} / ${num(d.slides.length)}</span></div><div class="row thin">${B('up','','arrow-up','mini','上移本页',!d.index)+B('down','','arrow-down','mini','下移本页',d.index===d.slides.length-1)+B('copy','','copy','mini','复制本页')+B('delete','','trash-2','mini','删除本页',d.slides.length===1)}<i class="sep"></i>${B('play','','maximize','mini','放大预览')}</div></div>
 <div id="canvas">${view(s,d.index,true)}</div>
 <div class="canvasFoot"><span>16:9　宽屏</span><div class="row">${B('prev','','chevron-left','mini','上一页',!d.index)}<span>第 ${d.index+1} 页</span>${B('next','','chevron-right','mini','下一页',d.index===d.slides.length-1)}</div><span id="check"></span></div></div>
 <div class="card speaker"><div class="bar"><div class="row">${B('notes','演讲稿','notebook-pen',mode==='演讲稿'?'textbtn current':'textbtn muted')+B('source','资料依据','','textbtn '+(mode==='演讲稿'?'muted':'current'))}</div><div class="row"><small id="duration"></small>${mode==='演讲稿'?B('genNotes','生成讲稿','wand-sparkles','textbtn'):''}</div></div>
 ${mode==='演讲稿'?`<textarea data-bind="notes" placeholder="输入演讲稿，导出时会保存在备注区…">${esc(s.notes)}</textarea>`:`<div class="reference">${esc(s.ref||'本页暂未记录来源。')}<button data-do="stage0">查看原始资料 ↗</button></div>`}</div>
 </div>
 <div class="card inspector" id="inspector">${property()}</div>
 </div>`
}


function palette(){return `<div class="palettes">${[...E.themes,...(d.brand?[d.brand.theme]:[])].map((t,i)=>`<button class="swatch ${t.join()===d.theme.join()?'picked':''}" data-do="theme:${i}"><span>${t.slice(1).map(c=>`<i style="background:#${c}"></i>`).join('')}</span>${esc(t[0])}</button>`).join('')}</div>`}
function sources(){
 return `<div class="two"><div class="card pad col">
 <div class="bar"><h2>项目资料</h2>${B('clear','清空资料','eraser','textbtn muted')}</div>
 <div class="fileTools">${B('doc','导入文档','file-up','dark')+B('photo','添加图片','image-plus','dark')+B('url','读取网页','link','dark')}</div>
 ${d.materials.length||d.photo?`<div class="chips">${d.materials.map(v=>`<span>${esc(v)}</span>`).join('')}${d.photo?`<img src="${d.photo}">${B('noPhoto','移除参考图','x','textbtn')}`:''}</div>`:''}
 <textarea class="sourceText" data-bind="sourceText" placeholder="把项目说明、会议记录或文章粘贴到这里。也可以拖入 DOCX、PPTX、TXT、Markdown 或图片。">${esc(d.source)}</textarea>
 <div class="bar"><small id="count">${d.source.length} 字</small>${B('sample','打开示例项目','book-open','textbtn')}</div>
 </div><div class="card pad settings col"><h2>生成设置</h2>${fld('文稿名称','name',d.name,0,'输入文稿名称')+fld('面向听众','audience',d.audience)}
 <div class="row"><b>计划页数</b><div class="row counter">${B('less','','minus','mini','减少页数',d.count<=2)}<span>${d.count} 页</span>${B('more','','plus','mini','增加页数',d.count>=30)}</div></div>
 ${tabs(['本地整理','Codex AI'],d.mode==='local'?0:1,'model')}
 <p>${d.mode==='local'?'按原文分段提取要点，页数随素材量调整。长段落保留在讲稿，图片作为封面插图。':'使用本机 Codex 账号额度。点击生成后会发送本项目资料、参考图和生成要求。'}</p>
 ${d.mode==='ai'?fld('生成要求','rule',d.rule,3,'例如，先讲问题，再用案例讲解决方法。'):''}
 <div class="grow"></div>${B('generate','分析资料并生成架构','sparkles','gold fill')+B('fast','直接生成并进入编辑','zap','dark fill')}</div></div>`
}
function outline(){
 return `<div class="two"><div class="card pad outline"><div class="bar"><h2>确认页面架构 <small>${d.slides.length} 页</small></h2>${B('add','添加一页','plus','dark')}</div><div class="outRows">
 ${d.slides.map((s,i)=>`<div class="outrow"><b>${num(i+1)}</b><input aria-label="页面角色" data-bind="o:${i}:role" value="${esc(s.role)}"><div><input aria-label="标题" data-bind="o:${i}:title" value="${esc(s.title)}" placeholder="本页标题"><input aria-label="说明" data-bind="o:${i}:subtitle" value="${esc(s.subtitle)}" placeholder="本页说明"></div><div class="row thin">${B('lock:'+i,'',s.locked?'lock-keyhole':'lock-open','mini '+(s.locked?'selected':''),'锁定或解锁')+B('up:'+i,'','arrow-up','mini','上移',!i)+B('down:'+i,'','arrow-down','mini','下移',i===d.slides.length-1)+B('delete:'+i,'','trash-2','mini','删除',d.slides.length===1)}</div></div>`).join('')}</div></div>
 <div class="card pad settings col"><h2>内容策略</h2><div class="stat"><small>听众</small><b>${esc(d.audience)}</b><small>预计演讲时长</small><b>${clock(time())}</b><small>结构</small><p>${d.slides.map(s=>esc(s.role)).join(' → ')}</p></div>
 ${fld('架构调整要求','rule',d.rule,3,'例如，把案例放到第 2 页，并合并重复内容。')}
 <p>手动修改后自动锁定本页。AI 重新规划时按当前页码保留锁定内容。</p>${B('replan','Codex 调整架构','sparkles','dark fill')}<div class="grow"></div>${B('stage2','确认架构并定风格','arrow-right','gold fill')}</div></div>`
}
function style(){
 const s=current()
 return `<div class="two"><div class="card pad col stylecard"><div class="bar"><h2>风格预览</h2><div class="row">${B('prev','','chevron-left','mini','上一页',!d.index)}${d.index+1} / ${d.slides.length}${B('next','','chevron-right','mini','下一页',d.index+1===d.slides.length)}</div></div><div>${view(s,d.index)}</div>
 <div class="strip">${d.slides.map(thumb).join('')}</div></div>
 <div class="card pad settings col"><h2>视觉风格</h2><div class="layGrid">${E.kinds.map((n,i)=>B('kind:'+i,n,'',d.kind===i?'picked':'')).join('')}</div>
 <h4>主题配色</h4>${palette()}
 ${d.theme[0]===E.themes[0][0]?B('artToggle',d.art?'使用鎏金封面图':'使用纯色封面',d.art?'toggle-right':'toggle-left','textbtn'):''}
 ${B('brand','导入企业主题','upload','dark fill')}<p>从 PPTX 或 POTX 读取主题色与标题字体，或从图片取色。当前字体为 ${esc(d.font)}。自定义背景优先显示。</p>
 <div class="grow"></div>${B('stage3','确认风格并进入编辑','arrow-right','gold fill')}</div></div>`
}
function review(){
 const errors=d.slides.flatMap((s,i)=>issues(s).map(m=>[i,m]))
 return `<div class="two"><div class="card pad col"><div class="bar"><h2>终稿预览</h2><small>点击页面继续修改</small></div>
 <div class="previews">${d.slides.map((s,i)=>`<button data-do="edit:${i}">${view(s,i)}<span>${num(i+1)}　${esc(s.title)}</span></button>`).join('')}</div></div><div class="card pad col settings">
 <h2>导出检查</h2><div class="stat"><b>${d.slides.length} 页　·　16:9 宽屏</b><small>预计讲解 ${clock(time())}</small><small>${d.slides.filter(s=>s.notes.trim()).length} 页附演讲备注</small></div>
 ${errors.length?errors.map(([i,m])=>B('edit:'+i,'第 '+(i+1)+' 页 · '+m,'triangle-alert','textbtn bad')).join(''):`<div class="good">${I('circle-check')} 标题和正文已通过版面检查</div>`}
 <p>导出独立文本框、图片、形状和备注。不同电脑的字体可能影响排版，请在演示设备上复核。</p><div class="grow"></div>
 ${B('playFirst','从头放映','play','dark fill')+B('backup','保存项目备份','archive','dark fill')+B('script','下载演讲稿','notebook-text','dark fill')+B('export','导出 PPTX','download','gold fill',null,errors.length>0)}</div></div>`
}
function status(){
 if(!$('check'))return
 const errors=issues(current())
 $('check').className=errors.length?'bad':'good'
 $('check').textContent=errors[0]||'排版正常'
 $('duration').textContent='约 '+E.seconds(current())+' 秒'
}
function render({keep=false}={}){
 const positions=['.inspectorBody','.outline','.settingsScroll','#thumbs','.strip'].map(s=>[s,document.querySelector(s)?.scrollTop||0])
 shell();put('stage',[sources,outline,style,editor,review][d.stage]());icons();status()
 const tools=document.querySelector('#stage .settings')
 if(tools){
  const content=document.createElement('div'),actions=document.createElement('div')
  content.className='settingsScroll col';actions.className='settingsActions col'
  const children=Array.from(tools.children),cut=children.findIndex(item=>item.classList.contains('grow'))
  for(let k=1;k<children.length;k++){
   const el=children[k]
   if(cut===k){el.remove();continue}
   ;(k>cut||el.dataset.do==='replan'?actions:content).appendChild(el)
  }
  tools.append(content,actions)
 }
 positions.forEach(([s,y])=>{let el=document.querySelector(s);if(el&&(keep||s==='#thumbs'))el.scrollTop=y})
 const thumb=document.querySelector('.thumb.active')
 if(thumb){
  const holder=thumb.parentElement
  if(holder.clientWidth<holder.scrollWidth-2)holder.scrollLeft=thumb.offsetLeft-holder.offsetLeft-(holder.clientWidth-thumb.offsetWidth)/2
  if(holder.clientHeight<holder.scrollHeight-2){
   const delta=thumb.getBoundingClientRect().top-holder.getBoundingClientRect().top
   if(delta<0)holder.scrollTop+=delta
   if(delta+thumb.offsetHeight>holder.clientHeight)holder.scrollTop+=delta+thumb.offsetHeight-holder.clientHeight
  }
 }
 if(!keep&&innerWidth<=900&&d.stage!==3)window.scrollTo(0,0)
}
function field(k,v){
 const s=current(),[what,n,f]=k.split(':')
 if(k==='ai'){customPrompts[s.id]=v;return}
 checkpoint(k)
 if(['name','audience','rule','sourceText'].includes(k)){
  d[k==='sourceText'?'source':k]=v
  if(k==='sourceText')$('count').textContent=v.length+' 字'
  if(k==='name')document.querySelector('.projectName').firstChild.textContent=v||'未命名演示文稿'
 }else if(what==='o'){
  d.slides[n][f]=v;d.slides[n].locked=true
  const el=document.querySelector('[data-do="lock:'+n+'"]')
  el.classList.add('selected');el.innerHTML=I('lock-keyhole');icons()
 }else{
  if(/^p\d+$/.test(k))s.points[+k.slice(1)]=v
  else s[k]=v
  if(k!=='prompt'){
   s.locked=true
   if(document.querySelector('.lockrow')){document.querySelector('.lockrow').innerHTML=B('lock','已锁定本页','lock-keyhole','textbtn')+'<small>整稿重写时保留</small>';icons()}
  }
  if($('canvas')){put('canvas',view(s,d.index,true));document.querySelector('.thumb.active').outerHTML=thumb(s,d.index);status();icons()}
 }
 persist();document.querySelector('[data-do="undo"]').disabled=false;document.querySelector('[data-do="redo"]').disabled=true
}
document.addEventListener('input',e=>{if(e.target.dataset.bind)field(e.target.dataset.bind,e.target.value)})
document.addEventListener('focusout',()=>typing='')


async function library(find=false){
 const all=mem?[d]:(await transact('getAll')).sort((a,b)=>b.updated-a.updated)
 modal(find?'查找文稿与页面':'我的文稿',`<div class="row"><input id="searchInput" placeholder="搜索名称、标题、演讲稿或要点">${B('restore','导入备份','folder-open','dark')}</div><div id="matches"></div><div class="row libfoot"><small>文稿保存在此浏览器本地</small>${B('backup','备份当前项目','download','textbtn')}</div>`,'wide')
 function refresh(){
  const q=$('searchInput').value.toLowerCase().trim()
  put('matches',all.map((x,i)=>{
   const found=q?x.slides.map((s,j)=>[s,j]).filter(([s])=>[s.title,s.subtitle,s.notes,...s.points].join(' ').toLowerCase().includes(q)):[]
   if(q&&!found.length&&!x.name.toLowerCase().includes(q))return ''
   return `<div class="result"><div class="row"><button data-do="open:${i}" class="deckLink"><span>${x.slides.length?view(x.slides[0],0,false,x):I('files')}</span><b>${esc(x.name)}<small>${x.slides.length} 页　${new Date(x.updated).toLocaleString()}</small></b></button>${x.id===d.id?'<small>当前项目</small>':B('trash:'+i,'','trash-2','mini','删除文稿')}</div>${found.map(([s,j])=>`<button class="match" data-do="open:${i}:${j}">${num(j+1)}　${esc(s.title)}</button>`).join('')}</div>`
  }).join('')||'<p class="empty">没有找到匹配的文稿</p>');icons()
 }
 window.listCache=all;refresh();$('searchInput').oninput=refresh;$('searchInput').focus()
}
function ask(title,label,initial,fn){
 modal(title,`<form id="ask"><input id="answer" placeholder="${esc(label)}" value="${esc(initial)}" required maxlength="520"><div class="actions">${B('close','取消')}<button type="submit" class="gold">确认</button></div></form>`)
 $('answer').select();$('ask').onsubmit=e=>{e.preventDefault();let value=$('answer').value.trim();if(value){dlg.close();safely(()=>fn(value))}}
}
const acceptImage='image/jpeg,image/png,image/webp'
function pick(type,detail){
 const el=$('openFile');el.value='';el.accept=({doc:'.txt,.md,.docx,.pptx',restore:'.zxdeck,.json',brand:'.potx,.pptx,'+acceptImage})[type]||acceptImage
 el.onchange=()=>{if(el.files[0])safely(()=>importFile(el.files[0],type,detail))};el.click()
}
function appendText(name,v){
 if(!v.trim())throw Error('未识别到文字，请检查文档内容')
 if(v.length+d.source.length>250000)throw Error('资料超过 25 万字，请拆分文档')
 commit(()=>{d.source+=(d.source?'\n\n':'')+v.trim();d.materials.push(name);if(!d.name.trim()||d.name==='未命名演示文稿')d.name=name.replace(/\.[a-z0-9]+$/i,'').slice(0,45)})
 toast('已导入 '+name)
}
async function importFile(f,type,k){
 if(f.size>65e6)throw Error('文件过大，请压缩后再导入')
 if(type==='doc')return appendText(f.name,/\.(docx|pptx)$/i.test(f.name)?await fromOffice(f):await f.text())
 if(type==='brand'){
  const t=/\.po?tx$/i.test(f.name)||/\.pptx$/i.test(f.name)?await fromOffice(f,true):await resizePhoto(f,true)
  commit(()=>{d.brand=t;d.theme=t.theme;d.font=t.font});toast('已应用 '+t.theme[0]+' · '+t.font);return
 }
 if(type==='restore'){
  const obj=JSON.parse(await f.text());E.validate(obj)
  if(!Number.isInteger(obj.count)||obj.count<2||obj.count>30||!Number.isInteger(obj.stage)||obj.stage<0||obj.stage>4||!Number.isInteger(obj.index))throw Error('项目参数无效')
  if(obj.photo&&!E.okImage(obj.photo))throw Error('无效参考图')
  if(obj.brand)E.validate({...obj,theme:obj.brand.theme,font:obj.brand.font})
  obj.slides.forEach(s=>s.id=uid());switchDeck({...blank(),...obj,id:uid(),materials:Array.isArray(obj.materials)?obj.materials:[]});toast('已还原为新项目');return
 }
 let pic=await resizePhoto(f)
 commit(()=>{if(type==='photo')d.photo=pic;else{current()[k]=pic;current().locked=true}})
}
function clean(s) {
 return slide({title:String(s.title||''),role:String(s.role||'正文').slice(0,10),subtitle:String(s.subtitle||''),points:s.points.map(String),notes:String(s.notes||''),ref:String(s.ref||''),layout:Object.hasOwn(E.layouts,s.layout)?s.layout:'list'})
}
function aiData(action){
 const s=current()
 return {action,source:d.source,photo:action==='outline'?d.photo:null,name:d.name,kind:E.kinds[d.kind],audience:d.audience,
 count:d.count,instruction:action==='outline'?d.rule:customPrompts[s?.id]||'',outline:d.slides.map(s=>s.title),
 slide:s&&action!=='outline'?{title:s.title,subtitle:s.subtitle,role:s.role,points:s.points,notes:s.notes,ref:s.ref}:undefined}
}
async function aiCall(body){
 if(!hasAI)throw Error('未检测到本机 Codex，仍可使用本地整理')
 return api('ai',body,body.action==='image'?'Codex 正在绘制图片':'Codex 正在撰写内容','使用本机登录账号。可随时取消，原稿会保留。')
}
async function generate(fast,replan=false){
 let list
 if(!replan&&d.mode==='local')list=localDraft(d)
 else{
  const payload=aiData('outline')
  if(replan){payload.count=d.slides.length;payload.outline=d.slides.map(s=>({title:s.title,subtitle:s.subtitle,locked:s.locked}));payload.instruction+=' 请保留已锁定页的顺序。'}
  list=(await aiCall(payload)).slides.map(clean)
 }
 if(!list.length)throw Error('未得到可用的页面')
 if(replan||d.slides.length){
  d.slides.forEach((s,i)=>{if(s.locked){if(i<list.length)list[i]=s;else list.push(s)}})
 }
 E.validate({...d,slides:list})
 commit(()=>{d.slides=list;d.index=0;d.stage=fast?3:1;d.sample=false;panel=0;if(!d.name.trim()||d.name==='未命名演示文稿')d.name=list[0].title||'未命名演示文稿'})
 toast('已生成 '+list.length+' 页'+(d.mode==='local'&&!replan?' · 本地整理':' · Codex'))
}
function requestGenerate(fast,replan=false){
 if(!d.source.trim()&&!d.photo&&!replan)throw Error('请先添加项目资料')
 if(d.slides.length)return confirmBox('更新当前架构', (replan?'将使用 Codex 处理当前资料和架构。':'')+'将替换未锁定页面，手动锁定的页面会保留。可以撤销本次操作。','继续生成',()=>generate(fast,replan))
 return generate(fast,replan)
}
async function rewrite(notes=false){
 const s=current(),obj=await aiCall(aiData(notes?'notes':'rewrite')),v=clean(obj.slides[0])
 E.validate({...d,slides:[v]})
 modal(notes?'预览新讲稿':'预览单页改写',`<div class="diff">${notes?'':view({...s,...v,pic:s.pic,bg:s.bg})}<p>${esc(v.notes)}</p></div><small>确认后只更新第 ${d.index+1} 页，其他页面保持不变。</small><div class="actions">${B('close','保留原稿')}<button id="apply" class="gold">应用到本页</button></div>`,'wide')
 $('apply').onclick=()=>{dlg.close();commit(()=>{if(notes)s.notes=v.notes;else Object.assign(s,{title:v.title,subtitle:v.subtitle,points:v.points,notes:v.notes,ref:v.ref,role:v.role});s.locked=true})}
}
async function picture(){
 const s=current(),bg=artTarget==='bg'
 const res=await aiCall({action:'image',instruction:(bg?'16:9横版背景图，留出左边和中间暗色空间放白字。':'3:4 竖版内容插图，主体居中。')+'不要文字和水印。主题'+s.title+' '+s.points.join(' ')+'。配色'+d.theme[0]+'。'+(s.prompt||'')})
 const src=await resizePhoto(res.image)
 modal('预览图片',view({...s,[artTarget]:src})+'<div class="actions">'+B('close','取消')+'<button class="gold" id="apply">插入本页</button></div>','wide')
 $('apply').onclick=()=>{dlg.close();commit(()=>{s[artTarget]=src;s.locked=true})}
}
function play(i){
 cast=i;const m=$('show')
 m.hidden=false;m.innerHTML=`<div class="screen">${view(d.slides[i],i)}</div><div class="player row">${B('left','','chevron-left','mini','上一页',!i)}${i+1} / ${d.slides.length}${B('right','','chevron-right','mini','下一页',i+1===d.slides.length)}${B('exit','','x','mini','结束放映')}</div>`
 icons();if(!document.fullscreenElement&&m.requestFullscreen)m.requestFullscreen().catch(()=>{})
}
function stopShow(){$('show').hidden=true;$('show').innerHTML='';if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)stopShow()})
async function exported(){
 if(!d.slides.length)return
 if(d.slides.some(s=>issues(s).length)){navigate(4);return toast('请先处理右侧的版面提示')}
 const file=await api('export',{name:d.name,theme:d.theme,art:d.art,kind:d.kind,font:d.font,source:'',slides:d.slides},'正在写入 PPTX','正在生成独立的文字、素材和备注')
 download(file,d.name+'.pptx');toast('PPTX 已生成，请查看浏览器下载记录')
}
function settings(){
 modal('生成偏好',`<h4>当前项目的整稿生成方式</h4>${tabs(['本地整理','Codex AI'],d.mode==='local'?0:1,'model')}
 <p>本地整理按资料分段提取，所有资料留在本机。Codex 生成大纲、改写、撰写讲稿会将本项目资料和相关要求发给 Codex，生图会发送本页的主题、要点和画面需求，使用当前账号额度。</p>
 <div class="row"><b>Codex 命令行</b><span class="${hasAI?'good':'bad'}">${hasAI?'已检测到':'未安装'}</span></div><p>命令行可用不代表账号仍有额度。生成使用单独的只读任务。项目保存在当前浏览器，清理浏览数据前请先备份。</p>
 <div class="actions">${B('backup','备份项目','download','dark')+B('close','完成','','gold')}</div>`)
}
function help(){
 modal('使用知行 PPT',`<p>点击「新建文稿」粘贴资料，或导入 DOCX、PPTX、TXT、Markdown、图片和公开网页。先确认大纲和主题，再逐页编辑。</p><p>在画布上点击文字即可修改。手动修改会锁定该页，重新生成整套内容时保留。改写单页和插图均可先预览。点击「导出交付」检查整套文稿。</p><p>Ctrl + K 查找　　Ctrl + Z 撤销　　Ctrl + Y 重做<br>← → 切页　　Esc 退出放映</p><div class="actions">${B('sample','打开示例','book-open','dark')+B('close','知道了','','gold')}</div>`)
}


async function act(a){
 const [op,key,r]=a.split(':'),i=key===undefined?d.index:+key,s=d.slides[i]
 if(op.startsWith('stage'))return navigate(+op.slice(-1))
 const refresh=()=>render({keep:true})
 switch(op){
 case 'close':return dlg.close()
 case 'stop':return controller?.abort()
 case 'help':return help()
 case 'settings':return settings()
 case 'new':return switchDeck(blank())
 case 'sample':return switchDeck(sample())
 case 'library':case 'find':return library(op==='find')
 case 'open':{const item=window.listCache[i];if(r!==undefined){item.stage=3;item.index=+r}return switchDeck(item)}
 case 'trash':return confirmBox('删除文稿','将从此浏览器删除「'+window.listCache[i].name+'」，删除后无法撤销。','删除',async()=>{await transact('delete',window.listCache[i].id);await library()})
 case 'backup':return download(new Blob([JSON.stringify(d)],{type:'application/json'}),d.name+'.zxdeck')
 case 'script':return download(new Blob(['\ufeff'+d.slides.map((s,i)=>num(i+1)+'  '+s.title+'\n'+s.notes).join('\n\n')],{type:'text/plain'}),d.name+'-演讲稿.txt')
 case 'restore':case 'doc':case 'photo':case 'brand':case 'upload':return pick(op,key)
 case 'noPhoto':return commit(()=>d.photo='')
 case 'clear':return confirmBox('清空资料','已生成的幻灯片会保留。','清空',()=>commit(()=>{d.source='';d.materials=[];d.photo=''}))
 case 'rename':return ask('文稿名称','名称',d.name,x=>commit(()=>d.name=x.slice(0,75)))
 case 'url':return ask('读取公开网页','https://…','',async url=>{const x=await api('read',{url},'正在读取正文');appendText(x.title,x.text)})
 case 'undo':case 'redo':{
  const from=op==='undo'?history:future,to=op==='undo'?future:history
  if(from.length){to.push(d);d=from.pop();typing='';persist();render()}return
 }
 case 'model':commit(()=>d.mode=i?'ai':'local',{keep:true});if(dlg.open)settings();return
 case 'more':case 'less':return commit(()=>d.count=Math.max(2,Math.min(30,d.count+(op==='more'?1:-1))),{keep:true})
 case 'generate':case 'fast':case 'replan':return requestGenerate(op==='fast',op==='replan')
 case 'kind':return commit(()=>{d.kind=i;d.theme=E.themes[[0,1,2,4,5,3][i]].slice();d.font='Microsoft YaHei'}, {keep:true})
 case 'theme':return commit(()=>{d.theme=(E.themes[i]||d.brand.theme).slice();d.font=E.themes[i]?'Microsoft YaHei':d.brand.font},{keep:true})
 case 'artToggle':return commit(()=>d.art=!d.art,{keep:true})
 case 'panel':panel=i;put('inspector',property());icons();return
 case 'go':case 'prev':case 'next':case 'edit':{
  d.index=Math.max(0,Math.min(d.slides.length-1,op==='prev'?d.index-1:op==='next'?d.index+1:i))
  if(op==='edit')d.stage=3
  typing='';persist();render();return
 }
 case 'lock':return commit(()=>s.locked=!s.locked,{keep:true})
 case 'add':case 'copy':case 'split':{
  if(d.slides.length>=60)throw Error('文稿最多 60 页')
  commit(()=>{
   let x=op==='add'?slide({title:'新页面'}):{...structuredClone(s),id:uid()}
   if(op==='split'){
    x.points=s.points.splice(Math.ceil(s.points.length/2));x.title+='（续）';x.notes=draftNotes(x);x.pic='';s.locked=x.locked=true
   }
   d.slides.splice(i+1,0,x);d.index=i+1;panel=0
  },{keep:true})
  if(d.stage===1)document.querySelector('[data-bind="o:'+d.index+':title"]')?.scrollIntoView({block:'nearest'})
  if(op==='split')toast('已拆为两页，请复核两页讲稿')
  return
 }
 case 'delete':if(d.slides.length>1)commit(()=>{d.slides.splice(i,1);d.index=Math.min(i,d.slides.length-1)},{keep:true});return
 case 'down':case 'up':{const j=i+(op==='up'?-1:1);if(d.slides[j])commit(()=>{[d.slides[j],d.slides[i]]=[d.slides[i],d.slides[j]];d.index=j},{keep:true});return}
 case 'layout':return commit(()=>{let c=current();c.layout=key;c.locked=true;if(c.points.length&&['cover','end'].includes(key))toast('本页有要点，先保留正文。清空要点后显示纯标题版式。')})
 case 'addPoint':commit(()=>{current().points.push('');current().locked=true},{keep:true});document.querySelector('[data-bind="p'+(current().points.length-1)+'"]')?.focus();return
 case 'rmPoint':return commit(()=>{current().points.splice(i,1);current().locked=true},{keep:true})
 case 'remove':return commit(()=>{current()[key]='';current().locked=true},{keep:true})
 case 'art':artTarget=i?'bg':'pic';refresh();return
 case 'makePic':return picture()
 case 'notes':case 'source':mode=op==='notes'?'演讲稿':'资料依据';refresh();return
 case 'rewrite':return rewrite()
 case 'genNotes':modal('生成本页讲稿',`<p>本地整理会串联本页文字。Codex 会参考项目资料撰写讲稿，使用账号额度。</p><div class="actions">${B('localNotes','本地整理','','dark')+B('aiNotes','Codex 撰写','sparkles','gold')}</div>`);return
 case 'localNotes':dlg.close();return commit(()=>{s.notes=draftNotes(s);s.locked=true},{keep:true})
 case 'aiNotes':dlg.close();return rewrite(true)
 case 'play':case 'playFirst':return play(op==='play'?d.index:0)
 case 'left':case 'right':return play(Math.max(0,Math.min(d.slides.length-1,cast+(op==='left'?-1:1))))
 case 'exit':return stopShow()
 case 'export':return exported()
 }
}
document.addEventListener('click',e=>{
 const action=e.target.closest('[data-do]')?.dataset.do
 const edit=e.target.closest('[data-edit]')?.dataset.edit
 if(action)return safely(()=>act(action))
 if(edit){
  panel=0;put('inspector',property());icons()
  const field=document.querySelector('[data-bind="'+edit+'"]')
  field?.focus();field?.select()
 }
})
document.addEventListener('keydown',e=>{
 if(e.isComposing||dlg.open||busy.open)return
 if(!$('show').hidden){
  const m={ArrowRight:'right',ArrowLeft:'left',' ':'right',Escape:'exit'}
  if(m[e.key]){e.preventDefault();act(m[e.key])}return
 }
 const inText=['TEXTAREA','INPUT'].includes(e.target.tagName)
 const command=(e.ctrlKey||e.metaKey)?({k:'find',z:e.shiftKey?'redo':'undo',y:'redo',s:'backup'})[e.key.toLowerCase()]:!inText&&d.stage===3?({ArrowRight:'next',ArrowLeft:'prev'})[e.key]:null
 if(command&&!(inText&&['undo','redo'].includes(command))){e.preventDefault();safely(()=>act(command))}
})
busy.oncancel=e=>{e.preventDefault();controller?.abort()}
document.addEventListener('dragover',e=>e.preventDefault())
document.addEventListener('drop',e=>{
 e.preventDefault()
 if(d.stage!==0||busy.open||dlg.open)return
 const f=e.dataTransfer.files[0]
 if(f)safely(()=>importFile(f,f.type.startsWith('image/')?'photo':'doc'))
})
async function init(){
 hasAI=(await fetch('/api/status').then(r=>r.json()).catch(()=>({}))).codex
 try{db=await openDB();d=(await transact('getAll')).sort((a,b)=>b.updated-a.updated)[0]}catch{mem=true}
 d=d||sample();normalize();persist();render()
}
safely(init)

