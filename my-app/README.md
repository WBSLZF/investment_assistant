# 智能投资辅助系统

基于 Next.js 16 的全功能投资辅助系统，涵盖 A 股基金/ETF 技术分析、K线图回放复盘、PE/PB 估值分位、量化回测、市场情绪、利率监控等功能。

## ✨ 核心功能

### 基金/ETF 技术分析仪表板

核心功能模块，输入基金代码即可获得全方位技术分析：

| 功能 | 说明 |
|------|------|
| 🕯 **K线图 + 趋势线** | 基于净值估算的蜡烛图，支持手绘趋势线，日K/周K切换 |
| 📊 **多指标叠加** | 三态切换：关闭 → 叠加主图 → 独立图表，支持 MA/布林/MACD/RSI |
| ⏪ **回放复盘** | TradingView 风格 Bar Replay，逐日回放历史走势，所有指标联动重算 |
| 📈 **价格分位分析** | 当前价格在历史中的百分位，直观判断低估/合理/高估 |
| 🔍 **PE/PB 估值分位** | ETF 指数估值分位，3/5/10 年可选，含历史走势图 |
| 📊 **多基金对比** | 以基准 100 标准化对比多只基金走势 |
| 🔄 **实时估算净值** | QDII 基金今日估算值（天天基金数据源） |

### 回放复盘系统

模拟 TradingView Bar Replay 功能，帮助复盘历史走势：

- ▶️ **自动播放**：4档速度（慢/中/快/极速）
- ⏮⏭ **单步前进/后退**：逐日回溯
- 📊 **进度条**：拖拽跳转任意日期
- 📈 **指标联动**：所有指标（MA/MACD/RSI/布林带）只基于截至当前回放日期的数据重新计算
- ⌨️ **快捷键**：`Shift+↓` 播放/暂停，`Shift+→` 单步前进

### 指标三态切换

每个指标按钮有三种显示模式，点击循环切换：

| 状态 | 图标 | 说明 |
|------|------|------|
| 关闭 | — | 隐藏指标 |
| 叠加 📈 | 默认样式 | 指标叠加在 K线主图上 |
| 独立 📊 | 默认样式 | 指标在下方显示独立 Recharts 图表卡片 |

默认配置：均线=叠加，布林=关闭，MACD=独立，RSI=独立

### 量化交易系统

- 🤖 可视化策略构建器（均线交叉、MACD、RSI、多指标共振）
- 📊 历史回测引擎，计算收益率、最大回撤、夏普比率
- 🔔 实时交易信号生成与监控
- 💼 模拟持仓与交易记录管理

### 其他功能

- 🎚 **恐慌/贪婪指数**：记录市场情绪判断
- 💹 **全球利率监控**：美联储 / 中国央行基准利率对比
- 📰 **投资新闻聚合**：自动爬取政策新闻
- 📊 **量化研究台**：因子测试、异常检测、数据质量监控
- 🔍 **股票深度分析**：财报健康度、财务指标、K线技术分析

## 🛠️ 技术栈

| 类别 | 技术 |
|------|------|
| 框架 | Next.js 16 (App Router) |
| 语言 | TypeScript |
| UI | Shadcn UI + Tailwind CSS |
| K线图 | Lightweight Charts v5 |
| 图表 | Recharts v3 |
| 数据库 | SQLite + Prisma ORM |
| 爬虫 | Axios + Cheerio |
| 数据源 | 天天基金 / 东方财富 / Yahoo Finance |

## 🚀 快速开始

```bash
cd investment-assistant/my-app
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

访问 http://localhost:3000 查看应用。

## 📁 项目结构

```
my-app/
├── app/
│   ├── api/                    # 20+ API 路由
│   │   ├── cn-fund-search/     # 基金搜索 & 历史数据
│   │   ├── etf-hist/           # ETF OHLCV 行情
│   │   ├── etf-pe-pb/          # PE/PB 估值分位
│   │   ├── stock/              # 股票分析
│   │   ├── backtest/           # 回测引擎
│   │   ├── signals/            # 交易信号
│   │   ├── fear-greed/         # 恐慌指数
│   │   ├── rates/              # 利率数据
│   │   ├── news/               # 新闻聚合
│   │   ├── factor-test/        # 因子测试
│   │   ├── anomaly-detect/     # 异常检测
│   │   ├── paper-trading/      # 模拟交易
│   │   └── strategy-monitor/   # 策略监控
│   ├── layout.tsx
│   └── page.tsx                # 首页（6大功能 Tab）
├── components/
│   ├── fund-technical-analysis.tsx    # 基金技术分析（回放+指标叠加）
│   ├── fund-candlestick-chart.tsx     # K线图 + 趋势线 + 指标叠加
│   ├── cn-fund-analyzer.tsx          # 基金净值分析
│   ├── cn-fund-search.tsx            # 基金搜索
│   ├── stock-analyzer.tsx            # 股票深度分析
│   ├── quant-trading.tsx             # 量化交易
│   ├── quant-research-console.tsx    # 量化研究台
│   ├── fear-greed-index.tsx          # 恐慌指数
│   ├── interest-rates.tsx            # 利率监控
│   ├── investment-news.tsx           # 新闻聚合
│   ├── data-source-monitor.tsx       # 数据源监控
│   ├── strategy-validation-dashboard.tsx # 策略验证
│   └── ui/                           # Shadcn UI 组件
├── lib/
│   ├── technical-indicators.ts       # 技术指标计算（MACD/RSI/EMA/BOLL）
│   ├── cn-fund-api.ts               # 基金数据 API 封装
│   ├── stock-api.ts                  # 股票数据 API
│   ├── backtest-engine.ts            # 回测引擎
│   ├── paper-trading-engine.ts       # 模拟交易引擎
│   ├── strategy-validator.ts         # 策略验证器
│   ├── factor-tester.ts              # 因子测试器
│   ├── factors.ts                    # 因子库
│   ├── anomaly-detector.ts           # 异常检测器
│   ├── fear-greed-calculator.ts      # 恐慌指数计算
│   ├── scraper.ts                    # 新闻爬虫
│   └── prisma.ts                     # Prisma 客户端
├── prisma/
│   └── schema.prisma                 # 数据库模型
└── .env                              # 环境变量
```

## 🔧 开发命令

```bash
npm run dev          # 开发模式
npm run build        # 构建生产版本
npm start            # 启动生产服务器
npx prisma studio    # 数据库管理界面
npx prisma migrate dev  # 数据库迁移
```

## 📝 注意事项

1. **数据源**：A 股基金数据来自天天基金/东方财富，美股来自 Yahoo Finance
2. **ETF K线**：ETF 使用真实 OHLCV 行情（东方财富前复权），普通基金基于净值估算
3. **回放指标**：回放模式下所有技术指标基于截至当前日期的数据重新计算，真实还原"看不到未来"的复盘体验
4. **免责声明**：本系统仅供学习和参考，不构成任何投资建议

## 📄 许可证

MIT License