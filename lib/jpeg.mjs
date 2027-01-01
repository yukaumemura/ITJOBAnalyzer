import {jpegPrefix} from '../public/portrait-model.js'

export function validJpeg(src,{width,height,maxEncoded}){
  if(typeof src!=='string'||src.length>maxEncoded||!src.startsWith(jpegPrefix))return false
  const data=src.slice(jpegPrefix.length)
  if(data.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))return false
  let raw
  try{raw=atob(data)}catch{return false}
  const byte=i=>raw.charCodeAt(i),word=i=>byte(i)*256+byte(i+1)
  if(word(0)!==0xffd8||word(raw.length-2)!==0xffd9)return false
  let pos=2,frame=false,quant=false,huffman=false
  while(pos<raw.length-4){
    if(byte(pos++)!==255)return false
    const tag=byte(pos++),len=word(pos)
    if(len<2||pos+len>=raw.length-2)return false
    if(tag===0xda)return frame&&quant&&huffman&&len>=8
    if(tag===0xc0||tag===0xc2){
      if(frame||len<11||byte(pos+2)!==8||word(pos+3)!==height||word(pos+5)!==width)return false
      frame=true
    }else if(tag===0xdb)quant=true
    else if(tag===0xc4)huffman=true
    else if(![0xe0,0xe2,0xee,0xdd].includes(tag))return false
    pos+=len
  }
  return false
}
