#!/usr/bin/env node

import { closeConnection } from "../src/lib/db/database.js"
import { insertKeyword, insertUrl, linkUrlToKeyword } from "../src/lib/db/queries.js"

const sampleKeywords = [
  { keyword: "artificial intelligence", frequency: 1247 },
  { keyword: "machine learning", frequency: 892 },
  { keyword: "climate change", frequency: 634 },
  { keyword: "quantum computing", frequency: 567 },
  { keyword: "renewable energy", frequency: 445 },
  { keyword: "robotics", frequency: 334 },
  { keyword: "sustainability", frequency: 298 },
  { keyword: "technology", frequency: 256 },
  { keyword: "research", frequency: 234 },
  { keyword: "environment", frequency: 189 },
]

const sampleUrls = [
  {
    url: "https://techcrunch.com/ai-breakthrough-2024",
    title: "AI Breakthrough Transforms Research",
    textContent:
      "Artificial intelligence has reached a new milestone with breakthrough algorithms that can process and analyze research data at unprecedented speeds...",
  },
  {
    url: "https://nature.com/climate-change-study",
    title: "Climate Change Impact on Global Ecosystems",
    textContent:
      "A comprehensive study reveals the far-reaching effects of climate change on biodiversity and ecosystem stability across different regions...",
  },
  {
    url: "https://arxiv.org/quantum-computing-advances",
    title: "Quantum Computing Advances in Error Correction",
    textContent:
      "Recent developments in quantum error correction have brought us closer to practical quantum computing applications...",
  },
  {
    url: "https://science.org/renewable-energy-breakthrough",
    title: "Solar Panel Efficiency Reaches New Heights",
    textContent:
      "Scientists have developed a new type of solar panel that achieves record-breaking efficiency rates...",
  },
  {
    url: "https://mit.edu/robotics-research",
    title: "Autonomous Robots Learn Complex Tasks",
    textContent:
      "MIT researchers have developed robots that can learn and adapt to complex tasks through advanced machine learning techniques...",
  },
]

async function seed() {
  console.log("🌱 Seeding database with sample data...")

  try {
    // Insert keywords
    console.log("📝 Inserting keywords...")
    const insertedKeywords = []
    for (const keywordData of sampleKeywords) {
      const keyword = await insertKeyword(keywordData)
      insertedKeywords.push(keyword)
      console.log(`  ✓ ${keyword.keyword}`)
    }

    // Insert URLs
    console.log("🔗 Inserting URLs...")
    const insertedUrls = []
    for (const urlData of sampleUrls) {
      const url = await insertUrl(urlData)
      insertedUrls.push(url)
      console.log(`  ✓ ${url.title}`)
    }

    // Create relationships
    console.log("🔄 Creating URL-keyword relationships...")
    const relationships = [
      { urlIndex: 0, keywordIndexes: [0, 1, 7] }, // AI article
      { urlIndex: 1, keywordIndexes: [2, 6, 9] }, // Climate article
      { urlIndex: 2, keywordIndexes: [3, 7] }, // Quantum article
      { urlIndex: 3, keywordIndexes: [4, 6, 7] }, // Solar article
      { urlIndex: 4, keywordIndexes: [5, 0, 1] }, // Robotics article
    ]

    for (const rel of relationships) {
      const url = insertedUrls[rel.urlIndex]
      for (const keywordIndex of rel.keywordIndexes) {
        const keyword = insertedKeywords[keywordIndex]
        await linkUrlToKeyword(url.id, keyword.id, Math.random() * 0.5 + 0.5)
        console.log(`  ✓ Linked "${url.title}" to "${keyword.keyword}"`)
      }
    }

    console.log("🎉 Database seeded successfully!")
  } catch (error) {
    console.error("❌ Seeding failed:", error)
    process.exit(1)
  } finally {
    await closeConnection()
  }
}

seed()
