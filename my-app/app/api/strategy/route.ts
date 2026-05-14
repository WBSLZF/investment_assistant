import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

// 获取所有策略
export async function GET() {
  try {
    const strategies = await prisma.tradingStrategy.findMany({
      include: {
        backtests: {
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      },
      orderBy: { createdAt: 'desc' }
    })
    
    return NextResponse.json(strategies)
  } catch (error) {
    console.error('Error fetching strategies:', error)
    return NextResponse.json(
      { error: 'Failed to fetch strategies' },
      { status: 500 }
    )
  }
}

// 创建新策略
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, description, symbol, strategyType, parameters } = body
    
    if (!name || !symbol || !strategyType) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }
    
    const strategy = await prisma.tradingStrategy.create({
      data: {
        name,
        description,
        symbol,
        strategyType,
        parameters: JSON.stringify(parameters || {})
      }
    })
    
    return NextResponse.json(strategy)
  } catch (error) {
    console.error('Error creating strategy:', error)
    return NextResponse.json(
      { error: 'Failed to create strategy' },
      { status: 500 }
    )
  }
}

// 更新策略
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, name, description, parameters, isActive } = body
    
    if (!id) {
      return NextResponse.json(
        { error: 'Strategy ID is required' },
        { status: 400 }
      )
    }
    
    const strategy = await prisma.tradingStrategy.update({
      where: { id },
      data: {
        name,
        description,
        parameters: parameters ? JSON.stringify(parameters) : undefined,
        isActive
      }
    })
    
    return NextResponse.json(strategy)
  } catch (error) {
    console.error('Error updating strategy:', error)
    return NextResponse.json(
      { error: 'Failed to update strategy' },
      { status: 500 }
    )
  }
}

// 删除策略
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    
    if (!id) {
      return NextResponse.json(
        { error: 'Strategy ID is required' },
        { status: 400 }
      )
    }
    
    await prisma.tradingStrategy.delete({
      where: { id }
    })
    
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting strategy:', error)
    return NextResponse.json(
      { error: 'Failed to delete strategy' },
      { status: 500 }
    )
  }
}