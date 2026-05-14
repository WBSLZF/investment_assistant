import { NextResponse } from 'next/server'
import { StrategyMonitor } from '@/lib/strategy-monitor'

export async function GET() {
  try {
    const monitor = new StrategyMonitor()
    const summary = await monitor.getSummaryReport()
    return NextResponse.json(summary)
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Failed to get summary', message: error.message },
      { status: 500 }
    )
  }
}
