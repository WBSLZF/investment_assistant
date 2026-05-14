import { PriceData, Signal } from './technical-indicators'
import { 
  TechnicalFactors, 
  SentimentFactors, 
  FactorCombiner,
  calculateAllFactors,
  Factor
} from './factors'

/**
 * 示例策略 1: ATR 突破策略
 * 当价格突破 N 倍 ATR 通道时产生信号
 */

function calculateATR(
  highs: number[],
  lows: number[],
  closes: number[],
  period: number = 14
): number[] {
  const atr: number[] = []
  const trueRanges: number[] = []
  
  for (let i = 1; i < closes.length; i++) {
    const tr1 = highs[i] - lows[i]
    const tr2 = Math.abs(highs[i] - closes[i - 1])
    const tr3 = Math.abs(lows[i] - closes[i - 1])
    
    trueRanges.push(Math.max(tr1, tr2, tr3))
  }
  
  // 简单移动平均
  for (let i = 0; i < trueRanges.length; i++) {
    if (i < period - 1) {
      atr.push(NaN)
    } else {
      const sum = trueRanges.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0)
      atr.push(sum / period)
    }
  }
  
  return [NaN, ...atr]
}

export function generateATRBreakoutSignals(
  data: PriceData[],
  atrPeriod: number = 14,
  multiplier: number = 2
): Signal[] {
  const closes = data.map(d => d.close)
  const highs = data.map(d => d.high)
  const lows = data.map(d => d.low)
  
  const atr = calculateATR(highs, lows, closes, atrPeriod)
  const signals: Signal[] = []
  
  for (let i = atrPeriod; i < data.length; i++) {
    if (isNaN(atr[i])) continue
    
    const upperBand = closes[i - 1] + atr[i] * multiplier
    const lowerBand = closes[i - 1] - atr[i] * multiplier
    
    // 向上突破
    if (closes[i] > upperBand && closes[i - 1] <= upperBand) {
      signals.push({
        date: data[i].date,
        type: 'BUY',
        price: closes[i],
        confidence: 0.7,
        reason: `价格突破 ${multiplier}倍ATR上轨 (${upperBand.toFixed(2)})`
      })
    }
    // 向下突破
    else if (closes[i] < lowerBand && closes[i - 1] >= lowerBand) {
      signals.push({
        date: data[i].date,
        type: 'SELL',
        price: closes[i],
        confidence: 0.7,
        reason: `价格跌破 ${multiplier}倍ATR下轨 (${lowerBand.toFixed(2)})`
      })
    }
  }
  
  return signals
}

/**
 * 示例策略 2: 量价背离策略
 * 结合价格走势和成交量分析
 */

function calculateOBV(closes: number[], volumes: number[]): number[] {
  const obv: number[] = [volumes[0]]
  
  for (let i = 1; i < closes.length; i++) {
    if (closes[i] > closes[i - 1]) {
      obv.push(obv[i - 1] + volumes[i])
    } else if (closes[i] < closes[i - 1]) {
      obv.push(obv[i - 1] - volumes[i])
    } else {
      obv.push(obv[i - 1])
    }
  }
  
  return obv
}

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

export function generateVolumeDivergenceSignals(data: PriceData[]): Signal[] {
  const closes = data.map(d => d.close)
  const volumes = data.map(d => d.volume)
  
  const obv = calculateOBV(closes, volumes)
  const priceMA = calculateSMA(closes, 20)
  const obvMA = calculateSMA(obv, 20)
  
  const signals: Signal[] = []
  
  for (let i = 21; i < data.length; i++) {
    if (isNaN(priceMA[i]) || isNaN(obvMA[i])) continue
    
    const priceTrend = closes[i] > priceMA[i] ? 'UP' : 'DOWN'
    const obvTrend = obv[i] > obvMA[i] ? 'UP' : 'DOWN'
    
    // 顶背离：价格创新高，OBV不创新高
    if (priceTrend === 'UP' && obvTrend === 'DOWN') {
      if (closes[i] > closes[i - 1] && obv[i] < obv[i - 1]) {
        signals.push({
          date: data[i].date,
          type: 'SELL',
          price: closes[i],
          confidence: 0.75,
          reason: '量价顶背离：价格创新高但成交量萎缩'
        })
      }
    }
    
    // 底背离：价格创新低，OBV不创新低
    if (priceTrend === 'DOWN' && obvTrend === 'UP') {
      if (closes[i] < closes[i - 1] && obv[i] > obv[i - 1]) {
        signals.push({
          date: data[i].date,
          type: 'BUY',
          price: closes[i],
          confidence: 0.75,
          reason: '量价底背离：价格创新低但成交量放大'
        })
      }
    }
  }
  
  return signals
}

/**
 * 示例策略 3: 多因子选股策略
 * 综合多个因子生成交易信号
 */

export interface MultiFactorConfig {
  momentumWeight: number
  volatilityWeight: number
  liquidityWeight: number
  sentimentWeight: number
  buyThreshold: number
  sellThreshold: number
}

export function generateMultiFactorSignals(
  data: PriceData[],
  fearGreedIndex: number = 50,
  config: Partial<MultiFactorConfig> = {}
): Signal[] {
  const defaultConfig: MultiFactorConfig = {
    momentumWeight: 0.4,
    volatilityWeight: 0.2,
    liquidityWeight: 0.2,
    sentimentWeight: 0.2,
    buyThreshold: 0.5,
    sellThreshold: -0.5
  }
  
  const finalConfig = { ...defaultConfig, ...config }
  const signals: Signal[] = []
  
  // 需要足够的数据
  if (data.length < 60) {
    return signals
  }
  
  // 计算各个因子
  const momentum = TechnicalFactors.momentum(data, 20)
  const volatility = TechnicalFactors.volatility(data, 20)
  const liquidity = TechnicalFactors.liquidity(data, 20)
  const sentiment = SentimentFactors.fearGreedToFactor(fearGreedIndex)
  
  // 因子加权组合
  const combinedScore = FactorCombiner.weightedCombination([
    { value: momentum, weight: finalConfig.momentumWeight },
    { value: -volatility, weight: finalConfig.volatilityWeight },  // 低波动偏好
    { value: liquidity, weight: finalConfig.liquidityWeight },
    { value: sentiment, weight: finalConfig.sentimentWeight }
  ])
  
  // 构建详细的因子说明
  const factorDetails = `
动量: ${momentum.toFixed(3)} (${(momentum * 100).toFixed(1)}%)
波动: ${volatility.toFixed(3)}
流动性: ${liquidity.toFixed(3)} (${(liquidity * 100).toFixed(1)}%)
情绪: ${sentiment.toFixed(3)} (恐慌指数${fearGreedIndex})
综合得分: ${combinedScore.toFixed(3)}
  `.trim()
  
  // 根据综合得分生成信号
  if (combinedScore > finalConfig.buyThreshold) {
    signals.push({
      date: data[data.length - 1].date,
      type: 'BUY',
      price: data[data.length - 1].close,
      confidence: Math.min(combinedScore, 0.95),
      reason: `多因子看涨信号\n${factorDetails}`
    })
  } else if (combinedScore < finalConfig.sellThreshold) {
    signals.push({
      date: data[data.length - 1].date,
      type: 'SELL',
      price: data[data.length - 1].close,
      confidence: Math.min(Math.abs(combinedScore), 0.95),
      reason: `多因子看跌信号\n${factorDetails}`
    })
  }
  
  return signals
}

/**
 * 示例策略 4: 网格交易策略
 * 在价格区间内设置多个买卖网格
 */

export interface GridTradingConfig {
  gridCount: number          // 网格数量
  lowerPrice: number         // 价格下限
  upperPrice: number         // 价格上限
}

export function generateGridTradingSignals(
  data: PriceData[],
  config: GridTradingConfig
): Signal[] {
  const { gridCount, lowerPrice, upperPrice } = config
  const gridSize = (upperPrice - lowerPrice) / gridCount
  
  const signals: Signal[] = []
  const gridLevels: number[] = []
  
  // 生成网格价位
  for (let i = 0; i <= gridCount; i++) {
    gridLevels.push(lowerPrice + i * gridSize)
  }
  
  // 记录已触发的网格（用于买入后才能卖出）
  const activeGrids = new Set<number>()
  
  for (let i = 1; i < data.length; i++) {
    const currentPrice = data[i].close
    const previousPrice = data[i - 1].close
    
    // 检查是否触发网格
    for (let j = 0; j < gridLevels.length; j++) {
      const gridPrice = gridLevels[j]
      
      // 价格向下穿过网格 - 买入信号
      if (previousPrice > gridPrice && currentPrice <= gridPrice) {
        signals.push({
          date: data[i].date,
          type: 'BUY',
          price: gridPrice,
          confidence: 0.8,
          reason: `网格买入 #${j + 1} (价格: $${gridPrice.toFixed(2)})`
        })
        activeGrids.add(j)
      }
      
      // 价格向上穿过网格 - 卖出信号（需要之前有买入）
      if (previousPrice < gridPrice && currentPrice >= gridPrice && activeGrids.has(j)) {
        signals.push({
          date: data[i].date,
          type: 'SELL',
          price: gridPrice,
          confidence: 0.8,
          reason: `网格卖出 #${j + 1} (价格: $${gridPrice.toFixed(2)})`
        })
        activeGrids.delete(j)
      }
    }
  }
  
  return signals
}

/**
 * 示例策略 5: 自适应网格策略
 * 根据市场波动自动调整网格大小
 */

export function generateAdaptiveGridSignals(
  data: PriceData[],
  gridCount: number = 10,
  volatilityPeriod: number = 20
): Signal[] {
  if (data.length < volatilityPeriod + 1) {
    return []
  }
  
  const signals: Signal[] = []
  
  // 计算当前波动率
  const volatility = TechnicalFactors.volatility(data, volatilityPeriod)
  const currentPrice = data[data.length - 1].close
  
  // 根据波动率设置网格范围
  const range = currentPrice * volatility * 3  // 3倍波动率作为网格范围
  const lowerPrice = currentPrice - range
  const upperPrice = currentPrice + range
  
  // 使用动态范围生成网格
  return generateGridTradingSignals(data, {
    gridCount,
    lowerPrice,
    upperPrice
  })
}

/**
 * 示例策略 6: 均值回归策略
 * 基于价格偏离均线的程度
 */

export function generateMeanReversionSignals(
  data: PriceData[],
  period: number = 20,
  stdMultiplier: number = 2
): Signal[] {
  const closes = data.map(d => d.close)
  const ma = calculateSMA(closes, period)
  
  const signals: Signal[] = []
  
  for (let i = period; i < data.length; i++) {
    if (isNaN(ma[i])) continue
    
    // 计算标准差
    const slice = closes.slice(i - period + 1, i + 1)
    const mean = ma[i]
    const variance = slice.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / period
    const stdDev = Math.sqrt(variance)
    
    const upperBand = mean + stdDev * stdMultiplier
    const lowerBand = mean - stdDev * stdMultiplier
    
    const currentPrice = closes[i]
    const deviation = (currentPrice - mean) / mean
    
    // 价格偏离均线过多，预期回归
    if (currentPrice < lowerBand) {
      signals.push({
        date: data[i].date,
        type: 'BUY',
        price: currentPrice,
        confidence: Math.min(Math.abs(deviation) * 2, 0.9),
        reason: `价格低于${stdMultiplier}倍标准差下轨，预期均值回归`
      })
    } else if (currentPrice > upperBand) {
      signals.push({
        date: data[i].date,
        type: 'SELL',
        price: currentPrice,
        confidence: Math.min(Math.abs(deviation) * 2, 0.9),
        reason: `价格高于${stdMultiplier}倍标准差上轨，预期均值回归`
      })
    }
  }
  
  return signals
}

/**
 * 导出所有示例策略
 */
export const ExampleStrategies = {
  atrBreakout: generateATRBreakoutSignals,
  volumeDivergence: generateVolumeDivergenceSignals,
  multiFactor: generateMultiFactorSignals,
  gridTrading: generateGridTradingSignals,
  adaptiveGrid: generateAdaptiveGridSignals,
  meanReversion: generateMeanReversionSignals
}