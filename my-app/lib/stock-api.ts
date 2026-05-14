import axios from 'axios'
import { getCNFundHistory } from './cn-fund-api'

// 使用Yahoo Finance API获取股票数据
// 注意:实际生产环境建议使用付费API如Alpha Vantage、Tushare等

export interface StockPrice {
  date: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface StockDataResult {
  data: StockPrice[]
  isMockData: boolean
  dataSource: string
}

/**
 * 判断是否为中国基金代码（纯6位数字，无后缀）
 */
function isCNFundCode(symbol: string): boolean {
  return /^\d{6}$/.test(symbol)
}

/**
 * 判断是否为A股代码（带 .SH / .SZ / .SHE / .SS 后缀，或常见A股代码开头）
 * 东方财富搜索返回的格式: 300308.SZ / 600036.SH
 */
function isAShareCode(symbol: string): boolean {
  return /^\d{6}\.(SH|SZ|SHE|SS)$/i.test(symbol)
}

/**
 * 判断是否为港股代码（数字.HK 格式，如 1024.HK / 0700.HK）
 */
function isHKStockCode(symbol: string): boolean {
  return /^\d{1,5}\.HK$/i.test(symbol)
}

/**
 * 港股 Yahoo Finance 代码格式化：1024.HK -> 1024.HK（Yahoo 直接支持）
 * 但需确保代码不带前导零问题（Yahoo 通常不需要前导零）
 */
function toYahooHKSymbol(symbol: string): string {
  // Yahoo Finance 港股格式：1024.HK（不需要前导零）
  const code = symbol.split('.')[0]
  return `${parseInt(code, 10)}.HK`
}

/**
 * 将 300308.SZ / 600036.SH 转换为东方财富 secid 格式
 * SH -> 1.xxxxxx, SZ -> 0.xxxxxx
 */
function toEastmoneySecid(symbol: string): string {
  const [code, mkt] = symbol.split('.')
  const mktUpper = mkt?.toUpperCase()
  const prefix = mktUpper === 'SH' || mktUpper === 'SS' ? '1' : '0'
  return `${prefix}.${code}`
}

/**
 * 获取A股历史行情（东方财富，免费，无需key）
 */
async function fetchAShareData(symbol: string, startDate: string, endDate: string): Promise<StockDataResult> {
  try {
    const secid = toEastmoneySecid(symbol)
    const beg = startDate.replace(/-/g, '')
    const end = endDate.replace(/-/g, '')
    const url = new URL('https://push2his.eastmoney.com/api/qt/stock/kline/get')
    url.searchParams.set('secid', secid)
    url.searchParams.set('fields1', 'f1,f2,f3,f4,f5,f6')
    url.searchParams.set('fields2', 'f51,f52,f53,f54,f55,f56')
    url.searchParams.set('klt', '101') // daily
    url.searchParams.set('fqt', '1')   // 前复权
    url.searchParams.set('beg', beg)
    url.searchParams.set('end', end)

    const resp = await fetch(url.toString(), {
      headers: { 'Referer': 'https://finance.eastmoney.com/', 'User-Agent': 'Mozilla/5.0' },
    })
    const json = await resp.json()
    const klines: string[] | null = json?.data?.klines
    if (!klines || klines.length === 0) {
      console.log('[AShare] No kline data for', symbol)
      return { data: generateMockData(startDate, endDate), isMockData: true, dataSource: 'Mock (A股无数据)' }
    }
    const data: StockPrice[] = klines.map((line: string) => {
      // f51=date,f52=open,f53=close,f54=high,f55=low,f56=volume
      const [date, open, close, high, low, volume] = line.split(',')
      return {
        date,
        open: parseFloat(open),
        high: parseFloat(high),
        low: parseFloat(low),
        close: parseFloat(close),
        volume: parseFloat(volume),
      }
    })
    return { data, isMockData: false, dataSource: `东方财富 A股 (${symbol})` }
  } catch (e) {
    console.error('[AShare] error', e)
    return { data: generateMockData(startDate, endDate), isMockData: true, dataSource: 'Mock (A股接口异常)' }
  }
}

export async function fetchStockData(symbol: string, startDate: string, endDate: string): Promise<StockDataResult> {
  // A股（带市场后缀）
  if (isAShareCode(symbol)) {
    return fetchAShareData(symbol, startDate, endDate)
  }

  // 港股（数字.HK 格式）
  if (isHKStockCode(symbol)) {
    const yahooSymbol = toYahooHKSymbol(symbol)
    console.log('[HK Stock] Routing to Yahoo Finance:', yahooSymbol)
    return fetchYahooFinanceData(yahooSymbol, startDate, endDate)
  }

  // 中国基金（纯6位数字）
  if (isCNFundCode(symbol)) {
    return fetchCNFundData(symbol, startDate, endDate)
  }
  
  // 美股/其他：Yahoo Finance
  return fetchYahooFinanceData(symbol, startDate, endDate)
}

/**
 * 获取中国基金历史数据
 */
async function fetchCNFundData(fundCode: string, startDate: string, endDate: string): Promise<StockDataResult> {
  try {
    console.log('[CN Fund API] Fetching fund data:', { fundCode, startDate, endDate })
    
    // 获取基金历史净值（最多500条）
    const history = await getCNFundHistory(fundCode, 500)
    
    if (history.length === 0) {
      console.log('[CN Fund API] No history data, using mock data')
      return {
        data: generateMockFundData(startDate, endDate),
        isMockData: true,
        dataSource: 'Mock Data (CN Fund API unavailable)'
      }
    }
    
    console.log('[CN Fund API] Got', history.length, 'history records')
    
    // 过滤日期范围
    const start = new Date(startDate)
    const end = new Date(endDate)
    
    const filteredData = history.filter(item => {
      const itemDate = new Date(item.date)
      return itemDate >= start && itemDate <= end
    })
    
    console.log('[CN Fund API] Filtered to', filteredData.length, 'records in date range')
    
    // 转换为StockPrice格式
    // 基金使用净值作为价格，没有开高低收，所以都使用净值
    const stockData: StockPrice[] = filteredData.map(item => ({
      date: item.date,
      open: item.netValue,
      high: item.netValue * 1.002, // 模拟轻微波动
      low: item.netValue * 0.998,
      close: item.netValue,
      volume: 1000000 // 基金没有成交量数据，使用固定值
    }))
    
    // 按日期排序（从旧到新）
    stockData.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    
    console.log('[CN Fund API] Converted to', stockData.length, 'stock data points')
    
    if (stockData.length === 0) {
      return {
        data: generateMockFundData(startDate, endDate),
        isMockData: true,
        dataSource: 'Mock Data (No valid data in date range)'
      }
    }
    
    return {
      data: stockData,
      isMockData: false,
      dataSource: `CN Fund API (${fundCode})`
    }
  } catch (error) {
    console.error('[CN Fund API] Error fetching fund data:', error)
    return {
      data: generateMockFundData(startDate, endDate),
      isMockData: true,
      dataSource: 'Mock Data (CN Fund API error)'
    }
  }
}

/**
 * 使用Yahoo Finance获取美股数据
 */
async function fetchYahooFinanceData(symbol: string, startDate: string, endDate: string): Promise<StockDataResult> {
  try {
    console.log('[Stock API] Fetching data from Yahoo Finance:', { symbol, startDate, endDate })
    
    // 这里使用一个免费的API示例
    // 实际使用时，建议替换为更稳定的付费API
    const period1 = Math.floor(new Date(startDate).getTime() / 1000)
    const period2 = Math.floor(new Date(endDate).getTime() / 1000)
    
    console.log('[Stock API] Periods:', { period1, period2 })
    
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}`
    const params = new URLSearchParams({
      period1: period1.toString(),
      period2: period2.toString(),
      interval: '1d',
    })
    
    console.log('[Stock API] Request URL:', url + '?' + params.toString())
    
    const response = await axios.get(url, {
      params: {
        period1,
        period2,
        interval: '1d',
      },
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      timeout: 10000 // 10秒超时
    })

    console.log('[Stock API] Yahoo Finance response status:', response.status)

    if (!response.data || !response.data.chart) {
      console.error('[Stock API] Invalid response structure:', response.data)
      throw new Error('Yahoo Finance API返回了无效的数据结构')
    }

    const result = response.data.chart.result?.[0]
    if (!result) {
      console.log('[Stock API] No result in response, using mock data')
      return {
        data: generateMockData(startDate, endDate),
        isMockData: true,
        dataSource: 'Mock Data (Yahoo Finance no result)'
      }
    }

    const { timestamp, indicators } = result
    const quote = indicators.quote[0]

    if (!timestamp || !quote) {
      console.log('[Stock API] Missing timestamp or quote data, using mock data')
      return {
        data: generateMockData(startDate, endDate),
        isMockData: true,
        dataSource: 'Mock Data (Yahoo Finance missing data)'
      }
    }

    const stockData = timestamp.map((time: number, index: number) => ({
      date: new Date(time * 1000).toISOString().split('T')[0],
      open: quote.open[index] ?? 0,
      high: quote.high[index] ?? 0,
      low: quote.low[index] ?? 0,
      close: quote.close[index] ?? 0,
      volume: quote.volume[index] ?? 0,
    })).filter((item: StockPrice) => item.close !== null && item.close !== 0)

    console.log('[Stock API] Parsed stock data:', stockData.length, 'records')

    if (stockData.length === 0) {
      console.log('[Stock API] No valid data after filtering, using mock data')
      return {
        data: generateMockData(startDate, endDate),
        isMockData: true,
        dataSource: 'Mock Data (Yahoo Finance no valid data)'
      }
    }

    return {
      data: stockData,
      isMockData: false,
      dataSource: `Yahoo Finance (${symbol})`
    }
  } catch (error) {
    console.error('[Stock API] Error fetching stock data:', error)
    if (axios.isAxiosError(error)) {
      console.error('[Stock API] Axios error details:', {
        message: error.message,
        code: error.code,
        response: error.response?.data
      })
    }
    // 返回模拟数据用于演示
    console.log('[Stock API] Falling back to mock data')
    return {
      data: generateMockData(startDate, endDate),
      isMockData: true,
      dataSource: 'Mock Data (Yahoo Finance error)'
    }
  }
}

// 生成模拟基金数据用于演示
function generateMockFundData(startDate: string, endDate: string): StockPrice[] {
  console.log('[CN Fund API] Generating mock fund data for:', startDate, 'to', endDate)
  
  const data: StockPrice[] = []
  const start = new Date(startDate)
  const end = new Date(endDate)
  
  if (start > end) {
    console.error('[CN Fund API] Invalid date range for mock data')
    return []
  }
  
  let netValue = 1.5 + Math.random() // 起始净值1.5左右
  let currentDate = new Date(start)
  
  // 生成每个交易日的数据
  while (currentDate <= end) {
    // 跳过周末
    const dayOfWeek = currentDate.getDay()
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      const change = (Math.random() - 0.5) * 0.03 // 每日变化-1.5%到1.5%
      netValue = Math.max(netValue + change, 0.5) // 净值不低于0.5
      
      data.push({
        date: currentDate.toISOString().split('T')[0],
        open: netValue,
        high: netValue * 1.002,
        low: netValue * 0.998,
        close: netValue,
        volume: 1000000,
      })
    }
    
    currentDate.setDate(currentDate.getDate() + 1)
  }
  
  console.log('[CN Fund API] Generated', data.length, 'mock fund data points')
  return data
}

// 生成模拟数据用于演示
function generateMockData(startDate: string, endDate: string): StockPrice[] {
  console.log('[Stock API] Generating mock data for:', startDate, 'to', endDate)
  
  const data: StockPrice[] = []
  const start = new Date(startDate)
  const end = new Date(endDate)
  
  // 确保日期正确
  if (start > end) {
    console.error('[Stock API] Invalid date range for mock data')
    return []
  }
  
  let price = 600 // 起始价格（接近QQQ当前价格）
  let currentDate = new Date(start)
  
  // 生成每个交易日的数据
  while (currentDate <= end) {
    // 跳过周末
    const dayOfWeek = currentDate.getDay()
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      const change = (Math.random() - 0.48) * 3 // 轻微向上偏移
      const volatility = Math.random() * 2
      
      price = Math.max(price + change, 400) // 价格不低于400
      
      data.push({
        date: currentDate.toISOString().split('T')[0],
        open: price - change / 2,
        high: price + volatility,
        low: price - volatility,
        close: price,
        volume: Math.floor(Math.random() * 50000000 + 10000000),
      })
    }
    
    // 移动到下一天
    currentDate.setDate(currentDate.getDate() + 1)
  }
  
  console.log('[Stock API] Generated', data.length, 'mock data points')
  return data
}

// 计算分位数
export function calculatePercentiles(data: number[]): { p30: number; p50: number; p70: number } {
  const sorted = [...data].sort((a, b) => a - b)
  const n = sorted.length

  const getPercentile = (p: number): number => {
    const index = Math.ceil((p / 100) * n) - 1
    return sorted[Math.max(0, Math.min(index, n - 1))]
  }

  return {
    p30: getPercentile(30),
    p50: getPercentile(50),
    p70: getPercentile(70),
  }
}