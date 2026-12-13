// Canvas ImageData uses straight colour. Layer tiles use premultiplied bytes.
async function importImage(file){
  if(!file||owner!=null)return
  if(!['image/png','image/jpeg'].includes(file.type))throw Error('Choose a PNG or JPEG image.')
  const bitmap=await createImageBitmap(file)
  const scale=Math.min(1,W/bitmap.width,H/bitmap.height)
  const w=Math.max(1,Math.round(bitmap.width*scale)),h=Math.max(1,Math.round(bitmap.height*scale))
  const x=Math.floor((W-w)/2),y=Math.floor((H-h)/2)
  const g=new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true})
  g.imageSmoothingQuality='high'
  g.drawImage(bitmap,0,0,w,h)
  bitmap.close()
  if(owner!=null)throw Error('Finish drawing and import again.')
  const src=g.getImageData(0,0,w,h).data
  const l=newLayer()
  l.name=file.name.replace(/\.[^.]+$/,'').slice(0,64)||l.name
  for(let ty=y-y%side;ty<y+h;ty+=side)for(let tx=x-x%side;tx<x+w;tx+=side){
    let tile
    for(let j=Math.max(y,ty);j<Math.min(ty+side,y+h);j++){
      for(let i=Math.max(x,tx);i<Math.min(tx+side,x+w);i++){
        const k=4*((j-y)*w+i-x)
        if(!src[k+3])continue
        tile??=new Uint8ClampedArray(bytes)
        const t=4*((j-ty)*side+i-tx)
        for(let c=0;c<3;c++)tile[t+c]=src[k+c]*src[k+3]/255
        tile[t+3]=src[k+3]
      }
    }
    if(tile)l.tiles.set(keyAt(tx,ty),tile)
  }
  structure(true,l)
}
function loadImage(file){
  importImage(file).catch(e=>notice(e.message||'Could not import this image.'))
}
$('import').onclick=()=>$('file').click()
$('file').onchange=e=>{
  loadImage(e.target.files[0])
  e.target.value=''
}
pad.ondragover=e=>e.preventDefault()
pad.ondrop=e=>{e.preventDefault();loadImage(e.dataTransfer.files[0])}
window.addEventListener('paste',e=>{
  if(e.target.matches?.('input[type=text]'))return
  if(e.clipboardData.files.length)loadImage(e.clipboardData.files[0])
})
function exportPNG(transparent=false){
  present()
  if(!transparent)return paper.convertToBlob({type:'image/png'})
  const out=new OffscreenCanvas(W,H)
  const ctx=out.getContext('2d')
  const keys=new Set()
  for(const l of layers)if(l.visible)for(const key of l.tiles.keys())keys.add(key)
  for(const key of keys){
    const data=compose(key,true)
    for(let i=0;i<bytes;i+=4){
      if(!data[i+3])continue
      for(let c=0;c<3;c++)data[i+c]=data[i+c]*255/data[i+3]
    }
    ctx.putImageData(composite,key%W,Math.floor(key/W))
  }
  return out.convertToBlob({type:'image/png'})
}
async function download(transparent){
  if(owner!=null)return
  $('saveMenu').hidePopover()
  const a=document.createElement('a')
  a.href=URL.createObjectURL(await exportPNG(transparent))
  a.download=transparent?'Pen Studio transparent.png':'Pen Studio.png'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('whitePNG').onclick=()=>download(false)
$('alphaPNG').onclick=()=>download(true)
