import type {CSSProperties} from "react";

// Preserve the existing fan/ribbon geometry and canonical art without making
// the browser download a full atlas for a few decorative faces.
export default function HomeCardFace({index,className,label}:{index:number;className:string;label?:string}){
 const base="/stack-media/cards/face-"+index;
 const src=index===4?"/experimental/pileheads-under-five.webp":base+"-140.webp?v=production-v123";
 const srcSet=index===4?undefined:base+"-140.webp?v=production-v123 140w, "+base+"-280.webp?v=production-v123 280w";
 const style:CSSProperties={backgroundImage:"none"};
 return <span className={className} style={style} role={label?"img":undefined} aria-label={label} aria-hidden={label?undefined:true}><img src={src} srcSet={srcSet} sizes="(max-width: 600px) 110px, 200px" width={140} height={197} alt="" loading="lazy" decoding="async" fetchPriority="low" draggable={false} style={{display:"block",width:"100%",height:"100%",objectFit:"fill",borderRadius:"inherit"}}/></span>;
}
