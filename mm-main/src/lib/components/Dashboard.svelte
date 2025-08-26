<script>
	import { onMount } from 'svelte';
	
	let stats = $state({
		totalUrls: 0,
		totalKeywords: 0,
		lastProcessed: null,
		processingStatus: 'idle'
	});
	
	let recentUrls = $state([]);
	let topKeywords = $state([]);
	
	onMount(async () => {
		// Load sample data
		stats = {
			totalUrls: 15420,
			totalKeywords: 8934,
			lastProcessed: new Date().toISOString(),
			processingStatus: 'completed'
		};
		
		recentUrls = [
			{
				url: 'https://techcrunch.com/ai-breakthrough-2024',
				title: 'AI Breakthrough Transforms Research',
				keywords: ['artificial intelligence', 'machine learning', 'research'],
				processed_at: '2024-01-15T10:30:00Z'
			},
			{
				url: 'https://nature.com/climate-change-study',
				title: 'Climate Change Impact on Ecosystems',
				keywords: ['climate change', 'ecosystem', 'environment'],
				processed_at: '2024-01-15T09:15:00Z'
			},
			{
				url: 'https://arxiv.org/quantum-computing-advances',
				title: 'Quantum Computing Advances in 2024',
				keywords: ['quantum computing', 'technology', 'physics'],
				processed_at: '2024-01-15T08:45:00Z'
			}
		];
		
		topKeywords = [
			{ keyword: 'artificial intelligence', count: 1247 },
			{ keyword: 'climate change', count: 892 },
			{ keyword: 'quantum computing', count: 634 },
			{ keyword: 'machine learning', count: 567 },
			{ keyword: 'renewable energy', count: 445 }
		];
	});
</script>

<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
	<div class="mb-8">
		<h1 class="text-3xl font-bold text-gray-900">Research Dashboard</h1>
		<p class="text-gray-600 mt-2">Monitor your C4 RealNews dataset processing and explore research insights</p>
	</div>
	
	<!-- Stats Cards -->
	<div class="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
		<div class="bg-white rounded-lg shadow p-6">
			<div class="flex items-center">
				<div class="p-2 bg-blue-100 rounded-lg">
					<svg class="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"></path>
					</svg>
				</div>
				<div class="ml-4">
					<p class="text-sm font-medium text-gray-600">Total URLs</p>
					<p class="text-2xl font-bold text-gray-900">{stats.totalUrls.toLocaleString()}</p>
				</div>
			</div>
		</div>
		
		<div class="bg-white rounded-lg shadow p-6">
			<div class="flex items-center">
				<div class="p-2 bg-green-100 rounded-lg">
					<svg class="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"></path>
					</svg>
				</div>
				<div class="ml-4">
					<p class="text-sm font-medium text-gray-600">Keywords</p>
					<p class="text-2xl font-bold text-gray-900">{stats.totalKeywords.toLocaleString()}</p>
				</div>
			</div>
		</div>
		
		<div class="bg-white rounded-lg shadow p-6">
			<div class="flex items-center">
				<div class="p-2 bg-purple-100 rounded-lg">
					<svg class="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path>
					</svg>
				</div>
				<div class="ml-4">
					<p class="text-sm font-medium text-gray-600">Status</p>
					<p class="text-2xl font-bold text-gray-900 capitalize">{stats.processingStatus}</p>
				</div>
			</div>
		</div>
		
		<div class="bg-white rounded-lg shadow p-6">
			<div class="flex items-center">
				<div class="p-2 bg-yellow-100 rounded-lg">
					<svg class="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
					</svg>
				</div>
				<div class="ml-4">
					<p class="text-sm font-medium text-gray-600">Last Updated</p>
					<p class="text-sm font-bold text-gray-900">
						{stats.lastProcessed ? new Date(stats.lastProcessed).toLocaleDateString() : 'Never'}
					</p>
				</div>
			</div>
		</div>
	</div>
	
	<div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
		<!-- Recent URLs -->
		<div class="bg-white rounded-lg shadow">
			<div class="px-6 py-4 border-b border-gray-200">
				<h2 class="text-lg font-semibold text-gray-900">Recent URLs Processed</h2>
			</div>
			<div class="p-6">
				<div class="space-y-4">
					{#each recentUrls as item}
						<div class="border-l-4 border-blue-500 pl-4">
							<h3 class="font-medium text-gray-900">{item.title}</h3>
							<p class="text-sm text-blue-600 hover:underline cursor-pointer">{item.url}</p>
							<div class="flex flex-wrap gap-1 mt-2">
								{#each item.keywords as keyword}
									<span class="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded">{keyword}</span>
								{/each}
							</div>
							<p class="text-xs text-gray-500 mt-1">
								{new Date(item.processed_at).toLocaleString()}
							</p>
						</div>
					{/each}
				</div>
			</div>
		</div>
		
		<!-- Top Keywords -->
		<div class="bg-white rounded-lg shadow">
			<div class="px-6 py-4 border-b border-gray-200">
				<h2 class="text-lg font-semibold text-gray-900">Top Keywords</h2>
			</div>
			<div class="p-6">
				<div class="space-y-3">
					{#each topKeywords as item}
						<div class="flex items-center justify-between">
							<span class="text-gray-900 font-medium">{item.keyword}</span>
							<div class="flex items-center space-x-2">
								<div class="w-24 bg-gray-200 rounded-full h-2">
									<div 
										class="bg-blue-600 h-2 rounded-full" 
										style="width: {(item.count / topKeywords[0].count) * 100}%"
									></div>
								</div>
								<span class="text-sm text-gray-600">{item.count}</span>
							</div>
						</div>
					{/each}
				</div>
			</div>
		</div>
	</div>
	
	<!-- Quick Actions -->
	<div class="mt-8 bg-white rounded-lg shadow p-6">
		<h2 class="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
		<div class="flex flex-wrap gap-4">
			<a 
				href="/mindmap" 
				class="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
			>
				Generate Mind Map
			</a>
			<a 
				href="/processor" 
				class="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
			>
				Process New Data
			</a>
			<button class="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors">
				Export Data
			</button>
		</div>
	</div>
</div>
