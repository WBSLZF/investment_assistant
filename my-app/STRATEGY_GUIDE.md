# 量化交易策略开发指南

## 📚 目录

1. [架构概览](#架构概览)
2. [添加新的技术指标](#添加新的技术指标)
3. [创建新的交易策略](#创建新的交易策略)
4. [添加自定义因子](#添加自定义因子)
5. [实战示例](#实战示例)
6. [调试技巧](#调试技巧)

---

## 架构概览

当前量化交易系统的架构：

```
┌─────────────────────────────────────────────────┐
│           前端组件 (quant-trading.tsx)           │
│  - 策略管理 UI                                   │
│  - 回测界面                                      │
│  - 信号监控                                      │
└─────────────────┬───────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────┐
│              API 路由层                          │
│  - /api/strategy  (策略 CRUD)                   │
│  - /api/backtest  (回测执行)                    │
│  - /api/signals   (信号生成)                    │
└─────────────────┬───────────────────────────────┘
                  │
        ┌─────────┴─────────┐
        ▼                   ▼
┌───────────────┐   ┌──────────────────┐
│ 技术指标库     │   │   回测引擎        │
│ (indicators)  │   │ (backtest-engine) │
└───────────────┘   └──────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────┐
│              数据库 (Prisma)                     │
│  - TradingStrategy                               │
│  - BacktestResult                                │
│  - TradingSignal                                 │
└─────────────────────────────────────────────────┘
```

---

## 添加新的技术指标

### 步骤 1: 在 `lib/technical-indicators.ts` 中添加指标函数

```typescript
// 示例：添加 ATR (Average True Range) 指标
export function calculateATR(
  highs: number[],
  lows: number[],
  closes: number[],
  period: number = 14
): number[] {
  const atr: number[] = []
  const trueRanges: number[] = []
  
  for (let i = 1; i < closes.length; i++) {
    const tr1 = highs[i] - lows[i]
    const tr2 = Math.abs(highs[i] - closes[i - 1])
    const tr3 = Math.abs(lows[i] - closes[i - 1])
    
    trueRanges.push(Math.max(tr1, tr2, tr3))
  }
  
  // 使用 SMA 计算 ATR
  const atrValues = calculateSMA(trueRanges, period)
  
  // 前面补 NaN
  return [NaN, ...atrValues]
}

// 示例：添加 OBV (On-Balance Volume) 指标
export function calculateOBV(
  closes: number[],
  volumes: number[]
): number[] {
  const obv: number[] = [volumes[0]]
  
  for (let i = 1; i < closes.length; i++) {
    if (closes[i] > closes[i - 1]) {
      obv.push(obv[i - 1] + volumes[i])
    } else if (closes[i] < closes[i - 1]) {
      obv.push(obv[i - 1] - volumes[i])
    } else {
      obv.push(obv[i - 1])
    }
  }
  
  return obv
}
```

### 步骤 2: 导出新指标

```typescript
export {
  calculateATR,
  calculateOBV,
  // ... 其他指标
}
```

---

## 创建新的交易策略

### 方案 A: 基于单一指标的简单策略

```typescript
// 在 lib/technical-indicators.ts 中添加

/**
 * ATR突破策略
 * 当价格突破 N 倍 ATR 时产生信号
 */
export function generateATRBreakoutSignals(
  data: PriceData[],
  atrPeriod: number = 14,
  multiplier: number = 2
): Signal[] {
  const closes = data.map(d => d.close)
  const highs = data.map(d => d.high)
  const lows = data.map(d => d.low)
  
  const atr = calculateATR(highs, lows, closes, atrPeriod)
  const signals: Signal[] = []
  
  for (let i = atrPeriod; i < data.length; i++) {
    if (isNaN(atr[i])) continue
    
    const upperBand = closes[i - 1] + atr[i] * multiplier
    const lowerBand = closes[i - 1] - atr[i] * multiplier
    
    // 向上突破
    if (closes[i] > upperBand) {
      signals.push({
        date: data[i].date,
        type: 'BUY',
        price: closes[i],
        confidence: 0.7,
        reason: `价格突破 ${multiplier}倍ATR上轨`
      })
    }
    // 向下突破
    else if (closes[i] < lowerBand) {
      signals.push({
        date: data[i].date,
        type: 'SELL',
        price: closes[i],
        confidence: 0.7,
        reason: `价格突破 ${multiplier}倍ATR下轨`
      })
    }
  }
  
  return signals
}
```

### 方案 B: 基于多因子的复杂策略

```typescript
/**
 * 量价背离策略
 * 结合价格走势和成交量分析
 */
export function generateVolumeDivergenceSignals(
  data: PriceData[]
): Signal[] {
  const closes = data.map(d => d.close)
  const volumes = data.map(d => d.volume)
  
  const obv = calculateOBV(closes, volumes)
  const priceMA = calculateSMA(closes, 20)
  const obvMA = calculateSMA(obv, 20)
  
  const signals: Signal[] = []
  
  for (let i = 21; i < data.length; i++) {
    const priceTrend = closes[i] > priceMA[i] ? 'UP' : 'DOWN'
    const obvTrend = obv[i] > obvMA[i] ? 'UP' : 'DOWN'
    
    // 顶背离：价格创新高，OBV不创新高
    if (priceTrend === 'UP' && obvTrend === 'DOWN') {
      if (closes[i] > closes[i - 1] && obv[i] < obv[i - 1]) {
        signals.push({
          date: data[i].date,
          type: 'SELL',
          price: closes[i],
          confidence: 0.75,
          reason: '量价顶背离，价格创新高但成交量萎缩'
        })
      }
    }
    
    // 底背离：价格创新低，OBV不创新低
    if (priceTrend === 'DOWN' && obvTrend === 'UP') {
      if (closes[i] < closes[i - 1] && obv[i] > obv[i - 1]) {
        signals.push({
          date: data[i].date,
          type: 'BUY',
          price: closes[i],
          confidence: 0.75,
          reason: '量价底背离，价格创新低但成交量放大'
        })
      }
    }
  }
  
  return signals
}
```

### 步骤 3: 在前端添加策略类型

修改 `components/quant-trading.tsx`:

```typescript
const STRATEGY_TYPES = [
  { value: 'MA_CROSS', label: '均线交叉 (MA Cross)', description: '短期均线上穿/下穿长期均线产生买卖信号' },
  { value: 'MACD', label: 'MACD 指标', description: 'MACD线与信号线交叉产生买卖信号' },
  { value: 'RSI', label: 'RSI 超买超卖', description: 'RSI进入超买/超卖区域后反转产生信号' },
  { value: 'COMBINED', label: '多指标共振', description: '多个指标同时发出信号时产生交易信号' },
  // 新增策略
  { value: 'ATR_BREAKOUT', label: 'ATR 突破', description: '价格突破ATR波动区间时产生信号' },
  { value: 'VOLUME_DIVERGENCE', label: '量价背离', description: '价格与成交量走势背离时产生信号' }
]
```

### 步骤 4: 在 API 中集成新策略

修改 `app/api/backtest/route.ts` 和 `app/api/signals/route.ts`:

```typescript
// 在信号生成的 switch 语句中添加
switch (strategyType) {
  case 'MA_CROSS':
    signals = generateMACrossSignals(priceData, ...)
    break
  case 'MACD':
    signals = generateMACDSignals(priceData)
    break
  // ... 其他策略
  
  // 新增策略
  case 'ATR_BREAKOUT':
    signals = generateATRBreakoutSignals(
      priceData,
      parameters?.atrPeriod || 14,
      parameters?.multiplier || 2
    )
    break
  case 'VOLUME_DIVERGENCE':
    signals = generateVolumeDivergenceSignals(priceData)
    break
    
  default:
    signals = generateMACrossSignals(priceData)
}
```

---

## 添加自定义因子

### 创建因子库文件

创建 `lib/factors.ts`:

```typescript
import { PriceData } from './technical-indicators'

/**
 * 因子接口定义
 */
export interface Factor {
  name: string
  value: number
  category: 'technical' | 'fundamental' | 'sentiment' | 'macro'
}

/**
 * 技术因子
 */
export class TechnicalFactors {
  /**
   * 动量因子：过去N天的收益率
   */
  static momentum(data: PriceData[], period: number = 20): number {
    if (data.length < period + 1) return 0
    
    const currentPrice = data[data.length - 1].close
    const pastPrice = data[data.length - 1 - period].close
    
    return (currentPrice - pastPrice) / pastPrice
  }
  
  /**
   * 波动率因子：过去N天的标准差
   */
  static volatility(data: PriceData[], period: number = 20): number {
    if (data.length < period) return 0
    
    const returns = []
    const slice = data.slice(-period)
    
    for (let i = 1; i < slice.length; i++) {
      const ret = (slice[i].close - slice[i - 1].close) / slice[i - 1].close
      returns.push(ret)
    }
    
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length
    const variance = returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length
    
    return Math.sqrt(variance)
  }
  
  /**
   * 流动性因子：成交量相对变化
   */
  static liquidity(data: PriceData[], period: number = 20): number {
    if (data.length < period + 1) return 0
    
    const recentVolume = data.slice(-period).reduce((sum, d) => sum + d.volume, 0) / period
    const previousVolume = data.slice(-period * 2, -period).reduce((sum, d) => sum + d.volume, 0) / period
    
    return (recentVolume - previousVolume) / previousVolume
  }
}

/**
 * 情绪因子
 */
export class SentimentFactors {
  /**
   * 恐慌指数转换为因子
   */
  static fearGreedToFactor(fearGreedValue: number): number {
    // 将 0-100 转换为 -1 到 1 的因子
    return (fearGreedValue - 50) / 50
  }
}

/**
 * 组合因子计算器
 */
export class FactorCombiner {
  /**
   * 加权组合多个因子
   */
  static weightedCombination(
    factors: { value: number; weight: number }[]
  ): number {
    const totalWeight = factors.reduce((sum, f) => sum + f.weight, 0)
    const weightedSum = factors.reduce((sum, f) => sum + f.value * f.weight, 0)
    
    return weightedSum / totalWeight
  }
  
  /**
   * 标准化因子值到 [-1, 1] 范围
   */
  static normalize(value: number, min: number, max: number): number {
    if (max === min) return 0
    return 2 * (value - min) / (max - min) - 1
  }
}
```

### 使用因子创建策略

```typescript
/**
 * 多因子选股策略
 */
export function generateMultiFactorSignals(
  data: PriceData[],
  fearGreedIndex: number = 50
): Signal[] {
  const signals: Signal[] = []
  
  // 计算各个因子
  const momentum = TechnicalFactors.momentum(data, 20)
  const volatility = TechnicalFactors.volatility(data, 20)
  const liquidity = TechnicalFactors.liquidity(data, 20)
  const sentiment = SentimentFactors.fearGreedToFactor(fearGreedIndex)
  
  // 因子加权组合
  const combinedScore = FactorCombiner.weightedCombination([
    { value: momentum, weight: 0.4 },      // 动量权重40%
    { value: -volatility, weight: 0.2 },   // 低波动权重20%（负相关）
    { value: liquidity, weight: 0.2 },     // 流动性权重20%
    { value: sentiment, weight: 0.2 }      // 情绪权重20%
  ])
  
  // 根据综合得分生成信号
  if (combinedScore > 0.5) {
    signals.push({
      date: data[data.length - 1].date,
      type: 'BUY',
      price: data[data.length - 1].close,
      confidence: Math.min(combinedScore, 0.95),
      reason: `多因子得分: ${combinedScore.toFixed(2)} (动量${momentum.toFixed(2)}, 波动${volatility.toFixed(2)}, 流动性${liquidity.toFixed(2)})`
    })
  } else if (combinedScore < -0.5) {
    signals.push({
      date: data[data.length - 1].date,
      type: 'SELL',
      price: data[data.length - 1].close,
      confidence: Math.min(Math.abs(combinedScore), 0.95),
      reason: `多因子得分: ${combinedScore.toFixed(2)} (看空信号)`
    })
  }
  
  return signals
}
```

---

## 实战示例：网格交易策略

```typescript
/**
 * 网格交易策略
 * 在价格区间内设置多个买卖网格
 */
export interface GridTradingConfig {
  gridCount: number      // 网格数量
  lowerPrice: number     // 价格下限
  upperPrice: number     // 价格上限
  investmentPerGrid: number  // 每格投资金额
}

export function generateGridTradingSignals(
  data: PriceData[],
  config: GridTradingConfig
): Signal[] {
  const { gridCount, lowerPrice, upperPrice, investmentPerGrid } = config
  const gridSize = (upperPrice - lowerPrice) / gridCount
  
  const signals: Signal[] = []
  const gridLevels: number[] = []
  
  // 生成网格价位
  for (let i = 0; i <= gridCount; i++) {
    gridLevels.push(lowerPrice + i * gridSize)
  }
  
  // 记录已触发的网格
  const triggeredGrids = new Set<number>()
  
  for (let i = 1; i < data.length; i++) {
    const currentPrice = data[i].close
    const previousPrice = data[i - 1].close
    
    // 检查是否触发网格
    for (let j = 0; j < gridLevels.length; j++) {
      const gridPrice = gridLevels[j]
      
      // 价格向下穿过网格 - 买入
      if (previousPrice > gridPrice && currentPrice <= gridPrice) {
        if (!triggeredGrids.has(j)) {
          signals.push({
            date: data[i].date,
            type: 'BUY',
            price: gridPrice,
            confidence: 0.8,
            reason: `触发网格${j + 1}买入 (价格: ${gridPrice.toFixed(2)})`
          })
          triggeredGrids.add(j)
        }
      }
      
      // 价格向上穿过网格 - 卖出
      if (previousPrice < gridPrice && currentPrice >= gridPrice) {
        if (triggeredGrids.has(j - 1)) {
          signals.push({
            date: data[i].date,
            type: 'SELL',
            price: gridPrice,
            confidence: 0.8,
            reason: `触发网格${j + 1}卖出 (价格: ${gridPrice.toFixed(2)})`
          })
          triggeredGrids.delete(j - 1)
        }
      }
    }
  }
  
  return signals
}
```

---

## 调试技巧

### 1. 策略参数测试

```typescript
// 创建测试文件 lib/__tests__/strategy-test.ts
import { generateATRBreakoutSignals } from '../technical-indicators'
import { PriceData } from '../technical-indicators'

const mockData: PriceData[] = [
  { date: '2024-01-01', open: 100, high: 105, low: 99, close: 103, volume: 1000000 },
  { date: '2024-01-02', open: 103, high: 108, low: 102, close: 106, volume: 1200000 },
  // ... 更多数据
]

const signals = generateATRBreakoutSignals(mockData, 14, 2)
console.log('生成信号:', signals)
```

### 2. 回测参数优化

```typescript
// 批量测试不同参数组合
function optimizeParameters() {
  const results = []
  
  for (let period = 5; period <= 30; period += 5) {
    for (let multiplier = 1; multiplier <= 3; multiplier += 0.5) {
      const signals = generateATRBreakoutSignals(data, period, multiplier)
      const backtest = runBacktest(data, signals, config)
      
      results.push({
        period,
        multiplier,
        totalReturn: backtest.metrics.totalReturn,
        sharpeRatio: backtest.metrics.sharpeRatio
      })
    }
  }
  
  // 按夏普比率排序
  results.sort((a, b) => b.sharpeRatio - a.sharpeRatio)
  console.log('最优参数:', results[0])
}
```

### 3. 可视化因子

```typescript
// 在策略中输出因子值用于调试
export function generateSignalsWithDebug(data: PriceData[]): {
  signals: Signal[]
  debug: { date: string; factors: any }[]
} {
  const signals: Signal[] = []
  const debug: any[] = []
  
  for (let i = 0; i < data.length; i++) {
    const factors = {
      momentum: TechnicalFactors.momentum(data.slice(0, i + 1)),
      volatility: TechnicalFactors.volatility(data.slice(0, i + 1)),
      // ... 其他因子
    }
    
    debug.push({
      date: data[i].date,
      factors
    })
    
    // 生成信号逻辑...
  }
  
  return { signals, debug }
}
```

---

## 最佳实践

1. **模块化设计**: 每个策略独立成函数，便于测试和复用
2. **参数可配置**: 所有阈值和周期都应该作为参数传入
3. **异常处理**: 处理数据不足、NaN等边界情况
4. **性能优化**: 避免重复计算，缓存中间结果
5. **文档注释**: 详细说明策略逻辑、参数含义、适用场景

---

## 下一步

1. 阅读现有策略代码了解模式
2. 从简单的单指标策略开始
3. 逐步添加复杂因子和条件
4. 通过回测验证策略有效性
5. 不断优化参数和逻辑

祝您开发出优秀的量化策略！🚀
