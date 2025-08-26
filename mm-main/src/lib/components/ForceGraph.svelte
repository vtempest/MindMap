<script>
	import { onMount } from 'svelte';
	
	let { data } = $props();
	let container;
	let svg;
	let simulation;
	
	onMount(() => {
		if (typeof window !== 'undefined') {
			import('d3').then((d3) => {
				createGraph(d3);
			});
		}
		
		return () => {
			if (simulation) {
				simulation.stop();
			}
		};
	});
	
	function createGraph(d3) {
		// Clear previous content
		d3.select(container).selectAll('*').remove();
		
		const width = 800;
		const height = 600;
		
		svg = d3.select(container)
			.append('svg')
			.attr('width', width)
			.attr('height', height)
			.attr('viewBox', [0, 0, width, height])
			.style('max-width', '100%')
			.style('height', 'auto');
		
		// Create zoom behavior
		const zoom = d3.zoom()
			.scaleExtent([0.1, 4])
			.on('zoom', (event) => {
				g.attr('transform', event.transform);
			});
		
		svg.call(zoom);
		
		const g = svg.append('g');
		
		// Create arrow markers for directed edges
		svg.append('defs').selectAll('marker')
			.data(['end'])
			.enter().append('marker')
			.attr('id', String)
			.attr('viewBox', '0 -5 10 10')
			.attr('refX', 20)
			.attr('refY', 0)
			.attr('markerWidth', 6)
			.attr('markerHeight', 6)
			.attr('orient', 'auto')
			.append('path')
			.attr('d', 'M0,-5L10,0L0,5')
			.attr('fill', '#999');
		
		// Create force simulation
		simulation = d3.forceSimulation(data.nodes)
			.force('link', d3.forceLink(data.edges).id(d => d.id).distance(100))
			.force('charge', d3.forceManyBody().strength(-300))
			.force('center', d3.forceCenter(width / 2, height / 2))
			.force('collision', d3.forceCollide().radius(30));
		
		// Create links
		const link = g.append('g')
			.selectAll('line')
			.data(data.edges)
			.enter().append('line')
			.attr('stroke', '#999')
			.attr('stroke-opacity', 0.6)
			.attr('stroke-width', 2)
			.attr('marker-end', 'url(#end)');
		
		// Create nodes
		const node = g.append('g')
			.selectAll('g')
			.data(data.nodes)
			.enter().append('g')
			.call(d3.drag()
				.on('start', dragstarted)
				.on('drag', dragged)
				.on('end', dragended));
		
		// Add circles for nodes
		node.append('circle')
			.attr('r', d => d.type === 'keyword' ? 15 : 12)
			.attr('fill', d => d.type === 'keyword' ? '#3b82f6' : '#10b981')
			.attr('stroke', '#fff')
			.attr('stroke-width', 2);
		
		// Add labels
		node.append('text')
			.text(d => d.label)
			.attr('x', 0)
			.attr('y', 25)
			.attr('text-anchor', 'middle')
			.attr('font-size', '12px')
			.attr('font-weight', 'bold')
			.attr('fill', '#374151');
		
		// Add tooltips
		node.append('title')
			.text(d => d.type === 'url' ? `${d.label}\n${d.url}` : d.label);
		
		// Add click handler for URL nodes
		node.filter(d => d.type === 'url')
			.style('cursor', 'pointer')
			.on('click', (event, d) => {
				if (d.url) {
					window.open(d.url, '_blank');
				}
			});
		
		// Update positions on simulation tick
		simulation.on('tick', () => {
			link
				.attr('x1', d => d.source.x)
				.attr('y1', d => d.source.y)
				.attr('x2', d => d.target.x)
				.attr('y2', d => d.target.y);
			
			node
				.attr('transform', d => `translate(${d.x},${d.y})`);
		});
		
		function dragstarted(event, d) {
			if (!event.active) simulation.alphaTarget(0.3).restart();
			d.fx = d.x;
			d.fy = d.y;
		}
		
		function dragged(event, d) {
			d.fx = event.x;
			d.fy = event.y;
		}
		
		function dragended(event, d) {
			if (!event.active) simulation.alphaTarget(0);
			d.fx = null;
			d.fy = null;
		}
	}
	
	// Recreate graph when data changes
	$effect(() => {
		if (data && container) {
			if (typeof window !== 'undefined') {
				import('d3').then((d3) => {
					createGraph(d3);
				});
			}
		}
	});
</script>

<div bind:this={container} class="w-full h-96 border border-gray-200 rounded-lg bg-gray-50">
	<!-- D3.js graph will be rendered here -->
</div>

<div class="mt-4 text-sm text-gray-600">
	<div class="flex items-center space-x-4">
		<div class="flex items-center space-x-2">
			<div class="w-4 h-4 bg-blue-600 rounded-full"></div>
			<span>Keywords</span>
		</div>
		<div class="flex items-center space-x-2">
			<div class="w-4 h-4 bg-green-600 rounded-full"></div>
			<span>URLs (clickable)</span>
		</div>
	</div>
	<p class="mt-2">Drag nodes to rearrange • Zoom with mouse wheel • Click URL nodes to open links</p>
</div>
