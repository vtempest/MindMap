import { GROQ_API_KEY } from "$env/static/private"

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"

export async function generateMindMap(keywords, urls) {
  const prompt = `
You are an AI research assistant that creates mind maps from academic and research data.

Given the following keywords and URLs, create a mind map structure that shows the relationships between concepts and sources.

Keywords: ${keywords.join(", ")}

URLs and their content:
${urls.map((url) => `- ${url.title}: ${url.url}`).join("\n")}

Create a JSON response with the following structure:
{
  "nodes": [
    {"id": "unique_id", "label": "Display Name", "type": "keyword|url", "url": "optional_url_if_type_is_url"},
    ...
  ],
  "edges": [
    {"from": "node_id", "to": "node_id", "weight": 0.1-1.0},
    ...
  ]
}

Rules:
1. Create nodes for each keyword and URL
2. Add semantic relationships between related keywords
3. Connect URLs to their most relevant keywords
4. Use meaningful weights (0.1-1.0) based on relationship strength
5. Ensure the graph is connected and meaningful for research exploration
6. Limit to maximum 20 nodes for clarity

Return only the JSON structure, no additional text.
`

  try {
    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "mixtral-8x7b-32768",
        messages: [
          {
            role: "system",
            content: "You are a helpful AI assistant that creates structured mind maps for research data.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.3,
        max_tokens: 2048,
      }),
    })

    if (!response.ok) {
      throw new Error(`Groq API error: ${response.status}`)
    }

    const data = await response.json()
    const content = data.choices[0].message.content

    // Parse the JSON response
    const mindMapData = JSON.parse(content)

    return mindMapData
  } catch (error) {
    console.error("Error generating mind map:", error)
    throw error
  }
}

export async function extractKeywords(text, maxKeywords = 10) {
  const prompt = `
Extract the top ${maxKeywords} most important keywords/keyphrases from the following text.
Focus on technical terms, concepts, and significant topics.

Text: ${text}

Return only a JSON array of strings, no additional text:
["keyword1", "keyword2", ...]
`

  try {
    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "mixtral-8x7b-32768",
        messages: [
          {
            role: "system",
            content: "You are a helpful AI assistant that extracts keywords from academic and research texts.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.1,
        max_tokens: 512,
      }),
    })

    if (!response.ok) {
      throw new Error(`Groq API error: ${response.status}`)
    }

    const data = await response.json()
    const content = data.choices[0].message.content

    // Parse the JSON response
    const keywords = JSON.parse(content)

    return keywords
  } catch (error) {
    console.error("Error extracting keywords:", error)
    throw error
  }
}
