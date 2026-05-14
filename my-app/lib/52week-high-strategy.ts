import { PriceData, Signal } from './technical-indicators'

/**
 * 52周高点突破策略
 * 
 * 理论基础：
 * - Jegadeesh & Titman (1993) "Returns to Buying Winners and Selling Losers"
 * - George & Hwang (2004) "The 52-Week High and Momentum Investing"
 * 
 * 核心逻辑：
 * 股票价格接近52周高点时，表示强劲的动量，容易继续上涨
 * 
 * 买入信号：当前价格 > 52周高点的某个阈值（如95%）
 * 卖出信号：当前价格 < 52周高点的某个阈值（如80%）或持仓时间超过一定期限
 */

export interface Week52HighConfig {
  lookbackPeriod?: number          // 回溯期（天数，默认252 = 52周）
  buyThreshold?: number            // 买入阈值（默认0.95 = 95%）
  sellThreshold?: number           // 卖出阈值（默认0.80 = 80%）
  holdingPeriod?: number           // 最长持仓期（天数，默认60）
  minPriceLevel?: number           // 最低价格水平（避免低价股，默认5）
}

export function generate52WeekHighSignals(
  data: PriceData[],
  config: Week52HighConfig = {}
): Signal[] {
  const {
    lookbackPeriod = 252,
    buyThreshold = 0.95,
    sellThreshold = 0.80,
    holdingPeriod = 60,
    minPriceLevel = 5
  } = config

  const signals: Signal[] = []
  let isHolding = false
  let entryDate = ''
  let entryPrice = 0

  for (let i = lookbackPeriod; i < data.length; i++) {
    const currentPrice = data[i].close
    const currentDate = data[i].date

    // 过滤低价股
    if (currentPrice < minPriceLevel) {
      continue
    }

    // 计算过去N天的最高价
    const historicalSlice = data.slice(i - lookbackPeriod, i)
    const week52High = Math.max(...historicalSlice.map(d => d.high))

    // 计算当前价格相对52周高点的比例
    const priceRatio = currentPrice / week52High

    // 计算持仓天数
    const holdingDays = isHolding 
      ? this.calculateDaysBetween(entryDate, currentDate)
      : 0

    if (!isHolding) {
      // 买入信号：接近52周高点
      if (priceRatio >= buyThreshold) {
        const confidence = Math.min(priceRatio, 0.95)
        
        signals.push({
          date: currentDate,
          type: 'BUY',
          price: currentPrice,
          confidence,
          reason: `52周高点突破: 当前价格${currentPrice.toFixed(2)}为52周高点${week52High.toFixed(2)}的${(priceRatio * 100).toFixed(1)}%`
        })

        isHolding = true
        entryDate = currentDate
        entryPrice = currentPrice
      }
    } else {
      // 卖出信号
      let shouldSell = false
      let sellReason = ''

      // 条件1：价格大幅回落
      if (priceRatio < sellThreshold) {
        shouldSell = true
        sellReason = `价格回落至52周高点的${(priceRatio * 100).toFixed(1)}%（低于${(sellThreshold * 100).toFixed(0)}%阈值）`
      }

      // 条件2：持仓时间过长
      if (holdingDays >= holdingPeriod) {
        shouldSell = true
        sellReason = `持仓${holdingDays}天，达到最长持仓期限`
      }

      // 条件3：止盈（可选）- 相对买入价上涨超过20%
      const profitRatio = (currentPrice - entryPrice) / entryPrice
      if (profitRatio > 0.20) {
        shouldSell = true
        sellReason = `止盈: 收益率${(profitRatio * 100).toFixed(1)}%（超过20%）`
      }

      // 条件4：止损（可选）- 相对买入价下跌超过10%
      if (profitRatio < -0.10) {
        shouldSell = true
        sellReason = `止损: 亏损${(profitRatio * 100).toFixed(1)}%（超过10%）`
      }

      if (shouldSell) {
        signals.push({
          date: currentDate,
          type: 'SELL',
          price: currentPrice,
          confidence: 0.75,
          reason: sellReason
        })

        isHolding = false
        entryDate = ''
        entryPrice = 0
      }
    }
  }

  return signals
}

/**
 * 52周高点动量因子
 * 
 * 可以作为独立因子使用
 * 值越接近1，表示越接近52周高点（动量越强）
 */
export function calculate52WeekHighRatio(
  data: PriceData[],
  lookbackPeriod: number = 252
): number[] {
  const ratios: number[] = []

  for (let i = 0; i < data.length; i++) {
    if (i < lookbackPeriod) {
      ratios.push(NaN)
      continue
    }

    const currentPrice = data[i].close
    const historicalSlice = data.slice(i - lookbackPeriod, i)
    const week52High = Math.max(...historicalSlice.map(d => d.high))

    const ratio = currentPrice / week52High
    ratios.push(ratio)
  }

  return ratios
}

/**
 * 增强版52周高点策略
 * 
 * 结合多个过滤条件：
 * 1. 成交量确认（突破时成交量放大）
 * 2. 趋势确认（短期均线 > 长期均线）
 * 3. 波动率过滤（避免在极端波动时交易）
 */
export function generateEnhanced52WeekHighSignals(
  data: PriceData[],
  config: Week52HighConfig = {}
): Signal[] {
  const {
    lookbackPeriod = 252,
    buyThreshold = 0.95,
    sellThreshold = 0.80,
    holdingPeriod = 60,
    minPriceLevel = 5
  } = config

  const signals: Signal[] = []
  let isHolding = false
  let entryDate = ''
  let entryPrice = 0

  // 计算辅助指标
  const ma20 = calculateSMA(data.map(d => d.close), 20)
  const ma50 = calculateSMA(data.map(d => d.close), 50)
  const avgVolume = calculateSMA(data.map(d => d.volume), 20)

  for (let i = lookbackPeriod; i < data.length; i++) {
    const currentPrice = data[i].close
    const currentDate = data[i].date
    const currentVolume = data[i].volume

    if (currentPrice < minPriceLevel) {
      continue
    }

    const historicalSlice = data.slice(i - lookbackPeriod, i)
    const week52High = Math.max(...historicalSlice.map(d => d.high))
    const priceRatio = currentPrice / week52High

    const holdingDays = isHolding 
      ? this.calculateDaysBetween(entryDate, currentDate)
      : 0

    if (!isHolding) {
      // 买入过滤条件
      const isPriceNear52High = priceRatio >= buyThreshold
      const isVolumeConfirmed = currentVolume > avgVolume[i] * 1.2  // 成交量放大20%
      const isTrendConfirmed = ma20[i] > ma50[i]  // 短期均线在长期均线之上

      if (isPriceNear52High && isVolumeConfirmed && isTrendConfirmed) {
        const confidence = Math.min(
          priceRatio * 0.6 +
          (currentVolume / avgVolume[i] / 2) * 0.2 +
          0.2,
          0.95
        )

        signals.push({
          date: currentDate,
          type: 'BUY',
          price: currentPrice,
          confidence,
          reason: `增强52周高点突破: 
- 价格比例: ${(priceRatio * 100).toFixed(1)}%
- 成交量放大: ${((currentVolume / avgVolume[i] - 1) * 100).toFixed(1)}%
- 趋势确认: MA20 > MA50`
        })

        isHolding = true
        entryDate = currentDate
        entryPrice = currentPrice
      }
    } else {
      // 卖出逻辑（与基础版相同）
      let shouldSell = false
      let sellReason = ''

      if (priceRatio < sellThreshold) {
        shouldSell = true
        sellReason = `价格回落至${(priceRatio * 100).toFixed(1)}%`
      }

      if (holdingDays >= holdingPeriod) {
        shouldSell = true
        sellReason = `持仓${holdingDays}天达到期限`
      }

      const profitRatio = (currentPrice - entryPrice) / entryPrice
      if (profitRatio > 0.20) {
        shouldSell = true
        sellReason = `止盈${(profitRatio * 100).toFixed(1)}%`
      }

      if (profitRatio < -0.10) {
        shouldSell = true
        sellReason = `止损${(profitRatio * 100).toFixed(1)}%`
      }

      // 额外卖出条件：趋势反转
      if (ma20[i] < ma50[i]) {
        shouldSell = true
        sellReason = `趋势反转: MA20 < MA50`
      }

      if (shouldSell) {
        signals.push({
          date: currentDate,
          type: 'SELL',
          price: currentPrice,
          confidence: 0.75,
          reason: sellReason
        })

        isHolding = false
      }
    }
  }

  return signals
}

// ========== 辅助函数 ==========

function calculateSMA(data: number[], period: number): number[] {
  const result: number[] = []
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      result.push(NaN)
      continue
    }
    const sum = data.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0)
    result.push(sum / period)
  }
  return result
}

function calculateDaysBetween(date1: string, date2: string): number {
  const d1 = new Date(date1)
  const d2 = new Date(date2)
  const diffTime = Math.abs(d2.getTime() - d1.getTime())
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
}

/**
 * 组合策略：52周高点 + 相对强弱
 * 
 * 只在股票表现优于市场指数时买入
 */
export function generate52WeekHighWithRelativeStrength(
  stockData: PriceData[],
  indexData: PriceData[],
  config: Week52HighConfig = {}
): Signal[] {
  // 计算相对强度
  const relativeStrength: number[] = []
  for (let i = 0; i < Math.min(stockData.length, indexData.length); i++) {
    if (i === 0) {
      relativeStrength.push(1)
      continue
    }
    
    const stockReturn = (stockData[i].close - stockData[i - 1].close) / stockData[i - 1].close
    const indexReturn = (indexData[i].close - indexData[i - 1].close) / indexData[i - 1].close
    
    relativeStrength.push(relativeStrength[i - 1] * (1 + stockReturn - indexReturn))
  }

  // 计算相对强度的移动平均
  const rsMA = calculateSMA(relativeStrength, 20)

  // 基于52周高点生成信号
  const baseSignals = generate52WeekHighSignals(stockData, config)

  // 过滤：只保留相对强度上升的买入信号
  const filteredSignals = baseSignals.filter((signal, idx) => {
    if (signal.type === 'SELL') return true

    const signalIndex = stockData.findIndex(d => d.date === signal.date)
    if (signalIndex < 20) return false

    const isRelativelyStrong = relativeStrength[signalIndex] > rsMA[signalIndex]
    
    if (isRelativelyStrong) {
      signal.reason += `\n- 相对强度确认: 跑赢指数`
      return true
    }
    
    return false
  })

  return filteredSignals
}
