/**
 * 策略监控API
 * GET /api/strategy-monitor/summary - 获取摘要报告
 * GET /api/strategy-monitor/health - 获取策略健康状态
 * GET /api/strategy-monitor/alerts - 获取告警列表
 */

import { NextResponse } from 'next/server'
import { StrategyMonitor } from '@/lib/strategy-monitor'

const monitor = new StrategyMonitor()

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint')
    const strategyId = searchParams.get('strategyId')
    
    switch (endpoint) {
      case 'summary':
        const summary = await monitor.getSummaryReport()
        return NextResponse.json(summary)
      
      case 'health':
        if (strategyId) {
          const health = await monitor.updateHealthStatus(strategyId)
          return NextResponse.json(health)
        } else {
          // 获取所有策略的健康状态
          const { prisma } = await import('@/lib/prisma')
          const strategies = await prisma.tradingStrategy.findMany({
            where: { isActive: true }
          })
          const healthStatuses = await Promise.all(
            strategies.map(s => monitor.updateHealthStatus(s.id))
          )
          return NextResponse.json(healthStatuses)
        }
      
      case 'alerts':
        const resolved = searchParams.get('resolved') === 'true'
        const alerts = await monitor.getAlerts(strategyId || undefined, resolved)
        return NextResponse.json(alerts)
      
      default:
        return NextResponse.json(
          { error: 'Invalid endpoint' },
          { status: 400 }
        )
    }
  } catch (error: any) {
    console.error('Strategy monitor API failed:', error)
    return NextResponse.json(
      { error: 'Failed to process request', message: error.message },
      { status: 500 }
    )
  }
}

// 触发每日更新
export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action')
    
    if (action === 'daily-update') {
      await monitor.dailyUpdate()
      return NextResponse.json({ success: true, message: 'Daily update completed' })
    }
    
    if (action === 'resolve-alert') {
      const body = await request.json()
      const { alertId } = body
      
      if (!alertId) {
        return NextResponse.json(
          { error: 'Alert ID is required' },
          { status: 400 }
        )
      }
      
      await monitor.resolveAlert(alertId)
      return NextResponse.json({ success: true })
    }
    
    return NextResponse.json(
      { error: 'Invalid action' },
      { status: 400 }
    )
  } catch (error: any) {
    console.error('Strategy monitor POST failed:', error)
    return NextResponse.json(
      { error: 'Failed to process request', message: error.message },
      { status: 500 }
    )
  }
}
