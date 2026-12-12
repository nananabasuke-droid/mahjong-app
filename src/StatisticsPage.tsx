
import { useMemo, useState } from 'react'

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  PieChart,
  Pie,
  Cell,
} from 'recharts'

import type { BootstrapData } from './api'

import {
  getDefaultFilter,
  isValidFilter,
  includesChips,
  calculateMemberStatistics,
  getAllMemberNames,
  getAvailableYears,
  getRanking,
  getTrend,
  rankingOptions,
  formatNumber,
  formatSigned,
  formatRate,
} from './statistics'

import type {
  StatisticsFilter,
  RankingKey,
} from './statistics'

import './StatisticsPage.css'

type Props = {
  data: BootstrapData
}

const RANK_COLORS = [
  '#d5a63b',
  '#8799af',
  '#ae7956',
  '#d05c5c',
]

function pointColor(value: number | null): string {
  if (value === null || value === 0) return ''

  return value > 0
    ? 'stats-positive'
    : 'stats-negative'
}

function Metric({
  label,
  value,
  color = '',
}: {
  label: string
  value: string
  color?: string
}) {
  return (
    <div className="stats-metric">
      <span className="stats-metric-label">
        {label}
      </span>

      <strong className={color}>
        {value}
      </strong>
    </div>
  )
}

function FilterButtons<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="stats-segment">
      {options.map(option => (
        <button
          type="button"
          key={option.value}
          aria-pressed={value === option.value}
          className={
            value === option.value
              ? 'stats-selected'
              : ''
          }
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function EmptyChart() {
  return (
    <div className="stats-empty">
      集計対象のデータがありません
    </div>
  )
}

export default function Statistics({ data }: Props) {
  const [view, setView] = useState<
    'personal' | 'ranking'
  >('personal')

  const [filter, setFilter] =
    useState<StatisticsFilter>(getDefaultFilter)

  const names = useMemo(
    () => getAllMemberNames(data),
    [data],
  )

  const years = useMemo(
    () => getAvailableYears(data),
    [data],
  )

  const [selectedName, setSelectedName] = useState(
    names[0] ?? '',
  )

  const name = names.includes(selectedName)
    ? selectedName
    : names[0] ?? ''

  const [selectedRankingKey, setRankingKey] =
    useState<RankingKey>('totalPoint')

  const [selectedAscending, setAscending] = useState(false)
  const excludedRanking = !includesChips(filter) && (selectedRankingKey === 'chipPoint' || selectedRankingKey === 'pastPoint')
  const rankingKey = excludedRanking ? 'totalPoint' : selectedRankingKey
  const ascending = excludedRanking ? false : selectedAscending

  const [trendUnit, setTrendUnit] = useState<
    'day' | 'month'
  >('day')

  const stats = useMemo(
    () => calculateMemberStatistics(data, filter, name),
    [data, filter, name],
  )

  const ranking = useMemo(
    () => getRanking(
      data,
      filter,
      rankingKey,
      ascending,
    ),
    [data, filter, rankingKey, ascending],
  )

  const trend = useMemo(
    () => getTrend(data, filter, name, trendUnit),
    [data, filter, name, trendUnit],
  )

  const monthly = useMemo(
    () => getTrend(data, filter, name, 'month'),
    [data, filter, name],
  )

  const rankData = stats.rankCounts.map(
    (count, index) => ({
      name: `${index + 1}位`,
      count,
      rate: stats.rankRates[index],
      color: RANK_COLORS[index],
    }),
  )

  const chipIncluded = includesChips(filter)
  const valid = isValidFilter(filter)

  function updateFilter<
    K extends keyof StatisticsFilter
  >(
    key: K,
    value: StatisticsFilter[K],
  ) {
    setFilter(previous => ({
      ...previous,
      [key]: value,
    }))
  }

  function changeRanking(key: RankingKey) {
    setRankingKey(key)

    const option = rankingOptions.find(
      item => item.value === key,
    )

    setAscending(option?.ascending ?? false)
  }

  function rankingValue(
    value: number | null,
  ): string {
    if (value === null) return '—'

    if (rankingKey.endsWith('Rate')) {
      return formatRate(value)
    }

    if (rankingKey === 'averageRank') {
      return `${value.toFixed(2)}位`
    }

    if (rankingKey === 'games') {
      return `${value}回`
    }

    if (rankingKey === 'days') {
      return `${value}日`
    }

    if (rankingKey === 'averageScore') {
      return formatNumber(value)
    }

    return `${formatSigned(value)} pt`
  }

  const tooltipStyle = {
    backgroundColor: 'var(--stats-surface)',
    color: 'var(--stats-text)',
    border: '1px solid var(--stats-border)',
    borderRadius: '12px',
  }

  return (
    <div className="statistics-page">

      <section className="stats-card">
        <h2>成績・集計</h2>

        <FilterButtons
          value={view}
          options={[
            { value: 'personal', label: '個人成績' },
            { value: 'ranking', label: 'ランキング' },
          ]}
          onChange={setView}
        />
      </section>

      <section className="stats-card">
        <div className="stats-section-heading">
          <h3>集計条件</h3>

          <button
            type="button"
            className="stats-reset"
            onClick={() => setFilter(getDefaultFilter())}
          >
            リセット
          </button>
        </div>

        <div className="stats-filter-group">
          <label>集計期間</label>

          <FilterButtons
            value={filter.period}
            options={[
              { value: 'all', label: '全期間' },
              { value: 'year', label: '年別' },
              { value: 'month', label: '月別' },
              { value: 'custom', label: '任意期間' },
            ]}
            onChange={value =>
              updateFilter('period', value)
            }
          />

          {filter.period === 'year' && (
            <select
              aria-label="集計年"
              value={filter.year}
              onChange={event =>
                updateFilter('year', event.target.value)
              }
            >
              {years.map(year => (
                <option key={year} value={year}>
                  {year}年
                </option>
              ))}
            </select>
          )}

          {filter.period === 'month' && (
            <input
              aria-label="集計月"
              type="month"
              value={filter.month}
              onChange={event =>
                updateFilter('month', event.target.value)
              }
            />
          )}

          {filter.period === 'custom' && (
            <div className="stats-date-range">
              <label>
                開始日
                <input
                  type="date"
                  value={filter.from}
                  onChange={event =>
                    updateFilter(
                      'from',
                      event.target.value,
                    )
                  }
                />
              </label>

              <label>
                終了日
                <input
                  type="date"
                  value={filter.to}
                  onChange={event =>
                    updateFilter(
                      'to',
                      event.target.value,
                    )
                  }
                />
              </label>
            </div>
          )}
        </div>

        <div className="stats-filter-group">
          <label>対戦人数</label>

          <FilterButtons
            value={filter.mode}
            options={[
              { value: 'all', label: '全人数' },
              { value: '3', label: '三麻' },
              { value: '4', label: '四麻' },
            ]}
            onChange={value =>
              updateFilter('mode', value)
            }
          />
        </div>

        <div className="stats-filter-group">
          <label>レート</label>

          <FilterButtons
            value={filter.rate}
            options={[
              { value: 'all', label: '全レート' },
              { value: 'ピン', label: 'ピン' },
              { value: 'テンゴ', label: 'テンゴ' },
            ]}
            onChange={value =>
              updateFilter('rate', value)
            }
          />
        </div>

        <div className="stats-filter-group">
          <label>白ALL</label>

          <FilterButtons
            value={filter.whiteAll}
            options={[
              { value: 'all', label: '全対戦' },
              { value: 'normal', label: '通常' },
              { value: 'white', label: '白ALL' },
            ]}
            onChange={value =>
              updateFilter('whiteAll', value)
            }
          />
        </div>

        {!chipIncluded && (
          <p className="stats-note">
            人数・レート・白ALLで絞り込み中のため、
            チップ精算と過去収支は集計対象外です。
          </p>
        )}

        {!valid && (
          <p className="stats-error">
            集計期間を正しく指定してください。
          </p>
        )}
      </section>

      {valid && view === 'personal' && (
        <>
          <section className="stats-card">
            <h3>メンバー</h3>

            <select
              aria-label="集計対象メンバー"
              value={name}
              onChange={event =>
                setSelectedName(event.target.value)
              }
            >
              {names.map(memberName => (
                <option
                  key={memberName}
                  value={memberName}
                >
                  {memberName}
                </option>
              ))}
            </select>
          </section>

          <section className="stats-card">
            <div className="stats-total">
              <span>
                {chipIncluded
                  ? '累計ポイント'
                  : '半荘累計ポイント'}
              </span>

              <strong className={
                pointColor(stats.totalPoint)
              }>
                {formatSigned(stats.totalPoint)}
                <small> pt</small>
              </strong>
            </div>

            <div className="stats-grid">
              <Metric
                label="半荘ポイント"
                value={`${formatSigned(stats.matchPoint)} pt`}
                color={pointColor(stats.matchPoint)}
              />

              <Metric
                label="チップポイント"
                value={
                  chipIncluded
                    ? `${formatSigned(stats.chipPoint)} pt`
                    : '対象外'
                }
                color={pointColor(stats.chipPoint)}
              />

              <Metric label="過去収支" value={chipIncluded ? `${formatSigned(stats.pastPoint)} pt` : '対象外'} color={pointColor(stats.pastPoint)} />

              <Metric
                label="対戦数"
                value={`${stats.games}回`}
              />

              <Metric
                label="対戦日数"
                value={`${stats.days}日`}
              />

              <Metric
                label="平均順位"
                value={
                  stats.averageRank === null
                    ? '—'
                    : `${stats.averageRank.toFixed(2)}位`
                }
              />

              <Metric
                label="平均ポイント"
                value={
                  stats.averagePoint === null
                    ? '—'
                    : `${formatSigned(stats.averagePoint)} pt`
                }
                color={pointColor(stats.averagePoint)}
              />
            </div>
          </section>

          <section className="stats-card">
            <h3>順位・勝率</h3>

            <div className="stats-grid">
              <Metric
                label="トップ率"
                value={formatRate(stats.topRate)}
              />

              <Metric
                label="連対率"
                value={formatRate(stats.topTwoRate)}
              />

              <Metric
                label="ラス率"
                value={formatRate(stats.lastRate)}
              />

              <Metric
                label="飛び率"
                value={formatRate(stats.bustRate)}
              />

              <Metric
                label="プラス収支率"
                value={formatRate(stats.positiveRate)}
              />

              <Metric
                label="チップ精算参加数"
                value={
                  chipIncluded
                    ? `${stats.chipCount}回`
                    : '対象外'
                }
              />
            </div>
          </section>

          <section className="stats-card">
            <h3>素点・記録</h3>

            <div className="stats-grid">
              <Metric
                label="平均素点"
                value={formatNumber(stats.averageScore)}
              />

              <Metric
                label="最高素点"
                value={formatNumber(stats.maxScore)}
              />

              <Metric
                label="最低素点"
                value={formatNumber(stats.minScore)}
              />

              <Metric
                label="最高獲得ポイント"
                value={formatSigned(stats.maxPoint)}
                color={pointColor(stats.maxPoint)}
              />

              <Metric
                label="最低獲得ポイント"
                value={formatSigned(stats.minPoint)}
                color={pointColor(stats.minPoint)}
              />
            </div>

            <p className="stats-note">
              素点は半荘入力時と同じ1000点単位です。
            </p>
          </section>

          <section className="stats-card">
            <h3>累計ポイント推移</h3>

            <FilterButtons
              value={trendUnit}
              options={[
                { value: 'day', label: '日別' },
                { value: 'month', label: '月別' },
              ]}
              onChange={setTrendUnit}
            />

            {trend.length === 0 ? (
              <EmptyChart />
            ) : (
              <div className="stats-chart">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >
                  <LineChart
                    data={trend}
                    margin={{
                      top: 12,
                      right: 12,
                      bottom: 8,
                      left: 0,
                    }}
                  >
                    <CartesianGrid
                      stroke="var(--stats-border)"
                      strokeDasharray="3 3"
                    />

                    <XAxis
                      dataKey="date"
                      tick={{
                        fill: 'var(--stats-muted)',
                        fontSize: 10,
                      }}
                      minTickGap={24}
                    />

                    <YAxis
                      width={48}
                      tick={{
                        fill: 'var(--stats-muted)',
                        fontSize: 11,
                      }}
                    />

                    <Tooltip
                      contentStyle={tooltipStyle}
                      itemStyle={{
                        color: 'var(--stats-text)',
                      }}
                    />

                    <ReferenceLine
                      y={0}
                      stroke="var(--stats-muted)"
                    />

                    <Line
                      type="linear"
                      dataKey="cumulative"
                      name="累計ポイント"
                      stroke="#16a085"
                      strokeWidth={2.5}
                      dot={trend.length <= 20}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            <p className="stats-note">
              選択期間の開始時点を0として集計します。
            </p>
          </section>

          <section className="stats-card">
            <h3>月別ポイント</h3>

            {monthly.length === 0 ? (
              <EmptyChart />
            ) : (
              <div className="stats-chart">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >
                  <BarChart
                    data={monthly}
                    stackOffset="sign"
                    margin={{
                      top: 12,
                      right: 12,
                      bottom: 8,
                      left: 0,
                    }}
                  >
                    <CartesianGrid
                      stroke="var(--stats-border)"
                      strokeDasharray="3 3"
                    />

                    <XAxis
                      dataKey="date"
                      tick={{
                        fill: 'var(--stats-muted)',
                        fontSize: 10,
                      }}
                      minTickGap={24}
                    />

                    <YAxis
                      width={48}
                      tick={{
                        fill: 'var(--stats-muted)',
                        fontSize: 11,
                      }}
                    />

                    <Tooltip
                      contentStyle={tooltipStyle}
                      itemStyle={{
                        color: 'var(--stats-text)',
                      }}
                    />

                    <Legend />

                    <ReferenceLine
                      y={0}
                      stroke="var(--stats-muted)"
                    />

                    <Bar
                      dataKey="match"
                      name="半荘"
                      fill="#16a085"
                      stackId="points"
                      isAnimationActive={false}
                    />

                    {chipIncluded && (
                      <Bar
                        dataKey="chip"
                        name="チップ"
                        fill="#6488d8"
                        stackId="points"
                        isAnimationActive={false}
                      />
                    )}
                    {chipIncluded && <Bar dataKey="past" name="過去収支" fill="#a879ce" stackId="points" isAnimationActive={false} />}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <section className="stats-card">
            <h3>順位分布</h3>

            {stats.games === 0 ? (
              <EmptyChart />
            ) : (
              <>
                <div className="stats-pie-chart">
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >
                    <PieChart>
                      <Pie
                        data={rankData.filter(
                          item => item.count > 0,
                        )}
                        dataKey="count"
                        nameKey="name"
                        innerRadius="48%"
                        outerRadius="82%"
                        paddingAngle={2}
                        isAnimationActive={false}
                      >
                        {rankData
                          .filter(item => item.count > 0)
                          .map(item => (
                            <Cell
                              key={item.name}
                              fill={item.color}
                            />
                          ))}
                      </Pie>

                      <Tooltip
                        contentStyle={tooltipStyle}
                        itemStyle={{
                          color: 'var(--stats-text)',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="stats-rank-grid">
                  {rankData.map(item => (
                    <div
                      className="stats-rank-item"
                      key={item.name}
                    >
                      <span>
                        <i style={{
                          background: item.color,
                        }} />
                        {item.name}
                      </span>

                      <strong>{item.count}回</strong>

                      <small>
                        {item.rate.toFixed(1)}%
                      </small>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          <section className="stats-card">
            <h3>月別成績一覧</h3>

            {monthly.length === 0 ? (
              <EmptyChart />
            ) : (
              <div className="stats-table-scroll">
                <table className="stats-table">
                  <thead>
                    <tr>
                      <th>年月</th>
                      <th>半荘</th>
                      <th>チップ</th>
                      <th>過去収支</th>
                      <th>合計</th>
                    </tr>
                  </thead>

                  <tbody>
                    {[...monthly].reverse().map(item => (
                      <tr key={item.date}>
                        <td>{item.date}</td>

                        <td className={
                          pointColor(item.match)
                        }>
                          {formatSigned(item.match)}
                        </td>

                        <td className={
                          pointColor(item.chip)
                        }>
                          {chipIncluded
                            ? formatSigned(item.chip)
                            : '—'}
                        </td>

                        <td className={pointColor(item.past)}>{chipIncluded ? formatSigned(item.past) : '—'}</td>
                        <td className={
                          pointColor(item.total)
                        }>
                          <strong>
                            {formatSigned(item.total)}
                          </strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {valid && view === 'ranking' && (
        <section className="stats-card">
          <h3>メンバーランキング</h3>

          <div className="stats-ranking-controls">
            <select
              aria-label="ランキング項目"
              value={rankingKey}
              onChange={event =>
                changeRanking(
                  event.target.value as RankingKey,
                )
              }
            >
              {rankingOptions
                .filter(option =>
                  chipIncluded ||
                  (option.value !== 'chipPoint' && option.value !== 'pastPoint'),
                )
                .map(option => (
                  <option
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
                  </option>
                ))}
            </select>

            <button
              type="button"
              onClick={() =>
                { setRankingKey(rankingKey); setAscending(!ascending) }
              }
            >
              {ascending ? '昇順 ↑' : '降順 ↓'}
            </button>
          </div>

          <div className="stats-ranking-list">
            {ranking.map((item, index) => {
              const hasData =
                item.games > 0 || item.chipCount > 0 || item.pastCount > 0

              const value = item[rankingKey]

              const rank = hasData && value !== null
                ? ranking.findIndex(other =>
                    (
                      other.games > 0 ||
                      other.chipCount > 0 || other.pastCount > 0
                    ) &&
                    other[rankingKey] === value,
                  ) + 1
                : null

              return (
                <button
                  type="button"
                  key={item.name}
                  className="stats-ranking-row"
                  onClick={() => {
                    setSelectedName(item.name)
                    setView('personal')
                  }}
                >
                  <span className={
                    `stats-rank-number rank-${rank ?? index + 1}`
                  }>
                    {rank ?? '—'}
                  </span>

                  <span className="stats-ranking-name">
                    <strong>{item.name}</strong>

                    <small>
                      {item.games}半荘
                      {' / '}
                      {item.days}日
                    </small>
                  </span>

                  <strong className={
                    rankingKey === 'totalPoint' ||
                    rankingKey === 'matchPoint' ||
                    rankingKey === 'chipPoint' ||
                    rankingKey === 'pastPoint' ||
                    rankingKey === 'averagePoint'
                      ? pointColor(value)
                      : ''
                  }>
                    {!hasData ||
                    (
                      rankingKey === 'chipPoint' &&
                      !chipIncluded
                    )
                      ? '—'
                      : rankingValue(value)}
                  </strong>

                  <span className="stats-chevron">
                    ›
                  </span>
                </button>
              )
            })}
          </div>

          <p className="stats-note">
            メンバーを押すと個人成績を表示します。
            対戦実績のないメンバーも表示します。
          </p>
        </section>
      )}
    </div>
  )
}
