import { v4 as uuidv4 } from 'uuid'

export class MindMapNode {
  constructor(options = {}) {
    this.id = options.id || uuidv4()
    this.text = options.text || ''
    this.x = options.x || 0
    this.y = options.y || 0
    this.width = options.width || 120
    this.height = options.height || 40
    this.parentId = options.parentId || null
    this.children = options.children || []
    this.isRoot = options.isRoot || false
    this.style = {
      backgroundColor: options.style?.backgroundColor || '#ffffff',
      textColor: options.style?.textColor || '#333333',
      borderColor: options.style?.borderColor || '#4a90d9',
      fontSize: options.style?.fontSize || 14,
      fontWeight: options.style?.fontWeight || 'normal',
      borderRadius: options.style?.borderRadius || 8,
      padding: options.style?.padding || 12,
      shape: options.style?.shape || 'rounded'
    }
    this.data = options.data || {}
    this.createdAt = options.createdAt || Date.now()
    this.updatedAt = options.updatedAt || Date.now()
  }

  update(options) {
    Object.assign(this, options, { updatedAt: Date.now() })
    return this
  }

  toJSON() {
    return {
      id: this.id,
      text: this.text,
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
      parentId: this.parentId,
      children: [...this.children],
      isRoot: this.isRoot,
      style: { ...this.style },
      data: { ...this.data },
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    }
  }

  static fromJSON(json) {
    return new MindMapNode(json)
  }
}

export class MindMapConnection {
  constructor(options = {}) {
    this.id = options.id || uuidv4()
    this.fromId = options.fromId
    this.toId = options.toId
    this.style = {
      color: options.style?.color || '#4a90d9',
      width: options.style?.width || 2,
      style: options.style?.style || 'solid',
      lineCap: options.style?.lineCap || 'round'
    }
  }

  update(options) {
    Object.assign(this, options)
    return this
  }

  toJSON() {
    return {
      id: this.id,
      fromId: this.fromId,
      toId: this.toId,
      style: { ...this.style }
    }
  }

  static fromJSON(json) {
    return new MindMapConnection(json)
  }
}

export class MindMap {
  constructor(options = {}) {
    this.id = options.id || uuidv4()
    this.title = options.title || 'Untitled'
    this.nodes = new Map()
    this.connections = new Map()
    this.rootId = null
    this.canvasData = {
      zoom: options.canvasData?.zoom || 1,
      panX: options.canvasData?.panX || 0,
      panY: options.canvasData?.panY || 0,
      backgroundColor: options.canvasData?.backgroundColor || '#f5f7fa'
    }
    this.styleSettings = {
      defaultNodeStyle: options.styleSettings?.defaultNodeStyle || {},
      defaultConnectionStyle: options.styleSettings?.defaultConnectionStyle || {},
      theme: options.styleSettings?.theme || 'light'
    }
    this.filePath = options.filePath || null
    this.createdAt = options.createdAt || Date.now()
    this.updatedAt = options.updatedAt || Date.now()

    if (options.nodes) {
      options.nodes.forEach(node => {
        this.nodes.set(node.id, MindMapNode.fromJSON(node))
      })
    }

    if (options.connections) {
      options.connections.forEach(conn => {
        this.connections.set(conn.id, MindMapConnection.fromJSON(conn))
      })
    }

    if (options.rootId) {
      this.rootId = options.rootId
    }

    if (!this.rootId && this.nodes.size === 0) {
      this.initializeRoot()
    }
  }

  initializeRoot() {
    const root = new MindMapNode({
      text: '中心主题',
      x: 0,
      y: 0,
      isRoot: true,
      width: 160,
      height: 60,
      style: {
        backgroundColor: '#4a90d9',
        textColor: '#ffffff',
        fontSize: 16,
        fontWeight: 'bold'
      }
    })
    this.nodes.set(root.id, root)
    this.rootId = root.id
    return root
  }

  getRootNode() {
    return this.nodes.get(this.rootId)
  }

  getNode(id) {
    return this.nodes.get(id)
  }

  getConnection(id) {
    return this.connections.get(id)
  }

  getChildrenNodes(parentId) {
    const parent = this.getNode(parentId)
    if (!parent) return []
    return parent.children.map(id => this.getNode(id)).filter(Boolean)
  }

  addNode(parentId, options = {}) {
    const parent = this.getNode(parentId)
    if (!parent) return null

    const node = new MindMapNode({
      ...options,
      parentId: parentId
    })

    this.nodes.set(node.id, node)
    parent.children.push(node.id)

    const connection = new MindMapConnection({
      fromId: parentId,
      toId: node.id
    })
    this.connections.set(connection.id, connection)

    this.updatedAt = Date.now()
    return { node, connection }
  }

  deleteNode(nodeId) {
    const node = this.getNode(nodeId)
    if (!node) return false

    const parent = this.getNode(node.parentId)
    if (parent) {
      parent.children = parent.children.filter(id => id !== nodeId)
    }

    const connectionsToRemove = []
    this.connections.forEach((conn, id) => {
      if (conn.fromId === nodeId || conn.toId === nodeId) {
        connectionsToRemove.push(id)
      }
    })
    connectionsToRemove.forEach(id => this.connections.delete(id))

    const deleteSubtree = (nId) => {
      const n = this.getNode(nId)
      if (n) {
        n.children.forEach(childId => deleteSubtree(childId))
        this.nodes.delete(nId)
      }
    }
    node.children.forEach(childId => deleteSubtree(childId))

    this.updatedAt = Date.now()
    return true
  }

  updateNode(nodeId, updates) {
    const node = this.getNode(nodeId)
    if (!node) return false

    node.update(updates)
    this.updatedAt = Date.now()
    return true
  }

  moveNode(nodeId, newParentId, index = -1) {
    const node = this.getNode(nodeId)
    const oldParent = this.getNode(node?.parentId)
    const newParent = this.getNode(newParentId)

    if (!node || !newParent) return false
    if (nodeId === newParentId) return false

    let ancestor = newParent
    while (ancestor) {
      if (ancestor.id === nodeId) return false
      ancestor = this.getNode(ancestor.parentId)
    }

    if (oldParent) {
      oldParent.children = oldParent.children.filter(id => id !== nodeId)
    }

    this.connections.forEach((conn, id) => {
      if (conn.fromId === oldParent?.id && conn.toId === nodeId) {
        this.connections.delete(id)
      }
    })

    if (index >= 0) {
      newParent.children.splice(index, 0, nodeId)
    } else {
      newParent.children.push(nodeId)
    }

    node.parentId = newParentId

    const connection = new MindMapConnection({
      fromId: newParentId,
      toId: nodeId
    })
    this.connections.set(connection.id, connection)

    this.updatedAt = Date.now()
    return true
  }

  updateConnection(connId, updates) {
    const conn = this.getConnection(connId)
    if (!conn) return false

    conn.update(updates)
    this.updatedAt = Date.now()
    return true
  }

  getAllNodes() {
    return Array.from(this.nodes.values())
  }

  getAllConnections() {
    return Array.from(this.connections.values())
  }

  toJSON() {
    return {
      id: this.id,
      title: this.title,
      rootId: this.rootId,
      nodes: this.getAllNodes().map(n => n.toJSON()),
      connections: this.getAllConnections().map(c => c.toJSON()),
      canvasData: { ...this.canvasData },
      styleSettings: { ...this.styleSettings },
      filePath: this.filePath,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    }
  }

  toJSONString() {
    return JSON.stringify(this.toJSON(), null, 2)
  }

  static fromJSON(json) {
    if (typeof json === 'string') {
      json = JSON.parse(json)
    }
    return new MindMap(json)
  }

  clone() {
    return MindMap.fromJSON(this.toJSON())
  }
}
