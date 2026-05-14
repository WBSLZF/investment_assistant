/**
 * 纸面交易API
 * GET /api/paper-trading/performance - 获取交易绩效
 * GET /api/paper-trading/positions - 获取持仓
 * POST /api/paper-trading/execute - 执行交易
 * POST /api/paper-trading/reconciliation - 每日对账
 */

import { NextResponse } from 'next/server'
import { PaperTradingEngine } from '@/lib/paper-trading-engine'

const engine = new PaperTradingEngine()

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint')
    const strategyId = searchParams.get('strategyId')
    
    switch (endpoint) {
      case 'performance':
        const performance = await engine.calculatePerformance(strategyId || undefined)
        return NextResponse.json(performance)
      
      case 'positions':
        const positions = await engine.getPositions(strategyId || undefined)
        return NextResponse.json(positions)
      
      case 'history':
        const limit = parseInt(searchParams.get('limit') || '50')
        const history = await engine.getTradeHistory(strategyId || undefined, limit)
        return NextResponse.json(history)
      
      case 'equity-curve':
        const curve = await engine.getEquityCurve(strategyId || undefined)
        return NextResponse.json(curve)
      
      default:
        return NextResponse.json(
          { error: 'Invalid endpoint' },
          { status: 400 }
        )
    }
  } catch (error: any) {
    console.error('Paper trading API failed:', error)
    return NextResponse.json(
      { error: 'Failed to process request', message: error.message },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { action } = body
    
    if (action === 'execute') {
      const { signal, capital } = body
      
      if (!signal) {
        return NextResponse.json(
          { error: 'Signal is required' },
          { status: 400 }
        )
      }
      
      const trade = await engine.executePaperTrade(signal, capital)
      return NextResponse.json(trade)
    }
    
    if (action === 'reconciliation') {
      await engine.dailyReconciliation()
      return NextResponse.json({ success: true, message: 'Reconciliation completed' })
    }
    
    if (action === 'reset') {
      const { strategyId } = body
      await engine.resetPaperTrading(strategyId || undefined)
      return NextResponse.json({ success: true, message: 'Paper trading reset' })
    }
    
    return NextResponse.json(
      { error: 'Invalid action' },
      { status: 400 }
    )
  } catch (error: any) {
    console.error('Paper trading POST failed:', error)
    return NextResponse.json(
      { error: 'Failed to process request', message: error.message },
      { status: 500 }
    )
  }
}
