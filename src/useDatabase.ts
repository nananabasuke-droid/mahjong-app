
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  ApiError,
  callAPI,
  getBootstrap,
} from './api'

import type {
  ApiAction,
  AuthSession,
  BootstrapData,
} from './api'


type WriteAction = Extract<
  ApiAction,
  | 'setParticipants'
  | 'registerMatch'
  | 'updateMatch'
  | 'deleteMatch'
  | 'registerChip'
  | 'updateChip'
  | 'deleteChip'
>


function errorMessage(
  error: unknown,
): string {
  return error instanceof Error
    ? error.message
    : '不明な通信エラーが発生しました'
}


export function useDatabase(
  session: AuthSession,
) {

  const [data, setData] =
    useState<BootstrapData | null>(null)

  const [busy, setBusy] =
    useState(false)

  const [error, setError] =
    useState('')

  const [message, setMessage] =
    useState('')

  const [lastUpdated, setLastUpdated] =
    useState('')

  const [needsRefresh, setNeedsRefresh] =
    useState(false)

  const [authExpired, setAuthExpired] =
    useState(false)

  const busyRef = useRef(false)

  const mountedRef = useRef(true)


  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
    }
  }, [])


  const refresh = useCallback(async () => {

    if (busyRef.current) {
      return false
    }

    busyRef.current = true

    setBusy(true)
    setError('')
    setMessage('')

    try {

      const result =
        await getBootstrap(session)

      if (mountedRef.current) {
        setData(result)
        setNeedsRefresh(false)

        setLastUpdated(
          new Date().toLocaleString('ja-JP'),
        )
      }

      return true

    } catch (err) {

      if (mountedRef.current) {

        setError(errorMessage(err))

        if (
          err instanceof ApiError &&
          err.status === 401
        ) {
          setAuthExpired(true)
        }
      }

      return false

    } finally {

      busyRef.current = false

      if (mountedRef.current) {
        setBusy(false)
      }
    }

  }, [session])


  useEffect(() => {
    void refresh()
  }, [refresh])


  async function write(
    action: WriteAction,
    payload: unknown,
    successMessage: string,
  ): Promise<boolean> {

    if (
      busyRef.current ||
      needsRefresh
    ) {
      return false
    }

    busyRef.current = true

    setBusy(true)
    setError('')
    setMessage('')

    let committed = false

    try {

      await callAPI<unknown>(
        session,
        action,
        payload,
      )

      committed = true

      const result =
        await getBootstrap(session)

      if (mountedRef.current) {

        setData(result)
        setNeedsRefresh(false)
        setMessage(successMessage)

        setLastUpdated(
          new Date().toLocaleString('ja-JP'),
        )
      }

      return true

    } catch (err) {

      if (mountedRef.current) {

        setNeedsRefresh(true)

        if (committed) {
          setError(
            '保存は完了しましたが、最新データの取得に失敗しました。データ再取得を実行してください。\n' +
            errorMessage(err),
          )
        } else {
          setError(
            '操作結果を確認できませんでした。重複登録を防ぐため、再登録する前にデータ再取得を実行してください。\n' +
            errorMessage(err),
          )
        }

        if (
          err instanceof ApiError &&
          err.status === 401
        ) {
          setAuthExpired(true)
        }
      }

      return committed

    } finally {

      busyRef.current = false

      if (mountedRef.current) {
        setBusy(false)
      }
    }
  }


  return {
    data,
    busy,
    error,
    message,
    lastUpdated,
    needsRefresh,
    authExpired,
    refresh,
    write,
  }
}
