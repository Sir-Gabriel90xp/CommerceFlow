'use client';

import { useState, type FormEvent } from 'react';
import { ArrowRight, Box, Eye, EyeOff, Layers3, MoveUpRight } from 'lucide-react';
import { supabase, currencies } from '../lib/commerce';

export function Brand() {
  return <div className="brand"><span className="brand-icon"><Layers3 size={21}/></span><strong>Commerce<span>Flow</span></strong></div>;
}

export function Auth({ recovering, recovered }: { recovering: boolean; recovered: () => void }) {
  const [mode, setMode] = useState<'login'|'register'|'forgot'>('login');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [invalid, setInvalid] = useState(false);
  const signIn = mode === 'login';
  const register = mode === 'register';
  const title = recovering ? 'Nueva contraseña' : signIn ? 'Inicia sesión' : register ? 'Crea tu cuenta' : 'Recupera tu acceso';

  function change(next: typeof mode) { setMode(next); setMessage(''); setInvalid(false); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const values = new FormData(event.currentTarget);
    const email = String(values.get('email') ?? '').trim().toLowerCase();
    const password = String(values.get('password') ?? '');
    setBusy(true); setMessage(''); setInvalid(false);
    try {
      const redirect = new URL('/', window.location.origin);
      const result = recovering
        ? await supabase.auth.updateUser({ password })
        : register
          ? await supabase.auth.signUp({ email, password, options: {
            emailRedirectTo: redirect.href, data: { full_name: String(values.get('name') ?? '').trim() }
          } })
          : signIn
            ? await supabase.auth.signInWithPassword({ email, password })
            : await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirect.href });
      if (result.error) throw result.error;
      if (recovering) recovered();
      else if (register) setMessage('Revisa tu correo para confirmar la cuenta.');
      else if (!signIn) setMessage('Revisa tu correo para continuar con la recuperación.');
    } catch (error) {
      const code = (error as { code?: string }).code;
      setInvalid(true);
      setMessage(code==='invalid_credentials' ? 'El correo o la contraseña es incorrecto.' :
        code==='email_not_confirmed' ? 'Confirma tu correo electrónico antes de iniciar sesión.' :
        code==='over_email_send_rate_limit' ? 'El servicio de correo alcanzó el límite. Inténtalo más tarde.' :
        error instanceof Error ? error.message : 'No se pudo completar la solicitud.');
    } finally { setBusy(false); }
  }

  return <main className="access">
    <section className="access-art">
      <Brand/>
      <div className="art-copy"><h1>Todo tu negocio<br/>en un solo lugar.</h1><p>Controla tus existencias, registra ventas y consulta tus resultados.</p></div>
      <div className="art-grid" aria-hidden="true"><div className="art-halo"/><div className="art-stack"><div/><div/><div><Layers3 size={94} strokeWidth={1.3}/></div></div><div className="art-float"><Box size={22}/></div><div className="art-float second"><MoveUpRight size={22}/></div></div>
      <div className="art-footer">Gestión comercial</div>
    </section>
    <section className="access-content">
      <div className="access-mobile"><Brand/></div>
      <form className="auth-form" onSubmit={submit} key={title} data-testid="auth-form">
        <h2>{title}</h2><p>{recovering ? 'Elige una contraseña para volver a entrar.' : signIn ? 'Accede a tu espacio de trabajo.' : register ? 'Empieza a organizar tu negocio.' : 'Recibe un enlace en tu correo.'}</p>
        {register && !recovering && <label>Nombre completo<input data-testid="auth-name" name="name" autoComplete="name" minLength={2} maxLength={100} required /></label>}
        {!recovering && <label>Correo electrónico<input data-testid="auth-email" name="email" type="email" autoComplete="email" placeholder="nombre@ejemplo.com" required /></label>}
        {(mode !== 'forgot' || recovering) && <label>Contraseña<span className="password-field">
          <input data-testid="auth-password" name="password" type={show?'text':'password'} autoComplete={signIn&&!recovering?'current-password':'new-password'} minLength={signIn&&!recovering?undefined:8} placeholder="••••••••" required/>
          <button type="button" className="icon-button" aria-label={show?'Ocultar contraseña':'Mostrar contraseña'} onClick={()=>setShow(!show)}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button>
        </span></label>}
        {signIn && !recovering && <button className="text-button align-end" type="button" onClick={()=>change('forgot')}>Olvidé mi contraseña</button>}
        {!supabase && <p role="alert" className="error">La conexión con Supabase requiere las variables de entorno.</p>}
        {message && <p role={invalid?'alert':'status'} className={invalid?'error':'success'}>{message}</p>}
        <button data-testid="auth-submit" className="primary wide" disabled={busy||!supabase}>{busy?'Procesando…':title}<ArrowRight size={17}/></button>
        {!recovering && <div className="access-switch">{signIn?'¿Aún no tienes una cuenta?':null} <button className="text-button" type="button" onClick={()=>change(signIn?'register':'login')}>{signIn?'Crear cuenta':'Volver a iniciar sesión'}</button></div>}
      </form>
    </section>
  </main>;
}

export function Onboarding({ create, demo, logout, error, busy }: { create: (name:string,currency:string)=>void; demo:()=>void; logout:()=>void; error:string; busy:boolean }) {
  return <main className="onboarding">
    <Brand/>
    <form className="panel" onSubmit={e=>{e.preventDefault();const d=new FormData(e.currentTarget);create(String(d.get('name')),String(d.get('currency')));}}>
      <h1>Configura tu negocio</h1><p>Elige un nombre y la moneda para registrar tus operaciones.</p>
      <label>Nombre comercial<input name="name" minLength={2} maxLength={100} required data-testid="business-name"/></label>
      <label>Moneda<select name="currency">{currencies.map(currency=><option key={currency}>{currency}</option>)}</select></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy} data-testid="create-business">{busy?'Creando…':'Crear negocio'} <ArrowRight size={17}/></button>
      <button type="button" disabled={busy} onClick={demo}>Abrir negocio de demostración</button>
      <button type="button" className="text-button" onClick={logout}>Cerrar sesión</button>
    </form>
  </main>;
}
