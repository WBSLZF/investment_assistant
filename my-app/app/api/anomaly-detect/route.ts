import { NextRequest, NextResponse } from 'next/server'
import { AnomalyDetector } from '@/lib/anomaly-detector'
import { PriceData } from '@/lib/technical-indicators'

/**
 * POST /api/anomaly-detect
 * 检测市场异象
 * 
 * Body:
 * {
 *   symbol: string,
 *   anomalyTypes?: ('calendar' | 'reversal' | 'volume')[],  // 要检测的异象类型
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { symbol, anomalyTypes } = body

    if (!symbol) {
      return NextResponse.json(
        { error: 'Symbol is required' },
        { status: 400 }
      )
    }

    // 获取历史数据
    const priceData = await fetchHistoricalData(symbol)

    if (!priceData || priceData.length < 252) {
      return NextResponse.json(
        { error: 'Insufficient historical data (need at least 1 year)' },
        { status: 400 }
      )
    }

    let anomalies = []

    if (!anomalyTypes || anomalyTypes.length === 0) {
      // 扫描所有异象
      anomalies = AnomalyDetector.scanAllAnomalies(priceData)
    } else {
      // 根据指定类型检测
      if (anomalyTypes.includes('calendar')) {
        anomalies.push(...AnomalyDetector.detectCalendarEffects(priceData))
      }
      
      if (anomalyTypes.includes('reversal')) {
        const reversal5d = AnomalyDetector.detectReversalEffect(priceData, 5, 5)
        if (reversal5d) anomalies.push(reversal5d)
        
        const reversal20d = AnomalyDetector.detectReversalEffect(priceData, 20, 20)
        if (reversal20d) anomalies.push(reversal20d)
      }
      
      if (anomalyTypes.includes('volume')) {
        const volumeAnomaly = AnomalyDetector.detectVolumeAnomaly(priceData)
        if (volumeAnomaly) anomalies.push(volumeAnomaly)
      }
    }

    // 统计分析
    const significantAnomalies = anomalies.filter(a => a.isSignificant)
    const profitableAnomalies = anomalies.filter(a => a.profitability > 0.01)

    return NextResponse.json({
      success: true,
      symbol,
      detectionDate: new Date().toISOString(),
      dataPeriod: {
        start: priceData[0].date,
        end: priceData[priceData.length - 1].date,
        days: priceData.length
      },
      anomalies,
      summary: {
        totalAnomaliesFound: anomalies.length,
        significantCount: significantAnomalies.length,
        profitableCount: profitableAnomalies.length,
        avgConfidence: anomalies.length > 0
          ? anomalies.reduce((sum, a) => sum + a.confidence, 0) / anomalies.length
          : 0,
        avgProfitability: anomalies.length > 0
          ? anomalies.reduce((sum, a) => sum + a.profitability, 0) / anomalies.length
          : 0
      }
    })

  } catch (error) {
    console.error('Anomaly detection error:', error)
    return NextResponse.json(
      { error: 'Failed to detect anomalies', details: String(error) },
      { status: 500 }
    )
  }
}

/**
 * 获取历史数据的辅助函数
 */
async function fetchHistoricalData(symbol: string): Promise<PriceData[]> {
  try {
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
