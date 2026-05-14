/**
 * 策略监控器
 * 功能：每日更新、信号准确性追踪、性能衰减检测、自动告警
 */

import { prisma } from './prisma'
import { FailoverDataFetcher } from './failover-data-fetcher'
import { subDays, differenceInDays } from 'date-fns'

export interface SignalAccuracy {
  signalId: string
  symbol: string
  signalType: string
  signalPrice: number
  signalDate: Date
  evaluationDate: Date
  expectedReturn: number
  actualReturn: number
  accuracy: number
  isCorrect: boolean
}

export interface StrategyHealth {
  strategyId: string
  strategyName: string
  status: 'healthy' | 'degraded' | 'critical'
  recentSignals: number
  signalAccuracy: number
  avgReturn: number
  sharpeRatio: number
  alerts: string[]
}

export class StrategyMonitor {
  private dataFetcher = new FailoverDataFetcher()
  private evaluationPeriod = 7 // 信号发出后7天评估

  /**
   * 每日更新所有活跃策略
   */
  async dailyUpdate(): Promise<void> {
    console.log('Starting daily strategy update...')
    
    const strategies = await prisma.tradingStrategy.findMany({
      where: { isActive: true }
    })
    
    for (const strategy of strategies) {
      try {
        console.log(`Updating strategy: ${strategy.name}`)
        
        // 1. 生成新信号
        await this.generateSignals(strategy.id)
        
        // 2. 评估历史信号
        await this.evaluateSignals(strategy.id)
        
        // 3. 检测性能衰减
        await this.detectPerformanceDecay(strategy.id)
        
        // 4. 更新健康状态
        await this.updateHealthStatus(strategy.id)
        
      } catch (error) {
        console.error(`Failed to update strategy ${strategy.name}:`, error)
      }
    }
    
    console.log('Daily strategy update completed')
  }

  /**
   * 生成新信号（简化版，实际应调用策略引擎）
   */
  private async generateSignals(strategyId: string): Promise<void> {
    // TODO: 集成实际的策略信号生成逻辑
    // 这里仅作为示例
    console.log(`Generating signals for strategy ${strategyId}`)
  }

  /**
   * 评估历史信号准确性
   */
  async evaluateSignals(strategyId?: string): Promise<SignalAccuracy[]> {
    // 获取N天前的信号
    const evaluationDate = subDays(new Date(), this.evaluationPeriod)
    const targetDate = subDays(evaluationDate, 1)
    
    const where: any = {
      createdAt: {
        gte: targetDate,
        lte: evaluationDate
      },
      executed: true
    }
    
    if (strategyId) {
      where.strategyId = strategyId
    }
    
    const signals = await prisma.tradingSignal.findMany({
      where,
      include: {
        performance: true
      }
    })
    
    const accuracies: SignalAccuracy[] = []
    
    for (const signal of signals) {
      // 检查是否已评估
      if (signal.performance && signal.performance.length > 0) {
        continue
      }
      
      try {
        const accuracy = await this.evaluateSingleSignal(signal)
        if (accuracy) {
          accuracies.push(accuracy)
        }
      } catch (error) {
        console.error(`Failed to evaluate signal ${signal.id}:`, error)
      }
    }
    
    return accuracies
  }

  /**
   * 评估单个信号
   */
  private async evaluateSingleSignal(signal: any): Promise<SignalAccuracy | null> {
    try {
      const signalDate = new Date(signal.createdAt)
      const evaluationDate = addDays(signalDate, this.evaluationPeriod)
      
      // 获取信号发出时和评估时的价格
      const endDate = new Date()
      const startDate = subDays(signalDate, 1)
      
      const priceData = await this.dataFetcher.fetchWithFailover(
        signal.symbol,
        startDate,
        endDate
      )
      
      if (priceData.length < 2) {
        return null
      }
      
      // 找到信号日期和评估日期的价格
      const signalDayData = priceData.find(d => 
        differenceInDays(d.date, signalDate) === 0
      )
      
      const evaluationDayData = priceData.find(d =>
        differenceInDays(d.date, evaluationDate) === 0
      ) || priceData[priceData.length - 1]
      
      if (!signalDayData || !evaluationDayData) {
        return null
      }
      
      const signalPrice = signalDayData.close
      const evaluationPrice = evaluationDayData.close
      
      // 计算实际收益
      const actualReturn = (evaluationPrice - signalPrice) / signalPrice
      
      // 根据信号类型判断是否正确
      let isCorrect = false
      if (signal.signalType === 'BUY') {
        isCorrect = actualReturn > 0
      } else if (signal.signalType === 'SELL') {
        isCorrect = actualReturn < 0
      }
      
      const accuracy = isCorrect ? 1 : 0
      const expectedReturn = signal.confidence || 0
      
      // 保存评估结果
      await prisma.signalPerformance.create({
        data: {
          signalId: signal.id,
          expectedReturn,
          actualReturn,
          accuracy,
          evaluatedAt: evaluationDate
        }
      })
      
      return {
        signalId: signal.id,
        symbol: signal.symbol,
        signalType: signal.signalType,
        signalPrice,
        signalDate,
        evaluationDate,
        expectedReturn,
        actualReturn,
        accuracy,
        isCorrect
      }
    } catch (error) {
      console.error('Failed to evaluate signal:', error)
      return null
    }
  }

  /**
   * 检测性能衰减
   */
  async detectPerformanceDecay(strategyId: string): Promise<void> {
    // 获取最近30天和之前30天的信号表现
    const recent30Days = await this.getSignalPerformance(strategyId, 30)
    const previous30Days = await this.getSignalPerformance(strategyId, 60, 30)
    
    if (recent30Days.totalSignals < 10 || previous30Days.totalSignals < 10) {
      // 数据不足，无法判断
      return
    }
    
    // 计算性能变化
    const accuracyDrop = previous30Days.accuracy - recent30Days.accuracy
    const returnDrop = previous30Days.avgReturn - recent30Days.avgReturn
    
    // 判断是否需要告警
    if (accuracyDrop > 0.15) { // 准确率下降超过15%
      await this.createAlert(
        strategyId,
        'performance_decay',
        'high',
        `策略准确率下降${(accuracyDrop * 100).toFixed(1)}%，从${(previous30Days.accuracy * 100).toFixed(1)}%降至${(recent30Days.accuracy * 100).toFixed(1)}%`,
        { accuracyDrop, recent30Days, previous30Days }
      )
    }
    
    if (returnDrop > 0.05) { // 平均收益下降超过5%
      await this.createAlert(
        strategyId,
        'performance_decay',
        'medium',
        `策略平均收益下降${(returnDrop * 100).toFixed(1)}%`,
        { returnDrop, recent30Days, previous30Days }
      )
    }
  }

  /**
   * 获取信号表现统计
   */
  private async getSignalPerformance(
    strategyId: string,
    days: number,
    offset: number = 0
  ): Promise<{
    totalSignals: number
    accuracy: number
    avgReturn: number
  }> {
    const endDate = subDays(new Date(), offset)
    const startDate = subDays(endDate, days)
    
    const performances = await prisma.signalPerformance.findMany({
      where: {
        signal: {
          strategyId
        },
        evaluatedAt: {
          gte: startDate,
          lte: endDate
        }
      }
    })
    
    if (performances.length === 0) {
      return { totalSignals: 0, accuracy: 0, avgReturn: 0 }
    }
    
    const totalSignals = performances.length
    const accuracy = performances.reduce((sum, p) => sum + p.accuracy, 0) / totalSignals
    const avgReturn = performances.reduce((sum, p) => sum + p.actualReturn, 0) / totalSignals
    
    return { totalSignals, accuracy, avgReturn }
  }

  /**
   * 更新策略健康状态
   */
  async updateHealthStatus(strategyId: string): Promise<StrategyHealth> {
    const strategy = await prisma.tradingStrategy.findUnique({
      where: { id: strategyId }
    })
    
    if (!strategy) {
      throw new Error('Strategy not found')
    }
    
    // 获取最近30天的表现
    const performance = await this.getSignalPerformance(strategyId, 30)
    
    // 获取未解决的告警
    const alerts = await prisma.strategyAlert.findMany({
      where: {
        strategyId,
        resolved: false
      },
      orderBy: { createdAt: 'desc' },
      take: 5
    })
    
    // 判断健康状态
    let status: 'healthy' | 'degraded' | 'critical' = 'healthy'
    
    if (performance.accuracy < 0.4 || performance.avgReturn < -0.02) {
      status = 'critical'
    } else if (performance.accuracy < 0.5 || performance.avgReturn < 0) {
      status = 'degraded'
    }
    
    const criticalAlerts = alerts.filter(a => a.severity === 'critical')
    if (criticalAlerts.length > 0) {
      status = 'critical'
    }
    
    // 简单的夏普比率估算
    const returns = await prisma.signalPerformance.findMany({
      where: {
        signal: {
          strategyId
        }
      },
      select: { actualReturn: true }
    })
    
    const avgReturn = returns.length > 0
      ? returns.reduce((sum, r) => sum + r.actualReturn, 0) / returns.length
      : 0
    
    const variance = returns.length > 0
      ? returns.reduce((sum, r) => sum + Math.pow(r.actualReturn - avgReturn, 2), 0) / returns.length
      : 0
    
    const sharpeRatio = variance > 0 ? avgReturn / Math.sqrt(variance) : 0
    
    return {
      strategyId,
      strategyName: strategy.name,
      status,
      recentSignals: performance.totalSignals,
      signalAccuracy: performance.accuracy,
      avgReturn: performance.avgReturn,
      sharpeRatio,
      alerts: alerts.map(a => a.message)
    }
  }

  /**
   * 创建告警
   */
  async createAlert(
    strategyId: string,
    alertType: string,
    severity: 'low' | 'medium' | 'high' | 'critical',
    message: string,
    metadata?: any
  ): Promise<void> {
    try {
      await prisma.strategyAlert.create({
        data: {
          strategyId,
          alertType,
          severity,
          message,
          metadata: metadata ? JSON.stringify(metadata) : null
        }
      })
      
      console.log(`[${severity.toUpperCase()}] ${message}`)
    } catch (error) {
      console.error('Failed to create alert:', error)
    }
  }

  /**
   * 获取策略告警
   */
  async getAlerts(
    strategyId?: string,
    resolved: boolean = false
  ): Promise<any[]> {
    const where: any = { resolved }
    if (strategyId) {
      where.strategyId = strategyId
    }
    
    return await prisma.strategyAlert.findMany({
      where,
      orderBy: [
        { severity: 'desc' },
        { createdAt: 'desc' }
      ],
      take: 50
    })
  }

  /**
   * 解决告警
   */
  async resolveAlert(alertId: string): Promise<void> {
    await prisma.strategyAlert.update({
      where: { id: alertId },
      data: {
        resolved: true,
        resolvedAt: new Date()
      }
    })
  }

  /**
   * 获取策略摘要报告
   */
  async getSummaryReport(): Promise<{
    totalStrategies: number
    activeStrategies: number
    healthyStrategies: number
    degradedStrategies: number
    criticalStrategies: number
    unresolvedAlerts: number
  }> {
    const strategies = await prisma.tradingStrategy.findMany()
    const activeStrategies = strategies.filter(s => s.isActive)
    
    const healthStatuses = await Promise.all(
      activeStrategies.map(s => this.updateHealthStatus(s.id))
    )
    
    const unresolvedAlerts = await prisma.strategyAlert.count({
      where: { resolved: false }
    })
    
    return {
      totalStrategies: strategies.length,
      activeStrategies: activeStrategies.length,
      healthyStrategies: healthStatuses.filter(h => h.status === 'healthy').length,
      degradedStrategies: healthStatuses.filter(h => h.status === 'degraded').length,
      criticalStrategies: healthStatuses.filter(h => h.status === 'critical').length,
      unresolvedAlerts
    }
  }
}

// 辅助函数
function addDays(date: Date, days: number): Date {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}
