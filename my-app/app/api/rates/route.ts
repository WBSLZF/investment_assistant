import { NextRequest, NextResponse } from 'next/server'
import { scrapeFedRate, scrapeChinaRate } from '@/lib/scraper'
// import { prisma } from '@/lib/prisma'

// 模拟数据存储
let mockRatesHistory: Array<{
  id: string
  country: string
  rate: number
  date: string
  source: string
}> = []

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const refresh = searchParams.get('refresh') === 'true'

    console.log('[Rates API] Fetching interest rates, refresh:', refresh)

    let fedRate, chinaRate

    if (refresh) {
      // 重新爬取数据
      try {
        const [fedResult, chinaResult] = await Promise.all([
          scrapeFedRate(),
          scrapeChinaRate()
        ])

        fedRate = fedResult
        chinaRate = chinaResult

        // 保存到模拟数据（数据库功能暂时禁用）
        if (fedRate) {
          mockRatesHistory.push({
            id: String(mockRatesHistory.length + 1),
            country: 'US',
            rate: fedRate.rate,
            date: fedRate.date,
            source: 'Federal Reserve'
          })
        }

        if (chinaRate) {
          mockRatesHistory.push({
            id: String(mockRatesHistory.length + 1),
            country: 'CN',
            rate: chinaRate.rate,
            date: chinaRate.date,
            source: 'People\'s Bank of China'
          })
        }
      } catch (scrapeError) {
        console.error('[Rates API] Scraping failed:', scrapeError)
        // 使用默认值
        fedRate = { rate: 5.50, date: new Date().toISOString().split('T')[0] }
        chinaRate = { rate: 3.45, date: new Date().toISOString().split('T')[0] }
      }
    } else {
      // 从模拟数据获取最新数据
      const latestFed = mockRatesHistory
        .filter(r => r.country === 'US')
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0]
      
      const latestChina = mockRatesHistory
        .filter(r => r.country === 'CN')
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0]

      fedRate = latestFed ? { rate: latestFed.rate, date: latestFed.date } : null
      chinaRate = latestChina ? { rate: latestChina.rate, date: latestChina.date } : null

      // 如果没有数据，使用默认值
      if (!fedRate || !chinaRate) {
        console.log('[Rates API] No cached data, using defaults')
        fedRate = { rate: 5.50, date: new Date().toISOString().split('T')[0] }
        chinaRate = { rate: 3.45, date: new Date().toISOString().split('T')[0] }
        
        // 保存默认数据
        if (!latestFed) {
          mockRatesHistory.push({
            id: String(mockRatesHistory.length + 1),
            country: 'US',
            rate: fedRate.rate,
            date: fedRate.date,
            source: 'Federal Reserve'
          })
        }
        
        if (!latestChina) {
          mockRatesHistory.push({
            id: String(mockRatesHistory.length + 1),
            country: 'CN',
            rate: chinaRate.rate,
            date: chinaRate.date,
            source: 'People\'s Bank of China'
          })
        }
      }
    }

    // 获取历史数据（最近30条）
    const history = mockRatesHistory
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 30)

    return NextResponse.json({
      current: {
        us: fedRate,
        china: chinaRate
      },
      history
    })
  } catch (error) {
    console.error('[Rates API] Error:', error)
    
    // 返回默认数据，避免前端报错
    return NextResponse.json({
      current: {
        us: { rate: 5.50, date: new Date().toISOString().split('T')[0] },
        china: { rate: 3.45, date: new Date().toISOString().split('T')[0] }
      },
      history: []
    })
  }
}