-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_BacktestResult" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "strategyId" TEXT NOT NULL,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "initialCapital" REAL NOT NULL,
    "finalCapital" REAL NOT NULL,
    "totalReturn" REAL NOT NULL,
    "annualizedReturn" REAL NOT NULL,
    "maxDrawdown" REAL NOT NULL,
    "sharpeRatio" REAL NOT NULL,
    "winRate" REAL NOT NULL,
    "totalTrades" INTEGER NOT NULL,
    "profitFactor" REAL NOT NULL,
    "trades" TEXT NOT NULL,
    "equityCurve" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BacktestResult_strategyId_fkey" FOREIGN KEY ("strategyId") REFERENCES "TradingStrategy" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_BacktestResult" ("annualizedReturn", "createdAt", "endDate", "equityCurve", "finalCapital", "id", "initialCapital", "maxDrawdown", "profitFactor", "sharpeRatio", "startDate", "strategyId", "totalReturn", "totalTrades", "trades", "winRate") SELECT "annualizedReturn", "createdAt", "endDate", "equityCurve", "finalCapital", "id", "initialCapital", "maxDrawdown", "profitFactor", "sharpeRatio", "startDate", "strategyId", "totalReturn", "totalTrades", "trades", "winRate" FROM "BacktestResult";
DROP TABLE "BacktestResult";
ALTER TABLE "new_BacktestResult" RENAME TO "BacktestResult";
CREATE TABLE "new_TradingSignal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "strategyId" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "signalType" TEXT NOT NULL,
    "price" REAL NOT NULL,
    "volume" INTEGER,
    "confidence" REAL NOT NULL,
    "indicators" TEXT,
    "executed" BOOLEAN NOT NULL DEFAULT false,
    "executedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TradingSignal_strategyId_fkey" FOREIGN KEY ("strategyId") REFERENCES "TradingStrategy" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_TradingSignal" ("confidence", "createdAt", "executed", "executedAt", "id", "indicators", "price", "signalType", "strategyId", "symbol", "volume") SELECT "confidence", "createdAt", "executed", "executedAt", "id", "indicators", "price", "signalType", "strategyId", "symbol", "volume" FROM "TradingSignal";
DROP TABLE "TradingSignal";
ALTER TABLE "new_TradingSignal" RENAME TO "TradingSignal";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
