'use strict';
// The web format keeps the complete samples. Sequences are stored as independent,
// variable-length integer columns inside a single gzip stream.
const TraceCodec=(()=>{
 const utf8=new TextDecoder()
 function decode(bytes){
  if(bytes[0]===123)return JSON.parse(utf8.decode(bytes))
  const head=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  if(head.getUint32(0)!==0x414c5631)throw Error('记录格式无法识别')
  let offset=8+head.getUint32(4)
  const p=JSON.parse(utf8.decode(bytes.subarray(8,offset)))
  function read(){
   const a=bytes[offset++]
   if(a<128)return a
   let value=a&127,m=128
   for(;;){
    const b=bytes[offset++]
    if(b===undefined||m>Number.MAX_SAFE_INTEGER)throw Error('数据截断')
    value+=(b&127)*m
    if(b<128)return value
    m*=128
   }
  }
  function signed(){
   const v=read()
   return v%2?-(v+1)/2:v/2
  }
  for(const unit of p.units){
   const n=unit.seq
   const s=new Float64Array(n*4)
   for(let d=0;d<4;d++){
    let v=0
    for(let i=d;i<s.length;i+=4){v+=signed();s[i]=v}
   }
   unit.seq=s
  }
  const count=p.bullets
  const group=new Array(count)
  const packed=new Int32Array(p.info.points*2)
  let pos=0
  for(let j=0;j<count;j++){
   const n=read()*2
   group[j]={at:0,side:0,weapon:0,owner:0,x:0,z:0,seq:packed.subarray(pos,pos+n)}
   pos+=n
  }
  if(pos!==packed.length)throw Error('弹道采样数量不匹配')
  for(const key of ['at','side','weapon','owner','x','z']){
   let v=0
   for(const b of group){v+=signed();b[key]=v}
  }
  for(const b of group){
   const s=b.seq
   for(let d=2;d<4;d++){
    let v=0
    for(let i=d;i<s.length;i+=2){
     const a=bytes[offset]
     if(a<128){
      v+=(a>>1)^-(a&1)
      offset++
     }else v+=signed()
     s[i]=v
    }
   }
  }
  p.bullets=group
  if(offset!==bytes.length)throw Error('回放记录长度异常')
  return p
 }
 return {decode}
})()
if(typeof module!=='undefined'&&module.exports)module.exports=TraceCodec
