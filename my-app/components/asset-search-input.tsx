'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Loader2, Search, TrendingUp, Building2, BarChart3, Landmark, Coins } from 'lucide-react'

interface AssetInfo {
  symbol: string
  name: string
  nameEn: string
  type: 'stock' | 'etf' | 'index' | 'bond' | 'commodity'
  market: 'US' | 'CN' | 'HK' | 'Global'
  category?: string
  tags?: string[]
}

interface AssetSearchInputProps {
  value: string
  onChange: (value: string) => void
  onSelect?: (asset: AssetInfo) => void
  placeholder?: string
  className?: string
}

export function AssetSearchInput({
  value,
  onChange,
  onSelect,
  placeholder = '搜索股票或基金（如：苹果、标普500、纳斯达克）',
  className
}: AssetSearchInputProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<AssetInfo[]>([])
  const [loading, setLoading] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // 搜索资产
  const searchAssets = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setResults([])
      return
    }

    setLoading(true)
    try {
      const response = await fetch(`/api/asset-search?q=${encodeURIComponent(searchQuery)}&limit=10`)
      const data = await response.json()
      
      if (data.success) {
        setResults(data.results)
      }
      setShowDropdown(true)
    } catch (error) {
      console.error('Search error:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  // 防抖搜索
  useEffect(() => {
    const timer = setTimeout(() => {
      searchAssets(query)
    }, 300)

    return () => clearTimeout(timer)
  }, [query, searchAssets])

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

  const handleSelect = (asset: AssetInfo) => {
    setQuery(asset.symbol)
    onChange(asset.symbol)
    onSelect?.(asset)
    setShowDropdown(false)
    setSelectedIndex(-1)
  }

  const getTypeIcon = (type: AssetInfo['type']) => {
    switch (type) {
      case 'stock':
        return <Building2 className="w-4 h-4 text-blue-500" />
      case 'etf':
        return <BarChart3 className="w-4 h-4 text-green-500" />
      case 'index':
        return <TrendingUp className="w-4 h-4 text-purple-500" />
      case 'bond':
        return <Landmark className="w-4 h-4 text-yellow-500" />
      case 'commodity':
        return <Coins className="w-4 h-4 text-orange-500" />
      default:
        return <BarChart3 className="w-4 h-4 text-gray-500" />
    }
  }

  const getTypeLabel = (type: AssetInfo['type']) => {
    const labels = {
      stock: '股票',
      etf: 'ETF',
      index: '指数',
      bond: '债券',
      commodity: '商品'
    }
    return labels[type] || type
  }

  const getMarketLabel = (market: AssetInfo['market']) => {
    const labels = {
      US: '美股',
      CN: 'A股',
      HK: '港股',
      Global: '全球'
    }
    return labels[market] || market
  }

  return (
    <div className={`relative ${className}`}>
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
          placeholder={placeholder}
          className="pl-10 pr-10"
        />
        {loading && (
          <Loader2 className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 animate-spin text-gray-400" />
        )}
      </div>

      {/* 搜索结果下拉框 */}
      {showDropdown && results.length > 0 && (
        <div
          ref={dropdownRef}
          className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-80 overflow-y-auto"
        >
          <div className="p-2 text-xs text-gray-500 border-b">
            找到 {results.length} 个结果
          </div>
          {results.map((asset, index) => (
            <div
              key={asset.symbol}
              onClick={() => handleSelect(asset)}
              className={`p-3 cursor-pointer hover:bg-gray-50 border-b last:border-b-0 transition-colors ${
                index === selectedIndex ? 'bg-blue-50' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {getTypeIcon(asset.type)}
                  <div>
                    <div className="font-semibold text-sm">{asset.name}</div>
                    <div className="text-xs text-gray-500">
                      {asset.symbol} · {asset.nameEn}
                    </div>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Badge variant="outline" className="text-xs">
                    {getTypeLabel(asset.type)}
                  </Badge>
                  <Badge variant="secondary" className="text-xs">
                    {getMarketLabel(asset.market)}
                  </Badge>
                </div>
              </div>
              {asset.category && (
                <div className="mt-1 text-xs text-gray-400">
                  分类: {asset.category}
                </div>
              )}
              {asset.tags && asset.tags.length > 0 && (
                <div className="mt-1 flex gap-1 flex-wrap">
                  {asset.tags.slice(0, 3).map((tag) => (
                    <span key={tag} className="text-xs text-gray-400">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 无结果提示 */}
      {showDropdown && !loading && query && results.length === 0 && (
        <div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg p-4 text-center text-gray-500">
          未找到匹配的股票或基金
          <div className="text-xs mt-1 text-gray-400">
            尝试输入代码（如 AAPL）或中文名称（如 苹果）
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * 热门资产快捷选择
 */
export function PopularAssetsGrid({
  onSelect
}: {
  onSelect?: (asset: AssetInfo) => void
}) {
  const [popularAssets, setPopularAssets] = useState<AssetInfo[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchPopular = async () => {
      try {
        const response = await fetch('/api/asset-search?limit=12')
        const data = await response.json()
        if (data.success) {
          setPopularAssets(data.results)
        }
      } catch (error) {
        console.error('Failed to fetch popular assets:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchPopular()
  }, [])

  if (loading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-12 bg-gray-100 rounded animate-pulse" />
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
      {popularAssets.map((asset) => (
        <button
          key={asset.symbol}
          onClick={() => onSelect?.(asset)}
          className="p-2 text-left border rounded hover:bg-gray-50 transition-colors"
        >
          <div className="font-medium text-sm truncate">{asset.name}</div>
          <div className="text-xs text-gray-500">{asset.symbol}</div>
        </button>
      ))}
    </div>
  )
}
