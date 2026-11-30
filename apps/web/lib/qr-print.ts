import {qrcodegen} from "./vendor/qrcodegen";
export function printSvg(url:string):string{
 const u=new URL(url);
 if(u.origin!=="https://pileheads.com"||u.username||u.password||u.hash||url.length>220)throw Error("Invalid public QR URL");
 const qr=qrcodegen.QrCode.encodeText(url,qrcodegen.QrCode.Ecc.MEDIUM);
 const size=qr.size+8,commands:string[]=[];
 for(let y=0;y<qr.size;y++)for(let x=0;x<qr.size;x++)if(qr.getModule(x,y))commands.push("M"+(x+4)+" "+(y+4)+"h1v1h-1z");
 // Four-module white quiet zone; square modules, no logo. Vector, no external assets.
 return '<svg xmlns="http://www.w3.org/2000/svg" width="40mm" height="40mm" viewBox="0 0 '+size+' '+size+'" shape-rendering="crispEdges"><rect width="'+size+'" height="'+size+'" fill="#fff"/><path fill="#000" d="'+commands.join("")+'"/></svg>';
}
