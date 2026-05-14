import { NextRequest, NextResponse } from 'next/server'

/**
 * GET /api/etf-hist?code=510300&period=daily&startDate=20230101&endDate=20251231
 *
 * Returns real OHLCV data for A-share ETFs via Eastmoney public API.
 * period: daily | weekly
 * secid prefix: 1 = SH, 0 = SZ  (auto-detected by code prefix)
 */

const CACHE = new Map<string, { data: OHLCVItem[]; ts: number }>()
const CACHE_TTL = 10 * 60 * 1000 // 10 min

export interface OHLCVItem {
  time: string   // YYYY-MM-DD
  open: number
  high: number
  low: number
  close: number
  volume: number  // 手
  amount: number  // 元
}

function getSecid(code: string): string {
  // SH: 51xxxx, 58xxxx, 50xxxx, 56xxxx, 159xxx(SZ)
  if (/^(51|58|50|56|60|11|13)/.test(code)) return `1.${code}`
  return `0.${code}`
}

function parsePeriod(period: string): number {
  if (period === 'weekly') return 102
  return 101 // daily
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const code = searchParams.get('code')?.trim()
    const period = searchParams.get('period') || 'daily'
    const startDate = searchParams.get('startDate') || '20200101'
    const endDate = searchParams.get('endDate') || new Date().toISOString().slice(0, 10).replace(/-/g, '')

    if (!code) {
      return NextResponse.json({ success: false, error: '请提供 ETF 代码' }, { status: 400 })
    }

    const cacheKey = `${code}-${period}-${startDate}-${endDate}`
    const cached = CACHE.get(cacheKey)
    if (cached && Date.now() - cached.ts < CACHE_TTL) {
      return NextResponse.json({ success: true, code, count: cached.data.length, data: cached.data })
    }

    const secid = getSecid(code)
    const klt = parsePeriod(period)

    // Eastmoney kline API (public, no auth required)
    const url = new URL('https://push2his.eastmoney.com/api/qt/stock/kline/get')
    url.searchParams.set('secid', secid)
    url.searchParams.set('fields1', 'f1,f2,f3,f4,f5,f6')
    url.searchParams.set('fields2', 'f51,f52,f53,f54,f55,f56,f57,f58')
    url.searchParams.set('klt', String(klt))
    url.searchParams.set('fqt', '1')   // 前复权
    url.searchParams.set('beg', startDate)
    url.searchParams.set('end', endDate)
    url.searchParams.set('ut', 'fa5fd1943c7b386f172d6893dbfba10b')

    const resp = await fetch(url.toString(), {
      headers: {
        'Referer': 'https://finance.eastmoney.com/',
        'User-Agent': 'Mozilla/5.0',
      },
      next: { revalidate: 600 },
    })

    if (!resp.ok) {
      throw new Error(`上游请求失败: ${resp.status}`)
    }

    const json = await resp.json()
    const klines: string[] | null = json?.data?.klines

    if (!klines || klines.length === 0) {
      return NextResponse.json({
        success: false,
        error: `未找到 ETF ${code} 的行情数据，请确认代码正确（如 510300、159941）`,
      }, { status: 404 })
    }

    const data: OHLCVItem[] = klines.map((line: string) => {
      // f51,f52,f53,f54,f55,f56,f57,f58
      // date,open,close,high,low,volume,amount,amplitude
      const [date, open, close, high, low, volume, amount] = line.split(',')
      return {
        time: date,
        open: parseFloat(open),
        high: parseFloat(high),
        low: parseFloat(low),
        close: parseFloat(close),
        volume: parseFloat(volume),
        amount: parseFloat(amount),
      }
    })

    CACHE.set(cacheKey, { data, ts: Date.now() })

    return NextResponse.json({ success: true, code, count: data.length, data })
  } catch (error) {
    console.error('[etf-hist]', error)
    return NextResponse.json({
      success: false,
      error: '获取ETF行情失败',
      details: error instanceof Error ? error.message : '未知错误',
    }, { status: 500 })
  }
}
