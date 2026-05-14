'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { CNFundSearch, CNFundDetailCard } from './cn-fund-search'
import { FundTechnicalAnalysis } from './fund-technical-analysis'
import { TrendingUp, TrendingDown, AlertCircle, Calendar, Wallet, BarChart2 } from 'lucide-react'

interface CNFundInfo {
  code: string
  name: string
  type: string
  py: string
}

interface AnalysisResult {
  fund: CNFundInfo
  currentValue: number
  percentiles: {
    p30: number
    p50: number
    p70: number
  }
  position: 'low' | 'medium' | 'high'
  history: Array<{
    date: string
    netValue: number
    growthRate: number
  }>
}

export function CNFundAnalyzer() {
  const [selectedFund, setSelectedFund] = useState<CNFundInfo | null>(null)
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [recentDays, setRecentDays] = useState<number>(90)
  const [dateMode, setDateMode] = useState<'range' | 'recent'>('recent')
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
    if (!selectedFund) {
      setError('请先选择基金')
      return
    }

    if (!startDate || !endDate) {
      setError('请选择开始和结束日期')
      return
    }

    setLoading(true)
    setError('')
    setResult(null)

    try {
      // 获取基金历史数据
      const response = await fetch('/api/cn-fund-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'history',
          code: selectedFund.code,
          pageSize: 365 // 获取一年的数据
        })
      })

      const data = await response.json()

      if (!data.success) {
        throw new Error(data.error || '获取数据失败')
      }

      const history = data.data

      // 筛选日期范围内的数据
      const filteredHistory = history.filter((item: any) => {
        const itemDate = new Date(item.date)
        return itemDate >= new Date(startDate) && itemDate <= new Date(endDate)
      })

      if (filteredHistory.length === 0) {
        throw new Error('所选日期范围内没有数据')
      }

      // 计算分位数
      const values = filteredHistory.map((h: any) => h.netValue).sort((a: number, b: number) => a - b)
      // 历史数据是从新到旧排列（index 0 = 最新），取第一条作为当前净值
      const currentValue = filteredHistory[0].netValue

      const p30Index = Math.floor(values.length * 0.3)
      const p50Index = Math.floor(values.length * 0.5)
      const p70Index = Math.floor(values.length * 0.7)

      const percentiles = {
        p30: values[p30Index],
        p50: values[p50Index],
        p70: values[p70Index]
      }

      // 判断位置
      let position: 'low' | 'medium' | 'high'
      if (currentValue <= percentiles.p30) {
        position = 'low'
      } else if (currentValue >= percentiles.p70) {
        position = 'high'
      } else {
        position = 'medium'
      }

      setResult({
        fund: selectedFund,
        currentValue,
        percentiles,
        position,
        history: filteredHistory.slice(0, 30) // 最新30天（数据已是从新到旧）
      })

    } catch (err) {
      setError(err instanceof Error ? err.message : '分析失败')
    } finally {
      setLoading(false)
    }
  }

  const getPositionLabel = (position: string) => {
    switch (position) {
      case 'low':
        return { label: '低估区域（适合定投）', color: 'bg-green-100 text-green-800 border-green-300', icon: <TrendingDown className="w-4 h-4" /> }
      case 'medium':
        return { label: '合理区域（正常持有）', color: 'bg-yellow-100 text-yellow-800 border-yellow-300', icon: <Wallet className="w-4 h-4" /> }
      case 'high':
        return { label: '高估区域（考虑止盈）', color: 'bg-red-100 text-red-800 border-red-300', icon: <TrendingUp className="w-4 h-4" /> }
      default:
        return { label: '未知', color: 'bg-gray-100 text-gray-800', icon: null }
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>国内公募基金分析</CardTitle>
          <CardDescription>
            搜索支付宝/蚂蚁财富上的基金，分析净值分位数与技术指标
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* 基金搜索 */}
          <CNFundSearch
            onSelect={(fund) => {
              setSelectedFund(fund)
              setResult(null)
              setError('')
            }}
          />

          {/* 已选基金 */}
          {selectedFund && (
            <div className="p-4 bg-blue-50 rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold">{selectedFund.name}</div>
                  <div className="text-sm text-gray-600">
                    代码: {selectedFund.code} · 类型: {selectedFund.type}
                  </div>
                </div>
                <CNFundDetailCard fundCode={selectedFund.code} />
              </div>
            </div>
          )}

          {/* 分析模式 Tabs */}
          <Tabs defaultValue="percentile" className="space-y-4">
            <TabsList>
              <TabsTrigger value="percentile">
                <Wallet className="w-4 h-4 mr-1" />
                净值分位数
              </TabsTrigger>
              <TabsTrigger value="technical" disabled={!selectedFund}>
                <BarChart2 className="w-4 h-4 mr-1" />
                技术指标
              </TabsTrigger>
            </TabsList>

            {/* 分位数分析 Tab */}
            <TabsContent value="percentile" className="space-y-4">
              {/* 日期范围选择 */}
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
                      <Button type="button" variant="outline" size="sm" onClick={() => handleQuickDate(30)}>
                        最近30天
                      </Button>
                      <Button type="button" variant="outline" size="sm" onClick={() => handleQuickDate(90)}>
                        最近90天
                      </Button>
                      <Button type="button" variant="outline" size="sm" onClick={() => handleQuickDate(180)}>
                        最近半年
                      </Button>
                      <Button type="button" variant="outline" size="sm" onClick={() => handleQuickDate(365)}>
                        最近1年
                      </Button>
                      <Button type="button" variant="outline" size="sm" onClick={() => handleQuickDate(730)}>
                        最近2年
                      </Button>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="recentDaysFund">或自定义天数</Label>
                      <Input
                        id="recentDaysFund"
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
                      <Label htmlFor="startDate">
                        <Calendar className="w-4 h-4 inline mr-1" />
                        开始日期
                      </Label>
                      <Input
                        id="startDate"
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="endDate">
                        <Calendar className="w-4 h-4 inline mr-1" />
                        结束日期
                      </Label>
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

              <Button
                onClick={handleAnalyze}
                disabled={loading || !selectedFund}
                className="w-full"
              >
                {loading ? '分析中...' : '开始分析'}
              </Button>

              {/* 错误提示 */}
              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {/* 分析结果 */}
              {result && (
                <div className="space-y-4">
                  {/* 当前位置 */}
                  <div className={`p-4 rounded-lg border ${getPositionLabel(result.position).color}`}>
                    <div className="flex items-center gap-2">
                      {getPositionLabel(result.position).icon}
                      <span className="font-semibold">{getPositionLabel(result.position).label}</span>
                    </div>
                  </div>

                  {/* 分位数数据 */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardDescription>当前净值</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="text-3xl font-bold">{result.currentValue.toFixed(4)}</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardDescription>30%分位</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="text-3xl font-bold text-green-600">
                          {result.percentiles.p30.toFixed(4)}
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardDescription>50%分位</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="text-3xl font-bold text-yellow-600">
                          {result.percentiles.p50.toFixed(4)}
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardDescription>70%分位</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="text-3xl font-bold text-red-600">
                          {result.percentiles.p70.toFixed(4)}
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* 投资建议 */}
                  <Alert>
                    <AlertDescription className="space-y-2">
                      <div className="font-semibold">投资建议：</div>
                      {result.position === 'low' && (
                        <div>
                          当前净值处于历史较低水平（30%分位以下），适合<strong>定投或加仓</strong>。
                          建议采用分批买入策略，降低平均成本。
                        </div>
                      )}
                      {result.position === 'medium' && (
                        <div>
                          当前净值处于合理区间（30%-70%分位），建议<strong>正常持有</strong>。
                          可以继续定投，保持现有仓位。
                        </div>
                      )}
                      {result.position === 'high' && (
                        <div>
                          当前净值处于历史较高水平（70%分位以上），建议<strong>谨慎追高</strong>。
                          可以考虑分批止盈，或暂停新增定投。
                        </div>
                      )}
                    </AlertDescription>
                  </Alert>

                  {/* 近期净值走势 */}
                  <div>
                    <h3 className="font-semibold mb-3">近期净值走势（最近30个交易日）</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left p-2">日期</th>
                            <th className="text-right p-2">净值</th>
                            <th className="text-right p-2">日涨跌</th>
                          </tr>
                        </thead>
                        <tbody>
                          {result.history.slice().reverse().map((item, index) => (
                            <tr key={index} className="border-b last:border-b-0">
                              <td className="p-2">{item.date}</td>
                              <td className="text-right p-2">{item.netValue.toFixed(4)}</td>
                              <td className={`text-right p-2 ${item.growthRate >= 0 ? 'text-red-600' : 'text-green-600'}`}>
                                {item.growthRate >= 0 ? '+' : ''}{item.growthRate.toFixed(2)}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </TabsContent>

            {/* 技术指标 Tab */}
            <TabsContent value="technical">
              {selectedFund ? (
                <FundTechnicalAnalysis fund={selectedFund} />
              ) : (
                <div className="text-center py-10 text-gray-400">请先搜索并选择一只基金</div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
