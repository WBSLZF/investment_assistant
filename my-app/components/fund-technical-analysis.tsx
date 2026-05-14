'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { FundCandlestickChart } from './fund-candlestick-chart'
import {
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'
import {
  calculateMACD,
  calculateRSI,
  calculateEMA,
  calculateBollingerBands,
} from '@/lib/technical-indicators'
import { TrendingUp, TrendingDown, Activity, AlertCircle, RefreshCw, Plus, X, Settings2, BarChart2, Play, Pause, SkipBack, SkipForward, RotateCcw } from 'lucide-react'

interface FundHistoryItem {
  date: string
  netValue: number
  growthRate: number
}

interface CNFundInfo {
  code: string
  name: string
  type: string
  py: string
}

interface FundTechnicalAnalysisProps {
  fund: CNFundInfo
}

// Color palette for multi-fund comparison
const FUND_COLORS = [
  '#1e293b', '#ef4444', '#3b82f6', '#22c55e',
  '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6',
]

function formatDate(dateStr: string) {
  const d = new Date(dateStr)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

const GenericTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-lg text-xs max-w-[200px]">
        <p className="font-medium text-gray-600 mb-1">{label}</p>
        {payload.map((p: any) => (
          <p key={p.name} style={{ color: p.color }}>
            {p.name}: {typeof p.value === 'number' ? p.value.toFixed(4) : '--'}
          </p>
        ))}
      </div>
    )
  }
  return null
}

function getMACDSignal(macdValues: number[], signalValues: number[]) {
  const len = macdValues.length
  if (len < 2) return null
  const [lastMACD, prevMACD] = [macdValues[len - 1], macdValues[len - 2]]
  const [lastSignal, prevSignal] = [signalValues[len - 1], signalValues[len - 2]]
  if (prevMACD <= prevSignal && lastMACD > lastSignal) return 'BUY'
  if (prevMACD >= prevSignal && lastMACD < lastSignal) return 'SELL'
  return lastMACD > lastSignal ? 'BULLISH' : 'BEARISH'
}

function getRSISignal(rsiValues: number[], overbought: number, oversold: number) {
  const last = rsiValues[rsiValues.length - 1]
  if (isNaN(last)) return null
  if (last < oversold) return 'OVERSOLD'
  if (last > overbought) return 'OVERBOUGHT'
  return 'NEUTRAL'
}

function signalBadge(sig: string | null) {
  if (!sig) return null
  const map: Record<string, { label: string; color: string }> = {
    BUY: { label: '金叉买入', color: 'bg-green-100 text-green-800 border-green-300' },
    SELL: { label: '死叉卖出', color: 'bg-red-100 text-red-800 border-red-300' },
    BULLISH: { label: '多头', color: 'bg-blue-100 text-blue-800 border-blue-300' },
    BEARISH: { label: '空头', color: 'bg-orange-100 text-orange-800 border-orange-300' },
    OVERSOLD: { label: '超卖', color: 'bg-green-100 text-green-800 border-green-300' },
    OVERBOUGHT: { label: '超买', color: 'bg-red-100 text-red-800 border-red-300' },
    NEUTRAL: { label: '中性', color: 'bg-gray-100 text-gray-800 border-gray-300' },
  }
  const info = map[sig]
  if (!info) return null
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${info.color}`}>
      {info.label}
    </span>
  )
}

// Normalize array to base-100 starting from first valid value
function normalizeToBase100(values: number[]): (number | null)[] {
  const firstValid = values.find((v) => v > 0)
  if (!firstValid) return values.map(() => null)
  return values.map((v) => (v > 0 ? parseFloat(((v / firstValid) * 100).toFixed(3)) : null))
}

export function FundTechnicalAnalysis({ fund }: FundTechnicalAnalysisProps) {
  const [history, setHistory] = useState<FundHistoryItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [period, setPeriod] = useState(180)

  // Realtime estimated value
  const [realtime, setRealtime] = useState<{
    estimatedValue: number
    estimatedChange: number
    estimatedTime: string
    lastNetValue: number
    lastNetDate: string
  } | null>(null)
  const [realtimeLoading, setRealtimeLoading] = useState(false)

  // Multi-fund comparison state
  const [compareFunds, setCompareFunds] = useState<{ code: string; name: string; history: FundHistoryItem[] }[]>([])
  const [compareInput, setCompareInput] = useState('')
  const [compareLoading, setCompareLoading] = useState(false)
  const [compareError, setCompareError] = useState('')

  // Indicator params
  const [showParams, setShowParams] = useState(false)
  // MACD params
  const [macdFast, setMacdFast] = useState(12)
  const [macdSlow, setMacdSlow] = useState(26)
  const [macdSignalP, setMacdSignalP] = useState(9)
  // RSI params
  const [rsiPeriod, setRsiPeriod] = useState(14)
  const [rsiOverbought, setRsiOverbought] = useState(70)
  const [rsiOversold, setRsiOversold] = useState(30)
  // Bollinger params
  const [bollPeriod, setBollPeriod] = useState(20)
  const [bollStdDev, setBollStdDev] = useState(2)
  // MA periods
  const [ma1Period, setMa1Period] = useState(5)
  const [ma2Period, setMa2Period] = useState(10)
  const [ma3Period, setMa3Period] = useState(20)

  // Replay (bar replay) state
  const [replayActive, setReplayActive] = useState(false)
  const [replayIndex, setReplayIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [replaySpeed, setReplaySpeed] = useState(3) // 1=slow, 2=medium, 3=fast, 4=very fast
  const replayTimerRef = useRef<NodeJS.Timeout | null>(null)

  // Start replay: begin from the minimum data needed for indicators
  const startReplay = () => {
    const startIndex = Math.max(macdSlow + macdSignalP, rsiPeriod + 1, bollPeriod, ma3Period, 10)
    setReplayIndex(startIndex)
    setReplayActive(true)
    setIsPlaying(false)
  }

  // Exit replay
  const exitReplay = () => {
    setReplayActive(false)
    setIsPlaying(false)
    setReplayIndex(history.length)
    if (replayTimerRef.current) {
      clearInterval(replayTimerRef.current)
      replayTimerRef.current = null
    }
  }

  // Separate indicator panel state (controlled by K线图 component)
  const [showMacdPanel, setShowMacdPanel] = useState(true)
  const [showRsiPanel, setShowRsiPanel] = useState(true)

  // Auto-play timer
  useEffect(() => {
    if (isPlaying && replayActive) {
      const intervalMs = replaySpeed === 1 ? 1000 : replaySpeed === 2 ? 500 : replaySpeed === 3 ? 200 : 80
      replayTimerRef.current = setInterval(() => {
        setReplayIndex((prev) => {
          if (prev >= history.length) {
            setIsPlaying(false)
            return history.length
          }
          return prev + 1
        })
      }, intervalMs)
    } else {
      if (replayTimerRef.current) {
        clearInterval(replayTimerRef.current)
        replayTimerRef.current = null
      }
    }
    return () => {
      if (replayTimerRef.current) {
        clearInterval(replayTimerRef.current)
        replayTimerRef.current = null
      }
    }
  }, [isPlaying, replayActive, replaySpeed, history.length])

  // PE/PB valuation percentile state
  const [valuationYears, setValuationYears] = useState(10)
  const [valuationData, setValuationData] = useState<{
    indexCode: string
    indexName: string
    data: { date: string; pe: number | null; pb: number | null }[]
    current: {
      pe: number | null; pb: number | null
      pePercentile: number | null; pbPercentile: number | null
      peMin: number | null; peMax: number | null
      pbMin: number | null; pbMax: number | null
      peMean: number | null; pbMean: number | null
      peMedian: number | null; pbMedian: number | null
    }
  } | null>(null)
  const [valuationLoading, setValuationLoading] = useState(false)
  const [valuationError, setValuationError] = useState('')

  const fetchValuation = useCallback(async (years: number) => {
    setValuationLoading(true)
    setValuationError('')
    try {
      const resp = await fetch(`/api/etf-pe-pb?code=${fund.code}&years=${years}`)
      const data = await resp.json()
      if (!data.success) throw new Error(data.error || '获取估值数据失败')
      setValuationData(data)
    } catch (err) {
      setValuationError(err instanceof Error ? err.message : '获取估值数据失败')
      setValuationData(null)
    } finally {
      setValuationLoading(false)
    }
  }, [fund.code])

  useEffect(() => {
    fetchValuation(valuationYears)
  }, [fetchValuation, valuationYears])

  // Toggle visibility of lines in the price chart
  const [hiddenLines, setHiddenLines] = useState<Set<string>>(new Set())

  // Keyboard shortcuts for replay
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (!replayActive) return
      if (e.shiftKey && e.key === 'ArrowDown') {
        e.preventDefault()
        setIsPlaying(!isPlaying)
      }
      if (e.shiftKey && e.key === 'ArrowRight') {
        e.preventDefault()
        setIsPlaying(false)
        setReplayIndex(Math.min(history.length, replayIndex + 1))
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [replayActive, isPlaying, replayIndex, history.length])
  const toggleLine = (key: string) => {
    setHiddenLines((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const fetchHistory = useCallback(async (days: number) => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/cn-fund-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'history',
          code: fund.code,
          pageSize: Math.max(days + 80, 250),
        }),
      })
      const data = await response.json()
      if (!data.success) throw new Error(data.error || '获取数据失败')
      const sorted: FundHistoryItem[] = data.data.sort(
        (a: FundHistoryItem, b: FundHistoryItem) =>
          new Date(a.date).getTime() - new Date(b.date).getTime()
      )
      setHistory(sorted.slice(-days))
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取数据失败')
    } finally {
      setLoading(false)
    }
  }, [fund.code])

  useEffect(() => {
    fetchHistory(period)
  }, [fetchHistory, period])

  const fetchRealtime = useCallback(async () => {
    setRealtimeLoading(true)
    try {
      const resp = await fetch('/api/cn-fund-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'realtime', code: fund.code }),
      })
      const data = await resp.json()
      if (data.success) setRealtime(data.data)
      else setRealtime(null)
    } catch {
      setRealtime(null)
    } finally {
      setRealtimeLoading(false)
    }
  }, [fund.code])

  useEffect(() => {
    fetchRealtime()
    const timer = setInterval(fetchRealtime, 3 * 60 * 1000)
    return () => clearInterval(timer)
  }, [fetchRealtime])

  const addCompareFund = async () => {
    const code = compareInput.trim()
    if (!code) return
    if (compareFunds.find((f) => f.code === code) || code === fund.code) {
      setCompareError('该基金已在对比列表中')
      return
    }
    setCompareLoading(true)
    setCompareError('')
    try {
      // First search for fund name
      const searchRes = await fetch(`/api/cn-fund-search?q=${code}&limit=5`)
      const searchData = await searchRes.json()
      const foundFund = searchData.results?.find((f: any) => f.code === code) || searchData.results?.[0]
      const fundName = foundFund?.name || code

      const response = await fetch('/api/cn-fund-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'history',
          code,
          pageSize: Math.max(period + 80, 250),
        }),
      })
      const data = await response.json()
      if (!data.success) throw new Error(data.error || '获取数据失败')
      const sorted: FundHistoryItem[] = data.data.sort(
        (a: FundHistoryItem, b: FundHistoryItem) =>
          new Date(a.date).getTime() - new Date(b.date).getTime()
      )
      setCompareFunds((prev) => [...prev, { code, name: fundName, history: sorted.slice(-period) }])
      setCompareInput('')
    } catch (err) {
      setCompareError(err instanceof Error ? err.message : '获取对比基金数据失败')
    } finally {
      setCompareLoading(false)
    }
  }

  const removeCompareFund = (code: string) => {
    setCompareFunds((prev) => prev.filter((f) => f.code !== code))
  }

  // Compute indicators — in replay mode, only use data up to replayIndex
  const effectiveHistory = replayActive ? history.slice(0, replayIndex) : history
  const closes = effectiveHistory.map((h) => h.netValue)
  const dates = effectiveHistory.map((h) => formatDate(h.date))
  const fullDates = effectiveHistory.map((h) => h.date)

  const minReqMACD = macdSlow + macdSignalP
  const macdResult = closes.length >= minReqMACD ? calculateMACD(closes, macdFast, macdSlow, macdSignalP) : null
  const rsiValues = closes.length >= rsiPeriod + 1 ? calculateRSI(closes, rsiPeriod) : []
  const bollingerResult = closes.length >= bollPeriod ? calculateBollingerBands(closes, bollPeriod, bollStdDev) : null
  const ma1 = closes.length >= ma1Period ? calculateEMA(closes, ma1Period) : []
  const ma2 = closes.length >= ma2Period ? calculateEMA(closes, ma2Period) : []
  const ma3 = closes.length >= ma3Period ? calculateEMA(closes, ma3Period) : []

  // Signal summary values
  const macdSig = macdResult
    ? getMACDSignal(
        macdResult.macd.filter((v) => !isNaN(v)),
        macdResult.signal.filter((v) => !isNaN(v))
      )
    : null
  const rsiSig = rsiValues.length > 0 ? getRSISignal(rsiValues.filter((v) => !isNaN(v)), rsiOverbought, rsiOversold) : null
  const lastRSI = rsiValues.filter((v) => !isNaN(v)).slice(-1)[0]
  const lastDIF = macdResult?.macd.filter((v) => !isNaN(v)).slice(-1)[0]
  const lastDEA = macdResult?.signal.filter((v) => !isNaN(v)).slice(-1)[0]

  // Chart data: price + ma + bollinger
  const priceChartData = dates.map((d, i) => {
    const row: Record<string, any> = {
      date: d,
      净值: parseFloat(closes[i].toFixed(4)),
      [`MA${ma1Period}`]: ma1[i] && !isNaN(ma1[i]) ? parseFloat(ma1[i].toFixed(4)) : null,
      [`MA${ma2Period}`]: ma2[i] && !isNaN(ma2[i]) ? parseFloat(ma2[i].toFixed(4)) : null,
      [`MA${ma3Period}`]: ma3[i] && !isNaN(ma3[i]) ? parseFloat(ma3[i].toFixed(4)) : null,
      上轨: bollingerResult && !isNaN(bollingerResult.upper[i]) ? parseFloat(bollingerResult.upper[i].toFixed(4)) : null,
      中轨: bollingerResult && !isNaN(bollingerResult.middle[i]) ? parseFloat(bollingerResult.middle[i].toFixed(4)) : null,
      下轨: bollingerResult && !isNaN(bollingerResult.lower[i]) ? parseFloat(bollingerResult.lower[i].toFixed(4)) : null,
    }
    return row
  })

  // MACD chart data
  const macdChartData = macdResult
    ? dates.map((d, i) => ({
        date: d,
        DIF: isNaN(macdResult.macd[i]) ? null : parseFloat(macdResult.macd[i].toFixed(5)),
        DEA: isNaN(macdResult.signal[i]) ? null : parseFloat(macdResult.signal[i].toFixed(5)),
        柱: isNaN(macdResult.histogram[i]) ? null : parseFloat(macdResult.histogram[i].toFixed(5)),
      }))
    : []

  // RSI chart data
  const rsiChartData = dates.map((d, i) => ({
    date: d,
    [`RSI(${rsiPeriod})`]: isNaN(rsiValues[i]) ? null : parseFloat(rsiValues[i].toFixed(2)),
  }))

  // Comparison chart data — normalized to base 100 from start
  const primaryNorm = normalizeToBase100(closes)
  const compareChartData = dates.map((d, i) => {
    const row: Record<string, any> = {
      date: d,
      [fund.name.length > 8 ? fund.name.slice(0, 8) + '…' : fund.name]: primaryNorm[i],
    }
    compareFunds.forEach((cf) => {
      // Match by date
      const dateStr = fullDates[i]
      const matched = cf.history.find((h) => h.date === dateStr)
      const shortName = cf.name.length > 8 ? cf.name.slice(0, 8) + '…' : cf.name
      row[shortName] = matched ? parseFloat(((matched.netValue / cf.history[0].netValue) * 100).toFixed(3)) : null
    })
    return row
  })

  const compareLineKeys = [
    fund.name.length > 8 ? fund.name.slice(0, 8) + '…' : fund.name,
    ...compareFunds.map((cf) => (cf.name.length > 8 ? cf.name.slice(0, 8) + '…' : cf.name)),
  ]

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="text-lg font-semibold">
            {fund.name} <span className="text-gray-500 text-sm font-normal">({fund.code})</span>
          </h3>
          <p className="text-sm text-gray-500">技术指标分析</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {[
            { label: '30天', days: 30 },
            { label: '90天', days: 90 },
            { label: '180天', days: 180 },
            { label: '1年', days: 365 },
            { label: '2年', days: 730 },
          ].map(({ label, days }) => (
            <Button
              key={days}
              variant={period === days ? 'default' : 'outline'}
              size="sm"
              onClick={() => setPeriod(days)}
            >
              {label}
            </Button>
          ))}
          <Button variant="outline" size="sm" onClick={() => setShowParams((p) => !p)}>
            <Settings2 className="w-4 h-4 mr-1" />
            参数设置
          </Button>
          <Button variant="outline" size="sm" onClick={() => fetchHistory(period)} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
          {!replayActive ? (
            <Button variant="outline" size="sm" onClick={startReplay} disabled={history.length < 30}>
              <Play className="w-4 h-4 mr-1" />
              回放复盘
            </Button>
          ) : (
            <Button variant="destructive" size="sm" onClick={exitReplay}>
              <RotateCcw className="w-4 h-4 mr-1" />
              退出回放
            </Button>
          )}
        </div>
      </div>

      {/* Replay Controls Panel */}
      {replayActive && (
        <Card className="border-indigo-200 bg-indigo-50/50">
          <CardContent className="py-3">
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" onClick={() => setReplayIndex(Math.max(10, replayIndex - 1))} disabled={replayIndex <= 10}>
                  <SkipBack className="w-4 h-4" />
                </Button>
                <Button variant="outline" size="sm" onClick={() => setIsPlaying(!isPlaying)} disabled={replayIndex >= history.length}>
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </Button>
                <Button variant="outline" size="sm" onClick={() => setReplayIndex(Math.min(history.length, replayIndex + 1))} disabled={replayIndex >= history.length}>
                  <SkipForward className="w-4 h-4" />
                </Button>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-gray-500 font-medium">速度:</span>
                {[1, 2, 3, 4].map((s) => (
                  <Button
                    key={s}
                    variant={replaySpeed === s ? 'default' : 'outline'}
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setReplaySpeed(s)}
                  >
                    {s === 1 ? '慢' : s === 2 ? '中' : s === 3 ? '快' : '极速'}
                  </Button>
                ))}
              </div>
              <div className="flex-1 min-w-[200px] flex items-center gap-2">
                <span className="text-xs text-gray-500 whitespace-nowrap">
                  {effectiveHistory[effectiveHistory.length - 1]?.date ?? ''}
                </span>
                <input
                  type="range"
                  min={10}
                  max={history.length}
                  value={replayIndex}
                  onChange={(e) => setReplayIndex(parseInt(e.target.value))}
                  className="flex-1 h-2 accent-indigo-500"
                />
                <span className="text-xs text-gray-500 whitespace-nowrap">{history.length}天</span>
              </div>
              <div className="text-xs text-indigo-700 font-medium">
                第 {replayIndex} / {history.length} 天
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Indicator Parameter Settings Panel */}
      {showParams && (
        <Card className="border-blue-200 bg-blue-50/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-900 flex items-center gap-2">
              <Settings2 className="w-4 h-4" /> 指标参数设置
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* MACD */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-gray-700 uppercase tracking-wide">MACD</div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <Label className="text-xs">快线</Label>
                    <Input
                      type="number" min={1} max={200}
                      value={macdFast}
                      onChange={(e) => setMacdFast(Math.max(1, parseInt(e.target.value) || 12))}
                      className="h-7 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">慢线</Label>
                    <Input
                      type="number" min={1} max={200}
                      value={macdSlow}
                      onChange={(e) => setMacdSlow(Math.max(1, parseInt(e.target.value) || 26))}
                      className="h-7 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">信号线</Label>
                    <Input
                      type="number" min={1} max={50}
                      value={macdSignalP}
                      onChange={(e) => setMacdSignalP(Math.max(1, parseInt(e.target.value) || 9))}
                      className="h-7 text-xs"
                    />
                  </div>
                </div>
                <p className="text-xs text-gray-400">默认: 12 / 26 / 9</p>
              </div>

              {/* RSI */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-gray-700 uppercase tracking-wide">RSI</div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <Label className="text-xs">周期</Label>
                    <Input
                      type="number" min={2} max={100}
                      value={rsiPeriod}
                      onChange={(e) => setRsiPeriod(Math.max(2, parseInt(e.target.value) || 14))}
                      className="h-7 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">超买线</Label>
                    <Input
                      type="number" min={50} max={100}
                      value={rsiOverbought}
                      onChange={(e) => setRsiOverbought(Math.max(50, parseInt(e.target.value) || 70))}
                      className="h-7 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">超卖线</Label>
                    <Input
                      type="number" min={0} max={50}
                      value={rsiOversold}
                      onChange={(e) => setRsiOversold(Math.min(50, parseInt(e.target.value) || 30))}
                      className="h-7 text-xs"
                    />
                  </div>
                </div>
                <p className="text-xs text-gray-400">默认: 14 / 70 / 30</p>
              </div>

              {/* Bollinger & MA */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-gray-700 uppercase tracking-wide">布林带 & 均线</div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-xs">BOLL周期</Label>
                    <Input
                      type="number" min={5} max={100}
                      value={bollPeriod}
                      onChange={(e) => setBollPeriod(Math.max(5, parseInt(e.target.value) || 20))}
                      className="h-7 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">标准差倍数</Label>
                    <Input
                      type="number" min={0.5} max={5} step={0.5}
                      value={bollStdDev}
                      onChange={(e) => setBollStdDev(Math.max(0.5, parseFloat(e.target.value) || 2))}
                      className="h-7 text-xs"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <Label className="text-xs">MA1周期</Label>
                    <Input
                      type="number" min={1} max={200}
                      value={ma1Period}
                      onChange={(e) => setMa1Period(Math.max(1, parseInt(e.target.value) || 5))}
                      className="h-7 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">MA2周期</Label>
                    <Input
                      type="number" min={1} max={200}
                      value={ma2Period}
                      onChange={(e) => setMa2Period(Math.max(1, parseInt(e.target.value) || 10))}
                      className="h-7 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">MA3周期</Label>
                    <Input
                      type="number" min={1} max={200}
                      value={ma3Period}
                      onChange={(e) => setMa3Period(Math.max(1, parseInt(e.target.value) || 20))}
                      className="h-7 text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading && (
        <div className="flex items-center justify-center py-16 text-gray-500">
          <RefreshCw className="w-5 h-5 animate-spin mr-2" />
          加载技术指标数据...
        </div>
      )}

      {!loading && history.length > 0 && (
        <>
          {/* Signal Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Card className="p-3">
              <div className="text-xs text-gray-500 mb-1">
                {replayActive ? '回放净值' : '官方净值'}
                <span className="text-gray-300 ml-1">
                  {effectiveHistory[effectiveHistory.length - 1]?.date ?? ''}
                </span>
              </div>
              <div className="text-xl font-bold">{closes[closes.length - 1]?.toFixed(4) ?? '--'}</div>
              <div className={`text-xs mt-1 ${(effectiveHistory[effectiveHistory.length - 1]?.growthRate ?? 0) >= 0 ? 'text-red-600' : 'text-green-600'}`}>
                {(effectiveHistory[effectiveHistory.length - 1]?.growthRate ?? 0) >= 0 ? '+' : ''}
                {(effectiveHistory[effectiveHistory.length - 1]?.growthRate ?? 0).toFixed(2)}%
              </div>
              {!replayActive && realtime && (() => {
                // 判断估算数据是否过时（超过6小时）
                const isStale = (() => {
                  if (!realtime.estimatedTime) return false
                  const estimatedDate = new Date(realtime.estimatedTime.replace(' ', 'T'))
                  return (Date.now() - estimatedDate.getTime()) > 6 * 60 * 60 * 1000
                })()
                return (
                  <div className="mt-2 pt-2 border-t border-gray-100">
                    <div className="text-xs text-gray-400 flex items-center gap-1">
                      {realtimeLoading
                        ? <RefreshCw className="w-3 h-3 animate-spin" />
                        : <span className={`w-1.5 h-1.5 rounded-full inline-block ${isStale ? 'bg-yellow-400' : 'bg-green-400'}`} />
                      }
                      今日估算
                      {isStale && <span className="text-yellow-500 ml-1">(数据可能已过时)</span>}
                    </div>
                    {isStale ? (
                      <div className="text-xs text-yellow-600 mt-1">
                        QDII基金估算仅在海外市场收盘时更新，当日实时数据以天天基金App为准
                      </div>
                    ) : (
                      <div className={`text-base font-semibold mt-0.5 ${realtime.estimatedChange >= 0 ? 'text-red-600' : 'text-green-600'}`}>
                        {realtime.estimatedValue.toFixed(4)}
                        <span className="text-xs ml-1">
                          {realtime.estimatedChange >= 0 ? '+' : ''}{realtime.estimatedChange.toFixed(2)}%
                        </span>
                      </div>
                    )}
                    <div className="text-xs text-gray-300 mt-0.5">{realtime.estimatedTime?.slice(11)}</div>
                  </div>
                )
              })()}
            </Card>
            <Card className="p-3">
              <div className="text-xs text-gray-500 mb-1 flex items-center gap-1">
                <Activity className="w-3 h-3" /> MACD({macdFast},{macdSlow},{macdSignalP})
              </div>
              <div className="text-sm font-medium mt-1">{signalBadge(macdSig)}</div>
              {lastDIF !== undefined && lastDEA !== undefined && (
                <div className="text-xs text-gray-400 mt-1">
                  DIF: {lastDIF?.toFixed(4)} | DEA: {lastDEA?.toFixed(4)}
                </div>
              )}
            </Card>
            <Card className="p-3">
              <div className="text-xs text-gray-500 mb-1 flex items-center gap-1">
                <TrendingUp className="w-3 h-3" /> RSI({rsiPeriod})
              </div>
              <div className="text-sm font-medium mt-1">{signalBadge(rsiSig)}</div>
              {lastRSI !== undefined && !isNaN(lastRSI) && (
                <div className="text-xs text-gray-400 mt-1">RSI: {lastRSI.toFixed(2)}</div>
              )}
            </Card>
            <Card className="p-3">
              <div className="text-xs text-gray-500 mb-1 flex items-center gap-1">
                <TrendingDown className="w-3 h-3" /> 布林({bollPeriod},{bollStdDev})
              </div>
              {bollingerResult && (
                <>
                  <div className="text-xs mt-1">
                    <span className="text-red-500">上轨: {bollingerResult.upper.filter(v => !isNaN(v)).slice(-1)[0]?.toFixed(4) ?? '--'}</span>
                  </div>
                  <div className="text-xs">
                    <span className="text-gray-600">中轨: {bollingerResult.middle.filter(v => !isNaN(v)).slice(-1)[0]?.toFixed(4) ?? '--'}</span>
                  </div>
                  <div className="text-xs">
                    <span className="text-green-500">下轨: {bollingerResult.lower.filter(v => !isNaN(v)).slice(-1)[0]?.toFixed(4) ?? '--'}</span>
                  </div>
                </>
              )}
            </Card>
          </div>

          {/* Charts */}
          <Tabs defaultValue="compare" className="space-y-3">
            <TabsList>
              <TabsTrigger value="compare">📈 价格对比</TabsTrigger>
              <TabsTrigger value="candlestick">🕯 K线图</TabsTrigger>
              <TabsTrigger value="price">净值 + 均线 + 布林</TabsTrigger>
              <TabsTrigger value="macd">MACD</TabsTrigger>
              <TabsTrigger value="rsi">RSI</TabsTrigger>
              <TabsTrigger value="valuation">📊 PE/PB估值</TabsTrigger>
            </TabsList>

            {/* ── Price Comparison Tab ── */}
            <TabsContent value="compare">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">基金价格走势对比</CardTitle>
                  <CardDescription>以各基金起始净值为基准（=100），对比涨跌幅走势</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Add compare fund */}
                  <div className="flex gap-2 items-end">
                    <div className="flex-1 space-y-1">
                      <Label className="text-xs">输入对比基金代码</Label>
                      <Input
                        placeholder="如: 000001"
                        value={compareInput}
                        onChange={(e) => setCompareInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && addCompareFund()}
                        className="h-8"
                      />
                    </div>
                    <Button size="sm" onClick={addCompareFund} disabled={compareLoading || !compareInput.trim()}>
                      {compareLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                      添加
                    </Button>
                  </div>
                  {compareError && (
                    <p className="text-xs text-red-500">{compareError}</p>
                  )}
                  {/* Fund tags */}
                  <div className="flex flex-wrap gap-2">
                    <span
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium"
                      style={{ background: `${FUND_COLORS[0]}20`, color: FUND_COLORS[0], border: `1px solid ${FUND_COLORS[0]}40` }}
                    >
                      {fund.name} ({fund.code})
                    </span>
                    {compareFunds.map((cf, i) => (
                      <span
                        key={cf.code}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium"
                        style={{ background: `${FUND_COLORS[(i + 1) % FUND_COLORS.length]}20`, color: FUND_COLORS[(i + 1) % FUND_COLORS.length], border: `1px solid ${FUND_COLORS[(i + 1) % FUND_COLORS.length]}40` }}
                      >
                        {cf.name} ({cf.code})
                        <button onClick={() => removeCompareFund(cf.code)} className="ml-1 hover:opacity-70">
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>

                  <ResponsiveContainer width="100%" height={380}>
                    <ComposedChart data={compareChartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 11 }}
                        tickLine={false}
                        interval={Math.floor(compareChartData.length / 8)}
                      />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        tickLine={false}
                        width={55}
                        tickFormatter={(v) => `${v.toFixed(1)}`}
                      />
                      <Tooltip content={<GenericTooltip />} />
                      <Legend />
                      <ReferenceLine y={100} stroke="#9ca3af" strokeDasharray="4 2" strokeWidth={1} />
                      {compareLineKeys.map((key, i) => (
                        <Line
                          key={key}
                          type="monotone"
                          dataKey={key}
                          stroke={FUND_COLORS[i % FUND_COLORS.length]}
                          strokeWidth={i === 0 ? 2 : 1.5}
                          dot={false}
                          connectNulls
                        />
                      ))}
                    </ComposedChart>
                  </ResponsiveContainer>
                  <p className="text-xs text-gray-400">Y轴 = 基准化净值（起始日 = 100），可直接比较多只基金的相对涨跌幅</p>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── Candlestick Tab ── */}
            <TabsContent value="candlestick">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">🕯 K线图 + 趋势线分析</CardTitle>
                  <CardDescription>
                    基于净值估算的蜡烛图，支持手动画趋势线
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <FundCandlestickChart
                    fund={fund}
                    historyData={replayActive ? effectiveHistory : history}
                    replayActive={replayActive}
                    replayIndex={replayIndex}
                    ma1Period={ma1Period}
                    ma2Period={ma2Period}
                    ma3Period={ma3Period}
                    bollPeriod={bollPeriod}
                    bollStdDev={bollStdDev}
                    macdFast={macdFast}
                    macdSlow={macdSlow}
                    macdSignalP={macdSignalP}
                    rsiPeriod={rsiPeriod}
                    rsiOverbought={rsiOverbought}
                    rsiOversold={rsiOversold}
                    onSeparatePanelsChange={(panels) => {
                      setShowMacdPanel(panels.macd)
                      setShowRsiPanel(panels.rsi)
                    }}
                  />

                  {/* ── Separate MACD Panel ── */}
                  {showMacdPanel && macdChartData.length > 0 && (
                    <Card className="mt-3">
                      <CardHeader className="pb-1">
                        <CardTitle className="text-sm">MACD ({macdFast},{macdSlow},{macdSignalP})</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ResponsiveContainer width="100%" height={200}>
                          <ComposedChart data={macdChartData} margin={{ top: 4, right: 20, left: 0, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                            <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false}
                              interval={Math.floor(macdChartData.length / 8)} />
                            <YAxis tick={{ fontSize: 10 }} tickLine={false} width={65}
                              tickFormatter={(v) => v.toFixed(4)} />
                            <Tooltip content={<GenericTooltip />} />
                            <Legend />
                            <ReferenceLine y={0} stroke="#9ca3af" strokeWidth={1} />
                            <Bar dataKey="柱" name="柱(DIF-DEA)" fill="#93c5fd" radius={[1, 1, 0, 0]} />
                            <Line type="monotone" dataKey="DIF" stroke="#ef4444" strokeWidth={1.5} dot={false} />
                            <Line type="monotone" dataKey="DEA" stroke="#22c55e" strokeWidth={1.5} dot={false} />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </CardContent>
                    </Card>
                  )}

                  {/* ── Separate RSI Panel ── */}
                  {showRsiPanel && rsiChartData.length > 0 && (
                    <Card className="mt-3">
                      <CardHeader className="pb-1">
                        <CardTitle className="text-sm">RSI ({rsiPeriod})</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ResponsiveContainer width="100%" height={180}>
                          <ComposedChart data={rsiChartData} margin={{ top: 4, right: 20, left: 0, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                            <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false}
                              interval={Math.floor(rsiChartData.length / 8)} />
                            <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} tickLine={false} width={40} />
                            <Tooltip content={<GenericTooltip />} />
                            <Legend />
                            <ReferenceLine y={rsiOverbought} stroke="#ef4444" strokeDasharray="4 2" strokeWidth={1.5}
                              label={{ value: `超买 ${rsiOverbought}`, position: 'right', fontSize: 10, fill: '#ef4444' }} />
                            <ReferenceLine y={50} stroke="#9ca3af" strokeDasharray="4 2" strokeWidth={1} />
                            <ReferenceLine y={rsiOversold} stroke="#22c55e" strokeDasharray="4 2" strokeWidth={1.5}
                              label={{ value: `超卖 ${rsiOversold}`, position: 'right', fontSize: 10, fill: '#22c55e' }} />
                            <Line type="monotone" dataKey={`RSI(${rsiPeriod})`} stroke="#8b5cf6" strokeWidth={2} dot={false} />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </CardContent>
                    </Card>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── Price + MA + Bollinger Tab ── */}
            <TabsContent value="price">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">净值走势 + 均线 + 布林带 (BOLL)</CardTitle>
                  <CardDescription>
                    MA{ma1Period} / MA{ma2Period} / MA{ma3Period} 均线 + 布林带({bollPeriod},{bollStdDev})
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {/* Custom clickable legend */}
                  {(() => {
                    const priceLines = [
                      { key: '净值', color: '#1e293b', dash: false },
                      { key: `MA${ma1Period}`, color: '#f59e0b', dash: false },
                      { key: `MA${ma2Period}`, color: '#8b5cf6', dash: false },
                      { key: `MA${ma3Period}`, color: '#0ea5e9', dash: false },
                      { key: '上轨', color: '#ef4444', dash: true },
                      { key: '中轨', color: '#6b7280', dash: true },
                      { key: '下轨', color: '#22c55e', dash: true },
                    ]
                    return (
                      <div className="flex flex-wrap gap-3 mb-3">
                        {priceLines.map(({ key, color, dash }) => {
                          const hidden = hiddenLines.has(key)
                          return (
                            <button
                              key={key}
                              onClick={() => toggleLine(key)}
                              className="flex items-center gap-1.5 text-xs cursor-pointer select-none transition-opacity"
                              style={{ opacity: hidden ? 0.35 : 1 }}
                            >
                              <span className="inline-flex items-center" style={{ width: 24, height: 12 }}>
                                <span
                                  style={{
                                    display: 'block',
                                    width: 20,
                                    height: 2,
                                    background: color,
                                    borderRadius: 2,
                                    ...(dash ? { backgroundImage: `repeating-linear-gradient(90deg,${color} 0,${color} 4px,transparent 4px,transparent 7px)`, background: 'none' } : {}),
                                  }}
                                />
                                <span
                                  style={{
                                    display: 'block',
                                    width: 8,
                                    height: 8,
                                    borderRadius: '50%',
                                    background: color,
                                    border: `2px solid white`,
                                    boxShadow: `0 0 0 1px ${color}`,
                                    marginLeft: -4,
                                  }}
                                />
                              </span>
                              <span style={{ color: hidden ? '#9ca3af' : '#374151' }}>{key}</span>
                            </button>
                          )
                        })}
                      </div>
                    )
                  })()}
                  <ResponsiveContainer width="100%" height={380}>
                    <ComposedChart data={priceChartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 11 }}
                        tickLine={false}
                        interval={Math.floor(priceChartData.length / 8)}
                      />
                      <YAxis
                        domain={['auto', 'auto']}
                        tick={{ fontSize: 11 }}
                        tickLine={false}
                        width={60}
                        tickFormatter={(v) => v.toFixed(3)}
                      />
                      <Tooltip content={<GenericTooltip />} />
                      {!hiddenLines.has('上轨') && <Line type="monotone" dataKey="上轨" stroke="#ef4444" strokeWidth={1} dot={false} strokeDasharray="4 2" />}
                      {!hiddenLines.has('中轨') && <Line type="monotone" dataKey="中轨" stroke="#6b7280" strokeWidth={1} dot={false} strokeDasharray="4 2" />}
                      {!hiddenLines.has('下轨') && <Line type="monotone" dataKey="下轨" stroke="#22c55e" strokeWidth={1} dot={false} strokeDasharray="4 2" />}
                      {!hiddenLines.has(`MA${ma1Period}`) && <Line type="monotone" dataKey={`MA${ma1Period}`} stroke="#f59e0b" strokeWidth={1.5} dot={false} />}
                      {!hiddenLines.has(`MA${ma2Period}`) && <Line type="monotone" dataKey={`MA${ma2Period}`} stroke="#8b5cf6" strokeWidth={1.5} dot={false} />}
                      {!hiddenLines.has(`MA${ma3Period}`) && <Line type="monotone" dataKey={`MA${ma3Period}`} stroke="#0ea5e9" strokeWidth={1.5} dot={false} />}
                      {!hiddenLines.has('净值') && <Line type="monotone" dataKey="净值" stroke="#1e293b" strokeWidth={2} dot={false} />}
                    </ComposedChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── MACD Tab ── */}
            <TabsContent value="macd">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">MACD ({macdFast},{macdSlow},{macdSignalP})</CardTitle>
                  <CardDescription>
                    快线EMA({macdFast}) - 慢线EMA({macdSlow}) = DIF；DEA为DIF的{macdSignalP}日EMA；柱 = DIF - DEA
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {macdChartData.length > 0 ? (
                    <>
                      {/* Price chart above MACD */}
                      <div className="border-b border-gray-100 pb-1">
                        <p className="text-xs text-gray-400 mb-1">净值走势</p>
                        <ResponsiveContainer width="100%" height={180}>
                          <ComposedChart data={priceChartData} margin={{ top: 4, right: 20, left: 0, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                            <XAxis
                              dataKey="date"
                              tick={{ fontSize: 10 }}
                              tickLine={false}
                              interval={Math.floor(priceChartData.length / 8)}
                            />
                            <YAxis
                              domain={['auto', 'auto']}
                              tick={{ fontSize: 10 }}
                              tickLine={false}
                              width={55}
                              tickFormatter={(v) => v.toFixed(3)}
                            />
                            <Tooltip content={<GenericTooltip />} />
                            <Line type="monotone" dataKey="净值" stroke="#1e293b" strokeWidth={1.5} dot={false} />
                            <Line type="monotone" dataKey={`MA${ma1Period}`} stroke="#f59e0b" strokeWidth={1} dot={false} />
                            <Line type="monotone" dataKey={`MA${ma2Period}`} stroke="#8b5cf6" strokeWidth={1} dot={false} />
                            <Line type="monotone" dataKey={`MA${ma3Period}`} stroke="#0ea5e9" strokeWidth={1} dot={false} />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>

                      {/* MACD chart */}
                      <ResponsiveContainer width="100%" height={280}>
                        <ComposedChart data={macdChartData} margin={{ top: 4, right: 20, left: 0, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                          <XAxis
                            dataKey="date"
                            tick={{ fontSize: 11 }}
                            tickLine={false}
                            interval={Math.floor(macdChartData.length / 8)}
                          />
                          <YAxis
                            tick={{ fontSize: 11 }}
                            tickLine={false}
                            width={65}
                            tickFormatter={(v) => v.toFixed(4)}
                          />
                          <Tooltip content={<GenericTooltip />} />
                          <Legend />
                          <ReferenceLine y={0} stroke="#9ca3af" strokeWidth={1} />
                          <Bar dataKey="柱" name="柱(DIF-DEA)" fill="#93c5fd" radius={[1, 1, 0, 0]} />
                          <Line type="monotone" dataKey="DIF" stroke="#ef4444" strokeWidth={1.5} dot={false} />
                          <Line type="monotone" dataKey="DEA" stroke="#22c55e" strokeWidth={1.5} dot={false} />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </>
                  ) : (
                    <div className="flex items-center justify-center py-16 text-gray-400 text-sm">
                      数据不足（至少需要 {minReqMACD} 个交易日数据）
                    </div>
                  )}
                  <div className="mt-3 p-3 bg-gray-50 rounded-lg text-xs text-gray-600 space-y-1">
                    <div>📌 <strong>金叉（买入信号）</strong>：DIF（红线）上穿 DEA（绿线）</div>
                    <div>📌 <strong>死叉（卖出信号）</strong>：DIF（红线）下穿 DEA（绿线）</div>
                    <div>📌 <strong>柱状图扩大</strong>：趋势增强；<strong>柱状图缩小</strong>：趋势减弱</div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── RSI Tab ── */}
            <TabsContent value="rsi">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">RSI ({rsiPeriod}) 相对强弱指标</CardTitle>
                  <CardDescription>
                    超买区 &gt;{rsiOverbought}（红色），超卖区 &lt;{rsiOversold}（绿色）
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {rsiChartData.filter((d) => d[`RSI(${rsiPeriod})`] !== null).length > 0 ? (
                    <>
                      {/* Price chart above RSI */}
                      <div className="border-b border-gray-100 pb-1">
                        <p className="text-xs text-gray-400 mb-1">净值走势</p>
                        <ResponsiveContainer width="100%" height={180}>
                          <ComposedChart data={priceChartData} margin={{ top: 4, right: 20, left: 0, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                            <XAxis
                              dataKey="date"
                              tick={{ fontSize: 10 }}
                              tickLine={false}
                              interval={Math.floor(priceChartData.length / 8)}
                            />
                            <YAxis
                              domain={['auto', 'auto']}
                              tick={{ fontSize: 10 }}
                              tickLine={false}
                              width={55}
                              tickFormatter={(v) => v.toFixed(3)}
                            />
                            <Tooltip content={<GenericTooltip />} />
                            <Line type="monotone" dataKey="净值" stroke="#1e293b" strokeWidth={1.5} dot={false} />
                            <Line type="monotone" dataKey={`MA${ma1Period}`} stroke="#f59e0b" strokeWidth={1} dot={false} />
                            <Line type="monotone" dataKey={`MA${ma2Period}`} stroke="#8b5cf6" strokeWidth={1} dot={false} />
                            <Line type="monotone" dataKey={`MA${ma3Period}`} stroke="#0ea5e9" strokeWidth={1} dot={false} />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>

                      {/* RSI chart */}
                      <ResponsiveContainer width="100%" height={260}>
                        <ComposedChart data={rsiChartData} margin={{ top: 4, right: 20, left: 0, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                          <XAxis
                            dataKey="date"
                            tick={{ fontSize: 11 }}
                            tickLine={false}
                            interval={Math.floor(rsiChartData.length / 8)}
                          />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} tickLine={false} width={40} />
                          <Tooltip content={<GenericTooltip />} />
                          <Legend />
                          <ReferenceLine y={rsiOverbought} stroke="#ef4444" strokeDasharray="4 2" strokeWidth={1.5}
                            label={{ value: `超买 ${rsiOverbought}`, position: 'right', fontSize: 10, fill: '#ef4444' }} />
                          <ReferenceLine y={50} stroke="#9ca3af" strokeDasharray="4 2" strokeWidth={1} />
                          <ReferenceLine y={rsiOversold} stroke="#22c55e" strokeDasharray="4 2" strokeWidth={1.5}
                            label={{ value: `超卖 ${rsiOversold}`, position: 'right', fontSize: 10, fill: '#22c55e' }} />
                          <Line type="monotone" dataKey={`RSI(${rsiPeriod})`} stroke="#8b5cf6" strokeWidth={2} dot={false} />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </>
                  ) : (
                    <div className="flex items-center justify-center py-16 text-gray-400 text-sm">
                      数据不足（至少需要 {rsiPeriod + 1} 个交易日数据）
                    </div>
                  )}
                  <div className="mt-3 p-3 bg-gray-50 rounded-lg text-xs text-gray-600 space-y-1">
                    <div>📌 <strong>RSI &gt; {rsiOverbought}（超买）</strong>：市场可能过热，需警惕回调风险</div>
                    <div>📌 <strong>RSI &lt; {rsiOversold}（超卖）</strong>：市场可能超跌，可能存在反弹机会</div>
                    <div>📌 <strong>RSI ≈ 50</strong>：市场处于均衡状态</div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── PE/PB Valuation Tab ── */}
            <TabsContent value="valuation">
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <CardTitle className="text-base flex items-center gap-2">
                        <BarChart2 className="w-4 h-4" /> PE/PB 历史估值分位
                      </CardTitle>
                      <CardDescription>
                        {valuationData ? `对应指数: ${valuationData.indexName}（${valuationData.indexCode}）` : '查看当前估值在历史中的位置'}
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      {[3, 5, 10].map((y) => (
                        <Button
                          key={y}
                          variant={valuationYears === y ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setValuationYears(y)}
                        >
                          {y}年
                        </Button>
                      ))}
                      <Button variant="outline" size="sm" onClick={() => fetchValuation(valuationYears)} disabled={valuationLoading}>
                        <RefreshCw className={`w-4 h-4 ${valuationLoading ? 'animate-spin' : ''}`} />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {valuationLoading && (
                    <div className="flex items-center justify-center py-16 text-gray-500">
                      <RefreshCw className="w-5 h-5 animate-spin mr-2" /> 加载PE/PB数据...
                    </div>
                  )}
                  {valuationError && !valuationLoading && (
                    <Alert variant="destructive">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>{valuationError}</AlertDescription>
                    </Alert>
                  )}
                  {!valuationLoading && valuationData && (() => {
                    const { current, data: vData } = valuationData
                    const peChartData = vData
                      .filter(d => d.pe !== null && d.pe > 0 && d.pe < 500)
                      .map(d => ({ date: d.date.slice(5), PE: parseFloat((d.pe as number).toFixed(2)) }))
                    const pbChartData = vData
                      .filter(d => d.pb !== null && d.pb > 0 && d.pb < 100)
                      .map(d => ({ date: d.date.slice(5), PB: parseFloat((d.pb as number).toFixed(2)) }))

                    const getPercentileColor = (pct: number | null) => {
                      if (pct === null) return 'text-gray-500'
                      if (pct < 20) return 'text-green-600'
                      if (pct < 40) return 'text-blue-600'
                      if (pct < 60) return 'text-yellow-600'
                      if (pct < 80) return 'text-orange-500'
                      return 'text-red-600'
                    }
                    const getPercentileBg = (pct: number | null) => {
                      if (pct === null) return 'bg-gray-100'
                      if (pct < 20) return 'bg-green-50 border-green-200'
                      if (pct < 40) return 'bg-blue-50 border-blue-200'
                      if (pct < 60) return 'bg-yellow-50 border-yellow-200'
                      if (pct < 80) return 'bg-orange-50 border-orange-200'
                      return 'bg-red-50 border-red-200'
                    }
                    const getPercentileLabel = (pct: number | null) => {
                      if (pct === null) return '--'
                      if (pct < 20) return '低估区 · 可积极布局'
                      if (pct < 40) return '偏低区 · 适合定投'
                      if (pct < 60) return '合理区 · 正常持有'
                      if (pct < 80) return '偏高区 · 控制仓位'
                      return '高估区 · 谨慎入场'
                    }

                    return (
                      <div className="space-y-6">
                        {/* Summary cards */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* PE card */}
                          <div className={`rounded-lg border p-4 ${getPercentileBg(current.pePercentile)}`}>
                            <div className="flex items-center justify-between mb-3">
                              <div className="text-sm font-semibold text-gray-700">市盈率 PE (TTM)</div>
                              {current.pePercentile !== null && (
                                <span className={`text-xs font-bold px-2 py-0.5 rounded ${getPercentileColor(current.pePercentile)} bg-white/70`}>
                                  {current.pePercentile}% 分位
                                </span>
                              )}
                            </div>
                            <div className={`text-3xl font-bold mb-1 ${getPercentileColor(current.pePercentile)}`}>
                              {current.pe?.toFixed(2) ?? '--'}
                            </div>
                            <div className="text-xs text-gray-500 mb-3">{getPercentileLabel(current.pePercentile)}</div>
                            {/* Percentile bar */}
                            {current.pePercentile !== null && (
                              <div className="space-y-1">
                                <div className="relative h-3 rounded-full overflow-hidden bg-gradient-to-r from-green-400 via-yellow-400 to-red-400">
                                  <div
                                    className="absolute top-0 h-full w-1 bg-white border border-gray-400 rounded-full shadow"
                                    style={{ left: `calc(${current.pePercentile}% - 2px)` }}
                                  />
                                </div>
                                <div className="flex justify-between text-xs text-gray-400">
                                  <span>低估 0%</span>
                                  <span>50%</span>
                                  <span>高估 100%</span>
                                </div>
                              </div>
                            )}
                            <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-gray-500">
                              <div><div className="font-medium text-gray-700">{current.peMin?.toFixed(1) ?? '--'}</div><div>历史最低</div></div>
                              <div><div className="font-medium text-gray-700">{current.peMedian?.toFixed(1) ?? '--'}</div><div>历史中位</div></div>
                              <div><div className="font-medium text-gray-700">{current.peMax?.toFixed(1) ?? '--'}</div><div>历史最高</div></div>
                            </div>
                          </div>

                          {/* PB card */}
                          <div className={`rounded-lg border p-4 ${getPercentileBg(current.pbPercentile)}`}>
                            <div className="flex items-center justify-between mb-3">
                              <div className="text-sm font-semibold text-gray-700">市净率 PB</div>
                              {current.pbPercentile !== null && (
                                <span className={`text-xs font-bold px-2 py-0.5 rounded ${getPercentileColor(current.pbPercentile)} bg-white/70`}>
                                  {current.pbPercentile}% 分位
                                </span>
                              )}
                            </div>
                            <div className={`text-3xl font-bold mb-1 ${getPercentileColor(current.pbPercentile)}`}>
                              {current.pb?.toFixed(2) ?? '--'}
                            </div>
                            <div className="text-xs text-gray-500 mb-3">{getPercentileLabel(current.pbPercentile)}</div>
                            {/* Percentile bar */}
                            {current.pbPercentile !== null && (
                              <div className="space-y-1">
                                <div className="relative h-3 rounded-full overflow-hidden bg-gradient-to-r from-green-400 via-yellow-400 to-red-400">
                                  <div
                                    className="absolute top-0 h-full w-1 bg-white border border-gray-400 rounded-full shadow"
                                    style={{ left: `calc(${current.pbPercentile}% - 2px)` }}
                                  />
                                </div>
                                <div className="flex justify-between text-xs text-gray-400">
                                  <span>低估 0%</span>
                                  <span>50%</span>
                                  <span>高估 100%</span>
                                </div>
                              </div>
                            )}
                            <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-gray-500">
                              <div><div className="font-medium text-gray-700">{current.pbMin?.toFixed(2) ?? '--'}</div><div>历史最低</div></div>
                              <div><div className="font-medium text-gray-700">{current.pbMedian?.toFixed(2) ?? '--'}</div><div>历史中位</div></div>
                              <div><div className="font-medium text-gray-700">{current.pbMax?.toFixed(2) ?? '--'}</div><div>历史最高</div></div>
                            </div>
                          </div>
                        </div>

                        {/* PE history chart */}
                        {peChartData.length > 0 && (
                          <div>
                            <div className="text-sm font-medium text-gray-700 mb-2">PE 历史走势</div>
                            <ResponsiveContainer width="100%" height={220}>
                              <ComposedChart data={peChartData} margin={{ top: 4, right: 20, left: 0, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                                <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false}
                                  interval={Math.floor(peChartData.length / 8)} />
                                <YAxis tick={{ fontSize: 10 }} tickLine={false} width={45}
                                  domain={['auto', 'auto']} tickFormatter={(v) => v.toFixed(0)} />
                                <Tooltip content={<GenericTooltip />} />
                                {current.peMean !== null && (
                                  <ReferenceLine y={current.peMean} stroke="#6b7280" strokeDasharray="4 2"
                                    label={{ value: `均值 ${current.peMean}`, position: 'right', fontSize: 10, fill: '#6b7280' }} />
                                )}
                                {current.pe !== null && (
                                  <ReferenceLine y={current.pe} stroke="#3b82f6" strokeDasharray="4 2"
                                    label={{ value: `当前 ${current.pe?.toFixed(1)}`, position: 'right', fontSize: 10, fill: '#3b82f6' }} />
                                )}
                                <Line type="monotone" dataKey="PE" stroke="#f59e0b" strokeWidth={1.5} dot={false} />
                              </ComposedChart>
                            </ResponsiveContainer>
                          </div>
                        )}

                        {/* PB history chart */}
                        {pbChartData.length > 0 && (
                          <div>
                            <div className="text-sm font-medium text-gray-700 mb-2">PB 历史走势</div>
                            <ResponsiveContainer width="100%" height={200}>
                              <ComposedChart data={pbChartData} margin={{ top: 4, right: 20, left: 0, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                                <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false}
                                  interval={Math.floor(pbChartData.length / 8)} />
                                <YAxis tick={{ fontSize: 10 }} tickLine={false} width={45}
                                  domain={['auto', 'auto']} tickFormatter={(v) => v.toFixed(2)} />
                                <Tooltip content={<GenericTooltip />} />
                                {current.pbMean !== null && (
                                  <ReferenceLine y={current.pbMean} stroke="#6b7280" strokeDasharray="4 2"
                                    label={{ value: `均值 ${current.pbMean}`, position: 'right', fontSize: 10, fill: '#6b7280' }} />
                                )}
                                {current.pb !== null && (
                                  <ReferenceLine y={current.pb} stroke="#8b5cf6" strokeDasharray="4 2"
                                    label={{ value: `当前 ${current.pb?.toFixed(2)}`, position: 'right', fontSize: 10, fill: '#8b5cf6' }} />
                                )}
                                <Line type="monotone" dataKey="PB" stroke="#8b5cf6" strokeWidth={1.5} dot={false} />
                              </ComposedChart>
                            </ResponsiveContainer>
                          </div>
                        )}

                        {/* Legend */}
                        <div className="p-3 bg-gray-50 rounded-lg text-xs text-gray-600 space-y-1">
                          <div>📌 <strong>分位 &lt; 20%（绿色）</strong>：低估区，历史上比现在便宜的时刻很少，适合积极布局</div>
                          <div>📌 <strong>分位 20~50%（蓝色）</strong>：偏低区，可定投平滑成本</div>
                          <div>📌 <strong>分位 50~70%（黄色）</strong>：合理偏高区，正常持有即可</div>
                          <div>📌 <strong>分位 &gt; 80%（红色）</strong>：高估区，历史上比现在贵的时刻不多，需谨慎加仓</div>
                          <div className="text-gray-400 pt-1">数据来源：中证指数公司 / 东方财富，仅供参考，不构成投资建议</div>
                        </div>
                      </div>
                    )
                  })()}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <p className="text-xs text-gray-400 text-right">
            {replayActive
              ? `回放至: ${effectiveHistory[effectiveHistory.length - 1]?.date ?? ''} · 第 ${replayIndex} / ${history.length} 天`
              : `共 ${history.length} 个交易日数据 · 最新: ${history[history.length - 1]?.date}`
            }
          </p>
        </>
      )}

      {!loading && history.length === 0 && !error && (
        <div className="flex items-center justify-center py-16 text-gray-400 text-sm">
          暂无数据，请点击刷新
        </div>
      )}
    </div>
  )
}
