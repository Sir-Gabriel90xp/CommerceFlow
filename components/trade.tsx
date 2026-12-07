'use client';

import { useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Download, Minus, Plus, Printer, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { exportSales, formatDate, formatMoney, operation, payments, type Entry, type Business } from '../lib/commerce';
import { Modal, ProductImage } from './records';

type CartItem = {id:string;qty:number;unit:number};
type Props = {
  productRows:Entry[]; contacts:Entry[]; transactions:Entry[]; business:Business; admin:boolean;
  refresh:()=>Promise<void>;notify:(message:string)=>void;
};
export function Trade({ productRows, contacts, transactions, business, admin, refresh, notify, purchase }: Props & {purchase:boolean}) {
  const [search,setSearch]=useState('');
  const [cart,setCart]=useState<CartItem[]>([]);
  const [discount,setDiscount]=useState(0);
  const [discountType,setDiscountType]=useState('money');
  const [party,setParty]=useState('');
  const [payment,setPayment]=useState(payments[0]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [receipt,setReceipt]=useState<Entry>();
  const [cancel,setCancel]=useState<Entry>();
  const [limit,setLimit]=useState(24);
  const request=useRef<string|null>(null);
  const money=(value:number,currency=business.currency)=>formatMoney(value,currency);
  const products=productRows.filter(row=>row.data.active);
  const results=products.filter(({data})=>[data.name,data.sku].some(value=>value?.toLowerCase().includes(search.trim().toLowerCase())));
  const items=cart.flatMap(item=>{
    const product=products.find(row=>row.id===item.id);
    return product?[{...item,product}]:[];
  });
  const subtotal=items.reduce((total,item)=>total+item.qty*(purchase?item.unit:item.product.data.price??0),0);
  const rebate=purchase?0:discountType==='percent'?Math.round(subtotal*discount)/100:discount;
  const canTrade=items.length>0&&cart.length===items.length&&(!purchase||Boolean(party))&&rebate<=subtotal&&!busy;

  function changeCart(id:string, change:number) {
    request.current=null;
    setError('');
    setCart(existing=>{
      const item=existing.find(line=>line.id===id);
      const product=products.find(row=>row.id===id);
      if(!product) return existing;
      const qty=(item?.qty??0)+change;
      if(qty<=0) return existing.filter(line=>line.id!==id);
      if(!purchase&&qty>(product.data.stock??0)) return existing;
      if(item) return existing.map(line=>line.id===id?{...line,qty}:line);
      return [...existing,{id,qty,unit:product.data.cost??0}];
    });
  }

  async function checkout(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!canTrade) return;
    setBusy(true);setError('');
    request.current??=crypto.randomUUID();
    try {
      const id=await operation(business.id,'trade',{
        kind:purchase?'purchases':'sales',request:request.current,items:cart,
        party,discount,discount_type:discountType,payment
      });
      request.current=null;setCart([]);setDiscount(0);setParty('');
      notify((purchase?'Compra':'Venta')+' registrada'+(id?' · '+id.slice(0,8):''));
      await refresh();
    } catch(error) {setError((error as Error).message);}
    finally {setBusy(false);}
  }

  async function cancelSale(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);setError('');
    try {
      await operation(business.id,'cancel',{id:cancel?.id,reason:new FormData(event.currentTarget).get('reason')});
      setCancel(undefined);notify('Venta cancelada. Inventario restaurado.');await refresh();
    } catch(error) {setError((error as Error).message);}
    finally {setBusy(false);}
  }

  function download(row:Entry) {
    const currency=row.data.currency??business.currency;
    const content=[business.name,'Comprobante comercial interno',row.id,formatDate(row.created_at),row.data.name,
      ...(row.data.items??[]).map(item=>item.qty+' × '+item.name+' · '+money(item.unit,currency)),
      'Descuento '+money(row.data.discount??0,currency),'Total '+money(row.data.total??0,currency),row.data.status].join('\n');
    const url=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='comprobante-'+row.id.slice(0,8)+'.txt';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  return <>
    <div className="trade-layout">
      <section className="panel">
        <div className="panel-head"><h2>Catálogo</h2><span className="muted">{results.length} productos</span></div>
        <div className="panel-padding"><div className="search-input"><Search size={17}/><input aria-label="Buscar productos" placeholder="Buscar producto o SKU…" value={search} onChange={event=>{setSearch(event.target.value);setLimit(24);}}/></div></div>
        {results.length===0?<div className="empty"><ShoppingBag size={28}/><p>Agrega productos activos desde Inventario.</p></div>:
        <div className="catalog trade-catalog">{results.slice(0,limit).map(product=><button className="catalog-item" key={product.id} data-testid="add-cart" disabled={busy||(!purchase&&(product.data.stock??0)<=0)} onClick={()=>changeCart(product.id,1)}>
          <ProductImage path={product.data.image} label={product.data.name}/><strong>{product.data.name}</strong><span>{money((purchase?product.data.cost:product.data.price)??0)}</span><small>{product.data.stock} disponibles</small>
        </button>)}</div>}
        {results.length>limit&&<div className="panel-foot"><button onClick={()=>setLimit(limit+24)}>Ver más</button></div>}
      </section>
      <form className="panel cart" onSubmit={checkout}>
        <div className="panel-head"><h2>{purchase?'Orden de compra':'Carrito de venta'}</h2><span className="pill">{items.length} artículos</span></div>
        <div className="cart-body">
          <label>{purchase?'Proveedor':'Cliente'}<select required={purchase} value={party} onChange={event=>{request.current=null;setParty(event.target.value);}}><option value="">{purchase?'Selecciona un proveedor':'Consumidor final'}</option>{contacts.map(row=><option key={row.id} value={row.id}>{row.data.name}</option>)}</select></label>
          {items.length===0?<div className="empty"><ShoppingBag size={24}/><p>Selecciona productos del catálogo.</p></div>:
            <ul className="feed">{items.map(({product,qty,unit,id})=><li key={id}><div><strong>{product.data.name}</strong><small>{money(purchase?unit:product.data.price??0)}</small>
              <div className="quantity"><button type="button" aria-label="Reducir cantidad" onClick={()=>changeCart(id,-1)}><Minus size={14}/></button><span>{qty}</span><button type="button" aria-label="Aumentar cantidad" onClick={()=>changeCart(id,1)}><Plus size={14}/></button></div>
            </div>{purchase&&<label>Costo unitario<input type="number" min="0" max="999999999" step="0.01" required value={unit}
              onChange={event=>{request.current=null;setCart(cart.map(item=>item.id===id?{...item,unit:Number(event.target.value)}:item));}}/></label>}
              <button type="button" className="icon-button" aria-label={'Quitar '+product.data.name} onClick={()=>changeCart(id,-qty)}><Trash2 size={16}/></button>
            </li>)}</ul>}
          {!purchase&&<><div className="cart-discount">
            <label>Tipo de descuento<select value={discountType} onChange={event=>{request.current=null;setDiscount(0);setDiscountType(event.target.value);}}><option value="money">Monto fijo</option><option value="percent">Porcentaje</option></select></label>
            <label>Descuento<input type="number" min="0" max={discountType==='percent'?100:subtotal} step=".01" value={discount} onChange={event=>{request.current=null;setDiscount(Number(event.target.value));}}/></label>
          </div><label>Método de pago<select value={payment} onChange={event=>{request.current=null;setPayment(event.target.value);}}>{payments.map(value=><option key={value}>{value}</option>)}</select></label></>}
          <dl className="totals"><div><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>{rebate>0&&<div><dt>Descuento</dt><dd>−{money(rebate)}</dd></div>}<div className="grand-total"><dt>Total</dt><dd>{money(subtotal-rebate)}</dd></div></dl>
          {error&&!cancel&&<p className="error" role="alert">{error}</p>}
          <button className="primary wide" disabled={!canTrade} data-testid="checkout">{busy?'Procesando…':purchase?'Registrar compra':'Confirmar venta'}<ArrowRight size={17}/></button>
        </div>
      </form>
    </div>
    <section className="panel">
      <div className="panel-head"><h2>{purchase?'Historial de compras':'Historial de ventas'}</h2>{!purchase&&<button onClick={()=>exportSales(transactions)}><Download size={16}/> CSV</button>}</div>
      {transactions.length?<div className="table-scroll"><table data-testid="transactions"><thead><tr><th>Fecha</th><th>{purchase?'Proveedor':'Cliente'}</th><th>Total</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
        {transactions.map(row=><tr key={row.id}><td>{formatDate(row.created_at)}</td><td>{row.data.name}</td><td>{money(row.data.total??0,row.data.currency)}</td>
          <td><span className={'pill '+(row.data.status==='Completada'?'green':'warning')}>{row.data.status}</span></td><td><div className="actions"><button onClick={()=>setReceipt(row)}>{purchase?'Ver compra':'Comprobante'}</button>
          {!purchase&&admin&&row.data.status==='Completada'&&<button className="quiet-danger" onClick={()=>{setError('');setCancel(row);}}>Cancelar</button>}</div></td></tr>)}
      </tbody></table></div>:<p className="empty">Todavía no hay transacciones.</p>}
    </section>
    {receipt&&<Modal title={purchase?'Detalle de compra':'Comprobante comercial'} close={()=>setReceipt(undefined)}>
      <article className="print-receipt">
        <h2>{business.name}</h2><p>{receipt.data.name} · {formatDate(receipt.created_at)}</p>
        <p>{receipt.id} · {receipt.data.status}</p>{receipt.data.reason&&<p>{receipt.data.reason}</p>}
        <ul className="feed">{receipt.data.items?.map((item,index)=><li key={index}><span>{item.qty} × {item.name}</span><strong>{money(item.qty*item.unit,receipt.data.currency)}</strong></li>)}</ul>
        <div className="grand-total">Total {money(receipt.data.total??0,receipt.data.currency)}</div>
      </article>
      <div className="modal-actions"><button onClick={()=>download(receipt)}><Download size={16}/> Descargar</button><button className="primary" onClick={()=>window.print()}><Printer size={16}/> Imprimir</button></div>
    </Modal>}
    {cancel&&<Modal title="Cancelar venta" close={()=>{if(!busy)setCancel(undefined);}}>
      <form onSubmit={cancelSale}><p>Esta acción devuelve las unidades al inventario.</p><label>Motivo<textarea name="reason" maxLength={500} required autoFocus/></label>
        {error&&<p role="alert" className="error">{error}</p>}
        <div className="modal-actions"><button type="button" onClick={()=>setCancel(undefined)} disabled={busy}>Volver</button><button className="danger" disabled={busy}>Confirmar cancelación</button></div>
      </form>
    </Modal>}
  </>;
}
