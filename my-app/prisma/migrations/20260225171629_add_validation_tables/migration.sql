-- CreateTable
CREATE TABLE "DataSourceLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "source" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "latency" INTEGER,
    "error" TEXT,
    "symbol" TEXT,
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "SignalPerformance" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "signalId" TEXT NOT NULL,
    "expectedReturn" REAL NOT NULL,
    "actualReturn" REAL NOT NULL,
    "accuracy" REAL NOT NULL,
    "evaluatedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SignalPerformance_signalId_fkey" FOREIGN KEY ("signalId") REFERENCES "TradingSignal" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StrategyAlert" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "strategyId" TEXT NOT NULL,
    "alertType" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "metadata" TEXT,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "resolvedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "DataQualityIssue" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "symbol" TEXT NOT NULL,
    "issueType" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "message" TEXT NOT NULL,
    "metadata" TEXT,
    "fixed" BOOLEAN NOT NULL DEFAULT false,
    "fixedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "DataSourceLog_source_timestamp_idx" ON "DataSourceLog"("source", "timestamp");

-- CreateIndex
CREATE INDEX "DataSourceLog_source_status_idx" ON "DataSourceLog"("source", "status");

-- CreateIndex
CREATE INDEX "SignalPerformance_signalId_idx" ON "SignalPerformance"("signalId");

-- CreateIndex
CREATE INDEX "SignalPerformance_createdAt_idx" ON "SignalPerformance"("createdAt");

-- CreateIndex
CREATE INDEX "StrategyAlert_strategyId_resolved_idx" ON "StrategyAlert"("strategyId", "resolved");

-- CreateIndex
CREATE INDEX "StrategyAlert_severity_createdAt_idx" ON "StrategyAlert"("severity", "createdAt");

-- CreateIndex
CREATE INDEX "DataQualityIssue_symbol_date_idx" ON "DataQualityIssue"("symbol", "date");

-- CreateIndex
CREATE INDEX "DataQualityIssue_issueType_severity_idx" ON "DataQualityIssue"("issueType", "severity");
