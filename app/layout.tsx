import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'CommerceFlow | Gestión comercial',
  description: 'Inventario, ventas y finanzas para tu negocio.'
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="es"><body>{children}</body></html>;
}
