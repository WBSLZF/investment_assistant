'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { RefreshCw } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'

interface RateData {
  id: string
  country: string
  rate: number
  date: string
  source: string
}

interface RatesResponse {
  current: {
    us: { rate: number; date: string } | null
    china: { rate: number; date: string } | null
  }
  history: RateData[]
}

export function InterestRates() {
  const [data, setData] = useState<RatesResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    fetchRates()
  }, [])

  const fetchRates = async (refresh = false) => {
    if (refresh) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }

    try {
      const response = await fetch(`/api/rates${refresh ? '?refresh=true' : ''}`)
      const result = await response.json()
      if (response.ok) {
        setData(result)
      }
    } catch (error) {
      console.error('Error fetching rates:', error)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const chartData = data?.history
    ? [...data.history]
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
        .reduce((acc: any[], item) => {
          const date = new Date(item.date).toLocaleDateString('zh-CN')
          const existing = acc.find(d => d.date === date)
          if (existing) {
            existing[item.country === 'US' ? 'usRate' : 'chinaRate'] = item.rate
          } else {
            acc.push({
              date,
              usRate: item.country === 'US' ? item.rate : null,
              chinaRate: item.country === 'CN' ? item.rate : null
            })
          }
          return acc
        }, [])
    : []

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>全球利率监控</CardTitle>
            <CardDescription>
              美联储和中国央行最新利率数据
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={() => fetchRates(true)}
            disabled={refreshing}
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          </Button>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 美联储利率 */}
            <div className="p-4 bg-blue-50 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600">美联储基准利率</span>
                <Badge variant="secondary">美国</Badge>
              </div>
              <div className="text-3xl font-bold text-blue-600">
                {data?.current.us ? `${data.current.us.rate}%` : '--'}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                更新于: {data?.current.us ? new Date(data.current.us.date).toLocaleDateString('zh-CN') : '--'}
              </div>
            </div>

            {/* 中国央行利率 */}
            <div className="p-4 bg-red-50 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600">中国央行基准利率</span>
                <Badge variant="secondary">中国</Badge>
              </div>
              <div className="text-3xl font-bold text-red-600">
                {data?.current.china ? `${data.current.china.rate}%` : '--'}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                更新于: {data?.current.china ? new Date(data.current.china.date).toLocaleDateString('zh-CN') : '--'}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {chartData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>利率历史趋势</CardTitle>
            <CardDescription>近期利率变化情况</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis domain={['auto', 'auto']} />
                  <Tooltip />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="usRate" 
                    name="美联储利率"
                    stroke="#2563eb" 
                    strokeWidth={2}
                    connectNulls
                  />
                  <Line 
                    type="monotone" 
                    dataKey="chinaRate" 
                    name="中国央行利率"
                    stroke="#dc2626" 
                    strokeWidth={2}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}