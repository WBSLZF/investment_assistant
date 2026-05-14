'use client'

/**
 * 策略验证仪表盘
 * 显示策略健康状态、信号准确性、性能追踪等
 */

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { 
  RefreshCw, 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Activity
} from 'lucide-react'

interface StrategyHealth {
  strategyId: string
  strategyName: string
  status: 'healthy' | 'degraded' | 'critical'
  recentSignals: number
  signalAccuracy: number
  avgReturn: number
  sharpeRatio: number
  alerts: string[]
}

interface SummaryReport {
  totalStrategies: number
  activeStrategies: number
  healthyStrategies: number
  degradedStrategies: number
  criticalStrategies: number
  unresolvedAlerts: number
}

interface StrategyAlert {
  id: string
  strategyId: string
  alertType: string
  severity: string
  message: string
  createdAt: Date
  resolved: boolean
}

interface PerformanceMetrics {
  totalTrades: number
  winningTrades: number
  losingTrades: number
  winRate: number
  totalPnl: number
  avgWin: number
  avgLoss: number
  profitFactor: number
}

export function StrategyValidationDashboard() {
  const [summary, setSummary] = useState<SummaryReport | null>(null)
  const [strategies, setStrategies] = useState<StrategyHealth[]>([])
  const [alerts, setAlerts] = useState<StrategyAlert[]>([])
  const [performance, setPerformance] = useState<PerformanceMetrics | null>(null)
  const [loading, setLoading] = useState(false)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    setLoading(true)
    try {
      // 获取摘要报告
      const summaryRes = await fetch('/api/strategy-monitor/summary')
      if (summaryRes.ok) {
        const data = await summaryRes.json()
        setSummary(data)
      }

      // 获取策略健康状态
      const healthRes = await fetch('/api/strategy-monitor/health')
      if (healthRes.ok) {
        const data = await healthRes.json()
        setStrategies(data)
      }

      // 获取告警
      const alertsRes = await fetch('/api/strategy-monitor/alerts')
      if (alertsRes.ok) {
        const data = await healthRes.json()
        setAlerts(data)
      }

      // 获取纸面交易性能
      const perfRes = await fetch('/api/paper-trading/performance')
      if (perfRes.ok) {
        const data = await perfRes.json()
        setPerformance(data)
      }

      setLastUpdate(new Date())
    } catch (error) {
      console.error('Failed to fetch data:', error)
    } finally {
      setLoading(false)
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />
      case 'degraded':
        return <AlertTriangle className="h-4 w-4 text-yellow-500" />
      case 'critical':
        return <XCircle className="h-4 w-4 text-red-500" />
      default:
        return <Activity className="h-4 w-4 text-gray-500" />
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy':
        return 'text-green-600'
      case 'degraded':
        return 'text-yellow-600'
      case 'critical':
        return 'text-red-600'
      default:
        return 'text-gray-600'
    }
  }

  const getSeverityBadge = (severity: string) => {
    const variants: Record<string, 'default' | 'secondary' | 'destructive'> = {
      low: 'secondary',
      medium: 'default',
      high: 'destructive',
      critical: 'destructive'
    }
    return <Badge variant={variants[severity] || 'default'}>{severity.toUpperCase()}</Badge>
  }

  return (
    <div className="space-y-4">
      {/* 头部 */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">策略验证仪表盘</h2>
          <p className="text-sm text-muted-foreground">
            {lastUpdate ? `最后更新: ${lastUpdate.toLocaleString()}` : '加载中...'}
          </p>
        </div>
        <Button onClick={fetchData} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          刷新
        </Button>
      </div>

      {/* 概览卡片 */}
      {summary && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">总策略数</CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summary.totalStrategies}</div>
              <p className="text-xs text-muted-foreground">
                {summary.activeStrategies} 个活跃
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">健康策略</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                {summary.healthyStrategies}
              </div>
              <Progress 
                value={(summary.healthyStrategies / summary.activeStrategies) * 100} 
                className="mt-2"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">未解决告警</CardTitle>
              <AlertTriangle className="h-4 w-4 text-yellow-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">
                {summary.unresolvedAlerts}
              </div>
              <p className="text-xs text-muted-foreground">
                {summary.criticalStrategies} 个严重问题
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="strategies">
        <TabsList>
          <TabsTrigger value="strategies">策略状态</TabsTrigger>
          <TabsTrigger value="alerts">告警</TabsTrigger>
          <TabsTrigger value="performance">纸面交易</TabsTrigger>
        </TabsList>

        {/* 策略状态标签页 */}
        <TabsContent value="strategies" className="space-y-4">
          {strategies.length === 0 ? (
            <Card>
              <CardContent className="text-center py-8 text-muted-foreground">
                <p>暂无策略数据</p>
              </CardContent>
            </Card>
          ) : (
            strategies.map((strategy) => (
              <Card key={strategy.strategyId}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {getStatusIcon(strategy.status)}
                      <CardTitle>{strategy.strategyName}</CardTitle>
                    </div>
                    <Badge 
                      variant={strategy.status === 'healthy' ? 'default' : 'destructive'}
                      className={getStatusColor(strategy.status)}
                    >
                      {strategy.status.toUpperCase()}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">最近信号</p>
                      <p className="text-2xl font-bold">{strategy.recentSignals}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">信号准确率</p>
                      <p className="text-2xl font-bold">
                        {(strategy.signalAccuracy * 100).toFixed(1)}%
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">平均收益</p>
                      <p className={`text-2xl font-bold ${strategy.avgReturn >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {strategy.avgReturn >= 0 ? '+' : ''}
                        {(strategy.avgReturn * 100).toFixed(2)}%
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">夏普比率</p>
                      <p className="text-2xl font-bold">
                        {strategy.sharpeRatio.toFixed(2)}
                      </p>
                    </div>
                  </div>

                  {strategy.alerts.length > 0 && (
                    <Alert variant="destructive">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription>
                        <ul className="list-disc list-inside">
                          {strategy.alerts.map((alert, idx) => (
                            <li key={idx}>{alert}</li>
                          ))}
                        </ul>
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {/* 告警标签页 */}
        <TabsContent value="alerts" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>策略告警</CardTitle>
              <CardDescription>未解决的策略告警列表</CardDescription>
            </CardHeader>
            <CardContent>
              {alerts.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircle2 className="h-12 w-12 mx-auto mb-2 text-green-500" />
                  <p>没有未解决的告警</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {alerts.map((alert) => (
                    <div key={alert.id} className="border rounded-lg p-3 space-y-2">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            {getSeverityBadge(alert.severity)}
                            <Badge variant="outline">{alert.alertType}</Badge>
                          </div>
                          <p className="text-sm mt-2">{alert.message}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(alert.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 纸面交易标签页 */}
        <TabsContent value="performance" className="space-y-4">
          {performance && (
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>交易统计</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">总交易次数</span>
                    <span className="text-lg font-bold">{performance.totalTrades}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">盈利交易</span>
                    <span className="text-lg font-bold text-green-600">
                      {performance.winningTrades}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">亏损交易</span>
                    <span className="text-lg font-bold text-red-600">
                      {performance.losingTrades}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">胜率</span>
                    <span className="text-lg font-bold">
                      {performance.winRate.toFixed(1)}%
                    </span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>盈亏统计</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">总盈亏</span>
                    <span className={`text-lg font-bold ${performance.totalPnl >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {performance.totalPnl >= 0 ? '+' : ''}
                      ¥{performance.totalPnl.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">平均盈利</span>
                    <span className="text-lg font-bold text-green-600">
                      ¥{performance.avgWin.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">平均亏损</span>
                    <span className="text-lg font-bold text-red-600">
                      ¥{performance.avgLoss.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">盈亏比</span>
                    <span className="text-lg font-bold">
                      {performance.profitFactor.toFixed(2)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
