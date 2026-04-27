import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react'
import LayoutEngine from '../utils/LayoutEngine'
import '../styles/Canvas.css'

const layoutEngine = new LayoutEngine({
  horizontalSpacing: 80,
  verticalSpacing: 30,
  minNodeWidth: 80,
  minNodeHeight: 45,
  balanceLayout: true
})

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

  const nodeDimensions = useMemo(() => {
    const dims = new Map()
    const nodes = mindMap.getAllNodes()
    
    nodes.forEach(node => {
      const calculated = calculateNodeSize(node)
      dims.set(node.id, calculated)
    })
    
    return dims
  }, [mindMap])

  function calculateNodeSize(node) {
    const padding = node.style?.padding || 24
    const minWidth = 80
    const minHeight = 45
    const maxWidth = 350
    const fontSize = node.style?.fontSize || 14
    
    const text = node.text || ''
    const estimatedCharWidth = fontSize * 0.6
    
    if (text.length === 0) {
      return { width: minWidth, height: minHeight, lines: [''] }
    }

    const estimatedWidth = text.length * estimatedCharWidth + padding
    
    if (estimatedWidth <= maxWidth) {
      return {
        width: Math.max(minWidth, estimatedWidth),
        height: Math.max(minHeight, fontSize + padding),
        lines: [text]
      }
    }

    const lines = []
    const words = splitTextForWrapping(text)
    let currentLine = ''
    let currentLineWidth = 0
    const maxLineWidth = maxWidth - padding

    words.forEach(word => {
      const wordWidth = word.length * estimatedCharWidth
      const spaceWidth = estimatedCharWidth * 0.5

      if (currentLine === '') {
        if (wordWidth > maxLineWidth) {
          const charsPerLine = Math.floor(maxLineWidth / estimatedCharWidth)
          for (let i = 0; i < word.length; i += charsPerLine) {
            const part = word.substring(i, i + charsPerLine)
            if (i > 0 || lines.length > 0) {
              lines.push(currentLine || part)
            } else {
              lines.push(part)
            }
            currentLine = ''
          }
        } else {
          currentLine = word
          currentLineWidth = wordWidth
        }
      } else {
        const newWidth = currentLineWidth + spaceWidth + wordWidth
        
        if (newWidth <= maxLineWidth) {
          currentLine += (isChineseChar(word[0]) ? '' : ' ') + word
          currentLineWidth = newWidth
        } else {
          lines.push(currentLine)
          
          if (wordWidth > maxLineWidth) {
            const charsPerLine = Math.floor(maxLineWidth / estimatedCharWidth)
            for (let i = 0; i < word.length; i += charsPerLine) {
              lines.push(word.substring(i, i + charsPerLine))
            }
            currentLine = ''
            currentLineWidth = 0
          } else {
            currentLine = word
            currentLineWidth = wordWidth
          }
        }
      }
    })

    if (currentLine) {
      lines.push(currentLine)
    }

    const lineHeight = fontSize + 6
    const totalHeight = lines.length * lineHeight + padding

    return {
      width: maxWidth,
      height: Math.max(minHeight, totalHeight),
      lines
    }
  }

  function isChineseChar(char) {
    if (!char) return false
    const code = char.charCodeAt(0)
    return (code >= 0x4e00 && code <= 0x9fff) ||
           (code >= 0x3400 && code <= 0x4dbf) ||
           (code >= 0x20000 && code <= 0x2a6df)
  }

  function splitTextForWrapping(text) {
    const parts = []
    let current = ''
    
    for (let i = 0; i < text.length; i++) {
      const char = text[i]
      
      if (isChineseChar(char)) {
        if (current.length > 0) {
          parts.push(current)
          current = ''
        }
        parts.push(char)
      } else if (/\s/.test(char)) {
        if (current.length > 0) {
          parts.push(current)
          current = ''
        }
      } else {
        current += char
      }
    }
    
    if (current.length > 0) {
      parts.push(current)
    }
    
    return parts
  }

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
      const dims = nodeDimensions.get(node.id)
      const width = dims?.width || node.width
      const height = dims?.height || node.height
      
      if (
        x >= node.x - width / 2 &&
        x <= node.x + width / 2 &&
        y >= node.y - height / 2 &&
        y <= node.y + height / 2
      ) {
        return node
      }
    }
    return null
  }, [mindMap, nodeDimensions])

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

      const fromDims = nodeDimensions.get(fromNode.id)
      const toDims = nodeDimensions.get(toNode.id)
      
      const fromW = fromDims?.width || fromNode.width
      const fromH = fromDims?.height || fromNode.height
      const toW = toDims?.width || toNode.width
      const toH = toDims?.height || toNode.height

      const toLeft = toNode.x < fromNode.x
      
      const fromX = fromNode.x + (toLeft ? -fromW / 2 : fromW / 2)
      const fromY = fromNode.y
      
      const toX = toNode.x + (toLeft ? toW / 2 : -toW / 2)
      const toY = toNode.y
      
      const controlOffset = Math.abs(toX - fromX) * 0.4
      const controlX1 = fromX + (toLeft ? -controlOffset : controlOffset)
      const controlX2 = toX + (toLeft ? controlOffset : -controlOffset)
      
      ctx.beginPath()
      ctx.moveTo(fromX, fromY)
      ctx.bezierCurveTo(controlX1, fromY, controlX2, toY, toX, toY)
      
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
  }, [mindMap, nodeDimensions])

  const drawNode = useCallback((ctx, node, isSelected) => {
    const dims = nodeDimensions.get(node.id)
    const width = dims?.width || node.width
    const height = dims?.height || node.height
    const lines = dims?.lines || [node.text]
    const { x, y, style } = node
    
    const halfW = width / 2
    const halfH = height / 2
    
    ctx.save()
    
    if (isSelected) {
      ctx.shadowColor = 'rgba(74, 144, 217, 0.5)'
      ctx.shadowBlur = 12
      ctx.shadowOffsetX = 0
      ctx.shadowOffsetY = 0
    }
    
    ctx.beginPath()
    
    if (style.shape === 'rounded' || style.shape === 'rect') {
      const radius = style.shape === 'rounded' ? style.borderRadius : 0
      if (ctx.roundRect) {
        ctx.roundRect(x - halfW, y - halfH, width, height, radius)
      } else {
        const r = Math.min(radius, width / 2, height / 2)
        ctx.moveTo(x - halfW + r, y - halfH)
        ctx.arcTo(x + halfW, y - halfH, x + halfW, y + halfH, r)
        ctx.arcTo(x + halfW, y + halfH, x - halfW, y + halfH, r)
        ctx.arcTo(x - halfW, y + halfH, x - halfW, y - halfH, r)
        ctx.arcTo(x - halfW, y - halfH, x + halfW, y - halfH, r)
        ctx.closePath()
      }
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
    
    const fontSize = style.fontSize || 14
    const fontWeight = style.fontWeight || 'normal'
    const lineHeight = fontSize + 6
    const padding = style.padding || 24
    
    ctx.save()
    ctx.fillStyle = style.textColor
    ctx.font = `${fontWeight} ${fontSize}px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    
    const totalTextHeight = lines.length * lineHeight
    let startY = y - totalTextHeight / 2 + lineHeight / 2
    
    lines.forEach((line, i) => {
      if (line) {
        ctx.fillText(line, x, startY + i * lineHeight)
      }
    })
    
    ctx.restore()
  }, [editingNodeId, nodeDimensions])

  const drawGrid = useCallback((ctx, width, height) => {
    const gridSize = 25
    const startX = Math.floor(-canvasState.panX / canvasState.zoom / gridSize) * gridSize
    const startY = Math.floor(-canvasState.panY / canvasState.zoom / gridSize) * gridSize
    
    const visibleStartX = -canvasState.panX / canvasState.zoom
    const visibleStartY = -canvasState.panY / canvasState.zoom
    const visibleEndX = visibleStartX + width / canvasState.zoom
    const visibleEndY = visibleStartY + height / canvasState.zoom
    
    ctx.save()
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.04)'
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
    const sortedNodes = [...nodes].sort((a, b) => {
      const aLevel = getNodeLevel(mindMap, a.id)
      const bLevel = getNodeLevel(mindMap, b.id)
      return aLevel - bLevel
    })
    
    sortedNodes.forEach(node => {
      const isSelected = node.id === selectedNodeId
      drawNode(ctx, node, isSelected)
    })
    
    ctx.restore()
  }, [mindMap, selectedNodeId, canvasState, drawGrid, drawConnections, drawNode])

  function getNodeLevel(mindMap, nodeId) {
    let level = 0
    let current = mindMap.getNode(nodeId)
    
    while (current && current.parentId) {
      level++
      current = mindMap.getNode(current.parentId)
    }
    
    return level
  }

  const handleNodeEdit = useCallback((nodeId, newText) => {
    onNodeUpdate(nodeId, { text: newText })
    setEditingNodeId(null)
  }, [onNodeUpdate])

  const getEditingNodePosition = useCallback(() => {
    if (!editingNodeId) return null
    
    const node = mindMap.getNode(editingNodeId)
    if (!node) return null
    
    const dims = nodeDimensions.get(node.id)
    const width = dims?.width || node.width
    const height = dims?.height || node.height
    
    return {
      x: node.x * canvasState.zoom + canvasState.panX,
      y: node.y * canvasState.zoom + canvasState.panY,
      width: width * canvasState.zoom,
      height: height * canvasState.zoom,
      text: node.text
    }
  }, [editingNodeId, mindMap, canvasState, nodeDimensions])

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
