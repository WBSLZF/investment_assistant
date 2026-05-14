import { NextRequest, NextResponse } from 'next/server'
import { 
  getCryptoFearGreedIndex, 
  getCNNFearGreedIndex,
  calculateTechnicalFearGreed,
  getCompositeFearGreedIndex,
  generateFearGreedHistory
} from '@/lib/fear-greed-calculator'

// 获取恐慌指数历史
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const source = searchParams.get('source') || 'composite' // composite | cnn | crypto | technical
    
    console.log(`[Fear/Greed API] Fetching data from source: ${source}`)
    
    let result
    
    switch (source) {
      case 'cnn':
        result = await getCNNFearGreedIndex()
        break
      case 'crypto':
        result = await getCryptoFearGreedIndex()
        break
      case 'technical':
        result = await calculateTechnicalFearGreed()
        break
      case 'composite':
      default:
        result = await getCompositeFearGreedIndex()
        break
    }
    
    if (!result) {
      // 如果API获取失败，使用模拟数据
      console.log('[Fear/Greed API] Using fallback data')
      const history = generateFearGreedHistory(7)
      result = history[history.length - 1]
    }
    
    // 生成历史数据用于图表展示
    const history = generateFearGreedHistory(30)
    
    return NextResponse.json({
      current: result,
      history: history,
      source: source
    })
    
  } catch (error) {
    console.error('Error fetching fear/greed index:', error)
    // 返回模拟数据避免前端报错
    const history = generateFearGreedHistory(30)
    return NextResponse.json({
      current: history[history.length - 1],
      history: history,
      source: 'fallback'
    })
  }
}

// 提交新的恐慌指数（手动输入）
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { value, label: customLabel } = body

    if (typeof value !== 'number' || value < 0 || value > 100) {
      return NextResponse.json(
        { error: 'Value must be a number between 0 and 100' },
        { status: 400 }
      )
    }

    // 根据值确定标签
    let label: string
    if (customLabel) {
      label = customLabel
    } else if (value <= 20) {
      label = '极度恐慌'
    } else if (value <= 40) {
      label = '恐慌'
    } else if (value <= 60) {
      label = '中性'
    } else if (value <= 80) {
      label = '贪婪'
    } else {
      label = '极度贪婪'
    }

    const newIndex = {
      id: String(Date.now()),
      value,
      label,
      timestamp: new Date().toISOString(),
      source: 'Manual Input'
    }
    
    console.log('[Fear/Greed API] Added manual index:', newIndex)
    
    return NextResponse.json(newIndex)
  } catch (error) {
    console.error('Error creating fear/greed index:', error)
    return NextResponse.json(
      { error: 'Failed to create fear/greed index' },
      { status: 500 }
    )
  }
}