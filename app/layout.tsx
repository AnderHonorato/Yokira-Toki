import Protecao from './componentes/protecao';
import type { Metadata, Viewport } from 'next';
import './globals.css';
import './efeitos-visuais.css';
import './responsivo-amplo.css';
import './componentes/ranking-destaque.css';
import './refino.css';
import './compacto.css';
import './mais.css';
import './campos.css';
import './capas.css';
import './tela.css';
import './acabamento.css';
import './vidro.css';
import {SCRIPT_TELA} from '@/lib/tela-inicial';
export const viewport:Viewport={width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#080b13'};
export const metadata:Metadata={title:'Yokira',manifest:'/manifest.webmanifest',appleWebApp:{capable:true,title:'Yōkira',statusBarStyle:'black-translucent'},description:'Catálogo de animes, filmes e séries. Lista pessoal, comunidade e salas de exibição.',icons:{icon:[{url:'/favicon.ico',sizes:'any'},{url:'/marca/emblema-32.png',sizes:'32x32',type:'image/png'}],apple:{url:'/marca/emblema-180.png',sizes:'180x180',type:'image/png'}}};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="pt-BR" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:SCRIPT_TELA}}/>{['inter-latin','fraunces-latin'].map(f=><link key={f} rel="preload" href={`/fontes/${f}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous"/>)}</head><body>{children}<Protecao/></body></html>}
