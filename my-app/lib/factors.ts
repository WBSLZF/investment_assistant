import { PriceData } from './technical-indicators'

/**
 * 因子接口定义
 */
export interface Factor {
  name: string
  value: number
  category: 'technical' | 'fundamental' | 'sentiment' | 'macro'
  description?: string
}

/**
 * 技术因子类
 * 包含各种基于价格和成交量的技术分析因子
 */
export class TechnicalFactors {
  /**
   * 动量因子：过去N天的收益率
   * 正值表示上涨动量，负值表示下跌动量
   */
  static momentum(data: PriceData[], period: number = 20): number {
    if (data.length < period + 1) return 0
    
    const currentPrice = data[data.length - 1].close
    const pastPrice = data[data.length - 1 - period].close
    
    return (currentPrice - pastPrice) / pastPrice
  }
  
  /**
   * 波动率因子：过去N天收益率的标准差
   * 衡量价格波动程度，高波动意味着高风险
   */
  static volatility(data: PriceData[], period: number = 20): number {
    if (data.length < period) return 0
    
    const returns = []
    const slice = data.slice(-period)
    
    for (let i = 1; i < slice.length; i++) {
      const ret = (slice[i].close - slice[i - 1].close) / slice[i - 1].close
      returns.push(ret)
    }
    
    if (returns.length === 0) return 0
    
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length
    const variance = returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length
    
    return Math.sqrt(variance)
  }
  
  /**
   * 流动性因子：成交量相对变化
   * 正值表示成交量增加，负值表示成交量减少
   */
  static liquidity(data: PriceData[], period: number = 20): number {
    if (data.length < period * 2 + 1) return 0
    
    const recentVolume = data.slice(-period).reduce((sum, d) => sum + d.volume, 0) / period
    const previousVolume = data.slice(-period * 2, -period).reduce((sum, d) => sum + d.volume, 0) / period
    
    if (previousVolume === 0) return 0
    
    return (recentVolume - previousVolume) / previousVolume
  }
  
  /**
   * 价格强度因子：收盘价相对于最高最低价的位置
   * 接近1表示收盘价接近最高价（强势），接近0表示接近最低价（弱势）
   */
  static priceStrength(data: PriceData[], period: number = 20): number {
    if (data.length < period) return 0.5
    
    const slice = data.slice(-period)
    const highest = Math.max(...slice.map(d => d.high))
    const lowest = Math.min(...slice.map(d => d.low))
    const current = data[data.length - 1].close
    
    if (highest === lowest) return 0.5
    
    return (current - lowest) / (highest - lowest)
  }
  
  /**
   * 趋势强度因子：基于ADX的趋势强度
   * 值越大表示趋势越明显（不区分上涨或下跌）
   */
  static trendStrength(data: PriceData[], period: number = 14): number {
    if (data.length < period + 1) return 0
    
    let upMove = 0
    let downMove = 0
    
    for (let i = data.length - period; i < data.length; i++) {
      const diff = data[i].close - data[i - 1].close
      if (diff > 0) {
        upMove += diff
      } else {
        downMove += Math.abs(diff)
      }
    }
    
    const totalMove = upMove + downMove
    if (totalMove === 0) return 0
    
    return Math.abs(upMove - downMove) / totalMove
  }

  /**
   * 偏度因子：收益率分布的偏度
   * 正偏表示容易出现极端正收益，负偏表示容易出现极端负收益
   * 偏度 > 0: 右偏（正尾部较长）
   * 偏度 < 0: 左偏（负尾部较长）
   */
  static skewness(data: PriceData[], period: number = 20): number {
    if (data.length < period + 1) return 0
    
    const returns: number[] = []
    const slice = data.slice(-period - 1)
    
    for (let i = 1; i < slice.length; i++) {
      const ret = (slice[i].close - slice[i - 1].close) / slice[i - 1].close
      returns.push(ret)
    }
    
    if (returns.length === 0) return 0
    
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length
    const std = Math.sqrt(
      returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length
    )
    
    if (std === 0) return 0
    
    const skew = returns.reduce((sum, r) => 
      sum + Math.pow((r - mean) / std, 3), 0
    ) / returns.length
    
    return skew
  }

  /**
   * 峰度因子：收益率分布的峰度（尾部风险）
   * 峰度 > 3: 厚尾（容易出现极端值，高风险）
   * 峰度 = 3: 正态分布
   * 峰度 < 3: 薄尾（不易出现极端值）
   * 返回超额峰度（峰度 - 3）
   */
  static kurtosis(data: PriceData[], period: number = 20): number {
    if (data.length < period + 1) return 0
    
    const returns: number[] = []
    const slice = data.slice(-period - 1)
    
    for (let i = 1; i < slice.length; i++) {
      const ret = (slice[i].close - slice[i - 1].close) / slice[i - 1].close
      returns.push(ret)
    }
    
    if (returns.length === 0) return 0
    
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length
    const std = Math.sqrt(
      returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length
    )
    
    if (std === 0) return 0
    
    const kurt = returns.reduce((sum, r) => 
      sum + Math.pow((r - mean) / std, 4), 0
    ) / returns.length
    
    // 返回超额峰度
    return kurt - 3
  }

  /**
   * 最大回撤因子：历史最大回撤幅度
   * 值越大表示曾经的下跌风险越高
   * 范围 [0, 1]，0表示无回撤，1表示完全回撤
   */
  static maxDrawdown(data: PriceData[], period?: number): number {
    const slice = period ? data.slice(-period) : data
    if (slice.length === 0) return 0
    
    let maxPrice = slice[0].close
    let maxDD = 0
    
    for (const item of slice) {
      maxPrice = Math.max(maxPrice, item.close)
      const dd = (maxPrice - item.close) / maxPrice
      maxDD = Math.max(maxDD, dd)
    }
    
    return maxDD
  }

  /**
   * Hurst指数：趋势持续性/均值回归特征
   * H > 0.5: 趋势持续（动量效应）
   * H = 0.5: 随机游走
   * H < 0.5: 均值回归
   * 
   * 使用简化的R/S分析方法
   */
  static hurstExponent(data: PriceData[], period: number = 100): number {
    if (data.length < period) return 0.5
    
    const prices = data.slice(-period).map(d => d.close)
    const logPrices = prices.map(p => Math.log(p))
    
    // 计算对数收益率
    const returns: number[] = []
    for (let i = 1; i < logPrices.length; i++) {
      returns.push(logPrices[i] - logPrices[i - 1])
    }
    
    if (returns.length === 0) return 0.5
    
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length
    
    // 计算累积离差
    const cumDeviation: number[] = [0]
    for (let i = 0; i < returns.length; i++) {
      cumDeviation.push(cumDeviation[i] + (returns[i] - mean))
    }
    
    // 计算范围 R
    const range = Math.max(...cumDeviation) - Math.min(...cumDeviation)
    
    // 计算标准差 S
    const variance = returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length
    const std = Math.sqrt(variance)
    
    if (std === 0) return 0.5
    
    // R/S 比率
    const rs = range / std
    
    // Hurst = log(R/S) / log(n)
    const hurst = Math.log(rs) / Math.log(returns.length)
    
    // 限制在合理范围内
    return Math.max(0, Math.min(1, hurst))
  }

  /**
   * 夏普比率因子：风险调整后收益
   * 越高越好，通常 > 1 表示优秀
   */
  static sharpeRatio(data: PriceData[], period: number = 252, riskFreeRate: number = 0.03): number {
    if (data.length < period + 1) return 0
    
    const returns: number[] = []
    const slice = data.slice(-period - 1)
    
    for (let i = 1; i < slice.length; i++) {
      const ret = (slice[i].close - slice[i - 1].close) / slice[i - 1].close
      returns.push(ret)
    }
    
    if (returns.length === 0) return 0
    
    const meanReturn = returns.reduce((a, b) => a + b, 0) / returns.length
    const std = Math.sqrt(
      returns.reduce((sum, r) => sum + Math.pow(r - meanReturn, 2), 0) / returns.length
    )
    
    if (std === 0) return 0
    
    // 年化收益率
    const annualReturn = meanReturn * 252
    
    // 年化波动率
    const annualStd = std * Math.sqrt(252)
    
    // 夏普比率 = (年化收益 - 无风险利率) / 年化波动率
    return (annualReturn - riskFreeRate) / annualStd
  }

  /**
   * 换手率因子：成交量/流通市值的相对活跃度
   * 简化版：使用成交量的标准化值
   */
  static turnoverRate(data: PriceData[], period: number = 20): number {
    if (data.length < period) return 0
    
    const slice = data.slice(-period)
    const volumes = slice.map(d => d.volume)
    const avgVolume = volumes.reduce((a, b) => a + b, 0) / volumes.length
    const currentVolume = data[data.length - 1].volume
    
    if (avgVolume === 0) return 0
    
    return currentVolume / avgVolume
  }

  /**
   * 价格加速度因子：动量的变化率
   * 正值表示上涨加速，负值表示下跌加速
   */
  static priceAcceleration(data: PriceData[], shortPeriod: number = 5, longPeriod: number = 20): number {
    if (data.length < longPeriod + 1) return 0
    
    const shortMomentum = this.momentum(data, shortPeriod)
    const longMomentum = this.momentum(data, longPeriod)
    
    return shortMomentum - longMomentum
  }
}

/**
 * 情绪因子类
 * 基于市场情绪指标的因子
 */
export class SentimentFactors {
  /**
   * 恐慌指数转换为因子
   * 将 0-100 转换为 -1 到 1 的因子
   * -1 表示极度恐慌，0 表示中性，1 表示极度贪婪
   */
  static fearGreedToFactor(fearGreedValue: number): number {
    return (fearGreedValue - 50) / 50
  }
  
  /**
   * 市场宽度因子：上涨股票占比
   * 接近1表示市场普涨，接近0表示普跌
   */
  static marketBreadth(advancers: number, decliners: number): number {
    const total = advancers + decliners
    if (total === 0) return 0.5
    
    return advancers / total
  }
}

/**
 * 宏观因子类
 * 基于宏观经济指标的因子
 */
export class MacroFactors {
  /**
   * 利率因子：相对利率水平
   * 正值表示利率上升，负值表示利率下降
   */
  static interestRate(currentRate: number, averageRate: number): number {
    return (currentRate - averageRate) / averageRate
  }
  
  /**
   * 利率差因子：不同地区利率差
   */
  static rateDifferential(rate1: number, rate2: number): number {
    return rate1 - rate2
  }
}

/**
 * 因子组合器
 * 用于组合多个因子生成综合信号
 */
export class FactorCombiner {
  /**
   * 加权组合多个因子
   * @param factors 因子数组，每个因子包含值和权重
   * @returns 加权后的综合因子值
   */
  static weightedCombination(
    factors: { value: number; weight: number }[]
  ): number {
    const totalWeight = factors.reduce((sum, f) => sum + f.weight, 0)
    if (totalWeight === 0) return 0
    
    const weightedSum = factors.reduce((sum, f) => sum + f.value * f.weight, 0)
    
    return weightedSum / totalWeight
  }
  
  /**
   * 标准化因子值到 [-1, 1] 范围
   */
  static normalize(value: number, min: number, max: number): number {
    if (max === min) return 0
    return 2 * (value - min) / (max - min) - 1
  }
  
  /**
   * Z-score 标准化
   * 将因子值转换为标准正态分布
   */
  static zScore(value: number, values: number[]): number {
    if (values.length === 0) return 0
    
    const mean = values.reduce((a, b) => a + b, 0) / values.length
    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length
    const stdDev = Math.sqrt(variance)
    
    if (stdDev === 0) return 0
    
    return (value - mean) / stdDev
  }
  
  /**
   * 排名法标准化
   * 将因子值转换为在所有值中的排名百分位
   */
  static percentileRank(value: number, values: number[]): number {
    if (values.length === 0) return 0.5
    
    const sorted = [...values].sort((a, b) => a - b)
    const rank = sorted.filter(v => v < value).length
    
    return rank / values.length
  }
  
  /**
   * 因子正交化
   * 消除因子之间的相关性
   */
  static orthogonalize(
    targetFactor: number[],
    referenceFactor: number[]
  ): number[] {
    if (targetFactor.length !== referenceFactor.length) {
      throw new Error('Factors must have same length')
    }
    
    // 简化版正交化：目标因子减去参考因子的投影
    const n = targetFactor.length
    
    const dotProduct = targetFactor.reduce((sum, val, i) => 
      sum + val * referenceFactor[i], 0
    )
    const refNormSq = referenceFactor.reduce((sum, val) => 
      sum + val * val, 0
    )
    
    if (refNormSq === 0) return targetFactor
    
    const projection = dotProduct / refNormSq
    
    return targetFactor.map((val, i) => 
      val - projection * referenceFactor[i]
    )
  }
}

/**
 * 因子分析器
 * 用于评估因子的有效性
 */
export class FactorAnalyzer {
  /**
   * 计算因子的信息系数 (IC)
   * 衡量因子值与未来收益的相关性
   */
  static calculateIC(
    factorValues: number[],
    futureReturns: number[]
  ): number {
    if (factorValues.length !== futureReturns.length || factorValues.length < 2) {
      return 0
    }
    
    const n = factorValues.length
    
    // 计算均值
    const meanFactor = factorValues.reduce((a, b) => a + b, 0) / n
    const meanReturn = futureReturns.reduce((a, b) => a + b, 0) / n
    
    // 计算协方差和标准差
    let covariance = 0
    let factorVariance = 0
    let returnVariance = 0
    
    for (let i = 0; i < n; i++) {
      const factorDiff = factorValues[i] - meanFactor
      const returnDiff = futureReturns[i] - meanReturn
      
      covariance += factorDiff * returnDiff
      factorVariance += factorDiff * factorDiff
      returnVariance += returnDiff * returnDiff
    }
    
    const denominator = Math.sqrt(factorVariance * returnVariance)
    if (denominator === 0) return 0
    
    return covariance / denominator
  }
  
  /**
   * 计算因子的单调性
   * 检查因子值与收益是否单调相关
   */
  static calculateMonotonicity(
    factorValues: number[],
    futureReturns: number[]
  ): number {
    if (factorValues.length !== futureReturns.length || factorValues.length < 2) {
      return 0
    }
    
    // 按因子值排序
    const paired = factorValues.map((f, i) => ({
      factor: f,
      return: futureReturns[i]
    })).sort((a, b) => a.factor - b.factor)
    
    // 计算相邻分组的收益是否递增
    let monotonic = 0
    for (let i = 1; i < paired.length; i++) {
      if (paired[i].return > paired[i - 1].return) {
        monotonic++
      }
    }
    
    return monotonic / (paired.length - 1)
  }
}

/**
 * 预定义因子组合方案
 */
export const FactorPresets = {
  /**
   * 动量策略因子组合
   */
  momentum: [
    { name: 'momentum_20', weight: 0.5 },
    { name: 'momentum_60', weight: 0.3 },
    { name: 'trend_strength', weight: 0.2 }
  ],
  
  /**
   * 价值策略因子组合
   */
  value: [
    { name: 'price_strength', weight: 0.4 },
    { name: 'volatility', weight: -0.3 },  // 负权重表示低波动偏好
    { name: 'liquidity', weight: 0.3 }
  ],
  
  /**
   * 平衡策略因子组合
   */
  balanced: [
    { name: 'momentum', weight: 0.3 },
    { name: 'volatility', weight: -0.2 },
    { name: 'liquidity', weight: 0.2 },
    { name: 'sentiment', weight: 0.3 }
  ]
}

/**
 * 导出所有因子计算结果
 */
export function calculateAllFactors(
  data: PriceData[],
  fearGreedIndex?: number,
  interestRate?: { current: number; average: number }
): Factor[] {
  const factors: Factor[] = []
  
  // 技术因子 - 基础
  factors.push({
    name: 'momentum_20',
    value: TechnicalFactors.momentum(data, 20),
    category: 'technical',
    description: '20日动量'
  })
  
  factors.push({
    name: 'momentum_60',
    value: TechnicalFactors.momentum(data, 60),
    category: 'technical',
    description: '60日动量'
  })
  
  factors.push({
    name: 'volatility',
    value: TechnicalFactors.volatility(data, 20),
    category: 'technical',
    description: '20日波动率'
  })
  
  factors.push({
    name: 'liquidity',
    value: TechnicalFactors.liquidity(data, 20),
    category: 'technical',
    description: '流动性因子'
  })
  
  factors.push({
    name: 'price_strength',
    value: TechnicalFactors.priceStrength(data, 20),
    category: 'technical',
    description: '价格强度'
  })
  
  factors.push({
    name: 'trend_strength',
    value: TechnicalFactors.trendStrength(data, 14),
    category: 'technical',
    description: '趋势强度'
  })
  
  // 技术因子 - 高级
  factors.push({
    name: 'skewness',
    value: TechnicalFactors.skewness(data, 20),
    category: 'technical',
    description: '收益率偏度'
  })
  
  factors.push({
    name: 'kurtosis',
    value: TechnicalFactors.kurtosis(data, 20),
    category: 'technical',
    description: '收益率峰度（超额）'
  })
  
  factors.push({
    name: 'max_drawdown',
    value: TechnicalFactors.maxDrawdown(data, 252),
    category: 'technical',
    description: '最大回撤'
  })
  
  factors.push({
    name: 'hurst_exponent',
    value: TechnicalFactors.hurstExponent(data, 100),
    category: 'technical',
    description: 'Hurst指数'
  })
  
  factors.push({
    name: 'sharpe_ratio',
    value: TechnicalFactors.sharpeRatio(data, 252),
    category: 'technical',
    description: '夏普比率'
  })
  
  factors.push({
    name: 'turnover_rate',
    value: TechnicalFactors.turnoverRate(data, 20),
    category: 'technical',
    description: '换手率'
  })
  
  factors.push({
    name: 'price_acceleration',
    value: TechnicalFactors.priceAcceleration(data, 5, 20),
    category: 'technical',
    description: '价格加速度'
  })
  
  // 情绪因子
  if (fearGreedIndex !== undefined) {
    factors.push({
      name: 'sentiment',
      value: SentimentFactors.fearGreedToFactor(fearGreedIndex),
      category: 'sentiment',
      description: '市场情绪'
    })
  }
  
  // 宏观因子
  if (interestRate) {
    factors.push({
      name: 'interest_rate',
      value: MacroFactors.interestRate(interestRate.current, interestRate.average),
      category: 'macro',
      description: '利率因子'
    })
  }
  
  return factors
}