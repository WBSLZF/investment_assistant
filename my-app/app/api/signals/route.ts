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

// 获取交易信号
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const strategyId = searchParams.get('strategyId')
    const symbol = searchParams.get('symbol')
    const active = searchParams.get('active')
    
    let where: any = {}
    
    if (strategyId) {
      where.strategyId = strategyId
    }
    
    if (symbol) {
      where.symbol = symbol
    }
    
    if (active === 'true') {
      where.executed = false
    }
    
    const signals = await prisma.tradingSignal.findMany({
      where,
      include: {
        strategy: true
      },
      orderBy: { createdAt: 'desc' },
      take: 100
    })
    
    return NextResponse.json(signals)
  } catch (error) {
    console.error('Error fetching signals:', error)
    return NextResponse.json(
      { error: 'Failed to fetch signals' },
      { status: 500 }
    )
  }
}

// 生成实时信号
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { symbol, strategyType, parameters, strategyId } = body
    
    if (!symbol || !strategyType) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }
    
    // 获取最近90天的数据
    const endDate = new Date().toISOString().split('T')[0]
    const startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    
    const stockDataResult = await fetchStockData(symbol, startDate, endDate)
    const { data: stockData } = stockDataResult
    
    if (stockData.length === 0) {
      return NextResponse.json(
        { error: 'No data found' },
        { status: 404 }
      )
    }
    
    const priceData: PriceData[] = stockData.map(d => ({
      date: d.date,
      open: d.open,
      high: d.high,
      low: d.low,
      close: d.close,
      volume: d.volume
    }))
    
    // 生成信号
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
    
    // 只取最近5天的信号
    const recentSignals = signals.slice(-5)
    
    // 保存信号到数据库
    if (strategyId) {
      for (const signal of recentSignals) {
        // 检查是否已存在
        const existing = await prisma.tradingSignal.findFirst({
          where: {
            strategyId,
            symbol,
            createdAt: {
              gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // 24小时内
            }
          }
        })
        
        if (!existing) {
          await prisma.tradingSignal.create({
            data: {
              strategyId,
              symbol,
              signalType: signal.type,
              price: signal.price,
              confidence: signal.confidence,
              indicators: JSON.stringify({ reason: signal.reason })
            }
          })
        }
      }
    }
    
    return NextResponse.json({
      signals: recentSignals,
      latestPrice: priceData[priceData.length - 1]?.close,
      dataPoints: priceData.length
    })
  } catch (error) {
    console.error('Error generating signals:', error)
    return NextResponse.json(
      { error: 'Failed to generate signals' },
      { status: 500 }
    )
  }
}

// 标记信号为已执行
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { id } = body
    
    if (!id) {
      return NextResponse.json(
        { error: 'Signal ID is required' },
        { status: 400 }
      )
    }
    
    const signal = await prisma.tradingSignal.update({
      where: { id },
      data: {
        executed: true,
        executedAt: new Date()
      }
    })
    
    return NextResponse.json(signal)
  } catch (error) {
    console.error('Error updating signal:', error)
    return NextResponse.json(
      { error: 'Failed to update signal' },
      { status: 500 }
    )
  }
}