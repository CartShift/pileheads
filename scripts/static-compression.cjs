'use strict';
// Optional local/Render static delivery profile; never compress personalized
// API responses. Keep original uncompressed lab measurements comparable.
const {brotliCompress,gzip,constants}=require('node:zlib');
const {promisify}=require('node:util');
const br=promisify(brotliCompress),gz=promisify(gzip);
const MAX_BYTES=2*1024*1024;
function eligible(filename,size){return size>=1024&&size<=MAX_BYTES&&/\.(?:html|css|js|json|svg|txt|xml|webmanifest)$/i.test(filename);}
function encoding(header){
 const q=new Map();
 for(const part of String(header||'').split(',')){
  const [name,...parameters]=part.trim().toLowerCase().split(';');
  if(!name)continue;
  const raw=parameters.find(s=>/^\s*q\s*=/.test(s));
  const value=raw?raw.split('=')[1].trim():'1';
  q.set(name,/^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(value)?Number(value):0);
 }
 const score=name=>q.get(name)??q.get('*')??0;
 if(score('br')>0&&score('br')>=score('gzip'))return 'br';
 return score('gzip')>0?'gzip':null;
}
async function encode(data,kind){
 if(kind==='br')return br(data,{params:{[constants.BROTLI_PARAM_QUALITY]:4}});
 if(kind==='gzip')return gz(data,{level:6});
 throw Error('Unsupported static encoding');
}
module.exports={eligible,encoding,encode,MAX_BYTES};
