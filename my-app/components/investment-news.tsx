'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { RefreshCw, ExternalLink } from 'lucide-react'

interface NewsItem {
  id: string
  title: string
  content?: string
  source: string
  url?: string
  publishedAt: string
  category: string
}

export function InvestmentNews() {
  const [news, setNews] = useState<NewsItem[]>([])
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [activeCategory, setActiveCategory] = useState('all')

  useEffect(() => {
    fetchNews()
  }, [])

  const fetchNews = async (refresh = false) => {
    if (refresh) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }

    try {
      const response = await fetch(`/api/news${refresh ? '?refresh=true' : ''}`)
      const result = await response.json()
      if (response.ok) {
        setNews(result)
      }
    } catch (error) {
      console.error('Error fetching news:', error)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const getCategoryColor = (category: string) => {
    switch (category) {
      case '美联储':
        return 'bg-blue-500'
      case '中国央行':
        return 'bg-red-500'
      case '市场':
        return 'bg-green-500'
      default:
        return 'bg-gray-500'
    }
  }

  const filteredNews = activeCategory === 'all' 
    ? news 
    : news.filter(item => item.category === activeCategory)

  const categories = ['all', '美联储', '中国央行', '市场', '其他']

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>投资新闻</CardTitle>
          <CardDescription>
            最新美联储、央行政策及市场动态
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={() => fetchNews(true)}
          disabled={refreshing}
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
        </Button>
      </CardHeader>
      <CardContent>
        <Tabs value={activeCategory} onValueChange={setActiveCategory}>
          <TabsList className="grid w-full grid-cols-5 mb-4">
            <TabsTrigger value="all">全部</TabsTrigger>
            <TabsTrigger value="美联储">美联储</TabsTrigger>
            <TabsTrigger value="中国央行">中国央行</TabsTrigger>
            <TabsTrigger value="市场">市场</TabsTrigger>
            <TabsTrigger value="其他">其他</TabsTrigger>
          </TabsList>

          <TabsContent value={activeCategory} className="mt-0">
            <div className="space-y-3 max-h-[500px] overflow-y-auto">
              {filteredNews.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  暂无新闻数据
                </div>
              ) : (
                filteredNews.map((item) => (
                  <div 
                    key={item.id} 
                    className="p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge className={getCategoryColor(item.category)}>
                            {item.category}
                          </Badge>
                          <span className="text-xs text-gray-500">
                            {item.source}
                          </span>
                        </div>
                        <h4 className="font-medium text-sm leading-relaxed">
                          {item.title}
                        </h4>
                        <div className="text-xs text-gray-400 mt-1">
                          {new Date(item.publishedAt).toLocaleDateString('zh-CN')}
                        </div>
                      </div>
                      {item.url && (
                        <a 
                          href={item.url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-blue-500 hover:text-blue-700"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}