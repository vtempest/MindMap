import { json } from "@sveltejs/kit"
import { generateMindMap } from "$lib/api/groq.js"
import { getKeywordsByNames, getUrlsForKeywords, getCachedMindMap, saveMindMap } from "$lib/db/queries.js"
import { sampleMindMapData } from "$lib/data/sampleData.js"

export async function POST({ request }) {
  try {
    const { keywords } = await request.json()

    if (!keywords || keywords.length === 0) {
      return json({ error: "Keywords are required" }, { status: 400 })
    }

    // Check for cached mind map
    const cached = await getCachedMindMap(keywords)
    if (cached) {
      console.log("Returning cached mind map")
      return json(cached.graphData)
    }

    // Get keyword data from database
    const keywordData = await getKeywordsByNames(keywords)
    const keywordIds = keywordData.map((k) => k.id)

    // Get related URLs
    const urlData = await getUrlsForKeywords(keywordIds)

    // Generate mind map using Groq API
    try {
      const mindMapData = await generateMindMap(keywords, urlData)

      // Cache the result
      await saveMindMap(keywords, mindMapData)

      return json(mindMapData)
    } catch (error) {
      console.error("Groq API error, falling back to sample data:", error)
      // Fallback to sample data if Groq API fails
      return json(sampleMindMapData)
    }
  } catch (error) {
    console.error("Error generating mind map:", error)
    return json({ error: "Failed to generate mind map" }, { status: 500 })
  }
}
