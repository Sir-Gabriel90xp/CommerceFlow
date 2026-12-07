'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  Bell, Boxes, Building2, ChevronDown, ChevronRight, CircleHelp, CreditCard, LayoutDashboard,
  LogOut, Menu, Moon, PanelLeftClose, Search, Settings2, Sun, Truck, Users, Wallet, X
} from 'lucide-react';
import { Auth, Brand, Onboarding } from './auth';
import { Analytics } from './analytics';
import { RecordModule } from './records';
import { Settings } from './settings';
import { Trade } from './trade';
import { operation, supabase, type Entry, type Business, type Member, type Kind } from '../lib/commerce';

const navigation = [
  {id:'resumen',name:'Resumen',icon:LayoutDashboard,description:'Consulta el rendimiento de tu negocio.', admin:true},
  {id:'inventario',name:'Inventario',icon:Boxes,description:'Administra el catálogo y las existencias.', admin:false},
  {id:'ventas',name:'Punto de venta',icon:CreditCard,description:'Registra ventas y consulta tus comprobantes.', admin:false},
  {id:'clientes',name:'Clientes',icon:Users,description:'Consulta contactos e historiales de compra.', admin:false},
  {id:'proveedores',name:'Proveedores',icon:Truck,description:'Administra los contactos que abastecen tu negocio.', admin:true},
  {id:'compras',name:'Compras',icon:Building2,description:'Registra adquisiciones y actualiza tus existencias.', admin:true},
  {id:'finanzas',name:'Finanzas',icon:Wallet,description:'Revisa tus ingresos, costos y gastos.', admin:true},
  {id:'configuracion',name:'Configuración',icon:Settings2,description:'Gestiona el negocio, el equipo y la actividad.', admin:true}
] as const;
type Page = typeof navigation[number]['id'];
const isPage=(value:string):value is Page=>navigation.some(item=>item.id===value);
const projectRows=async (business:string)=>{
  const list:Entry[]=[];
  const size=500;
  for(let offset=0;;offset+=size){
    const {data,error}=await supabase!.from('cf_entries').select('id,kind,data,created_at,actor').eq('business_id',business).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+size-1);
    if(error) throw error;
    list.push(...(data as Entry[]));
    if(data.length<size) return list;
  }
};

export default function Workspace() {
  const [session,setSession]=useState<Session|null>();
  const [recovering,setRecovering]=useState(false);
  const [ready,setReady]=useState(false);
  const [businesses,setBusinesses]=useState<Business[]>([]);
  const [businessId,setBusinessId]=useState('');
  const [memberships,setMemberships]=useState<Member[]>([]);
  const [records,setRecords]=useState<{id:string;rows:Entry[];members:Member[]}>();
  const [page,setPage]=useState<Page>('resumen');
  const [theme,setTheme]=useState('dark');
  const [collapsed,setCollapsed]=useState(false);
  const [mobile,setMobile]=useState(false);
  const [pop,setPop]=useState('');
  const [query,setQuery]=useState('');
  const [inventorySearch,setInventorySearch]=useState('');
  const [busy,setBusy]=useState(false);
  const [toast,setToast]=useState('');
  const [error,setError]=useState('');
  const [rowError,setRowError]=useState('');
  const [reload,setReload]=useState(0);
  const request=useRef(0);
  const userId=session?.user.id;
  const business=businesses.find(item=>item.id===businessId);
  const admin=memberships.some(row=>row.business_id===businessId&&row.role==='admin');
  const permitted=navigation.filter(item=>admin||!item.admin);
  const active=permitted.find(item=>item.id===page)??permitted[0];
  const rows=records?.id===businessId?records.rows:[];
  const users=records?.id===businessId?records.members:[];
  const group=(kind:Kind)=>rows.filter(row=>row.kind===kind);

  useEffect(()=>{
    setTheme(localStorage.getItem('cf-theme')??'dark');
    const update=()=>{const value=window.location.hash.slice(1);if(isPage(value))setPage(value);};
    update();window.addEventListener('hashchange',update);
    if(!supabase){setSession(null);return ()=>window.removeEventListener('hashchange',update);}
    const {data}=supabase.auth.onAuthStateChange((event,value)=>{
      if(event==='PASSWORD_RECOVERY')setRecovering(true);
      setSession(value);
    });
    return ()=>{data.subscription.unsubscribe();window.removeEventListener('hashchange',update);};
  },[]);

  useEffect(()=>{
    document.documentElement.dataset.theme=theme;
    localStorage.setItem('cf-theme',theme);
  },[theme]);

  const loadBusinesses=useCallback(async ()=>{
    if(!userId) return;
    const [businessResult,roleResult]=await Promise.all([
      supabase!.from('cf_businesses').select('*').order('created_at'),
      supabase!.from('cf_members').select('*').eq('user_id',userId)
    ]);
    if(businessResult.error) throw businessResult.error;
    if(roleResult.error) throw roleResult.error;
    setBusinesses(businessResult.data as Business[]);
    setMemberships(roleResult.data as Member[]);
    setBusinessId(existing=>{
      const selected=existing||localStorage.getItem('cf-business');
      return businessResult.data.some(item=>item.id===selected)?selected!:businessResult.data[0]?.id??'';
    });
  },[userId]);

  useEffect(()=>{
    if(!userId||recovering){setReady(false);setRecords(undefined);setBusinessId('');setBusinesses([]);return;}
    let live=true;
    setReady(false);setError('');
    void (async()=>{
      try {
        await operation(null,'accept');
        if(live) await loadBusinesses();
        if(live) setReady(true);
      } catch(error){if(live)setError((error as Error).message);}
    })();
    return ()=>{live=false;};
  },[userId,recovering,loadBusinesses,reload]);

  const loadRows=useCallback(async ()=>{
    if(!businessId) return;
    const version=++request.current;
    setRowError('');
    try {
      const [rows,members]=await Promise.all([projectRows(businessId),supabase!.from('cf_members').select('*').eq('business_id',businessId)]);
      if(members.error) throw members.error;
      if(version===request.current)setRecords({id:businessId,rows,members:members.data as Member[]});
    } catch(error){if(version===request.current)setRowError((error as Error).message);}
  },[businessId]);

  useEffect(()=>{
    if(businessId){localStorage.setItem('cf-business',businessId);void loadRows();}
    return ()=>{request.current+=1;};
  },[businessId,loadRows]);

  useEffect(()=>{if(toast){const id=setTimeout(()=>setToast(''),4000);return ()=>clearTimeout(id);}},[toast]);

  function go(value:Page, search = '') {
    setInventorySearch(search);
    setPage(value);setMobile(false);setPop('');setQuery('');
    window.location.hash=value;
  }
  async function refresh(){await Promise.all([loadRows(),loadBusinesses()]);}
  async function create(name:string,currency:string){
    setBusy(true);setError('');
    try {const id=await operation(null,'create',{name,currency});await loadBusinesses();if(id)setBusinessId(id);go('resumen');}
    catch(error){setError((error as Error).message);}
    finally{setBusy(false);}
  }
  async function demo() {
    setBusy(true);setError('');
    try {
      const {data,error}=await supabase!.rpc('cf_create_demo');
      if(error) throw error;
      await loadBusinesses();
      setBusinessId(String(data));
      go('resumen');
    } catch(error) {
      const message=(error as Error).message;
      if(business) setToast(message); else setError(message);
    } finally{setBusy(false);}
  }

  async function logout() {
    const result=await supabase!.auth.signOut();
    if(result.error){setToast(result.error.message);return;}
    setPop('');setRecovering(false);setSession(null);setRecords(undefined);setBusinessId('');
    window.history.replaceState(null,'',window.location.pathname);
  }

  if(session===undefined)return <div className="loading-screen"><Brand/><span className="loading-line" role="status" aria-label="Comprobando sesión"/></div>;
  if(!session||recovering)return <Auth recovering={recovering} recovered={()=>{window.history.replaceState(null,'',window.location.pathname);setRecovering(false);}}/>;
  if(!ready)return <div className="loading-screen"><Brand/>{error?<><p className="error" role="alert">{error}</p><button onClick={()=>setReload(reload+1)}>Reintentar</button><button onClick={()=>void logout()}>Cerrar sesión</button></>:<span className="loading-line" role="status" aria-label="Cargando negocio"/>}</div>;
  if(!business)return <Onboarding create={create} demo={()=>void demo()} logout={()=>void logout()} error={error} busy={busy}/>;

  const low=group('products').filter(row=>row.data.active&&(row.data.stock??0)<=(row.data.minimum??0));
  const lookup=group('products').filter(row=>query.trim().length>1&&[row.data.name,row.data.sku].some(value=>value?.toLowerCase().includes(query.toLowerCase()))).slice(0,6);
  const userName=String(session.user.user_metadata.full_name??session.user.email??'Mi cuenta');

  return <div className={'workspace'+(collapsed?' collapsed':'')}>
    {mobile&&<button className="sidebar-backdrop" aria-label="Cerrar navegación" onClick={()=>setMobile(false)}/>}
    <aside className={'sidebar'+(mobile?' sidebar-open':'')}>
      <div className="sidebar-brand"><Brand/><button className="icon-button desktop-only" aria-label={collapsed?'Expandir menú':'Contraer menú'} onClick={()=>setCollapsed(!collapsed)}><PanelLeftClose size={17}/></button></div>
      <div className="business-select"><Building2 size={17}/><label><span>Negocio</span><select aria-label="Seleccionar negocio" value={businessId} onChange={event=>{setRecords(undefined);setBusinessId(event.target.value);setPop('');}}>{businesses.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div>
      <nav aria-label="Navegación principal">
        {permitted.map(item=><button key={item.id} aria-current={active.id===item.id?'page':undefined} title={item.name} onClick={()=>go(item.id)}><item.icon size={19}/><span>{item.name}</span></button>)}
      </nav>
      <div className="sidebar-end"><button className="help-button" onClick={()=>setPop(pop==='help'?'':'help')}><CircleHelp size={17}/><span>Ayuda</span></button>
        <div className="workspace-id"><span className="status-dot"/><span>Espacio de trabajo</span></div></div>
    </aside>
    <div className="main-shell">
      <header className="topbar">
        <button className="icon-button mobile-menu" aria-label="Abrir navegación" onClick={()=>setMobile(!mobile)}><Menu size={23}/></button>
        <div className="breadcrumbs"><span>Espacio de trabajo</span><ChevronRight size={15}/><strong>{active.name}</strong></div>
        <div className="top-tools">
          <div className="global-search search-input"><Search size={17}/><input aria-label="Buscar en el negocio" placeholder="Buscar productos…" value={query} onFocus={()=>setPop('search')} onChange={event=>{setPop('search');setQuery(event.target.value);}}/>
            {query&&<button className="icon-button" aria-label="Limpiar búsqueda" onClick={()=>{setQuery('');setPop('');}}><X size={15}/></button>}
          </div>
          <button className="icon-button" aria-label={theme==='dark'?'Activar tema claro':'Activar tema oscuro'} onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?<Sun size={19}/>:<Moon size={19}/>}</button>
          <button className="icon-button notifications" aria-label="Notificaciones" onClick={()=>setPop(pop==='alerts'?'':'alerts')}><Bell size={19}/>{low.length>0&&<i/>}</button>
          <button className="profile" aria-label="Abrir menú de cuenta" onClick={()=>setPop(pop==='profile'?'':'profile')}><span className="avatar">{userName.slice(0,2).toUpperCase()}</span><span><strong>{userName}</strong><small>{admin?'Administrador':'Empleado'}</small></span><ChevronDown size={14}/></button>
        </div>
        {pop==='search'&&query.trim().length>1&&<div className="top-pop panel"><h3>Productos</h3>{lookup.length?lookup.map(row=><button className="search-result" key={row.id} onClick={()=>go('inventario',row.data.sku??row.data.name)}>{row.data.name}<small>{row.data.sku}</small></button>):<p>Sin coincidencias.</p>}</div>}
        {pop==='alerts'&&<div className="top-pop panel"><h3>Alertas de inventario</h3>{low.length?<ul className="feed">{low.map(row=><li key={row.id}>{row.data.name}<span className="pill warning">{row.data.stock} uds.</span></li>)}</ul>:<p>No hay alertas.</p>}</div>}
        {pop==='profile'&&<div className="top-pop panel"><strong>{userName}</strong><p>{session.user.email}</p><button disabled={busy} onClick={()=>void demo()}>{busy?'Preparando…':'Abrir negocio de demostración'}</button><button onClick={()=>void logout()}><LogOut size={17}/> Cerrar sesión</button></div>}
        {pop==='help'&&<div className="top-pop panel"><h3>Primeros pasos</h3><p>Agrega productos desde Inventario y registra tus ventas desde Punto de venta.</p><button onClick={()=>setPop('')}>Cerrar</button></div>}
      </header>
      <main className="workspace-main">
        <div className="page-intro"><h1 data-testid="page-title">{active.name}</h1><p>{active.description}</p>{business.is_demo&&<span className="pill warning">Datos de demostración</span>}</div>
        {toast&&<div role="status" className="toast">{toast}</div>}
        {rowError?<div className="panel empty"><p className="error" role="alert">{rowError}</p><button onClick={()=>void loadRows()}>Reintentar</button></div>
        :records?.id!==businessId?<div className="skeleton panel" role="status" aria-label="Cargando registros"/>
        :<section className="page-content" key={businessId+'-'+active.id}>
          {active.id==='resumen'&&<Analytics rows={rows} currency={business.currency} finance={false} onInventory={()=>go('inventario')}/>}
          {active.id==='finanzas'&&<Analytics rows={rows} currency={business.currency} finance onInventory={()=>go('inventario')}/>}
          {(active.id==='inventario'||active.id==='clientes'||active.id==='proveedores'||active.id==='finanzas')&&(()=>{
            const kind={inventario:'products',clientes:'customers',proveedores:'suppliers',finanzas:'expenses'}[active.id] as 'products'|'customers'|'suppliers'|'expenses';
            return <RecordModule kind={kind} rows={group(kind)} movements={group('stock')} history={group(kind==='suppliers'?'purchases':'sales')} initialSearch={kind==='products'?inventorySearch:undefined} business={business.id} currency={business.currency} admin={admin} refresh={refresh} notify={setToast}/>;
          })()}
          {(active.id==='ventas'||active.id==='compras')&&<Trade purchase={active.id==='compras'} productRows={group('products')} contacts={group(active.id==='compras'?'suppliers':'customers')} transactions={group(active.id==='compras'?'purchases':'sales')} business={business} admin={admin} refresh={refresh} notify={setToast}/>}
          {active.id==='configuracion'&&admin&&<Settings business={business} members={users} rows={group('activity')} refresh={refresh} notify={setToast}/>}
        </section>}
      </main>
    </div>
  </div>;
}
