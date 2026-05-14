import { NextResponse } from 'next/server'
import { StrategyMonitor } from '@/lib/strategy-monitor'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const strategyId = searchParams.get('strategyId')
    const resolved = searchParams.get('resolved') === 'true'
    
    const monitor = new StrategyMonitor()
    const alerts = await monitor.getAlerts(strategyId || undefined, resolved)
    
    return NextResponse.json(alerts)
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Failed to get alerts', message: error.message },
      { status: 500 }
    )
  }
}
