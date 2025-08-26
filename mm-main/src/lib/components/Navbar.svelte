<script>
	import { page } from '$app/stores';
	
	let currentPath = $state('');
	
	$effect(() => {
		currentPath = $page.url.pathname;
	});
</script>

<nav class="bg-white shadow-lg border-b">
	<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
		<div class="flex justify-between h-16">
			<div class="flex items-center">
				<a href="/" class="flex items-center space-x-2">
					<div class="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
						<span class="text-white font-bold text-sm">Q</span>
					</div>
					<span class="text-xl font-bold text-gray-900">QwkSearch</span>
				</a>
			</div>
			
			<div class="flex items-center space-x-8">
				<a 
					href="/" 
					class="px-3 py-2 rounded-md text-sm font-medium transition-colors
						{currentPath === '/' ? 'text-blue-600 bg-blue-50' : 'text-gray-700 hover:text-blue-600'}"
				>
					Dashboard
				</a>
				<a 
					href="/mindmap" 
					class="px-3 py-2 rounded-md text-sm font-medium transition-colors
						{currentPath === '/mindmap' ? 'text-blue-600 bg-blue-50' : 'text-gray-700 hover:text-blue-600'}"
				>
					Mind Map
				</a>
				<a 
					href="/processor" 
					class="px-3 py-2 rounded-md text-sm font-medium transition-colors
						{currentPath === '/processor' ? 'text-blue-600 bg-blue-50' : 'text-gray-700 hover:text-blue-600'}"
				>
					Data Processor
				</a>
			</div>
		</div>
	</div>
</nav>
