
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import {
  GoogleOAuthProvider,
} from '@react-oauth/google'

import {
  GOOGLE_CLIENT_ID,
  validateConfig,
} from './api'

import App from './App.tsx'

import './index.css'


const configErrors = validateConfig()

createRoot(
  document.getElementById('root')!,
).render(

  <StrictMode>

    {configErrors.length > 0 ? (

      <main className="login-screen">

        <div className="login-card">

          <h1>環境設定エラー</h1>

          <p>
            .env.localの設定を確認してください。
          </p>

          {configErrors.map(message => (
            <p key={message}>
              {message}
            </p>
          ))}

        </div>

      </main>

    ) : (

      <GoogleOAuthProvider
        clientId={GOOGLE_CLIENT_ID}
      >
        <App />
      </GoogleOAuthProvider>

    )}

  </StrictMode>,

)
