-- Migration 0003: Student Portal (rollNumber) + Thesis Research Data Collection Hub
ALTER TABLE "User" ADD COLUMN "rollNumber" TEXT;
CREATE INDEX "User_batchId_rollNumber_idx" ON "User"("batchId", "rollNumber");

CREATE TABLE "ResearchSurvey" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "creatorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "courseCode" TEXT,
    "targetBatchesJson" TEXT NOT NULL DEFAULT '[]',
    "consentText" TEXT NOT NULL,
    "questionsJson" TEXT NOT NULL DEFAULT '[]',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ResearchSurvey_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "ResearchSurvey_creatorId_idx" ON "ResearchSurvey"("creatorId");
CREATE INDEX "ResearchSurvey_isActive_createdAt_idx" ON "ResearchSurvey"("isActive", "createdAt");

CREATE TABLE "ResearchResponse" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "surveyId" TEXT NOT NULL,
    "respondentId" TEXT NOT NULL,
    "respondentRoll" TEXT,
    "respondentBatch" TEXT,
    "answersJson" TEXT NOT NULL DEFAULT '{}',
    "consentedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ResearchResponse_surveyId_fkey" FOREIGN KEY ("surveyId") REFERENCES "ResearchSurvey" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ResearchResponse_respondentId_fkey" FOREIGN KEY ("respondentId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ResearchResponse_surveyId_respondentId_key" ON "ResearchResponse"("surveyId", "respondentId");
CREATE INDEX "ResearchResponse_surveyId_idx" ON "ResearchResponse"("surveyId");
CREATE INDEX "ResearchResponse_respondentId_idx" ON "ResearchResponse"("respondentId");
