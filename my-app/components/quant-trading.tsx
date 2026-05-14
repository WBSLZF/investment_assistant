'use client'

import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { DateRangeSelector } from '@/components/ui/date-range-selector'
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Area,
  AreaChart,
  Bar
} from 'recharts'
import { 
  Play, 
  Plus, 
  Trash2, 
  Settings, 
  TrendingUp, 
  TrendingDown,
  Activity,
  BarChart3,
  Bell,
  RefreshCw,
  Search,
  AlertTriangle
} from 'lucide-react'

interface Strategy {
  id: string
  name: string
  description?: string
  symbol: string
  strategyType: string
  parameters: string
  isActive: boolean
  createdAt: string
  backtests?: BacktestResult[]
}

interface BacktestResult {
  id: string
  totalReturn: number
  annualizedReturn: number
  maxDrawdown: number
  sharpeRatio: number
  winRate: number
  totalTrades: number
  createdAt: string
}

interface BacktestDetail {
  result: {
    trades: any[]
    equityCurve: { date: string; equity: number }[]
    metrics: {
      totalReturn: number
      annualizedReturn: number
      maxDrawdown: number
      sharpeRatio: number
      winRate: number
      profitFactor: number
      totalTrades: number
      winningTrades: number
      losingTrades: number
      avgWin: number
      avgLoss: number
    }
  }
  signals: any[]
  isMockData?: boolean
  dataSource?: string
}

const STRATEGY_TYPES = [
  { value: 'MA_CROSS', label: '均线交叉 (MA Cross)', description: '短期均线上穿/下穿长期均线产生买卖信号' },
  { value: 'MACD', label: 'MACD 指标', description: 'MACD线与信号线交叉产生买卖信号' },
  { value: 'RSI', label: 'RSI 超买超卖', description: 'RSI进入超买/超卖区域后反转产生信号' },
  { value: 'COMBINED', label: '多指标共振', description: '多个指标同时发出信号时产生交易信号' }
]

// 基金搜索输入组件
interface FundSearchInputProps {
  value: string
  onChange: (symbol: string) => void
}

function FundSearchInput({ value, onChange }: FundSearchInputProps) {
  const [searchTerm, setSearchTerm] = useState(value)
  const [suggestions, setSuggestions] = useState<any[]>([])
  const [showDropdown, setShowDropdown] = useState(false)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // 点击外部关闭下拉框
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current && 
        !dropdownRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setShowDropdown(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // 搜索基金
  useEffect(() => {
    const fetchSuggestions = async () => {
      if (!searchTerm || searchTerm.length < 1) {
        // 如果没有输入，显示热门基金
        setLoading(true)
        try {
          const response = await fetch('/api/cn-fund-search?popular=true&limit=10')
          const data = await response.json()
          if (data.success) {
            setSuggestions(data.results)
          }
        } catch (error) {
          console.error('Failed to fetch popular funds:', error)
        } finally {
          setLoading(false)
        }
        return
      }

      // 搜索基金
      setLoading(true)
      try {
        const response = await fetch(`/api/cn-fund-search?q=${encodeURIComponent(searchTerm)}&limit=10`)
        const data = await response.json()
        if (data.success) {
          setSuggestions(data.results)
        }
      } catch (error) {
        console.error('Failed to search funds:', error)
        setSuggestions([])
      } finally {
        setLoading(false)
      }
    }

    const debounceTimer = setTimeout(fetchSuggestions, 300)
    return () => clearTimeout(debounceTimer)
  }, [searchTerm])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value
    setSearchTerm(newValue)
    setShowDropdown(true)
  }

  const handleSelectFund = (fund: any) => {
    setSearchTerm(`${fund.name} (${fund.code})`)
    onChange(fund.code)
    setShowDropdown(false)
  }

  return (
    <div className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          ref={inputRef}
          placeholder="输入基金名称或代码，如：招商中证白酒"
          value={searchTerm}
          onChange={handleInputChange}
          onFocus={() => setShowDropdown(true)}
          className="pl-9"
        />
      </div>

      {showDropdown && (
        <div
          ref={dropdownRef}
          className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-[300px] overflow-y-auto"
        >
          {loading ? (
            <div className="p-4 text-center text-sm text-gray-500">
              搜索中...
            </div>
          ) : suggestions.length === 0 ? (
            <div className="p-4 text-center text-sm text-gray-500">
              {searchTerm ? '未找到相关基金' : '暂无热门基金'}
            </div>
          ) : (
            <>
              {!searchTerm && (
                <div className="px-3 py-2 text-xs font-medium text-gray-500 bg-gray-50 border-b">
                  热门基金
                </div>
              )}
              {suggestions.map((fund) => (
                <div
                  key={fund.code}
                  className="px-3 py-2.5 hover:bg-gray-50 cursor-pointer border-b last:border-b-0"
                  onClick={() => handleSelectFund(fund)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm truncate">
                        {fund.name}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-gray-500">{fund.code}</span>
                        {fund.type && (
                          <Badge variant="secondary" className="text-xs px-1.5 py-0">
                            {fund.type}
                          </Badge>
                        )}
                      </div>
                    </div>
                    {fund.nav && (
                      <div className="ml-3 text-right">
                        <div className="text-sm font-medium">
                          ¥{fund.nav.toFixed(4)}
                        </div>
                        {fund.change !== undefined && (
                          <div className={`text-xs ${fund.change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {fund.change >= 0 ? '+' : ''}{(fund.change * 100).toFixed(2)}%
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function QuantTrading() {
  const [strategies, setStrategies] = useState<Strategy[]>([])
  const [selectedStrategy, setSelectedStrategy] = useState<Strategy | null>(null)
  const [backtestResult, setBacktestResult] = useState<BacktestDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('strategies')

  // 表单状态
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    symbol: '',
    strategyType: 'MA_CROSS',
    parameters: {}
  })

  // 回测配置
  const [backtestConfig, setBacktestConfig] = useState({
    startDate: '',
    endDate: '',
    initialCapital: 100000,
    positionSize: 0.2,
    stopLoss: 0.05,
    takeProfit: 0.1
  })

  useEffect(() => {
    fetchStrategies()
  }, [])

  const fetchStrategies = async () => {
    try {
      const response = await fetch('/api/strategy')
      const data = await response.json()
      if (response.ok) {
        setStrategies(data)
      }
    } catch (error) {
      console.error('Error fetching strategies:', error)
    }
  }

  const handleCreateStrategy = async () => {
    if (!formData.name || !formData.symbol) {
      alert('请填写策略名称和交易标的')
      return
    }

    setLoading(true)
    try {
      const response = await fetch('/api/strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })

      if (response.ok) {
        await fetchStrategies()
        setFormData({
          name: '',
          description: '',
          symbol: '',
          strategyType: 'MA_CROSS',
          parameters: {}
        })
      }
    } catch (error) {
      console.error('Error creating strategy:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteStrategy = async (id: string) => {
    if (!confirm('确定要删除这个策略吗？')) return

    try {
      const response = await fetch(`/api/strategy?id=${id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        await fetchStrategies()
        if (selectedStrategy?.id === id) {
          setSelectedStrategy(null)
        }
      }
    } catch (error) {
      console.error('Error deleting strategy:', error)
    }
  }

  const handleRunBacktest = async () => {
    if (!selectedStrategy) return

    setLoading(true)
    try {
      const response = await fetch('/api/backtest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strategyId: selectedStrategy.id,
          symbol: selectedStrategy.symbol,
          strategyType: selectedStrategy.strategyType,
          parameters: JSON.parse(selectedStrategy.parameters || '{}'),
          startDate: backtestConfig.startDate,
          endDate: backtestConfig.endDate,
          config: {
            initialCapital: backtestConfig.initialCapital,
            positionSize: backtestConfig.positionSize,
            stopLoss: backtestConfig.stopLoss,
            takeProfit: backtestConfig.takeProfit
          }
        })
      })

      const data = await response.json()
      if (response.ok) {
        setBacktestResult(data)
        setActiveTab('backtest')
      }
    } catch (error) {
      console.error('Error running backtest:', error)
    } finally {
      setLoading(false)
    }
  }

  const getStrategyTypeLabel = (type: string) => {
    return STRATEGY_TYPES.find(t => t.value === type)?.label || type
  }

  const getPerformanceColor = (value: number) => {
    if (value > 0) return 'text-green-600'
    if (value < 0) return 'text-red-600'
    return 'text-gray-600'
  }

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="strategies">策略管理</TabsTrigger>
          <TabsTrigger value="backtest">回测分析</TabsTrigger>
          <TabsTrigger value="signals">交易信号</TabsTrigger>
        </TabsList>

        {/* 策略管理 */}
        <TabsContent value="strategies" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 创建策略 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="h-5 w-5" />
                  创建新策略
                </CardTitle>
                <CardDescription>
                  配置您的量化交易策略参数
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>策略名称</Label>
                  <Input
                    placeholder="如：双均线策略"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label>交易标的</Label>
                  <FundSearchInput
                    value={formData.symbol}
                    onChange={(symbol) => setFormData({ ...formData, symbol })}
                  />
                </div>

                <div className="space-y-2">
                  <Label>策略类型</Label>
                  <Select
                    value={formData.strategyType}
                    onValueChange={(value) => setFormData({ ...formData, strategyType: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STRATEGY_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-gray-500">
                    {STRATEGY_TYPES.find(t => t.value === formData.strategyType)?.description}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>策略描述（可选）</Label>
                  <Textarea
                    placeholder="描述您的交易策略逻辑..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>

                <Button 
                  onClick={handleCreateStrategy} 
                  disabled={loading}
                  className="w-full"
                >
                  {loading ? '创建中...' : '创建策略'}
                </Button>
              </CardContent>
            </Card>

            {/* 策略列表 */}
            <Card>
              <CardHeader>
                <CardTitle>我的策略</CardTitle>
                <CardDescription>
                  已创建的量化交易策略
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 max-h-[500px] overflow-y-auto">
                  {strategies.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      暂无策略，请创建一个新策略
                    </div>
                  ) : (
                    strategies.map((strategy) => (
                      <div
                        key={strategy.id}
                        className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                          selectedStrategy?.id === strategy.id 
                            ? 'border-blue-500 bg-blue-50' 
                            : 'hover:bg-gray-50'
                        }`}
                        onClick={() => setSelectedStrategy(strategy)}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <h4 className="font-medium">{strategy.name}</h4>
                              <Badge variant={strategy.isActive ? 'default' : 'secondary'}>
                                {strategy.isActive ? '启用' : '停用'}
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-500 mt-1">
                              {strategy.symbol} · {getStrategyTypeLabel(strategy.strategyType)}
                            </p>
                            {strategy.backtests && strategy.backtests.length > 0 && (
                              <div className="flex items-center gap-4 mt-2 text-sm">
                                <span className={getPerformanceColor(strategy.backtests[0].totalReturn)}>
                                  收益率: {(strategy.backtests[0].totalReturn * 100).toFixed(2)}%
                                </span>
                                <span className="text-gray-500">
                                  胜率: {(strategy.backtests[0].winRate * 100).toFixed(1)}%
                                </span>
                              </div>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDeleteStrategy(strategy.id)
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* 回测分析 */}
        <TabsContent value="backtest" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                策略回测
              </CardTitle>
              <CardDescription>
                {selectedStrategy 
                  ? `正在回测: ${selectedStrategy.name} (${selectedStrategy.symbol})`
                  : '请先在"策略管理"中选择一个策略'
                }
              </CardDescription>
            </CardHeader>
            <CardContent>
              {selectedStrategy ? (
                <div className="space-y-4">
                  {/* 日期范围选择 */}
                  <div className="space-y-2">
                    <Label>日期范围选择</Label>
                    <DateRangeSelector
                      defaultDays={90}
                      onDateRangeChange={(startDate, endDate) => {
                        setBacktestConfig({
                          ...backtestConfig,
                          startDate,
                          endDate
                        })
                      }}
                    />
                  </div>

                  <Separator />

                  {/* 其他配置 */}
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label>初始资金</Label>
                      <Input
                        type="number"
                        value={backtestConfig.initialCapital}
                        onChange={(e) => setBacktestConfig({ ...backtestConfig, initialCapital: Number(e.target.value) })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>仓位比例</Label>
                      <Input
                        type="number"
                        step="0.1"
                        max="1"
                        min="0"
                        value={backtestConfig.positionSize}
                        onChange={(e) => setBacktestConfig({ ...backtestConfig, positionSize: Number(e.target.value) })}
                      />
                    </div>
                  </div>

                  <Button 
                    onClick={handleRunBacktest} 
                    disabled={loading || !backtestConfig.startDate || !backtestConfig.endDate}
                    className="w-full"
                  >
                    <Play className="h-4 w-4 mr-2" />
                    {loading ? '回测中...' : '开始回测'}
                  </Button>

                  {backtestResult && (
                    <div className="space-y-6 mt-6">
                      {/* 数据源警告 */}
                      {backtestResult.isMockData && (
                        <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg flex items-start gap-3">
                          <AlertTriangle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                          <div className="flex-1">
                            <h4 className="font-medium text-yellow-800">使用模拟数据</h4>
                            <p className="text-sm text-yellow-700 mt-1">
                              无法获取真实历史数据，当前回测结果基于模拟数据生成。
                              {backtestResult.dataSource && (
                                <span className="block mt-1">数据源: {backtestResult.dataSource}</span>
                              )}
                            </p>
                            <p className="text-xs text-yellow-600 mt-2">
                              ⚠️ 模拟数据仅供测试使用，不能作为实际投资决策依据
                            </p>
                          </div>
                        </div>
                      )}

                      {/* 真实数据标识 */}
                      {!backtestResult.isMockData && backtestResult.dataSource && (
                        <div className="p-3 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2">
                          <div className="h-2 w-2 bg-green-500 rounded-full"></div>
                          <span className="text-sm text-green-700">
                            使用真实数据 · {backtestResult.dataSource}
                          </span>
                        </div>
                      )}

                      {/* 绩效指标 */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="p-4 bg-blue-50 rounded-lg">
                          <div className="text-sm text-gray-600">总收益率</div>
                          <div className={`text-2xl font-bold ${getPerformanceColor(backtestResult.result.metrics.totalReturn)}`}>
                            {(backtestResult.result.metrics.totalReturn * 100).toFixed(2)}%
                          </div>
                        </div>
                        <div className="p-4 bg-purple-50 rounded-lg">
                          <div className="text-sm text-gray-600">年化收益率</div>
                          <div className={`text-2xl font-bold ${getPerformanceColor(backtestResult.result.metrics.annualizedReturn)}`}>
                            {(backtestResult.result.metrics.annualizedReturn * 100).toFixed(2)}%
                          </div>
                        </div>
                        <div className="p-4 bg-red-50 rounded-lg">
                          <div className="text-sm text-gray-600">最大回撤</div>
                          <div className="text-2xl font-bold text-red-600">
                            {(backtestResult.result.metrics.maxDrawdown * 100).toFixed(2)}%
                          </div>
                        </div>
                        <div className="p-4 bg-green-50 rounded-lg">
                          <div className="text-sm text-gray-600">夏普比率</div>
                          <div className="text-2xl font-bold text-green-600">
                            {backtestResult.result.metrics.sharpeRatio.toFixed(2)}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="p-4 bg-gray-50 rounded-lg">
                          <div className="text-sm text-gray-600">胜率</div>
                          <div className="text-xl font-bold">
                            {(backtestResult.result.metrics.winRate * 100).toFixed(1)}%
                          </div>
                        </div>
                        <div className="p-4 bg-gray-50 rounded-lg">
                          <div className="text-sm text-gray-600">盈亏比</div>
                          <div className="text-xl font-bold">
                            {backtestResult.result.metrics.profitFactor.toFixed(2)}
                          </div>
                        </div>
                        <div className="p-4 bg-gray-50 rounded-lg">
                          <div className="text-sm text-gray-600">总交易次数</div>
                          <div className="text-xl font-bold">
                            {backtestResult.result.metrics.totalTrades}
                          </div>
                        </div>
                        <div className="p-4 bg-gray-50 rounded-lg">
                          <div className="text-sm text-gray-600">盈亏次数</div>
                          <div className="text-xl font-bold">
                            {backtestResult.result.metrics.winningTrades}/{backtestResult.result.metrics.losingTrades}
                          </div>
                        </div>
                      </div>

                      {/* 权益曲线 */}
                      <Card>
                        <CardHeader>
                          <CardTitle>权益曲线</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="h-[300px]">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={backtestResult.result.equityCurve}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis 
                                  dataKey="date" 
                                  tickFormatter={(value) => value.slice(5)}
                                />
                                <YAxis />
                                <Tooltip 
                                  formatter={(value) => [`$${Number(value).toFixed(2)}`, '权益']}
                                  labelFormatter={(label) => `日期: ${label}`}
                                />
                                <Area
                                  type="monotone"
                                  dataKey="equity"
                                  stroke="#2563eb"
                                  fill="#3b82f6"
                                  fillOpacity={0.3}
                                />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>
                        </CardContent>
                      </Card>

                      {/* 交易记录 */}
                      <Card>
                        <CardHeader>
                          <CardTitle>交易记录</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="max-h-[300px] overflow-y-auto space-y-2">
                            {backtestResult.result.trades.map((trade, index) => (
                              <div
                                key={index}
                                className={`p-3 rounded-lg flex items-center justify-between ${
                                  trade.pnl >= 0 ? 'bg-green-50' : 'bg-red-50'
                                }`}
                              >
                                <div>
                                  <div className="font-medium">
                                    {trade.entryDate} → {trade.exitDate}
                                  </div>
                                  <div className="text-sm text-gray-500">
                                    买入: ${trade.entryPrice.toFixed(2)} → 卖出: ${trade.exitPrice.toFixed(2)}
                                  </div>
                                  <div className="text-xs text-gray-400">
                                    原因: {trade.exitReason}
                                  </div>
                                </div>
                                <div className={`font-bold ${trade.pnl >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                  {trade.pnl >= 0 ? '+' : ''}${trade.pnl.toFixed(2)}
                                </div>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <BarChart3 className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>请先选择一个策略进行回测</p>
                  <Button 
                    variant="outline" 
                    className="mt-4"
                    onClick={() => setActiveTab('strategies')}
                  >
                    去创建策略
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 交易信号 */}
        <TabsContent value="signals" className="space-y-4">
          <TradingSignals strategies={strategies} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

// 交易信号组件
function TradingSignals({ strategies }: { strategies: Strategy[] }) {
  const [signals, setSignals] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedSymbol, setSelectedSymbol] = useState('')

  const fetchSignals = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/signals?active=true')
      const data = await response.json()
      if (response.ok) {
        setSignals(data)
      }
    } catch (error) {
      console.error('Error fetching signals:', error)
    } finally {
      setLoading(false)
    }
  }

  const generateSignals = async (strategy: Strategy) => {
    setLoading(true)
    try {
      const response = await fetch('/api/signals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strategyId: strategy.id,
          symbol: strategy.symbol,
          strategyType: strategy.strategyType,
          parameters: JSON.parse(strategy.parameters || '{}')
        })
      })

      if (response.ok) {
        await fetchSignals()
      }
    } catch (error) {
      console.error('Error generating signals:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSignals()
  }, [])

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            实时交易信号
          </CardTitle>
          <CardDescription>
            基于策略生成的最新买卖信号
          </CardDescription>
        </CardHeader>
        <CardContent>
          {signals.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Activity className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>暂无活跃信号</p>
              <p className="text-sm mt-2">点击右侧"生成信号"按钮获取最新信号</p>
            </div>
          ) : (
            <div className="space-y-3">
              {signals.map((signal) => (
                <div
                  key={signal.id}
                  className={`p-4 border rounded-lg ${
                    signal.signalType === 'BUY' 
                      ? 'border-green-500 bg-green-50' 
                      : signal.signalType === 'SELL'
                      ? 'border-red-500 bg-red-50'
                      : 'border-gray-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge className={signal.signalType === 'BUY' ? 'bg-green-500' : 'bg-red-500'}>
                          {signal.signalType === 'BUY' ? '买入' : '卖出'}
                        </Badge>
                        <span className="font-medium">{signal.symbol}</span>
                        <span className="text-sm text-gray-500">
                          {signal.strategy?.name}
                        </span>
                      </div>
                      <div className="text-sm text-gray-600 mt-1">
                        建议价格: ${signal.price.toFixed(2)}
                      </div>
                      <div className="text-xs text-gray-400">
                        置信度: {(signal.confidence * 100).toFixed(0)}% · 
                        {new Date(signal.createdAt).toLocaleString('zh-CN')}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {/* 标记为已执行 */}}
                    >
                      标记执行
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>生成信号</CardTitle>
          <CardDescription>
            选择策略生成最新交易信号
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {strategies.filter(s => s.isActive).map((strategy) => (
              <Button
                key={strategy.id}
                variant="outline"
                className="w-full justify-start"
                onClick={() => generateSignals(strategy)}
                disabled={loading}
              >
                <Activity className="h-4 w-4 mr-2" />
                {strategy.name}
                <span className="ml-auto text-xs text-gray-500">
                  {strategy.symbol}
                </span>
              </Button>
            ))}

            {strategies.filter(s => s.isActive).length === 0 && (
              <div className="text-center py-4 text-gray-500 text-sm">
                没有启用的策略
              </div>
            )}
          </div>

          <Separator className="my-4" />

          <Button 
            variant="secondary" 
            className="w-full"
            onClick={fetchSignals}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            刷新信号
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}