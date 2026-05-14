import { PriceData, Signal } from './technical-indicators'

export interface BacktestConfig {
  initialCapital: number
  positionSize: number // 每次交易仓位比例 0-1
  stopLoss: number // 止损比例
  takeProfit: number // 止盈比例
  commission: number // 手续费比例
  slippage: number // 滑点
}

export interface Trade {
  entryDate: string
  exitDate: string
  entryPrice: number
  exitPrice: number
  quantity: number
  type: 'LONG' | 'SHORT'
  pnl: number
  pnlPercent: number
  exitReason: string
}

export interface BacktestResult {
  trades: Trade[]
  equityCurve: { date: string; equity: number }[]
  metrics: {
    totalReturn: number
    annualizedReturn: number
    maxDrawdown: number
    sharpeRatio: number
    winRate: number
    profitFactor: number
    totalTrades: number
    winningTrades: number
    losingTrades: number
    avgWin: number
    avgLoss: number
    largestWin: number
    largestLoss: number
  }
}

const DEFAULT_CONFIG: BacktestConfig = {
  initialCapital: 100000,
  positionSize: 0.2,
  stopLoss: 0.05,
  takeProfit: 0.1,
  commission: 0.001,
  slippage: 0.001
}

export function runBacktest(
  data: PriceData[],
  signals: Signal[],
  config: Partial<BacktestConfig> = {}
): BacktestResult {
  const finalConfig = { ...DEFAULT_CONFIG, ...config }
  const trades: Trade[] = []
  const equityCurve: { date: string; equity: number }[] = []
  
  let capital = finalConfig.initialCapital
  let position: {
    entryPrice: number
    quantity: number
    entryDate: string
    highestPrice: number
  } | null = null
  
  // 按日期排序信号
  const sortedSignals = [...signals].sort((a, b) => 
    new Date(a.date).getTime() - new Date(b.date).getTime()
  )
  
  // 创建日期到数据的映射
  const dataMap = new Map(data.map(d => [d.date, d]))
  
  // 遍历每个交易日
  for (let i = 0; i < data.length; i++) {
    const currentData = data[i]
    const currentDate = currentData.date
    
    // 记录权益曲线
    let currentEquity = capital
    if (position) {
      const unrealizedPnl = (currentData.close - position.entryPrice) * position.quantity
      currentEquity += unrealizedPnl
    }
    equityCurve.push({ date: currentDate, equity: currentEquity })
    
    // 获取当天的信号
    const daySignals = sortedSignals.filter(s => s.date === currentDate)
    
    // 如果持有仓位，检查止损止盈
    if (position) {
      const priceChange = (currentData.close - position.entryPrice) / position.entryPrice
      
      // 更新最高价（用于移动止损）
      if (currentData.close > position.highestPrice) {
        position.highestPrice = currentData.close
      }
      
      // 检查止损
      const stopLossPrice = position.entryPrice * (1 - finalConfig.stopLoss)
      const takeProfitPrice = position.entryPrice * (1 + finalConfig.takeProfit)
      
      let shouldExit = false
      let exitReason = ''
      let exitPrice = currentData.close
      
      // 止损
      if (currentData.low <= stopLossPrice) {
        shouldExit = true
        exitReason = '止损'
        exitPrice = stopLossPrice
      }
      // 止盈
      else if (currentData.high >= takeProfitPrice) {
        shouldExit = true
        exitReason = '止盈'
        exitPrice = takeProfitPrice
      }
      // 卖出信号
      else if (daySignals.some(s => s.type === 'SELL')) {
        shouldExit = true
        exitReason = '卖出信号'
        exitPrice = currentData.close * (1 - finalConfig.slippage)
      }
      
      if (shouldExit) {
        // 计算交易成本
        const entryCost = position.entryPrice * position.quantity * finalConfig.commission
        const exitCost = exitPrice * position.quantity * finalConfig.commission
        
        // 计算盈亏（只计算价差，不包含本金）
        const grossPnl = (exitPrice - position.entryPrice) * position.quantity
        const netPnl = grossPnl - entryCost - exitCost
        
        trades.push({
          entryDate: position.entryDate,
          exitDate: currentDate,
          entryPrice: position.entryPrice,
          exitPrice,
          quantity: position.quantity,
          type: 'LONG',
          pnl: netPnl,
          pnlPercent: (exitPrice - position.entryPrice) / position.entryPrice,
          exitReason
        })
        
        // 卖出后收回：卖出金额 - 卖出手续费
        capital += exitPrice * position.quantity - exitCost
        position = null
      }
    }
    
    // 如果没有持仓，检查买入信号
    else if (!position) {
      const buySignal = daySignals.find(s => s.type === 'BUY')
      
      if (buySignal) {
        const entryPrice = currentData.close * (1 + finalConfig.slippage)
        const positionValue = capital * finalConfig.positionSize
        const quantity = Math.floor(positionValue / entryPrice)
        
        if (quantity > 0) {
          position = {
            entryPrice,
            quantity,
            entryDate: currentDate,
            highestPrice: entryPrice
          }
          
          // 扣除买入成本（本金 + 手续费）
          const entryCost = entryPrice * quantity * finalConfig.commission
          capital -= (entryPrice * quantity + entryCost)
        }
      }
    }
  }
  
  // 如果最后还有持仓，强制平仓
  if (position && data.length > 0) {
    const lastData = data[data.length - 1]
    const exitPrice = lastData.close * (1 - finalConfig.slippage)
    
    const entryCost = position.entryPrice * position.quantity * finalConfig.commission
    const exitCost = exitPrice * position.quantity * finalConfig.commission
    
    const grossPnl = (exitPrice - position.entryPrice) * position.quantity
    const netPnl = grossPnl - entryCost - exitCost
    
    trades.push({
      entryDate: position.entryDate,
      exitDate: lastData.date,
      entryPrice: position.entryPrice,
      exitPrice,
      quantity: position.quantity,
      type: 'LONG',
      pnl: netPnl,
      pnlPercent: (exitPrice - position.entryPrice) / position.entryPrice,
      exitReason: '回测结束'
    })
    
    // 卖出后收回：卖出金额 - 卖出手续费
    capital += exitPrice * position.quantity - exitCost
  }
  
  // 计算绩效指标
  const metrics = calculateMetrics(trades, equityCurve, finalConfig.initialCapital)
  
  return {
    trades,
    equityCurve,
    metrics
  }
}

function calculateMetrics(
  trades: Trade[],
  equityCurve: { date: string; equity: number }[],
  initialCapital: number
): BacktestResult['metrics'] {
  if (trades.length === 0) {
    return {
      totalReturn: 0,
      annualizedReturn: 0,
      maxDrawdown: 0,
      sharpeRatio: 0,
      winRate: 0,
      profitFactor: 0,
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      avgWin: 0,
      avgLoss: 0,
      largestWin: 0,
      largestLoss: 0
    }
  }
  
  const winningTrades = trades.filter(t => t.pnl > 0)
  const losingTrades = trades.filter(t => t.pnl <= 0)
  
  const totalProfit = winningTrades.reduce((sum, t) => sum + t.pnl, 0)
  const totalLoss = Math.abs(losingTrades.reduce((sum, t) => sum + t.pnl, 0))
  
  // 计算最大回撤
  let maxDrawdown = 0
  let peak = equityCurve[0]?.equity || initialCapital
  
  for (const point of equityCurve) {
    if (point.equity > peak) {
      peak = point.equity
    }
    const drawdown = (peak - point.equity) / peak
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown
    }
  }
  
  // 计算夏普比率（简化版）
  const returns = []
  for (let i = 1; i < equityCurve.length; i++) {
    const dailyReturn = (equityCurve[i].equity - equityCurve[i - 1].equity) / equityCurve[i - 1].equity
    returns.push(dailyReturn)
  }
  
  const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length
  const variance = returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length
  const stdDev = Math.sqrt(variance)
  const sharpeRatio = stdDev === 0 ? 0 : (avgReturn / stdDev) * Math.sqrt(252) // 年化
  
  // 计算总收益率
  const finalEquity = equityCurve[equityCurve.length - 1]?.equity || initialCapital
  const totalReturn = (finalEquity - initialCapital) / initialCapital
  
  // 估算年化收益率（假设252个交易日/年）
  const tradingDays = equityCurve.length
  const years = tradingDays / 252
  const annualizedReturn = years > 0 ? Math.pow(1 + totalReturn, 1 / years) - 1 : 0
  
  return {
    totalReturn,
    annualizedReturn,
    maxDrawdown,
    sharpeRatio,
    winRate: winningTrades.length / trades.length,
    profitFactor: totalLoss === 0 ? totalProfit : totalProfit / totalLoss,
    totalTrades: trades.length,
    winningTrades: winningTrades.length,
    losingTrades: losingTrades.length,
    avgWin: winningTrades.length > 0 ? totalProfit / winningTrades.length : 0,
    avgLoss: losingTrades.length > 0 ? totalLoss / losingTrades.length : 0,
    largestWin: winningTrades.length > 0 ? Math.max(...winningTrades.map(t => t.pnl)) : 0,
    largestLoss: losingTrades.length > 0 ? Math.min(...losingTrades.map(t => t.pnl)) : 0
  }
}

// 生成回测报告
export function generateBacktestReport(result: BacktestResult): string {
  const { metrics, trades } = result
  
  return `
========================================
         回测报告
========================================

【绩效指标】
总收益率: ${(metrics.totalReturn * 100).toFixed(2)}%
年化收益率: ${(metrics.annualizedReturn * 100).toFixed(2)}%
最大回撤: ${(metrics.maxDrawdown * 100).toFixed(2)}%
夏普比率: ${metrics.sharpeRatio.toFixed(2)}
胜率: ${(metrics.winRate * 100).toFixed(2)}%
盈亏比: ${metrics.profitFactor.toFixed(2)}

【交易统计】
总交易次数: ${metrics.totalTrades}
盈利次数: ${metrics.winningTrades}
亏损次数: ${metrics.losingTrades}
平均盈利: $${metrics.avgWin.toFixed(2)}
平均亏损: $${metrics.avgLoss.toFixed(2)}
最大盈利: $${metrics.largestWin.toFixed(2)}
最大亏损: $${metrics.largestLoss.toFixed(2)}

【最近5笔交易】
${trades.slice(-5).map(t => 
  `${t.entryDate} - ${t.exitDate}: ${t.type} ${t.pnl >= 0 ? '+' : ''}$${t.pnl.toFixed(2)} (${t.exitReason})`
).join('\n')}

========================================
  `.trim()
}