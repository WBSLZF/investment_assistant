/**
 * 数据源验证器
 * 功能：多数据源对比、健康检查、可用性监控
 */

import { prisma } from './prisma'

export interface DataSourceConfig {
  name: string
  baseUrl: string
  apiKey?: string
  rateLimit?: number // 每分钟请求限制
}

export interface PriceData {
  date: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface HealthStatus {
  source: string
  status: 'up' | 'down' | 'degraded'
  uptime: number // 百分比
  avgLatency: number // ms
  lastCheck: Date
  errorRate: number // 百分比
}

export interface DataComparison {
  symbol: string
  date: string
  avgPrice: number
  maxDeviation: number // 百分比
  isReliable: boolean
  availableSources: number
  sources: {
    name: string
    price: number
    deviation: number
  }[]
}

export class DataSourceValidator {
  private sources: DataSourceConfig[] = [
    {
      name: 'yahoo',
      baseUrl: 'https://query1.finance.yahoo.com/v8/finance/chart/',
    },
    {
      name: 'alphavantage',
      baseUrl: 'https://www.alphavantage.co/query',
      apiKey: process.env.ALPHAVANTAGE_API_KEY,
      rateLimit: 5 // 免费版每分钟5次
    },
    // 可以添加更多数据源
    // {
    //   name: 'polygon',
    //   baseUrl: 'https://api.polygon.io/v2/aggs/ticker/',
    //   apiKey: process.env.POLYGON_API_KEY,
    // },
  ]

  /**
   * 从Yahoo Finance获取数据
   */
  private async fetchYahoo(symbol: string, date: string): Promise<{ close: number; latency: number }> {
    const startTime = Date.now()
    
    try {
      const endDate = new Date(date)
      const startDate = new Date(endDate)
      startDate.setDate(startDate.getDate() - 1)
      
      const period1 = Math.floor(startDate.getTime() / 1000)
      const period2 = Math.floor(endDate.getTime() / 1000)
      
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?period1=${period1}&period2=${period2}&interval=1d`
      
      const response = await fetch(url)
      const data = await response.json()
      
      if (!data.chart?.result?.[0]?.indicators?.quote?.[0]?.close?.[0]) {
        throw new Error('Invalid data format')
      }
      
      const close = data.chart.result[0].indicators.quote[0].close[0]
      const latency = Date.now() - startTime
      
      return { close, latency }
    } catch (error) {
      const latency = Date.now() - startTime
      throw { error, latency }
    }
  }

  /**
   * 从Alpha Vantage获取数据
   */
  private async fetchAlphaVantage(symbol: string, date: string): Promise<{ close: number; latency: number }> {
    const startTime = Date.now()
    
    if (!process.env.ALPHAVANTAGE_API_KEY) {
      throw new Error('Alpha Vantage API key not configured')
    }
    
    try {
      const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${symbol}&apikey=${process.env.ALPHAVANTAGE_API_KEY}`
      
      const response = await fetch(url)
      const data = await response.json()
      
      const timeSeries = data['Time Series (Daily)']
      if (!timeSeries || !timeSeries[date]) {
        throw new Error('Data not available for this date')
      }
      
      const close = parseFloat(timeSeries[date]['4. close'])
      const latency = Date.now() - startTime
      
      return { close, latency }
    } catch (error) {
      const latency = Date.now() - startTime
      throw { error, latency }
    }
  }

  /**
   * 对比多个数据源
   */
  async compareDataSources(symbol: string, date: string): Promise<DataComparison> {
    const results = await Promise.allSettled([
      this.fetchYahoo(symbol, date).then(r => ({ source: 'yahoo', ...r })),
      this.fetchAlphaVantage(symbol, date).then(r => ({ source: 'alphavantage', ...r })),
    ])

    const successResults = results
      .filter((r): r is PromiseFulfilledResult<{ source: string; close: number; latency: number }> => 
        r.status === 'fulfilled'
      )
      .map(r => r.value)

    if (successResults.length === 0) {
      throw new Error('All data sources failed')
    }

    const prices = successResults.map(r => r.close)
    const avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length

    const sources = successResults.map(r => ({
      name: r.source,
      price: r.close,
      deviation: Math.abs(r.close - avgPrice) / avgPrice
    }))

    const maxDeviation = Math.max(...sources.map(s => s.deviation))

    return {
      symbol,
      date,
      avgPrice,
      maxDeviation,
      isReliable: maxDeviation < 0.01, // 偏差小于1%认为可靠
      availableSources: successResults.length,
      sources
    }
  }

  /**
   * 健康检查
   */
  async healthCheck(): Promise<HealthStatus[]> {
    const testSymbols = ['AAPL', 'SPY']
    const today = new Date().toISOString().split('T')[0]
    const healthStatus: HealthStatus[] = []

    for (const source of this.sources) {
      try {
        let totalLatency = 0
        let successCount = 0
        let failCount = 0

        for (const symbol of testSymbols) {
          try {
            let result
            if (source.name === 'yahoo') {
              result = await this.fetchYahoo(symbol, today)
            } else if (source.name === 'alphavantage') {
              result = await this.fetchAlphaVantage(symbol, today)
            }

            if (result) {
              totalLatency += result.latency
              successCount++
              
              // 记录成功日志
              await this.logSourceStatus(source.name, 'success', result.latency, symbol)
            }
          } catch (error: any) {
            failCount++
            // 记录失败日志
            await this.logSourceStatus(
              source.name, 
              'failed', 
              error.latency || 0, 
              symbol,
              error.error?.message || String(error)
            )
          }
        }

        const avgLatency = successCount > 0 ? totalLatency / successCount : 0
        const errorRate = (failCount / testSymbols.length) * 100

        // 计算过去30天的可用性
        const uptime = await this.calculateUptime(source.name, 30)

        healthStatus.push({
          source: source.name,
          status: successCount === testSymbols.length ? 'up' : 
                  successCount > 0 ? 'degraded' : 'down',
          uptime,
          avgLatency,
          lastCheck: new Date(),
          errorRate
        })
      } catch (error) {
        healthStatus.push({
          source: source.name,
          status: 'down',
          uptime: 0,
          avgLatency: 0,
          lastCheck: new Date(),
          errorRate: 100
        })
      }
    }

    return healthStatus
  }

  /**
   * 记录数据源状态
   */
  private async logSourceStatus(
    source: string,
    status: string,
    latency: number,
    symbol?: string,
    error?: string
  ) {
    try {
      await prisma.dataSourceLog.create({
        data: {
          source,
          status,
          latency: Math.round(latency),
          symbol,
          error,
          timestamp: new Date()
        }
      })
    } catch (err) {
      console.error('Failed to log source status:', err)
    }
  }

  /**
   * 计算数据源可用性
   */
  private async calculateUptime(source: string, days: number): Promise<number> {
    const startDate = new Date()
    startDate.setDate(startDate.getDate() - days)

    try {
      const logs = await prisma.dataSourceLog.findMany({
        where: {
          source,
          timestamp: {
            gte: startDate
          }
        }
      })

      if (logs.length === 0) return 0

      const successCount = logs.filter(l => l.status === 'success').length
      return (successCount / logs.length) * 100
    } catch (error) {
      console.error('Failed to calculate uptime:', error)
      return 0
    }
  }

  /**
   * 获取数据源统计
   */
  async getSourceStats(source: string, days: number = 7) {
    const startDate = new Date()
    startDate.setDate(startDate.getDate() - days)

    const logs = await prisma.dataSourceLog.findMany({
      where: {
        source,
        timestamp: {
          gte: startDate
        }
      },
      orderBy: {
        timestamp: 'desc'
      }
    })

    const successLogs = logs.filter(l => l.status === 'success')
    const failedLogs = logs.filter(l => l.status === 'failed')

    const avgLatency = successLogs.length > 0
      ? successLogs.reduce((sum, l) => sum + (l.latency || 0), 0) / successLogs.length
      : 0

    const successRate = logs.length > 0
      ? (successLogs.length / logs.length) * 100
      : 0

    return {
      source,
      totalRequests: logs.length,
      successCount: successLogs.length,
      failureCount: failedLogs.length,
      successRate,
      avgLatency,
      recentErrors: failedLogs.slice(0, 5).map(l => ({
        timestamp: l.timestamp,
        error: l.error,
        symbol: l.symbol
      }))
    }
  }
}
