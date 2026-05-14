import { NextResponse } from 'next/server'
import { PaperTradingEngine } from '@/lib/paper-trading-engine'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const strategyId = searchParams.get('strategyId')
    
    const engine = new PaperTradingEngine()
    const performance = await engine.calculatePerformance(strategyId || undefined)
    
    return NextResponse.json(performance)
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Failed to get performance', message: error.message },
      { status: 500 }
    )
  }
}
