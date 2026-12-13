'use strict';
const assert=require('node:assert/strict'),zlib=require('node:zlib');
const {eligible,encoding,encode,MAX_BYTES}=require('../scripts/static-compression.cjs');
(async()=>{
 assert.equal(encoding('gzip, deflate, br'),'br');
 assert.equal(encoding('br;q=0, gzip;q=0.8'),'gzip');
 assert.equal(encoding('br;q=0.2,gzip;q=1'),'gzip');
 assert.equal(encoding('*;q=1,br;q=0'),'gzip');
 assert.equal(encoding('br;q=0,gzip;q=0'),null);
 assert.equal(encoding(''),null);assert.equal(encoding('br;q=invalid'),null);
 assert(eligible('chunk.js',20000));assert(!eligible('portrait.webp',20000));assert(!eligible('chunk.js',MAX_BYTES+1));assert(!eligible('tiny.css',100));
 const bytes=Buffer.from('PILEHEADS '.repeat(2048));
 for(const [kind,decode] of [['br',zlib.brotliDecompressSync],['gzip',zlib.gunzipSync]]){const encoded=await encode(bytes,kind);assert(encoded.length<bytes.length);assert.deepEqual(decode(encoded),bytes);}
 await assert.rejects(encode(bytes,'other'));
 console.log('PASS optional static compression: negotiation, bounded input and exact decoded bytes');
})().catch(e=>{console.error(e);process.exitCode=1});
