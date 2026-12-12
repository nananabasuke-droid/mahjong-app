
import { useRef, useState } from 'react'

import {
  useGoogleLogin,
  googleLogout,
  hasGrantedAllScopesGoogle,
} from '@react-oauth/google'

import {
  ApiError,
  GOOGLE_SCOPES,
  REQUIRED_SCOPES,
  getHealth,
  getBootstrap,
  validateConfig,
} from './api'

import type {
  AuthSession,
  BootstrapData,
  HealthData,
} from './api'


export default function ConnectionTest() {

  // ========================================
  // State
  // ========================================

  const [session, setSession] =
    useState<AuthSession | null>(null)

  const [health, setHealth] =
    useState<HealthData | null>(null)

  const [data, setData] =
    useState<BootstrapData | null>(null)

  const [loading, setLoading] =
    useState(false)

  const [authenticating, setAuthenticating] =
    useState(false)

  const [error, setError] =
    useState('')

  const [lastUpdated, setLastUpdated] =
    useState('')

  const busyRef = useRef(false)

  const configErrors = validateConfig()


  // ========================================
  // API接続テスト
  // ========================================

  async function loadData(
    currentSession: AuthSession,
  ) {
    if (busyRef.current) {
      return
    }

    busyRef.current = true

    setLoading(true)
    setError('')
    setHealth(null)
    setData(null)
    setLastUpdated('')

    try {
      const healthResult =
        await getHealth(currentSession)

      setHealth(healthResult)

      if (!healthResult.success) {
        throw new Error(
          'データベースの構成に問題があります',
        )
      }

      const bootstrapResult =
        await getBootstrap(currentSession)

      setData(bootstrapResult)

      setLastUpdated(
        new Date().toLocaleString(
          'ja-JP',
          { timeZone: 'Asia/Tokyo' },
        ),
      )

    } catch (err) {
      if (
        err instanceof ApiError &&
        err.status === 401
      ) {
        setSession(null)
        setHealth(null)
        setData(null)
      }

      setError(
        err instanceof Error
          ? err.message
          : '接続に失敗しました',
      )

    } finally {
      busyRef.current = false
      setLoading(false)
    }
  }


  // ========================================
  // Googleログイン
  // ========================================

  const login = useGoogleLogin({

    flow: 'implicit',

    scope: GOOGLE_SCOPES,

    overrideScope: true,

    prompt: 'select_account',

    onSuccess: async (response) => {

      setAuthenticating(false)

      const granted =
        hasGrantedAllScopesGoogle(
          response,
          ...REQUIRED_SCOPES,
        )

      if (!granted) {
        setSession(null)
        setError(
          '必要なアクセス権限が許可されていません。再ログインして権限を許可してください',
        )
        return
      }

      const newSession: AuthSession = {
        accessToken: response.access_token,

        expiresAt:
          Date.now() +
          response.expires_in * 1000,
      }

      setSession(newSession)

      await loadData(newSession)
    },

    onError: (response) => {
      setAuthenticating(false)
      setSession(null)

      setError(
        response.error_description ||
        response.error ||
        'Googleログインに失敗しました',
      )
    },

    onNonOAuthError: (response) => {
      setAuthenticating(false)

      setError(
        `Google認証画面のエラー: ${response.type}`,
      )
    },
  })


  // ========================================
  // ログイン開始
  // ========================================

  function handleLogin() {
    if (
      loading ||
      authenticating ||
      configErrors.length > 0
    ) {
      return
    }

    setError('')
    setSession(null)
    setData(null)
    setHealth(null)
    setLastUpdated('')
    setAuthenticating(true)

    try {
      login()
    } catch {
      setAuthenticating(false)
      setError(
        'Google認証を開始できませんでした',
      )
    }
  }


  // ========================================
  // ログアウト
  // ========================================

  function handleLogout() {
    if (loading || authenticating) {
      return
    }

    googleLogout()

    setSession(null)
    setHealth(null)
    setData(null)
    setError('')
    setLastUpdated('')
  }


  // ========================================
  // 表示
  // ========================================

  const busy = loading || authenticating

  return (
    <main
      style={{
        width: '100%',
        maxWidth: 540,
        margin: '0 auto',
        padding: 20,
        boxSizing: 'border-box',
        textAlign: 'left',
      }}
    >

      <p
        style={{
          fontSize: 12,
          opacity: 0.65,
          letterSpacing: 2,
        }}
      >
        MAHJONG MANAGER
      </p>

      <h1 style={{ fontSize: 26 }}>
        Google Sheets 接続テスト
      </h1>

      <p style={{ opacity: 0.7 }}>
        麻雀管理アプリ_API
      </p>


      {/* 環境変数チェック */}

      {configErrors.length > 0 && (
        <section
          style={{
            border: '1px solid #ef4444',
            borderRadius: 12,
            padding: 16,
            marginBottom: 16,
          }}
        >
          <strong>設定エラー</strong>

          {configErrors.map(message => (
            <p key={message}>
              {message}
            </p>
          ))}
        </section>
      )}


      {/* Google認証 */}

      <section
        style={{
          border: '1px solid #8885',
          borderRadius: 12,
          padding: 16,
          marginBottom: 16,
        }}
      >
        <h2 style={{ fontSize: 18 }}>
          Google認証
        </h2>

        <p>
          状態：
          {session ? '認証済み' : '未認証'}
        </p>

        {!session ? (
          <button
            onClick={handleLogin}
            disabled={
              busy ||
              configErrors.length > 0
            }
            style={{ width: '100%' }}
          >
            Googleアカウントでログイン
          </button>
        ) : (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <button
              onClick={() => loadData(session)}
              disabled={busy}
            >
              データ再取得
            </button>

            <button
              onClick={handleLogout}
              disabled={busy}
            >
              ログアウト
            </button>
          </div>
        )}
      </section>


      {/* 通信状態 */}

      {authenticating && (
        <p>Google認証中...</p>
      )}

      {loading && (
        <p>Google Sheetsと通信中...</p>
      )}

      {error && (
        <section
          role="alert"
          style={{
            border: '1px solid #ef4444',
            borderRadius: 12,
            padding: 16,
            marginBottom: 16,
            whiteSpace: 'pre-wrap',
          }}
        >
          <strong
            style={{ color: '#ef4444' }}
          >
            エラー
          </strong>

          <p>{error}</p>
        </section>
      )}


      {/* API接続結果 */}

      {health && (
        <section
          style={{
            border: '1px solid #8885',
            borderRadius: 12,
            padding: 16,
            marginBottom: 16,
          }}
        >
          <h2 style={{ fontSize: 18 }}>
            API接続情報
          </h2>

          <p>
            接続状態：
            {health.success ? '正常' : '異常'}
          </p>

          <p>
            データベース：{health.database}
          </p>

          <p>
            APIバージョン：{health.version}
          </p>

          <p>
            タイムゾーン：{health.timezone}
          </p>

          <p>
            シート数：{health.sheetCount}
          </p>

          <p>
            メンバー数：{health.memberCount}
          </p>
        </section>
      )}


      {/* 初期データ */}

      {data && (
        <>

          <h2
            style={{
              color: '#16a34a',
              fontSize: 22,
            }}
          >
            ✓ 接続成功
          </h2>

          <p style={{ fontSize: 12 }}>
            最終取得：{lastUpdated}
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                'repeat(2, minmax(0, 1fr))',
              gap: 10,
              marginBottom: 20,
            }}
          >
            {[
              {
                label: 'メンバー',
                value: `${data.members.length}名`,
              },
              {
                label: 'ルール',
                value: `${data.rules.length}種類`,
              },
              {
                label: '半荘履歴',
                value:
                  `${data.database.matches.length}件`,
              },
              {
                label: 'チップ精算',
                value:
                  `${data.database.chips.length}件`,
              },
            ].map(item => (
              <div
                key={item.label}
                style={{
                  border: '1px solid #8885',
                  borderRadius: 12,
                  padding: 16,
                }}
              >
                <div
                  style={{
                    fontSize: 12,
                    opacity: 0.7,
                  }}
                >
                  {item.label}
                </div>

                <strong
                  style={{ fontSize: 24 }}
                >
                  {item.value}
                </strong>
              </div>
            ))}
          </div>


          {/* メンバー一覧 */}

          <section
            style={{
              border: '1px solid #8885',
              borderRadius: 12,
              padding: 16,
              marginBottom: 16,
            }}
          >
            <h2 style={{ fontSize: 18 }}>
              メンバー一覧
            </h2>

            {data.members.map(member => (
              <div
                key={member.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 0',
                  borderBottom: '1px solid #8883',
                }}
              >
                <span>{member.name}</span>

                <span
                  style={{
                    fontSize: 12,
                    opacity: 0.7,
                  }}
                >
                  {member.id}
                  {' / '}
                  {member.active
                    ? '有効'
                    : '無効'}
                </span>
              </div>
            ))}
          </section>


          {/* ルール一覧 */}

          <section
            style={{
              border: '1px solid #8885',
              borderRadius: 12,
              padding: 16,
              marginBottom: 16,
            }}
          >
            <h2 style={{ fontSize: 18 }}>
              ルール設定
            </h2>

            {data.rules.map(rule => (
              <div key={rule.mode}>
                <h3>
                  {rule.mode}人麻雀
                </h3>

                <p>
                  持ち点：
                  {rule.startingScore.toLocaleString()}
                </p>

                <p>
                  返し点：
                  {rule.returnScore.toLocaleString()}
                </p>

                <p>
                  順位点：
                  {rule.rankPoints.join(' / ')}
                </p>
              </div>
            ))}
          </section>


          {/* 生データ */}

          <details
            style={{
              border: '1px solid #8885',
              borderRadius: 12,
              padding: 16,
            }}
          >
            <summary>
              取得したJSONデータを表示
            </summary>

            <pre
              style={{
                fontSize: 12,
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
              }}
            >
              {JSON.stringify(
                { health, data },
                null,
                2,
              )}
            </pre>
          </details>

        </>
      )}

    </main>
  )
}
