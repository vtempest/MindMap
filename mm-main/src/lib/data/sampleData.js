// Sample data representing processed C4 RealNews entries
export const sampleUrls = [
  {
    id: 1,
    url: "https://techcrunch.com/ai-breakthrough-2024",
    title: "AI Breakthrough Transforms Research Methodology",
    text: "Artificial intelligence has reached a new milestone with breakthrough algorithms that can process and analyze research data at unprecedented speeds...",
    keywords: ["artificial intelligence", "machine learning", "research", "algorithms", "data analysis"],
    processed_at: "2024-01-15T10:30:00Z",
    cache_timestamp: "2024-01-15T10:30:00Z",
  },
  {
    id: 2,
    url: "https://nature.com/climate-change-study",
    title: "Climate Change Impact on Global Ecosystems",
    text: "A comprehensive study reveals the far-reaching effects of climate change on biodiversity and ecosystem stability across different regions...",
    keywords: ["climate change", "ecosystem", "biodiversity", "environment", "sustainability"],
    processed_at: "2024-01-15T09:15:00Z",
    cache_timestamp: "2024-01-15T09:15:00Z",
  },
  {
    id: 3,
    url: "https://arxiv.org/quantum-computing-advances",
    title: "Quantum Computing Advances in Error Correction",
    text: "Recent developments in quantum error correction have brought us closer to practical quantum computing applications...",
    keywords: ["quantum computing", "error correction", "quantum algorithms", "technology", "physics"],
    processed_at: "2024-01-15T08:45:00Z",
    cache_timestamp: "2024-01-15T08:45:00Z",
  },
  {
    id: 4,
    url: "https://science.org/renewable-energy-breakthrough",
    title: "Solar Panel Efficiency Reaches New Heights",
    text: "Scientists have developed a new type of solar panel that achieves record-breaking efficiency rates...",
    keywords: ["renewable energy", "solar panels", "efficiency", "clean technology", "sustainability"],
    processed_at: "2024-01-15T07:20:00Z",
    cache_timestamp: "2024-01-15T07:20:00Z",
  },
  {
    id: 5,
    url: "https://mit.edu/robotics-research",
    title: "Autonomous Robots Learn Complex Tasks",
    text: "MIT researchers have developed robots that can learn and adapt to complex tasks through advanced machine learning techniques...",
    keywords: ["robotics", "autonomous systems", "machine learning", "artificial intelligence", "automation"],
    processed_at: "2024-01-15T06:10:00Z",
    cache_timestamp: "2024-01-15T06:10:00Z",
  },
]

export const sampleKeywords = [
  { keyword: "artificial intelligence", count: 1247, urls: [1, 5] },
  { keyword: "climate change", count: 892, urls: [2] },
  { keyword: "quantum computing", count: 634, urls: [3] },
  { keyword: "machine learning", count: 567, urls: [1, 5] },
  { keyword: "renewable energy", count: 445, urls: [4] },
  { keyword: "robotics", count: 334, urls: [5] },
  { keyword: "sustainability", count: 298, urls: [2, 4] },
  { keyword: "technology", count: 256, urls: [3, 4] },
  { keyword: "research", count: 234, urls: [1] },
  { keyword: "environment", count: 189, urls: [2] },
]

// Sample mind map data structure
export const sampleMindMapData = {
  nodes: [
    // Keyword nodes
    { id: "ai", label: "Artificial Intelligence", type: "keyword", size: 20 },
    { id: "ml", label: "Machine Learning", type: "keyword", size: 18 },
    { id: "climate", label: "Climate Change", type: "keyword", size: 16 },
    { id: "quantum", label: "Quantum Computing", type: "keyword", size: 15 },
    { id: "renewable", label: "Renewable Energy", type: "keyword", size: 14 },
    { id: "robotics", label: "Robotics", type: "keyword", size: 13 },

    // URL nodes
    {
      id: "url1",
      label: "AI Breakthrough 2024",
      type: "url",
      url: "https://techcrunch.com/ai-breakthrough-2024",
      size: 10,
    },
    { id: "url2", label: "Climate Study", type: "url", url: "https://nature.com/climate-change-study", size: 10 },
    {
      id: "url3",
      label: "Quantum Advances",
      type: "url",
      url: "https://arxiv.org/quantum-computing-advances",
      size: 10,
    },
    {
      id: "url4",
      label: "Solar Breakthrough",
      type: "url",
      url: "https://science.org/renewable-energy-breakthrough",
      size: 10,
    },
    { id: "url5", label: "Robot Learning", type: "url", url: "https://mit.edu/robotics-research", size: 10 },
  ],
  edges: [
    // Keyword to keyword relationships
    { from: "ai", to: "ml", weight: 0.8 },
    { from: "ai", to: "robotics", weight: 0.6 },
    { from: "climate", to: "renewable", weight: 0.7 },

    // Keyword to URL relationships
    { from: "ai", to: "url1", weight: 0.9 },
    { from: "ml", to: "url1", weight: 0.8 },
    { from: "climate", to: "url2", weight: 0.9 },
    { from: "quantum", to: "url3", weight: 0.9 },
    { from: "renewable", to: "url4", weight: 0.9 },
    { from: "robotics", to: "url5", weight: 0.9 },
    { from: "ai", to: "url5", weight: 0.7 },
    { from: "ml", to: "url5", weight: 0.8 },
  ],
}
