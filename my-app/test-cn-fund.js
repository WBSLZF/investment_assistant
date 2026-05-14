// 测试CN Fund API数据获取
const fundCode = '000217'
const pageSize = 100

async function testCNFundAPI() {
  try {
    const url = `http://fund.eastmoney.com/f10/F10DataApi.aspx?type=lsjz&code=${fundCode}&page=1&per=${pageSize}`
    console.log('Fetching:', url)
    
    const response = await fetch(url, {
      headers: {
        'Referer': 'http://fund.eastmoney.com/',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    })
    
    if (!response.ok) {
      console.error('HTTP error:', response.status)
      return
    }
    
    const text = await response.text()
    console.log('Response length:', text.length)
    console.log('First 500 chars:', text.substring(0, 500))
    
    // 解析apidata
    const match = text.match(/var\s+apidata\s*=\s*\{\s*content:\s*"(.*?)"\s*,\s*records:\s*(\d+)/)
    if (!match) {
      console.error('Failed to parse apidata')
      return
    }
    
    const htmlContent = match[1].replace(/\\"/g, '"').replace(/\\n/g, '')
    const totalRecords = parseInt(match[2])
    console.log('Total records available:', totalRecords)
    console.log('HTML content length:', htmlContent.length)
    console.log('First 500 chars of HTML:', htmlContent.substring(0, 500))
    
    // 使用正则解析表格行
    const rowRegex = /<tr[^>]*>(.*?)<\/tr>/g
    const cellRegex = /<td[^>]*>(.*?)<\/td>/g
    
    const history = []
    let rowMatch
    let rowCount = 0
    
    while ((rowMatch = rowRegex.exec(htmlContent)) !== null) {
      rowCount++
      const rowContent = rowMatch[1]
      const cells = []
      
      let cellMatch
      while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
        const cellText = cellMatch[1].replace(/<[^>]+>/g, '').trim()
        cells.push(cellText)
      }
      
      if (cells.length >= 4 && rowCount <= 5) {
        console.log(`Row ${rowCount}:`, cells)
      }
      
      if (cells.length >= 4) {
        const date = cells[0]
        const netValue = parseFloat(cells[1])
        const accumValue = parseFloat(cells[2])
        const growthRate = parseFloat(cells[3].replace('%', ''))
        
        if (date && !isNaN(netValue) && !isNaN(accumValue)) {
          history.push({
            date,
            netValue,
            accumValue,
            growthRate: isNaN(growthRate) ? 0 : growthRate
          })
        }
      }
    }
    
    console.log('\nParsed', history.length, 'history records')
    if (history.length > 0) {
      console.log('First record:', history[0])
      console.log('Last record:', history[history.length - 1])
    }
    
  } catch (error) {
    console.error('Error:', error)
  }
}

testCNFundAPI()
