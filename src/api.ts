
const CLIENT_ID = String(
  import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '',
).trim()

const DEPLOYMENT_ID = String(
  import.meta.env.VITE_GAS_DEPLOYMENT_ID ?? '',
).trim()

export const GOOGLE_CLIENT_ID = CLIENT_ID

export const REQUIRED_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/userinfo.email',
] as const

export const GOOGLE_SCOPES =
  REQUIRED_SCOPES.join(' ')

const API_URL =
  `https://script.googleapis.com/v1/scripts/${DEPLOYMENT_ID}:run`


// ========================================
// 型定義
// ========================================

export type ApiAction =
  | 'health'
  | 'members'
  | 'rules'
  | 'settings'
  | 'all'
  | 'bootstrap'
  | 'setParticipants'
  | 'registerMatch'
  | 'updateMatch'
  | 'deleteMatch'
  | 'registerChip'
  | 'updateChip'
  | 'deleteChip'

export type Member = {
  id: string
  name: string
  active: boolean
}

export type Rule = {
  mode: 3 | 4
  startingScore: number
  returnScore: number
  rankPoints: number[]
}

export type MatchPlayer = {
  name: string
  score: number
  rank: number
  point: number
}

export type Match = {
  id: string
  date: string
  number: number
  mode: 3 | 4
  rate: 'ピン' | 'テンゴ'
  whiteAll: boolean
  players: MatchPlayer[]
}

export type ChipType = 100 | 200 | 500

export type ChipPlayer = {
  name: string
  count: number
  point: number
}

export type ChipRecord = {
  id: string
  date: string
  type: ChipType
  players: ChipPlayer[]
}

export type PastIncome = {
  id: string
  date: string
  name: string
  point: number
  type: string
}

export type Database = {
  pastIncome?: PastIncome[]
  participants: Record<string, string[]>
  matches: Match[]
  chips: ChipRecord[]
}

export type BootstrapData = {
  members: Member[]
  rules: Rule[]
  settings: Record<
    string,
    string | number | boolean
  >
  database: Database
}

export type HealthData = {
  success: boolean
  app: string
  version: string
  database: string
  timezone: string
  sheetCount: number
  missingSheets: string[]
  memberCount: number
  timestamp: string
}

export type AuthSession = {
  accessToken: string
  expiresAt: number
}

type ApiResult<T> = {
  success: boolean
  action: string
  data: T
  error?: string
}

type ExecutionResponse<T> = {
  done?: boolean

  error?: {
    code?: number
    message?: string
    status?: string
    details?: {
      errorMessage?: string
      errorType?: string
    }[]
  }

  response?: {
    result?: ApiResult<T>
  }
}


// ========================================
// エラー定義
// ========================================

export class ApiError extends Error {
  status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}


// ========================================
// 環境変数チェック
// ========================================

export function validateConfig(): string[] {
  const errors: string[] = []

  if (
    !CLIENT_ID ||
    !CLIENT_ID.endsWith('.apps.googleusercontent.com')
  ) {
    errors.push(
      'OAuthクライアントIDを確認してください',
    )
  }

  if (!DEPLOYMENT_ID) {
    errors.push(
      'GASデプロイIDが設定されていません',
    )
  }

  return errors
}


// ========================================
// 認証有効期限チェック
// ========================================

export function isSessionValid(
  session: AuthSession | null,
): boolean {
  if (!session) {
    return false
  }

  return (
    Boolean(session.accessToken) &&
    session.expiresAt > Date.now() + 360_000
  )
}


// ========================================
// 共通API通信
// ========================================

export async function callAPI<T>(
  session: AuthSession,
  action: ApiAction,
  payload: unknown = {},
): Promise<T> {

  const configErrors = validateConfig()

  if (configErrors.length > 0) {
    throw new ApiError(
      configErrors.join('\n'),
    )
  }

  if (!isSessionValid(session)) {
    throw new ApiError(
      '認証の有効期限が近づいています。再ログインしてください',
      401,
    )
  }

  let response: Response

  try {
    response = await fetch(API_URL, {
      method: 'POST',

      headers: {
        Authorization:
          `Bearer ${session.accessToken}`,

        'Content-Type':
          'application/json',
      },

      cache: 'no-store',

      body: JSON.stringify({
        function: 'executeAPI',
        parameters: [action, payload],
        devMode: false,
      }),
    })
  } catch {
    throw new ApiError(
      'APIに接続できませんでした。ネットワークやブラウザの通信制限を確認してください',
    )
  }

  let result: ExecutionResponse<T>

  try {
    result = await response.json()
  } catch {
    throw new ApiError(
      `APIの応答を解析できませんでした: HTTP ${response.status}`,
      response.status,
    )
  }

  if (response.status === 401) {
    throw new ApiError(
      'Google認証の有効期限が切れました。再ログインしてください',
      401,
    )
  }

  if (!response.ok || result.error) {
    const detail = result.error?.details
      ?.map(item => item.errorMessage)
      .filter(Boolean)
      .join('\n')

    const message =
      detail ||
      result.error?.message ||
      `API通信エラー: HTTP ${response.status}`

    throw new ApiError(
      message,
      response.status,
    )
  }

  if (result.done === false) {
    throw new ApiError(
      'APIの実行が完了していません',
    )
  }

  const output = result.response?.result

  if (!output || !output.success) {
    throw new ApiError(
      output?.error ||
      'API処理に失敗しました',
    )
  }

  if (output.action !== action) {
    throw new ApiError(
      'APIの応答内容が一致しません',
    )
  }

  return output.data
}


// ========================================
// 読み取りAPI
// ========================================

export function getHealth(
  session: AuthSession,
) {
  return callAPI<HealthData>(
    session,
    'health',
  )
}

export function getBootstrap(
  session: AuthSession,
) {
  return callAPI<BootstrapData>(
    session,
    'bootstrap',
  )
}

export function getDatabase(
  session: AuthSession,
) {
  return callAPI<Database>(
    session,
    'all',
  )
}
