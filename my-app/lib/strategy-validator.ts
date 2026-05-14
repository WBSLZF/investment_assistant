import { PriceData, Signal } from './technical-indicators'
import { runBacktest, BacktestResult, BacktestConfig } from './backtest-engine'

/**
 * 策略验证报告
 */
export interface ValidationReport {
  strategyName: string
  
  // 样本内表现
  inSample: {
    period: { start: string; end: string }
    sharpeRatio: number
    annualReturn: number
    maxDrawdown: number
    winRate: number
    totalTrades: number
  }
  
  // 样本外表现
  outOfSample: {
    period: { start: string; end: string }
    sharpeRatio: number
    annualReturn: number
    maxDrawdown: number
    winRate: number
    totalTrades: number
  }
  
  // 性能衰减
  degradation: {
    sharpeRatioDrop: number       // 夏普比率下降幅度
    returnDrop: number             // 收益率下降幅度
    maxDrawdownIncrease: number    // 最大回撤增加幅度
    isOverfitted: boolean          // 是否过拟合
  }
  
  // 前推回测结果
  walkForward?: {
    avgSharpeRatio: number
    avgAnnualReturn: number
    avgMaxDrawdown: number
    consistency: number            // 一致性得分 (0-1)
  }
  
  // 压力测试
  stressTest?: {
    crisis2008Performance: number  // 2008金融危机表现
    covid2020Performance: number   // 2020疫情表现
    volatileMarketPerformance: number  // 高波动市场表现
  }
  
  // 最终评级
  rating: 'excellent' | 'good' | 'fair' | 'poor'
  recommendation: string
}

/**
 * 策略验证配置
 */
export interface ValidationConfig {
  // 样本分割比例
  trainRatio?: number              // 训练集比例 (默认0.6)
  validationRatio?: number         // 验证集比例 (默认0.2)
  
  // 前推回测配置
  walkForwardWindow?: number       // 训练窗口（天数，默认252）
  walkForwardStep?: number         // 步进窗口（天数，默认63）
  
  // 过拟合检测阈值
  maxSharpeDropRatio?: number      // 最大夏普下降比例 (默认0.3)
  maxReturnDropRatio?: number      // 最大收益下降比例 (默认0.3)
  
  // 回测配置
  backtestConfig?: Partial<BacktestConfig>
}

/**
 * 策略生成函数类型
 */
export type StrategyGenerator = (data: PriceData[], params?: any) => Signal[]

/**
 * 策略验证器
 * 用于评估策略的真实有效性，防止过拟合
 */
export class StrategyValidator {
  /**
   * 完整验证流程
   * 包括样本内外测试、前推回测
   */
  static async validateStrategy(
    strategyName: string,
    strategyGenerator: StrategyGenerator,
    data: PriceData[],
    config: ValidationConfig = {}
  ): Promise<ValidationReport> {
    const {
      trainRatio = 0.6,
      validationRatio = 0.2,
      backtestConfig = {}
    } = config

    // 数据分割
    const trainSize = Math.floor(data.length * trainRatio)
    const validSize = Math.floor(data.length * validationRatio)
    
    const trainData = data.slice(0, trainSize)
    const validData = data.slice(trainSize, trainSize + validSize)
    const testData = data.slice(trainSize + validSize)

    // 样本内测试
    const inSampleResult = await this.backtestOnData(
      strategyGenerator,
      trainData,
      backtestConfig
    )

    // 样本外测试
    const outOfSampleResult = await this.backtestOnData(
      strategyGenerator,
      validData,
      backtestConfig
    )

    // 计算性能衰减
    const degradation = this.calculateDegradation(
      inSampleResult,
      outOfSampleResult,
      config
    )

    // 前推回测
    const walkForwardResult = await this.walkForwardTest(
      strategyGenerator,
      data,
      config
    )

    // 生成报告
    const report: ValidationReport = {
      strategyName,
      inSample: this.extractMetrics(inSampleResult, trainData),
      outOfSample: this.extractMetrics(outOfSampleResult, validData),
      degradation,
      walkForward: walkForwardResult,
      rating: this.calculateRating(inSampleResult, outOfSampleResult, degradation),
      recommendation: this.generateRecommendation(
        inSampleResult,
        outOfSampleResult,
        degradation
      )
    }

    return report
  }

  /**
   * 前推回测（Walk-Forward Test）
   * 模拟真实交易环境：滚动训练和测试
   */
  static async walkForwardTest(
    strategyGenerator: StrategyGenerator,
    data: PriceData[],
    config: ValidationConfig = {}
  ): Promise<ValidationReport['walkForward']> {
    const {
      walkForwardWindow = 252,    // 1年训练窗口
      walkForwardStep = 63,       // 3个月测试窗口
      backtestConfig = {}
    } = config

    const results: BacktestResult[] = []
    let currentIndex = walkForwardWindow

    while (currentIndex + walkForwardStep <= data.length) {
      // 训练数据：过去N天
      const trainData = data.slice(currentIndex - walkForwardWindow, currentIndex)
      
      // 测试数据：未来M天
      const testData = data.slice(currentIndex, currentIndex + walkForwardStep)

      // 在测试数据上回测
      const result = await this.backtestOnData(
        strategyGenerator,
        testData,
        backtestConfig
      )

      results.push(result)
      currentIndex += walkForwardStep
    }

    if (results.length === 0) {
      return undefined
    }

    // 聚合结果
    const avgSharpeRatio = results.reduce((sum, r) => sum + r.sharpeRatio, 0) / results.length
    const avgAnnualReturn = results.reduce((sum, r) => sum + r.annualReturn, 0) / results.length
    const avgMaxDrawdown = results.reduce((sum, r) => sum + r.maxDrawdown, 0) / results.length

    // 一致性：夏普比率的标准差（越小越一致）
    const sharpeStd = this.std(results.map(r => r.sharpeRatio))
    const consistency = sharpeStd === 0 ? 1 : Math.max(0, 1 - sharpeStd)

    return {
      avgSharpeRatio,
      avgAnnualReturn,
      avgMaxDrawdown,
      consistency
    }
  }

  /**
   * 压力测试
   * 在特定极端市场环境下测试策略表现
   */
  static async stressTest(
    strategyGenerator: StrategyGenerator,
    data: PriceData[],
    config: ValidationConfig = {}
  ): Promise<ValidationReport['stressTest']> {
    // 识别高波动期（波动率 > 平均值的1.5倍）
    const volatilities = this.calculateRollingVolatility(data, 20)
    const avgVol = volatilities.reduce((a, b) => a + b, 0) / volatilities.length
    
    const volatilePeriods: PriceData[] = []
    data.forEach((d, i) => {
      if (volatilities[i] > avgVol * 1.5) {
        volatilePeriods.push(d)
      }
    })

    let volatilePerformance = 0
    if (volatilePeriods.length > 30) {
      const result = await this.backtestOnData(
        strategyGenerator,
        volatilePeriods,
        config.backtestConfig
      )
      volatilePerformance = result.annualReturn
    }

    return {
      crisis2008Performance: 0,  // 需要2008年数据
      covid2020Performance: 0,   // 需要2020年数据
      volatileMarketPerformance: volatilePerformance
    }
  }

  /**
   * 在指定数据上回测
   */
  private static async backtestOnData(
    strategyGenerator: StrategyGenerator,
    data: PriceData[],
    config: Partial<BacktestConfig> = {}
  ): Promise<BacktestResult> {
    // 生成交易信号
    const signals = strategyGenerator(data)

    // 执行回测
    const result = runBacktest(data, signals, {
      initialCapital: 100000,
      commission: 0.001,
      slippage: 0.001,
      ...config
    })

    return result
  }

  /**
   * 提取关键指标
   */
  private static extractMetrics(
    result: BacktestResult,
    data: PriceData[]
  ): ValidationReport['inSample'] {
    return {
      period: {
        start: data[0]?.date || '',
        end: data[data.length - 1]?.date || ''
      },
      sharpeRatio: result.sharpeRatio,
      annualReturn: result.annualReturn,
      maxDrawdown: result.maxDrawdown,
      winRate: result.winRate,
      totalTrades: result.totalTrades
    }
  }

  /**
   * 计算性能衰减
   */
  private static calculateDegradation(
    inSample: BacktestResult,
    outOfSample: BacktestResult,
    config: ValidationConfig = {}
  ): ValidationReport['degradation'] {
    const {
      maxSharpeDropRatio = 0.3,
      maxReturnDropRatio = 0.3
    } = config

    const sharpeRatioDrop = inSample.sharpeRatio === 0 
      ? 0 
      : (inSample.sharpeRatio - outOfSample.sharpeRatio) / Math.abs(inSample.sharpeRatio)
    
    const returnDrop = inSample.annualReturn === 0
      ? 0
      : (inSample.annualReturn - outOfSample.annualReturn) / Math.abs(inSample.annualReturn)
    
    const maxDrawdownIncrease = outOfSample.maxDrawdown - inSample.maxDrawdown

    // 判断是否过拟合
    const isOverfitted = 
      sharpeRatioDrop > maxSharpeDropRatio ||
      returnDrop > maxReturnDropRatio ||
      outOfSample.sharpeRatio < 0

    return {
      sharpeRatioDrop,
      returnDrop,
      maxDrawdownIncrease,
      isOverfitted
    }
  }

  /**
   * 计算策略评级
   */
  private static calculateRating(
    inSample: BacktestResult,
    outOfSample: BacktestResult,
    degradation: ValidationReport['degradation']
  ): ValidationReport['rating'] {
    // 样本外表现
    const oosScore = 
      (outOfSample.sharpeRatio > 1.5 ? 3 : outOfSample.sharpeRatio > 1 ? 2 : 1) +
      (outOfSample.annualReturn > 0.15 ? 2 : outOfSample.annualReturn > 0.08 ? 1 : 0) +
      (outOfSample.maxDrawdown < 0.15 ? 2 : outOfSample.maxDrawdown < 0.25 ? 1 : 0) +
      (outOfSample.winRate > 0.55 ? 1 : 0)

    // 过拟合惩罚
    const overfitPenalty = degradation.isOverfitted ? -3 : 0

    const totalScore = oosScore + overfitPenalty

    if (totalScore >= 6) return 'excellent'
    if (totalScore >= 4) return 'good'
    if (totalScore >= 2) return 'fair'
    return 'poor'
  }

  /**
   * 生成投资建议
   */
  private static generateRecommendation(
    inSample: BacktestResult,
    outOfSample: BacktestResult,
    degradation: ValidationReport['degradation']
  ): string {
    const recommendations: string[] = []

    // 过拟合检查
    if (degradation.isOverfitted) {
      recommendations.push('⚠️ 检测到过拟合，样本外表现明显下降')
      recommendations.push('建议：简化策略参数，增加样本数据')
    } else {
      recommendations.push('✓ 策略泛化能力良好')
    }

    // 样本外表现
    if (outOfSample.sharpeRatio > 1.5) {
      recommendations.push('✓ 样本外夏普比率优秀 (>1.5)')
    } else if (outOfSample.sharpeRatio > 1.0) {
      recommendations.push('✓ 样本外夏普比率良好 (>1.0)')
    } else if (outOfSample.sharpeRatio < 0) {
      recommendations.push('⚠️ 样本外夏普比率为负，策略无效')
      return recommendations.join('\n')
    }

    // 收益与风险
    if (outOfSample.annualReturn > 0.15 && outOfSample.maxDrawdown < 0.15) {
      recommendations.push('✓ 高收益低风险组合')
    } else if (outOfSample.maxDrawdown > 0.3) {
      recommendations.push('⚠️ 最大回撤较大，建议增加风险控制')
    }

    // 交易频率
    if (outOfSample.totalTrades < 10) {
      recommendations.push('ℹ️ 交易次数较少，可能样本不足')
    } else if (outOfSample.totalTrades > 200) {
      recommendations.push('ℹ️ 交易频繁，注意交易成本')
    }

    // 性能衰减
    if (Math.abs(degradation.sharpeRatioDrop) < 0.1) {
      recommendations.push('✓ 策略稳定性优秀')
    } else if (Math.abs(degradation.sharpeRatioDrop) < 0.3) {
      recommendations.push('✓ 策略稳定性良好')
    }

    return recommendations.join('\n')
  }

  // ========== 辅助函数 ==========

  private static std(values: number[]): number {
    if (values.length === 0) return 0
    const mean = values.reduce((a, b) => a + b, 0) / values.length
    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length
    return Math.sqrt(variance)
  }

  private static calculateRollingVolatility(data: PriceData[], window: number): number[] {
    const volatilities: number[] = []
    
    for (let i = window; i <= data.length; i++) {
      const slice = data.slice(i - window, i)
      const returns: number[] = []
      
      for (let j = 1; j < slice.length; j++) {
        const ret = (slice[j].close - slice[j - 1].close) / slice[j - 1].close
        returns.push(ret)
      }
      
      const mean = returns.reduce((a, b) => a + b, 0) / returns.length
      const variance = returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length
      volatilities.push(Math.sqrt(variance))
    }
    
    return volatilities
  }
}
