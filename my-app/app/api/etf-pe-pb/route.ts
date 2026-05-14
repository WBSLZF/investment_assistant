import { NextRequest, NextResponse } from 'next/server'

/**
 * GET /api/etf-pe-pb?code=510300&years=10
 *
 * Fetches historical PE / PB data for A-share ETFs / indices from Eastmoney.
 * The data comes from the "F10" valuation history endpoint.
 *
 * Supported index codes (mapped from ETF code):
 *   510300 → 000300 (CSI 300)
 *   510500 → 000905 (CSI 500)
 *   510050 → 000016 (SSE 50)
 *   159915 → 399006 (ChiNext)
 *   159919 → 000300 (CSI 300 SZ)
 *   512880 → 399975 (CSI Securities)
 *   512690 → 399997 (CSI Liquor)
 *   etc.
 *
 * Falls back to fetching index valuation from CSINDEX (China Securities Index Co.).
 */

interface ValuationItem {
  date: string    // YYYY-MM-DD
  pe: number | null
  pb: number | null
}

interface ValuationResult {
  code: string
  indexCode: string
  indexName: string
  data: ValuationItem[]
  current: {
    pe: number | null
    pb: number | null
    pePercentile: number | null
    pbPercentile: number | null
    peMin: number | null
    peMax: number | null
    pbMin: number | null
    pbMax: number | null
    peMean: number | null
    pbMean: number | null
    peMedian: number | null
    pbMedian: number | null
  }
}

// ETF code → underlying index code mapping
const ETF_TO_INDEX: Record<string, string> = {
  '510300': '000300',  // 沪深300 ETF → 沪深300指数
  '510310': '000300',
  '159919': '000300',
  '510500': '000905',  // 中证500 ETF → 中证500
  '159922': '000905',
  '510050': '000016',  // 上证50 ETF → 上证50
  '159915': '399006',  // 创业板 ETF → 创业板指
  '159952': '399006',
  '159901': '399001',  // 深100 ETF → 深证成指
  '512880': '399975',  // 证券 ETF → 中证全指证券
  '512690': '399997',  // 酒 ETF → 中证白酒
  '512170': '399913',  // 医疗 ETF → 中证医疗
  '515050': '000015',  // 红利 ETF → 上证红利
  '510880': '000015',
  '588000': '000688',  // 科创板 ETF → 科创50
  '588080': '000688',
  '159967': '399967',  // 军工 ETF → 中证军工
  '516160': '931151',  // 新能源车 ETF
  '515700': '931079',  // 新能源 ETF
  '159928': '000932',  // 消费 ETF → 中证消费
  '512660': '000993',  // 军工 ETF (SH)
  '512980': '399986',  // 传媒 ETF
  '512760': '931127',  // 半导体 ETF
  '515030': '931643',  // 新能源 ETF2
}

const CACHE = new Map<string, { result: ValuationResult; ts: number }>()
const CACHE_TTL = 30 * 60 * 1000 // 30 min

function percentile(sortedArr: number[], value: number): number {
  const below = sortedArr.filter(v => v < value).length
  return parseFloat(((below / sortedArr.length) * 100).toFixed(1))
}

function median(sortedArr: number[]): number {
  const mid = Math.floor(sortedArr.length / 2)
  return sortedArr.length % 2 !== 0
    ? sortedArr[mid]
    : (sortedArr[mid - 1] + sortedArr[mid]) / 2
}

/**
 * Fetch PE/PB from Eastmoney index F10 valuation history API.
 * Returns array of { date, pe, pb }.
 */
async function fetchFromEastmoney(indexCode: string, years: number): Promise<ValuationItem[]> {
  const endDate = new Date()
  const startDate = new Date()
  startDate.setFullYear(startDate.getFullYear() - years)

  const fmt = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, '')
  const startStr = fmt(startDate)
  const endStr = fmt(endDate)

  // Eastmoney index valuation history API
  // secid: 1.000300 for SH index, 0.399006 for SZ index
  const isShIndex = indexCode.startsWith('000') || indexCode.startsWith('0006') || indexCode.startsWith('000688')
  const market = isShIndex ? '1' : '0'
  const secid = `${market}.${indexCode}`

  const url = new URL('https://push2his.eastmoney.com/api/qt/stock/fflow/dayk/get')
  // Actually use the valuation endpoint
  const valUrl = `https://push2his.eastmoney.com/api/qt/ulist.np/get?fltt=2&invt=2&fields=f2,f3,f12&secids=${secid}&ut=fa5fd1943c7b386f172d6893dbfba10b`

  // Use the correct PE/PB history endpoint from Eastmoney
  const peUrl = new URL('https://datacenter.eastmoney.com/securities/api/data/get')
  peUrl.searchParams.set('type', 'RPT_VALUEANALYSIS_VALUATION_HIST')
  peUrl.searchParams.set('sty', 'ALL')
  peUrl.searchParams.set('filter', `(SECUCODE="${indexCode}.${market === '1' ? 'SH' : 'SZ'}")(REPORT_DATE>='${startDate.toISOString().slice(0, 10)}')(REPORT_DATE<='${endDate.toISOString().slice(0, 10)}')`)
  peUrl.searchParams.set('p', '1')
  peUrl.searchParams.set('ps', '3000')
  peUrl.searchParams.set('sr', '-1')
  peUrl.searchParams.set('st', 'REPORT_DATE')
  peUrl.searchParams.set('source', 'DataCenter')
  peUrl.searchParams.set('client', 'WEB')

  void url
  void valUrl

  const resp = await fetch(peUrl.toString(), {
    headers: {
      'Referer': 'https://datacenter.eastmoney.com/',
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    },
    signal: AbortSignal.timeout(8000),
  })

  if (!resp.ok) throw new Error(`Eastmoney API error: ${resp.status}`)

  const json = await resp.json()
  const rows = json?.result?.data

  if (!rows || !Array.isArray(rows) || rows.length === 0) {
    throw new Error('Eastmoney returned no valuation data')
  }

  return rows
    .map((row: any) => ({
      date: row.REPORT_DATE?.slice(0, 10) ?? '',
      pe: row.PE9 != null ? parseFloat(row.PE9) : (row.PE != null ? parseFloat(row.PE) : null),
      pb: row.PB != null ? parseFloat(row.PB) : null,
    }))
    .filter((item: ValuationItem) => item.date && (item.pe !== null || item.pb !== null))
    .sort((a: ValuationItem, b: ValuationItem) => a.date.localeCompare(b.date))
}

/**
 * Alternative: fetch from CSINDEX (China Securities Index) for standard indices.
 * Returns PE/PB history.
 */
async function fetchFromCSINDEX(indexCode: string, years: number): Promise<ValuationItem[]> {
  const endDate = new Date()
  const startDate = new Date()
  startDate.setFullYear(startDate.getFullYear() - years)

  const fmt = (d: Date) => {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}${m}${day}`
  }

  const url = `https://www.csindex.com.cn/csindex-home/perf/index-valuation/queryValuationPlotData?indexCode=${indexCode}&startDate=${fmt(startDate)}&endDate=${fmt(endDate)}`

  const resp = await fetch(url, {
    headers: {
      'Referer': 'https://www.csindex.com.cn/',
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      'Accept': 'application/json',
    },
    signal: AbortSignal.timeout(8000),
  })

  if (!resp.ok) throw new Error(`CSINDEX API error: ${resp.status}`)

  const json = await resp.json()

  // CSINDEX returns: { pe: [{date, value}], pb: [{date, value}] }
  const peArr: { date: string; value: number }[] = json?.pe ?? []
  const pbArr: { date: string; value: number }[] = json?.pb ?? []

  const pbMap = new Map(pbArr.map((item) => [item.date, item.value]))

  return peArr
    .map((item) => ({
      date: item.date.length === 8
        ? `${item.date.slice(0, 4)}-${item.date.slice(4, 6)}-${item.date.slice(6, 8)}`
        : item.date,
      pe: item.value != null ? parseFloat(String(item.value)) : null,
      pb: pbMap.has(item.date) ? parseFloat(String(pbMap.get(item.date))) : null,
    }))
    .filter((item) => item.date && (item.pe !== null || item.pb !== null))
    .sort((a, b) => a.date.localeCompare(b.date))
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const code = searchParams.get('code')?.trim()
    const years = Math.min(20, Math.max(1, parseInt(searchParams.get('years') || '10')))

    if (!code) {
      return NextResponse.json({ success: false, error: '请提供 ETF 或指数代码' }, { status: 400 })
    }

    const cacheKey = `${code}-${years}`
    const cached = CACHE.get(cacheKey)
    if (cached && Date.now() - cached.ts < CACHE_TTL) {
      return NextResponse.json({ success: true, ...cached.result })
    }

    // Map ETF code to index code
    const indexCode = ETF_TO_INDEX[code] ?? code
    let indexName = ''
    let data: ValuationItem[] = []

    // Try CSINDEX first (more reliable for standard indices)
    let source = 'csindex'
    try {
      data = await fetchFromCSINDEX(indexCode, years)
      if (data.length === 0) throw new Error('No data from CSINDEX')
    } catch {
      // Fallback to Eastmoney
      source = 'eastmoney'
      try {
        data = await fetchFromEastmoney(indexCode, years)
      } catch (e2) {
        console.error('[etf-pe-pb] both sources failed', e2)
        return NextResponse.json({
          success: false,
          error: `暂不支持该ETF/指数的PE/PB历史数据（代码: ${code}，指数: ${indexCode}）。支持的指数包括沪深300(510300)、中证500(510500)、上证50(510050)等主流宽基ETF。`,
        }, { status: 404 })
      }
    }

    void source

    if (data.length === 0) {
      return NextResponse.json({
        success: false,
        error: `未找到 ${code} 对应的PE/PB历史数据`,
      }, { status: 404 })
    }

    // Compute percentiles
    const peValues = data.map(d => d.pe).filter((v): v is number => v !== null && !isNaN(v) && v > 0 && v < 500)
    const pbValues = data.map(d => d.pb).filter((v): v is number => v !== null && !isNaN(v) && v > 0 && v < 100)

    const lastItem = data[data.length - 1]
    const currentPE = lastItem?.pe
    const currentPB = lastItem?.pb

    const sortedPE = [...peValues].sort((a, b) => a - b)
    const sortedPB = [...pbValues].sort((a, b) => a - b)

    const peMin = sortedPE[0] ?? null
    const peMax = sortedPE[sortedPE.length - 1] ?? null
    const pbMin = sortedPB[0] ?? null
    const pbMax = sortedPB[sortedPB.length - 1] ?? null
    const peMean = peValues.length > 0 ? parseFloat((peValues.reduce((a, b) => a + b, 0) / peValues.length).toFixed(2)) : null
    const pbMean = pbValues.length > 0 ? parseFloat((pbValues.reduce((a, b) => a + b, 0) / pbValues.length).toFixed(2)) : null
    const peMedian = sortedPE.length > 0 ? parseFloat(median(sortedPE).toFixed(2)) : null
    const pbMedian = sortedPB.length > 0 ? parseFloat(median(sortedPB).toFixed(2)) : null

    const pePercentile = currentPE != null && sortedPE.length > 0 ? percentile(sortedPE, currentPE) : null
    const pbPercentile = currentPB != null && sortedPB.length > 0 ? percentile(sortedPB, currentPB) : null

    // Index name mapping
    const INDEX_NAMES: Record<string, string> = {
      '000300': '沪深300',
      '000905': '中证500',
      '000016': '上证50',
      '399006': '创业板指',
      '399001': '深证成指',
      '399975': '中证全指证券',
      '399997': '中证白酒',
      '399913': '中证医疗',
      '000015': '上证红利',
      '000688': '科创50',
      '399967': '中证军工',
      '000932': '中证消费',
      '399986': '中证传媒',
      '931127': '中证半导体',
    }
    indexName = INDEX_NAMES[indexCode] ?? indexCode

    const result: ValuationResult = {
      code,
      indexCode,
      indexName,
      data,
      current: {
        pe: currentPE ?? null,
        pb: currentPB ?? null,
        pePercentile,
        pbPercentile,
        peMin,
        peMax,
        pbMin,
        pbMax,
        peMean,
        pbMean,
        peMedian,
        pbMedian,
      },
    }

    CACHE.set(cacheKey, { result, ts: Date.now() })

    return NextResponse.json({ success: true, ...result })
  } catch (error) {
    console.error('[etf-pe-pb]', error)
    return NextResponse.json({
      success: false,
      error: '获取PE/PB数据失败',
      details: error instanceof Error ? error.message : '未知错误',
    }, { status: 500 })
  }
}
