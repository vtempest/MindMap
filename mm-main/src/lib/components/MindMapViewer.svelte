<script>
	import { onMount } from 'svelte';
	import ForceGraph from './ForceGraph.svelte';
	
	let searchQuery = $state('');
	let selectedKeywords = $state([]);
	let mindMapData = $state(null);
	let isGenerating = $state(false);
	
	// Sample keywords for selection
	let availableKeywords = [
		'artificial intelligence', 'machine learning', 'climate change', 
		'quantum computing', 'renewable energy', 'biotechnology',
		'space exploration', 'cybersecurity', 'blockchain', 'robotics'
	];
	
	// Sample mind map data
	let sampleMindMap = {
		nodes: [
			{ id: 'ai', label: 'Artificial Intelligence', type: 'keyword', x: 0, y: 0 },
			{ id: 'ml', label: 'Machine Learning', type: 'keyword', x: 100, y: 50 },
			{ id: 'dl', label: 'Deep Learning', type: 'keyword', x: 200, y: 0 },
			{ id: 'nlp', label: 'Natural Language Processing', type: 'keyword', x: 150, y: -100 },
			{ id: 'cv', label: 'Computer Vision', type: 'keyword', x: 50, y: -150 },
			{ id: 'url1', label: 'AI Breakthrough 2024', type: 'url', url: 'https://techcrunch.com/ai-breakthrough-2024', x: -100, y: 100 },
			{ id: 'url2', label: 'Machine Learning Advances', type: 'url', url: 'https://nature.com/ml-advances', x: 200, y: 150 },
			{ id: 'url3', label: 'Deep Learning Research', type: 'url', url: 'https://arxiv.org/deep-learning-2024', x: 300, y: 50 },
			{ id: 'url4', label: 'NLP Applications', type: 'url', url: 'https://acl-anthology.org/nlp-apps', x: 250, y: -150 },
			{ id: 'url5', label: 'Computer Vision Trends', type: 'url', url: 'https://cvpr.org/vision-trends', x: 100, y: -250 }
		],
		edges: [
			{ from: 'ai', to: 'ml' },
			{ from: 'ml', to: 'dl' },
			{ from: 'ai', to: 'nlp' },
			{ from: 'ai', to: 'cv' },
			{ from: 'ai', to: 'url1' },
			{ from: 'ml', to: 'url2' },
			{ from: 'dl', to: 'url3' },
			{ from: 'nlp', to: 'url4' },
			{ from: 'cv', to: 'url5' },
			{ from: 'ml', to: 'nlp' },
			{ from: 'dl', to: 'cv' }
		]
	};
	
	onMount(() => {
		mindMapData = sampleMindMap;
	});
	
	function toggleKeyword(keyword) {
		if (selectedKeywords.includes(keyword)) {
			selectedKeywords = selectedKeywords.filter(k => k !== keyword);
		} else {
			selectedKeywords = [...selectedKeywords, keyword];
		}
	}
	
	async function generateMindMap() {
		if (selectedKeywords.length === 0) {
			alert('Please select at least one keyword');
			return;
		}
		
		isGenerating = true;
		
		try {
			// Simulate API call delay
			await new Promise(resolve => setTimeout(resolve, 2000));
			
			// For demo, just show the sample data
			mindMapData = sampleMindMap;
		} catch (error) {
			console.error('Error generating mind map:', error);
			alert('Error generating mind map. Please try again.');
		} finally {
			isGenerating = false;
		}
	}
	
	function clearSelection() {
		selectedKeywords = [];
		mindMapData = null;
	}
</script>

<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
	<div class="mb-8">
		<h1 class="text-3xl font-bold text-gray-900">AI Mind Map Generator</h1>
		<p class="text-gray-600 mt-2">Generate interactive mind maps from your research data using AI</p>
	</div>
	
	<!-- Controls -->
	<div class="bg-white rounded-lg shadow p-6 mb-8">
		<div class="space-y-6">
			<!-- Search Input -->
			<div>
				<label for="search" class="block text-sm font-medium text-gray-700 mb-2">
					Search Keywords
				</label>
				<input
					id="search"
					type="text"
					bind:value={searchQuery}
					placeholder="Search for keywords..."
					class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
				/>
			</div>
			
			<!-- Keyword Selection -->
			<div>
				<label class="block text-sm font-medium text-gray-700 mb-2">
					Select Keywords ({selectedKeywords.length} selected)
				</label>
				<div class="flex flex-wrap gap-2">
					{#each availableKeywords.filter(k => k.toLowerCase().includes(searchQuery.toLowerCase())) as keyword}
						<button
							onclick={() => toggleKeyword(keyword)}
							class="px-3 py-1 rounded-full text-sm transition-colors
								{selectedKeywords.includes(keyword) 
									? 'bg-blue-600 text-white' 
									: 'bg-gray-200 text-gray-700 hover:bg-gray-300'}"
						>
							{keyword}
						</button>
					{/each}
				</div>
			</div>
			
			<!-- Action Buttons -->
			<div class="flex space-x-4">
				<button
					onclick={generateMindMap}
					disabled={isGenerating || selectedKeywords.length === 0}
					class="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
				>
					{isGenerating ? 'Generating...' : 'Generate Mind Map'}
				</button>
				<button
					onclick={clearSelection}
					class="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
				>
					Clear Selection
				</button>
			</div>
		</div>
	</div>
	
	<!-- Mind Map Visualization -->
	{#if mindMapData}
		<div class="bg-white rounded-lg shadow">
			<div class="px-6 py-4 border-b border-gray-200">
				<h2 class="text-lg font-semibold text-gray-900">Generated Mind Map</h2>
				<p class="text-sm text-gray-600">
					{mindMapData.nodes.length} nodes, {mindMapData.edges.length} connections
				</p>
			</div>
			<div class="p-6">
				<ForceGraph data={mindMapData} />
			</div>
		</div>
	{:else}
		<div class="bg-white rounded-lg shadow p-12 text-center">
			<svg class="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
				<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"></path>
			</svg>
			<h3 class="text-lg font-medium text-gray-900 mb-2">No Mind Map Generated</h3>
			<p class="text-gray-600">Select keywords and click "Generate Mind Map" to create your visualization</p>
		</div>
	{/if}
</div>
