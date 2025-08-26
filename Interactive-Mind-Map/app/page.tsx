"use client"

import { useState } from "react"
import type { NodeData } from "./types/types"
import InteractiveMindMap from "@/components/InteractiveMindMap"
import { Toaster } from "@/components/ui/toaster"

// Demo data
const demoData: NodeData = {
  id: "root",
  label: "Mind Map Demo",
  details: "Interactive mind map with editable, draggable, and collapsible nodes",
  children: [
    {
      id: "features",
      label: "Features",
      details: "Key capabilities of this mind map",
      children: [
        {
          id: "editable",
          label: "Editable Nodes",
          details: "Double-click any node to edit its text",
        },
        {
          id: "draggable",
          label: "Draggable",
          details: "Click and drag nodes to reposition them",
        },
        {
          id: "collapsible",
          label: "Collapsible",
          details: "Click the collapse button to hide/show branches",
        },
      ],
    },
    {
      id: "usage",
      label: "How to Use",
      details: "Instructions for interacting with the mind map",
      children: [
        {
          id: "edit",
          label: "Edit Text",
          details: "Double-click on any node to edit its label",
        },
        {
          id: "drag",
          label: "Move Nodes",
          details: "Click and drag nodes to reposition them",
        },
        {
          id: "collapse",
          label: "Toggle Branches",
          details: "Click the [-] or [+] button to collapse/expand",
        },
        {
          id: "add",
          label: "Add Nodes",
          details: "Right-click on a node to add children",
        },
      ],
    },
    {
      id: "benefits",
      label: "Benefits",
      details: "Why use interactive mind maps",
      children: [
        {
          id: "organization",
          label: "Better Organization",
          details: "Organize thoughts and ideas visually",
        },
        {
          id: "creativity",
          label: "Enhanced Creativity",
          details: "Visual thinking promotes creative connections",
        },
        {
          id: "memory",
          label: "Improved Memory",
          details: "Visual associations help with retention",
        },
      ],
    },
  ],
}

export default function Home() {
  const [mindMapData, setMindMapData] = useState<NodeData>(demoData)
  const [selectedNode, setSelectedNode] = useState<NodeData | null>(null)

  const handleNodeUpdate = (updatedData: NodeData) => {
    setMindMapData(updatedData)
  }

  const handleNodeSelect = (node: NodeData) => {
    setSelectedNode(node)
  }

  return (
    <div className="h-screen w-screen overflow-hidden">
      <InteractiveMindMap
        data={mindMapData}
        onUpdate={handleNodeUpdate}
        onNodeSelect={handleNodeSelect}
        selectedNode={selectedNode}
      />
      <Toaster />
    </div>
  )
}
