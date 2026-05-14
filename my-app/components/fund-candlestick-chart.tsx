'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import {
  createChart,
  IChartApi,
  ISeriesApi,
  CandlestickSeries,
  LineSeries,
  HistogramSeries,
  LineStyle,
  CrosshairMode,
} from 'lightweight-charts'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { calculateMACD, calculateRSI, calculateEMA, calculateBollingerBands } from '@/lib/technical-indicators'
import { AlertCircle, RefreshCw, Pencil, Trash2, MousePointer, X } from 'lucide-react'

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

interface FundCandlestickChartProps {
  fund: CNFundInfo
  // External data + replay control (from parent)
  historyData?: FundHistoryItem[]
  replayActive?: boolean
  replayIndex?: number
  // Indicator params
  ma1Period?: number
  ma2Period?: number
  ma3Period?: number
  bollPeriod?: number
  bollStdDev?: number
  macdFast?: number
  macdSlow?: number
  macdSignalP?: number
  rsiPeriod?: number
  rsiOverbought?: number
  rsiOversold?: number
  // Callback: notify parent which indicators need separate panels
  onSeparatePanelsChange?: (panels: { macd: boolean; rsi: boolean }) => void
}

// ETF real OHLCV item from /api/etf-hist
interface ETFBar {
  time: string
  open: number
  high: number
  low: number
  close: number
  volume: number
  amount: number
}

type KLineType = 'daily' | 'weekly'

type CandleBar = { time: string; open: number; high: number; low: number; close: number }

// Detect if fund is a tradeable ETF (6-digit A-share ETF code patterns)
function detectIsETF(fund: CNFundInfo): boolean {
  const code = fund.code
  // Common ETF code patterns on SH/SZ
  if (/^(51|58|50|56|15|16|18)\d{4}$/.test(code)) return true
  // type field may contain ETF
  if (fund.type?.toLowerCase().includes('etf')) return true
  return false
}

// ─── Fund net-value candle helpers ───────────────────────────────────────────

function toDailyCandles(history: FundHistoryItem[]): CandleBar[] {
  return history.map((item, i) => {
    const close = item.netValue
    const open = i === 0 ? close : history[i - 1].netValue
    const dayChange = close - open
    const swing = Math.abs(dayChange) * 0.5 + close * 0.002
    const high = Math.max(open, close) + swing
    const low = Math.min(open, close) - swing
    return {
      time: item.date,
      open: parseFloat(open.toFixed(4)),
      high: parseFloat(high.toFixed(4)),
      low: parseFloat(low.toFixed(4)),
      close: parseFloat(close.toFixed(4)),
    }
  })
}

function toWeeklyCandles(daily: CandleBar[]): CandleBar[] {
  const weeks = new Map<string, CandleBar>()
  for (const c of daily) {
    const d = new Date(c.time)
    const day = d.getUTCDay()
    const diff = day === 0 ? -6 : 1 - day
    const mon = new Date(d)
    mon.setUTCDate(d.getUTCDate() + diff)
    const key = mon.toISOString().split('T')[0]
    if (!weeks.has(key)) {
      weeks.set(key, { time: key, open: c.open, high: c.high, low: c.low, close: c.close })
    } else {
      const w = weeks.get(key)!
      w.high = Math.max(w.high, c.high)
      w.low = Math.min(w.low, c.low)
      w.close = c.close
    }
  }
  return Array.from(weeks.values())
    .sort((a, b) => (a.time > b.time ? 1 : -1))
    .map(w => ({
      time: w.time,
      open: parseFloat(w.open.toFixed(4)),
      high: parseFloat(w.high.toFixed(4)),
      low: parseFloat(w.low.toFixed(4)),
      close: parseFloat(w.close.toFixed(4)),
    }))
}

function toFundCandles(history: FundHistoryItem[], klineType: KLineType): CandleBar[] {
  const daily = toDailyCandles(history)
  return klineType === 'weekly' ? toWeeklyCandles(daily) : daily
}

// ─── ETF weekly aggregation ──────────────────────────────────────────────────

function toETFWeekly(daily: ETFBar[]): ETFBar[] {
  const weeks = new Map<string, ETFBar>()
  for (const c of daily) {
    const d = new Date(c.time)
    const day = d.getUTCDay()
    const diff = day === 0 ? -6 : 1 - day
    const mon = new Date(d)
    mon.setUTCDate(d.getUTCDate() + diff)
    const key = mon.toISOString().split('T')[0]
    if (!weeks.has(key)) {
      weeks.set(key, { ...c, time: key })
    } else {
      const w = weeks.get(key)!
      w.high = Math.max(w.high, c.high)
      w.low = Math.min(w.low, c.low)
      w.close = c.close
      w.volume += c.volume
      w.amount += c.amount
    }
  }
  return Array.from(weeks.values()).sort((a, b) => (a.time > b.time ? 1 : -1))
}

// ─── Snap & line helpers ─────────────────────────────────────────────────────

function snapToCandle(
  candles: CandleBar[],
  clickTime: string,
  clickPrice: number,
  snapPct = 0.015
): { time: string; price: number } {
  if (candles.length === 0) return { time: clickTime, price: clickPrice }
  const idx = candles.findIndex(c => c.time >= clickTime)
  const center = idx === -1 ? candles.length - 1 : idx
  const start = Math.max(0, center - 5)
  const end = Math.min(candles.length - 1, center + 5)
  const window = candles.slice(start, end + 1)
  const tol = clickPrice * snapPct
  let bestDist = Infinity
  let snapped = { time: clickTime, price: clickPrice }
  for (const c of window) {
    for (const price of [c.high, c.low, c.close]) {
      const dist = Math.abs(price - clickPrice)
      if (dist < tol && dist < bestDist) { bestDist = dist; snapped = { time: c.time, price } }
    }
  }
  return snapped
}

function buildLinePoints(
  p1: { time: string; price: number },
  p2: { time: string; price: number },
  firstDate: string,
  lastDate: string
) {
  const toUnix = (d: string) => new Date(d).getTime() / 1000
  const t1 = toUnix(p1.time)
  const t2 = toUnix(p2.time)
  const slope = (p2.price - p1.price) / (t2 - t1)
  const extStart = toUnix(firstDate) - 365 * 24 * 3600
  const extEnd = toUnix(lastDate) + 365 * 24 * 3600
  const dayS = 24 * 3600
  const seen = new Map<string, number>()
  for (let t = extStart; t <= extEnd; t += dayS) {
    const val = p1.price + slope * (t - t1)
    const dateStr = new Date(t * 1000).toISOString().split('T')[0]
    seen.set(dateStr, parseFloat(val.toFixed(5)))
  }
  return Array.from(seen.entries())
    .sort(([a], [b]) => (a > b ? 1 : -1))
    .map(([time, value]) => ({ time: time as any, value }))
}

// ─── Types ───────────────────────────────────────────────────────────────────

type DrawMode = 'none' | 'drawing'

interface TrendLine {
  id: string
  series: ISeriesApi<'Line'>
  p1: { time: string; price: number }
  p2: { time: string; price: number }
  selected: boolean
}

// ─── Component ───────────────────────────────────────────────────────────────

export function FundCandlestickChart({
  fund,
  historyData,
  replayActive = false,
  replayIndex,
  ma1Period = 5,
  ma2Period = 10,
  ma3Period = 20,
  bollPeriod = 20,
  bollStdDev = 2,
  macdFast = 12,
  macdSlow = 26,
  macdSignalP = 9,
  rsiPeriod = 14,
  rsiOverbought = 70,
  rsiOversold = 30,
  onSeparatePanelsChange,
}: FundCandlestickChartProps) {
  const isETF = detectIsETF(fund)

  const chartContainerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null)
  const trendLinesRef = useRef<TrendLine[]>([])
  const candlesRef = useRef<CandleBar[]>([])

  // Indicator overlay refs
  const ma1SeriesRef = useRef<ISeriesApi<'Line'> | null>(null)
  const ma2SeriesRef = useRef<ISeriesApi<'Line'> | null>(null)
  const ma3SeriesRef = useRef<ISeriesApi<'Line'> | null>(null)
  const bollUpperRef = useRef<ISeriesApi<'Line'> | null>(null)
  const bollMiddleRef = useRef<ISeriesApi<'Line'> | null>(null)
  const bollLowerRef = useRef<ISeriesApi<'Line'> | null>(null)
  const macdDifRef = useRef<ISeriesApi<'Line'> | null>(null)
  const macdDeaRef = useRef<ISeriesApi<'Line'> | null>(null)
  const macdHistRef = useRef<ISeriesApi<'Histogram'> | null>(null)
  const rsiSeriesRef = useRef<ISeriesApi<'Line'> | null>(null)
  const rsiOverboughtRef = useRef<ISeriesApi<'Line'> | null>(null)
  const rsiOversoldRef = useRef<ISeriesApi<'Line'> | null>(null)
  const rsiMiddleRef = useRef<ISeriesApi<'Line'> | null>(null)

  // Indicator toggle state: 'off' | 'overlay' | 'separate'
  // 'overlay' = 叠加在主图, 'separate' = 显示在下方独立图表
  const [maMode, setMaMode] = useState<'off' | 'overlay' | 'separate'>('overlay')
  const [bollMode, setBollMode] = useState<'off' | 'overlay' | 'separate'>('off')
  const [macdMode, setMacdMode] = useState<'off' | 'overlay' | 'separate'>('separate')
  const [rsiMode, setRsiMode] = useState<'off' | 'overlay' | 'separate'>('separate')

  // Fund mode state (internal fetch, only when historyData not provided)
  const [internalHistory, setInternalHistory] = useState<FundHistoryItem[]>([])
  // ETF mode state
  const [etfBars, setEtfBars] = useState<ETFBar[]>([])

  // Use external data when provided, otherwise internal
  const history = historyData ?? internalHistory

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [period, setPeriod] = useState(365)

  const [klineType, setKlineType] = useState<KLineType>('daily')
  const [drawMode, setDrawMode] = useState<DrawMode>('none')
  const [trendLineCount, setTrendLineCount] = useState(0)
  const [selectedLineId, setSelectedLineId] = useState<string | null>(null)
  const [drawStep, setDrawStep] = useState<1 | 2>(1)
  const [snapInfo, setSnapInfo] = useState<string | null>(null)

  const historyRef = useRef<FundHistoryItem[]>([])
  useEffect(() => { historyRef.current = history }, [history])

  // Notify parent when separate panels change
  useEffect(() => {
    if (onSeparatePanelsChange) {
      onSeparatePanelsChange({
        macd: macdMode === 'separate',
        rsi: rsiMode === 'separate',
      })
    }
  }, [macdMode, rsiMode, onSeparatePanelsChange])

  const selectedLineIdRef = useRef<string | null>(null)
  useEffect(() => { selectedLineIdRef.current = selectedLineId }, [selectedLineId])

  const drawingStateRef = useRef<{
    active: boolean
    point1: { time: string; price: number } | null
    previewSeries: ISeriesApi<'Line'> | null
  }>({ active: false, point1: null, previewSeries: null })

  // ── Fetch data ──────────────────────────────────────────────────────────────

  const fetchETFData = useCallback(async (days: number) => {
    setLoading(true)
    setError('')
    try {
      const endDate = new Date().toISOString().slice(0, 10).replace(/-/g, '')
      const startMs = Date.now() - days * 24 * 3600 * 1000
      const startDate = new Date(startMs).toISOString().slice(0, 10).replace(/-/g, '')
      const resp = await fetch(
        `/api/etf-hist?code=${fund.code}&period=daily&startDate=${startDate}&endDate=${endDate}`
      )
      const data = await resp.json()
      if (!data.success) throw new Error(data.error || '获取ETF数据失败')
      setEtfBars(data.data as ETFBar[])
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取ETF数据失败')
    } finally {
      setLoading(false)
    }
  }, [fund.code])

  const fetchFundHistory = useCallback(async (days: number) => {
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
      setInternalHistory(sorted.slice(-days))
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取数据失败')
    } finally {
      setLoading(false)
    }
  }, [fund.code])

  const fetchData = useCallback((days: number) => {
    if (isETF) fetchETFData(days)
    else fetchFundHistory(days)
  }, [isETF, fetchETFData, fetchFundHistory])

  useEffect(() => { fetchData(period) }, [fetchData, period])

  // ── Init chart (with optional volume pane for ETF) ──────────────────────────

  useEffect(() => {
    if (!chartContainerRef.current) return
    if (chartRef.current) {
      chartRef.current.remove()
      chartRef.current = null
      candleSeriesRef.current = null
      volumeSeriesRef.current = null
      trendLinesRef.current = []
      setTrendLineCount(0)
      setSelectedLineId(null)
    }

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: isETF ? 480 : 400,
      layout: {
        background: { color: '#ffffff' },
        textColor: '#374151',
        fontSize: 12,
      },
      grid: {
        vertLines: { color: '#f3f4f6' },
        horzLines: { color: '#f3f4f6' },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: '#e5e7eb' },
      timeScale: {
        borderColor: '#e5e7eb',
        timeVisible: true,
        secondsVisible: false,
      },
    })

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#ef4444',
      downColor: '#22c55e',
      borderUpColor: '#ef4444',
      borderDownColor: '#22c55e',
      wickUpColor: '#ef4444',
      wickDownColor: '#22c55e',
    })
    chartRef.current = chart
    candleSeriesRef.current = candleSeries

    // Volume histogram (ETF only)
    if (isETF) {
      const volSeries = chart.addSeries(HistogramSeries, {
        color: '#93c5fd',
        priceFormat: { type: 'volume' },
        priceScaleId: 'volume',
      })
      chart.priceScale('volume').applyOptions({
        scaleMargins: { top: 0.85, bottom: 0 },
        borderVisible: false,
      })
      volumeSeriesRef.current = volSeries
    }

    // ── Overlay indicator series on main chart (only for 'overlay' mode) ──
    const maOpts = { lineWidth: 1 as const, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }
    if (maMode === 'overlay') {
      ma1SeriesRef.current = chart.addSeries(LineSeries, { ...maOpts, color: '#f59e0b', title: `MA${ma1Period}` })
      ma2SeriesRef.current = chart.addSeries(LineSeries, { ...maOpts, color: '#8b5cf6', title: `MA${ma2Period}` })
      ma3SeriesRef.current = chart.addSeries(LineSeries, { ...maOpts, color: '#0ea5e9', title: `MA${ma3Period}` })
    } else {
      ma1SeriesRef.current = null; ma2SeriesRef.current = null; ma3SeriesRef.current = null
    }

    if (bollMode === 'overlay') {
      bollUpperRef.current = chart.addSeries(LineSeries, { ...maOpts, color: '#ef4444', lineStyle: LineStyle.Dashed, lineWidth: 1, title: 'BOLL上轨' })
      bollMiddleRef.current = chart.addSeries(LineSeries, { ...maOpts, color: '#6b7280', lineStyle: LineStyle.Dashed, lineWidth: 1, title: 'BOLL中轨' })
      bollLowerRef.current = chart.addSeries(LineSeries, { ...maOpts, color: '#22c55e', lineStyle: LineStyle.Dashed, lineWidth: 1, title: 'BOLL下轨' })
    } else {
      bollUpperRef.current = null; bollMiddleRef.current = null; bollLowerRef.current = null
    }

    // MACD overlay on main chart (only when macdMode === 'overlay')
    if (macdMode === 'overlay') {
      macdDifRef.current = chart.addSeries(LineSeries, {
        color: '#ef4444', lineWidth: 2 as const, priceLineVisible: false, lastValueVisible: true,
        priceScaleId: 'macd', crosshairMarkerVisible: false, title: 'DIF',
      })
      macdDeaRef.current = chart.addSeries(LineSeries, {
        color: '#22c55e', lineWidth: 2 as const, priceLineVisible: false, lastValueVisible: true,
        priceScaleId: 'macd', crosshairMarkerVisible: false, title: 'DEA',
      })
      macdHistRef.current = chart.addSeries(HistogramSeries, {
        priceScaleId: 'macd', priceFormat: { type: 'price', precision: 4 },
      })
      chart.priceScale('macd').applyOptions({
        scaleMargins: { top: 0.8, bottom: 0 },
        borderVisible: false,
      })
    } else {
      macdDifRef.current = null; macdDeaRef.current = null; macdHistRef.current = null
    }

    // RSI overlay on main chart (only when rsiMode === 'overlay')
    if (rsiMode === 'overlay') {
      rsiSeriesRef.current = chart.addSeries(LineSeries, {
        color: '#8b5cf6', lineWidth: 2, priceLineVisible: false, lastValueVisible: true,
        priceScaleId: 'rsi', crosshairMarkerVisible: false, title: `RSI(${rsiPeriod})`,
      })
      rsiOverboughtRef.current = chart.addSeries(LineSeries, {
        color: '#ef4444', lineWidth: 1, lineStyle: LineStyle.Dashed,
        priceScaleId: 'rsi', priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
      })
      rsiOversoldRef.current = chart.addSeries(LineSeries, {
        color: '#22c55e', lineWidth: 1, lineStyle: LineStyle.Dashed,
        priceScaleId: 'rsi', priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
      })
      rsiMiddleRef.current = chart.addSeries(LineSeries, {
        color: '#9ca3af', lineWidth: 1, lineStyle: LineStyle.Dashed,
        priceScaleId: 'rsi', priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
      })
      chart.priceScale('rsi').applyOptions({
        scaleMargins: { top: 0.8, bottom: 0 },
        borderVisible: false,
        autoScale: false,
      })
    } else {
      rsiSeriesRef.current = null; rsiOverboughtRef.current = null; rsiOversoldRef.current = null; rsiMiddleRef.current = null
    }

    const ro = new ResizeObserver(() => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({ width: chartContainerRef.current.clientWidth })
      }
    })
    ro.observe(chartContainerRef.current)

    return () => {
      ro.disconnect()
      chart.remove()
      chartRef.current = null
      candleSeriesRef.current = null
      volumeSeriesRef.current = null
      ma1SeriesRef.current = null; ma2SeriesRef.current = null; ma3SeriesRef.current = null
      bollUpperRef.current = null; bollMiddleRef.current = null; bollLowerRef.current = null
      macdDifRef.current = null; macdDeaRef.current = null; macdHistRef.current = null
      rsiSeriesRef.current = null; rsiOverboughtRef.current = null; rsiOversoldRef.current = null; rsiMiddleRef.current = null
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isETF, maMode, bollMode, macdMode, rsiMode])

  // ── Update ETF candles ──────────────────────────────────────────────────────

  useEffect(() => {
    if (!isETF || !candleSeriesRef.current || etfBars.length === 0) return
    const bars = klineType === 'weekly' ? toETFWeekly(etfBars) : etfBars
    const candles: CandleBar[] = bars.map(b => ({
      time: b.time, open: b.open, high: b.high, low: b.low, close: b.close,
    }))
    candlesRef.current = candles
    candleSeriesRef.current.setData(candles.map(c => ({ ...c, time: c.time as any })))

    if (volumeSeriesRef.current) {
      volumeSeriesRef.current.setData(bars.map(b => ({
        time: b.time as any,
        value: b.volume,
        color: b.close >= b.open ? '#fca5a5' : '#86efac',
      })))
    }
    chartRef.current?.timeScale().fitContent()
  }, [isETF, etfBars, klineType])

  // ── Update fund candles + indicators ──────────────────────────────────────────

  useEffect(() => {
    if (isETF || !candleSeriesRef.current || history.length === 0) return
    const candles = toFundCandles(history, klineType)
    candlesRef.current = candles
    candleSeriesRef.current.setData(candles.map(c => ({ ...c, time: c.time as any })))

    // Compute indicators based on closes of displayed history
    const closes = history.map(h => h.netValue)

    // ── MA overlays (only when overlay mode) ──
    if (maMode === 'overlay' && ma1SeriesRef.current) {
      const ma1 = closes.length >= ma1Period ? calculateEMA(closes, ma1Period) : []
      const ma1Data: { time: any; value: number }[] = []
      candles.forEach((c, i) => {
        if (ma1[i] && !isNaN(ma1[i])) ma1Data.push({ time: c.time as any, value: parseFloat(ma1[i].toFixed(4)) })
      })
      ma1SeriesRef.current.setData(ma1Data)
    }
    if (maMode === 'overlay' && ma2SeriesRef.current) {
      const ma2 = closes.length >= ma2Period ? calculateEMA(closes, ma2Period) : []
      const ma2Data: { time: any; value: number }[] = []
      candles.forEach((c, i) => {
        if (ma2[i] && !isNaN(ma2[i])) ma2Data.push({ time: c.time as any, value: parseFloat(ma2[i].toFixed(4)) })
      })
      ma2SeriesRef.current.setData(ma2Data)
    }
    if (maMode === 'overlay' && ma3SeriesRef.current) {
      const ma3 = closes.length >= ma3Period ? calculateEMA(closes, ma3Period) : []
      const ma3Data: { time: any; value: number }[] = []
      candles.forEach((c, i) => {
        if (ma3[i] && !isNaN(ma3[i])) ma3Data.push({ time: c.time as any, value: parseFloat(ma3[i].toFixed(4)) })
      })
      ma3SeriesRef.current.setData(ma3Data)
    }

    // ── Bollinger overlays (only when overlay mode) ──
    if (bollMode === 'overlay') {
      const boll = closes.length >= bollPeriod ? calculateBollingerBands(closes, bollPeriod, bollStdDev) : null
      if (boll) {
        const bollData = (ref: ISeriesApi<'Line'> | null, arr: number[]) => {
          if (!ref) return
          const data: { time: any; value: number }[] = []
          candles.forEach((c, i) => {
            if (!isNaN(arr[i])) data.push({ time: c.time as any, value: parseFloat(arr[i].toFixed(4)) })
          })
          ref.setData(data)
        }
        bollData(bollUpperRef.current, boll.upper)
        bollData(bollMiddleRef.current, boll.middle)
        bollData(bollLowerRef.current, boll.lower)
      }
    }

    // ── MACD overlay on main chart (only when overlay mode) ──
    if (macdMode === 'overlay') {
      const minReq = macdSlow + macdSignalP
      if (closes.length >= minReq) {
        const macdResult = calculateMACD(closes, macdFast, macdSlow, macdSignalP)
        const macdData: { time: any; value: number }[] = []
        const deaData: { time: any; value: number }[] = []
        const histData: { time: any; value: number; color?: string }[] = []
        candles.forEach((c, i) => {
          if (!isNaN(macdResult.macd[i])) macdData.push({ time: c.time as any, value: parseFloat(macdResult.macd[i].toFixed(5)) })
          if (!isNaN(macdResult.signal[i])) deaData.push({ time: c.time as any, value: parseFloat(macdResult.signal[i].toFixed(5)) })
          if (!isNaN(macdResult.histogram[i])) histData.push({
            time: c.time as any,
            value: parseFloat(macdResult.histogram[i].toFixed(5)),
            color: macdResult.histogram[i] >= 0 ? '#fca5a5' : '#86efac',
          })
        })
        if (macdDifRef.current) macdDifRef.current.setData(macdData)
        if (macdDeaRef.current) macdDeaRef.current.setData(deaData)
        if (macdHistRef.current) macdHistRef.current.setData(histData)
      }
    }

    // ── RSI overlay on main chart (only when overlay mode) ──
    if (rsiMode === 'overlay' && rsiSeriesRef.current) {
      if (closes.length >= rsiPeriod + 1) {
        const rsiValues = calculateRSI(closes, rsiPeriod)
        const rsiData: { time: any; value: number }[] = []
        candles.forEach((c, i) => {
          if (!isNaN(rsiValues[i])) rsiData.push({ time: c.time as any, value: parseFloat(rsiValues[i].toFixed(2)) })
        })
        rsiSeriesRef.current.setData(rsiData)
        const obData = candles.map(c => ({ time: c.time as any, value: rsiOverbought }))
        const osData = candles.map(c => ({ time: c.time as any, value: rsiOversold }))
        const midData = candles.map(c => ({ time: c.time as any, value: 50 }))
        if (rsiOverboughtRef.current) rsiOverboughtRef.current.setData(obData)
        if (rsiOversoldRef.current) rsiOversoldRef.current.setData(osData)
        if (rsiMiddleRef.current) rsiMiddleRef.current.setData(midData)
      }
    }

    chartRef.current?.timeScale().fitContent()
  }, [isETF, history, klineType, maMode, bollMode, macdMode, rsiMode,
    ma1Period, ma2Period, ma3Period, bollPeriod, bollStdDev,
    macdFast, macdSlow, macdSignalP, rsiPeriod, rsiOverbought, rsiOversold])

  // ── Trend line helpers ──────────────────────────────────────────────────────

  const deselectLine = useCallback(() => {
    const prevId = selectedLineIdRef.current
    if (!prevId) return
    const line = trendLinesRef.current.find(l => l.id === prevId)
    if (line) { line.selected = false; line.series.applyOptions({ color: '#06b6d4', lineWidth: 2 }) }
    setSelectedLineId(null)
  }, [])

  const selectLine = useCallback((id: string) => {
    trendLinesRef.current.forEach(l => {
      if (l.selected) { l.selected = false; l.series.applyOptions({ color: '#06b6d4', lineWidth: 2 }) }
    })
    const line = trendLinesRef.current.find(l => l.id === id)
    if (line) { line.selected = true; line.series.applyOptions({ color: '#f59e0b', lineWidth: 3 }); setSelectedLineId(id) }
  }, [])

  const deleteSelectedLine = useCallback(() => {
    const id = selectedLineIdRef.current
    if (!id || !chartRef.current) return
    const idx = trendLinesRef.current.findIndex(l => l.id === id)
    if (idx === -1) return
    try { chartRef.current.removeSeries(trendLinesRef.current[idx].series) } catch (_) {}
    trendLinesRef.current.splice(idx, 1)
    setTrendLineCount(c => Math.max(0, c - 1))
    setSelectedLineId(null)
  }, [])

  const removePreview = useCallback(() => {
    const ds = drawingStateRef.current
    if (ds.previewSeries && chartRef.current) {
      try { chartRef.current.removeSeries(ds.previewSeries) } catch (_) {}
      ds.previewSeries = null
    }
  }, [])

  // ── Crosshair move → preview line ──────────────────────────────────────────

  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return

    const handleMove = (param: any) => {
      const ds = drawingStateRef.current
      if (!ds.active || !ds.point1 || !param.point || !param.time) return
      const candleSeries = candleSeriesRef.current
      if (!candleSeries) return
      const hoverPrice = candleSeries.coordinateToPrice(param.point.y)
      if (hoverPrice === null) return
      const timeStr = typeof param.time === 'string' ? param.time : String(param.time)
      const snapped = snapToCandle(candlesRef.current, timeStr, hoverPrice)
      const p1 = ds.point1
      const p2 = snapped
      if (p1.time === p2.time && p1.price === p2.price) return

      if (!ds.previewSeries) {
        ds.previewSeries = chart.addSeries(LineSeries, {
          color: '#06b6d4', lineWidth: 1, lineStyle: LineStyle.Dashed,
          priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
        })
      }
      const toUnix = (d: string) => new Date(d).getTime() / 1000
      const t1 = toUnix(p1.time); const t2 = toUnix(p2.time)
      if (t1 === t2) return
      const slope = (p2.price - p1.price) / (t2 - t1)
      const startT = Math.min(t1, t2); const endT = Math.max(t1, t2)
      const dayS = 24 * 3600
      const seen = new Map<string, number>()
      for (let t = startT; t <= endT + dayS; t += dayS) {
        const val = p1.price + slope * (t - t1)
        seen.set(new Date(t * 1000).toISOString().split('T')[0], parseFloat(val.toFixed(5)))
      }
      const pts = Array.from(seen.entries()).sort(([a], [b]) => (a > b ? 1 : -1))
        .map(([time, value]) => ({ time: time as any, value }))
      try { ds.previewSeries.setData(pts) } catch (_) {}
    }

    chart.subscribeCrosshairMove(handleMove)
    return () => chart.unsubscribeCrosshairMove(handleMove)
  }, [removePreview])

  // ── Click handler ───────────────────────────────────────────────────────────

  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return

    const handleClick = (param: any) => {
      if (!param.point || !param.time) return
      const candleSeries = candleSeriesRef.current
      if (!candleSeries) return
      const clickPrice = candleSeries.coordinateToPrice(param.point.y)
      if (clickPrice === null) return
      const timeStr = typeof param.time === 'string' ? param.time : String(param.time)

      if (drawingStateRef.current.active) {
        const snapped = snapToCandle(candlesRef.current, timeStr, clickPrice)
        const ds = drawingStateRef.current
        if (!ds.point1) {
          ds.point1 = snapped
          setDrawStep(2)
          setSnapInfo(`起点已吸附到 ${snapped.time} @ ${snapped.price.toFixed(4)}`)
        } else {
          const p1 = ds.point1; const p2 = snapped
          if (p1.time === p2.time && p1.price === p2.price) return
          removePreview()
          const lineSeries = chart.addSeries(LineSeries, {
            color: '#06b6d4', lineWidth: 2, lineStyle: LineStyle.Solid,
            priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
          })
          const bars = candlesRef.current
          const firstDate = bars.length > 0 ? bars[0].time : p1.time
          const lastDate = bars.length > 0 ? bars[bars.length - 1].time : p2.time
          lineSeries.setData(buildLinePoints(p1, p2, firstDate, lastDate))
          const id = Date.now().toString()
          trendLinesRef.current.push({ id, series: lineSeries, p1, p2, selected: false })
          setTrendLineCount(c => c + 1)
          setSnapInfo(`终点已吸附到 ${p2.time} @ ${p2.price.toFixed(4)}`)
          ds.point1 = null; setDrawStep(1)
          setTimeout(() => setSnapInfo(null), 2000)
        }
        return
      }

      // Selection mode
      let hitId: string | null = null; let minDist = Infinity
      const toUnix = (d: string) => new Date(d).getTime() / 1000
      const clickT = toUnix(timeStr)
      for (const line of trendLinesRef.current) {
        const t1 = toUnix(line.p1.time); const t2 = toUnix(line.p2.time)
        const slope = (line.p2.price - line.p1.price) / (t2 - t1)
        const linePrice = line.p1.price + slope * (clickT - t1)
        const dist = Math.abs(linePrice - clickPrice)
        if (dist / clickPrice < 0.008 && dist < minDist) { minDist = dist; hitId = line.id }
      }
      if (hitId) selectLine(hitId); else deselectLine()
    }

    chart.subscribeClick(handleClick)
    return () => chart.unsubscribeClick(handleClick)
  }, [selectLine, deselectLine, removePreview])

  // ── Keyboard shortcuts ──────────────────────────────────────────────────────

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLineIdRef.current) {
        e.preventDefault(); deleteSelectedLine()
      }
      if (e.key === 'Escape' && drawingStateRef.current.active) {
        removePreview()
        drawingStateRef.current.active = false; drawingStateRef.current.point1 = null
        setDrawMode('none'); setDrawStep(1); setSnapInfo(null)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [deleteSelectedLine, removePreview])

  // ── Actions ─────────────────────────────────────────────────────────────────

  const startDrawing = () => {
    drawingStateRef.current.active = true; drawingStateRef.current.point1 = null
    deselectLine(); setDrawMode('drawing'); setDrawStep(1); setSnapInfo(null)
  }
  const stopDrawing = () => {
    removePreview(); drawingStateRef.current.active = false; drawingStateRef.current.point1 = null
    setDrawMode('none'); setDrawStep(1); setSnapInfo(null)
  }
  const clearAllTrendlines = () => {
    const chart = chartRef.current; if (!chart) return
    trendLinesRef.current.forEach(({ series }) => { try { chart.removeSeries(series) } catch (_) {} })
    trendLinesRef.current = []; setTrendLineCount(0); setSelectedLineId(null)
    drawingStateRef.current.point1 = null
  }
  const undoLastTrendline = () => {
    const chart = chartRef.current
    if (!chart || trendLinesRef.current.length === 0) return
    const last = trendLinesRef.current.pop()!
    try { chart.removeSeries(last.series) } catch (_) {}
    setTrendLineCount(c => Math.max(0, c - 1))
    if (selectedLineId === last.id) setSelectedLineId(null)
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-3">
      {/* ETF badge */}
      {isETF && (
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded font-medium">
            ETF 真实行情
          </span>
          <span className="text-gray-400">真实 OHLCV 数据，含成交量</span>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex gap-1.5">
          {[
            { label: '90天', days: 90 },
            { label: '180天', days: 180 },
            { label: '1年', days: 365 },
            { label: '2年', days: 730 },
            { label: '3年', days: 1095 },
          ].map(({ label, days }) => (
            <Button key={days} variant={period === days ? 'default' : 'outline'} size="sm"
              onClick={() => setPeriod(days)}>{label}</Button>
          ))}
        </div>

        <div className="h-5 border-l border-gray-200" />

        {/* K-line type */}
        <div className="flex gap-1">
          <Button variant={klineType === 'daily' ? 'default' : 'outline'} size="sm"
            onClick={() => setKlineType('daily')}>日K</Button>
          <Button variant={klineType === 'weekly' ? 'default' : 'outline'} size="sm"
            onClick={() => setKlineType('weekly')}>周K</Button>
        </div>

        <div className="h-5 border-l border-gray-200" />

        {/* Indicator toggles: cycle through off → overlay → separate → off */}
        {!isETF && (
          <>
            <Button
              variant={maMode !== 'off' ? 'default' : 'outline'} size="sm"
              onClick={() => setMaMode(m => m === 'off' ? 'overlay' : m === 'overlay' ? 'separate' : 'off')}
              className="text-xs"
              title={maMode === 'off' ? '关闭' : maMode === 'overlay' ? '叠加显示' : '独立图表'}
            >
              均线 {maMode === 'overlay' ? '📈' : maMode === 'separate' ? '📊' : ''}
            </Button>
            <Button
              variant={bollMode !== 'off' ? 'default' : 'outline'} size="sm"
              onClick={() => setBollMode(m => m === 'off' ? 'overlay' : m === 'overlay' ? 'separate' : 'off')}
              className="text-xs"
              title={bollMode === 'off' ? '关闭' : bollMode === 'overlay' ? '叠加显示' : '独立图表'}
            >
              布林 {bollMode === 'overlay' ? '📈' : bollMode === 'separate' ? '📊' : ''}
            </Button>
            <Button
              variant={macdMode !== 'off' ? 'default' : 'outline'} size="sm"
              onClick={() => setMacdMode(m => m === 'off' ? 'overlay' : m === 'overlay' ? 'separate' : 'off')}
              className="text-xs"
              title={macdMode === 'off' ? '关闭' : macdMode === 'overlay' ? '叠加显示' : '独立图表'}
            >
              MACD {macdMode === 'overlay' ? '📈' : macdMode === 'separate' ? '📊' : ''}
            </Button>
            <Button
              variant={rsiMode !== 'off' ? 'default' : 'outline'} size="sm"
              onClick={() => setRsiMode(m => m === 'off' ? 'overlay' : m === 'overlay' ? 'separate' : 'off')}
              className="text-xs"
              title={rsiMode === 'off' ? '关闭' : rsiMode === 'overlay' ? '叠加显示' : '独立图表'}
            >
              RSI {rsiMode === 'overlay' ? '📈' : rsiMode === 'separate' ? '📊' : ''}
            </Button>
            <div className="h-5 border-l border-gray-200" />
          </>
        )}

        {/* Drawing tools */}
        {drawMode === 'none' ? (
          <Button variant="outline" size="sm" onClick={startDrawing}
            className="text-cyan-600 border-cyan-300 hover:bg-cyan-50">
            <Pencil className="w-4 h-4 mr-1" />画趋势线
          </Button>
        ) : (
          <Button size="sm" onClick={stopDrawing} className="bg-cyan-500 text-white hover:bg-cyan-600">
            <MousePointer className="w-4 h-4 mr-1" />
            {drawStep === 1 ? '点击起点…' : '点击终点…'}
          </Button>
        )}

        {selectedLineId && drawMode === 'none' && (
          <Button size="sm" variant="outline" onClick={deleteSelectedLine}
            className="text-red-500 border-red-300 hover:bg-red-50">
            <X className="w-4 h-4 mr-1" />删除选中
          </Button>
        )}

        {trendLineCount > 0 && (
          <>
            <Button variant="outline" size="sm" onClick={undoLastTrendline}>撤销</Button>
            <Button variant="outline" size="sm" onClick={clearAllTrendlines}
              className="text-red-500 border-red-200 hover:bg-red-50">
              <Trash2 className="w-4 h-4 mr-1" />清除全部 ({trendLineCount})
            </Button>
          </>
        )}

        <div className="ml-auto">
          <Button variant="outline" size="sm" onClick={() => fetchData(period)} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Drawing tip */}
      {drawMode === 'drawing' && (
        <div className="px-3 py-2 bg-cyan-50 border border-cyan-200 rounded-lg text-xs text-cyan-700 flex items-center gap-2">
          <Pencil className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{drawStep === 1 ? '请点击图表中的第1个位置作为趋势线起点' : '已选择起点，请点击图表中第2个位置完成趋势线'}</span>
          {snapInfo && <span className="ml-2 text-cyan-500 font-medium">✓ {snapInfo}</span>}
          <button onClick={stopDrawing} className="ml-auto underline text-cyan-500">取消</button>
        </div>
      )}

      {/* Selection tip */}
      {drawMode === 'none' && selectedLineId && (
        <div className="px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-700 flex items-center gap-2">
          <span>已选中趋势线（橙色高亮）— 按 Delete 键或点击「删除选中」按钮删除</span>
          <button onClick={deselectLine} className="ml-auto underline text-amber-500">取消选中</button>
        </div>
      )}

      {drawMode === 'none' && !selectedLineId && trendLineCount > 0 && (
        <div className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-500">
          💡 点击趋势线可选中（橙色），再按 Delete 键或「删除选中」按钮删除
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading && (
        <div className="flex items-center justify-center py-20 text-gray-400">
          <RefreshCw className="w-5 h-5 animate-spin mr-2" />
          {isETF ? '加载ETF行情数据...' : '加载K线数据...'}
        </div>
      )}

      {/* Chart */}
      <div
        ref={chartContainerRef}
        className={`w-full rounded-lg border border-gray-200 overflow-hidden ${loading ? 'hidden' : ''}`}
        style={{ cursor: drawMode === 'drawing' ? 'crosshair' : 'default' }}
      />

      <div className="flex items-center gap-4 text-xs text-gray-400 flex-wrap">
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 rounded-sm bg-red-500" /> 阳线（涨）
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 rounded-sm bg-green-500" /> 阴线（跌）
        </span>
        <span className="text-gray-300">|</span>
        {isETF
          ? <span>✅ ETF 真实行情数据（东方财富，前复权）</span>
          : <span>⚠️ K线为基于净值估算的模拟蜡烛图，仅供趋势分析参考</span>
        }
      </div>
    </div>
  )
}
