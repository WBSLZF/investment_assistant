import { NextRequest, NextResponse } from 'next/server'
import { FactorTester, FactorComparator } from '@/lib/factor-tester'
import { TechnicalFactors, calculateAllFactors } from '@/lib/factors'
import { PriceData } from '@/lib/technical-indicators'

/**
 * POST /api/factor-test
 * 测试因子的有效性
 * 
 * Body:
 * {
 *   symbol: string,
 *   factors?: string[],  // 要测试的因子名称，不提供则测试所有
 *   forwardPeriod?: number,
 *   quantiles?: number
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { symbol, factors: requestedFactors, forwardPeriod, quantiles } = body

    if (!symbol) {
      return NextResponse.json(
        { error: 'Symbol is required' },
        { status: 400 }
      )
    }

    // 获取历史数据（这里需要调用您的数据API）
    // 为了演示，我们假设有一个获取数据的函数
    const priceData = await fetchHistoricalData(symbol)

    if (!priceData || priceData.length < 100) {
      return NextResponse.json(
        { error: 'Insufficient historical data' },
        { status: 400 }
      )
    }

    // 计算所有因子的值
    const allFactors = calculateAllFactors(priceData)

    // 准备测试的因子
    const factorsToTest = requestedFactors || allFactors.map(f => f.name)
    
    // 计算每个因子的时间序列
    const factorSeries: Array<{ name: string; values: number[] }> = []

    for (const factorName of factorsToTest) {
      const values: number[] = []
      
      // 为每个时间点计算因子值
      for (let i = 0; i < priceData.length; i++) {
        const dataSlice = priceData.slice(0, i + 1)
        
        // 根据因子名称计算对应的值
        let value = 0
        if (factorName.startsWith('momentum_')) {
          const period = parseInt(factorName.split('_')[1])
          value = TechnicalFactors.momentum(dataSlice, period)
        } else if (factorName === 'volatility') {
          value = TechnicalFactors.volatility(dataSlice, 20)
        } else if (factorName === 'liquidity') {
          value = TechnicalFactors.liquidity(dataSlice, 20)
        } else if (factorName === 'price_strength') {
          value = TechnicalFactors.priceStrength(dataSlice, 20)
        } else if (factorName === 'trend_strength') {
          value = TechnicalFactors.trendStrength(dataSlice, 14)
        } else if (factorName === 'skewness') {
          value = TechnicalFactors.skewness(dataSlice, 20)
        } else if (factorName === 'kurtosis') {
          value = TechnicalFactors.kurtosis(dataSlice, 20)
        } else if (factorName === 'max_drawdown') {
          value = TechnicalFactors.maxDrawdown(dataSlice, 252)
        } else if (factorName === 'hurst_exponent') {
          value = TechnicalFactors.hurstExponent(dataSlice, 100)
        } else if (factorName === 'sharpe_ratio') {
          value = TechnicalFactors.sharpeRatio(dataSlice, 252)
        } else if (factorName === 'turnover_rate') {
          value = TechnicalFactors.turnoverRate(dataSlice, 20)
        } else if (factorName === 'price_acceleration') {
          value = TechnicalFactors.priceAcceleration(dataSlice, 5, 20)
        }
        
        values.push(value)
      }
      
      factorSeries.push({ name: factorName, values })
    }

    // 测试所有因子
    const reports = FactorTester.testMultipleFactors(
      factorSeries,
      priceData,
      { forwardPeriod, quantiles }
    )

    // 生成对比报告
    const comparison = FactorComparator.compare(reports)
    const effectiveFactors = FactorComparator.filterEffective(reports)

    return NextResponse.json({
      success: true,
      symbol,
      testDate: new Date().toISOString(),
      dataPeriod: {
        start: priceData[0].date,
        end: priceData[priceData.length - 1].date,
        days: priceData.length
      },
      reports,
      comparison,
      effectiveFactors,
      summary: {
        totalFactorsTested: reports.length,
        effectiveFactorsCount: effectiveFactors.length,
        bestFactor: comparison.best.factorName,
        bestFactorIC: comparison.best.ic
      }
    })

  } catch (error) {
    console.error('Factor test error:', error)
    return NextResponse.json(
      { error: 'Failed to test factors', details: String(error) },
      { status: 500 }
    )
  }
}

/**
 * 获取历史数据的辅助函数
 * 实际使用时，应该调用您的数据源API
 */
async function fetchHistoricalData(symbol: string): Promise<PriceData[]> {
  // 这里应该调用实际的数据API
  // 示例：从Yahoo Finance或其他数据源获取
  
  // 临时实现：调用股票API
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/api/stock?symbol=${symbol}`,
      { cache: 'no-store' }
    )
    
    if (!response.ok) {
      throw new Error('Failed to fetch stock data')
    }
    
    const data = await response.json()
    
    // 转换为PriceData格式
    if (data.chart && data.chart.result && data.chart.result[0]) {
      const result = data.chart.result[0]
      const timestamps = result.timestamp
      const quotes = result.indicators.quote[0]
      
      const priceData: PriceData[] = timestamps.map((ts: number, i: number) => ({
        date: new Date(ts * 1000).toISOString().split('T')[0],
        open: quotes.open[i] || 0,
        high: quotes.high[i] || 0,
        low: quotes.low[i] || 0,
        close: quotes.close[i] || 0,
        volume: quotes.volume[i] || 0
      })).filter((d: PriceData) => d.close > 0)
      
      return priceData
    }
    
    return []
  } catch (error) {
    console.error('Error fetching historical data:', error)
    return []
  }
}
