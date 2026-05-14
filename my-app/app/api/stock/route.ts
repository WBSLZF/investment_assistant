import { NextRequest, NextResponse } from 'next/server'
import { fetchStockData, calculatePercentiles } from '@/lib/stock-api'

// 注意：注释掉数据库相关代码，因为可能导致问题
// import { prisma } from '@/lib/prisma'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const symbol = searchParams.get('symbol')
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')

    console.log('[Stock API] Request received:', { symbol, startDate, endDate })

    if (!symbol || !startDate || !endDate) {
      console.log('[Stock API] Missing parameters')
      return NextResponse.json(
        { error: '缺少必要参数：股票代码、开始日期或结束日期' },
        { status: 400 }
      )
    }

    // 验证日期格式和范围
    const start = new Date(startDate)
    const end = new Date(endDate)
    const now = new Date()

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      console.log('[Stock API] Invalid date format')
      return NextResponse.json(
        { error: '日期格式无效' },
        { status: 400 }
      )
    }

    if (end > now) {
      console.log('[Stock API] Future date detected')
      return NextResponse.json(
        { error: '结束日期不能是未来日期' },
        { status: 400 }
      )
    }

    if (start > end) {
      console.log('[Stock API] Start date after end date')
      return NextResponse.json(
        { error: '开始日期不能晚于结束日期' },
        { status: 400 }
      )
    }

    console.log('[Stock API] Fetching stock data...')
    
    // 获取股票数据
    let stockData
    let isMockData = false
    let dataSource = ''
    try {
      const result = await fetchStockData(symbol, startDate, endDate)
      stockData = result.data
      isMockData = result.isMockData
      dataSource = result.dataSource
      console.log('[Stock API] Stock data fetched:', stockData?.length, 'records, source:', result.dataSource)
    } catch (fetchError) {
      console.error('[Stock API] Error fetching stock data:', fetchError)
      return NextResponse.json(
        { error: `获取股票数据失败: ${fetchError instanceof Error ? fetchError.message : '未知错误'}` },
        { status: 500 }
      )
    }

    if (!stockData || stockData.length === 0) {
      console.log('[Stock API] No data found')
      return NextResponse.json(
        { error: '未找到指定股票代码和日期范围的数据，请检查股票代码是否正确' },
        { status: 404 }
      )
    }

    // 计算分位数
    console.log('[Stock API] Calculating percentiles...')
    const prices = stockData.map((d: { close: number }) => d.close)
    const percentiles = calculatePercentiles(prices)
    const currentPrice = prices[prices.length - 1]

    console.log('[Stock API] Percentiles calculated:', percentiles)

    // 暂时禁用数据库保存功能
    // 如果需要启用，请确保数据库已正确初始化
    /*
    try {
      console.log('[Stock API] Saving to database...')
      await prisma.percentileAnalysis.create({
        data: {
          symbol,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          percentile30: percentiles.p30,
          percentile50: percentiles.p50,
          percentile70: percentiles.p70,
          currentPrice,
        }
      })

      // 保存历史数据
      for (const data of stockData) {
        await prisma.stockData.upsert({
          where: {
            symbol_date: {
              symbol,
              date: new Date(data.date)
            }
          },
          update: {
            open: data.open,
            high: data.high,
            low: data.low,
            close: data.close,
            volume: BigInt(data.volume),
          },
          create: {
            symbol,
            date: new Date(data.date),
            open: data.open,
            high: data.high,
            low: data.low,
            close: data.close,
            volume: BigInt(data.volume),
          }
        })
      }
      console.log('[Stock API] Database save successful')
    } catch (dbError) {
      console.error('[Stock API] Database error (non-critical):', dbError)
      // 数据库错误不影响返回结果
    }
    */

    console.log('[Stock API] Returning success response')
    return NextResponse.json({
      symbol,
      startDate,
      endDate,
      currentPrice,
      percentiles,
      dataPoints: stockData.length,
      historicalData: stockData, // 返回全量数据供图表和技术指标使用
      isMockData,
      dataSource,
    })
  } catch (error) {
    console.error('[Stock API] Unexpected error:', error)
    const errorMessage = error instanceof Error ? error.message : '股票数据分析失败'
    return NextResponse.json(
      { 
        error: errorMessage,
        details: process.env.NODE_ENV === 'development' ? String(error) : undefined
      },
      { status: 500 }
    )
  }
}