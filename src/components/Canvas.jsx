import React, { useRef, useEffect, useState, useCallback } from 'react'
import '../styles/Canvas.css'

const Canvas = ({
  mindMap,
  selectedNodeId,
  canvasState,
  onNodeSelect,
  onNodeUpdate,
  onNodeAdd,
  onNodeDelete,
  onCanvasStateChange
}) => {
  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const [isPanning, setIsPanning] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [dragNodeId, setDragNodeId] = useState(null)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const [editingNodeId, setEditingNodeId] = useState(null)
  const [contextMenu, setContextMenu] = useState(null)
  const lastMousePos = useRef({ x: 0, y: 0 })

  const getCanvasCoordinates = useCallback((clientX, clientY) => {
    if (!containerRef.current) return { x: 0, y: 0 }
    
    const rect = containerRef.current.getBoundingClientRect()
    const x = (clientX - rect.left - canvasState.panX) / canvasState.zoom
    const y = (clientY - rect.top - canvasState.panY) / canvasState.zoom
    
    return { x, y }
  }, [canvasState])

  const getNodeAtPosition = useCallback((x, y) => {
    const nodes = mindMap.getAllNodes()
    
    for (let i = nodes.length - 1; i >= 0; i--) {
      const node = nodes[i]
      if (
        x >= node.x - node.width / 2 &&
        x <= node.x + node.width / 2 &&
        y >= node.y - node.height / 2 &&
        y <= node.y + node.height / 2
      ) {
        return node
      }
    }
    return null
  }, [mindMap])

  const handleMouseDown = useCallback((e) => {
    if (e.button === 2) return
    
    const coords = getCanvasCoordinates(e.clientX, e.clientY)
    const node = getNodeAtPosition(coords.x, coords.y)

    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      setIsPanning(true)
      lastMousePos.current = { x: e.clientX, y: e.clientY }
      return
    }

    if (node) {
      if (e.detail === 2) {
        setEditingNodeId(node.id)
        return
      }

      onNodeSelect(node.id)
      setIsDragging(true)
      setDragNodeId(node.id)
      setDragOffset({
        x: coords.x - node.x,
        y: coords.y - node.y
      })
    } else {
      onNodeSelect(null)
      setIsPanning(true)
      lastMousePos.current = { x: e.clientX, y: e.clientY }
    }
  }, [getCanvasCoordinates, getNodeAtPosition, onNodeSelect])

  const handleMouseMove = useCallback((e) => {
    if (isPanning) {
      const dx = e.clientX - lastMousePos.current.x
      const dy = e.clientY - lastMousePos.current.y
      
      onCanvasStateChange({
        panX: canvasState.panX + dx,
        panY: canvasState.panY + dy
      })
      
      lastMousePos.current = { x: e.clientX, y: e.clientY }
    }

    if (isDragging && dragNodeId) {
      const coords = getCanvasCoordinates(e.clientX, e.clientY)
      const newX = coords.x - dragOffset.x
      const newY = coords.y - dragOffset.y
      
      onNodeUpdate(dragNodeId, { x: newX, y: newY })
    }
  }, [isPanning, isDragging, dragNodeId, dragOffset, canvasState, getCanvasCoordinates, onCanvasStateChange, onNodeUpdate])

  const handleMouseUp = useCallback(() => {
    setIsPanning(false)
    setIsDragging(false)
    setDragNodeId(null)
  }, [])

  const handleWheel = useCallback((e) => {
    e.preventDefault()
    
    const delta = e.deltaY > 0 ? 0.9 : 1.1
    const newZoom = Math.max(0.1, Math.min(3, canvasState.zoom * delta))
    
    if (!containerRef.current) return
    
    const rect = containerRef.current.getBoundingClientRect()
    const mouseX = e.clientX - rect.left
    const mouseY = e.clientY - rect.top
    
    const newPanX = mouseX - (mouseX - canvasState.panX) * (newZoom / canvasState.zoom)
    const newPanY = mouseY - (mouseY - canvasState.panY) * (newZoom / canvasState.zoom)
    
    onCanvasStateChange({
      zoom: newZoom,
      panX: newPanX,
      panY: newPanY
    })
  }, [canvasState, onCanvasStateChange])

  const handleContextMenu = useCallback((e) => {
    e.preventDefault()
    
    const coords = getCanvasCoordinates(e.clientX, e.clientY)
    const node = getNodeAtPosition(coords.x, coords.y)
    
    if (node) {
      onNodeSelect(node.id)
      setContextMenu({
        x: e.clientX,
        y: e.clientY,
        nodeId: node.id
      })
    } else {
      setContextMenu({
        x: e.clientX,
        y: e.clientY,
        nodeId: null
      })
    }
  }, [getCanvasCoordinates, getNodeAtPosition, onNodeSelect])

  const handleContextMenuAction = useCallback((action) => {
    if (!contextMenu) return
    
    switch (action) {
      case 'add-child':
        if (contextMenu.nodeId) {
          onNodeAdd(contextMenu.nodeId)
        }
        break
      case 'add-sibling':
        if (contextMenu.nodeId) {
          const node = mindMap.getNode(contextMenu.nodeId)
          if (node && node.parentId) {
            onNodeAdd(node.parentId)
          }
        }
        break
      case 'delete':
        if (contextMenu.nodeId) {
          onNodeDelete(contextMenu.nodeId)
        }
        break
      case 'edit':
        if (contextMenu.nodeId) {
          setEditingNodeId(contextMenu.nodeId)
        }
        break
    }
    
    setContextMenu(null)
  }, [contextMenu, mindMap, onNodeAdd, onNodeDelete])

  const handleKeyDown = useCallback((e) => {
    if (editingNodeId) return
    
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (selectedNodeId) {
        onNodeDelete(selectedNodeId)
      }
    }
    
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault()
      if (selectedNodeId) {
        onNodeAdd(selectedNodeId)
      }
    }
    
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (selectedNodeId) {
        const node = mindMap.getNode(selectedNodeId)
        if (node && node.parentId) {
          onNodeAdd(node.parentId)
        }
      }
    }
  }, [editingNodeId, selectedNodeId, mindMap, onNodeDelete, onNodeAdd])

  useEffect(() => {
    const handleClickOutside = () => setContextMenu(null)
    window.addEventListener('click', handleClickOutside)
    return () => window.removeEventListener('click', handleClickOutside)
  }, [])

  useEffect(() => {
    const handleKeyDownWrapper = (e) => handleKeyDown(e)
    window.addEventListener('keydown', handleKeyDownWrapper)
    return () => window.removeEventListener('keydown', handleKeyDownWrapper)
  }, [handleKeyDown])

  const drawConnections = useCallback((ctx) => {
    const connections = mindMap.getAllConnections()
    
    connections.forEach(conn => {
      const fromNode = mindMap.getNode(conn.fromId)
      const toNode = mindMap.getNode(conn.toId)
      
      if (!fromNode || !toNode) return
      
      const fromX = fromNode.x + (toNode.x > fromNode.x ? fromNode.width / 2 : -fromNode.width / 2)
      const fromY = fromNode.y
      const toX = toNode.x + (toNode.x > fromNode.x ? -toNode.width / 2 : toNode.width / 2)
      const toY = toNode.y
      
      const controlX = (fromX + toX) / 2
      
      ctx.beginPath()
      ctx.moveTo(fromX, fromY)
      ctx.bezierCurveTo(controlX, fromY, controlX, toY, toX, toY)
      
      ctx.strokeStyle = conn.style.color
      ctx.lineWidth = conn.style.width
      ctx.lineCap = conn.style.lineCap
      
      if (conn.style.style === 'dashed') {
        ctx.setLineDash([5, 5])
      } else if (conn.style.style === 'dotted') {
        ctx.setLineDash([2, 2])
      } else {
        ctx.setLineDash([])
      }
      
      ctx.stroke()
      ctx.setLineDash([])
    })
  }, [mindMap])

  const drawNode = useCallback((ctx, node, isSelected) => {
    const { x, y, width, height, style } = node
    const halfW = width / 2
    const halfH = height / 2
    
    ctx.save()
    
    if (isSelected) {
      ctx.shadowColor = 'rgba(74, 144, 217, 0.5)'
      ctx.shadowBlur = 10
      ctx.shadowOffsetX = 0
      ctx.shadowOffsetY = 0
    }
    
    ctx.beginPath()
    
    if (style.shape === 'rounded' || style.shape === 'rect') {
      const radius = style.shape === 'rounded' ? style.borderRadius : 0
      ctx.roundRect(x - halfW, y - halfH, width, height, radius)
    } else if (style.shape === 'ellipse') {
      ctx.ellipse(x, y, halfW, halfH, 0, 0, Math.PI * 2)
    } else if (style.shape === 'diamond') {
      ctx.moveTo(x, y - halfH)
      ctx.lineTo(x + halfW, y)
      ctx.lineTo(x, y + halfH)
      ctx.lineTo(x - halfW, y)
      ctx.closePath()
    }
    
    ctx.fillStyle = style.backgroundColor
    ctx.fill()
    
    ctx.strokeStyle = style.borderColor
    ctx.lineWidth = isSelected ? 3 : 1
    ctx.stroke()
    
    ctx.restore()
    
    if (editingNodeId === node.id) return
    
    ctx.save()
    ctx.fillStyle = style.textColor
    ctx.font = `${style.fontWeight} ${style.fontSize}px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    
    const maxWidth = width - style.padding * 2
    const words = node.text.split('')
    let line = ''
    const lines = []
    const lineHeight = style.fontSize + 4
    
    for (let i = 0; i < words.length; i++) {
      const testLine = line + words[i]
      const metrics = ctx.measureText(testLine)
      
      if (metrics.width > maxWidth && line !== '') {
        lines.push(line)
        line = words[i]
      } else {
        line = testLine
      }
    }
    lines.push(line)
    
    const totalHeight = lines.length * lineHeight
    let startY = y - totalHeight / 2 + lineHeight / 2
    
    lines.forEach((l, i) => {
      ctx.fillText(l, x, startY + i * lineHeight)
    })
    
    ctx.restore()
  }, [editingNodeId])

  const drawGrid = useCallback((ctx, width, height) => {
    const gridSize = 20
    const startX = Math.floor(-canvasState.panX / canvasState.zoom / gridSize) * gridSize
    const startY = Math.floor(-canvasState.panY / canvasState.zoom / gridSize) * gridSize
    
    const visibleStartX = -canvasState.panX / canvasState.zoom
    const visibleStartY = -canvasState.panY / canvasState.zoom
    const visibleEndX = visibleStartX + width / canvasState.zoom
    const visibleEndY = visibleStartY + height / canvasState.zoom
    
    ctx.save()
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.05)'
    ctx.lineWidth = 0.5
    
    for (let x = startX; x < visibleEndX; x += gridSize) {
      if (x >= visibleStartX) {
        ctx.beginPath()
        ctx.moveTo(x, visibleStartY)
        ctx.lineTo(x, visibleEndY)
        ctx.stroke()
      }
    }
    
    for (let y = startY; y < visibleEndY; y += gridSize) {
      if (y >= visibleStartY) {
        ctx.beginPath()
        ctx.moveTo(visibleStartX, y)
        ctx.lineTo(visibleEndX, y)
        ctx.stroke()
      }
    }
    
    ctx.restore()
  }, [canvasState])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    
    const ctx = canvas.getContext('2d')
    const container = containerRef.current
    if (!container) return
    
    const dpr = window.devicePixelRatio || 1
    const width = container.clientWidth
    const height = container.clientHeight
    
    canvas.width = width * dpr
    canvas.height = height * dpr
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    
    ctx.scale(dpr, dpr)
    
    ctx.fillStyle = '#f5f7fa'
    ctx.fillRect(0, 0, width, height)
    
    ctx.save()
    ctx.translate(canvasState.panX, canvasState.panY)
    ctx.scale(canvasState.zoom, canvasState.zoom)
    
    drawGrid(ctx, width, height)
    drawConnections(ctx)
    
    const nodes = mindMap.getAllNodes()
    nodes.forEach(node => {
      const isSelected = node.id === selectedNodeId
      drawNode(ctx, node, isSelected)
    })
    
    ctx.restore()
  }, [mindMap, selectedNodeId, canvasState, drawGrid, drawConnections, drawNode])

  const handleNodeEdit = useCallback((nodeId, newText) => {
    onNodeUpdate(nodeId, { text: newText })
    setEditingNodeId(null)
  }, [onNodeUpdate])

  const getEditingNodePosition = useCallback(() => {
    if (!editingNodeId) return null
    
    const node = mindMap.getNode(editingNodeId)
    if (!node) return null
    
    return {
      x: node.x * canvasState.zoom + canvasState.panX,
      y: node.y * canvasState.zoom + canvasState.panY,
      width: node.width * canvasState.zoom,
      height: node.height * canvasState.zoom,
      text: node.text
    }
  }, [editingNodeId, mindMap, canvasState])

  const editingPos = getEditingNodePosition()

  return (
    <div className="canvas-container" ref={containerRef}>
      <canvas
        ref={canvasRef}
        className="canvas"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        onContextMenu={handleContextMenu}
      />
      
      {editingPos && (
        <NodeEditor
          position={editingPos}
          initialText={editingPos.text}
          onSubmit={(text) => handleNodeEdit(editingNodeId, text)}
          onCancel={() => setEditingNodeId(null)}
        />
      )}
      
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          hasNode={!!contextMenu.nodeId}
          isRoot={contextMenu.nodeId === mindMap.rootId}
          onAction={handleContextMenuAction}
        />
      )}
      
      <div className="zoom-controls">
        <button
          className="zoom-btn"
          onClick={() => onCanvasStateChange({ zoom: Math.min(3, canvasState.zoom * 1.2) })}
          title="放大"
        >
          +
        </button>
        <span className="zoom-level">{Math.round(canvasState.zoom * 100)}%</span>
        <button
          className="zoom-btn"
          onClick={() => onCanvasStateChange({ zoom: Math.max(0.1, canvasState.zoom * 0.8) })}
          title="缩小"
        >
          -
        </button>
        <button
          className="zoom-btn"
          onClick={() => onCanvasStateChange({ zoom: 1, panX: 0, panY: 0 })}
          title="重置视图"
        >
          ⌂
        </button>
      </div>
    </div>
  )
}

const NodeEditor = ({ position, initialText, onSubmit, onCancel }) => {
  const [text, setText] = useState(initialText)
  const inputRef = useRef(null)
  
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [])
  
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      onSubmit(text)
    } else if (e.key === 'Escape') {
      onCancel()
    }
  }
  
  return (
    <div
      className="node-editor"
      style={{
        left: position.x - position.width / 2,
        top: position.y - position.height / 2,
        width: position.width,
        height: position.height
      }}
    >
      <input
        ref={inputRef}
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => onSubmit(text)}
        className="node-editor-input"
      />
    </div>
  )
}

const ContextMenu = ({ x, y, hasNode, isRoot, onAction }) => {
  return (
    <div
      className="context-menu"
      style={{ left: x, top: y }}
      onClick={(e) => e.stopPropagation()}
    >
      {hasNode && (
        <>
          <div className="context-menu-item" onClick={() => onAction('edit')}>
            <span>✏️</span>
            <span>编辑节点</span>
          </div>
          <div className="context-menu-divider" />
        </>
      )}
      
      <div className="context-menu-item" onClick={() => onAction('add-child')}>
        <span>➕</span>
        <span>添加子节点</span>
      </div>
      
      {hasNode && !isRoot && (
        <div className="context-menu-item" onClick={() => onAction('add-sibling')}>
          <span>↔️</span>
          <span>添加同级节点</span>
        </div>
      )}
      
      {hasNode && !isRoot && (
        <>
          <div className="context-menu-divider" />
          <div className="context-menu-item" onClick={() => onAction('delete')}>
            <span>🗑️</span>
            <span>删除节点</span>
          </div>
        </>
      )}
    </div>
  )
}

export default Canvas
