import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
export async function replay(root,js){
  const load=name=>JSON.parse(readFileSync(resolve(root,name),'utf8'))
  let count=0, samples=0
  for(const {file} of load('manifest.json').recordings){
    const t=load('traces/'+file)
    const [ix,iy,ip,it]=['x','y','pressure','arrived'].map(k=>t.columns.indexOf(k))
    if(Math.min(ix,iy,ip,it)<0)throw Error(file)
    for(const {approach,readings,departure} of t.strokes){
      const rows=[...approach,...readings,...(departure??[])]
      const c=t.coordinates, d=t.placement
      const coords=rows.map(r=>c.space==='tablet'?
        [r[ix]*c.widthMm/c.maxX,r[iy]*c.heightMm/c.maxY]:
        [r[ix]*d.scaleX+d.originX,r[iy]*d.scaleY+d.originY])
      const xs=coords.map(v=>v[0]),ys=coords.map(v=>v[1])
      const x0=Math.min(...xs),y0=Math.min(...ys)
      const scale=300/Math.max(1,Math.max(...xs)-x0,Math.max(...ys)-y0)
      const points=rows.map((r,i)=>[Math.round((xs[i]-x0)*scale)+20,Math.round((ys[i]-y0)*scale)+20,
        Math.round(r[ip]*1024/t.device.fullScalePressure)/1024,(r[it]-rows[0][it])/1000,
        i>=approach.length&&i<approach.length+readings.length])
      await js('recording('+JSON.stringify(points)+','+count+')')
      count++
      samples+=rows.length
    }
  }
  console.log('Corpus',count,samples)
}
