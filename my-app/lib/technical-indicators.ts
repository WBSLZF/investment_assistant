export interface PriceData {
  date: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}

// 简单移动平均线 (SMA)
export function calculateSMA(data: number[], period: number): number[] {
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

// 指数移动平均线 (EMA)
export function calculateEMA(data: number[], period: number): number[] {
  const result: number[] = []
  const multiplier = 2 / (period + 1)
  
  // 首先计算初始SMA作为第一个EMA值
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      // 数据不足，返回NaN
      result.push(NaN)
    } else if (i === period - 1) {
      // 第一个EMA值使用SMA
      const sum = data.slice(0, period).reduce((a, b) => a + b, 0)
      result.push(sum / period)
    } else {
      // 后续使用EMA公式
      const ema = (data[i] - result[i - 1]) * multiplier + result[i - 1]
      result.push(ema)
    }
  }
  
  return result
}

// MACD 指标
export interface MACDResult {
  macd: number[]
  signal: number[]
  histogram: number[]
}

export function calculateMACD(
  data: number[],
  fastPeriod: number = 12,
  slowPeriod: number = 26,
  signalPeriod: number = 9
): MACDResult {
  const ema12 = calculateEMA(data, fastPeriod)
  const ema26 = calculateEMA(data, slowPeriod)
  
  const macd: number[] = []
  for (let i = 0; i < data.length; i++) {
    if (isNaN(ema12[i]) || isNaN(ema26[i])) {
      macd.push(NaN)
    } else {
      macd.push(ema12[i] - ema26[i])
    }
  }
  
  const signal = calculateEMA(macd.filter(v => !isNaN(v)), signalPeriod)
  // 补齐signal长度
  const paddedSignal = new Array(macd.length - signal.length).fill(NaN).concat(signal)
  
  const histogram: number[] = []
  for (let i = 0; i < macd.length; i++) {
    if (isNaN(macd[i]) || isNaN(paddedSignal[i])) {
      histogram.push(NaN)
    } else {
      histogram.push(macd[i] - paddedSignal[i])
    }
  }
  
  return { macd, signal: paddedSignal, histogram }
}

// RSI 指标
export function calculateRSI(data: number[], period: number = 14): number[] {
  const result: number[] = []
  
  for (let i = 0; i < data.length; i++) {
    if (i < period) {
      result.push(NaN)
      continue
    }
    
    let gains = 0
    let losses = 0
    
    for (let j = i - period + 1; j <= i; j++) {
      const change = data[j] - data[j - 1]
      if (change > 0) {
        gains += change
      } else {
        losses -= change
      }
    }
    
    const avgGain = gains / period
    const avgLoss = losses / period
    
    if (avgLoss === 0) {
      result.push(100)
    } else {
      const rs = avgGain / avgLoss
      result.push(100 - (100 / (1 + rs)))
    }
  }
  
  return result
}

// KDJ 指标
export interface KDJResult {
  k: number[]
  d: number[]
  j: number[]
}

export function calculateKDJ(
  highs: number[],
  lows: number[],
  closes: number[],
  n: number = 9,
  m1: number = 3,
  m2: number = 3
): KDJResult {
  const k: number[] = []
  const d: number[] = []
  const j: number[] = []
  
  for (let i = 0; i < closes.length; i++) {
    if (i < n - 1) {
      k.push(50)
      d.push(50)
      j.push(50)
      continue
    }
    
    const highSlice = highs.slice(i - n + 1, i + 1)
    const lowSlice = lows.slice(i - n + 1, i + 1)
    
    const highest = Math.max(...highSlice)
    const lowest = Math.min(...lowSlice)
    
    const rsv = highest === lowest ? 0 : ((closes[i] - lowest) / (highest - lowest)) * 100
    
    const prevK = k[i - 1] || 50
    const prevD = d[i - 1] || 50
    
    const newK = (2 / 3) * prevK + (1 / 3) * rsv
    const newD = (2 / 3) * prevD + (1 / 3) * newK
    const newJ = 3 * newK - 2 * newD
    
    k.push(newK)
    d.push(newD)
    j.push(newJ)
  }
  
  return { k, d, j }
}

// 布林带 (Bollinger Bands)
export interface BollingerBandsResult {
  upper: number[]
  middle: number[]
  lower: number[]
}

export function calculateBollingerBands(
  data: number[],
  period: number = 20,
  stdDev: number = 2
): BollingerBandsResult {
  const middle = calculateSMA(data, period)
  const upper: number[] = []
  const lower: number[] = []
  
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      upper.push(NaN)
      lower.push(NaN)
      continue
    }
    
    const slice = data.slice(i - period + 1, i + 1)
    const mean = slice.reduce((a, b) => a + b, 0) / period
    const variance = slice.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / period
    const standardDeviation = Math.sqrt(variance)
    
    upper.push(middle[i] + stdDev * standardDeviation)
    lower.push(middle[i] - stdDev * standardDeviation)
  }
  
  return { upper, middle, lower }
}

// 成交量加权平均价格 (VWAP)
export function calculateVWAP(data: PriceData[]): number[] {
  const result: number[] = []
  let cumulativeTPV = 0
  let cumulativeVolume = 0
  
  for (let i = 0; i < data.length; i++) {
    const typicalPrice = (data[i].high + data[i].low + data[i].close) / 3
    const tpv = typicalPrice * data[i].volume
    
    cumulativeTPV += tpv
    cumulativeVolume += data[i].volume
    
    result.push(cumulativeTPV / cumulativeVolume)
  }
  
  return result
}

// 生成交易信号
export interface Signal {
  date: string
  type: 'BUY' | 'SELL' | 'HOLD'
  price: number
  confidence: number
  reason: string
}

// 均线交叉策略
export function generateMACrossSignals(
  data: PriceData[],
  fastPeriod: number = 5,
  slowPeriod: number = 20
): Signal[] {
  const closes = data.map(d => d.close)
  const fastMA = calculateSMA(closes, fastPeriod)
  const slowMA = calculateSMA(closes, slowPeriod)
  
  const signals: Signal[] = []
  
  for (let i = 1; i < data.length; i++) {
    if (isNaN(fastMA[i]) || isNaN(slowMA[i])) continue
    
    const prevFast = fastMA[i - 1]
    const prevSlow = slowMA[i - 1]
    const currFast = fastMA[i]
    const currSlow = slowMA[i]
    
    // 金叉：快线上穿慢线
    if (prevFast <= prevSlow && currFast > currSlow) {
      signals.push({
        date: data[i].date,
        type: 'BUY',
        price: data[i].close,
        confidence: 0.7,
        reason: `MA${fastPeriod} 上穿 MA${slowPeriod} (金叉)`
      })
    }
    // 死叉：快线下穿慢线
    else if (prevFast >= prevSlow && currFast < currSlow) {
      signals.push({
        date: data[i].date,
        type: 'SELL',
        price: data[i].close,
        confidence: 0.7,
        reason: `MA${fastPeriod} 下穿 MA${slowPeriod} (死叉)`
      })
    }
  }
  
  return signals
}

// MACD策略
export function generateMACDSignals(data: PriceData[]): Signal[] {
  const closes = data.map(d => d.close)
  const macd = calculateMACD(closes)
  
  console.log('[MACD Signals] Data points:', data.length)
  console.log('[MACD Signals] First 5 closes:', closes.slice(0, 5))
  console.log('[MACD Signals] Last 5 closes:', closes.slice(-5))
  console.log('[MACD Signals] MACD values (last 5):', macd.macd.slice(-5))
  console.log('[MACD Signals] Signal values (last 5):', macd.signal.slice(-5))
  
  const signals: Signal[] = []
  
  for (let i = 1; i < data.length; i++) {
    if (isNaN(macd.macd[i]) || isNaN(macd.signal[i])) continue
    
    const prevMACD = macd.macd[i - 1]
    const prevSignal = macd.signal[i - 1]
    const currMACD = macd.macd[i]
    const currSignal = macd.signal[i]
    
    // MACD上穿信号线
    if (prevMACD <= prevSignal && currMACD > currSignal) {
      console.log('[MACD Signals] BUY signal at', data[i].date, 'MACD:', currMACD, 'Signal:', currSignal)
      signals.push({
        date: data[i].date,
        type: 'BUY',
        price: data[i].close,
        confidence: 0.75,
        reason: 'MACD 上穿信号线'
      })
    }
    // MACD下穿信号线
    else if (prevMACD >= prevSignal && currMACD < currSignal) {
      console.log('[MACD Signals] SELL signal at', data[i].date, 'MACD:', currMACD, 'Signal:', currSignal)
      signals.push({
        date: data[i].date,
        type: 'SELL',
        price: data[i].close,
        confidence: 0.75,
        reason: 'MACD 下穿信号线'
      })
    }
  }
  
  console.log('[MACD Signals] Generated', signals.length, 'signals')
  
  return signals
}

// RSI策略
export function generateRSISignals(
  data: PriceData[],
  period: number = 14,
  oversold: number = 30,
  overbought: number = 70
): Signal[] {
  const closes = data.map(d => d.close)
  const rsi = calculateRSI(closes, period)
  
  const signals: Signal[] = []
  
  for (let i = 1; i < data.length; i++) {
    if (isNaN(rsi[i]) || isNaN(rsi[i - 1])) continue
    
    const prevRSI = rsi[i - 1]
    const currRSI = rsi[i]
    
    // 超卖区反弹
    if (prevRSI < oversold && currRSI >= oversold) {
      signals.push({
        date: data[i].date,
        type: 'BUY',
        price: data[i].close,
        confidence: 0.65,
        reason: `RSI 从超卖区(${oversold})反弹`
      })
    }
    // 超买区回落
    else if (prevRSI > overbought && currRSI <= overbought) {
      signals.push({
        date: data[i].date,
        type: 'SELL',
        price: data[i].close,
        confidence: 0.65,
        reason: `RSI 从超买区(${overbought})回落`
      })
    }
  }
  
  return signals
}

// 组合策略：多指标共振
export function generateCombinedSignals(
  data: PriceData[],
  indicators: string[]
): Signal[] {
  const allSignals: Signal[] = []
  
  // 收集所有指标的信号
  for (const indicator of indicators) {
    let signals: Signal[] = []
    
    switch (indicator) {
      case 'MA_CROSS':
        signals = generateMACrossSignals(data)
        break
      case 'MACD':
        signals = generateMACDSignals(data)
        break
      case 'RSI':
        signals = generateRSISignals(data)
        break
    }
    
    allSignals.push(...signals)
  }
  
  // 按日期分组，统计同一天的多空信号
  const groupedByDate = allSignals.reduce((acc, signal) => {
    if (!acc[signal.date]) {
      acc[signal.date] = { BUY: 0, SELL: 0, signals: [] }
    }
    if (signal.type === 'BUY' || signal.type === 'SELL') {
      acc[signal.date][signal.type]++
    }
    acc[signal.date].signals.push(signal)
    return acc
  }, {} as Record<string, { BUY: number; SELL: number; signals: Signal[] }>)
  
  // 生成共振信号
  const combinedSignals: Signal[] = []
  
  for (const [date, group] of Object.entries(groupedByDate)) {
    if (group.BUY >= 2 && group.BUY > group.SELL) {
      const avgPrice = group.signals
        .filter(s => s.type === 'BUY')
        .reduce((sum, s) => sum + s.price, 0) / group.BUY
      
      combinedSignals.push({
        date,
        type: 'BUY',
        price: avgPrice,
        confidence: Math.min(0.5 + group.BUY * 0.15, 0.95),
        reason: `${group.BUY}个指标共振买入信号`
      })
    } else if (group.SELL >= 2 && group.SELL > group.BUY) {
      const avgPrice = group.signals
        .filter(s => s.type === 'SELL')
        .reduce((sum, s) => sum + s.price, 0) / group.SELL
      
      combinedSignals.push({
        date,
        type: 'SELL',
        price: avgPrice,
        confidence: Math.min(0.5 + group.SELL * 0.15, 0.95),
        reason: `${group.SELL}个指标共振卖出信号`
      })
    }
  }
  
  return combinedSignals.sort((a, b) => 
    new Date(a.date).getTime() - new Date(b.date).getTime()
  )
}