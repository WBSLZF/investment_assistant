import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { fetchStockData } from '@/lib/stock-api'
import { 
  generateMACrossSignals, 
  generateMACDSignals, 
  generateRSISignals,
  generateCombinedSignals,
  PriceData 
} from '@/lib/technical-indicators'
import { runBacktest, BacktestConfig } from '@/lib/backtest-engine'

// 执行回测
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { 
      strategyId, 
      symbol, 
      startDate, 
      endDate, 
      strategyType,
      parameters,
      config 
    } = body
    
    if (!symbol || !startDate || !endDate || !strategyType) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }
    
    // 获取历史数据
    const stockDataResult = await fetchStockData(symbol, startDate, endDate)
    const { data: stockData, isMockData, dataSource } = stockDataResult
    
    console.log('[Backtest] Data fetched:', {
      symbol,
      dataPoints: stockData.length,
      isMockData,
      dataSource,
      firstDate: stockData[0]?.date,
      lastDate: stockData[stockData.length - 1]?.date
    })
    
    if (stockData.length === 0) {
      return NextResponse.json(
        { error: 'No historical data found' },
        { status: 404 }
      )
    }
    
    // 转换为PriceData格式
    const priceData: PriceData[] = stockData.map(d => ({
      date: d.date,
      open: d.open,
      high: d.high,
      low: d.low,
      close: d.close,
      volume: d.volume
    }))
    
    // 根据策略类型生成信号
    let signals: any[] = []
    
    switch (strategyType) {
      case 'MA_CROSS':
        signals = generateMACrossSignals(
          priceData, 
          parameters?.fastPeriod || 5, 
          parameters?.slowPeriod || 20
        )
        break
      case 'MACD':
        signals = generateMACDSignals(priceData)
        console.log('[Backtest] MACD signals generated:', signals.length)
        if (signals.length > 0) {
          console.log('[Backtest] First signal:', signals[0])
          console.log('[Backtest] Last signal:', signals[signals.length - 1])
        }
        break
      case 'RSI':
        signals = generateRSISignals(
          priceData,
          parameters?.period || 14,
          parameters?.oversold || 30,
          parameters?.overbought || 70
        )
        break
      case 'COMBINED':
        signals = generateCombinedSignals(
          priceData,
          parameters?.indicators || ['MA_CROSS', 'MACD']
        )
        break
      default:
        signals = generateMACrossSignals(priceData)
    }
    
    console.log('[Backtest] Total signals:', signals.length)
    
    // 执行回测
    const backtestConfig: BacktestConfig = {
      initialCapital: config?.initialCapital || 100000,
      positionSize: config?.positionSize || 0.2,
      stopLoss: config?.stopLoss || 0.05,
      takeProfit: config?.takeProfit || 0.1,
      commission: config?.commission || 0.001,
      slippage: config?.slippage || 0.001
    }
    
    const result = runBacktest(priceData, signals, backtestConfig)
    
    // 保存回测结果到数据库
    if (strategyId) {
      await prisma.backtestResult.create({
        data: {
          strategyId,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          initialCapital: backtestConfig.initialCapital,
          finalCapital: result.equityCurve[result.equityCurve.length - 1]?.equity || backtestConfig.initialCapital,
          totalReturn: result.metrics.totalReturn,
          annualizedReturn: result.metrics.annualizedReturn,
          maxDrawdown: result.metrics.maxDrawdown,
          sharpeRatio: result.metrics.sharpeRatio,
          winRate: result.metrics.winRate,
          totalTrades: result.metrics.totalTrades,
          profitFactor: result.metrics.profitFactor,
          trades: JSON.stringify(result.trades),
          equityCurve: JSON.stringify(result.equityCurve)
        }
      })
    }
    
    return NextResponse.json({
      success: true,
      result,
      signals,
      dataPoints: priceData.length,
      isMockData,
      dataSource
    })
  } catch (error) {
    console.error('Error running backtest:', error)
    return NextResponse.json(
      { error: 'Failed to run backtest' },
      { status: 500 }
    )
  }
}

// 获取回测历史
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const strategyId = searchParams.get('strategyId')
    
    const where = strategyId ? { strategyId } : {}
    
    const backtests = await prisma.backtestResult.findMany({
      where,
      include: {
        strategy: true
      },
      orderBy: { createdAt: 'desc' },
      take: 50
    })
    
    return NextResponse.json(backtests)
  } catch (error) {
    console.error('Error fetching backtests:', error)
    return NextResponse.json(
      { error: 'Failed to fetch backtests' },
      { status: 500 }
    )
  }
}