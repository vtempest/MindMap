<script>
  import { onMount, onDestroy } from 'svelte';
  import * as d3 from 'd3';
  import { parse } from '@babel/parser';
  import traverse from '@babel/traverse';
  import JSZip from 'jszip';

  // State variables
  let svgRef;
  let tooltipRef;
  let fileInputRef;
  let zipInputRef;
  let zoomRef = null;
  let analysisData = { nodes: [], links: [] };
  let filteredData = { nodes: [], links: [] };
  let files = [];
  let isProcessing = false;
  let githubUrl = '';
  let simulation = null;
  let searchTerm = '';
  let isMenuOpen = false;
  let selectedTypes = new Set(['file', 'function', 'class', 'external']);
  let toastMessage = '';
  let toastType = 'info';
  let showToast = false;

  const colors = {
    file: '#FF6B6B',
    function: '#4ECDC4',
    external: '#9B59B6',
    class: '#98D8C8',
    connection: '#FF8C42',
    highlighted: '#FFD700'
  };

  // Toast functionality
  function toast(message, type = 'info') {
    toastMessage = message;
    toastType = type;
    showToast = true;
    setTimeout(() => {
      showToast = false;
    }, 3000);
  }

  function extractGithubInfo(url) {
    const match = url.match(/github\.com\/([^/]+)\/([^/]+)/);
    if (match) {
      return { owner: match[1], repo: match[2].replace('.git', '') };
    }
    return null;
  }

  async function extractTextFilesFromZip(zip) {
    const textExtensions = new Set([
      '.txt', '.md', '.json', '.xml', '.html', '.css', '.js', '.jsx', '.ts', '.tsx',
      '.py', '.java', '.c', '.cpp', '.h', '.sh', '.bat', '.rb', '.go', '.php',
      '.pl', '.swift', '.rs', '.scala', '.kt', '.m', '.r', '.sql', '.yml', '.yaml',
      '.ini', '.cfg', '.dockerfile', '.makefile', '.gradle', '.pom', '.properties'
    ]);

    const textFiles = {};

    await Promise.all(
      Object.keys(zip.files).map(async (filename) => {
        const file = zip.files[filename];
        if (file.dir) return;

        const extension = filename.slice(filename.lastIndexOf('.')).toLowerCase();
        if (!textExtensions.has(extension)) return;

        try {
          textFiles[filename] = await file.async('text');
        } catch (error) {
          console.warn(`Skipping ${filename} - failed to decode as text`);
        }
      })
    );

    return textFiles;
  }

  async function fetchGithubRepo(url) {
    const githubInfo = extractGithubInfo(url);
    if (!githubInfo) {
      toast('Please provide a valid GitHub repository URL', 'error');
      return;
    }

    isProcessing = true;
    try {
      const { owner, repo } = githubInfo;

      let defaultBranch = 'main';
      try {
        const repoResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}`);
        if (repoResponse.ok) {
          const repoData = await repoResponse.json();
          defaultBranch = repoData.default_branch;
        } else if (repoResponse.status === 404) {
          throw new Error('Repository not found. Please check the URL and make sure the repository is public.');
        }
      } catch (error) {
        if (error instanceof Error && error.message.includes('Repository not found')) {
          throw error;
        }
        console.warn('Could not fetch repository info, using default branch "main"');
      }

      toast('Getting file list from GitHub...');

      const treeResponse = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/git/trees/${defaultBranch}?recursive=1`
      );

      if (!treeResponse.ok) {
        if (treeResponse.status === 403) {
          throw new Error('GitHub API rate limit exceeded. Please try again later or use the zip upload option.');
        } else if (treeResponse.status === 404) {
          throw new Error(`Branch '${defaultBranch}' not found. The repository might be empty or private.`);
        }
        throw new Error(`Failed to fetch repository tree: ${treeResponse.statusText}`);
      }

      const treeData = await treeResponse.json();

      const jsFiles = treeData.tree.filter(
        (item) =>
          item.type === 'blob' &&
          item.path.match(/\.(js|ts|jsx|tsx)$/) &&
          !item.path.includes('node_modules') &&
          !item.path.includes('.git') &&
          !item.path.includes('dist/') &&
          !item.path.includes('build/')
      );

      if (jsFiles.length === 0) {
        throw new Error('No JavaScript/TypeScript files found in this repository.');
      }

      const maxFiles = 30;
      const filesToProcess = jsFiles.slice(0, maxFiles);

      if (jsFiles.length > maxFiles) {
        toast(`Processing first ${maxFiles} files out of ${jsFiles.length} found. Upload as zip for complete analysis.`);
      }

      toast(`Fetching ${filesToProcess.length} files...`);

      const fileContents = [];
      const batchSize = 5;

      for (let i = 0; i < filesToProcess.length; i += batchSize) {
        const batch = filesToProcess.slice(i, i + batchSize);

        await Promise.all(
          batch.map(async (file) => {
            try {
              const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${defaultBranch}/${file.path}`;
              const response = await fetch(rawUrl);

              if (response.ok) {
                const content = await response.text();
                fileContents.push({
                  name: file.path.split('/').pop() || file.path,
                  content,
                  path: file.path
                });
              } else {
                console.warn(`Failed to fetch ${file.path}: ${response.statusText}`);
              }
            } catch (error) {
              console.warn(`Error fetching ${file.path}:`, error);
            }
          })
        );

        if (i + batchSize < filesToProcess.length) {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      }

      if (fileContents.length === 0) {
        throw new Error('Could not fetch any files from the repository. Please try uploading a zip file instead.');
      }

      files = fileContents;
      await processFileContents(fileContents);

      toast(`Successfully analyzed ${fileContents.length} files from ${owner}/${repo}`);
    } catch (error) {
      console.error('Error fetching GitHub repo:', error);
      toast(error instanceof Error ? error.message : 'Failed to fetch GitHub repository', 'error');
    } finally {
      isProcessing = false;
    }
  }

  async function handleZipUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    isProcessing = true;
    try {
      const zip = new JSZip();
      const zipContent = await zip.loadAsync(file);

      const allTextFiles = await extractTextFilesFromZip(zipContent);

      const jsFiles = Object.entries(allTextFiles).filter(([filename]) => {
        return filename.match(/\.(js|ts|jsx|tsx)$/) && !filename.includes('node_modules');
      });

      const fileContents = jsFiles.map(([path, content]) => ({
        name: path.split('/').pop() || path,
        content,
        path
      }));

      files = fileContents;
      await processFileContents(fileContents);

      toast(`Analyzed ${fileContents.length} files from the zip archive`);
    } catch (error) {
      console.error('Error processing zip file:', error);
      toast('Failed to process zip file', 'error');
    } finally {
      isProcessing = false;
    }
  }

  async function processFiles(fileList) {
    isProcessing = true;
    const fileArray = Array.from(fileList);
    const fileContents = [];

    for (const file of fileArray) {
      if (file.name.match(/\.(js|ts|jsx|tsx)$/)) {
        const content = await file.text();
        fileContents.push({
          name: file.name,
          content,
          path: file.name
        });
      }
    }

    files = fileContents;
    await processFileContents(fileContents);
    isProcessing = false;
  }

  async function processFileContents(fileContents) {
    const nodes = [];
    const links = [];
    const nodeMap = new Map();
    const exportMap = new Map();
    const importMap = new Map();
    let nodeId = 0;

    // First pass: create file nodes and extract exports/imports
    for (const file of fileContents) {
      const fileName = file.name;
      const filePath = file.path;

      // Create file node
      const fileNodeId = `file_${nodeId++}`;
      const fileNode = {
        id: fileNodeId,
        name: fileName,
        type: 'file',
        details: `File: ${fileName}\nPath: ${filePath}\nSize: ${file.content.length} chars`,
        fileName,
        x: Math.random() * 800,
        y: Math.random() * 600
      };
      nodes.push(fileNode);
      nodeMap.set(fileName, fileNodeId);

      try {
        const ast = parse(file.content, {
          sourceType: 'module',
          plugins: ['jsx', 'typescript', 'decorators-legacy']
        });

        traverse(ast, {
          FunctionDeclaration(path) {
            const funcName = path.node.id?.name;
            if (funcName) {
              const funcNodeId = `func_${nodeId++}`;
              const params = path.node.params.map((p) => (p.type === 'Identifier' ? p.name : 'complex')).join(', ');

              nodes.push({
                id: funcNodeId,
                name: funcName,
                type: 'function',
                details: `Function: ${funcName}\nParameters: (${params})\nFile: ${fileName}`,
                fileName,
                x: Math.random() * 800,
                y: Math.random() * 600
              });

              links.push({
                source: fileNodeId,
                target: funcNodeId,
                type: 'contains'
              });
            }
          },

          VariableDeclarator(path) {
            if (
              path.node.id?.type === 'Identifier' &&
              (path.node.init?.type === 'ArrowFunctionExpression' || path.node.init?.type === 'FunctionExpression')
            ) {
              const funcName = path.node.id.name;
              const funcNodeId = `func_${nodeId++}`;

              nodes.push({
                id: funcNodeId,
                name: funcName,
                type: 'function',
                details: `Function: ${funcName}\nType: Arrow/Expression\nFile: ${fileName}`,
                fileName,
                x: Math.random() * 800,
                y: Math.random() * 600
              });

              links.push({
                source: fileNodeId,
                target: funcNodeId,
                type: 'contains'
              });
            }
          },

          ClassDeclaration(path) {
            const className = path.node.id?.name;
            if (className) {
              const classNodeId = `class_${nodeId++}`;

              nodes.push({
                id: classNodeId,
                name: className,
                type: 'class',
                details: `Class: ${className}\nFile: ${fileName}`,
                fileName,
                x: Math.random() * 800,
                y: Math.random() * 600
              });

              links.push({
                source: fileNodeId,
                target: classNodeId,
                type: 'contains'
              });

              exportMap.set(`${fileName}:${className}`, {
                nodeId: classNodeId,
                fileName,
                exportName: className
              });
            }
          },

          ImportDeclaration(path) {
            const source = path.node.source.value;
            const isExternal = !source.startsWith('./') && !source.startsWith('../');

            if (isExternal) {
              const importKey = `${fileName}:${source}`;
              const specifiers = path.node.specifiers.map((spec) => {
                if (spec.type === 'ImportDefaultSpecifier') return `default as ${spec.local.name}`;
                if (spec.type === 'ImportNamespaceSpecifier') return `* as ${spec.local.name}`;
                return spec.type === 'ImportSpecifier'
                  ? spec.imported.type === 'Identifier'
                    ? spec.imported.name
                    : spec.local.name
                  : spec.local.name;
              });

              if (importMap.has(importKey)) {
                const existing = importMap.get(importKey);
                existing.importNames.push(...specifiers);
              } else {
                const importNodeId = `import_${nodeId++}`;

                nodes.push({
                  id: importNodeId,
                  name: source,
                  type: 'external',
                  details: `External Package: ${source}\nImports: ${specifiers.join(', ')}\nFile: ${fileName}`,
                  fileName,
                  x: Math.random() * 800,
                  y: Math.random() * 600
                });

                links.push({
                  source: fileNodeId,
                  target: importNodeId,
                  type: 'imports'
                });

                importMap.set(importKey, {
                  nodeId: importNodeId,
                  fileName,
                  importSource: source,
                  importNames: specifiers
                });
              }
            } else {
              const importKey = `${fileName}:${source}`;
              const specifiers = path.node.specifiers.map((spec) => {
                if (spec.type === 'ImportDefaultSpecifier') return `default as ${spec.local.name}`;
                if (spec.type === 'ImportNamespaceSpecifier') return `* as ${spec.local.name}`;
                return spec.type === 'ImportSpecifier'
                  ? spec.imported.type === 'Identifier'
                    ? spec.imported.name
                    : spec.local.name
                  : spec.local.name;
              });

              importMap.set(importKey, {
                nodeId: `import_${nodeId++}`,
                fileName,
                importSource: source,
                importNames: specifiers
              });
            }
          },

          ExportDefaultDeclaration(path) {
            if (path.node.declaration?.type === 'Identifier') {
              const exportName = path.node.declaration.name;
              exportMap.set(`${fileName}:default`, {
                nodeId: `export_${nodeId++}`,
                fileName,
                exportName
              });
            }
          },

          ExportNamedDeclaration(path) {
            if (path.node.specifiers) {
              path.node.specifiers.forEach((spec) => {
                if (spec.type === 'ExportSpecifier' && spec.exported.type === 'Identifier') {
                  const exportName = spec.exported.name;
                  exportMap.set(`${fileName}:${exportName}`, {
                    nodeId: `export_${nodeId++}`,
                    fileName,
                    exportName
                  });
                }
              });
            }
          }
        });
      } catch (error) {
        console.warn(`Failed to parse ${fileName}:`, error);
      }
    }

    // Second pass: create connections between files
    for (const [importKey, importInfo] of importMap) {
      const { fileName, importSource, importNames } = importInfo;
      
      if (importSource.startsWith('./') || importSource.startsWith('../')) {
        // Try to resolve relative imports
        const resolvedPath = resolveRelativeImport(fileName, importSource);
        const targetFileNode = nodeMap.get(resolvedPath);
        
        if (targetFileNode) {
          const sourceFileNode = nodeMap.get(fileName);
          if (sourceFileNode) {
            links.push({
              source: sourceFileNode,
              target: targetFileNode,
              type: 'imports'
            });
          }
        }
      }
    }

    analysisData = { nodes, links };
    filteredData = filterData(analysisData, searchTerm, selectedTypes);
    createVisualization(filteredData);
  }

  function resolveRelativeImport(currentFile, importPath) {
    // Simple resolution - in a real implementation, you'd handle this more robustly
    const pathParts = currentFile.split('/');
    pathParts.pop(); // Remove filename
    
    const importParts = importPath.split('/');
    for (const part of importParts) {
      if (part === '..') {
        pathParts.pop();
      } else if (part !== '.') {
        pathParts.push(part);
      }
    }
    
    const resolved = pathParts.join('/');
    // Try common extensions
    const extensions = ['.js', '.jsx', '.ts', '.tsx', '/index.js', '/index.jsx', '/index.ts', '/index.tsx'];
    
    for (const ext of extensions) {
      const candidate = resolved + ext;
      if (files.some(f => f.path === candidate || f.name === candidate.split('/').pop())) {
        return candidate.split('/').pop() || candidate;
      }
    }
    
    return resolved.split('/').pop() || resolved;
  }

  function filterData(data, search, types) {
    const filteredNodes = data.nodes.filter(node => {
      const matchesSearch = !search || 
        node.name.toLowerCase().includes(search.toLowerCase()) ||
        node.details.toLowerCase().includes(search.toLowerCase());
      const matchesType = types.has(node.type);
      return matchesSearch && matchesType;
    });

    const nodeIds = new Set(filteredNodes.map(n => n.id));
    const filteredLinks = data.links.filter(link => {
      const sourceId = typeof link.source === 'string' ? link.source : link.source.id;
      const targetId = typeof link.target === 'string' ? link.target : link.target.id;
      return nodeIds.has(sourceId) && nodeIds.has(targetId);
    });

    return { nodes: filteredNodes, links: filteredLinks };
  }

  function createVisualization(data) {
    if (!svgRef || data.nodes.length === 0) return;

    const svg = d3.select(svgRef);
    svg.selectAll('*').remove();

    const width = 800;
    const height = 600;

    const zoom = d3.zoom()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        container.attr('transform', event.transform);
      });

    svg.call(zoom);
    zoomRef = zoom;

    const container = svg.append('g');

    // Create simulation
    const sim = d3.forceSimulation(data.nodes)
      .force('link', d3.forceLink(data.links).id(d => d.id).distance(100))
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(30));

    simulation = sim;

    // Create links
    const link = container.append('g')
      .selectAll('line')
      .data(data.links)
      .enter().append('line')
      .attr('stroke', colors.connection)
      .attr('stroke-opacity', 0.6)
      .attr('stroke-width', 2);

    // Create nodes
    const node = container.append('g')
      .selectAll('circle')
      .data(data.nodes)
      .enter().append('circle')
      .attr('r', 20)
      .attr('fill', d => colors[d.type] || '#999')
      .attr('stroke', '#fff')
      .attr('stroke-width', 2)
      .call(d3.drag()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended));

    // Create labels
    const label = container.append('g')
      .selectAll('text')
      .data(data.nodes)
      .enter().append('text')
      .text(d => d.name)
      .attr('text-anchor', 'middle')
      .attr('dy', '.35em')
      .attr('font-size', '10px')
      .attr('fill', '#333')
      .attr('pointer-events', 'none');

    // Add tooltip
    node.on('mouseover', function(event, d) {
      if (tooltipRef) {
        tooltipRef.style.display = 'block';
        tooltipRef.style.left = (event.pageX + 10) + 'px';
        tooltipRef.style.top = (event.pageY + 10) + 'px';
        tooltipRef.innerHTML = d.details.replace(/\n/g, '<br>');
      }
    }).on('mouseout', function() {
      if (tooltipRef) {
        tooltipRef.style.display = 'none';
      }
    });

    // Update positions on tick
    sim.on('tick', () => {
      link
        .attr('x1', d => d.source.x)
        .attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x)
        .attr('y2', d => d.target.y);

      node
        .attr('cx', d => d.x)
        .attr('cy', d => d.y);

      label
        .attr('x', d => d.x)
        .attr('y', d => d.y);
    });

    function dragstarted(event, d) {
      if (!event.active) sim.alphaTarget(0.3).restart();
      d.fx = d.x;
      d.fy = d.y;
    }

    function dragged(event, d) {
      d.fx = event.x;
      d.fy = event.y;
    }

    function dragended(event, d) {
      if (!event.active) sim.alphaTarget(0);
      d.fx = null;
      d.fy = null;
    }
  }

  function handleSearch() {
    filteredData = filterData(analysisData, searchTerm, selectedTypes);
    createVisualization(filteredData);
  }

  function handleTypeFilter(type) {
    if (selectedTypes.has(type)) {
      selectedTypes.delete(type);
    } else {
      selectedTypes.add(type);
    }
    selectedTypes = selectedTypes; // Trigger reactivity
    filteredData = filterData(analysisData, searchTerm, selectedTypes);
    createVisualization(filteredData);
  }

  function centerView() {
    if (zoomRef && svgRef) {
      const svg = d3.select(svgRef);
      svg.transition().duration(750).call(
        zoomRef.transform,
        d3.zoomIdentity.translate(0, 0).scale(1)
      );
    }
  }

  function downloadData() {
    const dataStr = JSON.stringify(analysisData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'code-analysis.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  onMount(() => {
    if (filteredData.nodes.length > 0) {
      createVisualization(filteredData);
    }
  });

  onDestroy(() => {
    if (simulation) {
      simulation.stop();
    }
  });

  // Reactive statements
  $: if (searchTerm !== undefined || selectedTypes) {
    handleSearch();
  }
</script>

<div class="min-h-screen bg-gray-50 p-4">
  <!-- Toast notification -->
  {#if showToast}
    <div class="fixed top-4 right-4 z-50 p-4 rounded-lg shadow-lg {toastType === 'error' ? 'bg-red-500' : 'bg-blue-500'} text-white">
      {toastMessage}
    </div>
  {/if}

  <!-- Header -->
  <div class="mb-6">
    <h1 class="text-3xl font-bold text-gray-900 mb-2">Code Mind Map</h1>
    <p class="text-gray-600">Visualize your codebase structure and dependencies</p>
  </div>

  <!-- Mobile menu button -->
  <div class="md:hidden mb-4">
    <button
      on:click={() => isMenuOpen = !isMenuOpen}
      class="flex items-center px-4 py-2 bg-blue-500 text-white rounded-lg"
    >
      {#if isMenuOpen}
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
        </svg>
      {:else}
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"></path>
        </svg>
      {/if}
      <span class="ml-2">Menu</span>
    </button>
  </div>

  <div class="flex flex-col lg:flex-row gap-6">
    <!-- Control Panel -->
    <div class="lg:w-1/3 {isMenuOpen ? 'block' : 'hidden'} md:block">
      <div class="bg-white rounded-lg shadow-lg p-6">
        <h2 class="text-xl font-semibold mb-4">Upload Code</h2>
        
        <!-- File Upload -->
        <div class="mb-6">
          <label class="block text-sm font-medium text-gray-700 mb-2">
            Upload Files
          </label>
          <input
            bind:this={fileInputRef}
            type="file"
            multiple
            accept=".js,.jsx,.ts,.tsx"
            on:change={(e) => processFiles(e.target.files)}
            class="hidden"
          />
          <button
            on:click={() => fileInputRef?.click()}
            disabled={isProcessing}
            class="w-full flex items-center justify-center px-4 py-2 border-2 border-dashed border-gray-300 rounded-lg hover:border-gray-400 transition-colors disabled:opacity-50"
          >
            <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path>
            </svg>
            Choose Files
          </button>
        </div>

        <!-- Zip Upload -->
        <div class="mb-6">
          <label class="block text-sm font-medium text-gray-700 mb-2">
            Upload Zip Archive
          </label>
          <input
            bind:this={zipInputRef}
            type="file"
            accept=".zip"
            on:change={handleZipUpload}
            class="hidden"
          />
          <button
            on:click={() => zipInputRef?.click()}
            disabled={isProcessing}
            class="w-full flex items-center justify-center px-4 py-2 bg-gray-100 border border-gray-300 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
          >
            <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
            Upload Zip
          </button>
        </div>

        <!-- GitHub URL -->
        <div class="mb-6">
          <label class="block text-sm font-medium text-gray-700 mb-2">
            GitHub Repository URL
          </label>
          <div class="flex gap-2">
            <input
              bind:value={githubUrl}
              type="url"
              placeholder="https://github.com/user/repo"
              class="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              on:click={() => fetchGithubRepo(githubUrl)}
              disabled={isProcessing || !githubUrl}
              class="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors disabled:opacity-50"
            >
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path>
              </svg>
            </button>
          </div>
        </div>

        {#if isProcessing}
          <div class="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div class="flex items-center">
              <svg class="animate-spin -ml-1 mr-3 h-5 w-5 text-blue-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span class="text-blue-700">Processing files...</span>
            </div>
          </div>
        {/if}

        <!-- Search and Filters -->
        <div class="mb-6">
          <h3 class="text-lg font-semibold mb-3">Search & Filters</h3>
          
          <!-- Search -->
          <div class="mb-4">
            <label class="block text-sm font-medium text-gray-700 mb-2">Search</label>
            <input
              bind:value={searchTerm}
              type="text"
              placeholder="Search nodes..."
              class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <!-- Type Filters -->
          <div class="mb-4">
            <label class="block text-sm font-medium text-gray-700 mb-2">Node Types</label>
            <div class="space-y-2">
              {#each ['file', 'function', 'class', 'external'] as type}
                <label class="flex items-center">
                  <input
                    type="checkbox"
                    checked={selectedTypes.has(type)}
                    on:change={() => handleTypeFilter(type)}
                    class="mr-2"
                  />
                  <span class="text-sm capitalize">{type}</span>
                </label>
              {/each}
            </div>
          </div>
        </div>

        <!-- Actions -->
        <div class="space-y-3">
          <button
            on:click={centerView}
            class="w-full px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors"
          >
            Center View
          </button>
          <button
            on:click={downloadData}
            disabled={analysisData.nodes.length === 0}
            class="w-full px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors disabled:opacity-50"
          >
            Download Data
          </button>
        </div>
      </div>
    </div>

    <!-- Visualization Area -->
    <div class="lg:w-2/3">
      <div class="bg-white rounded-lg shadow-lg p-6">
        <div class="flex justify-between items-center mb-4">
          <h2 class="text-xl font-semibold">Code Structure Visualization</h2>
          {#if analysisData.nodes.length > 0}
            <div class="text-sm text-gray-600">
              {filteredData.nodes.length} of {analysisData.nodes.length} nodes shown
            </div>
          {/if}
        </div>
        
        <div class="relative">
          <svg
            bind:this={svgRef}
            width="100%"
            height="600"
            class="border border-gray-200 rounded-lg"
          ></svg>
          
          <!-- Tooltip -->
          <div
            bind:this={tooltipRef}
            class="absolute hidden bg-black text-white p-2 rounded text-sm pointer-events-none z-10 max-w-xs"
            style="display: none;"
          ></div>
        </div>
      </div>
    </div>
  </div>
</div> 