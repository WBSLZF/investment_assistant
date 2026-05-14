/**
 * 故障转移数据获取器
 * 功能：主备数据源自动切换、可靠性评分、智能路由
 */

import { prisma } from './prisma'
import { DataSourceValidator } from './data-source-validator'

export interface PriceData {
  date: Date
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface ReliabilityScore {
  source: string
  score: number // 0-100
  successRate: number
  avgLatency: number
  recentFailures: number
  lastUpdated: Date
}

export class FailoverDataFetcher {
  private primarySource = 'yahoo'
  private backupSources = ['alphavantage'] // 可扩展更多备用源
  private validator = new DataSourceValidator()
  private alertThreshold = 3 // 连续失败3次发送告警

  /**
   * 带故障转移的数据获取
   */
  async fetchWithFailover(
    symbol: string,
    startDate: Date,
    endDate: Date
  ): Promise<PriceData[]> {
    // 获取最佳数据源
    const bestSource = await this.selectBestSource()

    // 尝试从最佳数据源获取
    try {
      const data = await this.fetchFromSource(bestSource, symbol, startDate, endDate)
      await this.recordSuccess(bestSource, symbol)
      return data
    } catch (primaryError: any) {
      console.error(`Primary source ${bestSource} failed:`, primaryError.message)
      await this.recordFailure(bestSource, symbol, primaryError.message)

      // 尝试备用数据源
      const alternativeSources = [this.primarySource, ...this.backupSources]
        .filter(s => s !== bestSource)

      for (const source of alternativeSources) {
        try {
          console.log(`Trying backup source: ${source}`)
          const data = await this.fetchFromSource(source, symbol, startDate, endDate)
          await this.recordSuccess(source, symbol)

          // 发送切换告警
          await this.sendFailoverAlert(bestSource, source, symbol)
          
          return data
        } catch (backupError: any) {
          console.error(`Backup source ${source} failed:`, backupError.message)
          await this.recordFailure(source, symbol, backupError.message)
        }
      }

      // 所有数据源都失败
      await this.sendCriticalAlert(symbol, '所有数据源均不可用')
      throw new Error('All data sources failed')
    }
  }

  /**
   * 从指定数据源获取数据
   */
  private async fetchFromSource(
    source: string,
    symbol: string,
    startDate: Date,
    endDate: Date
  ): Promise<PriceData[]> {
    const startTime = Date.now()

    try {
      let data: PriceData[] = []

      switch (source) {
        case 'yahoo':
          data = await this.fetchFromYahoo(symbol, startDate, endDate)
          break
        case 'alphavantage':
          data = await this.fetchFromAlphaVantage(symbol, startDate, endDate)
          break
        default:
          throw new Error(`Unknown data source: ${source}`)
      }

      const latency = Date.now() - startTime
      
      // 记录成功日志
      await prisma.dataSourceLog.create({
        data: {
          source,
          status: 'success',
          latency,
          symbol,
          timestamp: new Date()
        }
      })

      return data
    } catch (error: any) {
      const latency = Date.now() - startTime
      
      // 记录失败日志
      await prisma.dataSourceLog.create({
        data: {
          source,
          status: 'failed',
          latency,
          symbol,
          error: error.message,
          timestamp: new Date()
        }
      })

      throw error
    }
  }

  /**
   * 从Yahoo Finance获取数据
   */
  private async fetchFromYahoo(
    symbol: string,
    startDate: Date,
    endDate: Date
  ): Promise<PriceData[]> {
    const period1 = Math.floor(startDate.getTime() / 1000)
    const period2 = Math.floor(endDate.getTime() / 1000)
    
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?period1=${period1}&period2=${period2}&interval=1d`
    
    const response = await fetch(url)
    
    if (!response.ok) {
      throw new Error(`Yahoo Finance API error: ${response.status}`)
    }
    
    const data = await response.json()
    
    if (!data.chart?.result?.[0]) {
      throw new Error('Invalid data format from Yahoo Finance')
    }
    
    const result = data.chart.result[0]
    const timestamps = result.timestamp || []
    const quotes = result.indicators.quote[0]
    
    return timestamps.map((ts: number, i: number) => ({
      date: new Date(ts * 1000),
      open: quotes.open[i] || 0,
      high: quotes.high[i] || 0,
      low: quotes.low[i] || 0,
      close: quotes.close[i] || 0,
      volume: quotes.volume[i] || 0
    })).filter((d: PriceData) => d.close > 0) // 过滤无效数据
  }

  /**
   * 从Alpha Vantage获取数据
   */
  private async fetchFromAlphaVantage(
    symbol: string,
    startDate: Date,
    endDate: Date
  ): Promise<PriceData[]> {
    if (!process.env.ALPHAVANTAGE_API_KEY) {
      throw new Error('Alpha Vantage API key not configured')
    }

    const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${symbol}&outputsize=full&apikey=${process.env.ALPHAVANTAGE_API_KEY}`
    
    const response = await fetch(url)
    const data = await response.json()
    
    if (data['Error Message']) {
      throw new Error(data['Error Message'])
    }
    
    if (data['Note']) {
      // API调用频率限制
      throw new Error('API rate limit exceeded')
    }
    
    const timeSeries = data['Time Series (Daily)']
    if (!timeSeries) {
      throw new Error('Invalid data format from Alpha Vantage')
    }
    
    const results: PriceData[] = []
    
    for (const [dateStr, values] of Object.entries(timeSeries)) {
      const date = new Date(dateStr)
      
      if (date >= startDate && date <= endDate) {
        const dayData: any = values
        results.push({
          date,
          open: parseFloat(dayData['1. open']),
          high: parseFloat(dayData['2. high']),
          low: parseFloat(dayData['3. low']),
          close: parseFloat(dayData['4. close']),
          volume: parseInt(dayData['5. volume'])
        })
      }
    }
    
    return results.sort((a, b) => a.date.getTime() - b.date.getTime())
  }

  /**
   * 选择最佳数据源
   */
  private async selectBestSource(): Promise<string> {
    const scores = await Promise.all([
      this.calculateReliability(this.primarySource),
      ...this.backupSources.map(s => this.calculateReliability(s))
    ])

    const allSources = [this.primarySource, ...this.backupSources]
    const scoreMap = new Map(allSources.map((s, i) => [s, scores[i]]))

    // 选择评分最高的
    let bestSource = this.primarySource
    let bestScore = scoreMap.get(this.primarySource)?.score || 0

    for (const source of this.backupSources) {
      const score = scoreMap.get(source)?.score || 0
      if (score > bestScore) {
        bestScore = score
        bestSource = source
      }
    }

    return bestSource
  }

  /**
   * 计算数据源可靠性评分
   */
  async calculateReliability(source: string, days: number = 7): Promise<ReliabilityScore> {
    const startDate = new Date()
    startDate.setDate(startDate.getDate() - days)

    const logs = await prisma.dataSourceLog.findMany({
      where: {
        source,
        timestamp: { gte: startDate }
      },
      orderBy: { timestamp: 'desc' }
    })

    if (logs.length === 0) {
      return {
        source,
        score: 50, // 默认中等分数
        successRate: 0,
        avgLatency: 0,
        recentFailures: 0,
        lastUpdated: new Date()
      }
    }

    const successLogs = logs.filter(l => l.status === 'success')
    const successRate = (successLogs.length / logs.length) * 100

    const avgLatency = successLogs.length > 0
      ? successLogs.reduce((sum, l) => sum + (l.latency || 0), 0) / successLogs.length
      : 0

    // 计算最近连续失败次数
    let recentFailures = 0
    for (const log of logs) {
      if (log.status === 'failed') {
        recentFailures++
      } else {
        break
      }
    }

    // 计算综合评分 (0-100)
    // 成功率权重70%，延迟权重20%，最近失败权重10%
    const successScore = successRate * 0.7
    const latencyScore = Math.max(0, (1000 - avgLatency) / 10) * 0.2 // 延迟越低分数越高
    const failureScore = Math.max(0, 100 - recentFailures * 20) * 0.1

    const score = Math.min(100, successScore + latencyScore + failureScore)

    return {
      source,
      score,
      successRate,
      avgLatency,
      recentFailures,
      lastUpdated: new Date()
    }
  }

  /**
   * 记录成功
   */
  private async recordSuccess(source: string, symbol: string) {
    // 日志已在fetchFromSource中记录
    // 这里可以添加额外的成功处理逻辑
  }

  /**
   * 记录失败
   */
  private async recordFailure(source: string, symbol: string, error: string) {
    // 日志已在fetchFromSource中记录
    
    // 检查是否需要发送告警
    const recentFailures = await prisma.dataSourceLog.count({
      where: {
        source,
        status: 'failed',
        timestamp: {
          gte: new Date(Date.now() - 10 * 60 * 1000) // 最近10分钟
        }
      }
    })

    if (recentFailures >= this.alertThreshold) {
      await this.sendSourceAlert(source, `连续失败${recentFailures}次`)
    }
  }

  /**
   * 发送故障转移告警
   */
  private async sendFailoverAlert(fromSource: string, toSource: string, symbol: string) {
    try {
      console.warn(`⚠️ Failover: ${fromSource} → ${toSource} for ${symbol}`)
      
      // 可以集成邮件、钉钉、企业微信等告警渠道
      // TODO: 实现实际的告警发送逻辑
    } catch (error) {
      console.error('Failed to send failover alert:', error)
    }
  }

  /**
   * 发送数据源告警
   */
  private async sendSourceAlert(source: string, message: string) {
    try {
      console.warn(`⚠️ Data source alert: ${source} - ${message}`)
      
      // 记录到策略告警表
      await prisma.strategyAlert.create({
        data: {
          strategyId: 'system',
          alertType: 'data_source_failure',
          severity: 'high',
          message: `数据源 ${source} 异常: ${message}`,
          metadata: JSON.stringify({ source, message })
        }
      })
    } catch (error) {
      console.error('Failed to send source alert:', error)
    }
  }

  /**
   * 发送严重告警
   */
  private async sendCriticalAlert(symbol: string, message: string) {
    try {
      console.error(`🔥 CRITICAL: ${message} for ${symbol}`)
      
      await prisma.strategyAlert.create({
        data: {
          strategyId: 'system',
          alertType: 'all_sources_failed',
          severity: 'critical',
          message: `${symbol}: ${message}`,
          metadata: JSON.stringify({ symbol, message })
        }
      })
    } catch (error) {
      console.error('Failed to send critical alert:', error)
    }
  }

  /**
   * 获取所有数据源的健康状态
   */
  async getHealthStatus(): Promise<ReliabilityScore[]> {
    const allSources = [this.primarySource, ...this.backupSources]
    return await Promise.all(allSources.map(s => this.calculateReliability(s)))
  }

  /**
   * 测试所有数据源
   */
  async testAllSources(symbol: string = 'AAPL'): Promise<{
    source: string
    status: 'success' | 'failed'
    latency: number
    error?: string
  }[]> {
    const endDate = new Date()
    const startDate = new Date()
    startDate.setDate(startDate.getDate() - 7)

    const results = []
    const allSources = [this.primarySource, ...this.backupSources]

    for (const source of allSources) {
      const startTime = Date.now()
      try {
        await this.fetchFromSource(source, symbol, startDate, endDate)
        results.push({
          source,
          status: 'success' as const,
          latency: Date.now() - startTime
        })
      } catch (error: any) {
        results.push({
          source,
          status: 'failed' as const,
          latency: Date.now() - startTime,
          error: error.message
        })
      }
    }

    return results
  }
}
