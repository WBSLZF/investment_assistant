'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Loader2, Search, TrendingUp, Wallet, PiggyBank, BarChart3, Globe, Coins, Layers } from 'lucide-react'

interface CNFundInfo {
  code: string
  name: string
  type: string
  py: string
}

interface CNFundDetail {
  code: string
  name: string
  type: string
  netValue: number
  accumValue: number
  dailyGrowth: number
  dailyGrowthRate: number
  updateDate: string
}

interface CNFundSearchProps {
  onSelect?: (fund: CNFundInfo) => void
  className?: string
}

const typeIcons: Record<string, React.ReactNode> = {
  '货币型': <Wallet className="w-4 h-4 text-yellow-500" />,
  '股票型': <TrendingUp className="w-4 h-4 text-red-500" />,
  '混合型': <BarChart3 className="w-4 h-4 text-blue-500" />,
  '债券型': <PiggyBank className="w-4 h-4 text-green-500" />,
  '指数型': <BarChart3 className="w-4 h-4 text-purple-500" />,
  'QDII': <Globe className="w-4 h-4 text-indigo-500" />,
  '商品型': <Coins className="w-4 h-4 text-orange-500" />,
  'FOF': <Layers className="w-4 h-4 text-pink-500" />,
}

const typeColors: Record<string, string> = {
  '货币型': 'bg-yellow-100 text-yellow-800 border-yellow-300',
  '股票型': 'bg-red-100 text-red-800 border-red-300',
  '混合型': 'bg-blue-100 text-blue-800 border-blue-300',
  '债券型': 'bg-green-100 text-green-800 border-green-300',
  '指数型': 'bg-purple-100 text-purple-800 border-purple-300',
  'QDII': 'bg-indigo-100 text-indigo-800 border-indigo-300',
  '商品型': 'bg-orange-100 text-orange-800 border-orange-300',
  'FOF': 'bg-pink-100 text-pink-800 border-pink-300',
}

export function CNFundSearch({ onSelect, className }: CNFundSearchProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<CNFundInfo[]>([])
  const [loading, setLoading] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const [popularFunds, setPopularFunds] = useState<CNFundInfo[]>([])
  const [selectedType, setSelectedType] = useState<string>('all')
  const inputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // 加载热门基金
  useEffect(() => {
    const fetchPopular = async () => {
      try {
        const response = await fetch('/api/cn-fund-search?popular=true&limit=20')
        const data = await response.json()
        if (data.success) {
          setPopularFunds(data.results)
        }
      } catch (error) {
        console.error('Failed to fetch popular funds:', error)
      }
    }

    fetchPopular()
  }, [])

  // 搜索基金
  const searchFunds = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setResults([])
      return
    }

    setLoading(true)
    try {
      const typeParam = selectedType !== 'all' ? `&type=${encodeURIComponent(selectedType)}` : ''
      const response = await fetch(
        `/api/cn-fund-search?q=${encodeURIComponent(searchQuery)}&limit=10${typeParam}`
      )
      const data = await response.json()
      
      if (data.success) {
        setResults(data.results)
        setShowDropdown(true)
      }
    } catch (error) {
      console.error('Search error:', error)
    } finally {
      setLoading(false)
    }
  }, [selectedType])

  // 防抖搜索
  useEffect(() => {
    const timer = setTimeout(() => {
      searchFunds(query)
    }, 300)

    return () => clearTimeout(timer)
  }, [query, searchFunds])

  // 点击外部关闭下拉框
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setShowDropdown(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // 键盘导航
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown || results.length === 0) return

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setSelectedIndex(prev => (prev < results.length - 1 ? prev + 1 : prev))
        break
      case 'ArrowUp':
        e.preventDefault()
        setSelectedIndex(prev => (prev > 0 ? prev - 1 : -1))
        break
      case 'Enter':
        e.preventDefault()
        if (selectedIndex >= 0 && selectedIndex < results.length) {
          handleSelect(results[selectedIndex])
        }
        break
      case 'Escape':
        setShowDropdown(false)
        break
    }
  }

  const handleSelect = (fund: CNFundInfo) => {
    setQuery(`${fund.name} (${fund.code})`)
    onSelect?.(fund)
    setShowDropdown(false)
    setSelectedIndex(-1)
  }

  const fundTypes = [
    { key: 'all', label: '全部' },
    { key: '货币型', label: '货币基金' },
    { key: '股票型', label: '股票基金' },
    { key: '混合型', label: '混合基金' },
    { key: '债券型', label: '债券基金' },
    { key: '指数型', label: '指数基金' },
    { key: 'QDII', label: 'QDII' },
    { key: '商品型', label: '商品基金' },
    { key: 'FOF', label: 'FOF' },
  ]

  return (
    <div className={`space-y-4 ${className}`}>
      {/* 搜索框 */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
        <Input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setSelectedIndex(-1)
          }}
          onFocus={() => {
            if (results.length > 0) setShowDropdown(true)
          }}
          onKeyDown={handleKeyDown}
          placeholder="搜索基金名称、代码或拼音（如：余额宝、白酒、纳斯达克）"
          className="pl-10 pr-10"
        />
        {loading && (
          <Loader2 className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 animate-spin text-gray-400" />
        )}

        {/* 搜索结果下拉框 */}
        {showDropdown && results.length > 0 && (
          <div
            ref={dropdownRef}
            className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-80 overflow-y-auto"
          >
            <div className="p-2 text-xs text-gray-500 border-b">
              找到 {results.length} 个基金
            </div>
            {results.map((fund, index) => (
              <div
                key={fund.code}
                onClick={() => handleSelect(fund)}
                className={`p-3 cursor-pointer hover:bg-gray-50 border-b last:border-b-0 transition-colors ${
                  index === selectedIndex ? 'bg-blue-50' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {typeIcons[fund.type] || <BarChart3 className="w-4 h-4 text-gray-500" />}
                    <div>
                      <div className="font-semibold text-sm">{fund.name}</div>
                      <div className="text-xs text-gray-500">
                        代码: {fund.code} · 拼音: {fund.py}
                      </div>
                    </div>
                  </div>
                  <Badge className={`text-xs ${typeColors[fund.type] || 'bg-gray-100'}`}>
                    {fund.type}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 无结果提示 */}
        {showDropdown && !loading && query && results.length === 0 && (
          <div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg p-4 text-center text-gray-500">
            未找到匹配的基金
            <div className="text-xs mt-1 text-gray-400">
              尝试输入基金代码（如 000001）或名称（如 华夏成长）
            </div>
          </div>
        )}
      </div>

      {/* 类型筛选 */}
      <div className="flex flex-wrap gap-2">
        {fundTypes.map((type) => (
          <Button
            key={type.key}
            variant={selectedType === type.key ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSelectedType(type.key)}
          >
            {type.label}
          </Button>
        ))}
      </div>

      {/* 热门基金 */}
      <div className="space-y-2">
        <h3 className="text-sm font-medium text-gray-700">热门基金（支付宝常见）</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
          {popularFunds.map((fund) => (
            <button
              key={fund.code}
              onClick={() => handleSelect(fund)}
              className="p-3 text-left border rounded-lg hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium text-sm truncate">{fund.name}</span>
                {typeIcons[fund.type]}
              </div>
              <div className="flex items-center justify-between mt-1">
                <span className="text-xs text-gray-500">{fund.code}</span>
                <Badge variant="outline" className="text-xs">
                  {fund.type}
                </Badge>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/**
 * 基金详情展示组件
 */
export function CNFundDetailCard({ fundCode }: { fundCode: string }) {
  const [detail, setDetail] = useState<CNFundDetail | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        const response = await fetch('/api/cn-fund-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'detail', code: fundCode })
        })
        const data = await response.json()
        if (data.success) {
          setDetail(data.data)
        }
      } catch (error) {
        console.error('Failed to fetch fund detail:', error)
      } finally {
        setLoading(false)
      }
    }

    if (fundCode) {
      fetchDetail()
    }
  }, [fundCode])

  if (loading) {
    return (
      <div className="p-4 border rounded-lg">
        <div className="animate-pulse space-y-2">
          <div className="h-4 bg-gray-200 rounded w-3/4"></div>
          <div className="h-8 bg-gray-200 rounded w-1/2"></div>
        </div>
      </div>
    )
  }

  if (!detail) {
    return (
      <div className="p-4 border rounded-lg text-gray-500">
        无法获取基金详情
      </div>
    )
  }

  const isPositive = detail.dailyGrowthRate >= 0

  return (
    <div className="p-4 border rounded-lg space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{detail.name}</h3>
        <Badge>{detail.type || '基金'}</Badge>
      </div>
      
      <div className="grid grid-cols-2 gap-4">
        <div>
          <div className="text-sm text-gray-500">最新净值</div>
          <div className="text-2xl font-bold">{detail.netValue.toFixed(4)}</div>
        </div>
        <div>
          <div className="text-sm text-gray-500">日涨跌幅</div>
          <div className={`text-2xl font-bold ${isPositive ? 'text-red-600' : 'text-green-600'}`}>
            {isPositive ? '+' : ''}{detail.dailyGrowthRate.toFixed(2)}%
          </div>
        </div>
      </div>

      <div className="text-xs text-gray-400">
        净值日期: {detail.updateDate}
      </div>
    </div>
  )
}
