import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '../login/login.css';
import './recovery.css';

export const metadata: Metadata = {
  title: 'Recuperar acceso · MenteClara UNSCH',
  description: 'Recupera el acceso a tu espacio personal en la UNSCH.',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};

export default function RecoveryLayout({ children }: { children: ReactNode }) {
  return children;
}
