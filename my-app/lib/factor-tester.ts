import { PriceData } from './technical-indicators'
import { Factor } from './factors'

/**
 * 因子测试报告
 */
export interface FactorTestReport {
  factorName: string
  
  // IC值相关
  ic: number                    // 信息系数 (Information Coefficient)
  icMean: number                // 平均IC
  icStd: number                 // IC标准差
  icIR: number                  // IC信息比率 (IR = IC均值/IC标准差)
  
  // 单调性检验
  monotonicity: number          // 单调性得分 (0-1)
  
  // 统计显著性
  tStat: number                 // t统计量
  pValue: number                // p值
  isSignificant: boolean        // 是否显著 (p < 0.05)
  
  // 收益分析
  topQuantileReturn: number     // 最高分位收益
  bottomQuantileReturn: number  // 最低分位收益
  longShortReturn: number       // 多空收益 (top - bottom)
  
  // 建议
  recommendation: 'strong_buy' | 'buy' | 'neutral' | 'avoid'
  reason: string
}

/**
 * 因子测试配置
 */
export interface FactorTestConfig {
  forwardPeriod?: number        // 预测未来N期收益 (默认1)
  quantiles?: number            // 分位数数量 (默认5)
  minSamples?: number           // 最小样本数 (默认30)
  significanceLevel?: number    // 显著性水平 (默认0.05)
}

/**
 * 因子测试器
 * 用于评估单个因子的预测能力
 */
export class FactorTester {
  /**
   * 测试单个因子的有效性
   * 
   * @param factorValues 因子值序列
   * @param priceData 价格数据序列
   * @param config 测试配置
   * @returns 因子测试报告
   */
  static testFactor(
    factorName: string,
    factorValues: number[],
    priceData: PriceData[],
    config: FactorTestConfig = {}
  ): FactorTestReport {
    const {
      forwardPeriod = 1,
      quantiles = 5,
      minSamples = 30,
      significanceLevel = 0.05
    } = config

    // 验证数据长度
    if (factorValues.length !== priceData.length) {
      throw new Error('Factor values and price data must have same length')
    }

    if (factorValues.length < minSamples) {
      throw new Error(`Insufficient samples: need at least ${minSamples}`)
    }

    // 计算未来收益
    const futureReturns = this.calculateFutureReturns(priceData, forwardPeriod)

    // 对齐数据（去掉最后N期，因为没有未来收益）
    const validLength = factorValues.length - forwardPeriod
    const alignedFactors = factorValues.slice(0, validLength)
    const alignedReturns = futureReturns.slice(0, validLength)

    // 计算IC值
    const ic = this.calculateIC(alignedFactors, alignedReturns)
    const icSeries = this.calculateRollingIC(alignedFactors, alignedReturns, 20)
    const icMean = this.mean(icSeries)
    const icStd = this.std(icSeries)
    const icIR = icStd === 0 ? 0 : icMean / icStd

    // 单调性检验
    const monotonicity = this.calculateMonotonicity(alignedFactors, alignedReturns)

    // 统计显著性检验
    const { tStat, pValue } = this.tTest(icSeries)
    const isSignificant = pValue < significanceLevel

    // 分位数收益分析
    const { topReturn, bottomReturn } = this.quantileAnalysis(
      alignedFactors,
      alignedReturns,
      quantiles
    )

    const longShortReturn = topReturn - bottomReturn

    // 生成建议
    const { recommendation, reason } = this.generateRecommendation({
      ic,
      icIR,
      monotonicity,
      isSignificant,
      longShortReturn
    })

    return {
      factorName,
      ic,
      icMean,
      icStd,
      icIR,
      monotonicity,
      tStat,
      pValue,
      isSignificant,
      topQuantileReturn: topReturn,
      bottomQuantileReturn: bottomReturn,
      longShortReturn,
      recommendation,
      reason
    }
  }

  /**
   * 批量测试多个因子
   */
  static testMultipleFactors(
    factors: Array<{ name: string; values: number[] }>,
    priceData: PriceData[],
    config: FactorTestConfig = {}
  ): FactorTestReport[] {
    return factors.map(factor => 
      this.testFactor(factor.name, factor.values, priceData, config)
    ).sort((a, b) => Math.abs(b.ic) - Math.abs(a.ic))  // 按IC绝对值降序
  }

  /**
   * 计算未来收益率
   */
  private static calculateFutureReturns(
    data: PriceData[],
    period: number
  ): number[] {
    const returns: number[] = []
    
    for (let i = 0; i < data.length - period; i++) {
      const currentPrice = data[i].close
      const futurePrice = data[i + period].close
      const ret = (futurePrice - currentPrice) / currentPrice
      returns.push(ret)
    }
    
    return returns
  }

  /**
   * 计算IC值（信息系数）
   * 即因子值与未来收益的相关系数
   */
  private static calculateIC(
    factorValues: number[],
    futureReturns: number[]
  ): number {
    if (factorValues.length !== futureReturns.length || factorValues.length < 2) {
      return 0
    }

    const n = factorValues.length
    const meanFactor = this.mean(factorValues)
    const meanReturn = this.mean(futureReturns)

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
   * 计算滚动IC值
   */
  private static calculateRollingIC(
    factorValues: number[],
    futureReturns: number[],
    window: number
  ): number[] {
    const icSeries: number[] = []

    for (let i = window; i <= factorValues.length; i++) {
      const windowFactors = factorValues.slice(i - window, i)
      const windowReturns = futureReturns.slice(i - window, i)
      const ic = this.calculateIC(windowFactors, windowReturns)
      icSeries.push(ic)
    }

    return icSeries
  }

  /**
   * 计算单调性
   * 按因子值排序后，检查收益是否单调变化
   */
  private static calculateMonotonicity(
    factorValues: number[],
    futureReturns: number[]
  ): number {
    if (factorValues.length < 2) return 0

    // 配对并按因子值排序
    const paired = factorValues
      .map((factor, i) => ({ factor, return: futureReturns[i] }))
      .sort((a, b) => a.factor - b.factor)

    // 计算相邻收益的变化方向
    let monotonic = 0
    for (let i = 1; i < paired.length; i++) {
      if (paired[i].return > paired[i - 1].return) {
        monotonic++
      }
    }

    return monotonic / (paired.length - 1)
  }

  /**
   * 分位数收益分析
   */
  private static quantileAnalysis(
    factorValues: number[],
    futureReturns: number[],
    quantiles: number
  ): { topReturn: number; bottomReturn: number } {
    // 配对并按因子值排序
    const paired = factorValues
      .map((factor, i) => ({ factor, return: futureReturns[i] }))
      .sort((a, b) => a.factor - b.factor)

    const groupSize = Math.floor(paired.length / quantiles)

    // 最高分位（因子值最大）
    const topGroup = paired.slice(-groupSize)
    const topReturn = this.mean(topGroup.map(p => p.return))

    // 最低分位（因子值最小）
    const bottomGroup = paired.slice(0, groupSize)
    const bottomReturn = this.mean(bottomGroup.map(p => p.return))

    return { topReturn, bottomReturn }
  }

  /**
   * t检验（检验IC是否显著不为0）
   */
  private static tTest(
    values: number[]
  ): { tStat: number; pValue: number } {
    if (values.length < 2) {
      return { tStat: 0, pValue: 1 }
    }

    const mean = this.mean(values)
    const std = this.std(values)
    const n = values.length

    if (std === 0) {
      return { tStat: 0, pValue: 1 }
    }

    const tStat = (mean * Math.sqrt(n)) / std

    // 简化的p值估算（双尾检验）
    // 使用正态分布近似t分布（当样本量较大时）
    const pValue = 2 * (1 - this.normalCDF(Math.abs(tStat)))

    return { tStat, pValue }
  }

  /**
   * 生成投资建议
   */
  private static generateRecommendation(metrics: {
    ic: number
    icIR: number
    monotonicity: number
    isSignificant: boolean
    longShortReturn: number
  }): { recommendation: FactorTestReport['recommendation']; reason: string } {
    const { ic, icIR, monotonicity, isSignificant, longShortReturn } = metrics

    const absIC = Math.abs(ic)
    const reasons: string[] = []

    // 评分标准
    let score = 0

    // IC值评分
    if (absIC > 0.1) {
      score += 3
      reasons.push(`IC值${absIC.toFixed(3)}表现优秀`)
    } else if (absIC > 0.05) {
      score += 2
      reasons.push(`IC值${absIC.toFixed(3)}表现良好`)
    } else if (absIC > 0.03) {
      score += 1
      reasons.push(`IC值${absIC.toFixed(3)}表现一般`)
    } else {
      reasons.push(`IC值${absIC.toFixed(3)}偏低`)
    }

    // IR评分
    if (Math.abs(icIR) > 1.0) {
      score += 2
      reasons.push('IC稳定性强')
    } else if (Math.abs(icIR) > 0.5) {
      score += 1
    }

    // 单调性评分
    if (monotonicity > 0.7) {
      score += 2
      reasons.push('因子单调性优秀')
    } else if (monotonicity > 0.6) {
      score += 1
      reasons.push('因子单调性良好')
    }

    // 显著性
    if (isSignificant) {
      score += 1
      reasons.push('统计显著')
    } else {
      reasons.push('统计不显著')
    }

    // 多空收益
    if (Math.abs(longShortReturn) > 0.05) {
      score += 1
      reasons.push(`多空收益${(longShortReturn * 100).toFixed(2)}%`)
    }

    // 生成建议
    let recommendation: FactorTestReport['recommendation']
    if (score >= 7) {
      recommendation = 'strong_buy'
    } else if (score >= 5) {
      recommendation = 'buy'
    } else if (score >= 3) {
      recommendation = 'neutral'
    } else {
      recommendation = 'avoid'
    }

    return {
      recommendation,
      reason: reasons.join('; ')
    }
  }

  // ========== 辅助统计函数 ==========

  private static mean(values: number[]): number {
    if (values.length === 0) return 0
    return values.reduce((a, b) => a + b, 0) / values.length
  }

  private static std(values: number[]): number {
    if (values.length === 0) return 0
    const mean = this.mean(values)
    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length
    return Math.sqrt(variance)
  }

  /**
   * 标准正态分布累积分布函数 (CDF)
   * 使用误差函数近似
   */
  private static normalCDF(x: number): number {
    // 使用误差函数的近似公式
    const t = 1 / (1 + 0.2316419 * Math.abs(x))
    const d = 0.3989423 * Math.exp(-x * x / 2)
    const prob = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))))
    
    return x > 0 ? 1 - prob : prob
  }
}

/**
 * 因子比较器
 * 用于比较多个因子的表现
 */
export class FactorComparator {
  /**
   * 生成因子对比报告
   */
  static compare(reports: FactorTestReport[]): {
    best: FactorTestReport
    worst: FactorTestReport
    summary: string
  } {
    if (reports.length === 0) {
      throw new Error('No reports to compare')
    }

    // 按IC绝对值排序
    const sortedByIC = [...reports].sort((a, b) => Math.abs(b.ic) - Math.abs(a.ic))
    const best = sortedByIC[0]
    const worst = sortedByIC[sortedByIC.length - 1]

    const strongFactors = reports.filter(r => r.recommendation === 'strong_buy')
    const goodFactors = reports.filter(r => r.recommendation === 'buy')
    const significantFactors = reports.filter(r => r.isSignificant)

    const summary = `
共测试 ${reports.length} 个因子:
- 强推荐: ${strongFactors.length} 个
- 推荐: ${goodFactors.length} 个  
- 统计显著: ${significantFactors.length} 个
- 最佳因子: ${best.factorName} (IC=${best.ic.toFixed(3)})
- 平均IC: ${(reports.reduce((sum, r) => sum + Math.abs(r.ic), 0) / reports.length).toFixed(3)}
    `.trim()

    return { best, worst, summary }
  }

  /**
   * 筛选有效因子
   */
  static filterEffective(
    reports: FactorTestReport[],
    criteria: {
      minIC?: number
      minIR?: number
      minMonotonicity?: number
      requireSignificant?: boolean
    } = {}
  ): FactorTestReport[] {
    const {
      minIC = 0.03,
      minIR = 0.5,
      minMonotonicity = 0.6,
      requireSignificant = true
    } = criteria

    return reports.filter(r => 
      Math.abs(r.ic) >= minIC &&
      Math.abs(r.icIR) >= minIR &&
      r.monotonicity >= minMonotonicity &&
      (!requireSignificant || r.isSignificant)
    )
  }
}
