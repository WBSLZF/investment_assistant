/**
 * 资产数据库
 * 存储股票和基金的中文名称映射，支持中文搜索
 */

export interface AssetInfo {
  symbol: string        // 代码，如 AAPL, VOO
  name: string          // 中文名称
  nameEn: string        // 英文名称
  type: 'stock' | 'etf' | 'index' | 'bond' | 'commodity'
  market: 'US' | 'CN' | 'HK' | 'Global'
  category?: string     // 分类，如 "科技", "宽基", "行业"
  tags?: string[]       // 标签，用于搜索
}

/**
 * 常用资产数据库
 * 包含美股、ETF、A股指数等
 */
export const assetDatabase: AssetInfo[] = [
  // 美股科技巨头
  { symbol: 'AAPL', name: '苹果公司', nameEn: 'Apple Inc.', type: 'stock', market: 'US', category: '科技', tags: ['手机', 'iPhone', '消费电子'] },
  { symbol: 'MSFT', name: '微软', nameEn: 'Microsoft', type: 'stock', market: 'US', category: '科技', tags: ['软件', '云计算', 'AI'] },
  { symbol: 'GOOGL', name: '谷歌', nameEn: 'Alphabet', type: 'stock', market: 'US', category: '科技', tags: ['搜索', '广告', 'AI'] },
  { symbol: 'AMZN', name: '亚马逊', nameEn: 'Amazon', type: 'stock', market: 'US', category: '科技', tags: ['电商', '云计算', 'AWS'] },
  { symbol: 'TSLA', name: '特斯拉', nameEn: 'Tesla', type: 'stock', market: 'US', category: '科技', tags: ['电动车', '新能源', '马斯克'] },
  { symbol: 'META', name: 'Meta', nameEn: 'Meta Platforms', type: 'stock', market: 'US', category: '科技', tags: ['社交', 'Facebook', '元宇宙'] },
  { symbol: 'NVDA', name: '英伟达', nameEn: 'NVIDIA', type: 'stock', market: 'US', category: '科技', tags: ['芯片', 'AI', '显卡', 'GPU'] },
  { symbol: 'NFLX', name: '奈飞', nameEn: 'Netflix', type: 'stock', market: 'US', category: '科技', tags: ['视频', '流媒体', '娱乐'] },
  
  // 美股宽基ETF
  { symbol: 'VOO', name: '标普500ETF', nameEn: 'Vanguard S&P 500 ETF', type: 'etf', market: 'US', category: '宽基', tags: ['标普500', '大盘', '指数'] },
  { symbol: 'SPY', name: '标普500ETF-ProShares', nameEn: 'SPDR S&P 500 ETF', type: 'etf', market: 'US', category: '宽基', tags: ['标普500', '大盘', '指数'] },
  { symbol: 'IVV', name: '标普500ETF-iShares', nameEn: 'iShares Core S&P 500 ETF', type: 'etf', market: 'US', category: '宽基', tags: ['标普500', '大盘', '指数'] },
  { symbol: 'VTI', name: '全美股市ETF', nameEn: 'Vanguard Total Stock Market ETF', type: 'etf', market: 'US', category: '宽基', tags: ['全市场', '大盘', '中小盘'] },
  { symbol: 'QQQ', name: '纳斯达克100ETF', nameEn: 'Invesco QQQ Trust', type: 'etf', market: 'US', category: '宽基', tags: ['纳斯达克', '科技', '纳指100'] },
  { symbol: 'VT', name: '全球股市ETF', nameEn: 'Vanguard Total World Stock ETF', type: 'etf', market: 'Global', category: '宽基', tags: ['全球', '国际市场', '分散'] },
  
  // 行业ETF
  { symbol: 'XLK', name: '科技行业ETF', nameEn: 'Technology Select Sector SPDR Fund', type: 'etf', market: 'US', category: '行业', tags: ['科技', '行业', 'TMT'] },
  { symbol: 'XLF', name: '金融行业ETF', nameEn: 'Financial Select Sector SPDR Fund', type: 'etf', market: 'US', category: '行业', tags: ['金融', '银行', '保险'] },
  { symbol: 'XLV', name: '医疗行业ETF', nameEn: 'Health Care Select Sector SPDR Fund', type: 'etf', market: 'US', category: '行业', tags: ['医疗', '医药', '健康'] },
  { symbol: 'XLE', name: '能源行业ETF', nameEn: 'Energy Select Sector SPDR Fund', type: 'etf', market: 'US', category: '行业', tags: ['能源', '石油', '天然气'] },
  { symbol: 'XLI', name: '工业行业ETF', nameEn: 'Industrial Select Sector SPDR Fund', type: 'etf', market: 'US', category: '行业', tags: ['工业', '制造', '航空'] },
  { symbol: 'XLP', name: '消费必需品ETF', nameEn: 'Consumer Staples Select Sector SPDR Fund', type: 'etf', market: 'US', category: '行业', tags: ['消费', '必需品', '日用品'] },
  { symbol: 'XLY', name: '非必需消费ETF', nameEn: 'Consumer Discretionary Select Sector SPDR Fund', type: 'etf', market: 'US', category: '行业', tags: ['消费', '可选消费', '零售'] },
  { symbol: 'XLU', name: '公用事业ETF', nameEn: 'Utilities Select Sector SPDR Fund', type: 'etf', market: 'US', category: '行业', tags: ['公用事业', '电力', '水务'] },
  { symbol: 'XLRE', name: '房地产ETF', nameEn: 'Real Estate Select Sector SPDR Fund', type: 'etf', market: 'US', category: '行业', tags: ['房地产', 'REITs', '地产'] },
  { symbol: 'XLB', name: '原材料ETF', nameEn: 'Materials Select Sector SPDR Fund', type: 'etf', market: 'US', category: '行业', tags: ['原材料', '化工', '金属'] },
  { symbol: 'VGT', name: '信息技术ETF', nameEn: 'Vanguard Information Technology ETF', type: 'etf', market: 'US', category: '行业', tags: ['科技', 'IT', '软件'] },
  { symbol: 'VHT', name: '医疗保健ETF', nameEn: 'Vanguard Health Care ETF', type: 'etf', market: 'US', category: '行业', tags: ['医疗', '医药', '生物科技'] },
  { symbol: 'VCR', name: '消费服务ETF', nameEn: 'Vanguard Consumer Discretionary ETF', type: 'etf', market: 'US', category: '行业', tags: ['消费', '服务', '零售'] },
  
  // 主题ETF
  { symbol: 'ARKK', name: 'ARK创新ETF', nameEn: 'ARK Innovation ETF', type: 'etf', market: 'US', category: '主题', tags: ['创新', '科技', '颠覆性', '木头姐'] },
  { symbol: 'ARKQ', name: 'ARK自动科技ETF', nameEn: 'ARK Autonomous Technology & Robotics ETF', type: 'etf', market: 'US', category: '主题', tags: ['机器人', '自动化', '科技'] },
  { symbol: 'ARKW', name: 'ARK互联网ETF', nameEn: 'ARK Next Generation Internet ETF', type: 'etf', market: 'US', category: '主题', tags: ['互联网', '科技', '下一代'] },
  { symbol: 'ARKG', name: 'ARK基因科技ETF', nameEn: 'ARK Genomic Revolution ETF', type: 'etf', market: 'US', category: '主题', tags: ['基因', '生物科技', '医疗'] },
  { symbol: 'ARKF', name: 'ARK金融科技ETF', nameEn: 'ARK Fintech Innovation ETF', type: 'etf', market: 'US', category: '主题', tags: ['金融科技', '区块链', '数字支付'] },
  { symbol: 'SMH', name: '半导体ETF', nameEn: 'VanEck Semiconductor ETF', type: 'etf', market: 'US', category: '主题', tags: ['半导体', '芯片', '科技'] },
  { symbol: 'SOXX', name: '半导体ETF-iShares', nameEn: 'iShares Semiconductor ETF', type: 'etf', market: 'US', category: '主题', tags: ['半导体', '芯片', '科技'] },
  { symbol: 'BOTZ', name: '机器人AI ETF', nameEn: 'Global X Robotics & Artificial Intelligence ETF', type: 'etf', market: 'US', category: '主题', tags: ['机器人', 'AI', '人工智能'] },
  { symbol: 'CLOU', name: '云计算ETF', nameEn: 'Global X Cloud Computing ETF', type: 'etf', market: 'US', category: '主题', tags: ['云计算', 'SaaS', '科技'] },
  { symbol: 'LIT', name: '锂电池ETF', nameEn: 'Global X Lithium & Battery Tech ETF', type: 'etf', market: 'US', category: '主题', tags: ['锂电池', '新能源', '电动车'] },
  { symbol: 'TAN', name: '太阳能ETF', nameEn: 'Invesco Solar ETF', type: 'etf', market: 'US', category: '主题', tags: ['太阳能', '新能源', '清洁能源'] },
  { symbol: 'ICLN', name: '清洁能源ETF', nameEn: 'iShares Global Clean Energy ETF', type: 'etf', market: 'US', category: '主题', tags: ['清洁能源', '环保', '新能源'] },
  
  // 商品ETF
  { symbol: 'GLD', name: '黄金ETF', nameEn: 'SPDR Gold Shares', type: 'etf', market: 'US', category: '商品', tags: ['黄金', '贵金属', '避险'] },
  { symbol: 'IAU', name: '黄金ETF-iShares', nameEn: 'iShares Gold Trust', type: 'etf', market: 'US', category: '商品', tags: ['黄金', '贵金属', '避险'] },
  { symbol: 'SLV', name: '白银ETF', nameEn: 'iShares Silver Trust', type: 'etf', market: 'US', category: '商品', tags: ['白银', '贵金属'] },
  { symbol: 'USO', name: '原油ETF', nameEn: 'United States Oil Fund', type: 'etf', market: 'US', category: '商品', tags: ['原油', '石油', '能源'] },
  { symbol: 'UNG', name: '天然气ETF', nameEn: 'United States Natural Gas Fund', type: 'etf', market: 'US', category: '商品', tags: ['天然气', '能源'] },
  
  // 债券ETF
  { symbol: 'BND', name: '全美债券ETF', nameEn: 'Vanguard Total Bond Market ETF', type: 'etf', market: 'US', category: '债券', tags: ['债券', '固收', '分散'] },
  { symbol: 'AGG', name: '核心债券ETF', nameEn: 'iShares Core U.S. Aggregate Bond ETF', type: 'etf', market: 'US', category: '债券', tags: ['债券', '固收', '综合'] },
  { symbol: 'TLT', name: '长期国债ETF', nameEn: 'iShares 20+ Year Treasury Bond ETF', type: 'etf', market: 'US', category: '债券', tags: ['国债', '长期', '利率敏感'] },
  { symbol: 'IEF', name: '中期国债ETF', nameEn: 'iShares 7-10 Year Treasury Bond ETF', type: 'etf', market: 'US', category: '债券', tags: ['国债', '中期'] },
  { symbol: 'SHY', name: '短期国债ETF', nameEn: 'iShares 1-3 Year Treasury Bond ETF', type: 'etf', market: 'US', category: '债券', tags: ['国债', '短期', '现金替代'] },
  { symbol: 'LQD', name: '投资级公司债ETF', nameEn: 'iShares iBoxx $ Investment Grade Corporate Bond ETF', type: 'etf', market: 'US', category: '债券', tags: ['公司债', '投资级', '信用债'] },
  { symbol: 'HYG', name: '高收益债ETF', nameEn: 'iShares iBoxx $ High Yield Corporate Bond ETF', type: 'etf', market: 'US', category: '债券', tags: ['高收益债', '垃圾债', '信用债'] },
  { symbol: 'MUB', name: '市政债ETF', nameEn: 'iShares National Muni Bond ETF', type: 'etf', market: 'US', category: '债券', tags: ['市政债', '免税', '地方政府'] },
  
  // 国际ETF
  { symbol: 'VEA', name: '发达市场ETF', nameEn: 'Vanguard FTSE Developed Markets ETF', type: 'etf', market: 'Global', category: '国际', tags: ['发达市场', '欧洲', '日本', '国际'] },
  { symbol: 'VWO', name: '新兴市场ETF', nameEn: 'Vanguard FTSE Emerging Markets ETF', type: 'etf', market: 'Global', category: '国际', tags: ['新兴市场', '中国', '印度', '国际'] },
  { symbol: 'IEFA', name: '发达市场ETF-iShares', nameEn: 'iShares Core MSCI EAFE ETF', type: 'etf', market: 'Global', category: '国际', tags: ['发达市场', '欧洲', '亚太', '国际'] },
  { symbol: 'IEMG', name: '新兴市场ETF-iShares', nameEn: 'iShares Core MSCI Emerging Markets ETF', type: 'etf', market: 'Global', category: '国际', tags: ['新兴市场', '国际'] },
  { symbol: 'EWJ', name: '日本ETF', nameEn: 'iShares MSCI Japan ETF', type: 'etf', market: 'Global', category: '国际', tags: ['日本', '亚太', '国际'] },
  { symbol: 'EWZ', name: '巴西ETF', nameEn: 'iShares MSCI Brazil ETF', type: 'etf', market: 'Global', category: '国际', tags: ['巴西', '拉美', '新兴市场'] },
  { symbol: 'FXI', name: '中国大盘ETF', nameEn: 'iShares China Large-Cap ETF', type: 'etf', market: 'Global', category: '国际', tags: ['中国', '港股', 'H股'] },
  { symbol: 'ASHR', name: '中国A股ETF', nameEn: 'Xtrackers Harvest CSI 300 China A-Shares ETF', type: 'etf', market: 'Global', category: '国际', tags: ['中国', 'A股', '沪深300'] },
  { symbol: 'KWEB', name: '中国互联网ETF', nameEn: 'KraneShares CSI China Internet ETF', type: 'etf', market: 'Global', category: '国际', tags: ['中国', '互联网', '科技'] },
  
  // A股指数
  { symbol: '000001.SS', name: '上证指数', nameEn: 'SSE Composite Index', type: 'index', market: 'CN', category: '指数', tags: ['A股', '大盘', '上海'] },
  { symbol: '399001.SZ', name: '深证成指', nameEn: 'SZSE Component Index', type: 'index', market: 'CN', category: '指数', tags: ['A股', '大盘', '深圳'] },
  { symbol: '000300.SS', name: '沪深300', nameEn: 'CSI 300 Index', type: 'index', market: 'CN', category: '指数', tags: ['A股', '大盘', '蓝筹'] },
  { symbol: '000016.SS', name: '上证50', nameEn: 'SSE 50 Index', type: 'index', market: 'CN', category: '指数', tags: ['A股', '大盘', '蓝筹'] },
  { symbol: '399006.SZ', name: '创业板指', nameEn: 'ChiNext Index', type: 'index', market: 'CN', category: '指数', tags: ['A股', '创业板', '成长'] },
  { symbol: '000688.SS', name: '科创50', nameEn: 'STAR Market 50 Index', type: 'index', market: 'CN', category: '指数', tags: ['A股', '科创板', '科技'] },
  { symbol: '000905.SS', name: '中证500', nameEn: 'CSI 500 Index', type: 'index', market: 'CN', category: '指数', tags: ['A股', '中盘', '中小盘'] },
  { symbol: '000852.SS', name: '中证1000', nameEn: 'CSI 1000 Index', type: 'index', market: 'CN', category: '指数', tags: ['A股', '小盘', '小市值'] },
  
  // 港股
  { symbol: '^HSI', name: '恒生指数', nameEn: 'Hang Seng Index', type: 'index', market: 'HK', category: '指数', tags: ['港股', '香港', '大盘'] },
  { symbol: '^HSTECH', name: '恒生科技指数', nameEn: 'Hang Seng Tech Index', type: 'index', market: 'HK', category: '指数', tags: ['港股', '科技', '互联网'] },
  { symbol: '1024.HK', name: '快手', nameEn: 'Kuaishou Technology', type: 'stock', market: 'HK', category: '科技', tags: ['港股', '短视频', '互联网', '快手'] },
  { symbol: '0700.HK', name: '腾讯控股', nameEn: 'Tencent Holdings', type: 'stock', market: 'HK', category: '科技', tags: ['港股', '游戏', '互联网', '社交'] },
  { symbol: '9988.HK', name: '阿里巴巴', nameEn: 'Alibaba Group', type: 'stock', market: 'HK', category: '科技', tags: ['港股', '电商', '互联网', '云计算'] },
  { symbol: '3690.HK', name: '美团', nameEn: 'Meituan', type: 'stock', market: 'HK', category: '科技', tags: ['港股', '外卖', '互联网', '本地生活'] },
  { symbol: '9618.HK', name: '京东集团', nameEn: 'JD.com', type: 'stock', market: 'HK', category: '科技', tags: ['港股', '电商', '互联网', '物流'] },
  { symbol: '9999.HK', name: '网易', nameEn: 'NetEase', type: 'stock', market: 'HK', category: '科技', tags: ['港股', '游戏', '互联网', '音乐'] },
  { symbol: '2382.HK', name: '舜宇光学', nameEn: 'Sunny Optical Technology', type: 'stock', market: 'HK', category: '科技', tags: ['港股', '光学', '摄像头', '手机'] },
  { symbol: '1810.HK', name: '小米集团', nameEn: 'Xiaomi Corporation', type: 'stock', market: 'HK', category: '科技', tags: ['港股', '手机', '智能硬件', 'IoT'] },
  { symbol: '2318.HK', name: '中国平安', nameEn: 'Ping An Insurance', type: 'stock', market: 'HK', category: '金融', tags: ['港股', '保险', '金融'] },
  { symbol: '0941.HK', name: '中国移动', nameEn: 'China Mobile', type: 'stock', market: 'HK', category: '通信', tags: ['港股', '电信', '5G'] },
  
  // 其他知名股票
  { symbol: 'BRK-B', name: '伯克希尔', nameEn: 'Berkshire Hathaway', type: 'stock', market: 'US', category: '金融', tags: ['巴菲特', '保险', '投资'] },
  { symbol: 'JPM', name: '摩根大通', nameEn: 'JPMorgan Chase', type: 'stock', market: 'US', category: '金融', tags: ['银行', '金融'] },
  { symbol: 'V', name: 'Visa', nameEn: 'Visa Inc.', type: 'stock', market: 'US', category: '金融', tags: ['支付', '信用卡', '金融科技'] },
  { symbol: 'MA', name: '万事达', nameEn: 'Mastercard', type: 'stock', market: 'US', category: '金融', tags: ['支付', '信用卡', '金融科技'] },
  { symbol: 'WMT', name: '沃尔玛', nameEn: 'Walmart', type: 'stock', market: 'US', category: '消费', tags: ['零售', '超市', '消费'] },
  { symbol: 'JNJ', name: '强生', nameEn: 'Johnson & Johnson', type: 'stock', market: 'US', category: '医疗', tags: ['医药', '医疗', '消费品'] },
  { symbol: 'UNH', name: '联合健康', nameEn: 'UnitedHealth Group', type: 'stock', market: 'US', category: '医疗', tags: ['保险', '医疗', '健康'] },
  { symbol: 'PG', name: '宝洁', nameEn: 'Procter & Gamble', type: 'stock', market: 'US', category: '消费', tags: ['日用品', '消费品', '品牌'] },
  { symbol: 'HD', name: '家得宝', nameEn: 'Home Depot', type: 'stock', market: 'US', category: '消费', tags: ['零售', '家居', '装修'] },
  { symbol: 'DIS', name: '迪士尼', nameEn: 'Walt Disney', type: 'stock', market: 'US', category: '消费', tags: ['娱乐', '媒体', '主题公园'] },
  { symbol: 'KO', name: '可口可乐', nameEn: 'Coca-Cola', type: 'stock', market: 'US', category: '消费', tags: ['饮料', '食品', '品牌'] },
  { symbol: 'PEP', name: '百事可乐', nameEn: 'PepsiCo', type: 'stock', market: 'US', category: '消费', tags: ['饮料', '食品', '零食'] },
  { symbol: 'PFE', name: '辉瑞', nameEn: 'Pfizer', type: 'stock', market: 'US', category: '医疗', tags: ['制药', '疫苗', '医药'] },
  { symbol: 'MRK', name: '默克', nameEn: 'Merck', type: 'stock', market: 'US', category: '医疗', tags: ['制药', '医药'] },
  { symbol: 'ABBV', name: '艾伯维', nameEn: 'AbbVie', type: 'stock', market: 'US', category: '医疗', tags: ['制药', '生物制药'] },
  { symbol: 'TMO', name: '赛默飞', nameEn: 'Thermo Fisher Scientific', type: 'stock', market: 'US', category: '医疗', tags: ['医疗仪器', '生物科技'] },
  { symbol: 'ABT', name: '雅培', nameEn: 'Abbott Laboratories', type: 'stock', market: 'US', category: '医疗', tags: ['医疗', '诊断', '营养品'] },
  { symbol: 'XOM', name: '埃克森美孚', nameEn: 'Exxon Mobil', type: 'stock', market: 'US', category: '能源', tags: ['石油', '能源', '化工'] },
  { symbol: 'CVX', name: '雪佛龙', nameEn: 'Chevron', type: 'stock', market: 'US', category: '能源', tags: ['石油', '能源'] },
  { symbol: 'COP', name: '康菲石油', nameEn: 'ConocoPhillips', type: 'stock', market: 'US', category: '能源', tags: ['石油', '能源'] },
  { symbol: 'BAC', name: '美国银行', nameEn: 'Bank of America', type: 'stock', market: 'US', category: '金融', tags: ['银行', '金融'] },
  { symbol: 'WFC', name: '富国银行', nameEn: 'Wells Fargo', type: 'stock', market: 'US', category: '金融', tags: ['银行', '金融'] },
  { symbol: 'GS', name: '高盛', nameEn: 'Goldman Sachs', type: 'stock', market: 'US', category: '金融', tags: ['投行', '金融'] },
  { symbol: 'MS', name: '摩根士丹利', nameEn: 'Morgan Stanley', type: 'stock', market: 'US', category: '金融', tags: ['投行', '金融'] },
  { symbol: 'C', name: '花旗集团', nameEn: 'Citigroup', type: 'stock', market: 'US', category: '金融', tags: ['银行', '金融'] },
  { symbol: 'AXP', name: '美国运通', nameEn: 'American Express', type: 'stock', market: 'US', category: '金融', tags: ['支付', '信用卡'] },
  { symbol: 'COST', name: '好市多', nameEn: 'Costco', type: 'stock', market: 'US', category: '消费', tags: ['零售', '会员制', '仓储'] },
  { symbol: 'NKE', name: '耐克', nameEn: 'Nike', type: 'stock', market: 'US', category: '消费', tags: ['运动', '品牌', '服装'] },
  { symbol: 'MCD', name: '麦当劳', nameEn: "McDonald's", type: 'stock', market: 'US', category: '消费', tags: ['餐饮', '快餐', '连锁'] },
  { symbol: 'SBUX', name: '星巴克', nameEn: 'Starbucks', type: 'stock', market: 'US', category: '消费', tags: ['咖啡', '餐饮', '连锁'] },
  { symbol: 'CRM', name: 'Salesforce', nameEn: 'Salesforce', type: 'stock', market: 'US', category: '科技', tags: ['SaaS', '云计算', '软件'] },
  { symbol: 'ADBE', name: 'Adobe', nameEn: 'Adobe', type: 'stock', market: 'US', category: '科技', tags: ['软件', '创意', '设计'] },
  { symbol: 'ORCL', name: '甲骨文', nameEn: 'Oracle', type: 'stock', market: 'US', category: '科技', tags: ['数据库', '软件', '企业'] },
  { symbol: 'IBM', name: 'IBM', nameEn: 'International Business Machines', type: 'stock', market: 'US', category: '科技', tags: ['IT服务', '咨询', '企业'] },
  { symbol: 'INTC', name: '英特尔', nameEn: 'Intel', type: 'stock', market: 'US', category: '科技', tags: ['芯片', '半导体', 'CPU'] },
  { symbol: 'AMD', name: 'AMD', nameEn: 'Advanced Micro Devices', type: 'stock', market: 'US', category: '科技', tags: ['芯片', '半导体', 'CPU', 'GPU'] },
  { symbol: 'QCOM', name: '高通', nameEn: 'Qualcomm', type: 'stock', market: 'US', category: '科技', tags: ['芯片', '半导体', '5G', '手机'] },
  { symbol: 'AVGO', name: '博通', nameEn: 'Broadcom', type: 'stock', market: 'US', category: '科技', tags: ['芯片', '半导体', '网络'] },
  { symbol: 'TXN', name: '德州仪器', nameEn: 'Texas Instruments', type: 'stock', market: 'US', category: '科技', tags: ['芯片', '半导体', '模拟'] },
  { symbol: 'AMAT', name: '应用材料', nameEn: 'Applied Materials', type: 'stock', market: 'US', category: '科技', tags: ['半导体设备', '芯片制造'] },
  { symbol: 'LRCX', name: '拉姆研究', nameEn: 'Lam Research', type: 'stock', market: 'US', category: '科技', tags: ['半导体设备', '芯片制造'] },
  { symbol: 'MU', name: '美光科技', nameEn: 'Micron Technology', type: 'stock', market: 'US', category: '科技', tags: ['存储', '内存', '芯片'] },
  { symbol: 'PYPL', name: 'PayPal', nameEn: 'PayPal', type: 'stock', market: 'US', category: '科技', tags: ['支付', '金融科技', '数字支付'] },
  { symbol: 'SQ', name: 'Block', nameEn: 'Block, Inc.', type: 'stock', market: 'US', category: '科技', tags: ['支付', '金融科技', 'Cash App'] },
  { symbol: 'UBER', name: '优步', nameEn: 'Uber', type: 'stock', market: 'US', category: '科技', tags: ['出行', '共享', '平台'] },
  { symbol: 'LYFT', name: 'Lyft', nameEn: 'Lyft', type: 'stock', market: 'US', category: '科技', tags: ['出行', '共享'] },
  { symbol: 'ABNB', name: '爱彼迎', nameEn: 'Airbnb', type: 'stock', market: 'US', category: '科技', tags: ['旅游', '共享', '平台'] },
  { symbol: 'ZM', name: 'Zoom', nameEn: 'Zoom Video Communications', type: 'stock', market: 'US', category: '科技', tags: ['视频会议', 'SaaS', '远程'] },
  { symbol: 'SHOP', name: 'Shopify', nameEn: 'Shopify', type: 'stock', market: 'US', category: '科技', tags: ['电商', 'SaaS', '平台'] },
  { symbol: 'SNOW', name: 'Snowflake', nameEn: 'Snowflake', type: 'stock', market: 'US', category: '科技', tags: ['云计算', '数据', 'SaaS'] },
  { symbol: 'PLTR', name: 'Palantir', nameEn: 'Palantir Technologies', type: 'stock', market: 'US', category: '科技', tags: ['大数据', 'AI', '政府'] },
  { symbol: 'COIN', name: 'Coinbase', nameEn: 'Coinbase Global', type: 'stock', market: 'US', category: '科技', tags: ['加密货币', '交易所', '区块链'] },
  { symbol: 'RBLX', name: 'Roblox', nameEn: 'Roblox', type: 'stock', market: 'US', category: '科技', tags: ['游戏', '元宇宙', '平台'] },
  { symbol: 'DDOG', name: 'Datadog', nameEn: 'Datadog', type: 'stock', market: 'US', category: '科技', tags: ['监控', 'SaaS', '云计算'] },
  { symbol: 'NET', name: 'Cloudflare', nameEn: 'Cloudflare', type: 'stock', market: 'US', category: '科技', tags: ['CDN', '网络安全', 'SaaS'] },
  { symbol: 'CRWD', name: 'CrowdStrike', nameEn: 'CrowdStrike', type: 'stock', market: 'US', category: '科技', tags: ['网络安全', 'SaaS', '端点安全'] },
  { symbol: 'OKTA', name: 'Okta', nameEn: 'Okta', type: 'stock', market: 'US', category: '科技', tags: ['身份认证', 'SaaS', '安全'] },
  { symbol: 'TEAM', name: 'Atlassian', nameEn: 'Atlassian', type: 'stock', market: 'US', category: '科技', tags: ['协作', 'SaaS', '软件'] },
  { symbol: 'TWLO', name: 'Twilio', nameEn: 'Twilio', type: 'stock', market: 'US', category: '科技', tags: ['通信', 'API', 'SaaS'] },
  { symbol: 'FSLY', name: 'Fastly', nameEn: 'Fastly', type: 'stock', market: 'US', category: '科技', tags: ['CDN', '边缘计算'] },
  { symbol: 'U', name: 'Unity', nameEn: 'Unity Software', type: 'stock', market: 'US', category: '科技', tags: ['游戏引擎', '3D', '元宇宙'] },
  { symbol: 'SPOT', name: 'Spotify', nameEn: 'Spotify', type: 'stock', market: 'US', category: '科技', tags: ['音乐', '流媒体', '音频'] },
  { symbol: 'BABA', name: '阿里巴巴', nameEn: 'Alibaba Group', type: 'stock', market: 'US', category: '科技', tags: ['电商', '中国', '互联网'] },
  { symbol: 'JD', name: '京东', nameEn: 'JD.com', type: 'stock', market: 'US', category: '科技', tags: ['电商', '中国', '物流'] },
  { symbol: 'PDD', name: '拼多多', nameEn: 'PDD Holdings', type: 'stock', market: 'US', category: '科技', tags: ['电商', '中国', '社交电商'] },
  { symbol: 'NTES', name: '网易', nameEn: 'NetEase', type: 'stock', market: 'US', category: '科技', tags: ['游戏', '中国', '互联网'] },
  { symbol: 'BIDU', name: '百度', nameEn: 'Baidu', type: 'stock', market: 'US', category: '科技', tags: ['搜索', '中国', 'AI'] },
  { symbol: 'TCEHY', name: '腾讯', nameEn: 'Tencent Holdings', type: 'stock', market: 'US', category: '科技', tags: ['游戏', '社交', '中国', '微信'] },
  { symbol: 'TSM', name: '台积电', nameEn: 'Taiwan Semiconductor', type: 'stock', market: 'US', category: '科技', tags: ['芯片', '半导体', '代工'] },
  { symbol: 'ASML', name: '阿斯麦', nameEn: 'ASML Holding', type: 'stock', market: 'US', category: '科技', tags: ['半导体设备', '光刻机', '芯片'] },
  { symbol: 'SAP', name: 'SAP', nameEn: 'SAP SE', type: 'stock', market: 'US', category: '科技', tags: ['软件', 'ERP', '企业'] },
  { symbol: 'SONY', name: '索尼', nameEn: 'Sony Group', type: 'stock', market: 'US', category: '科技', tags: ['电子', '游戏', '娱乐', '日本'] },
  { symbol: 'TM', name: '丰田', nameEn: 'Toyota Motor', type: 'stock', market: 'US', category: '消费', tags: ['汽车', '日本', '制造'] },
  { symbol: 'HMC', name: '本田', nameEn: 'Honda Motor', type: 'stock', market: 'US', category: '消费', tags: ['汽车', '日本', '制造'] },
  { symbol: 'TMUS', name: 'T-Mobile', nameEn: 'T-Mobile US', type: 'stock', market: 'US', category: '科技', tags: ['电信', '运营商', '5G'] },
  { symbol: 'VZ', name: 'Verizon', nameEn: 'Verizon Communications', type: 'stock', market: 'US', category: '科技', tags: ['电信', '运营商'] },
  { symbol: 'T', name: 'AT&T', nameEn: 'AT&T', type: 'stock', market: 'US', category: '科技', tags: ['电信', '运营商', '媒体'] },
  { symbol: 'CMCSA', name: '康卡斯特', nameEn: 'Comcast', type: 'stock', market: 'US', category: '消费', tags: ['媒体', '有线电视', '宽带'] },
  { symbol: 'CHTR', name: 'Charter', nameEn: 'Charter Communications', type: 'stock', market: 'US', category: '消费', tags: ['有线电视', '宽带', '通信'] },
  { symbol: 'NEE', name: '新纪元能源', nameEn: 'NextEra Energy', type: 'stock', market: 'US', category: '公用事业', tags: ['电力', '清洁能源', '公用事业'] },
  { symbol: 'DUK', name: '杜克能源', nameEn: 'Duke Energy', type: 'stock', market: 'US', category: '公用事业', tags: ['电力', '公用事业'] },
  { symbol: 'SO', name: '南方公司', nameEn: 'Southern Company', type: 'stock', market: 'US', category: '公用事业', tags: ['电力', '公用事业'] },
  { symbol: 'AEP', name: '美国电力', nameEn: 'American Electric Power', type: 'stock', market: 'US', category: '公用事业', tags: ['电力', '公用事业'] },
  { symbol: 'EXC', name: 'Exelon', nameEn: 'Exelon', type: 'stock', market: 'US', category: '公用事业', tags: ['电力', '公用事业', '核能'] },
  { symbol: 'SRE', name: 'Sempra Energy', nameEn: 'Sempra Energy', type: 'stock', market: 'US', category: '公用事业', tags: ['天然气', '电力', '公用事业'] },
  { symbol: 'AIG', name: 'AIG', nameEn: 'American International Group', type: 'stock', market: 'US', category: '金融', tags: ['保险', '金融'] },
  { symbol: 'MET', name: '大都会人寿', nameEn: 'MetLife', type: 'stock', market: 'US', category: '金融', tags: ['保险', '人寿'] },
  { symbol: 'PRU', name: '保德信金融', nameEn: 'Prudential Financial', type: 'stock', market: 'US', category: '金融', tags: ['保险', '金融'] },
  { symbol: 'ALL', name: '好事达保险', nameEn: 'Allstate', type: 'stock', market: 'US', category: '金融', tags: ['保险', '财产险'] },
  { symbol: 'TRV', name: '旅行者保险', nameEn: 'Travelers', type: 'stock', market: 'US', category: '金融', tags: ['保险', '财产险'] },
  { symbol: 'BLK', name: '贝莱德', nameEn: 'BlackRock', type: 'stock', market: 'US', category: '金融', tags: ['资管', 'ETF', '投资'] },
  { symbol: 'STT', name: '道富集团', nameEn: 'State Street', type: 'stock', market: 'US', category: '金融', tags: ['资管', '托管'] },
  { symbol: 'BK', name: '纽约梅隆银行', nameEn: 'BNY Mellon', type: 'stock', market: 'US', category: '金融', tags: ['托管', '资管', '银行'] },
  { symbol: 'TROW', name: '普信集团', nameEn: 'T. Rowe Price', type: 'stock', market: 'US', category: '金融', tags: ['资管', '基金'] },
  { symbol: 'NTRS', name: '北方信托', nameEn: 'Northern Trust', type: 'stock', market: 'US', category: '金融', tags: ['托管', '资管'] },
  { symbol: 'SCHW', name: '嘉信理财', nameEn: 'Charles Schwab', type: 'stock', market: 'US', category: '金融', tags: ['券商', '理财', '零售'] },
  { symbol: 'IBKR', name: '盈透证券', nameEn: 'Interactive Brokers', type: 'stock', market: 'US', category: '金融', tags: ['券商', '交易'] },
  { symbol: 'HOOD', name: 'Robinhood', nameEn: 'Robinhood Markets', type: 'stock', market: 'US', category: '金融', tags: ['券商', '零佣金', '散户'] },
  { symbol: 'RTX', name: '雷神技术', nameEn: 'Raytheon Technologies', type: 'stock', market: 'US', category: '工业', tags: ['军工', '航空', '国防'] },
  { symbol: 'LMT', name: '洛克希德马丁', nameEn: 'Lockheed Martin', type: 'stock', market: 'US', category: '工业', tags: ['军工', '国防', '航空'] },
  { symbol: 'NOC', name: '诺斯罗普', nameEn: 'Northrop Grumman', type: 'stock', market: 'US', category: '工业', tags: ['军工', '国防'] },
  { symbol: 'GD', name: '通用动力', nameEn: 'General Dynamics', type: 'stock', market: 'US', category: '工业', tags: ['军工', '国防', '造船'] },
  { symbol: 'BA', name: '波音', nameEn: 'Boeing', type: 'stock', market: 'US', category: '工业', tags: ['航空', '飞机', '制造'] },
  { symbol: 'GE', name: '通用电气', nameEn: 'General Electric', type: 'stock', market: 'US', category: '工业', tags: ['航空', '能源', '医疗'] },
  { symbol: 'HON', name: '霍尼韦尔', nameEn: 'Honeywell', type: 'stock', market: 'US', category: '工业', tags: ['工业', '自动化', '航空'] },
  { symbol: 'MMM', name: '3M', nameEn: '3M', type: 'stock', market: 'US', category: '工业', tags: ['材料', '工业', '消费品'] },
  { symbol: 'CAT', name: '卡特彼勒', nameEn: 'Caterpillar', type: 'stock', market: 'US', category: '工业', tags: ['机械', '工程', '采矿'] },
  { symbol: 'DE', name: '迪尔', nameEn: 'Deere & Company', type: 'stock', market: 'US', category: '工业', tags: ['农机', '机械'] },
  { symbol: 'UPS', name: 'UPS', nameEn: 'United Parcel Service', type: 'stock', market: 'US', category: '工业', tags: ['物流', '快递'] },
  { symbol: 'FDX', name: '联邦快递', nameEn: 'FedEx', type: 'stock', market: 'US', category: '工业', tags: ['物流', '快递'] },
  { symbol: 'CSX', name: 'CSX运输', nameEn: 'CSX', type: 'stock', market: 'US', category: '工业', tags: ['铁路', '物流'] },
  { symbol: 'UNP', name: '联合太平洋', nameEn: 'Union Pacific', type: 'stock', market: 'US', category: '工业', tags: ['铁路', '物流'] },
  { symbol: 'NSC', name: '诺福克南方', nameEn: 'Norfolk Southern', type: 'stock', market: 'US', category: '工业', tags: ['铁路', '物流'] },
  { symbol: 'DAL', name: '达美航空', nameEn: 'Delta Air Lines', type: 'stock', market: 'US', category: '工业', tags: ['航空', '民航'] },
  { symbol: 'UAL', name: '联合航空', nameEn: 'United Airlines', type: 'stock', market: 'US', category: '工业', tags: ['航空', '民航'] },
  { symbol: 'AAL', name: '美国航空', nameEn: 'American Airlines', type: 'stock', market: 'US', category: '工业', tags: ['航空', '民航'] },
  { symbol: 'LUV', name: '西南航空', nameEn: 'Southwest Airlines', type: 'stock', market: 'US', category: '工业', tags: ['航空', '廉航'] },
  { symbol: 'MAR', name: '万豪', nameEn: 'Marriott International', type: 'stock', market: 'US', category: '消费', tags: ['酒店', '旅游'] },
  { symbol: 'HLT', name: '希尔顿', nameEn: 'Hilton Worldwide', type: 'stock', market: 'US', category: '消费', tags: ['酒店', '旅游'] },
  { symbol: 'BKNG', name: 'Booking', nameEn: 'Booking Holdings', type: 'stock', market: 'US', category: '消费', tags: ['旅游', 'OTA', '预订'] },
  { symbol: 'EXPE', name: 'Expedia', nameEn: 'Expedia Group', type: 'stock', market: 'US', category: '消费', tags: ['旅游', 'OTA'] },
  { symbol: 'TJX', name: 'TJX', nameEn: 'TJX Companies', type: 'stock', market: 'US', category: '消费', tags: ['零售', '折扣', '服装'] },
  { symbol: 'ROST', name: 'Ross', nameEn: 'Ross Stores', type: 'stock', market: 'US', category: '消费', tags: ['零售', '折扣'] },
  { symbol: 'LOW', name: '劳氏', nameEn: "Lowe's", type: 'stock', market: 'US', category: '消费', tags: ['零售', '家居', '装修'] },
  { symbol: 'TGT', name: '塔吉特', nameEn: 'Target', type: 'stock', market: 'US', category: '消费', tags: ['零售', '百货'] },
  { symbol: 'DG', name: 'Dollar General', nameEn: 'Dollar General', type: 'stock', market: 'US', category: '消费', tags: ['零售', '折扣', '一元店'] },
  { symbol: 'DLTR', name: 'Dollar Tree', nameEn: 'Dollar Tree', type: 'stock', market: 'US', category: '消费', tags: ['零售', '折扣', '一元店'] },
  { symbol: 'AZO', name: 'AutoZone', nameEn: 'AutoZone', type: 'stock', market: 'US', category: '消费', tags: ['零售', '汽配'] },
  { symbol: 'ORLY', name: 'O\'Reilly', nameEn: 'O\'Reilly Automotive', type: 'stock', market: 'US', category: '消费', tags: ['零售', '汽配'] },
  { symbol: 'GPC', name: 'Genuine Parts', nameEn: 'Genuine Parts', type: 'stock', market: 'US', category: '消费', tags: ['汽配', '分销'] },
  { symbol: 'ULTA', name: 'Ulta Beauty', nameEn: 'Ulta Beauty', type: 'stock', market: 'US', category: '消费', tags: ['零售', '美妆'] },
  { symbol: 'EL', name: '雅诗兰黛', nameEn: 'Estée Lauder', type: 'stock', market: 'US', category: '消费', tags: ['美妆', '护肤品', '奢侈品'] },
  { symbol: 'CL', name: '高露洁', nameEn: 'Colgate-Palmolive', type: 'stock', market: 'US', category: '消费', tags: ['日用品', '个护'] },
  { symbol: 'KMB', name: '金佰利', nameEn: 'Kimberly-Clark', type: 'stock', market: 'US', category: '消费', tags: ['日用品', '纸品'] },
  { symbol: 'GIS', name: '通用磨坊', nameEn: 'General Mills', type: 'stock', market: 'US', category: '消费', tags: ['食品', '包装食品'] },
  { symbol: 'K', name: '家乐氏', nameEn: 'Kellogg', type: 'stock', market: 'US', category: '消费', tags: ['食品', '早餐', '零食'] },
  { symbol: 'CPB', name: '金宝汤', nameEn: 'Campbell Soup', type: 'stock', market: 'US', category: '消费', tags: ['食品', '罐头', '汤'] },
  { symbol: 'HSY', name: '好时', nameEn: 'Hershey', type: 'stock', market: 'US', category: '消费', tags: ['食品', '糖果', '巧克力'] },
  { symbol: 'MDLZ', name: '亿滋国际', nameEn: 'Mondelez International', type: 'stock', market: 'US', category: '消费', tags: ['食品', '零食', '饼干'] },
  { symbol: 'ADM', name: 'ADM', nameEn: 'Archer-Daniels-Midland', type: 'stock', market: 'US', category: '消费', tags: ['农产品', '加工', '食品'] },
  { symbol: 'TAP', name: 'Molson Coors', nameEn: 'Molson Coors', type: 'stock', market: 'US', category: '消费', tags: ['饮料', '啤酒'] },
  { symbol: 'STZ', name: 'Constellation', nameEn: 'Constellation Brands', type: 'stock', market: 'US', category: '消费', tags: ['饮料', '烈酒', '啤酒'] },
  { symbol: 'BF-B', name: 'Brown-Forman', nameEn: 'Brown-Forman', type: 'stock', market: 'US', category: '消费', tags: ['饮料', '烈酒', '威士忌'] },
  { symbol: 'MO', name: '奥驰亚', nameEn: 'Altria Group', type: 'stock', market: 'US', category: '消费', tags: ['烟草', '香烟'] },
  { symbol: 'PM', name: '菲利普莫里斯', nameEn: 'Philip Morris International', type: 'stock', market: 'US', category: '消费', tags: ['烟草', '香烟', '国际'] },
  { symbol: 'CAG', name: 'Conagra', nameEn: 'Conagra Brands', type: 'stock', market: 'US', category: '消费', tags: ['食品', '包装食品'] },
  { symbol: 'SJM', name: 'J.M. Smucker', nameEn: 'J.M. Smucker', type: 'stock', market: 'US', category: '消费', tags: ['食品', '果酱', '宠物食品'] },
  { symbol: 'LW', name: 'Lamb Weston', nameEn: 'Lamb Weston', type: 'stock', market: 'US', category: '消费', tags: ['食品', '冷冻食品', '薯条'] },
  { symbol: 'MKC', name: '味好美', nameEn: 'McCormick', type: 'stock', market: 'US', category: '消费', tags: ['食品', '调味品', '香料'] },
  { symbol: 'HRL', name: '荷美尔', nameEn: 'Hormel Foods', type: 'stock', market: 'US', category: '消费', tags: ['食品', '肉类', '罐头'] },
  { symbol: 'COST', name: '好市多', nameEn: 'Costco Wholesale', type: 'stock', market: 'US', category: '消费', tags: ['零售', '会员制', '仓储'] },
]

/**
 * 搜索资产
 * @param query 搜索关键词（中文或英文）
 * @param limit 返回结果数量限制
 * @returns 匹配的资产列表
 */
export function searchAssets(query: string, limit: number = 10): AssetInfo[] {
  if (!query || query.trim().length === 0) {
    return []
  }

  const normalizedQuery = query.toLowerCase().trim()
  
  // 计算每个资产的匹配分数
  const scoredAssets = assetDatabase.map(asset => {
    let score = 0
    const symbolLower = asset.symbol.toLowerCase()
    const nameLower = asset.name.toLowerCase()
    const nameEnLower = asset.nameEn.toLowerCase()
    
    // 代码完全匹配（最高优先级）
    if (symbolLower === normalizedQuery) {
      score += 1000
    }
    // 代码开头匹配
    else if (symbolLower.startsWith(normalizedQuery)) {
      score += 500
    }
    // 代码包含匹配
    else if (symbolLower.includes(normalizedQuery)) {
      score += 300
    }
    
    // 中文名称完全匹配
    if (nameLower === normalizedQuery) {
      score += 800
    }
    // 中文名称开头匹配
    else if (nameLower.startsWith(normalizedQuery)) {
      score += 400
    }
    // 中文名称包含匹配
    else if (nameLower.includes(normalizedQuery)) {
      score += 200
    }
    
    // 英文名称匹配
    if (nameEnLower.includes(normalizedQuery)) {
      score += 100
    }
    
    // 标签匹配
    if (asset.tags) {
      for (const tag of asset.tags) {
        if (tag.toLowerCase().includes(normalizedQuery)) {
          score += 50
        }
      }
    }
    
    // 分类匹配
    if (asset.category && asset.category.toLowerCase().includes(normalizedQuery)) {
      score += 30
    }
    
    return { asset, score }
  })
  
  // 过滤掉分数为0的，按分数排序，取前N个
  return scoredAssets
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(item => item.asset)
}

/**
 * 根据代码获取资产信息
 */
export function getAssetBySymbol(symbol: string): AssetInfo | undefined {
  return assetDatabase.find(asset => 
    asset.symbol.toLowerCase() === symbol.toLowerCase()
  )
}

/**
 * 获取热门资产（用于默认展示）
 */
export function getPopularAssets(limit: number = 20): AssetInfo[] {
  const popularSymbols = [
    'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA', 'NVDA', 'META',
    'VOO', 'SPY', 'QQQ', 'VTI', 'BND',
    'ARKK', 'GLD', 'XLK', 'XLF',
    '000001.SS', '000300.SS'
  ]
  
  return popularSymbols
    .map(symbol => getAssetBySymbol(symbol))
    .filter((asset): asset is AssetInfo => asset !== undefined)
    .slice(0, limit)
}

/**
 * 按分类获取资产
 */
export function getAssetsByCategory(category: string): AssetInfo[] {
  return assetDatabase.filter(asset => asset.category === category)
}

/**
 * 按类型获取资产
 */
export function getAssetsByType(type: AssetInfo['type']): AssetInfo[] {
  return assetDatabase.filter(asset => asset.type === type)
}

/**
 * 获取所有分类
 */
export function getAllCategories(): string[] {
  const categories = new Set(assetDatabase.map(asset => asset.category))
  return Array.from(categories).filter((c): c is string => c !== undefined)
}

/**
 * 获取所有标签
 */
export function getAllTags(): string[] {
  const tags = new Set<string>()
  assetDatabase.forEach(asset => {
    asset.tags?.forEach(tag => tags.add(tag))
  })
  return Array.from(tags)
}
