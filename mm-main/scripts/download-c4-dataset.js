#!/usr/bin/env node

import fs from "fs"
import path from "path"
import { pipeline } from "stream/promises"
import { createWriteStream } from "fs"
import fetch from "node-fetch"

const C4_BASE_URL = "https://huggingface.co/datasets/allenai/c4/resolve/main/realnewslike"
const DATA_DIR = "./data/c4-realnews"
const BATCH_SIZE = 100 // Number of files to download in parallel

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
}

async function downloadFile(url, filepath) {
  console.log(`Downloading: ${url}`)

  try {
    const response = await fetch(url)
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const fileStream = createWriteStream(filepath)
    await pipeline(response.body, fileStream)

    console.log(`✓ Downloaded: ${path.basename(filepath)}`)
    return true
  } catch (error) {
    console.error(`✗ Failed to download ${url}:`, error.message)
    return false
  }
}

async function getFileList() {
  // C4 RealNews files are typically named like: c4-train.00000-of-01024.json.gz
  const files = []

  // Generate file list (adjust range based on actual dataset)
  for (let i = 0; i < 1024; i++) {
    const fileNum = i.toString().padStart(5, "0")
    const filename = `c4-train.${fileNum}-of-01024.json.gz`
    files.push({
      url: `${C4_BASE_URL}/${filename}`,
      filename: filename,
      filepath: path.join(DATA_DIR, filename),
    })
  }

  return files
}

async function downloadBatch(files) {
  const promises = files.map((file) => downloadFile(file.url, file.filepath))

  const results = await Promise.allSettled(promises)
  const successful = results.filter((r) => r.status === "fulfilled" && r.value).length
  const failed = results.length - successful

  return { successful, failed }
}

async function main() {
  console.log("🚀 Starting C4 RealNews dataset download...")
  console.log(`📁 Data directory: ${DATA_DIR}`)

  const files = await getFileList()
  console.log(`📊 Total files to download: ${files.length}`)

  // Check which files already exist
  const existingFiles = files.filter((file) => fs.existsSync(file.filepath))
  const filesToDownload = files.filter((file) => !fs.existsSync(file.filepath))

  console.log(`✓ Already downloaded: ${existingFiles.length}`)
  console.log(`⬇️  To download: ${filesToDownload.length}`)

  if (filesToDownload.length === 0) {
    console.log("🎉 All files already downloaded!")
    return
  }

  let totalSuccessful = 0
  let totalFailed = 0

  // Download in batches
  for (let i = 0; i < filesToDownload.length; i += BATCH_SIZE) {
    const batch = filesToDownload.slice(i, i + BATCH_SIZE)
    const batchNum = Math.floor(i / BATCH_SIZE) + 1
    const totalBatches = Math.ceil(filesToDownload.length / BATCH_SIZE)

    console.log(`\n📦 Processing batch ${batchNum}/${totalBatches} (${batch.length} files)`)

    const { successful, failed } = await downloadBatch(batch)
    totalSuccessful += successful
    totalFailed += failed

    console.log(`Batch ${batchNum} complete: ${successful} successful, ${failed} failed`)

    // Brief pause between batches to be respectful to the server
    if (i + BATCH_SIZE < filesToDownload.length) {
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
  }

  console.log("\n🏁 Download complete!")
  console.log(`✓ Successfully downloaded: ${totalSuccessful}`)
  console.log(`✗ Failed downloads: ${totalFailed}`)
  console.log(`📁 Files saved to: ${DATA_DIR}`)

  if (totalFailed > 0) {
    console.log("\n⚠️  Some files failed to download. You can re-run this script to retry failed downloads.")
  }
}

// Handle graceful shutdown
process.on("SIGINT", () => {
  console.log("\n🛑 Download interrupted by user")
  process.exit(0)
})

process.on("SIGTERM", () => {
  console.log("\n🛑 Download terminated")
  process.exit(0)
})

// Run the download
main().catch((error) => {
  console.error("💥 Fatal error:", error)
  process.exit(1)
})
