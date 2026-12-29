// One logical 1280 × 720 canvas for thumbnails, the stage, and native PPTX objects.
(function(root) {
const themes=[
 ['曜石鎏金','15161C','FFF9EE','FFD18D','C3C2CA'],
 ['云雾蓝白','F4F7FD','122850','2656BA','435876'],
 ['松石青绿','0C302D','F3FCF5','A7E5C3','BCD1C8'],
 ['绯红纸刊','FFF7F0','341919','AC3026','725348'],
 ['暮紫星云','211C39','FFF9FF','C5ADFF','CECADF'],
 ['极简黑白','FAFAF7','202123','41464B','595C60']
]
const layouts={cover:'封面',list:'要点',columns:'对比',steps:'步骤',split:'左右',end:'结尾'}
const kinds=['主题演讲','商务汇报','课程培训','产品发布','项目复盘','方案提案']
const okImage=x=>typeof x==='string'&&(/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(x)||x==='/cover.jpg')
const wc=c=>/[\u0000-\u007f]/.test(c)?(/[MW@%]/.test(c)?.98:/[a-z0-9]/.test(c)?.59:/[ .,'iI]/.test(c)?.32:.72):1.03
function wrap(value,cap) {
 const out=[]
 for(const para of String(value).split('\n')){
  let line='',len=0
  for(const token of para.match(/[A-Za-z0-9.,%@$+_-]+|./gu)||[]){
   const w=[...token].reduce((acc,c)=>acc+wc(c),0)
   if(len+w>cap&&line){out.push(line.trimEnd());line='';len=0}
   if(w>cap){for(let c of token){if(len+wc(c)>cap){out.push(line);line='';len=0}line+=c;len+=wc(c)}}
   else if(line||token!==' '){line+=token;len+=w}
  }
   out.push(line)
 }
 return out
}
function page(d,s,i) {
 const theme=d.theme||themes[0],nodes=[],issues=[],p=s.points||[],hasPic=okImage(s.pic),hero=['cover','end'].includes(s.layout)&&!hasPic&&!p.length
 let background=okImage(s.bg)?s.bg:hero&&theme[0]===themes[0][0]&&d.art?'/cover.jpg':''
 const colors=background?['','101116','FFFAF4','FFCE93','E6E2DC']:theme
 const [,bg,fg,accent,dim]=colors
 const font=d.font||'Microsoft YaHei'
 function text(key,value,x,y,w,h,size,color=fg,bold=false,align='left',min=19){
   if(!value)return
   let rows
   for(;size>=min;size--){
    const cap=(w-4)/(size*(bold?1.055:1.00))
    rows=wrap(value,cap)
    if(rows.length*size*1.32>h+1)continue
    if(rows.length===2&&!value.includes('\n')){
     const weight=str=>[...str].reduce((a,v)=>a+wc(v),0)
     const len=weight(value)
     if(len>cap&&len<cap*1.18&&size>min+3)continue
     let best=Infinity,chars=[...value]
     for(let j=1;j<chars.length;j++){
      if(/[a-zA-Z0-9]/.test(chars[j-1])&&/[a-zA-Z0-9]/.test(chars[j]))continue
      const a=chars.slice(0,j).join('').trim(),b=chars.slice(j).join('').trim()
      if(/^[。；，、？！）]/.test(b)||Math.max(weight(a),weight(b))>cap)continue
      let score=Math.abs(weight(a)-weight(b))-(/[，、：。 ]/.test(chars[j-1])?4:0)
      if(score<best){best=score;rows=[a,b]}
     }
    }
    break
   }
   if(size<min){size=min;issues.push(key==='title'?'标题过长':key==='subtitle'?'副标题过长':'正文过密')}
   nodes.push({kind:'text',key,value:rows.join('\n'),x,y,w,h,size,color,bold,align,font})
 }
 const line=(x,y,w,h)=>nodes.push({kind:'line',x,y,w,h,color:accent})
 const pad=78
 if(hero){
  const width=background?542:1124, big=background?67:d.kind===3?92:82
  const center=!background&&[0,2,3].includes(d.kind)
  let align=center?'center':'left'
  text('title',s.title,pad,185,width,217,big,fg,true,align,34)
  text('subtitle',s.subtitle,pad,405,width,136,background?29:33,background?accent:dim,false,align,20)
 }else{
  const narrow=hasPic||(s.layout==='split'&&p.length<=5)
  const tw=narrow?(hasPic?632:465):1124
  const fmt=narrow?'split':s.layout
  const titleY=narrow&&!hasPic?150:58
  text('title',s.title,pad,titleY,tw,narrow&&!hasPic?237:133,narrow?52:55,fg,true,'left',25)
  text('subtitle',s.subtitle,pad,narrow&&!hasPic?402:198,tw,narrow&&!hasPic?164:88,29,dim,false,'left',18)
  if(hasPic)nodes.push({kind:'pic',src:s.pic,x:756,y:58,w:450,h:588})
  if(!p.length&&!s.subtitle&&!hasPic)issues.push('正文为空')
  const top=s.subtitle?305:222
  if(narrow&&!hasPic){
   const cell=536/Math.max(1,p.length)
   p.forEach((v,j)=>{text('n',String(j+1).padStart(2,'0'),621,93+j*cell,62,cell-9,28,accent,true);text('p'+j,v,688,93+j*cell,506,cell-9,31)})
  }else if(!hasPic&&((fmt==='columns'||fmt==='steps')&&p.length>=2&&p.length<=4)){
   const col=1144/p.length
   p.forEach((v,j)=>{const x=pad+j*col
    text('n',String(j+1).padStart(2,'0'),x,top,col-36,88,58,accent,true)
    if(fmt==='steps'&&j<p.length-1)line(x+95,top+38,col-127,3)
    text('p'+j,v,x,top+90,col-32,543-top,32,fg,true)
   })
  }else {
   const nc=!hasPic&&p.length>4?2:1,nr=Math.ceil(p.length/nc),cell=(652-top)/(nr||1),w=hasPic?650:nc===1?1120:560
   p.forEach((v,j)=>{const x=pad+(j%nc)*w,y=top+Math.floor(j/nc)*cell
    text('n',String(j+1).padStart(2,'0'),x,y,56,cell-6,26,accent,true,'left',17)
    text('p'+j,v,x+65,y,w-85,cell-6,nr>4?26:32)
   })
  }
 }
 if(!s.title.trim())issues.push('缺少标题')
 if(p.some(x=>!x.trim()))issues.push('有空白要点')
 return {bg,background,shade:background&&background!=='/cover.jpg',nodes,issues:[...new Set(issues)],dim,accent}
}
const seconds=s=>Math.round((s.notes||'').replace(/\s/g,'').length/3.7)
function validate(d){
 if(!d||!Array.isArray(d.slides)||d.slides.length>60||!Array.isArray(d.theme)||d.theme.length!==5||!themes[0].every((x,i)=>i===0||/^[a-f\d]{6}$/i.test(d.theme?.[i]))||typeof d.name!=='string'||typeof d.source!=='string')throw Error('项目结构不正确')
 if(!/^[ \w\u3400-\u9fff.-]{1,60}$/.test(d.font||'Microsoft YaHei'))throw Error('字体名称无效')
 for(let s of d.slides) {
  if(!s||!Object.hasOwn(layouts,s.layout)||['title','subtitle','notes'].some(k=>typeof s[k]!=='string'||s[k].length>8000)||!Array.isArray(s.points)||s.points.length>24||s.points.some(x=>typeof x!=='string'||x.length>5000))throw Error('页面字段无效')
  if((s.bg&&!okImage(s.bg))||(s.pic&&!okImage(s.pic)))throw Error('图片格式无效')
 }
}
const engine={page,layouts,themes,kinds,seconds,validate,okImage}
if(typeof module!=='undefined')module.exports=engine;else root.E=engine
})(globalThis)
