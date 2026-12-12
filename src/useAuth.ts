
import {
  useEffect,
  useState,
} from 'react'

import {
  useGoogleLogin,
  googleLogout,
  hasGrantedAllScopesGoogle,
} from '@react-oauth/google'

import {
  GOOGLE_SCOPES,
  REQUIRED_SCOPES,
  isSessionValid,
} from './api'

import type {
  AuthSession,
} from './api'


export function useAuth() {

  const [session, setSession] =
    useState<AuthSession | null>(null)

  const [authenticating, setAuthenticating] =
    useState(false)

  const [error, setError] =
    useState('')


  const googleLogin = useGoogleLogin({

    flow: 'implicit',

    scope: GOOGLE_SCOPES,

    overrideScope: true,

    prompt: 'select_account',

    onSuccess: response => {

      setAuthenticating(false)

      if (
        !hasGrantedAllScopesGoogle(
          response,
          ...REQUIRED_SCOPES,
        )
      ) {
        setSession(null)

        setError(
          '必要なアクセス権限が許可されていません',
        )

        return
      }

      const nextSession: AuthSession = {
        accessToken: response.access_token,
        expiresAt:
          Date.now() +
          response.expires_in * 1000,
      }

      setError('')
      setSession(nextSession)
    },

    onError: response => {
      setAuthenticating(false)
      setSession(null)

      setError(
        response.error_description ||
        response.error ||
        'Google認証に失敗しました',
      )
    },

    onNonOAuthError: response => {
      setAuthenticating(false)

      setError(
        `Google認証エラー: ${response.type}`,
      )
    },
  })


  function login() {

    if (authenticating) {
      return
    }

    setError('')
    setAuthenticating(true)

    try {
      googleLogin()
    } catch {
      setAuthenticating(false)

      setError(
        'Google認証を開始できませんでした',
      )
    }
  }


  function logout() {
    googleLogout()
    setSession(null)
    setError('')
    setAuthenticating(false)
  }


  function invalidateSession() {
    setSession(null)

    setError(
      '認証の有効期限が切れました。再ログインしてください',
    )
  }


  useEffect(() => {

    if (!session) {
      return
    }

    const timer = window.setInterval(() => {

      if (!isSessionValid(session)) {
        setSession(null)

        setError(
          '認証の有効期限が近づいています。再ログインしてください',
        )
      }

    }, 15_000)

    return () => {
      window.clearInterval(timer)
    }

  }, [session])


  return {
    session,
    authenticating,
    error,
    login,
    logout,
    invalidateSession,
  }
}
