'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Box, Grid2X2, List, Pencil, Plus, Search, X } from 'lucide-react';
import { formatDate, formatMoney, operation, supabase, today, type Entry, type Values } from '../lib/commerce';

type RecordKind = 'products'|'customers'|'suppliers'|'expenses';
const names: Record<RecordKind,string> = {products:'Producto',customers:'Cliente',suppliers:'Proveedor',expenses:'Gasto'};
type Field = { name: keyof Values; label:string; type?:string; required?:boolean };
const contactFields: Field[] = [
  {name:'email',label:'Correo electrónico',type:'email'}, {name:'phone',label:'Teléfono',type:'tel'}, {name:'address',label:'Dirección'}
];
const fields: Record<RecordKind,Field[]> = {
  products: [
    {name:'sku',label:'SKU',required:true},{name:'category',label:'Categoría'},
    {name:'price',label:'Precio de venta',type:'number',required:true},{name:'cost',label:'Costo unitario',type:'number',required:true},
    {name:'stock',label:'Existencias',type:'number',required:true},{name:'minimum',label:'Existencias mínimas',type:'number',required:true}
  ],
  customers:contactFields, suppliers:contactFields,
  expenses:[{name:'category',label:'Categoría',required:true},{name:'amount',label:'Monto',type:'number',required:true},{name:'date',label:'Fecha',type:'date',required:true}]
};

export function Modal({ title, close, children }: {title:string;close:()=>void;children:ReactNode}) {
  const panel = useRef<HTMLElement>(null);
  const closeCurrent = useRef(close);
  closeCurrent.current = close;
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const current = panel.current;
    if (!current?.contains(document.activeElement)) current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeCurrent.current();
      if (event.key !== 'Tab' || !current) return;
      const controls = Array.from(current.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href]'));
      const first = controls[0];
      const last = controls.at(-1);
      if (event.shiftKey && (document.activeElement===first || document.activeElement===current) && last) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement===last && first) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown',handleKey);
    return () => { document.removeEventListener('keydown',handleKey);previous?.focus(); };
  },[]);
  return <div className="modal-cover" onClick={close}><section ref={panel} tabIndex={-1} className="modal panel" role="dialog" aria-modal="true" aria-label={title} onClick={event=>event.stopPropagation()}>
    <div className="panel-head"><h2>{title}</h2><button type="button" className="icon-button" aria-label="Cerrar" onClick={close}><X size={19}/></button></div>{children}
  </section></div>;
}

export async function uploadImage(file: File, business: string) {
  const extension = { 'image/jpeg':'jpg','image/png':'png','image/webp':'webp' }[file.type];
  if (!extension || file.size > 5242880) throw new Error('Selecciona una imagen JPG, PNG o WebP de hasta 5 MB.');
  const path = business+'/'+crypto.randomUUID()+'.'+extension;
  const { error } = await supabase!.storage.from('commerceflow-images').upload(path,file);
  if (error) throw new Error(error.message);
  return path;
}

export function ProductImage({ path, label }: {path?:string;label:string}) {
  const [image, setImage] = useState<{path:string;url:string}>();
  useEffect(()=>{
    let current=true;
    if (path) void supabase!.storage.from('commerceflow-images').createSignedUrl(path,3600).then(({data})=>{
      if(current&&data) setImage({path,url:data.signedUrl});
    });
    return ()=>{current=false;};
  },[path]);
  return <span className="product-image">{image && image.path===path?<img src={image.url} alt={label}/>:<Box size={22} aria-hidden="true"/>}</span>;
}

export function RecordModule({ kind, rows, history, movements, business, currency, admin, refresh, notify, initialSearch }: {
  kind:RecordKind; rows:Entry[]; history:Entry[]; movements:Entry[]; business:string; currency:string; admin:boolean;
  refresh:()=>Promise<void>;notify:(message:string)=>void;initialSearch?:string;
}) {
  const [search,setSearch]=useState(initialSearch??'');
  useEffect(()=>{setSearch(initialSearch??'');},[initialSearch]);
  const [filter,setFilter]=useState('all');
  const [sort,setSort]=useState('recent');
  const [category,setCategory]=useState('');
  const [view,setView]=useState('list');
  const [edited,setEdited]=useState<Entry|null|undefined>();
  const [detail,setDetail]=useState<Entry>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [limit,setLimit]=useState(20);
  const product=kind==='products';
  const expense=kind==='expenses';
  const categories=Array.from(new Set(rows.map(row=>row.data.category).filter(Boolean)));
  const canEdit=!product||admin;
  const results=rows.filter(({data})=>
    [data.name,data.sku,data.email,data.phone].some(value=>value?.toLowerCase().includes(search.trim().toLowerCase()))
    && (!category||data.category===category)
    && (filter==='all'||(filter==='active'&&data.active)||(filter==='inactive'&&!data.active)||(filter==='low'&&data.active&&(data.stock??0)<=(data.minimum??0)))
  ).sort((a,b)=>sort==='name'?a.data.name.localeCompare(b.data.name,'es'):sort==='stock'?(a.data.stock??0)-(b.data.stock??0):b.created_at.localeCompare(a.created_at));

  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values=new FormData(event.currentTarget);
    const data:Record<string,unknown>={name:String(values.get('name')).trim(),kind};
    if(edited) data.id=edited.id;
    for(const field of fields[kind]) {
      const value=String(values.get(field.name)??'').trim();
      data[field.name]=field.type==='number'?Number(value):value;
    }
    setBusy(true);setError('');
    try {
      if(product) {
        data.active=values.get('active')==='on';
        const file=values.get('photo');
        data.image=file instanceof File && file.size?await uploadImage(file,business):edited?.data.image??'';
        if(edited && data.stock!==edited.data.stock) {
          data.adjust_stock=true;
          data.previous_stock=edited.data.stock;
        }
      }
      await operation(business,'save',data);
      setEdited(undefined);notify('Registro guardado');await refresh();
    } catch(error) {setError((error as Error).message);}
    finally {setBusy(false);}
  }

  function open(row:Entry|null){setError('');setEdited(row);}

  return <>
    <div className="toolbar">
      <div className="search-input"><Search size={17}/><input aria-label="Buscar registros" data-testid="record-search" value={search} onChange={event=>{setSearch(event.target.value);setLimit(20);}} placeholder={product?'Buscar por nombre o SKU…':'Buscar por nombre o contacto…'}/></div>
      {product && <>
        <select aria-label="Estado del producto" value={filter} onChange={event=>setFilter(event.target.value)}><option value="all">Todos los estados</option><option value="active">Activos</option><option value="inactive">Inactivos</option><option value="low">Stock bajo</option></select>
        <select aria-label="Categoría" value={category} onChange={event=>setCategory(event.target.value)}><option value="">Todas las categorías</option>{categories.map(value=><option key={value}>{value}</option>)}</select>
        <select aria-label="Ordenar productos" value={sort} onChange={event=>setSort(event.target.value)}><option value="recent">Más recientes</option><option value="name">Nombre A–Z</option><option value="stock">Menor existencia</option></select>
        <div className="segmented"><button className={view==='list'?'selected':''} aria-label="Vista de lista" onClick={()=>setView('list')}><List size={17}/></button><button className={view==='grid'?'selected':''} aria-label="Vista de tarjetas" onClick={()=>setView('grid')}><Grid2X2 size={17}/></button></div>
      </>}
      {canEdit && <button className="primary" data-testid="record-add" onClick={()=>open(null)}><Plus size={17}/>Nuevo {names[kind].toLowerCase()}</button>}
    </div>
    <section className="panel">
      <div className="panel-head"><h2>{product?'Catálogo de productos':expense?'Gastos operativos':kind==='customers'?'Directorio de clientes':'Directorio de proveedores'}</h2><span className="muted">{results.length} registros</span></div>
      {results.length===0 ? <div className="empty"><Box size={28}/><p>{rows.length?'No encontramos coincidencias.':'Aún no hay registros.'}</p></div>
      : product&&view==='grid' ? <div className="catalog">{results.slice(0,limit).map(row=><button className="catalog-item" key={row.id} onClick={()=>setDetail(row)}><ProductImage path={row.data.image} label={row.data.name}/><strong>{row.data.name}</strong><span>{formatMoney(row.data.price??0,currency)}</span><small>{row.data.stock} disponibles</small></button>)}</div>
      : <div className="table-scroll"><table data-testid="records"><thead><tr><th>{product?'Producto':expense?'Concepto':'Nombre'}</th><th>{product?'SKU':expense?'Categoría':'Correo'}</th><th>{product?'Precio':expense?'Fecha':'Teléfono'}</th><th>{product?'Existencias':expense?'Monto':'Dirección'}</th>{product&&<th>Estado</th>}<th>Acciones</th></tr></thead><tbody>
        {results.slice(0,limit).map(row=><tr key={row.id}>
          <td><button className="row-title" onClick={()=>setDetail(row)}>{product&&<ProductImage path={row.data.image} label=""/>}{row.data.name}</button></td>
          <td>{(product?row.data.sku:expense?row.data.category:row.data.email)||'—'}</td>
          <td>{product?formatMoney(row.data.price??0,currency):expense?formatDate(row.data.date??row.created_at):row.data.phone||'—'}</td>
          <td>{product?row.data.stock:expense?formatMoney(row.data.amount??0,row.data.currency??currency):row.data.address||'—'}</td>
          {product&&<td><span className={'pill '+(!row.data.active?'':(row.data.stock??0)<=(row.data.minimum??0)?'warning':'green')}>{!row.data.active?'Inactivo':(row.data.stock??0)<=(row.data.minimum??0)?'Stock bajo':'Activo'}</span></td>}
          <td>{canEdit&&<button className="icon-button" aria-label={'Editar '+row.data.name} onClick={()=>open(row)}><Pencil size={16}/></button>}</td>
        </tr>)}
      </tbody></table></div>}
      {results.length>limit&&<div className="panel-foot"><button onClick={()=>setLimit(limit+20)}>Ver más</button></div>}
    </section>
    {edited!==undefined&&<Modal title={(edited?'Editar ':'Nuevo ')+names[kind].toLowerCase()} close={()=>{if(!busy)setEdited(undefined);}}>
      <form className="record-form" onSubmit={save}>
        <label className="span-two">{expense?'Concepto':'Nombre'}<input name="name" defaultValue={edited?.data.name} minLength={2} maxLength={160} required autoFocus/></label>
        {fields[kind].map(field=><label key={field.name}>{field.label}<input name={field.name} type={field.type} required={field.required} defaultValue={
          String(edited?.data[field.name]??(field.type==='number'?0:field.type==='date'?today():''))
        } min={field.name==='amount'?0.01:field.type==='number'?0:undefined} step={field.type==='number'?(['stock','minimum'].includes(field.name)?1:0.01):undefined}
        maxLength={field.name==='sku'?48:254}/></label>)}
        {product&&<><label>Fotografía<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"/></label><label className="check"><input type="checkbox" name="active" defaultChecked={edited?.data.active??true}/> Producto activo</label></>}
        {error&&<div className="error span-two" role="alert">{error}</div>}
        <div className="modal-actions span-two"><button type="button" disabled={busy} onClick={()=>setEdited(undefined)}>Cancelar</button><button className="primary" disabled={busy} data-testid="record-save">{busy?'Guardando…':'Guardar'}</button></div>
      </form>
    </Modal>}
    {detail&&<Modal title={detail.data.name} close={()=>setDetail(undefined)}>
      <dl className="detail">{fields[kind].map(field=><div key={field.name}><dt>{field.label}</dt><dd>{String(detail.data[field.name]??'—')}</dd></div>)}</dl>
      {product && admin && <><h3>Movimientos de inventario</h3><ul className="feed">{movements.filter(row=>String((row.data as Values&{product?:string}).product)===detail.id).map(row=><li key={row.id}><div><strong>{row.data.source}</strong><small>{formatDate(row.created_at)}</small></div><span>{(row.data.delta??0)>0?'+':''}{row.data.delta}</span></li>)}</ul></>}
      {(kind==='customers'||kind==='suppliers') && <><h3>Historial de compras</h3><ul className="feed">{history.filter(row=>row.data.party===detail.id).map(row=><li key={row.id}><div><strong>{formatDate(row.created_at)}</strong><small>{row.data.status}</small></div><span>{formatMoney(row.data.total??0,row.data.currency??currency)}</span></li>)}</ul></>}
    </Modal>}
  </>;
}
