'use client';
import { Cookie } from 'lucide-react';
import { guardarConsentimento, useConsentimento } from '@/lib/consentimento';
import './cookies.css';
export default function Cookies() {
 if (useConsentimento() !== null) return null;
 return <section className="cookies" aria-label="Cookies"><Cookie size={26} aria-hidden="true"/><p>Usamos cookies para manter você conectado e lembrar suas escolhas. Com o seu sim, também para anúncios mais a ver com você. <a href="/privacidade">Saiba mais</a></p>
  <div><button type="button" className="button button-subtle" onClick={() => guardarConsentimento('necessarios')}>Só necessários</button><button type="button" className="button button-primary" onClick={() => guardarConsentimento('todos')}>Aceitar</button></div></section>;
}
