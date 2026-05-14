import { StockAnalyzer } from '@/components/stock-analyzer'
import { FearGreedIndex } from '@/components/fear-greed-index'
import { InterestRates } from '@/components/interest-rates'
import { InvestmentNews } from '@/components/investment-news'
import { QuantTrading } from '@/components/quant-trading'
import QuantResearchConsole from '@/components/quant-research-console'
import { CNFundAnalyzer } from '@/components/cn-fund-analyzer'
import { DataSourceMonitor } from '@/components/data-source-monitor'
import { StrategyValidationDashboard } from '@/components/strategy-validation-dashboard'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { TrendingUp, Activity, DollarSign, Newspaper, Cpu, FlaskConical, Wallet, Shield, BarChart3 } from 'lucide-react'

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-2">
            智能投资辅助系统
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            股票分位数分析 · 市场情绪追踪 · 全球利率监控 · 投资新闻聚合 · 量化交易 · 策略研发
          </p>
        </div>

        {/* Dashboard Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                股票分析
              </CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">30/50/70</div>
              <p className="text-xs text-muted-foreground">
                分位数分析
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                情绪指数
              </CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">0-100</div>
              <p className="text-xs text-muted-foreground">
                恐慌/贪婪
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                利率监控
              </CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">US/CN</div>
              <p className="text-xs text-muted-foreground">
                实时更新
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                投资新闻
              </CardTitle>
              <Newspaper className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">实时</div>
              <p className="text-xs text-muted-foreground">
                市场动态
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                国内基金
              </CardTitle>
              <Wallet className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">公募基金</div>
              <p className="text-xs text-muted-foreground">
                支付宝基金
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                量化交易
              </CardTitle>
              <Cpu className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">AI策略</div>
              <p className="text-xs text-muted-foreground">
                回测/信号
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                策略研发
              </CardTitle>
              <FlaskConical className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">实验室</div>
              <p className="text-xs text-muted-foreground">
                因子/异象
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                数据源
              </CardTitle>
              <Shield className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">监控</div>
              <p className="text-xs text-muted-foreground">
                健康检查
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                策略验证
              </CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">实盘</div>
              <p className="text-xs text-muted-foreground">
                绩效追踪
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs defaultValue="stock" className="space-y-4">
          <TabsList className="grid w-full grid-cols-9 lg:w-[900px]">
            <TabsTrigger value="stock">股票分析</TabsTrigger>
            <TabsTrigger value="cnfund">国内基金</TabsTrigger>
            <TabsTrigger value="sentiment">情绪指数</TabsTrigger>
            <TabsTrigger value="rates">利率监控</TabsTrigger>
            <TabsTrigger value="news">投资新闻</TabsTrigger>
            <TabsTrigger value="quant">量化交易</TabsTrigger>
            <TabsTrigger value="research">策略研发</TabsTrigger>
            <TabsTrigger value="datasource">数据源</TabsTrigger>
            <TabsTrigger value="validation">策略验证</TabsTrigger>
          </TabsList>

          <TabsContent value="stock" className="space-y-4">
            <StockAnalyzer />
          </TabsContent>

          <TabsContent value="cnfund" className="space-y-4">
            <CNFundAnalyzer />
          </TabsContent>

          <TabsContent value="sentiment" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <FearGreedIndex />
              <Card>
                <CardHeader>
                  <CardTitle>情绪指数说明</CardTitle>
                  <CardDescription>
                    了解恐慌/贪婪指数的含义
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between p-2 bg-red-100 rounded">
                      <span className="font-medium text-red-800">0-20 极度恐慌</span>
                      <span className="text-sm text-red-600">市场极度悲观，可能是买入机会</span>
                    </div>
                    <div className="flex items-center justify-between p-2 bg-red-50 rounded">
                      <span className="font-medium text-red-700">21-40 恐慌</span>
                      <span className="text-sm text-red-600">市场情绪偏悲观</span>
                    </div>
                    <div className="flex items-center justify-between p-2 bg-yellow-50 rounded">
                      <span className="font-medium text-yellow-700">41-60 中性</span>
                      <span className="text-sm text-yellow-600">市场情绪平衡</span>
                    </div>
                    <div className="flex items-center justify-between p-2 bg-green-50 rounded">
                      <span className="font-medium text-green-700">61-80 贪婪</span>
                      <span className="text-sm text-green-600">市场情绪偏乐观</span>
                    </div>
                    <div className="flex items-center justify-between p-2 bg-green-100 rounded">
                      <span className="font-medium text-green-800">81-100 极度贪婪</span>
                      <span className="text-sm text-green-600">市场极度乐观，可能需要谨慎</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="rates" className="space-y-4">
            <InterestRates />
          </TabsContent>

          <TabsContent value="news" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <InvestmentNews />
              </div>
              <Card>
                <CardHeader>
                  <CardTitle>数据来源</CardTitle>
                  <CardDescription>
                    我们的新闻来源包括
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="p-3 bg-blue-50 rounded-lg">
                    <div className="font-medium text-blue-900">美联储</div>
                    <div className="text-sm text-blue-700">联邦储备委员会官方公告</div>
                  </div>
                  <div className="p-3 bg-red-50 rounded-lg">
                    <div className="font-medium text-red-900">中国央行</div>
                    <div className="text-sm text-red-700">中国人民银行货币政策</div>
                  </div>
                  <div className="p-3 bg-green-50 rounded-lg">
                    <div className="font-medium text-green-900">市场动态</div>
                    <div className="text-sm text-green-700">全球股市、债市、汇市新闻</div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="quant" className="space-y-4">
            <QuantTrading />
          </TabsContent>

          <TabsContent value="research" className="space-y-4">
            <QuantResearchConsole />
          </TabsContent>

          <TabsContent value="datasource" className="space-y-4">
            <DataSourceMonitor />
          </TabsContent>

          <TabsContent value="validation" className="space-y-4">
            <StrategyValidationDashboard />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  )
}