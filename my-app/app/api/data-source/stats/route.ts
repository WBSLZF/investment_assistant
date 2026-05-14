/**
 * 数据源统计API
 * GET /api/data-source/stats
 */

import { NextResponse } from 'next/server'
import { DataSourceValidator } from '@/lib/data-source-validator'

export async function GET() {
  try {
    const validator = new DataSourceValidator()
    
    // 获取所有数据源的统计
    const sources = ['yahoo', 'alphavantage']
    const stats: Record<string, any> = {}
    
    for (const source of sources) {
      stats[source] = await validator.getSourceStats(source, 7)
    }
    
    return NextResponse.json(stats)
  } catch (error: any) {
    console.error('Get stats failed:', error)
    return NextResponse.json(
      { error: 'Failed to get source stats', message: error.message },
      { status: 500 }
    )
  }
}
