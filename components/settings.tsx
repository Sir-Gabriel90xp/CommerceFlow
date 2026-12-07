'use client';

import { useState, type FormEvent } from 'react';
import { Check, Copy, Search, UserPlus } from 'lucide-react';
import { currencies, formatDate, operation, type Business, type Entry, type Member } from '../lib/commerce';
import { Modal, ProductImage, uploadImage } from './records';

export function Settings({ business, members, rows, refresh, notify }: {
  business:Business;members:Member[];rows:Entry[];refresh:()=>Promise<void>;notify:(message:string)=>void;
}) {
  const [tab,setTab]=useState('Perfil comercial');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [invited,setInvited]=useState('');
  const [copied,setCopied]=useState(false);
  const [q,setQ]=useState('');
  const [revoking,setRevoking]=useState<Member>();

  async function change(action:string,payload:Record<string,unknown>) {
    setBusy(true);setError('');
    try {
      await operation(business.id,action,payload);
      notify(action==='invite'?'Invitación preparada':action==='remove_member'?'Acceso revocado':'Configuración guardada');
      if(action==='invite'){setCopied(false);setInvited(String(payload.email));}
      if(action==='remove_member') setRevoking(undefined);
      await refresh();
    } catch(error) {setError((error as Error).message);}
    finally {setBusy(false);}
  }
  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const file=data.get('photo');
    setBusy(true);setError('');
    try {
      const logo=file instanceof File&&file.size?await uploadImage(file,business.id):business.settings.logo??'';
      await change('settings',{name:data.get('name'),currency:data.get('currency'),email:data.get('email'),phone:data.get('phone'),address:data.get('address'),logo});
    } catch(error) {setError((error as Error).message);setBusy(false);}
  }

  return <>
    <div className="settings-tabs" aria-label="Secciones de configuración">{['Perfil comercial','Equipo y permisos','Auditoría'].map(item=><button key={item} className={tab===item?'selected':''} onClick={()=>{setError('');setTab(item);}}>{item}</button>)}</div>
    <section className="panel settings-panel">
      <div className="panel-head"><h2>{tab}</h2></div>
      {tab==='Perfil comercial'&&<form className="record-form settings-form" onSubmit={save} key={business.id}>
        <label>Nombre comercial<input name="name" defaultValue={business.name} required minLength={2} maxLength={100}/></label>
        <label>Moneda<select name="currency" defaultValue={business.currency}>{currencies.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Correo electrónico<input name="email" type="email" defaultValue={business.settings.email}/></label>
        <label>Teléfono<input name="phone" type="tel" defaultValue={business.settings.phone}/></label>
        <label className="span-two">Dirección<input name="address" defaultValue={business.settings.address}/></label>
        <label>Logotipo<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"/></label>
        {business.settings.logo&&<ProductImage path={business.settings.logo} label={business.name}/>}
        {error&&<p className="error span-two" role="alert">{error}</p>}
        <div className="span-two"><button className="primary" disabled={busy}>{busy?'Guardando…':'Guardar cambios'}</button></div>
      </form>}
      {tab==='Equipo y permisos'&&<>
        <form className="invite-form panel-padding" onSubmit={event=>{event.preventDefault();void change('invite',{email:new FormData(event.currentTarget).get('email')});}}>
          <label>Correo del empleado<input name="email" type="email" required placeholder="empleado@ejemplo.com"/></label><button className="primary" disabled={busy}><UserPlus size={17}/> Preparar invitación</button>
        </form>
        {invited&&<div className="panel-padding"><p className="muted">Comparte el enlace con {invited}. El acceso se activa al iniciar sesión con ese correo confirmado dentro de siete días.</p>
        <button onClick={async()=>{try{await navigator.clipboard.writeText(window.location.origin);setCopied(true);}catch{setError('No se pudo copiar el enlace.');}}}>{copied?<Check size={16}/>:<Copy size={16}/>} {copied?'Enlace copiado':'Copiar enlace'}</button></div>}
        {error&&!revoking&&<p className="error panel-padding" role="alert">{error}</p>}
        <div className="table-scroll"><table><thead><tr><th>Cuenta</th><th>Rol</th><th>Acciones</th></tr></thead><tbody>
          {members.map(member=><tr key={member.user_id}><td>{member.email}</td><td><span className="pill green">{member.role==='admin'?'Administrador':'Empleado'}</span></td>
            <td>{member.role==='employee'&&<button className="quiet-danger" onClick={()=>{setError('');setRevoking(member);}}>Revocar acceso</button>}</td></tr>)}
        </tbody></table></div>
      </>}
      {tab==='Auditoría'&&<>
        <div className="panel-padding"><div className="search-input"><Search size={17}/><input aria-label="Buscar actividad" placeholder="Buscar actividad…" value={q} onChange={event=>setQ(event.target.value)}/></div></div>
        <div className="table-scroll"><table><thead><tr><th>Fecha</th><th>Operación</th><th>Módulo</th><th>Detalle</th><th>Responsable</th></tr></thead><tbody>
          {rows.filter(row=>[row.data.name,row.data.target,row.data.detail].some(value=>value?.toLowerCase().includes(q.toLowerCase()))).map(row=><tr key={row.id}>
            <td><time dateTime={row.created_at}>{formatDate(row.created_at)} · {new Date(row.created_at).toLocaleTimeString('es-DO',{timeZone:'America/Santo_Domingo',hour:'2-digit',minute:'2-digit'})}</time></td>
            <td>{row.data.name}</td><td>{row.data.target}</td><td>{row.data.detail}</td><td>{members.find(member=>member.user_id===row.actor)?.email??row.actor??'—'}</td>
          </tr>)}
        </tbody></table></div>
      </>}
    </section>
    {revoking&&<Modal title="Revocar acceso" close={()=>{if(!busy)setRevoking(undefined);}}><p>{revoking.email} perderá el acceso al negocio.</p>
      {error&&<p className="error" role="alert">{error}</p>}
      <div className="modal-actions"><button onClick={()=>setRevoking(undefined)} disabled={busy}>Volver</button><button className="danger" disabled={busy} onClick={()=>void change('remove_member',{id:revoking.user_id})}>Revocar acceso</button></div>
    </Modal>}
  </>;
}
