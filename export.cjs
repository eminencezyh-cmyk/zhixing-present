const PPTX=require('pptxgenjs'), JSZip=require('jszip')
const E=require('./web/engine.js'),path=require('path'),fs=require('fs')
const {loadImage,createCanvas}=require('@napi-rs/canvas')
const cover='data:image/jpeg;base64,'+fs.readFileSync(path.join(__dirname,'web/cover.jpg')).toString('base64')
const toBox=n=>({x:n.x/96,y:n.y/96,w:n.w/96,h:n.h/96})
async function crop(uri,w,h){
 const im=await loadImage(Buffer.from(uri.split(',')[1],'base64'))
 if(!im.width||!im.height)throw Error('图片读取失败')
 const cv=createCanvas(Math.round(w*1.4),Math.round(h*1.4)),ctx=cv.getContext('2d')
 const scale=Math.max(cv.width/im.width,cv.height/im.height),W=scale*im.width,H=scale*im.height
 ctx.drawImage(im,(cv.width-W)/2,(cv.height-H)/2,W,H)
 return cv.toDataURL('image/png')
}
module.exports=async function make(d){
 E.validate(d)
 if(!d.slides.length)throw Error('请先生成大纲')
 const ppt=new PPTX(),font=d.font||'Microsoft YaHei'
 ppt.layout='LAYOUT_WIDE';ppt.title=d.name;ppt.author='知行';ppt.company='知行';ppt.theme={headFontFace:font,bodyFontFace:font,lang:'zh-CN'}
 const [,paper,fg,accent,sub]=d.theme
 const C=ppt.SchemeColor
 for(const [name] of Object.entries(E.layouts))ppt.defineSlideMaster({title:name,background:{color:paper},objects:[]})
 ppt.addSection({title:'演示文稿'})
 for(let i=0;i<d.slides.length;i++){
  const s=d.slides[i],p=E.page(d,s,i)
  if(p.issues.length)throw Error('请先检查第 '+(i+1)+' 页，'+p.issues.join('、'))
  const a=ppt.addSlide({masterName:s.layout,sectionTitle:'演示文稿'})
  a.background={color:p.bg}
  if(p.background){
   a.addImage({data:p.background==='/cover.jpg'?cover:await crop(p.background,1280,720),x:0,y:0,w:1280/96,h:7.5,objectName:'背景图',altText:'页面背景'})
   if(p.shade)a.addShape(ppt.ShapeType.rect,{x:0,y:0,w:1280/96,h:7.5,fill:{color:'070A10',transparency:40},line:{transparency:100},objectName:'背景遮罩'})
  }
  for(const n of p.nodes){
   const box=toBox(n)
   if(n.kind==='pic')a.addImage({data:await crop(n.src,n.w,n.h),...box,objectName:'页面插图',altText:'页面插图'})
   if(n.kind==='line')a.addShape(ppt.ShapeType.rect,{...box,fill:{color:n.color},line:{transparency:100},objectName:'步骤连接线'})
   if(n.kind!=='text')continue
   const color=p.background?n.color:n.color===fg?C.text1:n.color===accent?C.accent1:C.text2
   const size=Math.round(n.size*1.5)/2
   const label=n.key==='title'?'标题':n.key==='subtitle'?'副标题':n.key==='n'?'序号':'正文 '+(1+Number(n.key.slice(1)))
   a.addText(n.value,{...box,isTextBox:true,objectName:label,fontFace:font,lang:'zh-CN',margin:0,
    breakLine:false,color,fontSize:size,bold:n.bold,align:n.align,valign:'middle',lineSpacingMultiple:1.0,
    paraSpaceAfter:0,paraSpaceBefore:0,wrap:false,transparency:0})
  }
  a.addNotes((s.notes||'')+(s.ref?'\n\n资料依据\n'+s.ref:''))
 }
 const zip=await JSZip.loadAsync(await ppt.write({outputType:'nodebuffer'}))
 const file='ppt/theme/theme1.xml'
 let xml=await zip.file(file).async('string')
 for(const [k,c] of Object.entries({dk1:fg,dk2:sub,lt1:paper,accent1:accent})){
  xml=xml.replace(new RegExp('<a:'+k+'>[\\s\\S]*?</a:'+k+'>'),'<a:'+k+'><a:srgbClr val="'+c+'"/></a:'+k+'>')
 }
 zip.file(file,xml)
 for(const k of Object.keys(zip.files))if(zip.files[k].dir)delete zip.files[k]
 return zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'})
}
