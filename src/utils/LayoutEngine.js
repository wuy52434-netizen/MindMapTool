export class LayoutEngine {
  constructor(options = {}) {
    this.options = {
      horizontalSpacing: options.horizontalSpacing || 60,
      verticalSpacing: options.verticalSpacing || 20,
      nodeWidth: options.nodeWidth || 120,
      nodeHeight: options.nodeHeight || 40,
      centerRoot: options.centerRoot !== false
    }
  }

  layout(mindMap, options = {}) {
    const layoutOptions = { ...this.options, ...options }
    const root = mindMap.getRootNode()
    
    if (!root) return { root: null, positions: new Map() }

    const positions = new Map()
    const subTreeHeights = new Map()

    this.calculateSubtreeHeights(root, mindMap, subTreeHeights, layoutOptions)

    if (layoutOptions.centerRoot) {
      root.x = 0
      root.y = 0
      positions.set(root.id, { x: 0, y: 0 })
    }

    this.layoutChildren(root, mindMap, positions, subTreeHeights, layoutOptions)

    return {
      root,
      positions,
      subTreeHeights
    }
  }

  calculateSubtreeHeights(node, mindMap, subTreeHeights, options) {
    const children = mindMap.getChildrenNodes(node.id)
    
    if (children.length === 0) {
      subTreeHeights.set(node.id, options.nodeHeight)
      return options.nodeHeight
    }

    let totalHeight = 0
    children.forEach(child => {
      totalHeight += this.calculateSubtreeHeights(child, mindMap, subTreeHeights, options)
    })
    totalHeight += (children.length - 1) * options.verticalSpacing

    const nodeHeight = Math.max(options.nodeHeight, totalHeight)
    subTreeHeights.set(node.id, nodeHeight)
    return nodeHeight
  }

  layoutChildren(parent, mindMap, positions, subTreeHeights, options) {
    const children = mindMap.getChildrenNodes(parent.id)
    
    if (children.length === 0) return

    const totalHeight = subTreeHeights.get(parent.id)
    let currentY = positions.get(parent.id).y - totalHeight / 2 + options.nodeHeight / 2

    children.forEach(child => {
      const childHeight = subTreeHeights.get(child.id)
      
      const childX = positions.get(parent.id).x + options.nodeWidth + options.horizontalSpacing
      const childY = currentY + childHeight / 2 - options.nodeHeight / 2

      child.x = childX
      child.y = childY
      positions.set(child.id, { x: childX, y: childY })

      this.layoutChildren(child, mindMap, positions, subTreeHeights, options)

      currentY += childHeight + options.verticalSpacing
    })
  }

  layoutRadial(mindMap, options = {}) {
    const layoutOptions = { ...this.options, ...options }
    const root = mindMap.getRootNode()
    
    if (!root) return { root: null, positions: new Map() }

    const positions = new Map()
    const centerX = options.centerX || 0
    const centerY = options.centerY || 0
    const initialRadius = options.initialRadius || 100
    const radiusIncrement = options.radiusIncrement || 150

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

    return { root, positions, levels }
  }

  layoutOrganic(mindMap, options = {}) {
    const iterations = options.iterations || 50
    const repulsion = options.repulsion || 5000
    const attraction = options.attraction || 0.01
    const damping = options.damping || 0.9

    const nodes = mindMap.getAllNodes()
    const velocities = new Map()

    nodes.forEach(node => {
      velocities.set(node.id, { vx: 0, vy: 0 })
    })

    for (let i = 0; i < iterations; i++) {
      nodes.forEach((nodeA, indexA) => {
        nodes.forEach((nodeB, indexB) => {
          if (indexA === indexB) return

          const dx = nodeA.x - nodeB.x
          const dy = nodeA.y - nodeB.y
          const distance = Math.sqrt(dx * dx + dy * dy) || 1

          if (distance < 200) {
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

        const force = (distance - 100) * attraction
        const velA = velocities.get(nodeA.id)
        const velB = velocities.get(nodeB.id)

        velA.vx += (dx / distance) * force
        velA.vy += (dy / distance) * force
        velB.vx -= (dx / distance) * force
        velB.vy -= (dy / distance) * force
      })

      nodes.forEach(node => {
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
      minX = Math.min(minX, node.x)
      maxX = Math.max(maxX, node.x)
      minY = Math.min(minY, node.y)
      maxY = Math.max(maxY, node.y)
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
}

export default LayoutEngine
