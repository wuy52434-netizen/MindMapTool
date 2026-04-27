import Fuse from 'fuse.js'

export class SearchEngine {
  constructor(options = {}) {
    this.options = {
      includeScore: true,
      includeMatches: true,
      threshold: options.threshold || 0.3,
      location: 0,
      distance: options.distance || 100,
      maxPatternLength: 32,
      minMatchCharLength: 1,
      keys: [
        { name: 'text', weight: 0.8 },
        { name: 'notes', weight: 0.5 },
        { name: 'tags', weight: 0.6 }
      ]
    }
  }

  search(nodes, query, options = {}) {
    if (!query || query.trim() === '') {
      return []
    }

    const searchOptions = { ...this.options, ...options }
    
    const searchData = nodes.map(node => ({
      id: node.id,
      text: node.text || '',
      notes: node.data?.notes || '',
      tags: node.data?.tags || [],
      level: node.level,
      parentId: node.parentId
    }))

    const fuse = new Fuse(searchData, searchOptions)
    const results = fuse.search(query.trim())

    return results.map(result => ({
      ...result.item,
      score: result.score,
      matches: result.matches,
      node: nodes.find(n => n.id === result.item.id)
    })).filter(r => r.node)
  }

  highlightText(text, matches) {
    if (!matches || matches.length === 0) {
      return text
    }

    let result = text
    const highlightRanges = []

    matches.forEach(match => {
      if (match.key === 'text' && match.indices) {
        match.indices.forEach(([start, end]) => {
          highlightRanges.push({ start, end })
        })
      }
    })

    highlightRanges.sort((a, b) => a.start - b.start)

    let finalHtml = ''
    let lastIndex = 0

    highlightRanges.forEach(({ start, end }) => {
      if (start > lastIndex) {
        finalHtml += this.escapeHtml(result.substring(lastIndex, start))
      }
      finalHtml += `<mark>${this.escapeHtml(result.substring(start, end + 1))}</mark>`
      lastIndex = end + 1
    })

    if (lastIndex < result.length) {
      finalHtml += this.escapeHtml(result.substring(lastIndex))
    }

    return finalHtml
  }

  escapeHtml(text) {
    const div = document.createElement('div')
    div.textContent = text
    return div.innerHTML
  }

  findRelatedNodes(nodes, targetId, options = {}) {
    const target = nodes.find(n => n.id === targetId)
    if (!target) return []

    const maxDepth = options.maxDepth || 3
    const related = []

    const getParent = (nodeId) => {
      return nodes.find(n => n.id === nodeId)?.parentId
    }

    const getChildren = (nodeId) => {
      return nodes.filter(n => n.parentId === nodeId)
    }

    const getSiblings = (nodeId) => {
      const parentId = nodes.find(n => n.id === nodeId)?.parentId
      if (!parentId) return []
      return nodes.filter(n => n.parentId === parentId && n.id !== nodeId)
    }

    let currentId = targetId
    for (let i = 0; i < maxDepth; i++) {
      const parentId = getParent(currentId)
      if (!parentId) break
      const parent = nodes.find(n => n.id === parentId)
      if (parent) {
        related.push({
          node: parent,
          relation: 'ancestor',
          depth: i + 1
        })
      }
      currentId = parentId
    }

    const addChildren = (nodeId, depth) => {
      if (depth > maxDepth) return
      const children = getChildren(nodeId)
      children.forEach(child => {
        related.push({
          node: child,
          relation: 'descendant',
          depth
        })
        addChildren(child.id, depth + 1)
      })
    }
    addChildren(targetId, 1)

    getSiblings(targetId).forEach(sibling => {
      related.push({
        node: sibling,
        relation: 'sibling',
        depth: 1
      })
    })

    return related
  }
}

export default SearchEngine
