export const views={front:'正面',side:'横顔'}
export const width=480,height=600
export const maxBytes=15*1024*1024
export const jpegPrefix='data:image/jpeg;base64,'
export const maxEncoded=480000

// Coordinates are in the finished image, irrespective of viewport or device scale.
export function cropGeometry(source,edit) {
  const rotated=edit.turn%2
  const sw=rotated?source.height:source.width,sh=rotated?source.width:source.height
  const scale=Math.max(width/sw,height/sh)*edit.zoom
  const limitX=Math.max(0,(sw*scale-width)/2)
  const limitY=Math.max(0,(sh*scale-height)/2)
  const clamp=(value,limit)=>limit?Math.max(-limit,Math.min(limit,value)):0
  return {scale,x:clamp(edit.x,limitX),y:clamp(edit.y,limitY)}
}
export function initialEdit(){return {x:0,y:0,zoom:1,turn:0}}
