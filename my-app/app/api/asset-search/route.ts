import { NextRequest, NextResponse } from 'next/server'
import { searchAssets, getPopularAssets, AssetInfo } from '@/lib/asset-database'

/**
 * 调用东方财富搜索接口，支持A股代码/中文名称/拼音搜索
 */
async function searchEastmoney(query: string, limit = 10): Promise<AssetInfo[]> {
  try {
    // 东方财富 suggest API（公开 token）
    const url = `https://searchapi.eastmoney.com/api/suggest/get?input=${encodeURIComponent(query)}&type=14&token=D43BF722C8E33BDC906FB84D85E326E8&count=${limit}`

    const resp = await fetch(url, {
      headers: {
        'Referer': 'https://www.eastmoney.com/',
        'User-Agent': 'Mozilla/5.0',
      },
    })
    const json = await resp.json()
    const items: any[] = json?.QuotationCodeTable?.Data ?? []

    return items.slice(0, limit).map((item: any) => {
      // QuoteID: "0.300308" (SZ=0) or "1.600036" (SH=1)
      const [mktNum, code] = (item.QuoteID ?? '').split('.')
      const mktSuffix = mktNum === '1' ? 'SH' : 'SZ'
      const symbol = code ? `${code}.${mktSuffix}` : item.Code

      let type: AssetInfo['type'] = 'stock'
      const classify: string = item.Classify ?? ''
      const name: string = item.Name ?? ''
      if (classify === 'FundType' || name.includes('ETF') || name.includes('基金')) type = 'etf'
      else if (name.includes('债')) type = 'bond'
      else if (classify === 'Index' || name.includes('指数')) type = 'index'

      return {
        symbol,
        name,
        nameEn: item.PinYin ?? code ?? symbol,
        type,
        market: 'CN' as const,
        category: item.SecurityTypeName ?? (type === 'etf' ? 'A股ETF' : 'A股'),
        tags: [item.Code ?? '', name, item.PinYin ?? ''],
      }
    }).filter(a => a.symbol)
  } catch (e) {
    console.error('[eastmoney search]', e)
    return []
  }
}

/**
 * GET /api/asset-search
 * 搜索股票和基金，优先本地数据库，A股代码/中文自动扩展东方财富搜索
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const query = searchParams.get('q')
    const limit = parseInt(searchParams.get('limit') || '10')
    const category = searchParams.get('category')
    const type = searchParams.get('type')

    let results: AssetInfo[]

    if (!query || query.trim().length === 0) {
      results = getPopularAssets(limit)
    } else {
      // Local DB search
      results = searchAssets(query, limit)

    // If fewer than 3 local results OR query looks like A-share or HK (digits / Chinese chars)
      const looksLikeCN = /^[\u4e00-\u9fa5]/.test(query) || /^\d{6}$/.test(query.trim())
      const looksLikeHK = /^\d{1,5}(\.HK)?$/i.test(query.trim())
      if (results.length < 3 || looksLikeCN || looksLikeHK) {
        const emResults = await searchEastmoney(query.trim(), limit)
        // Merge: deduplicate by symbol
        const seen = new Set(results.map(r => r.symbol))
        for (const r of emResults) {
          if (!seen.has(r.symbol)) {
            results.push(r)
            seen.add(r.symbol)
          }
        }
      }
    }

    if (category) results = results.filter(a => a.category === category)
    if (type) results = results.filter(a => a.type === type)
    results = results.slice(0, limit)

    return NextResponse.json({ success: true, query: query || '', count: results.length, results })
  } catch (error) {
    console.error('Asset search error:', error)
    return NextResponse.json(
      { success: false, error: '搜索失败', details: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const { getAllCategories, getAllTags } = await import('@/lib/asset-database')
    return NextResponse.json({
      success: true,
      categories: getAllCategories(),
      tags: getAllTags(),
      types: ['stock', 'etf', 'index', 'bond', 'commodity'],
    })
  } catch (error) {
    return NextResponse.json({ success: false, error: '获取筛选选项失败' }, { status: 500 })
  }
}
