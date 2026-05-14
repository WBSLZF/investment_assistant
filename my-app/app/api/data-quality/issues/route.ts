/**
 * 数据质量问题API
 * GET /api/data-quality/issues - 获取问题列表
 * POST /api/data-quality/check - 检查数据质量
 */

import { NextResponse } from 'next/server'
import { DataQualityMonitor } from '@/lib/data-quality-monitor'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const symbol = searchParams.get('symbol')
    
    const monitor = new DataQualityMonitor()
    const issues = await monitor.getUnresolvedIssues(symbol || undefined)
    
    return NextResponse.json(issues)
  } catch (error: any) {
    console.error('Get issues failed:', error)
    return NextResponse.json(
      { error: 'Failed to get quality issues', message: error.message },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { symbol, startDate, endDate } = body
    
    if (!symbol) {
      return NextResponse.json(
        { error: 'Symbol is required' },
        { status: 400 }
      )
    }
    
    const monitor = new DataQualityMonitor()
    const report = await monitor.generateReport(
      symbol,
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined
    )
    
    return NextResponse.json(report)
  } catch (error: any) {
    console.error('Quality check failed:', error)
    return NextResponse.json(
      { error: 'Failed to check data quality', message: error.message },
      { status: 500 }
    )
  }
}
