import { json } from "@sveltejs/kit"
import { searchUrlsByKeywords } from "$lib/db/queries.js"

export async function POST({ request }) {
  try {
    const { query } = await request.json()

    if (!query || query.trim().length === 0) {
      return json({ error: "Search query is required" }, { status: 400 })
    }

    // Split query into keywords
    const keywords = query
      .toLowerCase()
      .split(/\s+/)
      .filter((k) => k.length > 2)

    if (keywords.length === 0) {
      return json({ results: [] })
    }

    // Search for URLs matching the keywords
    const results = await searchUrlsByKeywords(keywords)

    return json({ results })
  } catch (error) {
    console.error("Error searching URLs:", error)
    return json({ error: "Search failed" }, { status: 500 })
  }
}
