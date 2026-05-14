import { NextResponse } from 'next/server'
import { StrategyMonitor } from '@/lib/strategy-monitor'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const monitor = new StrategyMonitor()
    const strategies = await prisma.tradingStrategy.findMany({
      where: { isActive: true }
    })
    
    const healthStatuses = await Promise.all(
      strategies.map(s => monitor.updateHealthStatus(s.id))
    )
    
    return NextResponse.json(healthStatuses)
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Failed to get health status', message: error.message },
      { status: 500 }
    )
  }
}
