'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { RefreshCw, Globe, Cpu, BarChart3, Layers } from 'lucide-react'

interface FearGreedData {
  value: number
  label: string
  timestamp: string
  source: string
  components?: { [key: string]: number }
}

interface FearGreedResponse {
  current: FearGreedData
  history: FearGreedData[]
  source: string
}

export function FearGreedIndex() {
  const [value, setValue] = useState(50)
  const [currentData, setCurrentData] = useState<FearGreedData | null>(null)
  const [history, setHistory] = useState<FearGreedData[]>([])
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [dataSource, setDataSource] = useState('composite')
  const [lastUpdated, setLastUpdated] = useState<string>('')

  useEffect(() => {
    fetchData()
  }, [dataSource])

  const fetchData = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/fear-greed?source=${dataSource}`)
      const data: FearGreedResponse = await response.json()
      if (response.ok) {
        setCurrentData(data.current)
        setHistory(data.history)
        setLastUpdated(new Date().toLocaleString('zh-CN'))
        // 设置滑块为当前值
        if (data.current) {
          setValue(data.current.value)
        }
      }
    } catch (error) {
      console.error('Error fetching fear/greed data:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async () => {
    setSubmitting(true)
    try {
      const response = await fetch('/api/fear-greed', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ value }),
      })

      if (response.ok) {
        await fetchData()
      }
    } catch (error) {
      console.error('Error submitting fear/greed index:', error)
    } finally {
      setSubmitting(false)
    }
  }

  const getLabelColor = (label: string) => {
    switch (label) {
      case '极度恐慌':
        return 'bg-red-600'
      case '恐慌':
        return 'bg-red-400'
      case '中性':
        return 'bg-yellow-500'
      case '贪婪':
        return 'bg-green-400'
      case '极度贪婪':
        return 'bg-green-600'
      default:
        return 'bg-gray-500'
    }
  }

  const getCurrentLabel = (val: number) => {
    if (val <= 20) return '极度恐慌'
    if (val <= 40) return '恐慌'
    if (val <= 60) return '中性'
    if (val <= 80) return '贪婪'
    return '极度贪婪'
  }

  const chartData = [...history].reverse().map(item => ({
    date: new Date(item.timestamp).toLocaleDateString('zh-CN'),
    value: item.value,
    label: item.label
  }))

  const getSourceIcon = (source: string) => {
    if (source.includes('CNN')) return <Globe className="w-4 h-4" />
    if (source.includes('Crypto')) return <BarChart3 className="w-4 h-4" />
    if (source.includes('Technical')) return <Cpu className="w-4 h-4" />
    if (source.includes('Composite')) return <Layers className="w-4 h-4" />
    return null
  }

  const getSourceLabel = (source: string) => {
    switch (source) {
      case 'composite': return '综合指数'
      case 'cnn': return 'CNN 美股指数'
      case 'crypto': return '加密货币指数'
      case 'technical': return '技术指标计算'
      default: return '综合指数'
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>市场情绪指数（恐慌/贪婪）</CardTitle>
              <CardDescription>
                基于多种数据源自动计算市场情绪
              </CardDescription>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={fetchData}
              disabled={loading}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              刷新
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {/* 数据源选择 */}
            <div className="space-y-2">
              <label className="text-sm font-medium">数据来源</label>
              <Select value={dataSource} onValueChange={setDataSource}>
                <SelectTrigger className="w-full md:w-[280px]">
                  <SelectValue placeholder="选择数据源" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="composite">
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4" />
                      综合指数（推荐）
                    </div>
                  </SelectItem>
                  <SelectItem value="cnn">
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4" />
                      CNN 美股恐慌/贪婪指数
                    </div>
                  </SelectItem>
                  <SelectItem value="crypto">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="w-4 h-4" />
                      加密货币恐慌/贪婪指数
                    </div>
                  </SelectItem>
                  <SelectItem value="technical">
                    <div className="flex items-center gap-2">
                      <Cpu className="w-4 h-4" />
                      技术指标计算
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                综合指数结合了多个数据源，提供更全面的市场情绪判断
              </p>
            </div>

            {/* 当前指数显示 */}
            {currentData && (
              <div className={`p-6 rounded-lg ${getLabelColor(currentData.label)} bg-opacity-10 border-2`}>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <div className="text-4xl font-bold">{currentData.value}</div>
                    <div className="text-xl font-semibold">{currentData.label}</div>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      {getSourceIcon(currentData.source)}
                      {currentData.source}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      更新于: {lastUpdated}
                    </div>
                  </div>
                </div>
                
                {/* 组成部分（如果有） */}
                {currentData.components && Object.keys(currentData.components).length > 0 && (
                  <div className="mt-4 pt-4 border-t border-current border-opacity-20">
                    <div className="text-sm font-medium mb-2">指数构成</div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {Object.entries(currentData.components).map(([key, value]) => (
                        <div key={key} className="text-center p-2 bg-white bg-opacity-50 rounded">
                          <div className="text-xs text-muted-foreground">{key}</div>
                          <div className="font-semibold">{Math.round(value)}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">极度恐慌</span>
              <span className="text-sm font-medium">极度贪婪</span>
            </div>
            
            <Slider
              value={[value]}
              onValueChange={(vals) => setValue(vals[0])}
              max={100}
              min={0}
              step={1}
              className="w-full"
            />

            <div className="flex items-center justify-between">
              <div className="text-2xl font-bold">{value}</div>
              <Badge className={getLabelColor(getCurrentLabel(value))}>
                {getCurrentLabel(value)}
              </Badge>
            </div>

            <Button 
              onClick={handleSubmit} 
              disabled={submitting}
              className="w-full"
            >
              {submitting ? '提交中...' : '记录当前情绪'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {history.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>历史情绪指数</CardTitle>
            <CardDescription>最近30次情绪记录</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip 
                    formatter={(value) => [Number(value), '指数值']}
                    labelFormatter={(label) => `日期: ${label}`}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="value" 
                    stroke="#8b5cf6" 
                    strokeWidth={2}
                    dot={{ fill: '#8b5cf6', strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 space-y-2 max-h-[200px] overflow-y-auto">
              {history.slice(0, 10).map((item, index) => (
                <div 
                  key={index} 
                  className="flex items-center justify-between p-2 bg-gray-50 rounded"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{item.value}</span>
                    <Badge className={getLabelColor(item.label)}>
                      {item.label}
                    </Badge>
                  </div>
                  <span className="text-sm text-gray-500">
                    {new Date(item.timestamp).toLocaleDateString('zh-CN')}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}