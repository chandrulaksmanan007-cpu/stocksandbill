import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { LanguageProvider } from './context/LanguageContext.tsx';
import { TenantConfigProvider } from './context/TenantConfigContext.tsx';
import { CartProvider } from './context/CartContext.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <LanguageProvider>
        <TenantConfigProvider>
          <CartProvider>
            <App />
          </CartProvider>
        </TenantConfigProvider>
      </LanguageProvider>
    </AuthProvider>
  </StrictMode>
);
