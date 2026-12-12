
import type {
  Rule,
  Database,
  MatchPlayer,
} from './api'


export function today(): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}


export function shiftDate(
  date: string,
  days: number,
): string {
  const value = new Date(`${date}T12:00:00Z`)

  value.setUTCDate(
    value.getUTCDate() + days,
  )

  return value.toISOString().slice(0, 10)
}


export function roundPoint(
  value: number,
): number {
  return Math.round(value * 1_000_000)
    / 1_000_000
}


export function formatPoint(
  value: number,
): string {
  const rounded = roundPoint(value)

  return (
    rounded > 0 ? '+' : ''
  ) + String(rounded)
}


export function pointClass(
  value: number,
): string {
  return value > 0
    ? 'positive'
    : value < 0
      ? 'negative'
      : 'muted'
}


export function calculatePreview(
  names: string[],
  scores: string[],
  rule: Rule,
  rate: 'ピン' | 'テンゴ',
  scoreUnit: number,
  tengoMultiplier: number,
): MatchPlayer[] | null {

  if (
    names.length !== rule.mode ||
    scores.length !== rule.mode ||
    names.some(name => !name) ||
    new Set(names).size !== names.length ||
    scores.some(score => !score.trim())
  ) {
    return null
  }

  const values = scores.map(Number)

  if (
    values.some(value =>
      !Number.isFinite(value) ||
      Math.abs(
        value * 10 - Math.round(value * 10),
      ) > 0.000001
    )
  ) {
    return null
  }

  const expected =
    rule.startingScore * rule.mode / scoreUnit

  const total =
    values.reduce((sum, value) => sum + value, 0)

  if (Math.abs(total - expected) > 0.000001) {
    return null
  }

  const multiplier =
    rate === 'テンゴ'
      ? tengoMultiplier
      : 1

  return names.map((name, index) => {

    const score = values[index]

    const rank = 1 + values.filter(
      value => value > score,
    ).length

    const ties = values.filter(
      value => value === score,
    ).length

    const bonuses = rule.rankPoints.slice(
      rank - 1,
      rank - 1 + ties,
    )

    const bonus = bonuses.reduce(
      (sum, value) => sum + value,
      0,
    ) / ties

    const point = roundPoint(
      (
        score -
        rule.returnScore / scoreUnit +
        bonus
      ) * multiplier,
    )

    return {
      name,
      score,
      rank,
      point,
    }
  })
}


export function getDailySummary(
  database: Database,
  date: string,
) {

  const matches = database.matches.filter(
    match => match.date === date,
  )

  const chips = database.chips.filter(
    chip => chip.date === date,
  )

  const past = (database.pastIncome ?? []).filter(item => item.date === date)

  const names = new Set(
    database.participants[date] ?? [],
  )

  matches.forEach(match => {
    match.players.forEach(player => {
      names.add(player.name)
    })
  })

  chips.forEach(chip => {
    chip.players.forEach(player => {
      names.add(player.name)
    })
  })

  past.forEach(item => names.add(item.name))

  return Array.from(names).map(name => {

    let matchPoint = 0
    let chipPoint = 0
    let games = 0
    let rankTotal = 0

    matches.forEach(match => {
      const player = match.players.find(
        item => item.name === name,
      )

      if (player) {
        matchPoint += player.point
        games += 1
        rankTotal += player.rank
      }
    })

    chips.forEach(chip => {
      const player = chip.players.find(
        item => item.name === name,
      )

      if (player) {
        chipPoint += player.point
      }
    })

    const pastPoint = past.filter(item => item.name === name).reduce((sum, item) => sum + item.point, 0)

    return {
      name,
      games,
      pastPoint: roundPoint(pastPoint),
      matchPoint: roundPoint(matchPoint),
      chipPoint: roundPoint(chipPoint),
      total: roundPoint(matchPoint + chipPoint + pastPoint),
      averageRank:
        games > 0 ? rankTotal / games : null,
    }

  }).sort(
    (a, b) =>
      b.total - a.total ||
      a.name.localeCompare(b.name, 'ja'),
  )
}
