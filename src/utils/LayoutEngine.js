export class LayoutEngine {
  constructor(options = {}) {
    this.options = {
      horizontalSpacing: options.horizontalSpacing || 80,
      verticalSpacing: options.verticalSpacing || 25,
      minNodeWidth: options.minNodeWidth || 80,
      minNodeHeight: options.minNodeHeight || 40,
      centerRoot: options.centerRoot !== false,
      balanceLayout: options.balanceLayout !== false
    }
  }

  layout(mindMap, options = {}) {
    const layoutOptions = { ...this.options, ...options }
    const root = mindMap.getRootNode()
    
    if (!root) return { root: null, positions: new Map() }

    const positions = new Map()
    const subTreeHeights = new Map()
    const subTreeWidths = new Map()

    this.calculateSubtreeDimensions(root, mindMap, subTreeHeights, subTreeWidths, layoutOptions)

    if (layoutOptions.centerRoot) {
      root.x = 0
      root.y = 0
      positions.set(root.id, { x: 0, y: 0 })
    }

    if (layoutOptions.balanceLayout) {
      this.layoutBalanced(root, mindMap, positions, subTreeHeights, subTreeWidths, layoutOptions)
    } else {
      this.layoutChildren(root, mindMap, positions, subTreeHeights, subTreeWidths, layoutOptions, 1)
    }

    this.resolveCollisions(mindMap, positions, layoutOptions)

    return {
      root,
      positions,
      subTreeHeights,
      subTreeWidths
    }
  }

  calculateSubtreeDimensions(node, mindMap, subTreeHeights, subTreeWidths, options) {
    const children = mindMap.getChildrenNodes(node.id)
    
    if (children.length === 0) {
      const nodeHeight = Math.max(options.minNodeHeight, node.height)
      const nodeWidth = Math.max(options.minNodeWidth, node.width)
      subTreeHeights.set(node.id, nodeHeight)
      subTreeWidths.set(node.id, nodeWidth)
      return { height: nodeHeight, width: nodeWidth }
    }

    let totalHeight = 0
    let maxChildWidth = 0

    children.forEach(child => {
      const dims = this.calculateSubtreeDimensions(child, mindMap, subTreeHeights, subTreeWidths, options)
      totalHeight += dims.height
      maxChildWidth = Math.max(maxChildWidth, dims.width)
    })
    
    totalHeight += (children.length - 1) * options.verticalSpacing

    const selfHeight = Math.max(options.minNodeHeight, node.height)
    const selfWidth = Math.max(options.minNodeWidth, node.width)
    
    const subtreeHeight = Math.max(selfHeight, totalHeight)
    const subtreeWidth = selfWidth + options.horizontalSpacing + maxChildWidth

    subTreeHeights.set(node.id, subtreeHeight)
    subTreeWidths.set(node.id, subtreeWidth)
    
    return { height: subtreeHeight, width: subtreeWidth }
  }

  layoutBalanced(root, mindMap, positions, subTreeHeights, subTreeWidths, options) {
    const children = mindMap.getChildrenNodes(root.id)
    
    if (children.length === 0) return

    const midPoint = Math.ceil(children.length / 2)
    const rightChildren = children.slice(0, midPoint)
    const leftChildren = children.slice(midPoint).reverse()

    if (rightChildren.length > 0) {
      this.layoutSubtreeWithDirection(
        root, 
        rightChildren, 
        mindMap, 
        positions, 
        subTreeHeights, 
        subTreeWidths, 
        options, 
        1
      )
    }

    if (leftChildren.length > 0) {
      this.layoutSubtreeWithDirection(
        root, 
        leftChildren, 
        mindMap, 
        positions, 
        subTreeHeights, 
        subTreeWidths, 
        options, 
        -1
      )
    }
  }

  layoutSubtreeWithDirection(
    parent, 
    children, 
    mindMap, 
    positions, 
    subTreeHeights, 
    subTreeWidths, 
    options, 
    direction
  ) {
    if (children.length === 0) return

    const parentPos = positions.get(parent.id)
    let totalHeight = 0

    children.forEach(child => {
      totalHeight += subTreeHeights.get(child.id)
    })
    totalHeight += (children.length - 1) * options.verticalSpacing

    let currentY = parentPos.y - totalHeight / 2 + options.minNodeHeight / 2

    children.forEach(child => {
      const childHeight = subTreeHeights.get(child.id)
      const nodeWidth = Math.max(options.minNodeWidth, child.width)
      
      const childX = parentPos.x + direction * (parent.width / 2 + options.horizontalSpacing + nodeWidth / 2)
      const childY = currentY + childHeight / 2 - options.minNodeHeight / 2

      child.x = childX
      child.y = childY
      positions.set(child.id, { x: childX, y: childY })

      const grandChildren = mindMap.getChildrenNodes(child.id)
      if (grandChildren.length > 0) {
        this.layoutSubtreeWithDirection(
          child, 
          grandChildren, 
          mindMap, 
          positions, 
          subTreeHeights, 
          subTreeWidths, 
          options, 
          direction
        )
      }

      currentY += childHeight + options.verticalSpacing
    })
  }

  layoutChildren(parent, mindMap, positions, subTreeHeights, subTreeWidths, options, direction = 1) {
    const children = mindMap.getChildrenNodes(parent.id)
    
    if (children.length === 0) return

    const totalHeight = subTreeHeights.get(parent.id)
    let currentY = positions.get(parent.id).y - totalHeight / 2 + options.minNodeHeight / 2

    children.forEach(child => {
      const childHeight = subTreeHeights.get(child.id)
      const nodeWidth = Math.max(options.minNodeWidth, child.width)
      
      const childX = positions.get(parent.id).x + direction * (parent.width / 2 + options.horizontalSpacing + nodeWidth / 2)
      const childY = currentY + childHeight / 2 - options.minNodeHeight / 2

      child.x = childX
      child.y = childY
      positions.set(child.id, { x: childX, y: childY })

      const grandChildren = mindMap.getChildrenNodes(child.id)
      if (grandChildren.length > 0) {
        this.layoutChildren(child, mindMap, positions, subTreeHeights, subTreeWidths, options, direction)
      }

      currentY += childHeight + options.verticalSpacing
    })
  }

  resolveCollisions(mindMap, positions, options) {
    const nodes = mindMap.getAllNodes()
    const minDistance = options.verticalSpacing

    let hasCollision = true
    let iterations = 0
    const maxIterations = 50

    while (hasCollision && iterations < maxIterations) {
      hasCollision = false
      iterations++

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const nodeA = nodes[i]
          const nodeB = nodes[j]

          const posA = positions.get(nodeA.id)
          const posB = positions.get(nodeB.id)

          if (!posA || !posB) continue

          const dx = posA.x - posB.x
          const dy = posA.y - posB.y
          const distance = Math.sqrt(dx * dx + dy * dy)

          const minRequiredDistance = Math.max(
            minDistance,
            (nodeA.height + nodeB.height) / 2 + minDistance / 2
          )

          if (distance < minRequiredDistance && distance > 0) {
            hasCollision = true
            
            const overlap = minRequiredDistance - distance
            const moveX = (dx / distance) * overlap * 0.3
            const moveY = (dy / distance) * overlap * 0.3

            posA.x += moveX
            posA.y += moveY
            posB.x -= moveX
            posB.y -= moveY

            nodeA.x = posA.x
            nodeA.y = posA.y
            nodeB.x = posB.x
            nodeB.y = posB.y
          }
        }
      }
    }
  }

  layoutRadial(mindMap, options = {}) {
    const layoutOptions = { ...this.options, ...options }
    const root = mindMap.getRootNode()
    
    if (!root) return { root: null, positions: new Map() }

    const positions = new Map()
    const centerX = options.centerX || 0
    const centerY = options.centerY || 0
    const initialRadius = options.initialRadius || 120
    const radiusIncrement = options.radiusIncrement || 180

    root.x = centerX
    root.y = centerY
    positions.set(root.id, { x: centerX, y: centerY })

    const levels = this.groupNodesByLevel(mindMap, root)

    for (let level = 1; level < levels.length; level++) {
      const nodes = levels[level]
      if (nodes.length === 0) continue

      const radius = initialRadius + (level - 1) * radiusIncrement
      const angleStep = (2 * Math.PI) / nodes.length

      nodes.forEach((node, index) => {
        const angle = index * angleStep - Math.PI / 2
        const x = centerX + radius * Math.cos(angle)
        const y = centerY + radius * Math.sin(angle)
        
        node.x = x
        node.y = y
        positions.set(node.id, { x, y })
      })
    }

    this.resolveCollisions(mindMap, positions, layoutOptions)

    return { root, positions, levels }
  }

  layoutOrganic(mindMap, options = {}) {
    const iterations = options.iterations || 100
    const repulsion = options.repulsion || 8000
    const attraction = options.attraction || 0.005
    const damping = options.damping || 0.85
    const layoutOptions = { ...this.options, ...options }

    const nodes = mindMap.getAllNodes()
    const velocities = new Map()

    const root = mindMap.getRootNode()
    if (root) {
      root.x = options.centerX || 0
      root.y = options.centerY || 0
    }

    nodes.forEach((node, index) => {
      if (node.id !== root?.id) {
        const angle = (index / nodes.length) * 2 * Math.PI
        const radius = 150 + Math.random() * 50
        node.x = (root?.x || 0) + radius * Math.cos(angle)
        node.y = (root?.y || 0) + radius * Math.sin(angle)
      }
      velocities.set(node.id, { vx: 0, vy: 0 })
    })

    for (let i = 0; i < iterations; i++) {
      nodes.forEach((nodeA, indexA) => {
        nodes.forEach((nodeB, indexB) => {
          if (indexA === indexB) return

          const dx = nodeA.x - nodeB.x
          const dy = nodeA.y - nodeB.y
          const distance = Math.sqrt(dx * dx + dy * dy) || 1

          if (distance < 300) {
            const force = repulsion / (distance * distance)
            const vel = velocities.get(nodeA.id)
            vel.vx += (dx / distance) * force
            vel.vy += (dy / distance) * force
          }
        })
      })

      const connections = mindMap.getAllConnections()
      connections.forEach(conn => {
        const nodeA = mindMap.getNode(conn.fromId)
        const nodeB = mindMap.getNode(conn.toId)
        
        if (!nodeA || !nodeB) return

        const dx = nodeB.x - nodeA.x
        const dy = nodeB.y - nodeA.y
        const distance = Math.sqrt(dx * dx + dy * dy) || 1

        const optimalDistance = layoutOptions.horizontalSpacing + 
          Math.max(nodeA.width, nodeB.width) / 2
        
        const force = (distance - optimalDistance) * attraction
        const velA = velocities.get(nodeA.id)
        const velB = velocities.get(nodeB.id)

        velA.vx += (dx / distance) * force
        velA.vy += (dy / distance) * force
        velB.vx -= (dx / distance) * force
        velB.vy -= (dy / distance) * force
      })

      nodes.forEach(node => {
        if (node.id === root?.id) return

        const vel = velocities.get(node.id)
        node.x += vel.vx * damping
        node.y += vel.vy * damping
        vel.vx *= damping
        vel.vy *= damping
      })
    }

    const positions = new Map()
    nodes.forEach(node => {
      positions.set(node.id, { x: node.x, y: node.y })
    })

    this.resolveCollisions(mindMap, positions, layoutOptions)

    return { root: mindMap.getRootNode(), positions }
  }

  groupNodesByLevel(mindMap, root) {
    const levels = [[root]]
    const visited = new Set([root.id])
    let currentLevel = [root]

    while (currentLevel.length > 0) {
      const nextLevel = []
      
      currentLevel.forEach(node => {
        const children = mindMap.getChildrenNodes(node.id)
        children.forEach(child => {
          if (!visited.has(child.id)) {
            visited.add(child.id)
            nextLevel.push(child)
          }
        })
      })

      if (nextLevel.length > 0) {
        levels.push(nextLevel)
      }
      currentLevel = nextLevel
    }

    return levels
  }

  normalizePositions(mindMap, options = {}) {
    const nodes = mindMap.getAllNodes()
    
    if (nodes.length === 0) return

    let minX = Infinity, maxX = -Infinity
    let minY = Infinity, maxY = -Infinity

    nodes.forEach(node => {
      minX = Math.min(minX, node.x - node.width / 2)
      maxX = Math.max(maxX, node.x + node.width / 2)
      minY = Math.min(minY, node.y - node.height / 2)
      maxY = Math.max(maxY, node.y + node.height / 2)
    })

    const centerX = (minX + maxX) / 2
    const centerY = (minY + maxY) / 2

    const offsetX = (options.centerX || 0) - centerX
    const offsetY = (options.centerY || 0) - centerY

    nodes.forEach(node => {
      node.x += offsetX
      node.y += offsetY
    })
  }

  applyLayout(mindMap, layoutType = 'tree', options = {}) {
    let result

    switch (layoutType) {
      case 'radial':
        result = this.layoutRadial(mindMap, options)
        break
      case 'organic':
        result = this.layoutOrganic(mindMap, options)
        break
      case 'tree':
      default:
        result = this.layout(mindMap, options)
        break
    }

    this.normalizePositions(mindMap, {
      centerX: options.centerX || 0,
      centerY: options.centerY || 0
    })

    return result
  }

  adjustNodeDimensions(node, text, ctx, options = {}) {
    const padding = options.padding || 24
    const minWidth = options.minWidth || 80
    const minHeight = options.minHeight || 40
    const maxWidth = options.maxWidth || 300

    if (!ctx) {
      return {
        width: Math.max(minWidth, Math.min(maxWidth, text.length * 8 + padding)),
        height: minHeight
      }
    }

    const fontSize = node.style?.fontSize || 14
    const fontWeight = node.style?.fontWeight || 'normal'
    
    ctx.font = `${fontWeight} ${fontSize}px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`

    const metrics = ctx.measureText(text)
    let textWidth = metrics.width

    if (textWidth > maxWidth - padding) {
      const charsPerLine = Math.floor((maxWidth - padding) / (metrics.width / text.length))
      const lines = Math.ceil(text.length / charsPerLine)
      
      return {
        width: maxWidth,
        height: Math.max(minHeight, lines * (fontSize + 6) + padding - 6)
      }
    }

    return {
      width: Math.max(minWidth, textWidth + padding),
      height: Math.max(minHeight, fontSize + padding)
    }
  }
}

export default LayoutEngine
