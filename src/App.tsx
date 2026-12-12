import { lazy, Suspense } from 'react'
const Statistics = lazy(() => import('./StatisticsPage'))

import {
  useEffect,
  useState,
} from 'react'

import type {
  AuthSession,
  BootstrapData,
  Match,
  ChipRecord,
  ChipType,
} from './api'

import { useAuth } from './useAuth'
import { useDatabase } from './useDatabase'

import {
  today,
  shiftDate,
  formatPoint,
  pointClass,
  calculatePreview,
  getDailySummary,
} from './calculations'

import './App.css'


type Page =
  | 'home'
  | 'match'
  | 'chip'
  | 'history'
  | 'members'
  | 'statistics'

type Rate = 'ピン' | 'テンゴ'

type Mode = 3 | 4


const TABS: {
  page: Page
  icon: string
  label: string
}[] = [
  { page: 'home', icon: '🏠', label: 'ホーム' },
  { page: 'match', icon: '🀄', label: '半荘' },
  { page: 'chip', icon: '🪙', label: 'チップ' },
  { page: 'history', icon: '📋', label: '履歴' },
  { page: 'members', icon: '👥', label: '参加者' },
  { page: 'statistics', icon: '📊', label: '成績' },
]


// ========================================
// 共通ポイント表示
// ========================================

function Point({
  value,
}: {
  value: number
}) {
  return (
    <span className={pointClass(value)}>
      {formatPoint(value)}
    </span>
  )
}


// ========================================
// ログイン画面
// ========================================

export default function App() {

  const auth = useAuth()

  if (!auth.session) {
    return (
      <main className="login-screen">

        <div className="login-card">

          <div className="brand">
            MAHJONG MANAGER
          </div>

          <div className="login-symbol">
            麻雀
          </div>

          <h1>麻雀管理</h1>

          <p className="muted">
            対戦成績とチップ精算をGoogle Sheetsで管理します。</p>

          {auth.error && (
            <div className="notice error">
              {auth.error}
            </div>
          )}

          <button
            className="primary full"
            disabled={auth.authenticating}
            onClick={auth.login}
          >
            {auth.authenticating
              ? 'Google認証中...'
              : 'Googleアカウントでログイン'}
          </button>

          <p className="small muted">
            許可されたGoogleアカウントのみ
            利用できます。</p>

        </div>

      </main>
    )
  }

  return (
    <CloudApp
      key={auth.session.accessToken}
      session={auth.session}
      onLogout={auth.logout}
      onExpired={auth.invalidateSession}
    />
  )
}


// ========================================
// クラウド接続

function CloudApp({
  session,
  onLogout,
  onExpired,
}: {
  session: AuthSession
  onLogout: () => void
  onExpired: () => void
}) {

  const cloud = useDatabase(session)

  useEffect(() => {

    if (cloud.authExpired) {
      onExpired()
    }

  }, [cloud.authExpired, onExpired])


  if (!cloud.data) {
    return (
      <main className="login-screen">

        <div className="login-card">

          <h2>麻雀管理</h2>

          {cloud.busy && (
            <p>データを取得しています...</p>
          )}

          {cloud.error && (
            <div className="notice error">
              {cloud.error}
            </div>
          )}

          <button
            className="primary full"
            disabled={cloud.busy}
            onClick={() => void cloud.refresh()}
          >
            データ再取得</button>

          <button
            className="full"
            disabled={cloud.busy}
            onClick={onLogout}
          >
            ログアウト</button>

        </div>

      </main>
    )
  }

  return (
    <Manager
      data={cloud.data}
      cloud={cloud}
      onLogout={onLogout}
    />
  )
}


// ========================================
// メイン画面

function Manager({
  data,
  cloud,
  onLogout,
}: {
  data: BootstrapData
  cloud: ReturnType<typeof useDatabase>
  onLogout: () => void
}) {

  const db = data.database

  const [page, setPage] =
    useState<Page>('home')

  const [date, setDate] =
    useState(today)

  const [mode, setMode] =
    useState<Mode>(3)

  const [rate, setRate] =
    useState<Rate>('ピン')

  const [whiteAll, setWhiteAll] =
    useState(false)

  const [names, setNames] =
    useState<string[]>(['', '', '', ''])

  const [scores, setScores] =
    useState<string[]>(['', '', '', ''])

  const [editingMatch, setEditingMatch] =
    useState<Match | null>(null)

  const [editingChip, setEditingChip] =
    useState<ChipRecord | null>(null)

  const [chipType, setChipType] =
    useState<ChipType>(100)

  const [chipCounts, setChipCounts] =
    useState<Record<string, string>>({})

  const [memberDraft, setMemberDraft] =
    useState<string[]>([])

  const [localError, setLocalError] =
    useState('')

  const [draftDirty, setDraftDirty] =
    useState(false)

  const [requestId, setRequestId] =
    useState('')


  // ========================================
  // 集計データ
  // ========================================

  const participants =
    db.participants[date] ?? []

  const dailyMatches = db.matches
    .filter(match => match.date === date)
    .sort((a, b) => a.number - b.number)

  const dailyChips = db.chips.filter(
    chip => chip.date === date,
  )

  const summary =
    getDailySummary(db, date)

  const activeMembers =
    data.members.filter(member => member.active)

  const scoreUnit =
    Number(data.settings.score_unit ?? 1000)

  const tengoMultiplier =
    Number(data.settings.tengo_multiplier ?? 0.5)

  const rule =
    data.rules.find(item => item.mode === mode)

  const activeNames =
    names.slice(0, mode)

  const activeScores =
    scores.slice(0, mode)

  const preview = rule
    ? calculatePreview(
        activeNames,
        activeScores,
        rule,
        rate,
        scoreUnit,
        tengoMultiplier,
      )
    : null

  const expectedScore = rule
    ? rule.startingScore * mode / scoreUnit
    : 0

  const totalScore = activeScores.reduce(
    (sum, value) =>
      sum + (Number(value) || 0),
    0,
  )

  const matchOptions = Array.from(
    new Set(
      editingMatch
        ? [
            ...participants,
            ...activeMembers.map(m => m.name),
            ...editingMatch.players.map(p => p.name),
          ]
        : participants,
    ),
  )

  const chipNames = editingChip
    ? Array.from(
        new Set([
          ...editingChip.players.map(p => p.name),
          ...participants,
        ]),
      )
    : participants

  const chipMultiplier = Number(
    data.settings[`chip_${chipType}`],
  )

  const chipPlayers = chipNames.map(name => ({
    name,
    count: Number(chipCounts[name] ?? 0),
  }))

  const chipTotal = chipPlayers.reduce(
    (sum, player) => sum + player.count,
    0,
  )

  const canSave =
    !cloud.busy && !cloud.needsRefresh

  const canRegisterMatch =
    canSave &&
    preview !== null &&
    activeNames.every(
      name => matchOptions.includes(name),
    )

  const canRegisterChip =
    canSave &&
    chipPlayers.length >= 2 &&
    Number.isFinite(chipMultiplier) &&
    chipPlayers.every(
      player => Number.isSafeInteger(player.count),
    ) &&
    chipTotal === 0 &&
    chipPlayers.some(
      player => player.count !== 0,
    )


  // ========================================
  // 画面遷移
  // ========================================

  function confirmDiscard(): boolean {
    return !draftDirty || window.confirm(
      '入力中の内容を破棄しますか？',
    )
  }


  function resetMatch(
    selectedDate: string,
  ) {

    const dayMembers =
      db.participants[selectedDate] ?? []

    const previous = db.matches
      .filter(match => match.date === selectedDate)
      .sort((a, b) => b.number - a.number)[0]

    const nextMode: Mode =
      dayMembers.length < 4
        ? 3
        : previous?.mode ?? 4

    const orderedNames = Array.from(
      new Set([
        ...(previous?.players.map(
          player => player.name,
        ).filter(
          name => dayMembers.includes(name),
        ) ?? []),
        ...dayMembers,
      ]),
    )

    setMode(nextMode)

    setRate(
      previous?.rate === 'テンゴ'
        ? 'テンゴ'
        : 'ピン',
    )

    setWhiteAll(false)

    setNames(
      Array.from(
        { length: 4 },
        (_, index) => orderedNames[index] ?? '',
      ),
    )

    setScores(['', '', '', ''])

    setEditingMatch(null)

    setRequestId(crypto.randomUUID())
  }


  function resetChip() {
    setEditingChip(null)
    setChipCounts({})
    setChipType(100)
    setRequestId(crypto.randomUUID())
  }


  function navigate(next: Page) {

    if (
      cloud.busy ||
      next === page ||
      !confirmDiscard()
    ) {
      return
    }

    setLocalError('')
    setDraftDirty(false)

    if (next === 'match') {
      resetMatch(date)
    }

    if (next === 'chip') {
      resetChip()
    }

    if (next === 'members') {
      setMemberDraft([...participants])
    }

    setPage(next)
  }


  function changeDate(next: string) {

    if (
      !next ||
      cloud.busy ||
      !confirmDiscard()
    ) {
      return
    }

    setDate(next)
    setPage('home')
    setDraftDirty(false)
    setLocalError('')
    setEditingMatch(null)
    setEditingChip(null)
  }


  function changeMode(next: Mode) {
    setMode(next)
    setDraftDirty(true)
  }


  function updateName(
    index: number,
    value: string,
  ) {
    setNames(old =>
      old.map((name, i) =>
        i === index ? value : name,
      ),
    )

    setDraftDirty(true)
  }


  function updateScore(
    index: number,
    value: string,
  ) {
    setScores(old =>
      old.map((score, i) =>
        i === index ? value : score,
      ),
    )

    setDraftDirty(true)
  }


  // ========================================
  // 参加者管理

  function toggleMember(name: string) {

    setMemberDraft(old =>
      old.includes(name)
        ? old.filter(item => item !== name)
        : [...old, name],
    )

    setDraftDirty(true)
  }


  async function saveMembers() {

    if (!canSave) {
      return
    }

    const removed = participants.filter(
      name => !memberDraft.includes(name),
    )

    const hasHistory = removed.some(name =>
      dailyMatches.some(match =>
        match.players.some(
          player => player.name === name,
        ),
      ) ||
      dailyChips.some(chip =>
        chip.players.some(
          player => player.name === name,
        ),
      ),
    )

    if (
      hasHistory &&
      !window.confirm(
        '対戦履歴のある参加者を解除しますか？過去の履歴は保持されます。',
      )
    ) {
      return
    }

    const success = await cloud.write(
      'setParticipants',
      {
        date,
        names: memberDraft,
      },
      '参加者を保存しました',
    )

    if (success) {
      setDraftDirty(false)
      setPage('home')
    }
  }


  // ========================================
  // 半荘登録・編集

  async function saveMatch() {

    if (!canRegisterMatch || !preview) {
      return
    }

    setLocalError('')

    const payload = {
      id: editingMatch?.id || requestId,
      date,
      mode,
      rate,
      whiteAll,
      players: preview.map(player => ({
        name: player.name,
        score: player.score,
      })),
    }

    const success = await cloud.write(
      editingMatch
        ? 'updateMatch'
        : 'registerMatch',
      payload,
      editingMatch
        ? '半荘を更新しました'
        : '半荘を登録しました',
    )

    if (success) {
      setDraftDirty(false)
      setEditingMatch(null)
      setPage('home')
    }
  }


  function editMatch(match: Match) {

    if (
      cloud.busy ||
      !confirmDiscard()
    ) {
      return
    }

    setDate(match.date)
    setMode(match.mode)
    setRate(match.rate)
    setWhiteAll(match.whiteAll)

    setNames(
      Array.from(
        { length: 4 },
        (_, index) =>
          match.players[index]?.name ?? '',
      ),
    )

    setScores(
      Array.from(
        { length: 4 },
        (_, index) =>
          match.players[index]
            ? String(match.players[index].score)
            : '',
      ),
    )

    setEditingMatch(match)
    setDraftDirty(false)
    setLocalError('')
    setPage('match')
  }


  async function deleteMatch(match: Match) {

    if (
      !canSave ||
      !window.confirm(
        `第${match.number}半荘を削除しますか？`,
      )
    ) {
      return
    }

    await cloud.write(
      'deleteMatch',
      { id: match.id },
      '半荘を削除しました',
    )
  }


  // ========================================
  // チップ精算

  function updateChipCount(
    name: string,
    value: string,
  ) {

    if (!/^-?\d*$/.test(value)) {
      return
    }

    setChipCounts(old => ({
      ...old,
      [name]: value,
    }))

    setDraftDirty(true)
  }


  function stepChip(
    name: string,
    step: number,
  ) {

    const value =
      Number(chipCounts[name] ?? 0)

    updateChipCount(
      name,
      String(
        (Number.isFinite(value) ? value : 0)
        + step,
      ),
    )
  }


  async function saveChip() {

    if (!canRegisterChip) {
      return
    }

    const success = await cloud.write(
      editingChip
        ? 'updateChip'
        : 'registerChip',
      {
        id: editingChip?.id || requestId,
        date,
        type: chipType,
        players: chipPlayers,
      },
      editingChip
        ? 'チップ精算を更新しました'
        : 'チップ精算を登録しました',
    )

    if (success) {
      setDraftDirty(false)
      setEditingChip(null)
      setPage('home')
    }
  }


  function editChip(chip: ChipRecord) {

    if (
      cloud.busy ||
      !confirmDiscard()
    ) {
      return
    }

    setDate(chip.date)
    setChipType(chip.type)

    setChipCounts(
      Object.fromEntries(
        chip.players.map(player => [
          player.name,
          String(player.count),
        ]),
      ),
    )

    setEditingChip(chip)
    setDraftDirty(false)
    setLocalError('')
    setPage('chip')
  }


  async function deleteChip(chip: ChipRecord) {

    if (
      !canSave ||
      !window.confirm(
        'このチップ精算を削除しますか？',
      )
    ) {
      return
    }

    await cloud.write(
      'deleteChip',
      { id: chip.id },
      'チップ精算を削除しました',
    )
  }


  // ========================================
  // 再取得・ログアウト

  async function refreshData() {

    if (
      cloud.busy ||
      !confirmDiscard()
    ) {
      return
    }

    const success = await cloud.refresh()

    if (success) {
      setDraftDirty(false)
      setPage('home')
      setLocalError('')
      setEditingMatch(null)
      setEditingChip(null)
    }
  }


  function logout() {

    if (
      !cloud.busy &&
      confirmDiscard()
    ) {
      onLogout()
    }
  }


  // ========================================
  // 画面表示
  // ========================================

  return (
    <div className="app-shell">

      <header className="app-header">

        <div className="header-top">

          <div>
            <div className="brand">
              MAHJONG MANAGER
            </div>

            <h1>麻雀管理</h1>
          </div>

          <div className="connection-status">
            <span className={
              cloud.needsRefresh
                ? 'status-dot warning-dot'
                : 'status-dot'
            } />

            {cloud.busy
              ? '通信中'
              : cloud.needsRefresh
                ? '再取得が必要'
                : '接続済み'}
          </div>

        </div>

        <div className="toolbar">

          <button
            disabled={cloud.busy}
            onClick={() => void refreshData()}
          >
            ↻ データ再取得</button>

          <button
            disabled={cloud.busy}
            onClick={logout}
          >
            ログアウト</button>

        </div>

        <div className="date-control">

          <button
            aria-label="前の日"
            disabled={cloud.busy}
            onClick={() =>
              changeDate(shiftDate(date, -1))
            }
          >
            ◀
          </button>

          <input
            type="date"
            value={date}
            disabled={cloud.busy}
            onChange={event =>
              changeDate(event.target.value)
            }
          />

          <button
            aria-label="次の日"
            disabled={cloud.busy}
            onClick={() =>
              changeDate(shiftDate(date, 1))
            }
          >
            ▶
          </button>

          <button
            disabled={cloud.busy}
            onClick={() => changeDate(today())}
          >
            今日</button>

        </div>

      </header>


      <main className="page-content">

        {cloud.busy && (
          <div className="notice info">
            Google Sheetsと通信中...
          </div>
        )}

        {(cloud.error || localError) && (
          <div
            className="notice error"
            role="alert"
          >
            {cloud.error || localError}
          </div>
        )}

        {cloud.message && !cloud.error && (
          <div
            className="notice success"
            role="status"
          >
            {cloud.message}
          </div>
        )}

        {cloud.needsRefresh && (
          <div className="notice warning">
            最新データを再取得するまで
            登録・編集・削除はできません。</div>
        )}


        {/* =================================
            ホーム
        ================================= */}

        {page === 'home' && (
          <>

            <div className="metrics">

              <div className="metric">
                <span>参加者</span>
                <strong>
                  {participants.length}
                  <small>名</small>
                </strong>
              </div>

              <div className="metric">
                <span>半荘</span>
                <strong>
                  {dailyMatches.length}
                  <small>回</small>
                </strong>
              </div>

              <div className="metric">
                <span>チップ精算</span>
                <strong>
                  {dailyChips.length}
                  <small>回</small>
                </strong>
              </div>

            </div>


            <section className="panel">

              <h2>当日の成績</h2>

              {summary.length === 0 ? (
                <p className="empty">
                  参加者や登録データがありません。</p>
              ) : (

                <div className="table-scroll">

                  <table>

                    <thead>
                      <tr>
                        <th>名前</th>
                        <th>半荘</th>
                        <th>チップ</th>
                        <th>過去収支</th>
                        <th>合計</th>
                      </tr>
                    </thead>

                    <tbody>

                      {summary.map(player => (
                        <tr key={player.name}>

                          <td>{player.name}</td>

                          <td>
                            <Point
                              value={player.matchPoint}
                            />
                          </td>

                          <td>
                            <Point
                              value={player.chipPoint}
                            />
                          </td>

                          <td><Point value={player.pastPoint} /></td>
                          <td className="total-point">
                            <Point value={player.total}/>
                          </td>

                        </tr>
                      ))}

                    </tbody>

                  </table>

                </div>
              )}

            </section>


            <section className="panel">

              <h2>参加者</h2>

              <div className="member-tags">

                {participants.map(name => (
                  <span
                    className="member-tag"
                    key={name}
                  >
                    {name}
                  </span>
                ))}

                {participants.length === 0 && (
                  <span className="muted">
                    未登録</span>
                )}

              </div>

              <button
                className="full"
                onClick={() => navigate('members')}
                disabled={cloud.busy}
              >
                参加者を設定
              </button>

            </section>


            <button
              className="primary full large"
              disabled={
                cloud.busy ||
                participants.length < 3
              }
              onClick={() => navigate('match')}
            >
              ＋ 半荘を登録
            </button>

            <button
              className="full large"
              disabled={
                cloud.busy ||
                participants.length < 2
              }
              onClick={() => navigate('chip')}
            >
              ＋ チップ精算</button>

            {participants.length < 3 && (
              <p className="small muted">
                半荘登録には3名以上の参加者が必要です。</p>
            )}

          </>
        )}


        {/* =================================
            半荘入力 ================================= */}

        {page === 'match' && (
          <>

            <section className="panel">

              <h2>
                {editingMatch
                  ? `第${editingMatch.number}半荘を編集`
                  : '新規半荘'}
              </h2>

              <label className="field-label">
                人数
              </label>

              <div className="segments">

                {([3, 4] as const).map(value => (
                  <button
                    key={value}
                    disabled={cloud.busy}
                    className={
                      mode === value ? 'selected' : ''
                    }
                    onClick={() => changeMode(value)}
                  >
                    {value}人麻雀
                  </button>
                ))}

              </div>

              <label className="field-label">
                レート</label>

              <div className="segments">

                {(['ピン', 'テンゴ'] as const)
                  .map(value => (
                    <button
                      key={value}
                      disabled={cloud.busy}
                      className={
                        rate === value ? 'selected' : ''
                      }
                      onClick={() => {
                        setRate(value)
                        setDraftDirty(true)
                      }}
                    >
                      {value}
                    </button>
                  ))}

              </div>

              <label className="check-row">

                <input
                  type="checkbox"
                  checked={whiteAll}
                  disabled={cloud.busy}
                  onChange={event => {
                    setWhiteAll(event.target.checked)
                    setDraftDirty(true)
                  }}
                />

                白ALL

              </label>

            </section>


            <section className="panel">

              <h2>点数入力</h2>

              <p className="small muted">
                {scoreUnit}点単位で入力してください。</p>

              {Array.from(
                { length: mode },
                (_, index) => (

                  <div
                    className="score-entry"
                    key={index}
                  >

                    <div className="seat-label">
                      プレイヤー {index + 1}
                    </div>

                    <div className="score-fields">

                      <select
                        aria-label={
                          `プレイヤー${index + 1}`
                        }
                        value={names[index]}
                        disabled={cloud.busy}
                        onChange={event =>
                          updateName(
                            index,
                            event.target.value,
                          )
                        }
                      >

                        <option value="">
                          名前を選択</option>

                        {matchOptions.map(name => (
                          <option
                            key={name}
                            value={name}
                            disabled={
                              activeNames.some(
                                (item, i) =>
                                  i !== index &&
                                  item === name,
                              )
                            }
                          >
                            {name}
                          </option>
                        ))}

                      </select>

                      <input
                        aria-label={
                          `点数${index + 1}`
                        }
                        type="text"
                        inputMode="decimal"
                        placeholder="35"
                        value={scores[index]}
                        disabled={cloud.busy}
                        onChange={event =>
                          updateScore(
                            index,
                            event.target.value,
                          )
                        }
                      />

                    </div>

                    {preview && (
                      <div className="score-result">
                        <span>
                          {preview[index].rank}位</span>

                        <Point
                          value={preview[index].point}
                        />
                      </div>
                    )}

                  </div>
                ),
              )}

              <div className="balance-row">

                <span>合計素点</span>

                <strong className={
                  Math.abs(
                    totalScore - expectedScore,
                  ) < 0.000001
                    ? 'positive'
                    : 'negative'
                }>
                  {Number(totalScore.toFixed(3))}
                  {' / '}
                  {expectedScore}
                </strong>

              </div>

              {!preview && (
                <p className="small muted">
                  名前の重複や点数入力、合計素点を確認してください。</p>
              )}

            </section>


            {preview && (
              <section className="panel">

                <h2>ポイント確認</h2>

                {preview.map(player => (
                  <div
                    className="result-row"
                    key={player.name}
                  >
                    <span>
                      {player.rank}位 {player.name}
                    </span>

                    <strong>
                      <Point value={player.point}/>
                    </strong>
                  </div>
                ))}

                <p className="small muted">
                  最終ポイントはGAS側で再計算します。</p>

              </section>
            )}


            <button
              className="primary full large"
              disabled={!canRegisterMatch}
              onClick={() => void saveMatch()}
            >
              {editingMatch
                ? '変更を保存'
                : '半荘を登録'}
            </button>

            <button
              className="full"
              disabled={cloud.busy}
              onClick={() => navigate('home')}
            >
              キャンセル
            </button>

          </>
        )}


        {/* =================================
            チップ精算 ================================= */}

        {page === 'chip' && (
          <>

            <section className="panel">

              <h2>
                {editingChip
                  ? 'チップ精算を編集'
                  : 'チップ精算'}
              </h2>

              <label className="field-label">
                チップの種類</label>

              <div className="segments">

                {([100, 200, 500] as const)
                  .map(value => (

                    <button
                      key={value}
                      disabled={cloud.busy}
                      className={
                        chipType === value
                          ? 'selected'
                          : ''
                      }
                      onClick={() => {
                        setChipType(value)
                        setDraftDirty(true)
                      }}
                    >
                      {value}
                    </button>

                  ))}

              </div>

              <p className="small muted">
                1枚 = {chipMultiplier}ポイント</p>

            </section>


            <section className="panel">

              <h2>チップ枚数</h2>

              <p className="small muted">
                受取はプラス、支払はマイナスで入力してください。</p>

              {chipPlayers.map(player => (

                <div
                  className="chip-entry"
                  key={player.name}
                >

                  <div className="chip-name">

                    <strong>{player.name}</strong>

                    <Point value={
                      Number.isFinite(player.count)
                        ? player.count * chipMultiplier
                        : 0
                    }/>

                  </div>

                  <div className="stepper">

                    <button
                      disabled={cloud.busy}
                      aria-label={
                        `${player.name}の枚数を減らす`
                      }
                      onClick={() =>
                        stepChip(player.name, -1)
                      }
                    >
                      −</button>

                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label={
                        `${player.name}のチップ枚数`
                      }
                      value={
                        chipCounts[player.name] ?? '0'
                      }
                      disabled={cloud.busy}
                      onChange={event =>
                        updateChipCount(
                          player.name,
                          event.target.value,
                        )
                      }
                    />

                    <button
                      disabled={cloud.busy}
                      aria-label={
                        `${player.name}の枚数を増やす`
                      }
                      onClick={() =>
                        stepChip(player.name, 1)
                      }
                    >
                      ＋</button>

                  </div>

                </div>
              ))}

              {chipPlayers.length === 0 && (
                <p className="empty">
                  参加者を登録してください。</p>
              )}

              <div className="balance-row">

                <span>合計枚数</span>

                <strong className={
                  chipTotal === 0
                    ? 'positive'
                    : 'negative'
                }>
                  {chipTotal}
                </strong>

              </div>

            </section>


            <button
              className="primary full large"
              disabled={!canRegisterChip}
              onClick={() => void saveChip()}
            >
              {editingChip
                ? '変更を保存'
                : '精算を登録'}
            </button>

            <button
              className="full"
              disabled={cloud.busy}
              onClick={() => navigate('home')}
            >
              キャンセル
            </button>

          </>
        )}


        {/* =================================
            履歴
        ================================= */}

        {page === 'history' && (
          <>

            <h2 className="section-heading">
              半荘履歴
            </h2>

            {dailyMatches.length === 0 && (
              <section className="panel empty">
                半荘履歴はありません。</section>
            )}

            {[...dailyMatches].reverse().map(
              match => (

                <section
                  className="panel history-card"
                  key={match.id}
                >

                  <div className="history-header">

                    <h3>第{match.number}半荘</h3>

                    <div className="tags">

                      <span className="tag">
                        {match.mode}人
                      </span>

                      <span className="tag">
                        {match.rate}
                      </span>

                      {match.whiteAll && (
                        <span className="tag">
                          白ALL
                        </span>
                      )}

                    </div>

                  </div>

                  <table>

                    <thead>
                      <tr>
                        <th>順位</th>
                        <th>名前</th>
                        <th>点数</th>
                        <th>ポイント</th>
                      </tr>
                    </thead>

                    <tbody>

                      {[...match.players]
                        .sort((a, b) => a.rank - b.rank)
                        .map(player => (

                          <tr key={player.name}>
                            <td>{player.rank}</td>
                            <td>{player.name}</td>
                            <td>{player.score}</td>
                            <td>
                              <Point value={player.point}/>
                            </td>
                          </tr>

                        ))}

                    </tbody>

                  </table>

                  <div className="history-actions">

                    <button
                      disabled={cloud.busy}
                      onClick={() => editMatch(match)}
                    >
                      編集</button>

                    <button
                      className="danger-button"
                      disabled={!canSave}
                      onClick={() =>
                        void deleteMatch(match)
                      }
                    >
                      削除
                    </button>

                  </div>

                </section>

              ),
            )}


            <h2 className="section-heading">
              チップ精算履歴
            </h2>

            {dailyChips.length === 0 && (
              <section className="panel empty">
                チップ精算履歴はありません。</section>
            )}

            {[...dailyChips].reverse().map(
              chip => (

                <section
                  className="panel history-card"
                  key={chip.id}
                >

                  <div className="history-header">

                    <h3>チップ精算</h3>

                    <span className="tag">
                      {chip.type}
                    </span>

                  </div>

                  <table>

                    <thead>
                      <tr>
                        <th>名前</th>
                        <th>枚数</th>
                        <th>ポイント</th>
                      </tr>
                    </thead>

                    <tbody>

                      {chip.players.map(player => (

                        <tr key={player.name}>
                          <td>{player.name}</td>
                          <td>
                            <Point value={player.count}/>
                          </td>
                          <td>
                            <Point value={player.point}/>
                          </td>
                        </tr>

                      ))}

                    </tbody>

                  </table>

                  <div className="history-actions">

                    <button
                      disabled={cloud.busy}
                      onClick={() => editChip(chip)}
                    >
                      編集</button>

                    <button
                      className="danger-button"
                      disabled={!canSave}
                      onClick={() =>
                        void deleteChip(chip)
                      }
                    >
                      削除
                    </button>

                  </div>

                </section>

              ),
            )}

          </>
        )}


        {/* =================================
            参加者管理 ================================= */}

        {page === 'members' && (
          <>

            <section className="panel">

              <h2>参加者管理</h2>

              <p className="muted small">
                選択した日付の参加者を登録します。</p>

              <div className="member-list">

                {data.members
                  .filter(member =>
                    member.active ||
                    memberDraft.includes(member.name),
                  )
                  .map(member => (

                    <label
                      className="member-row"
                      key={member.id}
                    >

                      <span>
                        {member.name}

                        {!member.active && (
                          <small>（無効）</small>
                        )}
                      </span>

                      <input
                        type="checkbox"
                        checked={
                          memberDraft.includes(
                            member.name,
                          )
                        }
                        disabled={
                          cloud.busy ||
                          !member.active
                        }
                        onChange={() =>
                          toggleMember(member.name)
                        }
                      />

                    </label>

                  ))}

              </div>

              <div className="balance-row">

                <span>選択人数</span>

                <strong>
                  {memberDraft.length}名</strong>

              </div>

            </section>

            <button
              className="primary full large"
              disabled={!canSave}
              onClick={() => void saveMembers()}
            >
              参加者を保存</button>

            <button
              className="full"
              disabled={cloud.busy}
              onClick={() => navigate('home')}
            >
              キャンセル
            </button>

          </>
        )}


        {page === 'statistics' && <Suspense fallback={<p>成績を読み込み中...</p>}><Statistics data={data} /></Suspense>}

        <footer className="data-footer">
          <span>Google Sheets保存</span>

          <span>
            最終取得日時：{cloud.lastUpdated || '未取得'}
          </span>
        </footer>

      </main>


      {/* =================================
          下部ナビゲーション
      ================================= */}

      <nav className="bottom-nav" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr))' }}>

        {TABS.map(tab => (

          <button
            key={tab.page}
            disabled={cloud.busy}
            aria-current={
              page === tab.page
                ? 'page'
                : undefined
            }
            className={
              page === tab.page
                ? 'nav-button active'
                : 'nav-button'
            }
            onClick={() => navigate(tab.page)}
          >

            <span className="nav-icon">
              {tab.icon}
            </span>

            <span>{tab.label}</span>

          </button>

        ))}

      </nav>

    </div>
  )
}
