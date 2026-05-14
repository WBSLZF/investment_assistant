'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent } from '@/components/ui/card'

interface DateRangeSelectorProps {
  onDateRangeChange?: (startDate: string, endDate: string) => void
  defaultDays?: number
}

export function DateRangeSelector({ onDateRangeChange, defaultDays = 90 }: DateRangeSelectorProps) {
  const [selectedTab, setSelectedTab] = useState('recent')
  const [customDays, setCustomDays] = useState(defaultDays.toString())
  const [activePeriod, setActivePeriod] = useState<number>(defaultDays)

  // 计算日期范围
  const calculateDateRange = (days: number) => {
    const endDate = new Date()
    const startDate = new Date()
    startDate.setDate(startDate.getDate() - days)
    
    const formatDate = (date: Date) => {
      return date.toISOString().split('T')[0]
    }
    
    return {
      startDate: formatDate(startDate),
      endDate: formatDate(endDate)
    }
  }

  // 处理快捷按钮点击
  const handleQuickSelect = (days: number) => {
    setActivePeriod(days)
    const { startDate, endDate } = calculateDateRange(days)
    onDateRangeChange?.(startDate, endDate)
  }

  // 处理自定义天数输入
  const handleCustomDaysChange = (value: string) => {
    setCustomDays(value)
    const days = parseInt(value)
    if (!isNaN(days) && days > 0) {
      setActivePeriod(days)
      const { startDate, endDate } = calculateDateRange(days)
      onDateRangeChange?.(startDate, endDate)
    }
  }

  // 快捷按钮配置
  const quickPeriods = [
    { label: '最近30天', days: 30 },
    { label: '最近90天', days: 90 },
    { label: '最近半年', days: 180 },
    { label: '最近1年', days: 365 },
    { label: '最近2年', days: 730 }
  ]

  return (
    <div className="w-full">
      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="recent">最近N天</TabsTrigger>
          <TabsTrigger value="custom">自定义日期</TabsTrigger>
        </TabsList>

        <TabsContent value="recent" className="space-y-4 mt-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
            {quickPeriods.map((period) => (
              <Button
                key={period.days}
                variant={activePeriod === period.days && selectedTab === 'recent' ? 'default' : 'outline'}
                onClick={() => handleQuickSelect(period.days)}
                className="w-full"
              >
                {period.label}
              </Button>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="custom" className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="custom-days">或自定义天数</Label>
            <Input
              id="custom-days"
              type="number"
              min="1"
              value={customDays}
              onChange={(e) => handleCustomDaysChange(e.target.value)}
              placeholder="输入天数"
            />
            <p className="text-sm text-gray-500">
              已选：最近 {customDays} 天（至）
            </p>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
