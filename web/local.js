const uid=()=>crypto.randomUUID()
const slide=(o={})=>({id:uid(),title:'',subtitle:'',points:[],notes:'',role:'正文',layout:'list',ref:'',pic:'',bg:'',locked:false,...o})
const blank=()=>({id:uid(),name:'未命名演示文稿',source:'',materials:[],audience:'职场人',rule:'',photo:'',count:8,theme:[...E.themes[0]],kind:0,art:true,font:'Microsoft YaHei',slides:[],stage:0,index:0,mode:'local'})
const sample=()=>{
 const d=blank()
 d.name='AI 办公提效实战';d.stage=3;d.sample=true;d.count=10;d.audience='想减少重复工作的职场人'
 const list=[
 ['封面','cover','AI 办公提效实战','从会议纪要到周报，搭建自己的工作流',[],'上次开完会，你花了多久才把结论整理成文字？今天我们用一场例会，试着把会后的三件事连起来做。'],
 ['问题','split','会开完了，工作却没交接好','一段录音还不能告诉我们谁该做什么。',['关键决定埋在长对话里','任务缺少负责人或截止时间','写周报时又要重新翻记录'],'请大家想一想，最近有没有任务因为没人认领而搁置？先从一个最熟悉的交接问题入手。'],
 ['方法','steps','会后先做三件事','先整理，再核对，最后分发。',['提取已确认的决定','把待办发给负责人核对','按读者需要写成周报'],'这三步可以用一份文字记录完成。每走一步，都要确认上一轮的结果能不能直接拿来用。'],
 ['准备','list','给模型一份干净的会议记录','先划清哪些内容可以用于整理。',['删掉无关闲聊和敏感信息','保留说话人、日期与原话','把争议项和正式决定分开标记'],'如果一段话里同时出现了提议和反对意见，先不要把它写成决定。找出最终拍板的那一句。'],
 ['示例','columns','把讨论改写成明确的行动','示例中，产品组确认周五交付新版说明。',['交付内容是新版产品说明','由产品组负责','提交时间为本周五'],'这个例子里没有指定个人。即便同事在会上发过言，也不能据此推断他就是负责人。'],
 ['检查','split','每个结论都要能找到出处','先核对容易出错的地方。',['时间与原始日程是否一致','数字能否对应到原始记录','未明确的责任人是否保留为待确认'],'打开原始记录，随机选一项结论，看看能不能快速定位到原话。无法定位的内容先标记出来。'],
 ['实操','list','用固定格式记录待办','让下次会议能直接接着上次的结论讨论。',['任务写成可检查的交付物','负责人使用已经确认的名称','截止时间保留原记录的表述','状态由实际执行人更新'],'可以从一条最小记录开始。把“继续跟进”改成可检查的交付动作，发给对应的同事核对。'],
 ['周报','columns','同一份记录写出两种周报','先确定读者接下来要做什么。',['给团队看进度、阻塞和下一步分工','给负责人看阶段结果和需要拍板的事项'],'给负责人汇报时，先讲需要决定的事。发给团队的版本里，把每个人要做什么写得更明确。'],
 ['复盘','steps','用一次真实例会检验效果','用同一项任务对比两种整理方式。',['记录原有整理时间','试用新的整理步骤','核对漏项和修改次数'],'只节省整理时间还不够。记录这次发出去后有多少人要求更正，判断哪一步还需要改进。'],
 ['结尾','end','从下一场例会开始','留一份原始记录，交一份可执行的清单。',[],'请选定下一场适合练习的会议，约好谁来核对最终的任务清单。下次我们用真实的反馈改进流程。']
 ]
 d.slides=list.map(([role,layout,title,subtitle,points,notes],i)=>slide({role,layout,title,subtitle,points,notes,ref:'示例资料第 '+(i+1)+' 段 · '+subtitle}))
 d.source=d.slides.map(s=>s.title+'。'+s.subtitle+'。'+s.points.join('。')).join('\n').replace(/。+/g,'。')
 return d
}
function draftNotes(s){
 const lines=[s.subtitle,...s.points].filter(Boolean).join('。').replace(/[。；，！]。/g,'。')
 return (s.layout==='cover'?'今天想和大家分享的是':s.layout==='end'?'最后，我们回到':'这一页讨论的是')+s.title+'。'+lines+(lines&&!/[。！？]$/.test(lines)?'。':'')
}
function localDraft(d) {
 const source=d.source.trim()
 if(!source&&!d.photo)throw Error('请先粘贴资料或上传文件')
 const lines=source.split(/\n+|(?<=[。！？；!?])/u).map(v=>v.replace(/^[#>*\s-]+/,'').trim()).filter(Boolean)
 const name=d.name==='未命名演示文稿'?(lines[0]||'图片演示').slice(0,22).replace(/[。！]$/,''):d.name
 const slides=[slide({role:'封面',layout:'cover',title:name,subtitle:d.audience?'面向'+d.audience:'',pic:d.photo||''})]
 const max=Math.min(lines.length,Math.max(1,d.count-2))
 for(let j=0;j<max;j++){
  const start=Math.floor(lines.length*j/max),end=Math.floor(lines.length*(j+1)/max)
  const a=lines.slice(start,end),head=a[0].split(/[，：。,；]/)[0]
  const t=head.length>26?head.slice(0,25)+'…':head
  let pts=a.length>1&&a[0].replace(/[。！]$/,'')===t?a.slice(1):a
  const detail=pts.join(' ').trim()
  if(pts.length>6)pts=pts.slice(0,6)
  const use=pts.length===1&&pts[0].replace(/[。！]$/,'')===t
  const s=slide({title:t,role:'正文',layout:use?'end':pts.length<=3&&pts.length>=2?'columns':j%2?'split':'list',points:use?[]:pts,ref:'资料第 '+(start+1)+' 句起 · '+a[0].slice(0,95),notes:detail})
  if(detail.length>8000)throw Error('每页分配到的文字太多，请精简资料或增加页数')
  slides.push(s)
 }
 if(d.count>2&&lines.length>1)slides.push(slide({role:'结尾',layout:'end',title:'交流与讨论',subtitle:name}))
 for(let s of slides)if(!s.notes)s.notes=draftNotes(s)
 return slides
}
async function fromOffice(file,template=false){
 if(file.size>24e6)throw Error('文件超过 24 MB')
 const zip=await JSZip.loadAsync(file)
 const get=async name=>{
  const f=zip.file(name)
  if(!f||f._data?.uncompressedSize>12e6)throw Error('文档内容过大或格式不支持')
  const doc=new DOMParser().parseFromString(await f.async('string'),'application/xml')
  if(doc.querySelector('parsererror'))throw Error('无法解析文档')
  return doc
 }
 const tags=(node,name)=>[...node.getElementsByTagNameNS('*',name)]
 if(template){
  const doc=await get('ppt/theme/theme1.xml'),schema=tags(doc,'clrScheme')[0]
  const color=(k,f)=>{const el=schema&&tags(schema,k)[0]?.firstElementChild;let v=el?.getAttribute('lastClr')||el?.getAttribute('val');return /^[a-f0-9]{6}$/i.test(v)?v:f}
  const family=tags(doc,'majorFont')[0],raw=family&&(tags(family,'font').find(n=>n.getAttribute('script')==='Hans')||tags(family,'ea')[0]||tags(family,'latin')[0])?.getAttribute('typeface')
  const font=raw&&/^[ \w\u3400-\u9fff.-]{1,60}$/.test(raw)?raw:'Microsoft YaHei'
  const bg=color('lt1','FFFFFF')
  return {font,theme:['企业主题',bg,contrast(color('dk1','202123'),bg),contrast(color('accent1','2456BE'),bg),contrast(color('dk2','3F4755'),bg)]}
 }
 if(zip.file('word/document.xml')){
  const doc=await get('word/document.xml')
  return tags(doc,'p').map(n=>tags(n,'t').map(t=>t.textContent).join('')).filter(Boolean).join('\n')
 }
 const slides=zip.file(/^ppt\/slides\/slide\d+\.xml$/).sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true}))
 if(!slides.length||slides.length>200)throw Error('无法读取该文件，请使用未加密的 DOCX、PPTX 或 TXT')
 let content=[]
 for(let f of slides){let doc=await get(f.name);content.push(tags(doc,'p').map(n=>tags(n,'t').map(t=>t.textContent).join('')).join('\n'))}
 return content.join('\n')
}
function contrast(color,bg){
 const L=v=>v.match(/../g).map(x=>parseInt(x,16)/255).reduce((n,x,i)=>n+(.04045>=x?x/12.92:((x+.055)/1.055)**2.4)*[.2126,.7152,.0722][i],0)
 let x=L(color),y=L(bg)
 if((Math.max(x,y)+.05)/(Math.min(x,y)+.05)>3.4)return color
 return y>.22?'11151B':'F9FAFF'
}
async function resizePhoto(input,palette=false){
 const img=new Image()
 const src=typeof input==='string'?input:URL.createObjectURL(input)
 try{img.src=src;await img.decode()}finally{if(src.startsWith('blob:'))URL.revokeObjectURL(src)}
 const canvas=document.createElement('canvas'),scale=Math.min(1,(palette?90:1800)/Math.max(img.width,img.height))
 canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale))
 const c=canvas.getContext('2d');c.fillStyle='#ffffff';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(img,0,0,canvas.width,canvas.height)
 if(!palette)return canvas.toDataURL('image/jpeg',.91)
 const data=c.getImageData(0,0,canvas.width,canvas.height).data,bin={}
 for(let i=0;i<data.length;i+=4){const key=[...data.slice(i,i+3)].map(v=>(Math.round(v/17)).toString(16).repeat(2)).join('');bin[key]=(bin[key]||0)+1}
 const sorted=Object.keys(bin).sort((a,b)=>bin[b]-bin[a]),bg=sorted[0],fg=contrast(bg,bg)
 const accent=sorted.find(v=>v!==fg&&contrast(v,bg)===v)||fg
 return {theme:['图片取色',bg,fg,accent,fg],font:'Microsoft YaHei'}
}
