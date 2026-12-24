import React from 'react';
import {createRoot} from 'react-dom/client';
import {App,ConfigurationError} from './App';
import {createInstitutionalAuth} from './auth';
import {createApi} from './api';
import './styles.css';
import './faculty.css';
const root=createRoot(document.getElementById('root')!);
try {
 const authUrl=import.meta.env.VITE_NEON_AUTH_URL,apiUrl=import.meta.env.VITE_API_URL;
 if(!authUrl||!apiUrl)throw new Error('Configure VITE_API_URL and VITE_NEON_AUTH_URL in an environment file.');
 const auth=createInstitutionalAuth(authUrl);
 const api=createApi(apiUrl,auth,()=>window.dispatchEvent(new Event('yantra:session-lost')));
 root.render(<App auth={auth} api={api} microsoftEnabled={import.meta.env.VITE_MICROSOFT_ENABLED==='true'}/>);
} catch(error) {root.render(<ConfigurationError message={error instanceof Error?error.message:'Invalid configuration'}/>);}
