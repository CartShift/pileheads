"use client";
import {useEffect,useRef} from "react";
export function ProfileEditor({label,name,onName,onSave,onCancel,busy,enabled,saveLabel}:{label:string;name:string;onName:(name:string)=>void;onSave:()=>void;onCancel:()=>void;busy:boolean;enabled:boolean;saveLabel:string}){
 const field=useRef<HTMLInputElement>(null);
 useEffect(()=>{field.current?.focus()},[]);
 return <form className="hq-edit" onSubmit={e=>{e.preventDefault();if(!busy&&enabled&&name.trim())onSave()}} onKeyDown={e=>{if(e.key==="Escape"&&!busy){e.preventDefault();onCancel()}}}>
  <label>{label}<input ref={field} maxLength={24} required value={name} disabled={busy||!enabled} onChange={e=>onName(e.target.value)}/></label>
  <div className="hq-actions"><button className="hq-primary" disabled={busy||!enabled||!name.trim()} type="submit">{saveLabel}</button><button type="button" className="hq-secondary" disabled={busy} onClick={onCancel}>Cancel editing</button></div>
 </form>
}
export function ProfileLoading({label}:{label:string}){
 return <div className="hq-loading" role="status"><span>{label}</span><div className="hq-skeleton" aria-hidden="true"><i/><i/><i/></div></div>
}
