import { NextRequest, NextResponse } from 'next/server'
import { 
  getAllCNFunds, 
  searchCNFunds, 
  getCNFundDetail,
  getCNFundHistory,
  getPopularCNFunds,
  getFundTypes,
  CNFundInfo
} from '@/lib/cn-fund-api'

// 缓存基金列表（避免频繁请求）
let fundCache: CNFundInfo[] | null = null
let cacheTime: number = 0
const CACHE_DURATION = 5 * 60 * 1000 // 5分钟缓存

/**
 * GET /api/cn-fund-search
 * 搜索中国公募基金
 * 
 * Query params:
 * - q: 搜索关键词（基金代码、名称、拼音）
 * - limit: 返回结果数量（默认20）
 * - type: 按类型筛选（可选）
 * - popular: 是否只返回热门基金（true/false）
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const query = searchParams.get('q')
    const limit = parseInt(searchParams.get('limit') || '20')
    const type = searchParams.get('type')
    const popularOnly = searchParams.get('popular') === 'true'

    let funds: CNFundInfo[]

    if (popularOnly) {
      // 返回热门基金
      funds = getPopularCNFunds()
    } else {
      // 获取全部基金列表（带缓存）
      const now = Date.now()
      if (!fundCache || now - cacheTime > CACHE_DURATION) {
        console.log('[CN Fund API] Fetching fresh fund list...')
        fundCache = await getAllCNFunds()
        cacheTime = now
      }
      funds = fundCache
    }

    // 执行搜索
    let results: CNFundInfo[]
    if (!query || query.trim().length === 0) {
      results = funds.slice(0, limit)
    } else {
      results = searchCNFunds(funds, query, limit)
    }

    // 按类型筛选
    if (type) {
      results = results.filter(fund => fund.type === type)
    }

    return NextResponse.json({
      success: true,
      query: query || '',
      count: results.length,
      total: funds.length,
      results
    })

  } catch (error) {
    console.error('CN fund search error:', error)
    return NextResponse.json(
      { 
        success: false,
        error: '搜索基金失败',
        details: error instanceof Error ? error.message : '未知错误'
      },
      { status: 500 }
    )
  }
}

/**
 * POST /api/cn-fund-search
 * 获取基金详情或历史数据
 * 
 * Body:
 * {
 *   action: 'detail' | 'history',
 *   code: string,      // 基金代码
 *   pageSize?: number  // 历史数据条数（默认100）
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action, code, pageSize = 100 } = body

    if (!code) {
      return NextResponse.json(
        { success: false, error: '基金代码不能为空' },
        { status: 400 }
      )
    }

    if (action === 'detail') {
      // 获取基金详情
      const detail = await getCNFundDetail(code)
      
      if (!detail) {
        return NextResponse.json(
          { success: false, error: '未找到该基金' },
          { status: 404 }
        )
      }

      return NextResponse.json({
        success: true,
        data: detail
      })
    }
    
    else if (action === 'history') {
      // 获取历史净值
      const history = await getCNFundHistory(code, pageSize)
      
      return NextResponse.json({
        success: true,
        code,
        count: history.length,
        data: history
      })
    }

    else if (action === 'realtime') {
      // 获取天天基金实时估算净值
      // 接口：https://fundgz.1234567.com.cn/js/{code}.js
      // 返回 JSONP，内含 gsz（估算净值）、gszzl（估算涨跌幅）、gztime（估算时间）
      try {
        const resp = await fetch(
          `https://fundgz.1234567.com.cn/js/${code}.js?rt=${Date.now()}`,
          {
            headers: {
              'Referer': 'https://fund.eastmoney.com/',
              'User-Agent': 'Mozilla/5.0',
            },
          }
        )
        const text = await resp.text()
        // JSONP 格式: jsonpgz({"fundcode":"024239","name":"...","jzrq":"...","dwjz":"3.1575","gsz":"3.21","gszzl":"1.65","gztime":"2026-05-11 15:00"});
        const match = text.match(/jsonpgz\((\{.*?\})\)/)
        if (!match) {
          return NextResponse.json({ success: false, error: '无实时估算数据（可能是非交易时间或数据源无此基金）' })
        }
        const raw = JSON.parse(match[1])
        return NextResponse.json({
          success: true,
          data: {
            code: raw.fundcode,
            name: raw.name,
            lastNetValue: parseFloat(raw.dwjz),      // 上一个官方净值
            lastNetDate: raw.jzrq,                    // 官方净值日期
            estimatedValue: parseFloat(raw.gsz),      // 实时估算净值
            estimatedChange: parseFloat(raw.gszzl),   // 估算涨跌幅 %
            estimatedTime: raw.gztime,                // 估算时间
          }
        })
      } catch {
        return NextResponse.json({ success: false, error: '获取实时估算失败' })
      }
    }
    
    else {
      return NextResponse.json(
        { success: false, error: '无效的操作类型' },
        { status: 400 }
      )
    }

  } catch (error) {
    console.error('CN fund detail error:', error)
    return NextResponse.json(
      { 
        success: false,
        error: '获取基金数据失败',
        details: error instanceof Error ? error.message : '未知错误'
      },
      { status: 500 }
    )
  }
}

/**
 * 获取基金类型列表
 * GET /api/cn-fund-search/types
 */
export async function OPTIONS(request: NextRequest) {
  return NextResponse.json({
    success: true,
    types: getFundTypes()
  })
}
