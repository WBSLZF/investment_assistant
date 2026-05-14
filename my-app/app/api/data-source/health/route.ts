/**
 * 数据源健康检查API
 * GET /api/data-source/health
 */

import { NextResponse } from 'next/server'
import { DataSourceValidator } from '@/lib/data-source-validator'

export async function GET() {
  try {
    const validator = new DataSourceValidator()
    const healthStatus = await validator.healthCheck()
    
    return NextResponse.json(healthStatus)
  } catch (error: any) {
    console.error('Health check failed:', error)
    return NextResponse.json(
      { error: 'Failed to check data source health', message: error.message },
      { status: 500 }
    )
  }
}
