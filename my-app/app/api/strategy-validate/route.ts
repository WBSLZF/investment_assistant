import { NextRequest, NextResponse } from 'next/server'
import { StrategyValidator } from '@/lib/strategy-validator'
import { PriceData } from '@/lib/technical-indicators'
import { generate52WeekHighSignals } from '@/lib/52week-high-strategy'
import { generateMACrossSignals, generateMACDSignals, generateRSISignals, generateCombinedSignals } from '@/lib/technical-indicators'
import { generateMultiFactorSignals } from '@/lib/example-strategies'

/**
 * POST /api/strategy-validate
 * 验证策略的有效性
 * 
 * Body:
 * {
 *   symbol: string,
 *   strategyType: '52week' | 'ma_cross' | 'macd' | 'rsi' | 'multi_factor' | 'combined',
 *   strategyParams?: any,
 *   validationConfig?: {
 *     trainRatio?: number,
 *     validationRatio?: number,
 *     walkForwardWindow?: number,
 *     walkForwardStep?: number
 *   }
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { 
      symbol, 
      strategyType, 
      strategyParams = {},
      validationConfig = {}
    } = body

    if (!symbol || !strategyType) {
      return NextResponse.json(
        { error: 'Symbol and strategyType are required' },
        { status: 400 }
      )
    }

    // 获取历史数据
    const priceData = await fetchHistoricalData(symbol)

    if (!priceData || priceData.length < 300) {
      return NextResponse.json(
        { error: 'Insufficient historical data (need at least 300 days)' },
        { status: 400 }
      )
    }

    // 选择策略生成器
    const strategyGenerator = getStrategyGenerator(strategyType, strategyParams)

    if (!strategyGenerator) {
      return NextResponse.json(
        { error: 'Invalid strategy type' },
        { status: 400 }
      )
    }

    // 执行验证
    const report = await StrategyValidator.validateStrategy(
      `${symbol} - ${strategyType}`,
      strategyGenerator,
      priceData,
      validationConfig
    )

    return NextResponse.json({
      success: true,
      symbol,
      strategyType,
      validationDate: new Date().toISOString(),
      dataPeriod: {
        start: priceData[0].date,
        end: priceData[priceData.length - 1].date,
        totalDays: priceData.length
      },
      report
    })

  } catch (error) {
    console.error('Strategy validation error:', error)
    return NextResponse.json(
      { error: 'Failed to validate strategy', details: String(error) },
      { status: 500 }
    )
  }
}

/**
 * 根据策略类型返回策略生成器
 */
function getStrategyGenerator(
  strategyType: string,
  params: any
): ((data: PriceData[], params?: any) => any[]) | null {
  switch (strategyType) {
    case '52week':
      return (data) => generate52WeekHighSignals(data, params)
    
    case 'ma_cross':
      return (data) => generateMACrossSignals(
        data,
        params.fastPeriod || 10,
        params.slowPeriod || 30
      )
    
    case 'macd':
      return (data) => generateMACDSignals(data)
    
    case 'rsi':
      return (data) => generateRSISignals(
        data,
        params.period || 14,
        params.overbought || 70,
        params.oversold || 30
      )
    
    case 'multi_factor':
      return (data) => generateMultiFactorSignals(
        data,
        params.fearGreedIndex || 50,
        params.config
      )
    
    case 'combined':
      return (data) => generateCombinedSignals(data)
    
    default:
      return null
  }
}

/**
 * 获取历史数据的辅助函数
 */
async function fetchHistoricalData(symbol: string): Promise<PriceData[]> {
  try {
    // 获取更长的历史数据（至少2年）
    const endDate = new Date()
    const startDate = new Date()
    startDate.setFullYear(startDate.getFullYear() - 3)  // 3年数据

    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/api/stock?symbol=${symbol}`,
      { cache: 'no-store' }
    )
    
    if (!response.ok) {
      throw new Error('Failed to fetch stock data')
    }
    
    const data = await response.json()
    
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

/**
 * GET /api/strategy-validate/types
 * 获取所有可用的策略类型
 */
export async function GET(request: NextRequest) {
  const strategies = [
    {
      type: '52week',
      name: '52周高点突破',
      description: '基于George & Hwang (2004)论文的动量策略',
      params: {
        lookbackPeriod: { type: 'number', default: 252, description: '回溯期（天数）' },
        buyThreshold: { type: 'number', default: 0.95, description: '买入阈值' },
        sellThreshold: { type: 'number', default: 0.80, description: '卖出阈值' },
        holdingPeriod: { type: 'number', default: 60, description: '最长持仓期' }
      }
    },
    {
      type: 'ma_cross',
      name: '均线交叉',
      description: '短期均线与长期均线交叉策略',
      params: {
        fastPeriod: { type: 'number', default: 10, description: '快速均线周期' },
        slowPeriod: { type: 'number', default: 30, description: '慢速均线周期' }
      }
    },
    {
      type: 'macd',
      name: 'MACD指标',
      description: 'MACD线与信号线交叉策略',
      params: {}
    },
    {
      type: 'rsi',
      name: 'RSI超买超卖',
      description: 'RSI进入超买超卖区域后反转',
      params: {
        period: { type: 'number', default: 14, description: 'RSI周期' },
        overbought: { type: 'number', default: 70, description: '超买阈值' },
        oversold: { type: 'number', default: 30, description: '超卖阈值' }
      }
    },
    {
      type: 'multi_factor',
      name: '多因子选股',
      description: '综合动量、波动率、流动性、情绪等因子',
      params: {
        fearGreedIndex: { type: 'number', default: 50, description: '恐慌指数' },
        config: { type: 'object', description: '因子权重配置' }
      }
    },
    {
      type: 'combined',
      name: '多指标共振',
      description: '多个指标同时发出信号',
      params: {}
    }
  ]

  return NextResponse.json({
    success: true,
    strategies
  })
}
