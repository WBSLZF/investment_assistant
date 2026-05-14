import { PriceData } from './technical-indicators'

/**
 * 市场异象检测报告
 */
export interface AnomalyReport {
  anomalyType: 'calendar' | 'cross_asset' | 'volume' | 'reversal'
  name: string
  description: string
  confidence: number          // 置信度 (0-1)
  profitability: number       // 盈利能力 (平均收益率)
  significance: number        // 统计显著性 (p值)
  isSignificant: boolean      // 是否统计显著
  sampleSize: number          // 样本数量
  details: Record<string, any>  // 详细数据
}

/**
 * 日历效应检测结果
 */
interface CalendarEffectResult {
  avgReturn: number
  sampleCount: number
  stdDev: number
}

/**
 * 市场异象检测器
 * 自动扫描历史数据寻找规律性异象
 */
export class AnomalyDetector {
  /**
   * 检测日历效应
   * 包括：周几效应、月份效应、月初/月末效应
   */
  static detectCalendarEffects(data: PriceData[]): AnomalyReport[] {
    const reports: AnomalyReport[] = []

    // 1. 周几效应（Monday Effect, Friday Effect等）
    const dayOfWeekEffect = this.analyzeDayOfWeek(data)
    if (dayOfWeekEffect) {
      reports.push(dayOfWeekEffect)
    }

    // 2. 月份效应（January Effect等）
    const monthEffect = this.analyzeMonth(data)
    if (monthEffect) {
      reports.push(monthEffect)
    }

    // 3. 月初/月末效应
    const monthPeriodEffect = this.analyzeMonthPeriod(data)
    if (monthPeriodEffect) {
      reports.push(monthPeriodEffect)
    }

    return reports
  }

  /**
   * 分析周几效应
   */
  private static analyzeDayOfWeek(data: PriceData[]): AnomalyReport | null {
    const dayReturns: Record<string, number[]> = {
      '0': [], // 周日
      '1': [], // 周一
      '2': [], // 周二
      '3': [], // 周三
      '4': [], // 周四
      '5': [], // 周五
      '6': []  // 周六
    }

    // 收集每个交易日的收益率
    for (let i = 1; i < data.length; i++) {
      const date = new Date(data[i].date)
      const dayOfWeek = date.getDay()
      const ret = (data[i].close - data[i - 1].close) / data[i - 1].close
      dayReturns[dayOfWeek].push(ret)
    }

    // 计算每天的平均收益
    const dayStats: Record<string, CalendarEffectResult> = {}
    const dayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

    for (const [day, returns] of Object.entries(dayReturns)) {
      if (returns.length === 0) continue
      
      const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length
      const stdDev = this.calculateStd(returns)
      
      dayStats[day] = {
        avgReturn,
        sampleCount: returns.length,
        stdDev
      }
    }

    // 找出收益最高和最低的日子
    let bestDay = -1
    let worstDay = -1
    let maxReturn = -Infinity
    let minReturn = Infinity

    for (const [day, stats] of Object.entries(dayStats)) {
      if (stats.avgReturn > maxReturn) {
        maxReturn = stats.avgReturn
        bestDay = parseInt(day)
      }
      if (stats.avgReturn < minReturn) {
        minReturn = stats.avgReturn
        worstDay = parseInt(day)
      }
    }

    // 检验显著性
    if (bestDay === -1 || worstDay === -1) return null

    const bestDayReturns = dayReturns[bestDay]
    const worstDayReturns = dayReturns[worstDay]
    
    const { tStat, pValue } = this.tTest(bestDayReturns, worstDayReturns)
    const isSignificant = pValue < 0.05

    if (!isSignificant) return null

    return {
      anomalyType: 'calendar',
      name: '周几效应',
      description: `${dayNames[bestDay]}平均收益最高(${(maxReturn * 100).toFixed(3)}%)，${dayNames[worstDay]}最低(${(minReturn * 100).toFixed(3)}%)`,
      confidence: 1 - pValue,
      profitability: maxReturn - minReturn,
      significance: pValue,
      isSignificant,
      sampleSize: Math.min(bestDayReturns.length, worstDayReturns.length),
      details: {
        bestDay: dayNames[bestDay],
        worstDay: dayNames[worstDay],
        bestDayReturn: maxReturn,
        worstDayReturn: minReturn,
        allDayStats: Object.fromEntries(
          Object.entries(dayStats).map(([day, stats]) => [
            dayNames[parseInt(day)],
            {
              avgReturn: (stats.avgReturn * 100).toFixed(3) + '%',
              sampleCount: stats.sampleCount
            }
          ])
        )
      }
    }
  }

  /**
   * 分析月份效应
   */
  private static analyzeMonth(data: PriceData[]): AnomalyReport | null {
    const monthReturns: Record<string, number[]> = {}
    for (let i = 1; i <= 12; i++) {
      monthReturns[i] = []
    }

    // 收集每个月的收益率
    for (let i = 1; i < data.length; i++) {
      const date = new Date(data[i].date)
      const month = date.getMonth() + 1
      const ret = (data[i].close - data[i - 1].close) / data[i - 1].close
      monthReturns[month].push(ret)
    }

    // 计算每月平均收益
    const monthStats: Record<string, CalendarEffectResult> = {}
    const monthNames = ['', '1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

    for (const [month, returns] of Object.entries(monthReturns)) {
      if (returns.length === 0) continue
      
      const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length
      const stdDev = this.calculateStd(returns)
      
      monthStats[month] = {
        avgReturn,
        sampleCount: returns.length,
        stdDev
      }
    }

    // 找出最好和最差的月份
    let bestMonth = -1
    let worstMonth = -1
    let maxReturn = -Infinity
    let minReturn = Infinity

    for (const [month, stats] of Object.entries(monthStats)) {
      if (stats.avgReturn > maxReturn) {
        maxReturn = stats.avgReturn
        bestMonth = parseInt(month)
      }
      if (stats.avgReturn < minReturn) {
        minReturn = stats.avgReturn
        worstMonth = parseInt(month)
      }
    }

    if (bestMonth === -1 || worstMonth === -1) return null

    const bestMonthReturns = monthReturns[bestMonth]
    const worstMonthReturns = monthReturns[worstMonth]
    
    const { tStat, pValue } = this.tTest(bestMonthReturns, worstMonthReturns)
    const isSignificant = pValue < 0.05

    if (!isSignificant) return null

    return {
      anomalyType: 'calendar',
      name: '月份效应',
      description: `${monthNames[bestMonth]}平均收益最高(${(maxReturn * 100).toFixed(3)}%)，${monthNames[worstMonth]}最低(${(minReturn * 100).toFixed(3)}%)`,
      confidence: 1 - pValue,
      profitability: maxReturn - minReturn,
      significance: pValue,
      isSignificant,
      sampleSize: Math.min(bestMonthReturns.length, worstMonthReturns.length),
      details: {
        bestMonth: monthNames[bestMonth],
        worstMonth: monthNames[worstMonth],
        bestMonthReturn: maxReturn,
        worstMonthReturn: minReturn
      }
    }
  }

  /**
   * 分析月初/月末效应
   */
  private static analyzeMonthPeriod(data: PriceData[]): AnomalyReport | null {
    const periodReturns: Record<string, number[]> = {
      'start': [],  // 月初（1-5日）
      'middle': [], // 月中（11-20日）
      'end': []     // 月末（26-月底）
    }

    for (let i = 1; i < data.length; i++) {
      const date = new Date(data[i].date)
      const dayOfMonth = date.getDate()
      const ret = (data[i].close - data[i - 1].close) / data[i - 1].close

      if (dayOfMonth <= 5) {
        periodReturns['start'].push(ret)
      } else if (dayOfMonth >= 11 && dayOfMonth <= 20) {
        periodReturns['middle'].push(ret)
      } else if (dayOfMonth >= 26) {
        periodReturns['end'].push(ret)
      }
    }

    const periodStats: Record<string, CalendarEffectResult> = {}
    for (const [period, returns] of Object.entries(periodReturns)) {
      if (returns.length === 0) continue
      
      const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length
      const stdDev = this.calculateStd(returns)
      
      periodStats[period] = {
        avgReturn,
        sampleCount: returns.length,
        stdDev
      }
    }

    // 对比月初和月末
    if (!periodStats['start'] || !periodStats['end']) return null

    const { tStat, pValue } = this.tTest(periodReturns['start'], periodReturns['end'])
    const isSignificant = pValue < 0.05

    if (!isSignificant) return null

    const diff = periodStats['start'].avgReturn - periodStats['end'].avgReturn

    return {
      anomalyType: 'calendar',
      name: '月初月末效应',
      description: diff > 0 
        ? `月初收益显著高于月末(差距${(diff * 100).toFixed(3)}%)`
        : `月末收益显著高于月初(差距${(Math.abs(diff) * 100).toFixed(3)}%)`,
      confidence: 1 - pValue,
      profitability: Math.abs(diff),
      significance: pValue,
      isSignificant,
      sampleSize: Math.min(periodReturns['start'].length, periodReturns['end'].length),
      details: {
        startReturn: (periodStats['start'].avgReturn * 100).toFixed(3) + '%',
        endReturn: (periodStats['end'].avgReturn * 100).toFixed(3) + '%',
        difference: (diff * 100).toFixed(3) + '%'
      }
    }
  }

  /**
   * 检测短期反转效应
   * 检查前N日的输家是否在后M日跑赢赢家
   */
  static detectReversalEffect(
    data: PriceData[],
    formationPeriod: number = 5,
    holdingPeriod: number = 5
  ): AnomalyReport | null {
    const winners: number[] = []
    const losers: number[] = []

    for (let i = formationPeriod + holdingPeriod; i < data.length; i++) {
      // 形成期收益（过去N天）
      const formationReturn = (
        data[i - holdingPeriod].close - data[i - holdingPeriod - formationPeriod].close
      ) / data[i - holdingPeriod - formationPeriod].close

      // 持有期收益（未来M天）
      const holdingReturn = (
        data[i].close - data[i - holdingPeriod].close
      ) / data[i - holdingPeriod].close

      // 分组：形成期表现好的为赢家，表现差的为输家
      if (formationReturn > 0.05) {
        winners.push(holdingReturn)
      } else if (formationReturn < -0.05) {
        losers.push(holdingReturn)
      }
    }

    if (winners.length < 10 || losers.length < 10) return null

    const winnersAvg = winners.reduce((a, b) => a + b, 0) / winners.length
    const losersAvg = losers.reduce((a, b) => a + b, 0) / losers.length

    const { tStat, pValue } = this.tTest(losers, winners)
    const isSignificant = pValue < 0.05

    // 反转效应：输家未来表现优于赢家
    const isReversal = losersAvg > winnersAvg

    if (!isSignificant || !isReversal) return null

    return {
      anomalyType: 'reversal',
      name: `${formationPeriod}日反转效应`,
      description: `过去${formationPeriod}日的输家在未来${holdingPeriod}日平均跑赢赢家${((losersAvg - winnersAvg) * 100).toFixed(3)}%`,
      confidence: 1 - pValue,
      profitability: losersAvg - winnersAvg,
      significance: pValue,
      isSignificant,
      sampleSize: Math.min(winners.length, losers.length),
      details: {
        losersReturn: (losersAvg * 100).toFixed(3) + '%',
        winnersReturn: (winnersAvg * 100).toFixed(3) + '%',
        spread: ((losersAvg - winnersAvg) * 100).toFixed(3) + '%'
      }
    }
  }

  /**
   * 检测成交量异象
   * 检查高成交量日之后的表现
   */
  static detectVolumeAnomaly(data: PriceData[]): AnomalyReport | null {
    const highVolumeReturns: number[] = []
    const normalVolumeReturns: number[] = []

    // 计算成交量的中位数和高位阈值
    const volumes = data.map(d => d.volume)
    const avgVolume = volumes.reduce((a, b) => a + b, 0) / volumes.length
    const highVolumeThreshold = avgVolume * 2  // 2倍平均成交量

    for (let i = 1; i < data.length - 1; i++) {
      const currentVolume = data[i].volume
      const nextReturn = (data[i + 1].close - data[i].close) / data[i].close

      if (currentVolume > highVolumeThreshold) {
        highVolumeReturns.push(nextReturn)
      } else if (currentVolume < avgVolume) {
        normalVolumeReturns.push(nextReturn)
      }
    }

    if (highVolumeReturns.length < 30 || normalVolumeReturns.length < 30) return null

    const highVolAvg = highVolumeReturns.reduce((a, b) => a + b, 0) / highVolumeReturns.length
    const normalVolAvg = normalVolumeReturns.reduce((a, b) => a + b, 0) / normalVolumeReturns.length

    const { tStat, pValue } = this.tTest(highVolumeReturns, normalVolumeReturns)
    const isSignificant = pValue < 0.05

    if (!isSignificant) return null

    const diff = highVolAvg - normalVolAvg

    return {
      anomalyType: 'volume',
      name: '成交量异象',
      description: Math.abs(diff) > 0.001
        ? diff > 0
          ? `高成交量日后平均收益显著高于正常日(${(diff * 100).toFixed(3)}%)`
          : `高成交量日后平均收益显著低于正常日(${(Math.abs(diff) * 100).toFixed(3)}%)`
        : '高成交量与正常成交量日收益无显著差异',
      confidence: 1 - pValue,
      profitability: Math.abs(diff),
      significance: pValue,
      isSignificant,
      sampleSize: Math.min(highVolumeReturns.length, normalVolumeReturns.length),
      details: {
        highVolumeReturn: (highVolAvg * 100).toFixed(3) + '%',
        normalVolumeReturn: (normalVolAvg * 100).toFixed(3) + '%',
        difference: (diff * 100).toFixed(3) + '%'
      }
    }
  }

  /**
   * 综合扫描所有异象
   */
  static scanAllAnomalies(data: PriceData[]): AnomalyReport[] {
    const anomalies: AnomalyReport[] = []

    // 日历效应
    anomalies.push(...this.detectCalendarEffects(data))

    // 反转效应
    const reversal5d = this.detectReversalEffect(data, 5, 5)
    if (reversal5d) anomalies.push(reversal5d)

    const reversal20d = this.detectReversalEffect(data, 20, 20)
    if (reversal20d) anomalies.push(reversal20d)

    // 成交量异象
    const volumeAnomaly = this.detectVolumeAnomaly(data)
    if (volumeAnomaly) anomalies.push(volumeAnomaly)

    // 按置信度排序
    return anomalies.sort((a, b) => b.confidence - a.confidence)
  }

  // ========== 统计辅助函数 ==========

  private static calculateStd(values: number[]): number {
    if (values.length === 0) return 0
    const mean = values.reduce((a, b) => a + b, 0) / values.length
    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length
    return Math.sqrt(variance)
  }

  private static tTest(
    sample1: number[],
    sample2: number[]
  ): { tStat: number; pValue: number } {
    if (sample1.length < 2 || sample2.length < 2) {
      return { tStat: 0, pValue: 1 }
    }

    const mean1 = sample1.reduce((a, b) => a + b, 0) / sample1.length
    const mean2 = sample2.reduce((a, b) => a + b, 0) / sample2.length

    const var1 = sample1.reduce((sum, v) => sum + Math.pow(v - mean1, 2), 0) / (sample1.length - 1)
    const var2 = sample2.reduce((sum, v) => sum + Math.pow(v - mean2, 2), 0) / (sample2.length - 1)

    const pooledStd = Math.sqrt(var1 / sample1.length + var2 / sample2.length)

    if (pooledStd === 0) return { tStat: 0, pValue: 1 }

    const tStat = (mean1 - mean2) / pooledStd

    // 简化的p值估算（使用正态分布近似）
    const pValue = 2 * (1 - this.normalCDF(Math.abs(tStat)))

    return { tStat, pValue }
  }

  private static normalCDF(x: number): number {
    const t = 1 / (1 + 0.2316419 * Math.abs(x))
    const d = 0.3989423 * Math.exp(-x * x / 2)
    const prob = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))))
    
    return x > 0 ? 1 - prob : prob
  }
}
