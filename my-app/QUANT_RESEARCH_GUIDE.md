# 量化策略研发框架 - 使用指南

## 📚 概述

本系统新增了完整的量化策略研发和验证框架，帮助您系统化地挖掘、测试和部署量化交易策略。

## 🎯 核心功能模块

### 1. 因子测试框架 (`lib/factor-tester.ts`)

**功能**：评估单个因子的预测能力

**核心指标**：
- **IC值**（信息系数）：因子与未来收益的相关性
- **IC-IR**：IC的信息比率，衡量IC的稳定性
- **单调性**：因子值与收益是否单调相关
- **统计显著性**：t检验，p值
- **分位数收益**：最高分位vs最低分位的收益差

**使用示例**：

```typescript
import { FactorTester } from '@/lib/factor-tester'
import { TechnicalFactors } from '@/lib/factors'

// 计算动量因子的时间序列
const momentumValues = []
for (let i = 0; i < priceData.length; i++) {
  const slice = priceData.slice(0, i + 1)
  momentumValues.push(TechnicalFactors.momentum(slice, 20))
}

// 测试因子有效性
const report = FactorTester.testFactor(
  'momentum_20',
  momentumValues,
  priceData,
  {
    forwardPeriod: 1,  // 预测未来1天收益
    quantiles: 5,       // 分5个分位
    minSamples: 30
  }
)

console.log('IC值:', report.ic)
console.log('推荐:', report.recommendation)
console.log('原因:', report.reason)
```

**API调用**：

```bash
curl -X POST http://localhost:3000/api/factor-test \
  -H "Content-Type: application/json" \
  -d '{
    "symbol": "AAPL",
    "factors": ["momentum_20", "volatility", "skewness"],
    "forwardPeriod": 1
  }'
```

**响应示例**：

```json
{
  "success": true,
  "reports": [
    {
      "factorName": "momentum_20",
      "ic": 0.087,
      "icIR": 1.23,
      "monotonicity": 0.72,
      "isSignificant": true,
      "recommendation": "strong_buy",
      "reason": "IC值0.087表现优秀; IC稳定性强; 因子单调性优秀; 统计显著"
    }
  ],
  "effectiveFactors": [...],
  "summary": {
    "totalFactorsTested": 13,
    "effectiveFactorsCount": 5,
    "bestFactor": "momentum_20"
  }
}
```

---

### 2. 高级技术因子 (`lib/factors.ts`)

**新增因子**：

| 因子名称 | 含义 | 用途 |
|---------|------|------|
| `skewness` | 收益率偏度 | 识别极端收益倾向 |
| `kurtosis` | 收益率峰度 | 衡量尾部风险 |
| `maxDrawdown` | 最大回撤 | 风险评估 |
| `hurstExponent` | Hurst指数 | 判断趋势持续/均值回归 |
| `sharpeRatio` | 夏普比率 | 风险调整后收益 |
| `turnoverRate` | 换手率 | 流动性评估 |
| `priceAcceleration` | 价格加速度 | 动量变化率 |

**使用示例**：

```typescript
import { TechnicalFactors } from '@/lib/factors'

// Hurst指数判断市场特征
const hurst = TechnicalFactors.hurstExponent(priceData, 100)
if (hurst > 0.5) {
  console.log('趋势持续，适合动量策略')
} else if (hurst < 0.5) {
  console.log('均值回归，适合反转策略')
}

// 偏度判断极端收益风险
const skew = TechnicalFactors.skewness(priceData, 20)
if (skew < -0.5) {
  console.log('负偏严重，警惕大幅下跌风险')
}
```

---

### 3. 策略验证器 (`lib/strategy-validator.ts`)

**功能**：严格验证策略真实有效性，防止过拟合

**验证流程**：

1. **样本分割**：
   - 训练集（60%）：用于策略开发
   - 验证集（20%）：样本外测试
   - 测试集（20%）：最终验证

2. **前推回测**（Walk-Forward）：
   - 滚动训练窗口（默认1年）
   - 滚动测试窗口（默认3个月）
   - 模拟真实交易环境

3. **性能衰减检测**：
   - 夏普比率下降幅度
   - 收益率下降幅度
   - 最大回撤增加幅度
   - 判断是否过拟合

**使用示例**：

```typescript
import { StrategyValidator } from '@/lib/strategy-validator'
import { generate52WeekHighSignals } from '@/lib/52week-high-strategy'

const report = await StrategyValidator.validateStrategy(
  '52周高点策略',
  generate52WeekHighSignals,
  priceData,
  {
    trainRatio: 0.6,
    validationRatio: 0.2,
    walkForwardWindow: 252,
    walkForwardStep: 63
  }
)

console.log('样本内夏普:', report.inSample.sharpeRatio)
console.log('样本外夏普:', report.outOfSample.sharpeRatio)
console.log('是否过拟合:', report.degradation.isOverfitted)
console.log('策略评级:', report.rating)
```

**API调用**：

```bash
curl -X POST http://localhost:3000/api/strategy-validate \
  -H "Content-Type: application/json" \
  -d '{
    "symbol": "AAPL",
    "strategyType": "52week",
    "strategyParams": {
      "buyThreshold": 0.95,
      "sellThreshold": 0.80
    },
    "validationConfig": {
      "trainRatio": 0.6,
      "walkForwardWindow": 252
    }
  }'
```

**评级标准**：

- **Excellent**（优秀）：样本外夏普>1.5，最大回撤<15%，无过拟合
- **Good**（良好）：样本外夏普>1.0，最大回撤<25%
- **Fair**（一般）：样本外夏普>0，但表现平庸
- **Poor**（差）：样本外夏普为负或严重过拟合

---

### 4. 52周高点突破策略 (`lib/52week-high-strategy.ts`)

**理论基础**：

George & Hwang (2004) "The 52-Week High and Momentum Investing"

**核心逻辑**：

股票价格接近52周高点时，表示强劲动量，容易继续上涨

**三个版本**：

#### 基础版
```typescript
import { generate52WeekHighSignals } from '@/lib/52week-high-strategy'

const signals = generate52WeekHighSignals(priceData, {
  lookbackPeriod: 252,    // 52周
  buyThreshold: 0.95,     // 达到52周高点的95%时买入
  sellThreshold: 0.80,    // 跌破80%时卖出
  holdingPeriod: 60,      // 最长持仓60天
  minPriceLevel: 5        // 过滤低价股
})
```

#### 增强版（加入成交量和趋势确认）
```typescript
import { generateEnhanced52WeekHighSignals } from '@/lib/52week-high-strategy'

const signals = generateEnhanced52WeekHighSignals(priceData, config)
// 额外条件：
// - 成交量放大20%
// - 短期均线>长期均线
// - 趋势反转时卖出
```

#### 相对强度版（只在跑赢指数时买入）
```typescript
import { generate52WeekHighWithRelativeStrength } from '@/lib/52week-high-strategy'

const signals = generate52WeekHighWithRelativeStrength(
  stockData,
  indexData,  // 如S&P 500
  config
)
```

---

### 5. 市场异象检测器 (`lib/anomaly-detector.ts`)

**功能**：自动扫描历史数据，发现统计规律

**检测类型**：

#### 日历效应
- **周几效应**：某天收益显著高于其他天
- **月份效应**：某月收益显著高于其他月（如一月效应）
- **月初月末效应**：月初vs月末收益差异

#### 反转效应
- **短期反转**：5日输家未来5日跑赢赢家
- **中期反转**：20日输家未来20日跑赢赢家

#### 成交量异象
- 高成交量日后的平均收益 vs 正常成交量日

**使用示例**：

```typescript
import { AnomalyDetector } from '@/lib/anomaly-detector'

// 扫描所有异象
const anomalies = AnomalyDetector.scanAllAnomalies(priceData)

for (const anomaly of anomalies) {
  console.log(`发现${anomaly.name}:`)
  console.log(`描述: ${anomaly.description}`)
  console.log(`置信度: ${(anomaly.confidence * 100).toFixed(1)}%`)
  console.log(`盈利能力: ${(anomaly.profitability * 100).toFixed(2)}%`)
  console.log(`统计显著: ${anomaly.isSignificant}`)
}
```

**API调用**：

```bash
curl -X POST http://localhost:3000/api/anomaly-detect \
  -H "Content-Type: application/json" \
  -d '{
    "symbol": "AAPL",
    "anomalyTypes": ["calendar", "reversal", "volume"]
  }'
```

**输出示例**：

```json
{
  "anomalies": [
    {
      "anomalyType": "calendar",
      "name": "周几效应",
      "description": "周五平均收益最高(0.082%)，周一最低(-0.045%)",
      "confidence": 0.97,
      "profitability": 0.00127,
      "isSignificant": true,
      "details": {
        "bestDay": "周五",
        "worstDay": "周一"
      }
    }
  ]
}
```

---

## 🚀 完整工作流程

### 第一步：挖掘候选因子

```typescript
// 1. 测试所有因子
const allFactors = ['momentum_20', 'momentum_60', 'volatility', 
                    'skewness', 'hurst_exponent', 'sharpe_ratio']

const reports = await fetch('/api/factor-test', {
  method: 'POST',
  body: JSON.stringify({
    symbol: 'AAPL',
    factors: allFactors
  })
})

// 2. 筛选有效因子（IC > 0.05, 统计显著）
const effectiveFactors = reports.effectiveFactors
```

### 第二步：构建策略

```typescript
// 基于有效因子构建多因子策略
import { generateMultiFactorSignals } from '@/lib/example-strategies'

const signals = generateMultiFactorSignals(priceData, 50, {
  momentumWeight: 0.4,      // 使用测试出的有效因子
  volatilityWeight: 0.2,
  liquidityWeight: 0.2,
  sentimentWeight: 0.2,
  buyThreshold: 0.5
})
```

### 第三步：严格验证

```typescript
// 样本内外验证 + 前推回测
const validation = await fetch('/api/strategy-validate', {
  method: 'POST',
  body: JSON.stringify({
    symbol: 'AAPL',
    strategyType: 'multi_factor',
    validationConfig: {
      trainRatio: 0.6,
      walkForwardWindow: 252,
      walkForwardStep: 63
    }
  })
})

// 检查验证结果
if (validation.report.rating === 'excellent' && 
    !validation.report.degradation.isOverfitted) {
  console.log('策略验证通过，可以实盘！')
}
```

### 第四步：寻找异象增强

```typescript
// 检测市场异象
const anomalies = await fetch('/api/anomaly-detect', {
  method: 'POST',
  body: JSON.stringify({ symbol: 'AAPL' })
})

// 利用异象增强策略
// 例如：发现周五效应 → 只在周五交易
// 例如：发现5日反转 → 买入近5日跌幅最大的股票
```

---

## 📊 API接口总览

### 1. 因子测试 API

```
POST /api/factor-test
```

**请求**：
```json
{
  "symbol": "AAPL",
  "factors": ["momentum_20", "volatility"],
  "forwardPeriod": 1,
  "quantiles": 5
}
```

**响应**：因子测试报告，包括IC值、单调性、显著性等

---

### 2. 策略验证 API

```
POST /api/strategy-validate
```

**请求**：
```json
{
  "symbol": "AAPL",
  "strategyType": "52week",
  "strategyParams": { "buyThreshold": 0.95 },
  "validationConfig": { "trainRatio": 0.6 }
}
```

**响应**：完整验证报告，包括样本内外表现、前推回测、评级

---

### 3. 获取可用策略类型

```
GET /api/strategy-validate/types
```

**响应**：所有可用策略及其参数说明

---

### 4. 异象检测 API

```
POST /api/anomaly-detect
```

**请求**：
```json
{
  "symbol": "AAPL",
  "anomalyTypes": ["calendar", "reversal", "volume"]
}
```

**响应**：检测到的所有异象及其统计显著性

---

## 🎓 最佳实践

### ✅ 应该做的

1. **样本外测试**：永远不要只看样本内表现
2. **前推验证**：使用walk-forward测试模拟真实交易
3. **因子筛选**：优先使用IC>0.05且统计显著的因子
4. **简单优先**：参数少于5个，避免过度优化
5. **成本考虑**：回测时包含佣金和滑点

### ❌ 不应该做的

1. **数据窥探**：不要在全部数据上选因子，再用全部数据回测
2. **过度拟合**：调参到小数点后4位
3. **忽略交易成本**：高频策略尤其要注意
4. **盲目相信**：即使通过验证，也要小仓位试错
5. **黑盒交易**：不理解策略逻辑就实盘

---

## 📈 性能指标解读

### 因子测试指标

- **IC > 0.05**：因子有效
- **IC > 0.10**：因子优秀
- **IC-IR > 1.0**：因子稳定
- **单调性 > 0.6**：因子逻辑清晰
- **p值 < 0.05**：统计显著

### 策略验证指标

- **夏普比率**：
  - \> 2.0：优秀
  - \> 1.0：良好
  - < 0：无效

- **最大回撤**：
  - < 10%：优秀
  - < 20%：可接受
  - \> 30%：风险过高

- **样本外表现**：
  - 保持样本内90%以上：优秀
  - 保持70%以上：良好
  - 低于50%：过拟合

---

## 🔧 下一步开发建议

1. **添加前端UI**：可视化展示测试结果
2. **实时监控**：策略运行后的性能追踪
3. **参数优化**：网格搜索或贝叶斯优化
4. **机器学习集成**：自动特征工程
5. **风险管理**：仓位管理、止损逻辑

---

## 📚 参考文献

1. Jegadeesh & Titman (1993) "Returns to Buying Winners and Selling Losers"
2. George & Hwang (2004) "The 52-Week High and Momentum Investing"
3. Fama & French (1993) "Common Risk Factors in Returns on Stocks and Bonds"
4. Carhart (1997) "On Persistence in Mutual Fund Performance"

---

**开始使用**：

```bash
# 测试苹果股票的所有因子
curl -X POST http://localhost:3000/api/factor-test \
  -H "Content-Type: application/json" \
  -d '{"symbol": "AAPL"}'

# 验证52周高点策略
curl -X POST http://localhost:3000/api/strategy-validate \
  -H "Content-Type: application/json" \
  -d '{"symbol": "AAPL", "strategyType": "52week"}'

# 检测市场异象
curl -X POST http://localhost:3000/api/anomaly-detect \
  -H "Content-Type: application/json" \
  -d '{"symbol": "AAPL"}'
```

🎉 **祝您挖掘出有效的量化策略！**
