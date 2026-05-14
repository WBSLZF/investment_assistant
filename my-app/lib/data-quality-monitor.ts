/**
 * 数据质量监控器
 * 功能：异常检测、数据完整性验证、自动修复
 */

import { prisma } from './prisma'
import { addDays, differenceInDays, isWeekend } from 'date-fns'

export interface DataIssue {
  id?: string
  symbol: string
  issueType: 'price_gap' | 'volume_anomaly' | 'ohlc_error' | 'missing_data' | 'duplicate_data'
  severity: 'low' | 'medium' | 'high' | 'critical'
  date: Date
  message: string
  metadata?: Record<string, any>
  fixed?: boolean
}

export interface PriceData {
  date: Date
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface QualityReport {
  symbol: string
  totalRecords: number
  issuesFound: number
  criticalIssues: number
  dataCompleteness: number // 百分比
  issues: DataIssue[]
  recommendations: string[]
}

export class DataQualityMonitor {
  /**
   * 检测数据异常
   */
  async detectAnomalies(symbol: string, startDate?: Date, endDate?: Date): Promise<DataIssue[]> {
    // 获取数据
    const whereClause: any = { symbol }
    if (startDate || endDate) {
      whereClause.date = {}
      if (startDate) whereClause.date.gte = startDate
      if (endDate) whereClause.date.lte = endDate
    }

    const data = await prisma.stockData.findMany({
      where: whereClause,
      orderBy: { date: 'asc' }
    })

    if (data.length < 2) {
      return []
    }

    const issues: DataIssue[] = []

    for (let i = 1; i < data.length; i++) {
      const current = data[i]
      const previous = data[i - 1]

      // 1. 价格跳空检测（单日涨跌超过20%可能是数据错误）
      const priceChange = Math.abs(current.close - previous.close) / previous.close
      if (priceChange > 0.2) {
        const isKnownEvent = await this.isKnownCorporateEvent(symbol, current.date)
        
        if (!isKnownEvent) {
          issues.push({
            symbol,
            issueType: 'price_gap',
            severity: priceChange > 0.5 ? 'critical' : 'high',
            date: current.date,
            message: `异常涨跌幅: ${(priceChange * 100).toFixed(2)}%`,
            metadata: {
              currentPrice: current.close,
              previousPrice: previous.close,
              changePercent: priceChange * 100
            }
          })
        }
      }

      // 2. 成交量异常（突然为0或暴增10倍）
      if (current.volume !== null && previous.volume !== null) {
        const volumeRatio = Number(current.volume) / Number(previous.volume)
        
        if (current.volume === BigInt(0)) {
          issues.push({
            symbol,
            issueType: 'volume_anomaly',
            severity: 'medium',
            date: current.date,
            message: '成交量为0',
            metadata: { volume: current.volume }
          })
        } else if (volumeRatio > 10) {
          issues.push({
            symbol,
            issueType: 'volume_anomaly',
            severity: 'medium',
            date: current.date,
            message: `成交量异常放大: ${volumeRatio.toFixed(1)}倍`,
            metadata: {
              currentVolume: current.volume,
              previousVolume: previous.volume,
              ratio: volumeRatio
            }
          })
        }
      }

      // 3. OHLC逻辑错误
      const ohlcError = this.validateOHLC(current)
      if (ohlcError) {
        issues.push({
          symbol,
          issueType: 'ohlc_error',
          severity: 'critical',
          date: current.date,
          message: ohlcError,
          metadata: {
            open: current.open,
            high: current.high,
            low: current.low,
            close: current.close
          }
        })
      }

      // 4. 数据缺失检测
      const daysDiff = differenceInDays(current.date, previous.date)
      if (daysDiff > 5) {
        const missingDays = this.countTradingDays(previous.date, current.date)
        
        if (missingDays > 0) {
          issues.push({
            symbol,
            issueType: 'missing_data',
            severity: missingDays > 10 ? 'high' : 'medium',
            date: current.date,
            message: `缺失${missingDays}个交易日数据`,
            metadata: {
              startDate: previous.date,
              endDate: current.date,
              missingDays
            }
          })
        }
      }
    }

    // 5. 检测重复数据
    const duplicates = await this.detectDuplicates(symbol, startDate, endDate)
    issues.push(...duplicates)

    // 保存问题到数据库
    for (const issue of issues) {
      await this.saveIssue(issue)
    }

    return issues
  }

  /**
   * 验证OHLC数据逻辑
   */
  private validateOHLC(data: { open: number; high: number; low: number; close: number }): string | null {
    if (data.high < data.low) {
      return 'High价格低于Low价格'
    }
    if (data.close > data.high) {
      return 'Close价格高于High价格'
    }
    if (data.close < data.low) {
      return 'Close价格低于Low价格'
    }
    if (data.open > data.high) {
      return 'Open价格高于High价格'
    }
    if (data.open < data.low) {
      return 'Open价格低于Low价格'
    }
    return null
  }

  /**
   * 检测重复数据
   */
  private async detectDuplicates(symbol: string, startDate?: Date, endDate?: Date): Promise<DataIssue[]> {
    const whereClause: any = { symbol }
    if (startDate || endDate) {
      whereClause.date = {}
      if (startDate) whereClause.date.gte = startDate
      if (endDate) whereClause.date.lte = endDate
    }

    const data = await prisma.stockData.findMany({
      where: whereClause,
      orderBy: { date: 'asc' }
    })

    const issues: DataIssue[] = []
    const dateMap = new Map<string, number>()

    for (const record of data) {
      const dateStr = record.date.toISOString().split('T')[0]
      const count = (dateMap.get(dateStr) || 0) + 1
      dateMap.set(dateStr, count)

      if (count > 1) {
        issues.push({
          symbol,
          issueType: 'duplicate_data',
          severity: 'medium',
          date: record.date,
          message: `日期${dateStr}存在${count}条重复数据`,
          metadata: { duplicateCount: count }
        })
      }
    }

    return issues
  }

  /**
   * 计算交易日天数（排除周末）
   */
  private countTradingDays(startDate: Date, endDate: Date): number {
    let count = 0
    let current = new Date(startDate)
    current.setDate(current.getDate() + 1) // 从下一天开始

    while (current < endDate) {
      if (!isWeekend(current)) {
        count++
      }
      current.setDate(current.getDate() + 1)
    }

    return count
  }

  /**
   * 检查是否为已知的公司事件（股票分割、重大新闻等）
   */
  private async isKnownCorporateEvent(symbol: string, date: Date): Promise<boolean> {
    // TODO: 可以集成外部API获取公司事件
    // 目前简单返回false
    return false
  }

  /**
   * 保存问题到数据库
   */
  private async saveIssue(issue: DataIssue): Promise<void> {
    try {
      // 检查是否已存在相同问题
      const existing = await prisma.dataQualityIssue.findFirst({
        where: {
          symbol: issue.symbol,
          issueType: issue.issueType,
          date: issue.date
        }
      })

      if (!existing) {
        await prisma.dataQualityIssue.create({
          data: {
            symbol: issue.symbol,
            issueType: issue.issueType,
            severity: issue.severity,
            date: issue.date,
            message: issue.message,
            metadata: issue.metadata ? JSON.stringify(issue.metadata) : null
          }
        })
      }
    } catch (error) {
      console.error('Failed to save issue:', error)
    }
  }

  /**
   * 自动修复数据问题
   */
  async autoFix(issue: DataIssue): Promise<boolean> {
    try {
      switch (issue.issueType) {
        case 'duplicate_data':
          return await this.fixDuplicates(issue.symbol, issue.date)
        
        case 'ohlc_error':
          return await this.fixOHLCError(issue.symbol, issue.date)
        
        case 'missing_data':
          // 缺失数据需要从外部源获取，这里标记为需要手动处理
          return false
        
        default:
          return false
      }
    } catch (error) {
      console.error('Auto fix failed:', error)
      return false
    }
  }

  /**
   * 修复重复数据
   */
  private async fixDuplicates(symbol: string, date: Date): Promise<boolean> {
    try {
      const duplicates = await prisma.stockData.findMany({
        where: { symbol, date },
        orderBy: { createdAt: 'desc' }
      })

      if (duplicates.length <= 1) return true

      // 保留最新的一条，删除其他
      const toDelete = duplicates.slice(1)
      
      for (const record of toDelete) {
        await prisma.stockData.delete({
          where: { id: record.id }
        })
      }

      // 标记问题为已修复
      await prisma.dataQualityIssue.updateMany({
        where: {
          symbol,
          date,
          issueType: 'duplicate_data'
        },
        data: {
          fixed: true,
          fixedAt: new Date()
        }
      })

      return true
    } catch (error) {
      console.error('Failed to fix duplicates:', error)
      return false
    }
  }

  /**
   * 修复OHLC错误
   */
  private async fixOHLCError(symbol: string, date: Date): Promise<boolean> {
    try {
      const record = await prisma.stockData.findFirst({
        where: { symbol, date }
      })

      if (!record) return false

      // 尝试修正逻辑错误
      const corrected = {
        high: Math.max(record.high, record.open, record.close),
        low: Math.min(record.low, record.open, record.close)
      }

      await prisma.stockData.update({
        where: { id: record.id },
        data: corrected
      })

      // 标记为已修复
      await prisma.dataQualityIssue.updateMany({
        where: {
          symbol,
          date,
          issueType: 'ohlc_error'
        },
        data: {
          fixed: true,
          fixedAt: new Date()
        }
      })

      return true
    } catch (error) {
      console.error('Failed to fix OHLC error:', error)
      return false
    }
  }

  /**
   * 生成质量报告
   */
  async generateReport(symbol: string, startDate?: Date, endDate?: Date): Promise<QualityReport> {
    const issues = await this.detectAnomalies(symbol, startDate, endDate)
    
    // 获取总记录数
    const whereClause: any = { symbol }
    if (startDate || endDate) {
      whereClause.date = {}
      if (startDate) whereClause.date.gte = startDate
      if (endDate) whereClause.date.lte = endDate
    }

    const totalRecords = await prisma.stockData.count({ where: whereClause })
    
    const criticalIssues = issues.filter(i => i.severity === 'critical').length
    
    // 计算数据完整性
    const expectedDays = startDate && endDate 
      ? this.countTradingDays(startDate, endDate)
      : totalRecords
    
    const dataCompleteness = expectedDays > 0 
      ? (totalRecords / expectedDays) * 100
      : 100

    // 生成建议
    const recommendations: string[] = []
    
    if (criticalIssues > 0) {
      recommendations.push(`发现${criticalIssues}个严重问题，建议立即处理`)
    }
    
    if (dataCompleteness < 95) {
      recommendations.push(`数据完整性${dataCompleteness.toFixed(1)}%，建议补充缺失数据`)
    }
    
    const missingDataIssues = issues.filter(i => i.issueType === 'missing_data')
    if (missingDataIssues.length > 0) {
      recommendations.push(`发现${missingDataIssues.length}处数据缺失，需要从备用数据源获取`)
    }

    return {
      symbol,
      totalRecords,
      issuesFound: issues.length,
      criticalIssues,
      dataCompleteness,
      issues,
      recommendations
    }
  }

  /**
   * 获取所有未修复的问题
   */
  async getUnresolvedIssues(symbol?: string): Promise<DataIssue[]> {
    const where: any = { fixed: false }
    if (symbol) {
      where.symbol = symbol
    }

    const issues = await prisma.dataQualityIssue.findMany({
      where,
      orderBy: [
        { severity: 'desc' },
        { createdAt: 'desc' }
      ],
      take: 100
    })

    return issues.map(i => ({
      id: i.id,
      symbol: i.symbol,
      issueType: i.issueType as any,
      severity: i.severity as any,
      date: i.date,
      message: i.message,
      metadata: i.metadata ? JSON.parse(i.metadata) : undefined,
      fixed: i.fixed
    }))
  }
}
