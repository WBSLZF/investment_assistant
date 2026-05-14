'use client'

/**
 * 数据源监控仪表盘
 * 显示各数据源的健康状态、可靠性评分、最近错误等
 */

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { RefreshCw, AlertCircle, CheckCircle, XCircle, Activity } from 'lucide-react'

interface HealthStatus {
  source: string
  status: 'up' | 'down' | 'degraded'
  uptime: number
  avgLatency: number
  lastCheck: Date
  errorRate: number
}

interface SourceStats {
  source: string
  totalRequests: number
  successCount: number
  failureCount: number
  successRate: number
  avgLatency: number
  recentErrors: {
    timestamp: Date
    error: string | null
    symbol: string | null
  }[]
}

interface DataQualityIssue {
  id: string
  symbol: string
  issueType: string
  severity: string
  date: Date
  message: string
  fixed: boolean
}

export function DataSourceMonitor() {
  const [healthStatus, setHealthStatus] = useState<HealthStatus[]>([])
  const [sourceStats, setSourceStats] = useState<Record<string, SourceStats>>({})
  const [qualityIssues, setQualityIssues] = useState<DataQualityIssue[]>([])
  const [loading, setLoading] = useState(false)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)

  useEffect(() => {
    fetchData()
    // 每5分钟自动刷新
    const interval = setInterval(fetchData, 5 * 60 * 1000)
    return () => clearInterval(interval)
  }, [])

  const fetchData = async () => {
    setLoading(true)
    try {
      // 获取健康状态
      const healthRes = await fetch('/api/data-source/health')
      if (healthRes.ok) {
        const health = await healthRes.json()
        setHealthStatus(health)
      }

      // 获取数据源统计
      const statsRes = await fetch('/api/data-source/stats')
      if (statsRes.ok) {
        const stats = await statsRes.json()
        setSourceStats(stats)
      }

      // 获取数据质量问题
      const issuesRes = await fetch('/api/data-quality/issues')
      if (issuesRes.ok) {
        const issues = await issuesRes.json()
        setQualityIssues(issues)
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
      case 'up':
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case 'degraded':
        return <AlertCircle className="h-4 w-4 text-yellow-500" />
      case 'down':
        return <XCircle className="h-4 w-4 text-red-500" />
      default:
        return <Activity className="h-4 w-4 text-gray-500" />
    }
  }

  const getStatusBadge = (status: string) => {
    const variants: Record<string, 'default' | 'secondary' | 'destructive'> = {
      up: 'default',
      degraded: 'secondary',
      down: 'destructive'
    }
    return (
      <Badge variant={variants[status] || 'default'}>
        {status.toUpperCase()}
      </Badge>
    )
  }

  const getSeverityColor = (severity: string) => {
    const colors: Record<string, string> = {
      critical: 'text-red-600',
      high: 'text-orange-600',
      medium: 'text-yellow-600',
      low: 'text-blue-600'
    }
    return colors[severity] || 'text-gray-600'
  }

  return (
    <div className="space-y-4">
      {/* 头部 */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">数据源监控</h2>
          <p className="text-sm text-muted-foreground">
            {lastUpdate ? `最后更新: ${lastUpdate.toLocaleString()}` : '加载中...'}
          </p>
        </div>
        <Button onClick={fetchData} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          刷新
        </Button>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">概览</TabsTrigger>
          <TabsTrigger value="stats">详细统计</TabsTrigger>
          <TabsTrigger value="quality">数据质量</TabsTrigger>
        </TabsList>

        {/* 概览标签页 */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {healthStatus.map((source) => (
              <Card key={source.source}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium capitalize">
                    {source.source}
                  </CardTitle>
                  {getStatusIcon(source.status)}
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">状态</span>
                      {getStatusBadge(source.status)}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">可用性</span>
                      <span className="text-sm font-medium">
                        {source.uptime.toFixed(1)}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">平均延迟</span>
                      <span className="text-sm font-medium">
                        {source.avgLatency.toFixed(0)}ms
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">错误率</span>
                      <span className="text-sm font-medium">
                        {source.errorRate.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* 告警区域 */}
          {healthStatus.some(s => s.status !== 'up') && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                检测到数据源异常！
                {healthStatus.filter(s => s.status === 'down').map(s => s.source).join(', ')}
                无法访问。
              </AlertDescription>
            </Alert>
          )}
        </TabsContent>

        {/* 详细统计标签页 */}
        <TabsContent value="stats" className="space-y-4">
          {Object.entries(sourceStats).map(([source, stats]) => (
            <Card key={source}>
              <CardHeader>
                <CardTitle className="capitalize">{source} 数据源统计</CardTitle>
                <CardDescription>
                  最近7天的请求统计
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">总请求数</p>
                    <p className="text-2xl font-bold">{stats.totalRequests}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">成功率</p>
                    <p className="text-2xl font-bold text-green-600">
                      {stats.successRate.toFixed(1)}%
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">平均延迟</p>
                    <p className="text-2xl font-bold">{stats.avgLatency.toFixed(0)}ms</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">失败次数</p>
                    <p className="text-2xl font-bold text-red-600">{stats.failureCount}</p>
                  </div>
                </div>

                {stats.recentErrors.length > 0 && (
                  <div>
                    <h4 className="font-semibold mb-2">最近错误</h4>
                    <div className="space-y-2">
                      {stats.recentErrors.map((error, idx) => (
                        <div key={idx} className="text-sm border-l-2 border-red-500 pl-2">
                          <p className="text-muted-foreground">
                            {new Date(error.timestamp).toLocaleString()}
                            {error.symbol && ` - ${error.symbol}`}
                          </p>
                          <p className="text-red-600">{error.error}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        {/* 数据质量标签页 */}
        <TabsContent value="quality" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>数据质量问题</CardTitle>
              <CardDescription>
                未解决的数据质量问题列表
              </CardDescription>
            </CardHeader>
            <CardContent>
              {qualityIssues.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircle className="h-12 w-12 mx-auto mb-2 text-green-500" />
                  <p>没有未解决的数据质量问题</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {qualityIssues.map((issue) => (
                    <div
                      key={issue.id}
                      className="border rounded-lg p-3 space-y-1"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">{issue.symbol}</Badge>
                            <Badge variant="secondary">{issue.issueType}</Badge>
                            <span className={`text-sm font-medium ${getSeverityColor(issue.severity)}`}>
                              {issue.severity.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-sm mt-1">{issue.message}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(issue.date).toLocaleDateString()}
                          </p>
                        </div>
                        {issue.fixed && (
                          <Badge variant="default">已修复</Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
