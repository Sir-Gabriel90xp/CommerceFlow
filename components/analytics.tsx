'use client';

import { useState } from 'react';
import { ArrowUpRight, Boxes, ChartNoAxesCombined, Download, ReceiptText, TriangleAlert, Wallet } from 'lucide-react';
import { exportSales, formatDate, formatMoney, today, type Entry } from '../lib/commerce';

export function Analytics({ rows, currency, finance, onInventory }: {rows:Entry[];currency:string;finance:boolean;onInventory:()=>void}) {
  const [start,setStart]=useState(today().slice(0,8)+'01');
  const [end,setEnd]=useState(today());
  const [selected,setSelected]=useState('');
  const [displayCurrency,setDisplayCurrency]=useState(currency);
  const date=(row:Entry)=>row.kind==='expenses'?(row.data.date??row.created_at.slice(0,10)):new Date(row.created_at).toLocaleDateString('sv-SE',{timeZone:'America/Santo_Domingo'});
  const inPeriod=(row:Entry)=>date(row)>=start&&date(row)<=end;
  const money=(value:number)=>formatMoney(value,displayCurrency);
  const products=rows.filter(row=>row.kind==='products');
  const filteredSales=rows.filter(row=>row.kind==='sales'&&inPeriod(row)&&(row.data.currency??currency)===displayCurrency);
  const sales=filteredSales.filter(row=>row.data.status==='Completada');
  const daysCount=Math.max(1,Math.round((Date.parse(end)-Date.parse(start))/86400000)+1);
  const priorStart=Date.parse(start)-daysCount*86400000;
  const previous=rows.filter(row=>row.kind==='sales'&&row.data.status==='Completada'&&(row.data.currency??currency)===displayCurrency&&Date.parse(date(row))>=priorStart&&date(row)<start);
  const sum=(entries:Entry[],field:'cost'|'total'|'amount')=>entries.reduce((total,row)=>total+(row.data[field]??0),0);
  const revenue=sum(sales,'total');
  const previousRevenue=sum(previous,'total');
  const cost=sum(sales,'cost');
  const expenses=sum(rows.filter(row=>row.kind==='expenses'&&inPeriod(row)&&(row.data.currency??currency)===displayCurrency),'amount');
  const low=products.filter(({data})=>data.active&&(data.stock??0)<=(data.minimum??0));
  const metrics=finance?[
    { label:'Ingresos',value:money(revenue),icon:Wallet,detail:sales.length+' ventas completadas' },
    { label:'Costo de mercancía',value:money(cost),icon:Boxes,detail:'Costo al momento de cada venta' },
    { label:'Beneficio bruto',value:money(revenue-cost),icon:ChartNoAxesCombined,detail:'Ingresos menos costo de mercancía' },
    { label:'Beneficio neto',value:money(revenue-cost-expenses),icon:ReceiptText,detail:'Gastos: '+money(expenses) }
  ]:[
    { label:'Ingresos',value:money(revenue),icon:Wallet,detail:previousRevenue?'Variación '+new Intl.NumberFormat('es-DO',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'}).format((revenue-previousRevenue)/previousRevenue):'Período anterior: '+money(previousRevenue) },
    { label:'Ventas',value:sales.length,icon:ReceiptText,detail:previous.length+' en el período anterior' },
    { label:'Beneficio neto',value:money(revenue-cost-expenses),icon:ChartNoAxesCombined,detail:'Gastos: '+money(expenses) },
    { label:'Productos',value:products.length,icon:Boxes,detail:rows.filter(row=>row.kind==='customers').length+' clientes registrados' }
  ];
  const slots=Math.min(daysCount,14);
  const values=Array.from({length:Number.isFinite(slots)?slots:0},(_,i)=>{
    const from=new Date(Date.parse(start)+Math.floor(i*daysCount/slots)*86400000).toISOString().slice(0,10);
    const until=new Date(Date.parse(start)+Math.floor((i+1)*daysCount/slots)*86400000).toISOString().slice(0,10);
    return {day:from,value:sum(sales.filter(row=>date(row)>=from&&date(row)<until),'total')};
  });
  const max=Math.max(1,...values.map(v=>v.value));
  const byProduct=new Map<string,number>();
  for(const sale of sales) for(const line of sale.data.items??[]) byProduct.set(line.name,(byProduct.get(line.name)??0)+line.qty);
  const top=Array.from(byProduct).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const currencies=[...new Set([currency,...rows.flatMap(row=>row.data.currency?[row.data.currency]:[])])];

  return <>
    <div className="toolbar analytics-toolbar">
      <div className="date-fields"><label>Desde<input aria-label="Desde" type="date" value={start} max={end} onChange={event=>{if(event.target.value&&event.target.value<=end)setStart(event.target.value);}}/></label>
        <label>Hasta<input aria-label="Hasta" type="date" value={end} min={start} onChange={event=>{if(event.target.value&&event.target.value>=start)setEnd(event.target.value);}}/></label>
        <label>Moneda<select value={displayCurrency} onChange={event=>setDisplayCurrency(event.target.value)}>{currencies.map(value=><option key={value}>{value}</option>)}</select></label>
      </div>
      <button onClick={()=>exportSales(filteredSales)} data-testid="export-sales"><Download size={16}/> Exportar ventas</button>
    </div>
    <div className="metrics">{metrics.map(metric=><article className="panel metric" key={metric.label}><div className="metric-top"><span>{metric.label}</span><span className="metric-icon"><metric.icon size={18}/></span></div><strong>{metric.value}</strong><small>{metric.detail}</small></article>)}</div>
    <div className="analytics-grid">
      <section className="panel chart-panel">
        <div className="panel-head"><div><h2>Ingresos por ventas</h2><p>Ventas completadas del período</p></div><span className="pill green">{displayCurrency}</span></div>
        <div className="chart-summary"><strong>{selected?money(values.find(value=>value.day===selected)?.value??0):money(revenue)}</strong><span>{selected?formatDate(selected):'Total del período'}</span></div>
        <div className="sales-chart" aria-label="Gráfico de ingresos">{values.map(point=><button key={point.day} className={'chart-bar '+(selected===point.day?'chosen':'')}
          onClick={()=>setSelected(selected===point.day?'':point.day)} aria-label={formatDate(point.day)+' '+money(point.value)} title={money(point.value)}>
          <span style={{height:Math.max(2,point.value/max*100)+'%'}}/><small>{point.day.slice(8)}</small>
        </button>)}</div>
      </section>
      <section className="panel">
        <div className="panel-head"><div><h2>{finance?'Resumen financiero':'Alertas de existencias'}</h2><p>{finance?'Ventas y gastos del período':low.length+' productos requieren atención'}</p></div>{finance?<Wallet size={19}/>:<TriangleAlert size={19}/>}</div>
        {finance?<dl className="totals side-totals"><div><dt>Ingresos</dt><dd>{money(revenue)}</dd></div><div><dt>Costo</dt><dd>{money(cost)}</dd></div><div><dt>Gastos</dt><dd>{money(expenses)}</dd></div><div className="grand-total"><dt>Neto</dt><dd>{money(revenue-cost-expenses)}</dd></div></dl>
        :<>{low.length?<ul className="feed panel-padding">{low.slice(0,5).map(row=><li key={row.id}><div><strong>{row.data.name}</strong><small>{row.data.sku}</small></div><span className="pill warning">{row.data.stock} uds.</span></li>)}</ul>:<p className="empty">Sin alertas en este momento.</p>}<div className="panel-foot"><button onClick={onInventory}>Ver inventario <ArrowUpRight size={15}/></button></div></>}
      </section>
    </div>
    {!finance&&<div className="analytics-grid">
      <section className="panel"><div className="panel-head"><h2>Actividad reciente</h2></div>{rows.some(row=>row.kind==='activity')?<ul className="feed panel-padding">{rows.filter(row=>row.kind==='activity').slice(0,5).map(row=><li key={row.id}><div><strong>{row.data.name}</strong><small>{row.data.target}</small></div><time>{formatDate(row.created_at)}</time></li>)}</ul>:<p className="empty">La actividad aparecerá cuando registres tus primeras operaciones.</p>}</section>
      <section className="panel"><div className="panel-head"><h2>Productos más vendidos</h2></div>{top.length?<ul className="feed panel-padding">{top.map(([name,qty])=><li key={name}><strong>{name}</strong><span>{qty} uds.</span></li>)}</ul>:<p className="empty">Aún no hay ventas en el período.</p>}</section>
    </div>}
  </>;
}
