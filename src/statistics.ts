
import type { BootstrapData } from './api'

export type PeriodType = 'all' | 'year' | 'month' | 'custom'

export type StatisticsFilter = {
  period: PeriodType
  year: string
  month: string
  from: string
  to: string
  mode: 'all' | '3' | '4'
  rate: 'all' | 'ピン' | 'テンゴ'
  whiteAll: 'all' | 'normal' | 'white'
}

export type MemberStatistics = {
  name: string
  games: number
  days: number
  chipCount: number
  matchPoint: number
  chipPoint: number
  pastPoint: number
  pastCount: number
  totalPoint: number
  averageRank: number | null
  averagePoint: number | null
  averageScore: number | null
  maxScore: number | null
  minScore: number | null
  maxPoint: number | null
  minPoint: number | null
  topRate: number | null
  topTwoRate: number | null
  lastRate: number | null
  bustRate: number | null
  positiveRate: number | null
  rankCounts: number[]
  rankRates: number[]
}

export type TrendPoint = {
  date: string
  match: number
  chip: number
  past: number
  total: number
  cumulative: number
}

export type RankingKey =
  | 'totalPoint'
  | 'matchPoint'
  | 'chipPoint'
  | 'pastPoint'
  | 'games'
  | 'days'
  | 'averageRank'
  | 'averagePoint'
  | 'averageScore'
  | 'topRate'
  | 'topTwoRate'
  | 'lastRate'
  | 'bustRate'
  | 'positiveRate'

export const rankingOptions: {
  value: RankingKey
  label: string
  ascending: boolean
}[] = [
  { value: 'totalPoint', label: '累計ポイント', ascending: false },
  { value: 'matchPoint', label: '半荘ポイント', ascending: false },
  { value: 'chipPoint', label: 'チップポイント', ascending: false },
  { value: 'pastPoint', label: '過去収支', ascending: false },
  { value: 'games', label: '対戦数', ascending: false },
  { value: 'days', label: '対戦日数', ascending: false },
  { value: 'averageRank', label: '平均順位', ascending: true },
  { value: 'averagePoint', label: '平均ポイント', ascending: false },
  { value: 'averageScore', label: '平均素点', ascending: false },
  { value: 'topRate', label: 'トップ率', ascending: false },
  { value: 'topTwoRate', label: '連対率', ascending: false },
  { value: 'lastRate', label: 'ラス率', ascending: true },
  { value: 'bustRate', label: '飛び率', ascending: true },
  { value: 'positiveRate', label: 'プラス収支率', ascending: false },
]

export function round(value: number, digits = 6): number {
  const scale = 10 ** digits
  return Math.round(value * scale) / scale
}

export function getDefaultFilter(): StatisticsFilter {
  const now = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())

  return {
    period: 'all',
    year: now.slice(0, 4),
    month: now.slice(0, 7),
    from: `${now.slice(0, 4)}-01-01`,
    to: now,
    mode: 'all',
    rate: 'all',
    whiteAll: 'all',
  }
}

export function isValidFilter(
  filter: StatisticsFilter,
): boolean {
  if (filter.period === 'year') {
    return /^\d{4}$/.test(filter.year)
  }

  if (filter.period === 'month') {
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(filter.month)
  }

  if (filter.period === 'custom') {
    return (
      /^\d{4}-\d{2}-\d{2}$/.test(filter.from) &&
      /^\d{4}-\d{2}-\d{2}$/.test(filter.to) &&
      filter.from <= filter.to
    )
  }

  return true
}

export function matchesPeriod(
  date: string,
  filter: StatisticsFilter,
): boolean {
  if (!isValidFilter(filter)) return false

  switch (filter.period) {
    case 'year':
      return date.slice(0, 4) === filter.year

    case 'month':
      return date.slice(0, 7) === filter.month

    case 'custom':
      return date >= filter.from && date <= filter.to

    default:
      return true
  }
}

export function includesChips(
  filter: StatisticsFilter,
): boolean {
  return (
    filter.mode === 'all' &&
    filter.rate === 'all' &&
    filter.whiteAll === 'all'
  )
}

export function getFilteredData(
  data: BootstrapData,
  filter: StatisticsFilter,
) {
  const matches = data.database.matches.filter(match => {
    if (!matchesPeriod(match.date, filter)) return false

    if (
      filter.mode !== 'all' &&
      String(match.mode) !== filter.mode
    ) {
      return false
    }

    if (
      filter.rate !== 'all' &&
      match.rate !== filter.rate
    ) {
      return false
    }

    if (
      filter.whiteAll === 'normal' &&
      match.whiteAll
    ) {
      return false
    }

    if (
      filter.whiteAll === 'white' &&
      !match.whiteAll
    ) {
      return false
    }

    return true
  })

  const chips = includesChips(filter)
    ? data.database.chips.filter(chip =>
        matchesPeriod(chip.date, filter),
      )
    : []

  const past = includesChips(filter)
    ? (data.database.pastIncome ?? []).filter(item => matchesPeriod(item.date, filter))
    : []
  return { matches, chips, past }
}

function average(values: number[]): number | null {
  if (values.length === 0) return null

  return round(
    values.reduce((sum, value) => sum + value, 0) /
      values.length,
  )
}

function percentage(
  count: number,
  total: number,
): number | null {
  return total > 0
    ? round((count / total) * 100)
    : null
}

export function calculateMemberStatistics(
  data: BootstrapData,
  filter: StatisticsFilter,
  name: string,
): MemberStatistics {
  const { matches, chips, past } = getFilteredData(data, filter)

  const dates = new Set<string>()
  const scores: number[] = []
  const points: number[] = []
  const ranks: number[] = []

  const rankCounts = [0, 0, 0, 0]

  let matchPoint = 0
  let chipPoint = 0
  let chipCount = 0
  let topCount = 0
  let topTwoCount = 0
  let lastCount = 0
  let bustCount = 0
  let positiveCount = 0

  for (const match of matches) {
    const player = match.players.find(
      item => item.name === name,
    )

    if (!player) continue

    dates.add(match.date)

    scores.push(player.score)
    points.push(player.point)
    ranks.push(player.rank)

    matchPoint += player.point

    if (player.rank >= 1 && player.rank <= 4) {
      rankCounts[player.rank - 1] += 1
    }

    if (player.rank === 1) topCount += 1
    if (player.rank <= 2) topTwoCount += 1
    if (match.players.every(other => other.score >= player.score)) lastCount += 1
    if (player.score < 0) bustCount += 1
    if (player.point > 0) positiveCount += 1
  }

  for (const chip of chips) {
    const player = chip.players.find(
      item => item.name === name,
    )

    if (!player) continue

    chipPoint += player.point
    chipCount += 1
  }

  const pastRecords = past.filter(item => item.name === name)
  const pastPoint = pastRecords.reduce((sum, item) => sum + item.point, 0)
  const games = scores.length

  return {
    name,
    games,
    days: dates.size,
    chipCount,
    matchPoint: round(matchPoint),
    chipPoint: round(chipPoint),
    pastPoint: round(pastPoint),
    pastCount: pastRecords.length,
    totalPoint: round(matchPoint + chipPoint + pastPoint),
    averageRank: average(ranks),
    averagePoint: average(points),
    averageScore: average(scores),

    maxScore: games > 0
      ? scores.reduce((a, b) => Math.max(a, b))
      : null,

    minScore: games > 0
      ? scores.reduce((a, b) => Math.min(a, b))
      : null,

    maxPoint: games > 0
      ? points.reduce((a, b) => Math.max(a, b))
      : null,

    minPoint: games > 0
      ? points.reduce((a, b) => Math.min(a, b))
      : null,

    topRate: percentage(topCount, games),
    topTwoRate: percentage(topTwoCount, games),
    lastRate: percentage(lastCount, games),
    bustRate: percentage(bustCount, games),
    positiveRate: percentage(positiveCount, games),

    rankCounts,
    rankRates: rankCounts.map(
      count => percentage(count, games) ?? 0,
    ),
  }
}

export function getAllMemberNames(
  data: BootstrapData,
): string[] {
  const names = new Set(
    data.members.map(member => member.name),
  )

  for (const match of data.database.matches) {
    for (const player of match.players) {
      names.add(player.name)
    }
  }

  for (const chip of data.database.chips) {
    for (const player of chip.players) {
      names.add(player.name)
    }
  }

  for (const item of data.database.pastIncome ?? []) names.add(item.name)
  return Array.from(names)
}

export function getRanking(
  data: BootstrapData,
  filter: StatisticsFilter,
  key: RankingKey,
  ascending: boolean,
): MemberStatistics[] {
  const result = getAllMemberNames(data).map(name =>
    calculateMemberStatistics(data, filter, name),
  )

  return result.sort((a, b) => {
    const aHasData = a.games > 0 || a.chipCount > 0 || a.pastCount > 0
    const bHasData = b.games > 0 || b.chipCount > 0 || b.pastCount > 0

    if (aHasData !== bHasData) {
      return aHasData ? -1 : 1
    }

    const av = a[key]
    const bv = b[key]

    if (av === null && bv === null) {
      return a.name.localeCompare(b.name, 'ja')
    }

    if (av === null) return 1
    if (bv === null) return -1

    const difference = ascending
      ? av - bv
      : bv - av

    return (
      difference ||
      a.name.localeCompare(b.name, 'ja')
    )
  })
}

export function getTrend(
  data: BootstrapData,
  filter: StatisticsFilter,
  name: string,
  unit: 'day' | 'month',
): TrendPoint[] {
  const { matches, chips, past } = getFilteredData(data, filter)

  const groups = new Map<
    string,
    { match: number; chip: number; past: number }
  >()

  function add(
    date: string,
    type: 'match' | 'chip' | 'past',
    point: number,
  ) {
    const key = unit === 'month'
      ? date.slice(0, 7)
      : date

    const current = groups.get(key) ?? {
      match: 0,
      chip: 0,
      past: 0,
    }

    current[type] += point
    groups.set(key, current)
  }

  for (const match of matches) {
    const player = match.players.find(
      item => item.name === name,
    )

    if (player) {
      add(match.date, 'match', player.point)
    }
  }

  for (const chip of chips) {
    const player = chip.players.find(
      item => item.name === name,
    )

    if (player) {
      add(chip.date, 'chip', player.point)
    }
  }

  for (const item of past) {
    if (item.name === name) add(item.date, 'past', item.point)
  }

  let cumulative = 0

  return Array.from(groups.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => {
      const total = round(value.match + value.chip + value.past)

      cumulative = round(cumulative + total)

      return {
        date,
        match: round(value.match),
        chip: round(value.chip),
        past: round(value.past),
        total,
        cumulative,
      }
    })
}

export function getAvailableYears(
  data: BootstrapData,
): string[] {
  const years = new Set<string>()

  years.add(getDefaultFilter().year)

  for (const match of data.database.matches) {
    years.add(match.date.slice(0, 4))
  }

  for (const chip of data.database.chips) {
    years.add(chip.date.slice(0, 4))
  }

  for (const item of data.database.pastIncome ?? []) years.add(item.date.slice(0, 4))
  return Array.from(years).sort((a, b) =>
    b.localeCompare(a),
  )
}

export function formatNumber(
  value: number | null,
  digits = 2,
): string {
  if (value === null) return '—'

  return value.toLocaleString('ja-JP', {
    maximumFractionDigits: digits,
  })
}

export function formatSigned(
  value: number | null,
): string {
  if (value === null) return '—'

  return `${value > 0 ? '+' : ''}${formatNumber(value)}`
}

export function formatRate(
  value: number | null,
): string {
  return value === null
    ? '—'
    : `${value.toFixed(1)}%`
}
