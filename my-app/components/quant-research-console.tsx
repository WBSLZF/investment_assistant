'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { 
  TrendingUp, 
  TrendingDown, 
  AlertCircle, 
  CheckCircle2, 
  XCircle,
  BarChart3,
  Activity,
  Calendar,
  Zap
} from 'lucide-react'

/**
 * 策略研发控制台
 * 可视化展示因子测试、策略验证、异象检测结果
 */
export default function QuantResearchConsole() {
  const [symbol, setSymbol] = useState('AAPL')
  const [loading, setLoading] = useState(false)
  const [factorTestResult, setFactorTestResult] = useState<any>(null)
  const [strategyValidationResult, setStrategyValidationResult] = useState<any>(null)
  const [anomalyResult, setAnomalyResult] = useState<any>(null)

  // 因子测试
  const handleFactorTest = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/factor-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbol })
      })
      const data = await response.json()
      setFactorTestResult(data)
    } catch (error) {
      console.error('Factor test error:', error)
    } finally {
      setLoading(false)
    }
  }

  // 策略验证
  const handleStrategyValidation = async (strategyType: string) => {
    setLoading(true)
    try {
      const response = await fetch('/api/strategy-validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          symbol, 
          strategyType,
          validationConfig: {
            trainRatio: 0.6,
            validationRatio: 0.2
          }
        })
      })
      const data = await response.json()
      setStrategyValidationResult(data)
    } catch (error) {
      console.error('Strategy validation error:', error)
    } finally {
      setLoading(false)
    }
  }

  // 异象检测
  const handleAnomalyDetection = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/anomaly-detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbol })
      })
      const data = await response.json()
      setAnomalyResult(data)
    } catch (error) {
      console.error('Anomaly detection error:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* 头部 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">量化策略研发控制台</h1>
          <p className="text-muted-foreground mt-2">
            系统化挖掘、测试和验证量化交易策略
          </p>
        </div>
        <Badge variant="outline" className="text-lg px-4 py-2">
          <Activity className="w-4 h-4 mr-2" />
          {symbol}
        </Badge>
      </div>

      {/* 股票选择 */}
      <Card>
        <CardHeader>
          <CardTitle>选择标的</CardTitle>
          <CardDescription>输入股票或基金代码进行分析</CardDescription>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge variant="outline" className="cursor-pointer hover:bg-slate-100" onClick={() => setSymbol('AAPL')}>
              AAPL
            </Badge>
            <Badge variant="outline" className="cursor-pointer hover:bg-slate-100" onClick={() => setSymbol('VOO')}>
              VOO (标普500)
            </Badge>
            <Badge variant="outline" className="cursor-pointer hover:bg-slate-100" onClick={() => setSymbol('QQQ')}>
              QQQ (纳斯达克)
            </Badge>
            <Badge variant="outline" className="cursor-pointer hover:bg-slate-100" onClick={() => setSymbol('SPY')}>
              SPY (标普500)
            </Badge>
            <Badge variant="outline" className="cursor-pointer hover:bg-slate-100" onClick={() => setSymbol('ARKK')}>
              ARKK (创新ETF)
            </Badge>
            <Badge variant="outline" className="cursor-pointer hover:bg-slate-100" onClick={() => setSymbol('GLD')}>
              GLD (黄金ETF)
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex gap-4">
          <div className="flex-1">
            <Label htmlFor="symbol">股票/基金代码</Label>
            <Input
              id="symbol"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              placeholder="如: AAPL, VOO, QQQ, 000001.SS"
              className="mt-1"
            />
            <p className="text-xs text-muted-foreground mt-1">
              支持美股、ETF基金和A股指数
            </p>
          </div>
          <div className="flex items-end gap-2">
            <Button onClick={handleFactorTest} disabled={loading}>
              测试因子
            </Button>
            <Button onClick={handleAnomalyDetection} disabled={loading}>
              检测异象
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 主内容区 */}
      <Tabs defaultValue="factors" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="factors">
            <BarChart3 className="w-4 h-4 mr-2" />
            因子测试
          </TabsTrigger>
          <TabsTrigger value="strategies">
            <Zap className="w-4 h-4 mr-2" />
            策略验证
          </TabsTrigger>
          <TabsTrigger value="anomalies">
            <Calendar className="w-4 h-4 mr-2" />
            市场异象
          </TabsTrigger>
        </TabsList>

        {/* 因子测试面板 */}
        <TabsContent value="factors" className="space-y-4">
          {factorTestResult ? (
            <>
              {/* 概览 */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>测试因子数</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold">
                      {factorTestResult.summary?.totalFactorsTested || 0}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>有效因子数</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-green-600">
                      {factorTestResult.summary?.effectiveFactorsCount || 0}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>最佳因子</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-lg font-semibold">
                      {factorTestResult.summary?.bestFactor || '-'}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>最佳IC值</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-blue-600">
                      {factorTestResult.summary?.bestFactorIC?.toFixed(3) || '-'}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* 因子详细列表 */}
              <Card>
                <CardHeader>
                  <CardTitle>因子测试报告</CardTitle>
                  <CardDescription>
                    数据期间: {factorTestResult.dataPeriod?.start} 至 {factorTestResult.dataPeriod?.end}
                    （{factorTestResult.dataPeriod?.days} 天）
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {factorTestResult.reports?.map((report: any) => (
                      <FactorCard key={report.factorName} report={report} />
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* 有效因子摘要 */}
              {factorTestResult.effectiveFactors?.length > 0 && (
                <Alert>
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertTitle>有效因子总结</AlertTitle>
                  <AlertDescription>
                    发现 {factorTestResult.effectiveFactors.length} 个有效因子，建议用于构建多因子策略：
                    <div className="mt-2 flex flex-wrap gap-2">
                      {factorTestResult.effectiveFactors.map((f: any) => (
                        <Badge key={f.factorName} variant="secondary">
                          {f.factorName} (IC: {f.ic.toFixed(3)})
                        </Badge>
                      ))}
                    </div>
                  </AlertDescription>
                </Alert>
              )}
            </>
          ) : (
            <Card>
              <CardContent className="pt-6 text-center text-muted-foreground">
                点击"测试因子"按钮开始分析
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* 策略验证面板 */}
        <TabsContent value="strategies" className="space-y-4">
          {/* 策略选择 */}
          <Card>
            <CardHeader>
              <CardTitle>选择策略</CardTitle>
              <CardDescription>点击策略进行验证</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <Button 
                variant="outline" 
                onClick={() => handleStrategyValidation('52week')}
                disabled={loading}
              >
                52周高点突破
              </Button>
              <Button 
                variant="outline" 
                onClick={() => handleStrategyValidation('ma_cross')}
                disabled={loading}
              >
                均线交叉
              </Button>
              <Button 
                variant="outline" 
                onClick={() => handleStrategyValidation('macd')}
                disabled={loading}
              >
                MACD
              </Button>
              <Button 
                variant="outline" 
                onClick={() => handleStrategyValidation('rsi')}
                disabled={loading}
              >
                RSI
              </Button>
              <Button 
                variant="outline" 
                onClick={() => handleStrategyValidation('multi_factor')}
                disabled={loading}
              >
                多因子
              </Button>
              <Button 
                variant="outline" 
                onClick={() => handleStrategyValidation('combined')}
                disabled={loading}
              >
                多指标共振
              </Button>
            </CardContent>
          </Card>

          {/* 验证结果 */}
          {strategyValidationResult && (
            <StrategyValidationReport report={strategyValidationResult.report} />
          )}
        </TabsContent>

        {/* 市场异象面板 */}
        <TabsContent value="anomalies" className="space-y-4">
          {anomalyResult ? (
            <>
              {/* 异象概览 */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>发现异象</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold">
                      {anomalyResult.summary?.totalAnomaliesFound || 0}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>统计显著</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-green-600">
                      {anomalyResult.summary?.significantCount || 0}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>平均置信度</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-blue-600">
                      {((anomalyResult.summary?.avgConfidence || 0) * 100).toFixed(1)}%
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>平均盈利性</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-purple-600">
                      {((anomalyResult.summary?.avgProfitability || 0) * 100).toFixed(2)}%
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* 异象详细列表 */}
              <Card>
                <CardHeader>
                  <CardTitle>检测到的市场异象</CardTitle>
                  <CardDescription>
                    数据期间: {anomalyResult.dataPeriod?.start} 至 {anomalyResult.dataPeriod?.end}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {anomalyResult.anomalies?.map((anomaly: any, idx: number) => (
                      <AnomalyCard key={idx} anomaly={anomaly} />
                    ))}
                  </div>
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent className="pt-6 text-center text-muted-foreground">
                点击"检测异象"按钮开始扫描
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

/**
 * 因子卡片组件
 */
function FactorCard({ report }: { report: any }) {
  const getRecommendationColor = (rec: string) => {
    switch (rec) {
      case 'strong_buy': return 'bg-green-100 text-green-800 border-green-300'
      case 'buy': return 'bg-blue-100 text-blue-800 border-blue-300'
      case 'neutral': return 'bg-yellow-100 text-yellow-800 border-yellow-300'
      case 'avoid': return 'bg-red-100 text-red-800 border-red-300'
      default: return 'bg-gray-100 text-gray-800 border-gray-300'
    }
  }

  const getRecommendationText = (rec: string) => {
    switch (rec) {
      case 'strong_buy': return '强推荐'
      case 'buy': return '推荐'
      case 'neutral': return '中性'
      case 'avoid': return '避免'
      default: return rec
    }
  }

  return (
    <div className="border rounded-lg p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="font-semibold text-lg">{report.factorName}</h3>
          <p className="text-sm text-muted-foreground mt-1">{report.reason}</p>
        </div>
        <Badge className={getRecommendationColor(report.recommendation)}>
          {getRecommendationText(report.recommendation)}
        </Badge>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
        <div>
          <div className="text-xs text-muted-foreground">IC值</div>
          <div className={`text-lg font-bold ${report.ic > 0 ? 'text-green-600' : 'text-red-600'}`}>
            {report.ic.toFixed(3)}
          </div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">IC-IR</div>
          <div className="text-lg font-bold">{report.icIR.toFixed(2)}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">单调性</div>
          <div className="text-lg font-bold">{(report.monotonicity * 100).toFixed(1)}%</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">统计显著</div>
          <div className="flex items-center gap-1">
            {report.isSignificant ? (
              <CheckCircle2 className="w-5 h-5 text-green-600" />
            ) : (
              <XCircle className="w-5 h-5 text-red-600" />
            )}
            <span className="text-sm">(p={report.pValue.toFixed(3)})</span>
          </div>
        </div>
      </div>

      <div className="mt-3 pt-3 border-t">
        <div className="text-xs text-muted-foreground mb-1">多空收益</div>
        <div className="flex items-center gap-2">
          {report.longShortReturn > 0 ? (
            <TrendingUp className="w-4 h-4 text-green-600" />
          ) : (
            <TrendingDown className="w-4 h-4 text-red-600" />
          )}
          <span className={`font-semibold ${report.longShortReturn > 0 ? 'text-green-600' : 'text-red-600'}`}>
            {(report.longShortReturn * 100).toFixed(2)}%
          </span>
          <span className="text-xs text-muted-foreground">
            (Top: {(report.topQuantileReturn * 100).toFixed(2)}% vs Bottom: {(report.bottomQuantileReturn * 100).toFixed(2)}%)
          </span>
        </div>
      </div>
    </div>
  )
}

/**
 * 策略验证报告组件
 */
function StrategyValidationReport({ report }: { report: any }) {
  const getRatingColor = (rating: string) => {
    switch (rating) {
      case 'excellent': return 'bg-green-100 text-green-800 border-green-300'
      case 'good': return 'bg-blue-100 text-blue-800 border-blue-300'
      case 'fair': return 'bg-yellow-100 text-yellow-800 border-yellow-300'
      case 'poor': return 'bg-red-100 text-red-800 border-red-300'
      default: return 'bg-gray-100 text-gray-800 border-gray-300'
    }
  }

  const getRatingText = (rating: string) => {
    switch (rating) {
      case 'excellent': return '优秀'
      case 'good': return '良好'
      case 'fair': return '一般'
      case 'poor': return '差'
      default: return rating
    }
  }

  return (
    <div className="space-y-4">
      {/* 评级和建议 */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>{report.strategyName}</CardTitle>
            <Badge className={getRatingColor(report.rating)} variant="outline">
              评级: {getRatingText(report.rating)}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Alert className={report.degradation.isOverfitted ? 'border-red-300' : 'border-green-300'}>
            {report.degradation.isOverfitted ? (
              <AlertCircle className="h-4 w-4" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            <AlertTitle>
              {report.degradation.isOverfitted ? '⚠️ 过拟合警告' : '✓ 验证通过'}
            </AlertTitle>
            <AlertDescription className="whitespace-pre-line">
              {report.recommendation}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* 样本内外对比 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">样本内表现</CardTitle>
            <CardDescription>
              {report.inSample.period.start} - {report.inSample.period.end}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <PerformanceMetric 
              label="夏普比率" 
              value={report.inSample.sharpeRatio.toFixed(2)} 
              isGood={report.inSample.sharpeRatio > 1}
            />
            <PerformanceMetric 
              label="年化收益" 
              value={(report.inSample.annualReturn * 100).toFixed(2) + '%'} 
              isGood={report.inSample.annualReturn > 0.1}
            />
            <PerformanceMetric 
              label="最大回撤" 
              value={(report.inSample.maxDrawdown * 100).toFixed(2) + '%'} 
              isGood={report.inSample.maxDrawdown < 0.2}
            />
            <PerformanceMetric 
              label="胜率" 
              value={(report.inSample.winRate * 100).toFixed(1) + '%'} 
              isGood={report.inSample.winRate > 0.5}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">样本外表现</CardTitle>
            <CardDescription>
              {report.outOfSample.period.start} - {report.outOfSample.period.end}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <PerformanceMetric 
              label="夏普比率" 
              value={report.outOfSample.sharpeRatio.toFixed(2)} 
              isGood={report.outOfSample.sharpeRatio > 1}
            />
            <PerformanceMetric 
              label="年化收益" 
              value={(report.outOfSample.annualReturn * 100).toFixed(2) + '%'} 
              isGood={report.outOfSample.annualReturn > 0.1}
            />
            <PerformanceMetric 
              label="最大回撤" 
              value={(report.outOfSample.maxDrawdown * 100).toFixed(2) + '%'} 
              isGood={report.outOfSample.maxDrawdown < 0.2}
            />
            <PerformanceMetric 
              label="胜率" 
              value={(report.outOfSample.winRate * 100).toFixed(1) + '%'} 
              isGood={report.outOfSample.winRate > 0.5}
            />
          </CardContent>
        </Card>
      </div>

      {/* 性能衰减 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">性能衰减分析</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div>
            <div className="text-sm text-muted-foreground">夏普比率下降</div>
            <div className={`text-2xl font-bold ${report.degradation.sharpeRatioDrop < 0.3 ? 'text-green-600' : 'text-red-600'}`}>
              {(report.degradation.sharpeRatioDrop * 100).toFixed(1)}%
            </div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">收益率下降</div>
            <div className={`text-2xl font-bold ${report.degradation.returnDrop < 0.3 ? 'text-green-600' : 'text-red-600'}`}>
              {(report.degradation.returnDrop * 100).toFixed(1)}%
            </div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">回撤增加</div>
            <div className="text-2xl font-bold">
              {(report.degradation.maxDrawdownIncrease * 100).toFixed(1)}%
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 前推回测 */}
      {report.walkForward && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">前推回测结果</CardTitle>
            <CardDescription>滚动训练和测试的平均表现</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <div className="text-sm text-muted-foreground">平均夏普</div>
              <div className="text-2xl font-bold">
                {report.walkForward.avgSharpeRatio.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground">平均收益</div>
              <div className="text-2xl font-bold">
                {(report.walkForward.avgAnnualReturn * 100).toFixed(2)}%
              </div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground">平均回撤</div>
              <div className="text-2xl font-bold">
                {(report.walkForward.avgMaxDrawdown * 100).toFixed(2)}%
              </div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground">一致性</div>
              <div className="text-2xl font-bold text-blue-600">
                {(report.walkForward.consistency * 100).toFixed(1)}%
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

/**
 * 性能指标组件
 */
function PerformanceMetric({ label, value, isGood }: { label: string; value: string; isGood: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        <span className={`font-bold ${isGood ? 'text-green-600' : 'text-red-600'}`}>
          {value}
        </span>
        {isGood ? (
          <TrendingUp className="w-4 h-4 text-green-600" />
        ) : (
          <TrendingDown className="w-4 h-4 text-red-600" />
        )}
      </div>
    </div>
  )
}

/**
 * 异象卡片组件
 */
function AnomalyCard({ anomaly }: { anomaly: any }) {
  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'calendar': return <Calendar className="w-5 h-5" />
      case 'reversal': return <TrendingUp className="w-5 h-5" />
      case 'volume': return <BarChart3 className="w-5 h-5" />
      default: return <Activity className="w-5 h-5" />
    }
  }

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'calendar': return 'text-blue-600 bg-blue-50'
      case 'reversal': return 'text-green-600 bg-green-50'
      case 'volume': return 'text-purple-600 bg-purple-50'
      default: return 'text-gray-600 bg-gray-50'
    }
  }

  return (
    <div className="border rounded-lg p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-lg ${getTypeColor(anomaly.anomalyType)}`}>
          {getTypeIcon(anomaly.anomalyType)}
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold">{anomaly.name}</h3>
            {anomaly.isSignificant && (
              <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300">
                统计显著
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mb-3">{anomaly.description}</p>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <div className="text-xs text-muted-foreground">置信度</div>
              <div className="text-lg font-bold text-blue-600">
                {(anomaly.confidence * 100).toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">盈利能力</div>
              <div className={`text-lg font-bold ${anomaly.profitability > 0 ? 'text-green-600' : 'text-red-600'}`}>
                {(anomaly.profitability * 100).toFixed(2)}%
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">p值</div>
              <div className="text-lg font-bold">
                {anomaly.significance.toFixed(4)}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">样本量</div>
              <div className="text-lg font-bold">
                {anomaly.sampleSize}
              </div>
            </div>
          </div>

          {/* 详细信息 */}
          {anomaly.details && Object.keys(anomaly.details).length > 0 && (
            <div className="mt-3 pt-3 border-t">
              <div className="text-xs text-muted-foreground mb-2">详细信息</div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                {Object.entries(anomaly.details).map(([key, value]: [string, any]) => (
                  <div key={key} className="flex justify-between">
                    <span className="text-muted-foreground">{key}:</span>
                    <span className="font-medium">
                      {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
