"use client"

import type React from "react"
import { useState, useRef, useCallback, useEffect } from "react"
import type { NodeData } from "@/app/types/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Plus,
  X,
  Edit2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Menu,
  HelpCircle,
  Save,
  Download,
  Upload,
  FileText,
  Search,
  ChevronUp,
  ChevronDown,
  Copy,
  Scissors,
  Clipboard,
  Maximize,
  Expand,
  MoreHorizontal,
} from "lucide-react"
import type { JSX } from "react/jsx-runtime"

interface InteractiveMindMapProps {
  data: NodeData
  onUpdate: (data: NodeData) => void
  onNodeSelect?: (node: NodeData) => void
  selectedNode?: NodeData | null
}

interface NodePosition {
  x: number
  y: number
}

interface CollapsedState {
  [nodeId: string]: boolean
}

interface EditingState {
  nodeId: string | null
  value: string
}

interface DragState {
  nodeId: string | null
  offset: { x: number; y: number }
  targetNodeId: string | null
}

interface SearchState {
  query: string
  results: string[]
  currentIndex: number
  isVisible: boolean
}

interface ViewportDimensions {
  width: number
  height: number
  centerX: number
  centerY: number
}

interface ClickMenuState {
  nodeId: string | null
  x: number
  y: number
}

export default function InteractiveMindMap({ data, onUpdate, onNodeSelect, selectedNode }: InteractiveMindMapProps) {
  const [nodePositions, setNodePositions] = useState<{ [key: string]: NodePosition }>({})
  const [collapsedNodes, setCollapsedNodes] = useState<CollapsedState>({})
  const [editingNode, setEditingNode] = useState<EditingState>({ nodeId: null, value: "" })
  const [dragState, setDragState] = useState<DragState>({ nodeId: null, offset: { x: 0, y: 0 }, targetNodeId: null })
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; nodeId: string } | null>(null)
  const [clickMenu, setClickMenu] = useState<ClickMenuState>({ nodeId: null, x: 0, y: 0 })
  const [showMenu, setShowMenu] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [search, setSearch] = useState<SearchState>({
    query: "",
    results: [],
    currentIndex: -1,
    isVisible: false,
  })
  const [copiedNode, setCopiedNode] = useState<NodeData | null>(null)
  const [viewport, setViewport] = useState<ViewportDimensions>({
    width: typeof window !== "undefined" ? window.innerWidth : 1000,
    height: typeof window !== "undefined" ? window.innerHeight : 800,
    centerX: typeof window !== "undefined" ? window.innerWidth / 2 : 500,
    centerY: typeof window !== "undefined" ? window.innerHeight / 2 : 400,
  })

  const [canvasDrag, setCanvasDrag] = useState<{
    isDragging: boolean
    startX: number
    startY: number
    startPanX: number
    startPanY: number
  }>({
    isDragging: false,
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0,
  })

  const containerRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Update viewport dimensions on resize
  useEffect(() => {
    const updateViewport = () => {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
        centerX: window.innerWidth / 2,
        centerY: window.innerHeight / 2,
      })
    }

    window.addEventListener("resize", updateViewport)
    return () => window.removeEventListener("resize", updateViewport)
  }, [])

  // Initialize node positions
  useEffect(() => {
    if (Object.keys(nodePositions).length === 0) {
      const positions = calculateIntelligentLayout(data)
      setNodePositions(positions)
      // Fit all nodes on screen after initial layout
      setTimeout(() => fitAllNodesOnScreen(), 100)
    }
  }, [data])

  // Add scroll zoom functionality
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()

      // Calculate cursor position relative to the SVG
      const rect = svgRef.current?.getBoundingClientRect()
      if (!rect) return

      const mouseX = e.clientX - rect.left
      const mouseY = e.clientY - rect.top

      // Convert to world coordinates (accounting for current pan and zoom)
      const worldX = (mouseX - pan.x) / zoom
      const worldY = (mouseY - pan.y) / zoom

      // Calculate new zoom level - regular scroll zooms, ctrl+scroll for fine control
      const delta = e.deltaY > 0 ? 0.9 : 1.1
      const fineDelta = e.deltaY > 0 ? 0.95 : 1.05
      const zoomDelta = e.ctrlKey || e.metaKey ? fineDelta : delta
      const newZoom = Math.max(0.1, Math.min(5, zoom * zoomDelta))

      // Adjust pan to keep the point under cursor fixed
      const newPanX = mouseX - worldX * newZoom
      const newPanY = mouseY - worldY * newZoom

      setZoom(newZoom)
      setPan({ x: newPanX, y: newPanY })
    }

    const container = containerRef.current
    if (container) {
      container.addEventListener("wheel", handleWheel, { passive: false })
      return () => container.removeEventListener("wheel", handleWheel)
    }
  }, [zoom, pan])

  // Keyboard controls for panning and search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // If search is focused, don't handle arrow keys
      if (document.activeElement === searchInputRef.current) return

      const panStep = 50
      switch (e.key) {
        case "ArrowUp":
          e.preventDefault()
          setPan((prev) => ({ ...prev, y: prev.y + panStep }))
          break
        case "ArrowDown":
          e.preventDefault()
          setPan((prev) => ({ ...prev, y: prev.y - panStep }))
          break
        case "ArrowLeft":
          e.preventDefault()
          setPan((prev) => ({ ...prev, x: prev.x + panStep }))
          break
        case "ArrowRight":
          e.preventDefault()
          setPan((prev) => ({ ...prev, x: prev.x - panStep }))
          break
        case "f":
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault()
            setSearch((prev) => ({ ...prev, isVisible: true }))
            setTimeout(() => searchInputRef.current?.focus(), 0)
          }
          break
        case "Escape":
          setSearch((prev) => ({ ...prev, isVisible: false, query: "", results: [], currentIndex: -1 }))
          setContextMenu(null)
          break
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [])

  // Calculate node depth and connection count for intelligent positioning
  const calculateNodeMetrics = (
    node: NodeData,
    depth = 0,
  ): { [key: string]: { depth: number; connections: number } } => {
    const metrics: { [key: string]: { depth: number; connections: number } } = {}

    const countConnections = (n: NodeData): number => {
      let count = 0
      if (n.children) {
        count += n.children.length
        n.children.forEach((child) => {
          count += countConnections(child)
        })
      }
      return count
    }

    metrics[node.id] = {
      depth,
      connections: countConnections(node),
    }

    if (node.children) {
      node.children.forEach((child) => {
        Object.assign(metrics, calculateNodeMetrics(child, depth + 1))
      })
    }

    return metrics
  }

  // Intelligent layout calculation with force-directed positioning
  const calculateIntelligentLayout = (
    node: NodeData,
    level = 0,
    index = 0,
    parentPos?: NodePosition,
    siblingCount = 1,
  ): { [key: string]: NodePosition } => {
    const positions: { [key: string]: NodePosition } = {}
    const centerX = viewport.centerX
    const centerY = viewport.centerY

    if (level === 0) {
      // Root node at center of screen
      positions[node.id] = { x: centerX, y: centerY }
    } else if (parentPos) {
      // Calculate optimal positioning based on level and siblings
      const baseRadius = Math.min(viewport.width, viewport.height) * 0.15 + level * 80
      const angleStep = (2 * Math.PI) / siblingCount
      const angle = angleStep * index - Math.PI / 2 // Start from top

      // Add some randomness to avoid perfect overlaps
      const radiusVariation = baseRadius * 0.1 * (Math.random() - 0.5)
      const angleVariation = angleStep * 0.1 * (Math.random() - 0.5)

      const newX = parentPos.x + Math.cos(angle + angleVariation) * (baseRadius + radiusVariation)
      const newY = parentPos.y + Math.sin(angle + angleVariation) * (baseRadius + radiusVariation)

      positions[node.id] = { x: newX, y: newY }
    }

    // Calculate positions for children
    if (node.children && !collapsedNodes[node.id]) {
      const childCount = node.children.length
      node.children.forEach((child, childIndex) => {
        const childPositions = calculateIntelligentLayout(child, level + 1, childIndex, positions[node.id], childCount)
        Object.assign(positions, childPositions)
      })
    }

    return positions
  }

  // Enhanced intelligent repositioning with stronger optimization for viewport fitting
  const intelligentReposition = () => {
    const nodeMetrics = calculateNodeMetrics(data)
    const allNodes = Object.keys(nodePositions)
    const newPositions = { ...nodePositions }

    // Get all connections for distance optimization
    const connections: Array<{ parent: string; child: string }> = []
    const addConnections = (node: NodeData) => {
      if (node.children && !collapsedNodes[node.id]) {
        node.children.forEach((child) => {
          connections.push({ parent: node.id, child: child.id })
          addConnections(child)
        })
      }
    }
    addConnections(data)

    // Force-directed layout simulation with stronger optimization for viewport fitting
    const iterations = 150 // Increased iterations for better convergence
    const repulsionForce = 20000 // Increased from 12000
    const attractionForce = 0.05 // Increased from 0.03
    const damping = 0.6 // Reduced for more aggressive movement
    const idealConnectionLength = 100 // Reduced from 120 for tighter layout
    const centeringForce = 0.004 // Increased from 0.002

    for (let iter = 0; iter < iterations; iter++) {
      const forces: { [key: string]: { x: number; y: number } } = {}

      // Initialize forces
      allNodes.forEach((nodeId) => {
        forces[nodeId] = { x: 0, y: 0 }
      })

      // Calculate repulsion forces (nodes push away from each other)
      for (let i = 0; i < allNodes.length; i++) {
        for (let j = i + 1; j < allNodes.length; j++) {
          const nodeA = allNodes[i]
          const nodeB = allNodes[j]
          const posA = newPositions[nodeA]
          const posB = newPositions[nodeB]

          const dx = posA.x - posB.x
          const dy = posA.y - posB.y
          const distance = Math.sqrt(dx * dx + dy * dy) || 1

          const force = repulsionForce / (distance * distance)
          const fx = (dx / distance) * force
          const fy = (dy / distance) * force

          forces[nodeA].x += fx
          forces[nodeA].y += fy
          forces[nodeB].x -= fx
          forces[nodeB].y -= fy
        }
      }

      // Calculate attraction forces for connections with optimal length
      connections.forEach(({ parent, child }) => {
        const parentPos = newPositions[parent]
        const childPos = newPositions[child]

        const dx = childPos.x - parentPos.x
        const dy = childPos.y - parentPos.y
        const distance = Math.sqrt(dx * dx + dy * dy) || 1

        // Calculate ideal distance based on hierarchy level
        const parentDepth = nodeMetrics[parent]?.depth || 0
        const childDepth = nodeMetrics[child]?.depth || 0
        const levelDiff = Math.abs(childDepth - parentDepth)
        const targetDistance = idealConnectionLength + levelDiff * 25 // Reduced from 30

        // Spring force to maintain ideal connection length
        const springForce = attractionForce * (distance - targetDistance)
        const fx = (dx / distance) * springForce
        const fy = (dy / distance) * springForce

        forces[parent].x += fx
        forces[parent].y += fy
        forces[child].x -= fx
        forces[child].y -= fy
      })

      // Apply centering force to keep everything centered
      const centerX = viewport.centerX
      const centerY = viewport.centerY

      allNodes.forEach((nodeId) => {
        if (nodeId !== data.id) {
          const pos = newPositions[nodeId]
          const dx = centerX - pos.x
          const dy = centerY - pos.y

          forces[nodeId].x += dx * centeringForce
          forces[nodeId].y += dy * centeringForce
        }
      })

      // Apply viewport boundary forces to keep nodes in view
      const margin = 100
      allNodes.forEach((nodeId) => {
        const pos = newPositions[nodeId]
        const boundaryForce = 0.01

        // Left boundary
        if (pos.x < margin) {
          forces[nodeId].x += (margin - pos.x) * boundaryForce
        }
        // Right boundary
        if (pos.x > viewport.width - margin) {
          forces[nodeId].x -= (pos.x - (viewport.width - margin)) * boundaryForce
        }
        // Top boundary
        if (pos.y < margin) {
          forces[nodeId].y += (margin - pos.y) * boundaryForce
        }
        // Bottom boundary
        if (pos.y > viewport.height - margin) {
          forces[nodeId].y -= (pos.y - (viewport.height - margin)) * boundaryForce
        }
      })

      // Apply forces with damping
      allNodes.forEach((nodeId) => {
        if (nodeId !== data.id) {
          // Don't move root node
          newPositions[nodeId].x += forces[nodeId].x * damping
          newPositions[nodeId].y += forces[nodeId].y * damping
        }
      })
    }

    // Final centering and viewport fitting pass
    const positions = Object.values(newPositions)
    const massX = positions.reduce((sum, pos) => sum + pos.x, 0) / positions.length
    const massY = positions.reduce((sum, pos) => sum + pos.y, 0) / positions.length

    // More aggressive centering
    const offsetX = (viewport.centerX - massX) * 2
    const offsetY = (viewport.centerY - massY) * 2

    // Apply centering offset to all nodes
    Object.keys(newPositions).forEach((nodeId) => {
      newPositions[nodeId].x += offsetX
      newPositions[nodeId].y += offsetY
    })

    // Ensure all nodes are within viewport bounds
    const padding = 80
    const minX = Math.min(...Object.values(newPositions).map((p) => p.x))
    const maxX = Math.max(...Object.values(newPositions).map((p) => p.x))
    const minY = Math.min(...Object.values(newPositions).map((p) => p.y))
    const maxY = Math.max(...Object.values(newPositions).map((p) => p.y))

    const contentWidth = maxX - minX
    const contentHeight = maxY - minY
    const availableWidth = viewport.width - padding * 2
    const availableHeight = viewport.height - padding * 2

    // Scale down if content is too large for viewport
    const scaleX = contentWidth > availableWidth ? availableWidth / contentWidth : 1
    const scaleY = contentHeight > availableHeight ? availableHeight / contentHeight : 1
    const scale = Math.min(scaleX, scaleY, 1)

    if (scale < 1) {
      const centerX = (minX + maxX) / 2
      const centerY = (minY + maxY) / 2

      Object.keys(newPositions).forEach((nodeId) => {
        const pos = newPositions[nodeId]
        newPositions[nodeId].x = centerX + (pos.x - centerX) * scale
        newPositions[nodeId].y = centerY + (pos.y - centerY) * scale
      })

      // Recenter after scaling
      const newPositionsArray = Object.values(newPositions)
      const newMassX = newPositionsArray.reduce((sum, pos) => sum + pos.x, 0) / newPositionsArray.length
      const newMassY = newPositionsArray.reduce((sum, pos) => sum + pos.y, 0) / newPositionsArray.length

      const finalOffsetX = viewport.centerX - newMassX
      const finalOffsetY = viewport.centerY - newMassY

      Object.keys(newPositions).forEach((nodeId) => {
        newPositions[nodeId].x += finalOffsetX
        newPositions[nodeId].y += finalOffsetY
      })
    }

    setNodePositions(newPositions)
    setTimeout(() => fitAllNodesOnScreen(), 100)
  }

  // Fit all nodes on screen with better constraints and minimum zoom
  const fitAllNodesOnScreen = () => {
    if (Object.keys(nodePositions).length === 0) return

    const positions = Object.values(nodePositions)
    if (positions.length === 0) return

    const padding = 150
    const minX = Math.min(...positions.map((p) => p.x)) - padding
    const maxX = Math.max(...positions.map((p) => p.x)) + padding
    const minY = Math.min(...positions.map((p) => p.y)) - padding
    const maxY = Math.max(...positions.map((p) => p.y)) + padding

    const contentWidth = maxX - minX
    const contentHeight = maxY - minY

    const containerWidth = viewport.width
    const containerHeight = viewport.height
    const scaleX = containerWidth / contentWidth
    const scaleY = containerHeight / contentHeight

    // Set minimum zoom to 0.3 and maximum to 1.2 for Smart Fit
    const newZoom = Math.min(Math.max(Math.min(scaleX, scaleY) * 0.85, 0.3), 1.2)

    const centerX = (minX + maxX) / 2
    const centerY = (minY + maxY) / 2
    const newPanX = containerWidth / 2 - centerX * newZoom
    const newPanY = containerHeight / 2 - centerY * newZoom

    setZoom(newZoom)
    setPan({ x: newPanX, y: newPanY })
  }

  // Expand all branches
  const expandAllBranches = () => {
    setCollapsedNodes({})
    setShowMenu(false)

    // Recalculate layout after expanding
    setTimeout(() => {
      const newPositions = calculateIntelligentLayout(data)
      setNodePositions(newPositions)
      setTimeout(() => fitAllNodesOnScreen(), 100)
    }, 0)
  }

  // Search functionality
  const performSearch = (query: string) => {
    if (!query.trim()) {
      setSearch((prev) => ({ ...prev, results: [], currentIndex: -1 }))
      return
    }

    const results: string[] = []
    const searchInNode = (node: NodeData) => {
      if (node.label.toLowerCase().includes(query.toLowerCase())) {
        results.push(node.id)
      }
      if (node.children) {
        node.children.forEach(searchInNode)
      }
    }

    searchInNode(data)
    setSearch((prev) => ({ ...prev, results, currentIndex: results.length > 0 ? 0 : -1 }))
  }

  const navigateSearchResults = (direction: "next" | "prev") => {
    if (search.results.length === 0) return

    let newIndex = search.currentIndex
    if (direction === "next") {
      newIndex = (newIndex + 1) % search.results.length
    } else {
      newIndex = newIndex <= 0 ? search.results.length - 1 : newIndex - 1
    }

    setSearch((prev) => ({ ...prev, currentIndex: newIndex }))

    // Pan to the selected node
    const nodeId = search.results[newIndex]
    const nodePos = nodePositions[nodeId]
    if (nodePos) {
      const centerX = viewport.width / 2
      const centerY = viewport.height / 2
      const newPanX = centerX - nodePos.x * zoom
      const newPanY = centerY - nodePos.y * zoom
      setPan({ x: newPanX, y: newPanY })
    }
  }

  // Reset layout with intelligent spacing
  const handleIntelligentReset = () => {
    const newPositions = calculateIntelligentLayout(data)
    setNodePositions(newPositions)

    // Fit all nodes on screen after reset
    setTimeout(() => fitAllNodesOnScreen(), 100)
  }

  // File operations
  const handleExport = () => {
    const exportData = {
      mindMapData: data,
      nodePositions,
      timestamp: new Date().toISOString(),
      version: "1.0",
    }

    const dataStr = JSON.stringify(exportData, null, 2)
    const dataBlob = new Blob([dataStr], { type: "application/json" })
    const url = URL.createObjectURL(dataBlob)
    const link = document.createElement("a")
    link.href = url
    link.download = `mindmap-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)

    setShowMenu(false)
  }

  const handleSave = () => {
    handleExport()
  }

  const handleImport = () => {
    fileInputRef.current?.click()
    setShowMenu(false)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const importedData = JSON.parse(event.target?.result as string)

        if (importedData.mindMapData) {
          onUpdate(importedData.mindMapData)
          if (importedData.nodePositions) {
            setNodePositions(importedData.nodePositions)
            setTimeout(() => fitAllNodesOnScreen(), 100)
          }
        } else {
          throw new Error("Invalid file format")
        }
      } catch (error) {
        console.error("Failed to load mind map file:", error)
      }
    }
    reader.readAsText(file)

    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const handleNewMindMap = () => {
    const newData: NodeData = {
      id: "root",
      label: "New Mind Map",
      details: "Start building your ideas here",
      children: [],
    }
    onUpdate(newData)
    setShowMenu(false)
  }

  // Find node by ID
  const findNode = (root: NodeData, id: string): NodeData | null => {
    if (root.id === id) return root
    if (root.children) {
      for (const child of root.children) {
        const found = findNode(child, id)
        if (found) return found
      }
    }
    return null
  }

  // Update node in tree
  const updateNode = (root: NodeData, id: string, updates: Partial<NodeData>): NodeData => {
    if (root.id === id) {
      return { ...root, ...updates }
    }
    if (root.children) {
      return {
        ...root,
        children: root.children.map((child) => updateNode(child, id, updates)),
      }
    }
    return root
  }

  // Add child node and start editing
  const addChildNode = (root: NodeData, parentId: string): { updatedRoot: NodeData; newNodeId: string } => {
    const newNodeId = `node_${Date.now()}`
    const newChild: NodeData = {
      id: newNodeId,
      label: "New Node",
      details: "Click to edit details",
    }

    const updatedRoot = (function addChild(node: NodeData): NodeData {
      if (node.id === parentId) {
        return {
          ...node,
          children: [...(node.children || []), newChild],
        }
      }
      if (node.children) {
        return {
          ...node,
          children: node.children.map(addChild),
        }
      }
      return node
    })(root)

    return { updatedRoot, newNodeId }
  }

  // Copy node
  const copyNode = (nodeId: string) => {
    const node = findNode(data, nodeId)
    if (node) {
      setCopiedNode(node)
    }
  }

  // Paste node
  const pasteNode = (parentId: string) => {
    if (!copiedNode) return

    const newNode = { ...copiedNode, id: `node_${Date.now()}` }
    const { updatedRoot } = addChildNode(data, parentId)

    const updateWithCopiedNode = (node: NodeData): NodeData => {
      if (node.id === parentId && node.children) {
        const children = [...node.children]
        children[children.length - 1] = newNode
        return { ...node, children }
      }
      if (node.children) {
        return { ...node, children: node.children.map(updateWithCopiedNode) }
      }
      return node
    }

    const finalRoot = updateWithCopiedNode(updatedRoot)
    onUpdate(finalRoot)
    setContextMenu(null)
    setClickMenu({ nodeId: null, x: 0, y: 0 })

    setTimeout(() => {
      const newPositions = calculateIntelligentLayout(finalRoot)
      setNodePositions((prev) => ({ ...prev, ...newPositions }))
    }, 0)
  }

  // Remove node from its current parent
  const removeNodeFromParent = (root: NodeData, nodeId: string): NodeData => {
    if (root.children) {
      return {
        ...root,
        children: root.children
          .filter((child) => child.id !== nodeId)
          .map((child) => removeNodeFromParent(child, nodeId)),
      }
    }
    return root
  }

  // Move node to new parent
  const moveNodeToParent = (root: NodeData, nodeId: string, newParentId: string): NodeData => {
    const nodeToMove = findNode(root, nodeId)
    if (!nodeToMove || nodeId === newParentId) return root

    const isDescendant = (node: NodeData, ancestorId: string): boolean => {
      if (node.id === ancestorId) return true
      if (node.children) {
        return node.children.some((child) => isDescendant(child, ancestorId))
      }
      return false
    }

    if (isDescendant(nodeToMove, newParentId)) {
      console.warn("Cannot move a node to its own descendant")
      return root
    }

    const updatedRoot = removeNodeFromParent(root, nodeId)

    const addToNewParent = (node: NodeData): NodeData => {
      if (node.id === newParentId) {
        return {
          ...node,
          children: [...(node.children || []), nodeToMove],
        }
      }
      if (node.children) {
        return {
          ...node,
          children: node.children.map(addToNewParent),
        }
      }
      return node
    }

    return addToNewParent(updatedRoot)
  }

  // Delete node
  const deleteNode = (root: NodeData, nodeId: string): NodeData => {
    if (root.children) {
      return {
        ...root,
        children: root.children.filter((child) => child.id !== nodeId).map((child) => deleteNode(child, nodeId)),
      }
    }
    return root
  }

  // Calculate distance between two points
  const getDistance = (pos1: NodePosition, pos2: NodePosition): number => {
    return Math.sqrt(Math.pow(pos1.x - pos2.x, 2) + Math.pow(pos1.y - pos2.y, 2))
  }

  // Find nearest node to current drag position
  const findNearestNode = (dragPos: NodePosition, excludeId: string): string | null => {
    let nearestId: string | null = null
    let minDistance = 80

    Object.entries(nodePositions).forEach(([nodeId, pos]) => {
      if (nodeId !== excludeId) {
        const distance = getDistance(dragPos, pos)
        if (distance < minDistance) {
          minDistance = distance
          nearestId = nodeId
        }
      }
    })

    return nearestId
  }

  // Handle node drag start
  const handleMouseDown = (e: React.MouseEvent, nodeId: string) => {
    if (e.button === 2) return

    e.preventDefault()
    e.stopPropagation()

    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) return

    const nodePos = nodePositions[nodeId]
    if (!nodePos) return

    // Calculate offset in world coordinates
    const worldX = (e.clientX - rect.left - pan.x) / zoom
    const worldY = (e.clientY - rect.top - pan.y) / zoom

    setDragState({
      nodeId,
      offset: {
        x: worldX - nodePos.x,
        y: worldY - nodePos.y,
      },
      targetNodeId: null,
    })

    const node = findNode(data, nodeId)
    if (node && onNodeSelect) {
      onNodeSelect(node)
    }

    // Hide click menu when dragging starts
    setClickMenu({ nodeId: null, x: 0, y: 0 })
  }

  // Handle mouse move for dragging
  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!dragState.nodeId || !svgRef.current) return

      const rect = svgRef.current.getBoundingClientRect()

      // Convert mouse position to world coordinates
      const worldX = (e.clientX - rect.left - pan.x) / zoom
      const worldY = (e.clientY - rect.top - pan.y) / zoom

      const newX = worldX - dragState.offset.x
      const newY = worldY - dragState.offset.y

      // No constraints - allow dragging anywhere in the expanded canvas
      setNodePositions((prev) => ({
        ...prev,
        [dragState.nodeId!]: { x: newX, y: newY },
      }))

      const nearestNodeId = findNearestNode({ x: newX, y: newY }, dragState.nodeId)
      setDragState((prev) => ({ ...prev, targetNodeId: nearestNodeId }))
    },
    [dragState, zoom, pan],
  )

  // Handle mouse up to stop dragging
  const handleMouseUp = useCallback(() => {
    if (dragState.nodeId && dragState.targetNodeId) {
      const updatedData = moveNodeToParent(data, dragState.nodeId, dragState.targetNodeId)
      onUpdate(updatedData)
    }

    setDragState({ nodeId: null, offset: { x: 0, y: 0 }, targetNodeId: null })
  }, [dragState, data, onUpdate])

  // Handle canvas drag start
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    // Only start canvas drag if clicking on empty space (not on nodes)
    const target = e.target as Element
    if (target.tagName === "svg" || target.classList.contains("connections") || target.classList.contains("nodes")) {
      setCanvasDrag({
        isDragging: true,
        startX: e.clientX,
        startY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
      })
    }
  }

  // Handle canvas drag move
  const handleCanvasMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!canvasDrag.isDragging) return

      const deltaX = e.clientX - canvasDrag.startX
      const deltaY = e.clientY - canvasDrag.startY

      setPan({
        x: canvasDrag.startPanX + deltaX,
        y: canvasDrag.startPanY + deltaY,
      })
    },
    [canvasDrag],
  )

  // Handle canvas drag end
  const handleCanvasMouseUp = useCallback(() => {
    setCanvasDrag((prev) => ({ ...prev, isDragging: false }))
  }, [])

  // Add event listeners for dragging
  useEffect(() => {
    if (dragState.nodeId) {
      document.addEventListener("mousemove", handleMouseMove)
      document.addEventListener("mouseup", handleMouseUp)
      return () => {
        document.removeEventListener("mousemove", handleMouseMove)
        document.removeEventListener("mouseup", handleMouseUp)
      }
    }
  }, [dragState.nodeId, handleMouseMove, handleMouseUp])

  // Add event listeners for canvas dragging
  useEffect(() => {
    if (canvasDrag.isDragging) {
      document.addEventListener("mousemove", handleCanvasMouseMove)
      document.addEventListener("mouseup", handleCanvasMouseUp)
      return () => {
        document.removeEventListener("mousemove", handleCanvasMouseMove)
        document.removeEventListener("mouseup", handleCanvasMouseUp)
      }
    }
  }, [canvasDrag.isDragging, handleCanvasMouseMove, handleCanvasMouseUp])

  // Handle double click to edit
  const handleDoubleClick = (nodeId: string) => {
    const node = findNode(data, nodeId)
    if (node) {
      setEditingNode({ nodeId, value: node.label })
    }
  }

  // Handle edit save
  const handleEditSave = () => {
    if (editingNode.nodeId && editingNode.value.trim()) {
      const updatedData = updateNode(data, editingNode.nodeId, { label: editingNode.value.trim() })
      onUpdate(updatedData)
      setEditingNode({ nodeId: null, value: "" })
    }
  }

  // Handle edit cancel
  const handleEditCancel = () => {
    setEditingNode({ nodeId: null, value: "" })
  }

  // Toggle collapse
  const toggleCollapse = (nodeId: string) => {
    setCollapsedNodes((prev) => ({
      ...prev,
      [nodeId]: !prev[nodeId],
    }))
  }

  // Handle right click context menu
  const handleRightClick = (e: React.MouseEvent, nodeId: string) => {
    e.preventDefault()
    e.stopPropagation()
    setContextMenu({ x: e.clientX, y: e.clientY, nodeId })
    setClickMenu({ nodeId: null, x: 0, y: 0 })
  }

  const handleAddChild = (parentId: string) => {
    const { updatedRoot, newNodeId } = addChildNode(data, parentId)
    onUpdate(updatedRoot)
    setContextMenu(null)
    setClickMenu({ nodeId: null, x: 0, y: 0 })

    setTimeout(() => {
      setEditingNode({ nodeId: newNodeId, value: "New Node" })
      const newPositions = calculateIntelligentLayout(updatedRoot)
      setNodePositions((prev) => ({ ...prev, ...newPositions }))
    }, 0)
  }

  const handleDeleteNode = (nodeId: string) => {
    if (nodeId === data.id) {
      console.warn("Cannot delete root node")
      return
    }

    const updatedData = deleteNode(data, nodeId)
    onUpdate(updatedData)
    setContextMenu(null)
    setClickMenu({ nodeId: null, x: 0, y: 0 })

    setNodePositions((prev) => {
      const newPositions = { ...prev }
      delete newPositions[nodeId]
      return newPositions
    })
  }

  // Handle hover menu functionality
  const handleMenuHover = (nodeId: string, screenX: number, screenY: number) => {
    // Clear any existing timeout
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current)
    }

    // Set a new timeout for 1 second
    hoverTimeoutRef.current = setTimeout(() => {
      // Get the SVG element's bounding rect to calculate proper screen coordinates
      const svgRect = svgRef.current?.getBoundingClientRect()
      if (!svgRect) return

      // Calculate screen position from SVG coordinates
      const screenPosX = svgRect.left + screenX - 60 * zoom + 8 * zoom
      const screenPosY = svgRect.top + screenY

      setContextMenu({
        nodeId: nodeId,
        x: screenPosX,
        y: screenPosY,
      })
    }, 1000) // 1 second delay
  }

  const handleMenuLeave = () => {
    // Clear the timeout when mouse leaves
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current)
      hoverTimeoutRef.current = null
    }
  }

  // Close menus when clicking elsewhere
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as Element
      if (
        !target.closest(".menu-container") &&
        !target.closest(".search-container") &&
        !target.closest(".context-menu") &&
        !target.closest("foreignObject") // Don't close when clicking on the ... button
      ) {
        setContextMenu(null)
        setShowMenu(false)
      }
    }
    document.addEventListener("click", handleClick)
    return () => document.removeEventListener("click", handleClick)
  }, [])

  // Pan controls
  const handlePan = (direction: "up" | "down" | "left" | "right") => {
    const panStep = 50
    setPan((prev) => {
      switch (direction) {
        case "up":
          return { ...prev, y: prev.y + panStep }
        case "down":
          return { ...prev, y: prev.y - panStep }
        case "left":
          return { ...prev, x: prev.x + panStep }
        case "right":
          return { ...prev, x: prev.x - panStep }
        default:
          return prev
      }
    })
  }

  // Render connections between nodes
  const renderConnections = (node: NodeData): JSX.Element[] => {
    const connections: JSX.Element[] = []
    const nodePos = nodePositions[node.id]

    if (node.children && !collapsedNodes[node.id] && nodePos) {
      node.children.forEach((child) => {
        const childPos = nodePositions[child.id]
        if (childPos) {
          connections.push(
            <line
              key={`${node.id}-${child.id}`}
              x1={nodePos.x * zoom + pan.x}
              y1={nodePos.y * zoom + pan.y}
              x2={childPos.x * zoom + pan.x}
              y2={childPos.y * zoom + pan.y}
              stroke="#94a3b8"
              strokeWidth={2 * zoom}
              className="transition-all duration-200"
            />,
          )
        }
      })
      node.children.forEach((child) => {
        connections.push(...renderConnections(child))
      })
    }

    return connections
  }

  // Render potential connection line during drag
  const renderDragConnection = (): JSX.Element | null => {
    if (!dragState.nodeId || !dragState.targetNodeId) return null

    const dragPos = nodePositions[dragState.nodeId]
    const targetPos = nodePositions[dragState.targetNodeId]

    if (!dragPos || !targetPos) return null

    return (
      <line
        x1={dragPos.x * zoom + pan.x}
        y1={dragPos.y * zoom + pan.y}
        x2={targetPos.x * zoom + pan.x}
        y2={targetPos.y * zoom + pan.y}
        stroke="#3b82f6"
        strokeWidth={3 * zoom}
        strokeDasharray={`${5 * zoom},${5 * zoom}`}
        className="animate-pulse"
        style={{
          filter: "drop-shadow(0 0 8px #3b82f6)",
        }}
      />
    )
  }

  // Render nodes
  const renderNodes = (node: NodeData): JSX.Element[] => {
    const nodes: JSX.Element[] = []
    const nodePos = nodePositions[node.id]

    if (!nodePos) return nodes

    // Transform position based on zoom and pan
    const screenX = nodePos.x * zoom + pan.x
    const screenY = nodePos.y * zoom + pan.y

    const isEditing = editingNode.nodeId === node.id
    const hasChildren = node.children && node.children.length > 0
    const isCollapsed = collapsedNodes[node.id]
    const isRoot = node.id === data.id
    const isDragging = dragState.nodeId === node.id
    const isDropTarget = dragState.targetNodeId === node.id
    const isSelected = selectedNode?.id === node.id
    const isSearchMatch = search.results.includes(node.id)
    const isCurrentSearchResult = search.results[search.currentIndex] === node.id

    // Scale node elements based on zoom
    const nodeWidth = 120 * zoom
    const nodeHeight = 40 * zoom
    const nodeRadius = 8 * zoom
    const fontSize = Math.max(8, 14 * zoom)
    const collapseRadius = 10 * zoom

    nodes.push(
      <g key={node.id} className="node-group">
        {/* Drop target glow effect */}
        {isDropTarget && (
          <circle
            cx={screenX}
            cy={screenY}
            r={80 * zoom}
            fill="none"
            stroke="#3b82f6"
            strokeWidth={2 * zoom}
            strokeDasharray={`${5 * zoom},${5 * zoom}`}
            className="animate-pulse"
            style={{
              filter: "drop-shadow(0 0 12px #3b82f6)",
            }}
          />
        )}

        {/* Search highlight */}
        {isSearchMatch && (
          <rect
            x={screenX - 70 * zoom}
            y={screenY - 30 * zoom}
            width={140 * zoom}
            height={60 * zoom}
            rx={12 * zoom}
            fill="none"
            stroke={isCurrentSearchResult ? "#f59e0b" : "#fbbf24"}
            strokeWidth={isCurrentSearchResult ? 3 * zoom : 2 * zoom}
            strokeDasharray={`${4 * zoom},${4 * zoom}`}
            className={isCurrentSearchResult ? "animate-pulse" : ""}
            style={{
              filter: isCurrentSearchResult ? "drop-shadow(0 0 8px #f59e0b)" : undefined,
            }}
          />
        )}

        {/* Selection indicator */}
        {isSelected && !isRoot && (
          <rect
            x={screenX - 65 * zoom}
            y={screenY - 25 * zoom}
            width={130 * zoom}
            height={50 * zoom}
            rx={12 * zoom}
            fill="none"
            stroke="#10b981"
            strokeWidth={2 * zoom}
            strokeDasharray={`${3 * zoom},${3 * zoom}`}
            className="animate-pulse"
          />
        )}

        {/* Node background */}
        <rect
          x={screenX - nodeWidth / 2}
          y={screenY - nodeHeight / 2}
          width={nodeWidth}
          height={nodeHeight}
          rx={nodeRadius}
          fill={isRoot ? "#3b82f6" : isCollapsed ? "#f59e0b" : "#ffffff"}
          stroke={
            isRoot
              ? "#1d4ed8"
              : isCollapsed
                ? "#d97706"
                : isDropTarget
                  ? "#3b82f6"
                  : isSelected
                    ? "#10b981"
                    : isCurrentSearchResult
                      ? "#f59e0b"
                      : isSearchMatch
                        ? "#fbbf24"
                        : "#e2e8f0"
          }
          strokeWidth={isDropTarget || isSelected || isCurrentSearchResult ? 3 * zoom : 2 * zoom}
          className={`transition-all duration-200 ${
            isDragging ? "drop-shadow-lg opacity-80" : "drop-shadow-sm"
          } cursor-pointer`}
          style={{
            filter: isDropTarget ? "drop-shadow(0 0 8px #3b82f6)" : undefined,
          }}
          onMouseDown={(e) => handleMouseDown(e, node.id)}
          onDoubleClick={() => handleDoubleClick(node.id)}
          onContextMenu={(e) => handleRightClick(e, node.id)}
        />

        {/* Node text or input */}
        {isEditing ? (
          <foreignObject x={screenX - 55 * zoom} y={screenY - 15 * zoom} width={110 * zoom} height={30 * zoom}>
            <Input
              value={editingNode.value}
              onChange={(e) => setEditingNode((prev) => ({ ...prev, value: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleEditSave()
                if (e.key === "Escape") handleEditCancel()
              }}
              onBlur={handleEditSave}
              className="text-xs h-6 px-2"
              style={{ fontSize: `${fontSize}px` }}
              autoFocus
            />
          </foreignObject>
        ) : (
          <text
            x={screenX}
            y={screenY + 4 * zoom}
            textAnchor="middle"
            className={`font-medium pointer-events-none select-none ${
              isRoot || isCollapsed ? "fill-white" : "fill-gray-800"
            }`}
            style={{ fontSize: `${fontSize}px` }}
          >
            {node.label.length > 12 ? `${node.label.substring(0, 12)}...` : node.label}
          </text>
        )}

        {/* Collapse/expand button */}
        {hasChildren && (
          <circle
            cx={screenX + 65 * zoom}
            cy={screenY}
            r={collapseRadius}
            fill={isCollapsed ? "#f59e0b" : "#f1f5f9"}
            stroke={isCollapsed ? "#d97706" : "#64748b"}
            strokeWidth={1 * zoom}
            className="cursor-pointer hover:fill-gray-200 transition-colors"
            onClick={(e) => {
              e.stopPropagation()
              toggleCollapse(node.id)
            }}
          />
        )}

        {hasChildren && (
          <text
            x={screenX + 65 * zoom}
            y={screenY + 3 * zoom}
            textAnchor="middle"
            className={`pointer-events-none select-none ${isCollapsed ? "fill-white" : "fill-gray-600"}`}
            style={{ fontSize: `${Math.max(8, 12 * zoom)}px` }}
          >
            {isCollapsed ? "+" : "−"}
          </text>
        )}

        {/* Context menu trigger - positioned at center of left edge with hover functionality */}
        {!isEditing && !isDragging && (
          <g
            className="cursor-pointer"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()

              // Get the SVG element's bounding rect to calculate proper screen coordinates
              const svgRect = svgRef.current?.getBoundingClientRect()
              if (!svgRect) return

              // Calculate screen position from SVG coordinates
              const screenPosX = svgRect.left + screenX - nodeWidth / 2 + 8 * zoom
              const screenPosY = svgRect.top + screenY

              setContextMenu({
                nodeId: node.id,
                x: screenPosX,
                y: screenPosY,
              })
            }}
            onMouseEnter={() => handleMenuHover(node.id, screenX, screenY)}
            onMouseLeave={handleMenuLeave}
          >
            <foreignObject
              x={screenX - nodeWidth / 2 + 8 * zoom}
              y={screenY - 8 * zoom}
              width={16 * zoom}
              height={16 * zoom}
              className="pointer-events-auto"
            >
              <MoreHorizontal size={16 * zoom} className="text-gray-500 hover:text-gray-700 transition-colors" />
            </foreignObject>
          </g>
        )}
      </g>,
    )

    // Render children if not collapsed
    if (node.children && !isCollapsed) {
      node.children.forEach((child) => {
        nodes.push(...renderNodes(child))
      })
    }

    return nodes
  }

  // Zoom controls
  const handleZoomIn = () => {
    const newZoom = Math.min(zoom * 1.2, 5)
    setZoom(newZoom)
  }

  const handleZoomOut = () => {
    const newZoom = Math.max(zoom / 1.2, 0.1)
    setZoom(newZoom)
  }

  const handleResetView = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden bg-gray-50">
      {/* Top Controls */}
      <div className="absolute top-4 left-4 z-10 flex gap-2">
        {/* Menu Button */}
        <div className="menu-container relative">
          <Button
            size="sm"
            variant="outline"
            onClick={(e) => {
              e.stopPropagation()
              setShowMenu(!showMenu)
            }}
            className="bg-white/90 backdrop-blur-sm"
          >
            <Menu size={16} />
          </Button>

          {/* Dropdown Menu */}
          {showMenu && (
            <div className="absolute top-10 left-0 z-20 bg-white border rounded-md shadow-lg py-2 min-w-48">
              <button
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                onClick={handleNewMindMap}
              >
                <FileText size={16} />
                New Mind Map
              </button>
              <hr className="my-1" />
              <button
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                onClick={handleImport}
              >
                <Upload size={16} />
                Import / Upload
              </button>
              <button
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                onClick={handleSave}
              >
                <Save size={16} />
                Save
              </button>
              <button
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                onClick={handleExport}
              >
                <Download size={16} />
                Export / Download
              </button>
              <hr className="my-1" />
              <button
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                onClick={expandAllBranches}
              >
                <Expand size={16} />
                Expand All Branches
              </button>
              <button
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                onClick={handleIntelligentReset}
              >
                <RotateCcw size={16} />
                Reset Layout
              </button>
              <button
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                onClick={intelligentReposition}
              >
                <Maximize size={16} />
                Smart Fit All Nodes
              </button>
            </div>
          )}
        </div>

        {/* Help Button */}
        <Button
          size="sm"
          variant="outline"
          onClick={(e) => {
            e.stopPropagation()
            setShowHelp(!showHelp)
          }}
          className="bg-white/90 backdrop-blur-sm"
        >
          <HelpCircle size={16} />
        </Button>

        {/* Search Button */}
        <Button
          size="sm"
          variant="outline"
          onClick={(e) => {
            e.stopPropagation()
            setSearch((prev) => ({ ...prev, isVisible: !prev.isVisible }))
            if (!search.isVisible) {
              setTimeout(() => searchInputRef.current?.focus(), 0)
            }
          }}
          className="bg-white/90 backdrop-blur-sm"
        >
          <Search size={16} />
        </Button>
      </div>

      {/* Search Panel */}
      {search.isVisible && (
        <div className="search-container absolute top-16 left-4 z-20 bg-white border rounded-md shadow-lg p-3 min-w-80">
          <div className="flex items-center gap-2 mb-2">
            <Input
              ref={searchInputRef}
              placeholder="Search nodes..."
              value={search.query}
              onChange={(e) => {
                const query = e.target.value
                setSearch((prev) => ({ ...prev, query }))
                performSearch(query)
              }}
              className="text-sm"
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setSearch((prev) => ({ ...prev, isVisible: false, query: "", results: [], currentIndex: -1 }))
              }
            >
              <X size={14} />
            </Button>
          </div>
          {search.results.length > 0 && (
            <div className="flex items-center justify-between text-xs text-gray-600">
              <span>
                {search.currentIndex + 1} of {search.results.length} results
              </span>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => navigateSearchResults("prev")} className="h-6 w-6 p-0">
                  <ChevronUp size={12} />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => navigateSearchResults("next")} className="h-6 w-6 p-0">
                  <ChevronDown size={12} />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Navigation Controls */}
      <div className="absolute top-4 right-4 z-10 flex gap-2">
        {/* Pan controls */}
        <div className="flex flex-col gap-1 bg-white/90 backdrop-blur-sm rounded-md p-1">
          <Button size="sm" variant="ghost" onClick={() => handlePan("up")} className="p-1 h-8 w-8">
            <ArrowUp size={14} />
          </Button>
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => handlePan("left")} className="p-1 h-8 w-8">
              <ArrowLeft size={14} />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => handlePan("right")} className="p-1 h-8 w-8">
              <ArrowRight size={14} />
            </Button>
          </div>
          <Button size="sm" variant="ghost" onClick={() => handlePan("down")} className="p-1 h-8 w-8">
            <ArrowDown size={14} />
          </Button>
        </div>

        {/* Zoom and reset controls */}
        <div className="flex flex-col gap-1 bg-white/90 backdrop-blur-sm rounded-md p-1">
          <Button size="sm" variant="ghost" onClick={handleZoomIn} className="h-8">
            <ZoomIn size={16} />
          </Button>
          <Button size="sm" variant="ghost" onClick={handleZoomOut} className="h-8">
            <ZoomOut size={16} />
          </Button>
          <Button size="sm" variant="ghost" onClick={handleResetView} className="h-8">
            <RotateCcw size={16} />
          </Button>
          <Button size="sm" variant="ghost" onClick={intelligentReposition} className="h-8" title="Smart Fit All Nodes">
            <Maximize size={16} />
          </Button>
        </div>
      </div>

      {/* Help Overlay */}
      {showHelp && (
        <div className="absolute top-16 left-4 z-20 bg-white border rounded-md shadow-lg p-4 max-w-md">
          <h3 className="font-medium mb-3">Mind Map Controls</h3>
          <div className="space-y-2 text-sm">
            <div>
              <strong>Edit:</strong> Double-click any node to edit text
            </div>
            <div>
              <strong>Move:</strong> Drag nodes to reposition them
            </div>
            <div>
              <strong>Connect:</strong> Drag near another node to reconnect
            </div>
            <div>
              <strong>Collapse:</strong> Click [-] or [+] to hide/show branches
            </div>
            <div>
              <strong>Add:</strong> Right-click on a node to add children
            </div>
            <div>
              <strong>Delete:</strong> Right-click and select delete
            </div>
            <div>
              <strong>Search:</strong> Ctrl/Cmd+F or click search icon
            </div>
            <div>
              <strong>Navigate:</strong> Use arrow buttons or keyboard arrows
            </div>
            <div>
              <strong>Pan Canvas:</strong> Hold and drag on empty space to move the view
            </div>
            <div>
              <strong>Zoom:</strong> Scroll wheel to zoom, Ctrl/Cmd + scroll for fine control
            </div>
            <div>
              <strong>Quick Menu:</strong> Click or hover the ... icon on nodes for quick actions
            </div>
          </div>
        </div>
      )}

      {/* Drag Instructions */}
      {dragState.nodeId && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 z-10 bg-blue-100 border border-blue-300 rounded-md p-3 text-sm">
          <div className="font-medium text-blue-800">Drag to Connect</div>
          <div className="text-blue-600">Drag near another node to reconnect</div>
        </div>
      )}

      {/* Selected Node Info */}
      {selectedNode && (
        <div className="absolute bottom-4 left-4 z-10 bg-white/90 backdrop-blur-sm border rounded-md p-3 max-w-xs">
          <h4 className="font-medium text-sm">{selectedNode.label}</h4>
          {selectedNode.details && <p className="text-xs text-gray-600 mt-1">{selectedNode.details}</p>}
        </div>
      )}

      {/* Hidden file input */}
      <input ref={fileInputRef} type="file" accept=".json" onChange={handleFileChange} className="hidden" />

      {/* SVG Canvas - Always fills the full viewport */}
      <svg
        ref={svgRef}
        width="100%"
        height="100%"
        className={`${canvasDrag.isDragging ? "cursor-grabbing" : "cursor-grab"} active:cursor-grabbing`}
        viewBox={`0 0 ${viewport.width} ${viewport.height}`}
        onMouseDown={handleCanvasMouseDown}
      >
        {/* Render connections first (behind nodes) */}
        <g className="connections">{renderConnections(data)}</g>

        {/* Render drag connection */}
        {renderDragConnection()}

        {/* Render nodes */}
        <g className="nodes">{renderNodes(data)}</g>
      </svg>

      {/* Enhanced Context Menu */}
      {contextMenu && (
        <div
          className="context-menu absolute bg-white border rounded-md shadow-lg py-1 z-20"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onMouseEnter={() => {
            // Keep menu open when hovering over it
            if (hoverTimeoutRef.current) {
              clearTimeout(hoverTimeoutRef.current)
              hoverTimeoutRef.current = null
            }
          }}
          onMouseLeave={() => {
            // Close menu when leaving it (unless hovering over the ... button)
            setContextMenu(null)
          }}
        >
          <button
            className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
            onClick={() => handleAddChild(contextMenu.nodeId)}
          >
            <Plus size={14} />
            Add Child
          </button>
          <button
            className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
            onClick={() => handleDoubleClick(contextMenu.nodeId)}
          >
            <Edit2 size={14} />
            Edit
          </button>
          <hr className="my-1" />
          <button
            className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
            onClick={() => {
              copyNode(contextMenu.nodeId)
              setContextMenu(null)
            }}
          >
            <Copy size={14} />
            Copy
          </button>
          {copiedNode && (
            <button
              className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
              onClick={() => pasteNode(contextMenu.nodeId)}
            >
              <Clipboard size={14} />
              Paste as Child
            </button>
          )}
          <button
            className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
            onClick={() => {
              copyNode(contextMenu.nodeId)
              handleDeleteNode(contextMenu.nodeId)
            }}
          >
            <Scissors size={14} />
            Cut
          </button>
          {contextMenu.nodeId !== data.id && (
            <>
              <hr className="my-1" />
              <button
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 text-red-600 flex items-center gap-2"
                onClick={() => handleDeleteNode(contextMenu.nodeId)}
              >
                <X size={14} />
                Delete
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
