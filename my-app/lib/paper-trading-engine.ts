/**
 * 纸面交易引擎（模拟交易系统）
 * 功能：执行模拟交易、持仓管理、每日对账、绩效追踪
 */

import { prisma } from './prisma'
import { FailoverDataFetcher } from './failover-data-fetcher'

export interface TradingSignal {
  id: string
  strategyId: string
  symbol: string
  signalType: 'BUY' | 'SELL' | 'HOLD'
  price: number
  volume?: number
  confidence: number
  createdAt: Date
}

export interface Position {
  symbol: string
  strategyId: string | null
  quantity: number
  avgPrice: number
  currentPrice: number
  unrealizedPnl: number
  returnPercent: number
}

export interface TradeExecution {
  id: string
  symbol: string
  strategyId: string | null
  tradeType: 'BUY' | 'SELL'
  quantity: number
  price: number
  totalAmount: number
  pnl?: number
  tradeDate: Date
}

export interface PerformanceMetrics {
  totalTrades: number
  winningTrades: number
  losingTrades: number
  winRate: number
  totalPnl: number
  avgWin: number
  avgLoss: number
  profitFactor: number
  largestWin: number
  largestLoss: number
}

export class PaperTradingEngine {
  private dataFetcher = new FailoverDataFetcher()
  private defaultCapital = 100000 // 默认初始资金10万

  /**
   * 执行纸面交易
   */
  async executePaperTrade(signal: TradingSignal, capital?: number): Promise<TradeExecution | null> {
    try {
      // 获取实时价格
      const realTimePrice = await this.getRealTimePrice(signal.symbol)
      
      if (signal.signalType === 'BUY') {
        return await this.executeBuy(signal, realTimePrice, capital)
      } else if (signal.signalType === 'SELL') {
        return await this.executeSell(signal, realTimePrice)
      }
      
      return null
    } catch (error) {
      console.error('Failed to execute paper trade:', error)
      throw error
    }
  }

  /**
   * 执行买入
   */
  private async executeBuy(
    signal: TradingSignal,
    price: number,
    capital?: number
  ): Promise<TradeExecution> {
    // 计算购买数量
    const availableCapital = capital || this.defaultCapital
    const quantity = signal.volume || Math.floor((availableCapital * 0.1) / price) // 默认使用10%资金
    
    if (quantity <= 0) {
      throw new Error('Insufficient capital for trade')
    }

    const totalAmount = quantity * price

    // 检查是否已有持仓
    const existingPosition = await prisma.mockPosition.findUnique({
      where: {
        symbol_strategyId: {
          symbol: signal.symbol,
          strategyId: signal.strategyId || null
        }
      }
    })

    if (existingPosition) {
      // 加仓 - 更新平均成本
      const totalQuantity = existingPosition.quantity + quantity
      const newAvgPrice = 
        (existingPosition.avgPrice * existingPosition.quantity + price * quantity) / totalQuantity

      await prisma.mockPosition.update({
        where: {
          symbol_strategyId: {
            symbol: signal.symbol,
            strategyId: signal.strategyId || null
          }
        },
        data: {
          quantity: totalQuantity,
          avgPrice: newAvgPrice,
          currentPrice: price,
          unrealizedPnl: (price - newAvgPrice) * totalQuantity
        }
      })
    } else {
      // 新建持仓
      await prisma.mockPosition.create({
        data: {
          symbol: signal.symbol,
          strategyId: signal.strategyId || null,
          quantity,
          avgPrice: price,
          currentPrice: price,
          unrealizedPnl: 0
        }
      })
    }

    // 记录交易
    const trade = await prisma.mockTrade.create({
      data: {
        symbol: signal.symbol,
        strategyId: signal.strategyId || null,
        tradeType: 'BUY',
        quantity,
        price,
        totalAmount,
        tradeDate: new Date()
      }
    })

    // 标记信号为已执行
    await prisma.tradingSignal.update({
      where: { id: signal.id },
      data: {
        executed: true,
        executedAt: new Date()
      }
    })

    return {
      id: trade.id,
      symbol: trade.symbol,
      strategyId: trade.strategyId,
      tradeType: trade.tradeType as 'BUY',
      quantity: trade.quantity,
      price: trade.price,
      totalAmount: trade.totalAmount,
      tradeDate: trade.tradeDate
    }
  }

  /**
   * 执行卖出
   */
  private async executeSell(signal: TradingSignal, price: number): Promise<TradeExecution> {
    // 查找持仓
    const position = await prisma.mockPosition.findUnique({
      where: {
        symbol_strategyId: {
          symbol: signal.symbol,
          strategyId: signal.strategyId || null
        }
      }
    })

    if (!position) {
      throw new Error('No position found to sell')
    }

    const quantity = signal.volume || position.quantity // 默认全部卖出
    
    if (quantity > position.quantity) {
      throw new Error('Insufficient position quantity')
    }

    const totalAmount = quantity * price
    const pnl = (price - position.avgPrice) * quantity

    // 更新或删除持仓
    if (quantity === position.quantity) {
      // 全部卖出，删除持仓
      await prisma.mockPosition.delete({
        where: {
          symbol_strategyId: {
            symbol: signal.symbol,
            strategyId: signal.strategyId || null
          }
        }
      })
    } else {
      // 部分卖出，更新持仓
      await prisma.mockPosition.update({
        where: {
          symbol_strategyId: {
            symbol: signal.symbol,
            strategyId: signal.strategyId || null
          }
        },
        data: {
          quantity: position.quantity - quantity,
          currentPrice: price,
          unrealizedPnl: (price - position.avgPrice) * (position.quantity - quantity)
        }
      })
    }

    // 记录交易
    const trade = await prisma.mockTrade.create({
      data: {
        symbol: signal.symbol,
        strategyId: signal.strategyId || null,
        tradeType: 'SELL',
        quantity,
        price,
        totalAmount,
        pnl,
        tradeDate: new Date()
      }
    })

    // 标记信号为已执行
    await prisma.tradingSignal.update({
      where: { id: signal.id },
      data: {
        executed: true,
        executedAt: new Date()
      }
    })

    return {
      id: trade.id,
      symbol: trade.symbol,
      strategyId: trade.strategyId,
      tradeType: trade.tradeType as 'SELL',
      quantity: trade.quantity,
      price: trade.price,
      totalAmount: trade.totalAmount,
      pnl: trade.pnl || undefined,
      tradeDate: trade.tradeDate
    }
  }

  /**
   * 获取实时价格
   */
  private async getRealTimePrice(symbol: string): Promise<number> {
    try {
      const endDate = new Date()
      const startDate = new Date()
      startDate.setDate(startDate.getDate() - 1)
      
      const data = await this.dataFetcher.fetchWithFailover(symbol, startDate, endDate)
      
      if (data.length === 0) {
        throw new Error('No price data available')
      }
      
      return data[data.length - 1].close
    } catch (error) {
      console.error('Failed to get real-time price:', error)
      throw error
    }
  }

  /**
   * 每日对账 - 更新所有持仓的当前价格和盈亏
   */
  async dailyReconciliation(): Promise<void> {
    const positions = await prisma.mockPosition.findMany()
    
    console.log(`Running daily reconciliation for ${positions.length} positions...`)
    
    for (const position of positions) {
      try {
        const currentPrice = await this.getRealTimePrice(position.symbol)
        const unrealizedPnl = (currentPrice - position.avgPrice) * position.quantity
        
        await prisma.mockPosition.update({
          where: { id: position.id },
          data: {
            currentPrice,
            unrealizedPnl
          }
        })
        
        console.log(`Updated ${position.symbol}: Price=${currentPrice}, PnL=${unrealizedPnl.toFixed(2)}`)
      } catch (error) {
        console.error(`Failed to update position ${position.symbol}:`, error)
      }
    }
    
    console.log('Daily reconciliation completed')
  }

  /**
   * 获取所有持仓
   */
  async getPositions(strategyId?: string): Promise<Position[]> {
    const where = strategyId ? { strategyId } : {}
    
    const positions = await prisma.mockPosition.findMany({
      where,
      orderBy: { updatedAt: 'desc' }
    })
    
    return positions.map(p => ({
      symbol: p.symbol,
      strategyId: p.strategyId,
      quantity: p.quantity,
      avgPrice: p.avgPrice,
      currentPrice: p.currentPrice,
      unrealizedPnl: p.unrealizedPnl,
      returnPercent: ((p.currentPrice - p.avgPrice) / p.avgPrice) * 100
    }))
  }

  /**
   * 获取交易历史
   */
  async getTradeHistory(strategyId?: string, limit: number = 50): Promise<TradeExecution[]> {
    const where = strategyId ? { strategyId } : {}
    
    const trades = await prisma.mockTrade.findMany({
      where,
      orderBy: { tradeDate: 'desc' },
      take: limit
    })
    
    return trades.map(t => ({
      id: t.id,
      symbol: t.symbol,
      strategyId: t.strategyId,
      tradeType: t.tradeType as 'BUY' | 'SELL',
      quantity: t.quantity,
      price: t.price,
      totalAmount: t.totalAmount,
      pnl: t.pnl || undefined,
      tradeDate: t.tradeDate
    }))
  }

  /**
   * 计算策略绩效指标
   */
  async calculatePerformance(strategyId?: string): Promise<PerformanceMetrics> {
    const where = strategyId ? { strategyId } : {}
    
    const trades = await prisma.mockTrade.findMany({
      where: {
        ...where,
        tradeType: 'SELL' // 只统计平仓交易
      }
    })
    
    const winningTrades = trades.filter(t => (t.pnl || 0) > 0)
    const losingTrades = trades.filter(t => (t.pnl || 0) < 0)
    
    const totalPnl = trades.reduce((sum, t) => sum + (t.pnl || 0), 0)
    const totalWin = winningTrades.reduce((sum, t) => sum + (t.pnl || 0), 0)
    const totalLoss = Math.abs(losingTrades.reduce((sum, t) => sum + (t.pnl || 0), 0))
    
    return {
      totalTrades: trades.length,
      winningTrades: winningTrades.length,
      losingTrades: losingTrades.length,
      winRate: trades.length > 0 ? (winningTrades.length / trades.length) * 100 : 0,
      totalPnl,
      avgWin: winningTrades.length > 0 ? totalWin / winningTrades.length : 0,
      avgLoss: losingTrades.length > 0 ? totalLoss / losingTrades.length : 0,
      profitFactor: totalLoss > 0 ? totalWin / totalLoss : 0,
      largestWin: winningTrades.length > 0 ? Math.max(...winningTrades.map(t => t.pnl || 0)) : 0,
      largestLoss: losingTrades.length > 0 ? Math.min(...losingTrades.map(t => t.pnl || 0)) : 0
    }
  }

  /**
   * 获取权益曲线
   */
  async getEquityCurve(strategyId?: string): Promise<{ date: Date; equity: number }[]> {
    const where = strategyId ? { strategyId } : {}
    
    const trades = await prisma.mockTrade.findMany({
      where,
      orderBy: { tradeDate: 'asc' }
    })
    
    let equity = this.defaultCapital
    const curve: { date: Date; equity: number }[] = [
      { date: new Date(0), equity }
    ]
    
    for (const trade of trades) {
      if (trade.tradeType === 'BUY') {
        equity -= trade.totalAmount
      } else {
        equity += trade.totalAmount
      }
      
      curve.push({
        date: trade.tradeDate,
        equity
      })
    }
    
    return curve
  }

  /**
   * 清空所有模拟交易数据
   */
  async resetPaperTrading(strategyId?: string): Promise<void> {
    const where = strategyId ? { strategyId } : {}
    
    await prisma.mockPosition.deleteMany({ where })
    await prisma.mockTrade.deleteMany({ where })
    
    console.log(`Paper trading data reset${strategyId ? ` for strategy ${strategyId}` : ''}`)
  }
}
