import { NextRequest, NextResponse } from 'next/server'
import { scrapeInvestmentNews } from '@/lib/scraper'
// import { prisma } from '@/lib/prisma'

// 模拟新闻数据存储
let mockNews: Array<{
  id: string
  title: string
  content: string
  source: string
  url: string
  publishedAt: string
  category: string
}> = [
  {
    id: '1',
    title: '美联储维持利率不变，关注通胀数据',
    content: '美联储宣布维持联邦基金利率目标区间在5.25%-5.50%不变...',
    source: 'Federal Reserve',
    url: 'https://www.federalreserve.gov',
    publishedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    category: '美联储'
  },
  {
    id: '2',
    title: '中国央行降准0.5个百分点，释放流动性',
    content: '中国人民银行决定于近期下调金融机构存款准备金率0.5个百分点...',
    source: 'People\'s Bank of China',
    url: 'http://www.pbc.gov.cn',
    publishedAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    category: '中国央行'
  },
  {
    id: '3',
    title: '标普500指数再创历史新高，科技股领涨',
    content: '美股三大指数集体收涨，标普500指数创下历史新高...',
    source: 'MarketWatch',
    url: 'https://www.marketwatch.com',
    publishedAt: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(),
    category: '市场'
  },
  {
    id: '4',
    title: 'AI芯片需求持续强劲，英伟达业绩超预期',
    content: '英伟达发布最新财报，AI芯片需求持续强劲，营收同比增长200%...',
    source: 'CNBC',
    url: 'https://www.cnbc.com',
    publishedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
    category: '市场'
  },
  {
    id: '5',
    title: '黄金价格突破2000美元，避险情绪升温',
    content: '国际黄金价格突破每盎司2000美元大关，市场避险情绪升温...',
    source: 'Bloomberg',
    url: 'https://www.bloomberg.com',
    publishedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    category: '其他'
  }
]

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const refresh = searchParams.get('refresh') === 'true'
    const category = searchParams.get('category')

    console.log('[News API] Fetching news, refresh:', refresh, 'category:', category)

    if (refresh) {
      try {
        // 爬取最新新闻
        const news = await scrapeInvestmentNews()
        
        console.log('[News API] Scraped news count:', news.length)

        // 保存到模拟数据（数据库功能暂时禁用）
        for (const item of news) {
          const existingIndex = mockNews.findIndex(n => n.title === item.title)
          if (existingIndex >= 0) {
            // 更新现有新闻
            mockNews[existingIndex] = {
              id: item.title,
              title: item.title,
              content: item.content,
              source: item.source,
              url: item.url,
              publishedAt: item.publishedAt,
              category: item.category
            }
          } else {
            // 添加新新闻
            mockNews.push({
              id: item.title,
              title: item.title,
              content: item.content,
              source: item.source,
              url: item.url,
              publishedAt: item.publishedAt,
              category: item.category
            })
          }
        }
      } catch (scrapeError) {
        console.error('[News API] Scraping failed:', scrapeError)
        // 使用模拟数据
      }
    }

    // 筛选新闻
    let filteredNews = mockNews
    if (category) {
      filteredNews = mockNews.filter(n => n.category === category)
    }

    // 按发布时间排序，取最近50条
    const sortedNews = filteredNews
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
      .slice(0, 50)

    console.log('[News API] Returning news count:', sortedNews.length)

    return NextResponse.json(sortedNews)
  } catch (error) {
    console.error('[News API] Error:', error)
    
    // 返回模拟数据，避免前端报错
    return NextResponse.json(mockNews)
  }
}