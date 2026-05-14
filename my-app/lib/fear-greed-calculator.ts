/**
 * 市场情绪指数计算器
 * 支持多种计算方法：API获取、技术指标计算、市场数据分析
 */

export interface FearGreedData {
  value: number        // 0-100
  label: string       // 极度恐慌/恐慌/中性/贪婪/极度贪婪
  timestamp: string
  source: string      // 数据来源
  components?: {       // 各组成部分（如果有）
    [key: string]: number
  }
}

/**
 * 从 Alternative.me 获取加密货币恐慌/贪婪指数
 * 免费API，无需API Key
 */
export async function getCryptoFearGreedIndex(): Promise<FearGreedData | null> {
  try {
    const response = await fetch('https://api.alternative.me/fng/?limit=1')
    const data = await response.json()
    
    if (data.data && data.data.length > 0) {
      const item = data.data[0]
      return {
        value: parseInt(item.value),
        label: mapValueToLabel(parseInt(item.value)),
        timestamp: new Date(item.timestamp * 1000).toISOString(),
        source: 'Alternative.me (Crypto)'
      }
    }
    return null
  } catch (error) {
    console.error('Error fetching crypto fear/greed index:', error)
    return null
  }
}

/**
 * 从 CNN Money 获取美股恐慌/贪婪指数
 * 需要爬虫或第三方服务
 */
export async function getCNNFearGreedIndex(): Promise<FearGreedData | null> {
  try {
    // CNN Fear & Greed Index 页面解析
    // 注意：这是网页爬虫，可能不稳定
    const response = await fetch('https://production.dataviz.cnn.io/index/fearandgreed/graphdata', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    })
    
    if (!response.ok) {
      throw new Error('Failed to fetch CNN data')
    }
    
    const data = await response.json()
    
    if (data.fear_and_greed && data.fear_and_greed.score) {
      return {
        value: Math.round(data.fear_and_greed.score),
        label: mapValueToLabel(Math.round(data.fear_and_greed.score)),
        timestamp: new Date().toISOString(),
        source: 'CNN Money',
        components: {
          marketMomentum: data.fear_and_greed.components?.market_momentum?.score,
          stockPriceStrength: data.fear_and_greed.components?.stock_price_strength?.score,
          stockPriceBreadth: data.fear_and_greed.components?.stock_price_breadth?.score,
          putCallOptions: data.fear_and_greed.components?.put_call_options?.score,
          marketVolatility: data.fear_and_greed.components?.market_volatility?.score,
          safeHavenDemand: data.fear_and_greed.components?.safe_haven_demand?.score,
          junkBondDemand: data.fear_and_greed.components?.junk_bond_demand?.score
        }
      }
    }
    return null
  } catch (error) {
    console.error('Error fetching CNN fear/greed index:', error)
    return null
  }
}

/**
 * 基于技术指标计算情绪指数
 * 使用 VIX、市场动量、波动率等指标
 */
export async function calculateTechnicalFearGreed(
  vixValue: number = 20,           // VIX 波动率指数
  sp500Momentum: number = 0,       // 标普500 20日动量
  nasdaqMomentum: number = 0,      // 纳斯达克 20日动量
  putCallRatio: number = 1.0,      // Put/Call 比率
  advanceDeclineRatio: number = 1.0 // 涨跌家数比
): Promise<FearGreedData> {
  // VIX 分数 (0-100)，VIX越高越恐慌
  // VIX 正常范围 10-30
  const vixScore = Math.max(0, Math.min(100, 100 - (vixValue - 10) * 5))
  
  // 动量分数 (0-100)
  // 正动量 = 贪婪，负动量 = 恐慌
  const momentumScore = Math.max(0, Math.min(100, 50 + sp500Momentum * 50))
  
  // Put/Call 比率分数 (0-100)
  // 比率 > 1 = 恐慌（买入put避险），比率 < 0.7 = 贪婪
  const putCallScore = Math.max(0, Math.min(100, 100 - (putCallRatio - 0.5) * 100))
  
  // 涨跌家数比分数 (0-100)
  const breadthScore = Math.max(0, Math.min(100, (advanceDeclineRatio - 0.5) * 100))
  
  // 综合计算（加权平均）
  const weights = {
    vix: 0.35,        // VIX 权重最高
    momentum: 0.25,
    putCall: 0.20,
    breadth: 0.20
  }
  
  const finalScore = Math.round(
    vixScore * weights.vix +
    momentumScore * weights.momentum +
    putCallScore * weights.putCall +
    breadthScore * weights.breadth
  )
  
  return {
    value: finalScore,
    label: mapValueToLabel(finalScore),
    timestamp: new Date().toISOString(),
    source: 'Technical Indicators',
    components: {
      vixScore: Math.round(vixScore),
      momentumScore: Math.round(momentumScore),
      putCallScore: Math.round(putCallScore),
      breadthScore: Math.round(breadthScore)
    }
  }
}

/**
 * 基于市场数据计算情绪指数
 * 使用价格行为、成交量、波动率等
 */
export async function calculateMarketBasedFearGreed(
  priceData: Array<{ close: number; volume: number; date: string }>
): Promise<FearGreedData | null> {
  if (priceData.length < 20) {
    return null
  }
  
  // 计算20日移动平均线
  const recentPrices = priceData.slice(-20)
  const sma20 = recentPrices.reduce((sum, p) => sum + p.close, 0) / 20
  
  // 当前价格
  const currentPrice = priceData[priceData.length - 1].close
  
  // 价格相对于均线的位置 (0-100)
  // 价格 > 均线 = 贪婪，价格 < 均线 = 恐慌
  const pricePosition = Math.max(0, Math.min(100, 50 + (currentPrice - sma20) / sma20 * 100))
  
  // 计算波动率 (20日标准差)
  const returns = recentPrices.slice(1).map((p, i) => 
    (p.close - recentPrices[i].close) / recentPrices[i].close
  )
  const mean = returns.reduce((sum, r) => sum + r, 0) / returns.length
  const variance = returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length
  const volatility = Math.sqrt(variance) * Math.sqrt(252) * 100 // 年化波动率
  
  // 波动率分数 (0-100)，波动率越高越恐慌
  const volatilityScore = Math.max(0, Math.min(100, 100 - volatility * 5))
  
  // 成交量分析
  const recentVolumes = priceData.slice(-5).map(p => p.volume)
  const avgVolume = recentVolumes.reduce((sum, v) => sum + v, 0) / 5
  const currentVolume = priceData[priceData.length - 1].volume
  const volumeRatio = currentVolume / avgVolume
  
  // 成交量分数 (0-100)
  // 放量上涨 = 贪婪，放量下跌 = 恐慌
  const priceChange = (currentPrice - priceData[priceData.length - 2].close) / priceData[priceData.length - 2].close
  const volumeScore = priceChange > 0 
    ? Math.min(100, 50 + volumeRatio * 25)  // 上涨时放量 = 贪婪
    : Math.max(0, 50 - volumeRatio * 25)    // 下跌时放量 = 恐慌
  
  // 综合计算
  const weights = {
    pricePosition: 0.40,
    volatility: 0.35,
    volume: 0.25
  }
  
  const finalScore = Math.round(
    pricePosition * weights.pricePosition +
    volatilityScore * weights.volatility +
    volumeScore * weights.volume
  )
  
  return {
    value: finalScore,
    label: mapValueToLabel(finalScore),
    timestamp: new Date().toISOString(),
    source: 'Market Data Analysis',
    components: {
      pricePosition: Math.round(pricePosition),
      volatilityScore: Math.round(volatilityScore),
      volumeScore: Math.round(volumeScore),
      currentVolatility: Math.round(volatility * 100) / 100
    }
  }
}

/**
 * 综合情绪指数
 * 结合多种数据源计算最终情绪指数
 */
export async function getCompositeFearGreedIndex(): Promise<FearGreedData> {
  const results: FearGreedData[] = []
  
  // 1. 尝试获取 CNN 指数
  const cnnIndex = await getCNNFearGreedIndex()
  if (cnnIndex) results.push(cnnIndex)
  
  // 2. 尝试获取加密货币指数
  const cryptoIndex = await getCryptoFearGreedIndex()
  if (cryptoIndex) results.push(cryptoIndex)
  
  // 3. 基于技术指标计算
  // 使用默认/模拟值
  const technicalIndex = await calculateTechnicalFearGreed(
    18,     // VIX (当前市场较低)
    0.05,   // 标普500 动量 (+5%)
    0.08,   // 纳斯达克 动量 (+8%)
    0.85,   // Put/Call 比率 (略偏谨慎)
    1.2     // 涨跌家数比 (偏多)
  )
  results.push(technicalIndex)
  
  // 计算加权平均值
  const weights = results.map((_, i) => 1 / results.length)
  const compositeValue = Math.round(
    results.reduce((sum, r, i) => sum + r.value * weights[i], 0)
  )
  
  return {
    value: compositeValue,
    label: mapValueToLabel(compositeValue),
    timestamp: new Date().toISOString(),
    source: `Composite (${results.map(r => r.source).join(' + ')})`,
    components: results.reduce((acc, r) => {
      acc[r.source] = r.value
      return acc
    }, {} as { [key: string]: number })
  }
}

/**
 * 将数值映射为标签
 */
function mapValueToLabel(value: number): string {
  if (value <= 20) return '极度恐慌'
  if (value <= 40) return '恐慌'
  if (value <= 60) return '中性'
  if (value <= 80) return '贪婪'
  return '极度贪婪'
}

/**
 * 获取情绪指数历史趋势
 * 模拟历史数据用于展示
 */
export function generateFearGreedHistory(days: number = 30): FearGreedData[] {
  const history: FearGreedData[] = []
  const now = new Date()
  
  // 基础值（当前市场情绪）
  let baseValue = 55
  
  for (let i = days; i >= 0; i--) {
    const date = new Date(now)
    date.setDate(date.getDate() - i)
    
    // 添加随机波动
    const randomChange = (Math.random() - 0.5) * 10
    baseValue = Math.max(10, Math.min(90, baseValue + randomChange))
    
    history.push({
      value: Math.round(baseValue),
      label: mapValueToLabel(Math.round(baseValue)),
      timestamp: date.toISOString(),
      source: 'Historical'
    })
  }
  
  return history
}
