#!/usr/bin/env node

import fs from "fs"
import path from "path"
import { createReadStream } from "fs"
import { createGunzip } from "zlib"
import { pipeline } from "stream/promises"
import { Transform } from "stream"
import { extractKeywords } from "../src/lib/api/groq.js"
import {
  insertUrl,
  insertKeyword,
  linkUrlToKeyword,
  createProcessingJob,
  updateProcessingJob,
  getUrlByUrl,
} from "../src/lib/db/queries.js"
import { closeConnection } from "../src/lib/db/database.js"

// Configuration
const DATA_DIR = "./data/c4-realnews"
const BATCH_SIZE = 1000
const MAX_KEYWORDS = 10

class JSONLineProcessor extends Transform {
  constructor(options = {}) {
    super({ objectMode: true })
    this.buffer = ""
    this.lineCount = 0
    this.batchSize = options.batchSize || BATCH_SIZE
    this.batch = []
    this.onBatch = options.onBatch
  }

  _transform(chunk, encoding, callback) {
    this.buffer += chunk.toString()
    const lines = this.buffer.split("\n")
    this.buffer = lines.pop() // Keep incomplete line in buffer

    for (const line of lines) {
      if (line.trim()) {
        try {
          const data = JSON.parse(line)
          this.batch.push(data)
          this.lineCount++

          if (this.batch.length >= this.batchSize) {
            this.processBatch()
          }
        } catch (error) {
          console.error(`Error parsing JSON line ${this.lineCount}:`, error.message)
        }
      }
    }

    callback()
  }

  _flush(callback) {
    if (this.batch.length > 0) {
      this.processBatch()
    }
    callback()
  }

  async processBatch() {
    if (this.onBatch) {
      await this.onBatch(this.batch)
    }
    this.batch = []
  }
}

async function processFile(filepath) {
  console.log(`📄 Processing: ${path.basename(filepath)}`)

  let processedCount = 0
  let errorCount = 0

  const processor = new JSONLineProcessor({
    batchSize: BATCH_SIZE,
    onBatch: async (batch) => {
      try {
        await processBatch(batch)
        processedCount += batch.length
        console.log(`  ✓ Processed ${processedCount} entries`)
      } catch (error) {
        errorCount += batch.length
        console.error(`  ✗ Error processing batch:`, error.message)
      }
    },
  })

  const readStream = createReadStream(filepath)
  const gunzipStream = createGunzip()

  await pipeline(readStream, gunzipStream, processor)

  return { processedCount, errorCount }
}

async function processBatch(entries) {
  for (const entry of entries) {
    if (!entry.url || !entry.text) {
      continue
    }

    try {
      // Check if URL already exists
      const existingUrl = await getUrlByUrl(entry.url)
      let urlRecord

      if (existingUrl) {
        // Update existing URL
        urlRecord = existingUrl
      } else {
        // Insert new URL
        urlRecord = await insertUrl({
          url: entry.url,
          textContent: entry.text,
          title: entry.title || null,
        })
      }

      // Extract keywords using Groq API
      try {
        const extractedKeywords = await extractKeywords(entry.text, MAX_KEYWORDS)

        for (const keywordText of extractedKeywords) {
          // Insert or update keyword
          const keywordRecord = await insertKeyword({
            keyword: keywordText.toLowerCase(),
          })

          // Link URL to keyword
          await linkUrlToKeyword(
            urlRecord.id,
            keywordRecord.id,
            Math.random() * 0.5 + 0.5, // Random relevance for demo
          )
        }
      } catch (error) {
        console.error(`Error extracting keywords for ${entry.url}:`, error.message)
        // Continue processing other entries even if keyword extraction fails
      }
    } catch (error) {
      console.error(`Error processing entry ${entry.url}:`, error.message)
    }
  }
}

async function main() {
  console.log("🚀 Starting C4 RealNews dataset processing...")

  // Check if data directory exists
  if (!fs.existsSync(DATA_DIR)) {
    console.error(`❌ Data directory not found: ${DATA_DIR}`)
    console.log("Please run the download script first: npm run download:c4")
    process.exit(1)
  }

  // Get list of files to process
  const files = fs
    .readdirSync(DATA_DIR)
    .filter((file) => file.endsWith(".json.gz"))
    .map((file) => path.join(DATA_DIR, file))

  if (files.length === 0) {
    console.error("❌ No .json.gz files found in data directory")
    process.exit(1)
  }

  console.log(`📊 Found ${files.length} files to process`)

  // Create processing job
  const job = await createProcessingJob("extract")
  await updateProcessingJob(job.id, { totalItems: files.length })

  let totalProcessed = 0
  let totalErrors = 0

  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      console.log(`\n📁 Processing file ${i + 1}/${files.length}: ${path.basename(file)}`)

      try {
        const { processedCount, errorCount } = await processFile(file)
        totalProcessed += processedCount
        totalErrors += errorCount

        // Update job progress
        await updateProcessingJob(job.id, {
          processedItems: i + 1,
          progress: ((i + 1) / files.length) * 100,
        })

        console.log(`✓ File complete: ${processedCount} processed, ${errorCount} errors`)
      } catch (error) {
        console.error(`✗ Failed to process file ${file}:`, error.message)
        totalErrors++
      }
    }

    // Mark job as completed
    await updateProcessingJob(job.id, {
      status: "completed",
      completedAt: new Date(),
      progress: 100,
    })

    console.log("\n🎉 Processing complete!")
    console.log(`✓ Total entries processed: ${totalProcessed}`)
    console.log(`✗ Total errors: ${totalErrors}`)
  } catch (error) {
    // Mark job as failed
    await updateProcessingJob(job.id, {
      status: "failed",
      errorMessage: error.message,
      completedAt: new Date(),
    })

    throw error
  } finally {
    await closeConnection()
  }
}

// Handle graceful shutdown
process.on("SIGINT", async () => {
  console.log("\n🛑 Processing interrupted by user")
  await closeConnection()
  process.exit(0)
})

process.on("SIGTERM", async () => {
  console.log("\n🛑 Processing terminated")
  await closeConnection()
  process.exit(0)
})

// Run the processor
main().catch(async (error) => {
  console.error("💥 Fatal error:", error)
  await closeConnection()
  process.exit(1)
})
