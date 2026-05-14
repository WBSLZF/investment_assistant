/**
 * 中国公募基金API
 * 基于天天基金网(East Money)开放接口
 * 支持支付宝/蚂蚁财富上常见的国内基金
 */

export interface CNFundInfo {
  code: string              // 基金代码，如 000001
  name: string              // 基金名称，如 华夏成长混合
  type: string              // 基金类型，如 混合型、股票型、债券型
  py: string                // 拼音缩写，用于搜索
  pyName?: string           // 拼音全称
}

export interface CNFundDetail {
  code: string
  name: string
  type: string
  netValue: number          // 最新净值
  accumValue: number        // 累计净值
  dailyGrowth: number       // 日增长率
  dailyGrowthRate: number   // 日涨跌幅
  updateDate: string        // 净值日期
}

export interface CNFundHistory {
  date: string
  netValue: number
  accumValue: number
  growthRate: number        // 日增长率
}

/**
 * 获取所有基金列表
 * 数据来源：天天基金网
 */
export async function getAllCNFunds(): Promise<CNFundInfo[]> {
  try {
    // 天天基金网基金列表API
    const response = await fetch('http://fund.eastmoney.com/js/fundcode_search.js', {
      headers: {
        'Referer': 'http://fund.eastmoney.com/',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    })
    
    if (!response.ok) {
      throw new Error('Failed to fetch fund list')
    }
    
    const text = await response.text()
    
    // 解析JSONP格式：var r = [...];
    const match = text.match(/var\s+\w+\s*=\s*(\[.*\]);/)
    if (!match) {
      throw new Error('Invalid response format')
    }
    
    const data = JSON.parse(match[1])
    
    // 转换为标准格式
    // 数据格式：[代码, 拼音缩写, 名称, 类型, 拼音全称]
    return data.map((item: any[]) => ({
      code: item[0],
      py: item[1],
      name: item[2],
      type: item[3],
      pyName: item[4]
    }))
  } catch (error) {
    console.error('Error fetching CN fund list:', error)
    // 返回模拟数据用于演示
    return getMockFundList()
  }
}

/**
 * 搜索基金
 * 支持基金代码、中文名称、拼音缩写搜索
 */
export function searchCNFunds(
  funds: CNFundInfo[],
  query: string,
  limit: number = 20
): CNFundInfo[] {
  if (!query || query.trim().length === 0) {
    return funds.slice(0, limit)
  }

  const normalizedQuery = query.toLowerCase().trim()
  
  const scoredFunds = funds.map(fund => {
    let score = 0
    const code = fund.code.toLowerCase()
    const name = fund.name.toLowerCase()
    const py = fund.py.toLowerCase()
    
    // 代码完全匹配
    if (code === normalizedQuery) {
      score += 1000
    }
    // 代码开头匹配
    else if (code.startsWith(normalizedQuery)) {
      score += 500
    }
    // 代码包含匹配
    else if (code.includes(normalizedQuery)) {
      score += 300
    }
    
    // 名称匹配
    if (name.includes(normalizedQuery)) {
      score += 200
    }
    
    // 拼音匹配
    if (py.includes(normalizedQuery)) {
      score += 100
    }
    
    return { fund, score }
  })
  
  return scoredFunds
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(item => item.fund)
}

/**
 * 获取基金详细信息（最新净值）
 * @param fundCode 基金代码，如 000001
 */
export async function getCNFundDetail(fundCode: string): Promise<CNFundDetail | null> {
  try {
    // 天天基金网实时估值API
    const url = `http://fundgz.1234567.com.cn/js/${fundCode}.js?rt=${Date.now()}`
    
    const response = await fetch(url, {
      headers: {
        'Referer': 'http://fund.eastmoney.com/',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    })
    
    if (!response.ok) {
      throw new Error('Failed to fetch fund detail')
    }
    
    const text = await response.text()
    
    // 解析JSONP格式
    const match = text.match(/jsonpgz\((.*)\);/)
    if (!match) {
      throw new Error('Invalid response format')
    }
    
    const data = JSON.parse(match[1])
    
    return {
      code: data.fundcode,
      name: data.name,
      type: '', // 需要另外获取
      netValue: parseFloat(data.dwjz),
      accumValue: parseFloat(data.ljjz),
      dailyGrowth: parseFloat(data.jzzzl),
      dailyGrowthRate: parseFloat(data.gszzl) || 0,
      updateDate: data.jzrq
    }
  } catch (error) {
    console.error('Error fetching fund detail:', error)
    return null
  }
}

/**
 * 获取基金历史净值
 * @param fundCode 基金代码
 * @param pageSize 返回条数（默认100）
 */
export async function getCNFundHistory(
  fundCode: string,
  pageSize: number = 50000
): Promise<CNFundHistory[]> {
  try {
    console.log('[CN Fund History] Fetching history for:', fundCode, 'pageSize:', pageSize)
    
    // 天天基金网历史净值API - 注意：每页固定返回20条，需要多次请求
    // 计算需要请求的页数
    const perPage = 20 // API固定每页20条
    const pages = Math.ceil(pageSize / perPage)
    
    const allHistory: CNFundHistory[] = []
    
    // 请求多页数据
    for (let page = 1; page <= pages; page++) {
      const url = `http://fund.eastmoney.com/f10/F10DataApi.aspx?type=lsjz&code=${fundCode}&page=${page}&per=${perPage}`
      
      console.log(`[CN Fund History] Fetching page ${page}/${pages}`)
      
      const response = await fetch(url, {
        headers: {
          'Referer': 'http://fund.eastmoney.com/',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      })
      
      if (!response.ok) {
        console.error('[CN Fund History] HTTP error:', response.status)
        break
      }
      
      const text = await response.text()
      
      // 解析返回的HTML内容
      const match = text.match(/var\s+apidata\s*=\s*\{\s*content:\s*"(.*?)"\s*,\s*records:\s*(\d+)/)
      if (!match) {
        console.error('[CN Fund History] Failed to parse apidata from response')
        break
      }
      
      const htmlContent = match[1].replace(/\\"/g, '"').replace(/\\n/g, '')
      const totalRecords = parseInt(match[2])
      
      if (page === 1) {
        console.log('[CN Fund History] Total records available:', totalRecords)
      }
      
      // 使用正则表达式解析HTML表格行（避免使用DOMParser）
      const pageHistory: CNFundHistory[] = []
      
      // 匹配表格行：<tr><td>日期</td><td>净值</td><td>累计净值</td><td>涨跌幅</td></tr>
      const rowRegex = /<tr[^>]*>(.*?)<\/tr>/g
      const cellRegex = /<td[^>]*>(.*?)<\/td>/g
      
      let rowMatch
      while ((rowMatch = rowRegex.exec(htmlContent)) !== null) {
        const rowContent = rowMatch[1]
        const cells: string[] = []
        
        let cellMatch
        while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
          // 移除HTML标签，只保留文本
          const cellText = cellMatch[1].replace(/<[^>]+>/g, '').trim()
          cells.push(cellText)
        }
        
        // 需要至少4个单元格：日期、净值、累计净值、涨跌幅
        if (cells.length >= 4) {
          const date = cells[0]
          const netValue = parseFloat(cells[1])
          const accumValue = parseFloat(cells[2])
          const growthRate = parseFloat(cells[3].replace('%', ''))
          
          // 验证数据有效性
          if (date && !isNaN(netValue) && !isNaN(accumValue)) {
            pageHistory.push({
              date,
              netValue,
              accumValue,
              growthRate: isNaN(growthRate) ? 0 : growthRate
            })
          }
        }
      }
      
      console.log(`[CN Fund History] Page ${page} parsed ${pageHistory.length} records`)
      allHistory.push(...pageHistory)
      
      // 如果这一页没有数据，说明已经到头了
      if (pageHistory.length === 0) {
        break
      }
      
      // 如果已经获取足够的数据，提前退出
      if (allHistory.length >= pageSize) {
        break
      }
      
      // 添加延迟，避免请求太快
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    
    console.log('[CN Fund History] Total parsed', allHistory.length, 'history records')
    
    if (allHistory.length === 0) {
      console.warn('[CN Fund History] No valid history data parsed, using mock data')
      return generateMockHistory(fundCode)
    }
    
    return allHistory
  } catch (error) {
    console.error('[CN Fund History] Error fetching fund history:', error)
    // 返回模拟数据
    return generateMockHistory(fundCode)
  }
}

/**
 * 获取热门基金（支付宝常见基金）
 */
export function getPopularCNFunds(): CNFundInfo[] {
  return [
    // 货币基金（余额宝类）
    { code: '000198', name: '天弘余额宝货币', type: '货币型', py: 'thyeb' },
    { code: '003474', name: '南方现金通货币E', type: '货币型', py: 'nfxjte' },
    
    // 宽基指数基金
    { code: '110020', name: '易方达沪深300ETF联接A', type: '指数型', py: 'yfdhs300' },
    { code: '160119', name: '南方中证500ETF联接A', type: '指数型', py: 'nfzz500' },
    { code: '000478', name: '建信中证500指数增强A', type: '指数型', py: 'jxzz500' },
    { code: '100038', name: '富国沪深300指数增强A', type: '指数型', py: 'fghs300' },
    
    // 行业主题基金
    { code: '161725', name: '招商中证白酒指数', type: '指数型', py: 'zszcbj' },
    { code: '001632', name: '天弘中证食品饮料指数A', type: '指数型', py: 'thzzspyl' },
    { code: '001594', name: '天弘中证银行指数A', type: '指数型', py: 'thzzyh' },
    { code: '001550', name: '天弘中证证券保险A', type: '指数型', py: 'thzzzqb' },
    { code: '001630', name: '天弘中证计算机指数A', type: '指数型', py: 'thzzjsj' },
    { code: '001549', name: '天弘中证医药100A', type: '指数型', py: 'thzzyy' },
    { code: '001595', name: '天弘中证银行指数C', type: '指数型', py: 'thzzyh' },
    
    // 主动权益基金
    { code: '000001', name: '华夏成长混合', type: '混合型', py: 'hxczhh' },
    { code: '000011', name: '华夏大盘精选混合', type: '混合型', py: 'hxdpjx' },
    { code: '110022', name: '易方达消费行业股票', type: '股票型', py: 'yfdxfhy' },
    { code: '000083', name: '汇添富消费行业混合', type: '混合型', py: 'htfxfhy' },
    { code: '000171', name: '易方达裕丰回报债券', type: '债券型', py: 'yfdyfhb' },
    { code: '110017', name: '易方达增强回报债券A', type: '债券型', py: 'yfdzqhb' },
    { code: '000186', name: '华泰柏瑞季季红债券', type: '债券型', py: 'htbrjjh' },
    
    // 科技成长
    { code: '000601', name: '华宝创新优选混合', type: '混合型', py: 'hbcxyx' },
    { code: '000083', name: '汇添富移动互联股票', type: '股票型', py: 'htfydhl' },
    { code: '001938', name: '中欧时代先锋股票A', type: '股票型', py: 'zosdxf' },
    { code: '003095', name: '中欧医疗健康混合A', type: '混合型', py: 'zoyljk' },
    { code: '004851', name: '广发医疗保健股票A', type: '股票型', py: 'gfylbj' },
    
    // 新能源/环保
    { code: '001983', name: '中邮低碳经济灵活配置混合', type: '混合型', py: 'zydtjj' },
    { code: '001039', name: '嘉实先进制造股票', type: '股票型', py: 'jsxjzz' },
    { code: '000409', name: '鹏华环保产业股票', type: '股票型', py: 'phhbcy' },
    
    // QDII基金（海外）
    { code: '000834', name: '大成纳斯达克100指数', type: 'QDII', py: 'dcnsdk' },
    { code: '040046', name: '华安纳斯达克100指数', type: 'QDII', py: 'hansdk' },
    { code: '050025', name: '博时标普500ETF联接', type: 'QDII', py: 'bssp500' },
    { code: '000988', name: '嘉实全球互联网股票', type: 'QDII', py: 'jsqqhlw' },
    
    // 黄金/商品
    { code: '000930', name: '博时黄金ETF联接A', type: '商品型', py: 'bshjetf' },
    { code: '002611', name: '博时黄金ETF联接C', type: '商品型', py: 'bshjetf' },
    
    // FOF基金
    { code: '005156', name: '中欧预见养老2035三年持有FOF', type: 'FOF', py: 'zoyjyl' },
    { code: '006620', name: '南方养老目标日期2040三年持有FOF', type: 'FOF', py: 'nfylmb' },
  ]
}

/**
 * 按类型筛选基金
 */
export function filterFundsByType(
  funds: CNFundInfo[],
  type: string
): CNFundInfo[] {
  return funds.filter(fund => fund.type === type)
}

/**
 * 获取所有基金类型
 */
export function getFundTypes(): string[] {
  return ['货币型', '股票型', '混合型', '债券型', '指数型', 'QDII', '商品型', 'FOF']
}

// ========== 模拟数据 ==========

function getMockFundList(): CNFundInfo[] {
  return getPopularCNFunds()
}

function generateMockHistory(fundCode: string): CNFundHistory[] {
  const history: CNFundHistory[] = []
  const baseValue = 1.0 + Math.random() * 2
  let currentValue = baseValue
  
  const now = new Date()
  for (let i = 100; i >= 0; i--) {
    const date = new Date(now)
    date.setDate(date.getDate() - i)
    
    const growthRate = (Math.random() - 0.5) * 2 // -1% to 1%
    currentValue = currentValue * (1 + growthRate / 100)
    
    history.push({
      date: date.toISOString().split('T')[0],
      netValue: parseFloat(currentValue.toFixed(4)),
      accumValue: parseFloat((currentValue * 1.2).toFixed(4)),
      growthRate: parseFloat(growthRate.toFixed(2))
    })
  }
  
  return history
}
