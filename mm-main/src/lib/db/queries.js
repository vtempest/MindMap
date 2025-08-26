import { db, schema } from "./database.js"
import { eq, desc, sql, and, inArray } from "drizzle-orm"

const { urls, keywords, urlKeywords, processingJobs, mindMaps } = schema

// URL operations
export async function insertUrl(urlData) {
  const [result] = await db.insert(urls).values(urlData).returning()
  return result
}

export async function getUrlByUrl(url) {
  const [result] = await db.select().from(urls).where(eq(urls.url, url))
  return result
}

export async function getRecentUrls(limit = 10) {
  return await db
    .select({
      id: urls.id,
      url: urls.url,
      title: urls.title,
      processedAt: urls.processedAt,
    })
    .from(urls)
    .orderBy(desc(urls.processedAt))
    .limit(limit)
}

// Keyword operations
export async function insertKeyword(keywordData) {
  const [result] = await db
    .insert(keywords)
    .values(keywordData)
    .onConflictDoUpdate({
      target: keywords.keyword,
      set: {
        frequency: sql`${keywords.frequency} + 1`,
        updatedAt: new Date(),
      },
    })
    .returning()
  return result
}

export async function getTopKeywords(limit = 10) {
  return await db.select().from(keywords).orderBy(desc(keywords.frequency)).limit(limit)
}

export async function getKeywordsByNames(keywordNames) {
  return await db.select().from(keywords).where(inArray(keywords.keyword, keywordNames))
}

// URL-Keyword relationship operations
export async function linkUrlToKeyword(urlId, keywordId, relevanceScore = 0.5) {
  const [result] = await db
    .insert(urlKeywords)
    .values({
      urlId,
      keywordId,
      relevanceScore,
    })
    .onConflictDoUpdate({
      target: [urlKeywords.urlId, urlKeywords.keywordId],
      set: {
        relevanceScore,
      },
    })
    .returning()
  return result
}

export async function getUrlsForKeywords(keywordIds) {
  return await db
    .select({
      url: urls.url,
      title: urls.title,
      keyword: keywords.keyword,
      relevanceScore: urlKeywords.relevanceScore,
    })
    .from(urlKeywords)
    .innerJoin(urls, eq(urlKeywords.urlId, urls.id))
    .innerJoin(keywords, eq(urlKeywords.keywordId, keywords.id))
    .where(inArray(urlKeywords.keywordId, keywordIds))
    .orderBy(desc(urlKeywords.relevanceScore))
}

// Processing job operations
export async function createProcessingJob(jobType) {
  const [result] = await db
    .insert(processingJobs)
    .values({
      jobType,
      status: "running",
      startedAt: new Date(),
    })
    .returning()
  return result
}

export async function updateProcessingJob(jobId, updates) {
  const [result] = await db
    .update(processingJobs)
    .set({
      ...updates,
      updatedAt: new Date(),
    })
    .where(eq(processingJobs.id, jobId))
    .returning()
  return result
}

export async function getLatestProcessingJob() {
  const [result] = await db.select().from(processingJobs).orderBy(desc(processingJobs.createdAt)).limit(1)
  return result
}

// Mind map operations
export async function saveMindMap(keywordList, graphData) {
  const [result] = await db
    .insert(mindMaps)
    .values({
      keywords: keywordList,
      graphData,
    })
    .returning()
  return result
}

export async function getCachedMindMap(keywordList) {
  const [result] = await db
    .select()
    .from(mindMaps)
    .where(and(sql`${mindMaps.keywords} = ${keywordList}`, sql`${mindMaps.expiresAt} > NOW()`))
    .orderBy(desc(mindMaps.createdAt))
    .limit(1)
  return result
}

// Statistics
export async function getStats() {
  const [urlCount] = await db.select({ count: sql`count(*)` }).from(urls)
  const [keywordCount] = await db.select({ count: sql`count(*)` }).from(keywords)
  const latestJob = await getLatestProcessingJob()

  return {
    totalUrls: Number(urlCount.count),
    totalKeywords: Number(keywordCount.count),
    lastProcessed: latestJob?.completedAt || null,
    processingStatus: latestJob?.status || "idle",
  }
}

// Enhanced queries with joins
export async function getUrlsWithKeywords(limit = 10) {
  return await db
    .select({
      id: urls.id,
      url: urls.url,
      title: urls.title,
      processedAt: urls.processedAt,
      keywords: sql`array_agg(${keywords.keyword})`.as("keywords"),
    })
    .from(urls)
    .leftJoin(urlKeywords, eq(urls.id, urlKeywords.urlId))
    .leftJoin(keywords, eq(urlKeywords.keywordId, keywords.id))
    .groupBy(urls.id, urls.url, urls.title, urls.processedAt)
    .orderBy(desc(urls.processedAt))
    .limit(limit)
}

export async function searchUrlsByKeywords(searchKeywords) {
  return await db
    .select({
      url: urls.url,
      title: urls.title,
      relevanceScore: sql`avg(${urlKeywords.relevanceScore})`.as("avgRelevance"),
    })
    .from(urls)
    .innerJoin(urlKeywords, eq(urls.id, urlKeywords.urlId))
    .innerJoin(keywords, eq(urlKeywords.keywordId, keywords.id))
    .where(inArray(keywords.keyword, searchKeywords))
    .groupBy(urls.id, urls.url, urls.title)
    .orderBy(desc(sql`avg(${urlKeywords.relevanceScore})`))
}
