import { json } from "@sveltejs/kit"
import { getStats, getUrlsWithKeywords, getTopKeywords } from "$lib/db/queries.js"

export async function GET() {
  try {
    const stats = await getStats()
    const recentUrls = await getUrlsWithKeywords(5)
    const topKeywords = await getTopKeywords(10)

    // Format the data for the frontend
    const formattedUrls = recentUrls.map((url) => ({
      url: url.url,
      title: url.title,
      keywords: url.keywords || [],
      processed_at: url.processedAt,
    }))

    const formattedKeywords = topKeywords.map((keyword) => ({
      keyword: keyword.keyword,
      count: keyword.frequency,
    }))

    return json({
      stats,
      recentUrls: formattedUrls,
      topKeywords: formattedKeywords,
    })
  } catch (error) {
    console.error("Error fetching stats:", error)
    return json({ error: "Failed to fetch stats" }, { status: 500 })
  }
}
