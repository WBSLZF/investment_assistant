'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
  ComposedChart, Bar, Legend,
} from 'recharts'
import { AssetSearchInput, PopularAssetsGrid } from './asset-search-input'
import {
  calculateMACD,
  calculateRSI,
  calculateEMA,
  calculateBollingerBands,
} from '@/lib/technical-indicators'
import { TrendingUp, TrendingDown, Activity, Settings2 } from 'lucide-react'

interface HistoricalDataPoint {
  date: string
  open?: number
  high?: number
  low?: number
  close: number
  volume?: number
}

interface AnalysisResult {
  symbol: string
  startDate: string
  endDate: string
  currentPrice: number
  percentiles: {
    p30: number
    p50: number
    p70: number
  }
  dataPoints: number
  historicalData: HistoricalDataPoint[]
  isMockData?: boolean
  dataSource?: string
}

const GenericTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-lg text-xs max-w-[220px]">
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

function formatDateShort(dateStr: string) {
  const d = new Date(dateStr)
  return `${d.getMonth() + 1}/${d.getDate()}`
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

export function StockAnalyzer() {
  const [symbol, setSymbol] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [recentDays, setRecentDays] = useState<number>(90) // 默认最近90天
  const [dateMode, setDateMode] = useState<'range' | 'recent'>('recent') // 日期选择模式
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [error, setError] = useState('')

  // 当切换到"最近N天"模式时，自动计算日期
  const handleRecentDaysChange = (days: number) => {
    setRecentDays(days)
    const end = new Date()
    const start = new Date()
    start.setDate(start.getDate() - days)
    
    setEndDate(end.toISOString().split('T')[0])
    setStartDate(start.toISOString().split('T')[0])
  }

  // 快捷日期按钮处理
  const handleQuickDate = (days: number) => {
    setDateMode('recent')
    handleRecentDaysChange(days)
  }

  const handleAnalyze = async () => {
    if (!symbol || !startDate || !endDate) {
      setError('请填写所有字段')
      return
    }

    // 验证日期
    const start = new Date(startDate)
    const end = new Date(endDate)
    const now = new Date()

    if (end > now) {
      setError('结束日期不能是未来日期，请选择今天或之前的日期')
      return
    }

    if (start > end) {
      setError('开始日期不能晚于结束日期')
      return
    }

    setLoading(true)
    setError('')
    setResult(null)

    try {
      const response = await fetch(`/api/stock?symbol=${symbol}&startDate=${startDate}&endDate=${endDate}`)
      
      // 检查响应类型
      const contentType = response.headers.get('content-type')
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('服务器返回了非JSON数据，可能是服务器错误。请稍后再试。')
      }

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || '分析失败')
      }

      setResult(data)
    } catch (err) {
      console.error('Analysis error:', err)
      setError(err instanceof Error ? err.message : '分析失败，请检查网络连接或稍后再试')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>股票/基金分位数分析</CardTitle>
          <CardDescription>
            搜索或输入股票/基金代码，分析指定时间段的价格分位数
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* 搜索框 */}
            <div className="space-y-2">
              <Label>搜索股票或基金</Label>
              <AssetSearchInput
                value={symbol}
                onChange={setSymbol}
                placeholder="输入中文名称（如：苹果、标普500）或代码（如：AAPL）"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">热门资产</Label>
              <PopularAssetsGrid onSelect={(asset) => setSymbol(asset.symbol)} />
            </div>

            {/* 日期选择模式切换 */}
            <div className="space-y-3">
              <Label>日期范围选择</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={dateMode === 'recent' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setDateMode('recent')}
                >
                  最近N天
                </Button>
                <Button
                  type="button"
                  variant={dateMode === 'range' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setDateMode('range')}
                >
                  自定义日期
                </Button>
              </div>

              {/* 最近N天模式 */}
              {dateMode === 'recent' && (
                <div className="space-y-3">
                  <div className="flex gap-2 flex-wrap">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleQuickDate(30)}
                    >
                      最近30天
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleQuickDate(90)}
                    >
                      最近90天
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleQuickDate(180)}
                    >
                      最近半年
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleQuickDate(365)}
                    >
                      最近1年
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleQuickDate(730)}
                    >
                      最近2年
                    </Button>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="recentDays">或自定义天数</Label>
                    <Input
                      id="recentDays"
                      type="number"
                      min="1"
                      max="3650"
                      placeholder="输入天数（如：90）"
                      value={recentDays}
                      onChange={(e) => handleRecentDaysChange(parseInt(e.target.value) || 90)}
                    />
                    <p className="text-xs text-muted-foreground">
                      已选: 最近 {recentDays} 天 ({startDate} 至 {endDate})
                    </p>
                  </div>
                </div>
              )}

              {/* 自定义日期范围模式 */}
              {dateMode === 'range' && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="startDate">开始日期</Label>
                    <Input
                      id="startDate"
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="endDate">结束日期</Label>
                    <Input
                      id="endDate"
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="symbol">已选代码</Label>
                <Input
                  id="symbol"
                  placeholder="点击上方资产或输入代码"
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                />
              </div>
              <div className="flex items-end">
                <Button 
                  onClick={handleAnalyze} 
                  disabled={loading}
                  className="w-full"
                >
                  {loading ? '分析中...' : '开始分析'}
                </Button>
              </div>
            </div>

          {error && (
            <div className="mt-4 p-4 bg-red-50 text-red-600 rounded-lg">
              {error}
            </div>
          )}
          </div>
        </CardContent>
      </Card>

      {result && (
        <StockTechnicalDashboard result={result} />
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// StockTechnicalDashboard — mirrors FundTechnicalAnalysis layout exactly
// ─────────────────────────────────────────────────────────────────────────────
function StockTechnicalDashboard({ result }: { result: AnalysisResult }) {
  const { historicalData, symbol, currentPrice, percentiles, startDate, endDate, dataPoints } = result

  // Indicator params (same as fund dashboard)
  const [showParams, setShowParams] = useState(false)
  const [macdFast, setMacdFast] = useState(12)
  const [macdSlow, setMacdSlow] = useState(26)
  const [macdSignalP, setMacdSignalP] = useState(9)
  const [rsiPeriod, setRsiPeriod] = useState(14)
  const [rsiOverbought, setRsiOverbought] = useState(70)
  const [rsiOversold, setRsiOversold] = useState(30)
  const [bollPeriod, setBollPeriod] = useState(20)
  const [bollStdDev, setBollStdDev] = useState(2)
  const [ma1Period, setMa1Period] = useState(5)
  const [ma2Period, setMa2Period] = useState(10)
  const [ma3Period, setMa3Period] = useState(20)
  const [hiddenLines, setHiddenLines] = useState<Set<string>>(new Set())
  const toggleLine = (key: string) => {
    setHiddenLines((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key); else next.add(key)
      return next
    })
  }

  const closes = historicalData.map((d) => d.close)
  const dates = historicalData.map((d) => formatDateShort(d.date))
  const fullDates = historicalData.map((d) => d.date)

  const minReqMACD = macdSlow + macdSignalP
  const macdResult = closes.length >= minReqMACD ? calculateMACD(closes, macdFast, macdSlow, macdSignalP) : null
  const rsiValues = closes.length >= rsiPeriod + 1 ? calculateRSI(closes, rsiPeriod) : []
  const bollingerResult = closes.length >= bollPeriod ? calculateBollingerBands(closes, bollPeriod, bollStdDev) : null
  const ma1 = closes.length >= ma1Period ? calculateEMA(closes, ma1Period) : []
  const ma2 = closes.length >= ma2Period ? calculateEMA(closes, ma2Period) : []
  const ma3 = closes.length >= ma3Period ? calculateEMA(closes, ma3Period) : []

  const macdSig = macdResult
    ? getMACDSignal(macdResult.macd.filter((v) => !isNaN(v)), macdResult.signal.filter((v) => !isNaN(v)))
    : null
  const rsiSig = rsiValues.length > 0 ? getRSISignal(rsiValues.filter((v) => !isNaN(v)), rsiOverbought, rsiOversold) : null
  const lastRSI = rsiValues.filter((v) => !isNaN(v)).slice(-1)[0]
  const lastDIF = macdResult?.macd.filter((v) => !isNaN(v)).slice(-1)[0]
  const lastDEA = macdResult?.signal.filter((v) => !isNaN(v)).slice(-1)[0]

  // Chart data
  const priceChartData = dates.map((d, i) => ({
    date: d,
    价格: parseFloat(closes[i].toFixed(3)),
    [`MA${ma1Period}`]: ma1[i] && !isNaN(ma1[i]) ? parseFloat(ma1[i].toFixed(3)) : null,
    [`MA${ma2Period}`]: ma2[i] && !isNaN(ma2[i]) ? parseFloat(ma2[i].toFixed(3)) : null,
    [`MA${ma3Period}`]: ma3[i] && !isNaN(ma3[i]) ? parseFloat(ma3[i].toFixed(3)) : null,
    上轨: bollingerResult && !isNaN(bollingerResult.upper[i]) ? parseFloat(bollingerResult.upper[i].toFixed(3)) : null,
    中轨: bollingerResult && !isNaN(bollingerResult.middle[i]) ? parseFloat(bollingerResult.middle[i].toFixed(3)) : null,
    下轨: bollingerResult && !isNaN(bollingerResult.lower[i]) ? parseFloat(bollingerResult.lower[i].toFixed(3)) : null,
  }))

  const macdChartData = macdResult
    ? dates.map((d, i) => ({
        date: d,
        DIF: isNaN(macdResult.macd[i]) ? null : parseFloat(macdResult.macd[i].toFixed(5)),
        DEA: isNaN(macdResult.signal[i]) ? null : parseFloat(macdResult.signal[i].toFixed(5)),
        柱: isNaN(macdResult.histogram[i]) ? null : parseFloat(macdResult.histogram[i].toFixed(5)),
      }))
    : []

  const rsiChartData = dates.map((d, i) => ({
    date: d,
    [`RSI(${rsiPeriod})`]: isNaN(rsiValues[i]) ? null : parseFloat(rsiValues[i].toFixed(2)),
  }))

  const getPositionLabel = (price: number, p30: number, p70: number) => {
    if (price <= p30) return { label: '低估区域', color: 'bg-green-500' }
    if (price >= p70) return { label: '高估区域', color: 'bg-red-500' }
    return { label: '合理区域', color: 'bg-yellow-500' }
  }
  const position = getPositionLabel(currentPrice, percentiles.p30, percentiles.p70)

  const priceLines = [
    { key: '价格', color: '#1e293b', dash: false },
    { key: `MA${ma1Period}`, color: '#f59e0b', dash: false },
    { key: `MA${ma2Period}`, color: '#8b5cf6', dash: false },
    { key: `MA${ma3Period}`, color: '#0ea5e9', dash: false },
    { key: '上轨', color: '#ef4444', dash: true },
    { key: '中轨', color: '#6b7280', dash: true },
    { key: '下轨', color: '#22c55e', dash: true },
  ]

  return (
    <div className="space-y-4">
      {/* Mock data warning banner */}
      {result.isMockData && (
        <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-300 rounded-lg">
          <span className="text-amber-500 text-lg leading-none mt-0.5">⚠️</span>
          <div>
            <p className="text-sm font-semibold text-amber-800">当前显示的是模拟数据，非真实行情</p>
            <p className="text-xs text-amber-700 mt-0.5">
              数据来源：{result.dataSource || '未知'}。可能原因：股票代码不支持、网络请求失败或接口不可用。请检查代码格式（A股如 600036.SH，港股如 1024.HK，美股如 AAPL）。
            </p>
          </div>
        </div>
      )}

      {/* Param settings button row */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="text-lg font-semibold">
            {symbol} <span className="text-gray-500 text-sm font-normal">技术指标分析</span>
          </h3>
          <p className="text-xs text-gray-400">{startDate} 至 {endDate} · {dataPoints} 个交易日</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setShowParams((p) => !p)}>
          <Settings2 className="w-4 h-4 mr-1" />
          参数设置
        </Button>
      </div>

      {/* Param panel */}
      {showParams && (
        <Card className="border-blue-200 bg-blue-50/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-900 flex items-center gap-2">
              <Settings2 className="w-4 h-4" /> 指标参数设置
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-gray-700 uppercase tracking-wide">MACD</div>
                <div className="grid grid-cols-3 gap-2">
                  <div><Label className="text-xs">快线</Label><Input type="number" min={1} max={200} value={macdFast} onChange={(e) => setMacdFast(Math.max(1, parseInt(e.target.value) || 12))} className="h-7 text-xs" /></div>
                  <div><Label className="text-xs">慢线</Label><Input type="number" min={1} max={200} value={macdSlow} onChange={(e) => setMacdSlow(Math.max(1, parseInt(e.target.value) || 26))} className="h-7 text-xs" /></div>
                  <div><Label className="text-xs">信号线</Label><Input type="number" min={1} max={50} value={macdSignalP} onChange={(e) => setMacdSignalP(Math.max(1, parseInt(e.target.value) || 9))} className="h-7 text-xs" /></div>
                </div>
                <p className="text-xs text-gray-400">默认: 12 / 26 / 9</p>
              </div>
              <div className="space-y-2">
                <div className="text-xs font-semibold text-gray-700 uppercase tracking-wide">RSI</div>
                <div className="grid grid-cols-3 gap-2">
                  <div><Label className="text-xs">周期</Label><Input type="number" min={2} max={100} value={rsiPeriod} onChange={(e) => setRsiPeriod(Math.max(2, parseInt(e.target.value) || 14))} className="h-7 text-xs" /></div>
                  <div><Label className="text-xs">超买线</Label><Input type="number" min={50} max={100} value={rsiOverbought} onChange={(e) => setRsiOverbought(Math.max(50, parseInt(e.target.value) || 70))} className="h-7 text-xs" /></div>
                  <div><Label className="text-xs">超卖线</Label><Input type="number" min={0} max={50} value={rsiOversold} onChange={(e) => setRsiOversold(Math.min(50, parseInt(e.target.value) || 30))} className="h-7 text-xs" /></div>
                </div>
                <p className="text-xs text-gray-400">默认: 14 / 70 / 30</p>
              </div>
              <div className="space-y-2">
                <div className="text-xs font-semibold text-gray-700 uppercase tracking-wide">布林带 & 均线</div>
                <div className="grid grid-cols-2 gap-2">
                  <div><Label className="text-xs">BOLL周期</Label><Input type="number" min={5} max={100} value={bollPeriod} onChange={(e) => setBollPeriod(Math.max(5, parseInt(e.target.value) || 20))} className="h-7 text-xs" /></div>
                  <div><Label className="text-xs">标准差倍数</Label><Input type="number" min={0.5} max={5} step={0.5} value={bollStdDev} onChange={(e) => setBollStdDev(Math.max(0.5, parseFloat(e.target.value) || 2))} className="h-7 text-xs" /></div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div><Label className="text-xs">MA1周期</Label><Input type="number" min={1} max={200} value={ma1Period} onChange={(e) => setMa1Period(Math.max(1, parseInt(e.target.value) || 5))} className="h-7 text-xs" /></div>
                  <div><Label className="text-xs">MA2周期</Label><Input type="number" min={1} max={200} value={ma2Period} onChange={(e) => setMa2Period(Math.max(1, parseInt(e.target.value) || 10))} className="h-7 text-xs" /></div>
                  <div><Label className="text-xs">MA3周期</Label><Input type="number" min={1} max={200} value={ma3Period} onChange={(e) => setMa3Period(Math.max(1, parseInt(e.target.value) || 20))} className="h-7 text-xs" /></div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Signal summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Price card */}
        <Card className="p-3">
          <div className="text-xs text-gray-500 mb-1">当前价格</div>
          <div className="text-xl font-bold">{currentPrice.toFixed(3)}</div>
          <div className="mt-1"><Badge className={position.color}>{position.label}</Badge></div>
          <div className="text-xs text-gray-400 mt-1">{dataPoints} 个交易日</div>
        </Card>
        {/* MACD card */}
        <Card className="p-3">
          <div className="text-xs text-gray-500 mb-1 flex items-center gap-1">
            <Activity className="w-3 h-3" /> MACD({macdFast},{macdSlow},{macdSignalP})
          </div>
          <div className="text-sm font-medium mt-1">{signalBadge(macdSig)}</div>
          {lastDIF !== undefined && lastDEA !== undefined && (
            <div className="text-xs text-gray-400 mt-1">DIF: {lastDIF?.toFixed(4)} | DEA: {lastDEA?.toFixed(4)}</div>
          )}
        </Card>
        {/* RSI card */}
        <Card className="p-3">
          <div className="text-xs text-gray-500 mb-1 flex items-center gap-1">
            <TrendingUp className="w-3 h-3" /> RSI({rsiPeriod})
          </div>
          <div className="text-sm font-medium mt-1">{signalBadge(rsiSig)}</div>
          {lastRSI !== undefined && !isNaN(lastRSI) && (
            <div className="text-xs text-gray-400 mt-1">RSI: {lastRSI.toFixed(2)}</div>
          )}
        </Card>
        {/* Bollinger card */}
        <Card className="p-3">
          <div className="text-xs text-gray-500 mb-1 flex items-center gap-1">
            <TrendingDown className="w-3 h-3" /> 布林({bollPeriod},{bollStdDev})
          </div>
          {bollingerResult && (
            <>
              <div className="text-xs mt-1"><span className="text-red-500">上轨: {bollingerResult.upper.filter(v => !isNaN(v)).slice(-1)[0]?.toFixed(3) ?? '--'}</span></div>
              <div className="text-xs"><span className="text-gray-600">中轨: {bollingerResult.middle.filter(v => !isNaN(v)).slice(-1)[0]?.toFixed(3) ?? '--'}</span></div>
              <div className="text-xs"><span className="text-green-500">下轨: {bollingerResult.lower.filter(v => !isNaN(v)).slice(-1)[0]?.toFixed(3) ?? '--'}</span></div>
            </>
          )}
        </Card>
      </div>

      {/* Charts */}
      <Tabs defaultValue="percentile" className="space-y-3">
        <TabsList>
          <TabsTrigger value="percentile">📈 分位数分析</TabsTrigger>
          <TabsTrigger value="price">价格 + 均线 + 布林</TabsTrigger>
          <TabsTrigger value="macd">MACD</TabsTrigger>
          <TabsTrigger value="rsi">RSI</TabsTrigger>
        </TabsList>

        {/* ── 分位数 ── */}
        <TabsContent value="percentile">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">价格分位数分析</CardTitle>
              <CardDescription>{startDate} 至 {endDate}，共 {dataPoints} 个交易日</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4 mb-4">
                <div className="p-4 bg-blue-50 rounded-lg">
                  <div className="text-sm text-gray-600">30分位数</div>
                  <div className="text-2xl font-bold text-blue-600">{percentiles.p30.toFixed(3)}</div>
                  <div className="text-xs text-gray-500">低估警戒线</div>
                </div>
                <div className="p-4 bg-purple-50 rounded-lg">
                  <div className="text-sm text-gray-600">50分位数（中位数）</div>
                  <div className="text-2xl font-bold text-purple-600">{percentiles.p50.toFixed(3)}</div>
                  <div className="text-xs text-gray-500">合理估值</div>
                </div>
                <div className="p-4 bg-orange-50 rounded-lg">
                  <div className="text-sm text-gray-600">70分位数</div>
                  <div className="text-2xl font-bold text-orange-600">{percentiles.p70.toFixed(3)}</div>
                  <div className="text-xs text-gray-500">高估警戒线</div>
                </div>
              </div>
              <Separator className="mb-4" />
              <ResponsiveContainer width="100%" height={380}>
                <ComposedChart data={historicalData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} interval={Math.floor(historicalData.length / 8)} tickFormatter={(v) => v.slice(5)} />
                  <YAxis domain={['auto', 'auto']} tick={{ fontSize: 11 }} tickLine={false} width={65} tickFormatter={(v) => v.toFixed(2)} />
                  <Tooltip content={<GenericTooltip />} />
                  <ReferenceLine y={percentiles.p30} stroke="#22c55e" strokeDasharray="5 5" label={{ value: `30% (${percentiles.p30.toFixed(2)})`, position: 'insideTopRight', fill: '#22c55e', fontSize: 11 }} />
                  <ReferenceLine y={percentiles.p50} stroke="#a855f7" strokeDasharray="5 5" label={{ value: `50% (${percentiles.p50.toFixed(2)})`, position: 'insideTopRight', fill: '#a855f7', fontSize: 11 }} />
                  <ReferenceLine y={percentiles.p70} stroke="#f97316" strokeDasharray="5 5" label={{ value: `70% (${percentiles.p70.toFixed(2)})`, position: 'insideTopRight', fill: '#f97316', fontSize: 11 }} />
                  <Line type="monotone" dataKey="close" stroke="#3b82f6" strokeWidth={2} dot={false} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
              <p className="text-xs text-gray-500 mt-2 flex items-center gap-4">
                <span className="flex items-center gap-1"><span className="w-4 h-0.5 bg-green-500 inline-block"></span>低估(30%)</span>
                <span className="flex items-center gap-1"><span className="w-4 h-0.5 bg-purple-500 inline-block"></span>中位(50%)</span>
                <span className="flex items-center gap-1"><span className="w-4 h-0.5 bg-orange-500 inline-block"></span>高估(70%)</span>
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── 价格 + 均线 + 布林 ── */}
        <TabsContent value="price">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">价格走势 + 均线 + 布林带 (BOLL)</CardTitle>
              <CardDescription>MA{ma1Period} / MA{ma2Period} / MA{ma3Period} 均线 + 布林带({bollPeriod},{bollStdDev})</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-3 mb-3">
                {priceLines.map(({ key, color, dash }) => {
                  const hidden = hiddenLines.has(key)
                  return (
                    <button key={key} onClick={() => toggleLine(key)}
                      className="flex items-center gap-1.5 text-xs cursor-pointer select-none transition-opacity"
                      style={{ opacity: hidden ? 0.35 : 1 }}>
                      <span className="inline-flex items-center" style={{ width: 24, height: 12 }}>
                        <span style={{ display: 'block', width: 20, height: 2, background: color, borderRadius: 2,
                          ...(dash ? { backgroundImage: `repeating-linear-gradient(90deg,${color} 0,${color} 4px,transparent 4px,transparent 7px)`, background: 'none' } : {}) }} />
                        <span style={{ display: 'block', width: 8, height: 8, borderRadius: '50%', background: color, border: '2px solid white', boxShadow: `0 0 0 1px ${color}`, marginLeft: -4 }} />
                      </span>
                      <span style={{ color: hidden ? '#9ca3af' : '#374151' }}>{key}</span>
                    </button>
                  )
                })}
              </div>
              <ResponsiveContainer width="100%" height={380}>
                <ComposedChart data={priceChartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} interval={Math.floor(priceChartData.length / 8)} />
                  <YAxis domain={['auto', 'auto']} tick={{ fontSize: 11 }} tickLine={false} width={65} tickFormatter={(v) => v.toFixed(3)} />
                  <Tooltip content={<GenericTooltip />} />
                  {!hiddenLines.has('上轨') && <Line type="monotone" dataKey="上轨" stroke="#ef4444" strokeWidth={1} dot={false} strokeDasharray="4 2" isAnimationActive={false} />}
                  {!hiddenLines.has('中轨') && <Line type="monotone" dataKey="中轨" stroke="#6b7280" strokeWidth={1} dot={false} strokeDasharray="4 2" isAnimationActive={false} />}
                  {!hiddenLines.has('下轨') && <Line type="monotone" dataKey="下轨" stroke="#22c55e" strokeWidth={1} dot={false} strokeDasharray="4 2" isAnimationActive={false} />}
                  {!hiddenLines.has(`MA${ma1Period}`) && <Line type="monotone" dataKey={`MA${ma1Period}`} stroke="#f59e0b" strokeWidth={1.5} dot={false} isAnimationActive={false} />}
                  {!hiddenLines.has(`MA${ma2Period}`) && <Line type="monotone" dataKey={`MA${ma2Period}`} stroke="#8b5cf6" strokeWidth={1.5} dot={false} isAnimationActive={false} />}
                  {!hiddenLines.has(`MA${ma3Period}`) && <Line type="monotone" dataKey={`MA${ma3Period}`} stroke="#0ea5e9" strokeWidth={1.5} dot={false} isAnimationActive={false} />}
                  {!hiddenLines.has('价格') && <Line type="monotone" dataKey="价格" stroke="#1e293b" strokeWidth={2} dot={false} isAnimationActive={false} />}
                </ComposedChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── MACD ── */}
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
                  <div className="border-b border-gray-100 pb-1">
                    <p className="text-xs text-gray-400 mb-1">价格走势</p>
                    <ResponsiveContainer width="100%" height={180}>
                      <ComposedChart data={priceChartData} margin={{ top: 4, right: 20, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} interval={Math.floor(priceChartData.length / 8)} />
                        <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10 }} tickLine={false} width={60} tickFormatter={(v) => v.toFixed(3)} />
                        <Tooltip content={<GenericTooltip />} />
                        <Line type="monotone" dataKey="价格" stroke="#1e293b" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                        <Line type="monotone" dataKey={`MA${ma1Period}`} stroke="#f59e0b" strokeWidth={1} dot={false} isAnimationActive={false} />
                        <Line type="monotone" dataKey={`MA${ma2Period}`} stroke="#8b5cf6" strokeWidth={1} dot={false} isAnimationActive={false} />
                        <Line type="monotone" dataKey={`MA${ma3Period}`} stroke="#0ea5e9" strokeWidth={1} dot={false} isAnimationActive={false} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                  <ResponsiveContainer width="100%" height={280}>
                    <ComposedChart data={macdChartData} margin={{ top: 4, right: 20, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} interval={Math.floor(macdChartData.length / 8)} />
                      <YAxis tick={{ fontSize: 11 }} tickLine={false} width={70} tickFormatter={(v) => v.toFixed(4)} />
                      <Tooltip content={<GenericTooltip />} />
                      <Legend />
                      <ReferenceLine y={0} stroke="#9ca3af" strokeWidth={1} />
                      <Bar dataKey="柱" name="柱(DIF-DEA)" fill="#93c5fd" radius={[1, 1, 0, 0]} isAnimationActive={false} />
                      <Line type="monotone" dataKey="DIF" stroke="#ef4444" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                      <Line type="monotone" dataKey="DEA" stroke="#22c55e" strokeWidth={1.5} dot={false} isAnimationActive={false} />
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

        {/* ── RSI ── */}
        <TabsContent value="rsi">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">RSI ({rsiPeriod}) 相对强弱指标</CardTitle>
              <CardDescription>超买区 &gt;{rsiOverbought}（红色），超卖区 &lt;{rsiOversold}（绿色）</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {rsiChartData.filter((d) => d[`RSI(${rsiPeriod})`] !== null).length > 0 ? (
                <>
                  <div className="border-b border-gray-100 pb-1">
                    <p className="text-xs text-gray-400 mb-1">价格走势</p>
                    <ResponsiveContainer width="100%" height={180}>
                      <ComposedChart data={priceChartData} margin={{ top: 4, right: 20, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} interval={Math.floor(priceChartData.length / 8)} />
                        <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10 }} tickLine={false} width={60} tickFormatter={(v) => v.toFixed(3)} />
                        <Tooltip content={<GenericTooltip />} />
                        <Line type="monotone" dataKey="价格" stroke="#1e293b" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                        <Line type="monotone" dataKey={`MA${ma1Period}`} stroke="#f59e0b" strokeWidth={1} dot={false} isAnimationActive={false} />
                        <Line type="monotone" dataKey={`MA${ma2Period}`} stroke="#8b5cf6" strokeWidth={1} dot={false} isAnimationActive={false} />
                        <Line type="monotone" dataKey={`MA${ma3Period}`} stroke="#0ea5e9" strokeWidth={1} dot={false} isAnimationActive={false} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                  <ResponsiveContainer width="100%" height={260}>
                    <ComposedChart data={rsiChartData} margin={{ top: 4, right: 20, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} interval={Math.floor(rsiChartData.length / 8)} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} tickLine={false} width={40} />
                      <Tooltip content={<GenericTooltip />} />
                      <Legend />
                      <ReferenceLine y={rsiOverbought} stroke="#ef4444" strokeDasharray="4 2" strokeWidth={1.5}
                        label={{ value: `超买 ${rsiOverbought}`, position: 'right', fontSize: 10, fill: '#ef4444' }} />
                      <ReferenceLine y={50} stroke="#9ca3af" strokeDasharray="4 2" strokeWidth={1} />
                      <ReferenceLine y={rsiOversold} stroke="#22c55e" strokeDasharray="4 2" strokeWidth={1.5}
                        label={{ value: `超卖 ${rsiOversold}`, position: 'right', fontSize: 10, fill: '#22c55e' }} />
                      <Line type="monotone" dataKey={`RSI(${rsiPeriod})`} stroke="#8b5cf6" strokeWidth={2} dot={false} isAnimationActive={false} />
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
      </Tabs>

      <p className="text-xs text-gray-400 text-right">
        共 {dataPoints} 个交易日数据 · 最新: {historicalData[historicalData.length - 1]?.date}
      </p>
    </div>
  )
}