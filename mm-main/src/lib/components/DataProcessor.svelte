<script>
	import { onMount } from 'svelte';
	
	let processingStatus = $state('idle');
	let progress = $state(0);
	let logs = $state([]);
	let downloadProgress = $state(0);
	let isDownloading = $state(false);
	
	function addLog(message, type = 'info') {
		logs = [...logs, {
			timestamp: new Date().toISOString(),
			message,
			type
		}];
	}
	
	async function startDownload() {
		isDownloading = true;
		downloadProgress = 0;
		addLog('Starting C4 RealNews dataset download...', 'info');
		
		// Simulate download progress
		const interval = setInterval(() => {
			downloadProgress += Math.random() * 10;
			if (downloadProgress >= 100) {
				downloadProgress = 100;
				clearInterval(interval);
				isDownloading = false;
				addLog('Download completed successfully!', 'success');
			}
		}, 500);
	}
	
	async function startProcessing() {
		processingStatus = 'processing';
		progress = 0;
		addLog('Starting data processing pipeline...', 'info');
		
		const steps = [
			'Parsing JSON files...',
			'Extracting URLs and text content...',
			'Generating keywords with AI...',
			'Storing in database...',
			'Creating vector embeddings...',
			'Building UMAP graph...'
		];
		
		for (let i = 0; i < steps.length; i++) {
			addLog(steps[i], 'info');
			await new Promise(resolve => setTimeout(resolve, 2000));
			progress = ((i + 1) / steps.length) * 100;
		}
		
		processingStatus = 'completed';
		addLog('Processing completed successfully!', 'success');
	}
	
	function clearLogs() {
		logs = [];
	}
	
	onMount(() => {
		addLog('Data processor initialized', 'info');
	});
</script>

<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
	<div class="mb-8">
		<h1 class="text-3xl font-bold text-gray-900">C4 RealNews Data Processor</h1>
		<p class="text-gray-600 mt-2">Download and process the C4 RealNews dataset for mind map generation</p>
	</div>
	
	<!-- Control Panel -->
	<div class="bg-white rounded-lg shadow p-6 mb-8">
		<h2 class="text-lg font-semibold text-gray-900 mb-4">Processing Controls</h2>
		
		<div class="grid grid-cols-1 md:grid-cols-2 gap-6">
			<!-- Download Section -->
			<div class="space-y-4">
				<h3 class="font-medium text-gray-900">1. Download Dataset</h3>
				<p class="text-sm text-gray-600">Download the C4 RealNews dataset (~15GB)</p>
				
				{#if isDownloading}
					<div class="space-y-2">
						<div class="flex justify-between text-sm">
							<span>Downloading...</span>
							<span>{downloadProgress.toFixed(1)}%</span>
						</div>
						<div class="w-full bg-gray-200 rounded-full h-2">
							<div 
								class="bg-blue-600 h-2 rounded-full transition-all duration-300" 
								style="width: {downloadProgress}%"
							></div>
						</div>
					</div>
				{:else}
					<button
						onclick={startDownload}
						class="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
					>
						Start Download
					</button>
				{/if}
			</div>
			
			<!-- Processing Section -->
			<div class="space-y-4">
				<h3 class="font-medium text-gray-900">2. Process Data</h3>
				<p class="text-sm text-gray-600">Extract keywords and build cache database</p>
				
				{#if processingStatus === 'processing'}
					<div class="space-y-2">
						<div class="flex justify-between text-sm">
							<span>Processing...</span>
							<span>{progress.toFixed(1)}%</span>
						</div>
						<div class="w-full bg-gray-200 rounded-full h-2">
							<div 
								class="bg-green-600 h-2 rounded-full transition-all duration-300" 
								style="width: {progress}%"
							></div>
						</div>
					</div>
				{:else}
					<button
						onclick={startProcessing}
						disabled={processingStatus === 'processing'}
						class="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
					>
						{processingStatus === 'completed' ? 'Reprocess Data' : 'Start Processing'}
					</button>
				{/if}
			</div>
		</div>
	</div>
	
	<!-- Configuration -->
	<div class="bg-white rounded-lg shadow p-6 mb-8">
		<h2 class="text-lg font-semibold text-gray-900 mb-4">Configuration</h2>
		
		<div class="grid grid-cols-1 md:grid-cols-3 gap-6">
			<div>
				<label class="block text-sm font-medium text-gray-700 mb-2" for="keywords-per-document">
					Keywords per Document
				</label>
				<input
					id="keywords-per-document"
					type="number"
					value="10"
					min="1"
					max="50"
					class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
				/>
			</div>
			
			<div>
				<label class="block text-sm font-medium text-gray-700 mb-2" for="batch-size">
					Batch Size
				</label>
				<input
					id="batch-size"
					type="number"
					value="1000"
					min="100"
					max="10000"
					class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
				/>
			</div>
			
			<div>
				<label class="block text-sm font-medium text-gray-700 mb-2" for="umap-dimensions">
					UMAP Dimensions
				</label>
				<select id="umap-dimensions" class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500">
					<option value="2">2D</option>
					<option value="3">3D</option>
				</select>
			</div>
		</div>
	</div>
	
	<!-- Processing Logs -->
	<div class="bg-white rounded-lg shadow">
		<div class="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
			<h2 class="text-lg font-semibold text-gray-900">Processing Logs</h2>
			<button
				onclick={clearLogs}
				class="px-3 py-1 text-sm bg-gray-600 text-white rounded hover:bg-gray-700 transition-colors"
			>
				Clear Logs
			</button>
		</div>
		<div class="p-6">
			<div class="bg-gray-900 text-green-400 p-4 rounded-lg font-mono text-sm max-h-96 overflow-y-auto">
				{#each logs as log}
					<div class="mb-1">
						<span class="text-gray-500">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
						<span class="ml-2 {log.type === 'error' ? 'text-red-400' : log.type === 'success' ? 'text-green-400' : 'text-blue-400'}">
							{log.message}
						</span>
					</div>
				{/each}
				{#if logs.length === 0}
					<div class="text-gray-500">No logs yet...</div>
				{/if}
			</div>
		</div>
	</div>
</div>
