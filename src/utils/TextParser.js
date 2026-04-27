import { v4 as uuidv4 } from 'uuid'

export class TextParser {
  constructor(options = {}) {
    this.options = {
      indentSize: options.indentSize || 4,
      customSymbols: options.customSymbols || ['->', '=>', '→', '-->', '==>'],
      listMarkers: options.listMarkers || ['*', '-', '+', '•', '◦', '▸'],
      detectMixedFormat: options.detectMixedFormat !== false
    }
  }

  parse(text, options = {}) {
    if (!text || typeof text !== 'string' || !text.trim()) {
      return this.createEmptyStructure()
    }

    const parserOptions = { ...this.options, ...options }
    const lines = this.preprocessText(text)
    const formatAnalysis = this.analyzeFormat(lines)

    let structure = null

    if (formatAnalysis.isMarkdownHierarchy) {
      structure = this.parseSmartMarkdown(lines, parserOptions)
    } else if (formatAnalysis.isIndentHierarchy) {
      structure = this.parseSmartIndent(lines, parserOptions)
    } else if (formatAnalysis.hasCustomSymbols) {
      structure = this.parseSmartCustomSymbols(lines, parserOptions)
    } else if (formatAnalysis.hasNumberedHierarchy) {
      structure = this.parseSmartNumbered(lines, parserOptions)
    } else {
      structure = this.parseSimpleStructure(lines, parserOptions)
    }

    return this.normalizeAndValidateStructure(structure)
  }

  preprocessText(text) {
    return text
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map(line => line.replace(/\t/g, '    '))
      .map(line => line.trimEnd())
  }

  analyzeFormat(lines) {
    let hasHeadings = false
    let hasLists = false
    let hasCustomSymbols = false
    let hasNumberedHierarchy = false
    let hasIndentHierarchy = false
    let headingCount = 0
    let maxHeadingLevel = 0

    const listMarkerRegex = new RegExp(
      `^\\s*[${this.escapeRegexChars(this.options.listMarkers.join(''))}]\\s+.`
    )
    
    const numberedRegex = /^\s*\d+[.)]\s+./

    lines.forEach(line => {
      const trimmed = line.trim()
      if (!trimmed) return

      const headingMatch = trimmed.match(/^(#{1,6})\s+./)
      if (headingMatch) {
        hasHeadings = true
        headingCount++
        maxHeadingLevel = Math.max(maxHeadingLevel, headingMatch[1].length)
      }

      if (listMarkerRegex.test(line)) {
        hasLists = true
        const indent = line.match(/^\s*/)[0].length
        if (indent > 0) {
          hasIndentHierarchy = true
        }
      }

      if (numberedRegex.test(line)) {
        hasNumberedHierarchy = true
        const indent = line.match(/^\s*/)[0].length
        if (indent > 0) {
          hasIndentHierarchy = true
        }
      }

      for (const symbol of this.options.customSymbols) {
        if (trimmed.includes(symbol)) {
          hasCustomSymbols = true
          break
        }
      }

      const indent = line.match(/^\s*/)[0].length
      if (indent > 0 && !hasLists && !hasNumberedHierarchy) {
        hasIndentHierarchy = true
      }
    })

    return {
      isMarkdownHierarchy: hasHeadings && (headingCount > 1 || maxHeadingLevel > 1),
      isIndentHierarchy: hasIndentHierarchy || hasLists,
      hasCustomSymbols,
      hasNumberedHierarchy,
      hasHeadings,
      hasLists,
      headingCount,
      maxHeadingLevel
    }
  }

  createEmptyStructure() {
    return {
      id: uuidv4(),
      text: '中心主题',
      children: [],
      level: 0,
      isRoot: true,
      lineNumber: -1
    }
  }

  parseSmartMarkdown(lines, options) {
    const root = this.createEmptyStructure()
    const stack = [{ node: root, level: 0 }]
    let firstHeadingFound = false
    let rootTextFromFirstHeading = null

    lines.forEach((line, index) => {
      const trimmed = line.trim()
      if (!trimmed) return

      const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/)
      if (headingMatch) {
        const level = headingMatch[1].length
        const text = headingMatch[2].trim()

        if (!firstHeadingFound && level === 1) {
          firstHeadingFound = true
          rootTextFromFirstHeading = text
          root.text = text
          stack[0].level = 1
          return
        }

        while (stack.length > 1 && stack[stack.length - 1].level >= level) {
          stack.pop()
        }

        const node = {
          id: uuidv4(),
          text,
          children: [],
          level,
          lineNumber: index
        }

        stack[stack.length - 1].node.children.push(node)
        stack.push({ node, level })
        return
      }

      const listMatch = this.matchListItem(line)
      if (listMatch) {
        const { marker, text, indent } = listMatch
        const indentLevel = Math.floor(indent / options.indentSize) + 1

        while (stack.length > 1 && stack[stack.length - 1].level > indentLevel) {
          stack.pop()
        }

        if (stack.length === 1 && indentLevel > 1) {
          while (stack.length < indentLevel) {
            const dummyNode = {
              id: uuidv4(),
              text: '',
              children: [],
              level: stack.length,
              lineNumber: -1
            }
            stack[stack.length - 1].node.children.push(dummyNode)
            stack.push({ node: dummyNode, level: stack.length })
          }
        }

        const node = {
          id: uuidv4(),
          text,
          children: [],
          level: indentLevel,
          lineNumber: index
        }

        stack[stack.length - 1].node.children.push(node)
        stack.push({ node, level: indentLevel })
        return
      }

      if (stack.length > 1) {
        const lastNode = stack[stack.length - 1].node
        if (lastNode.text) {
          lastNode.text += ' ' + trimmed
        }
      }
    })

    return root
  }

  parseSmartIndent(lines, options) {
    const root = this.createEmptyStructure()
    const stack = [{ node: root, level: 0, indent: -1 }]
    let firstNonEmpty = true

    lines.forEach((line, index) => {
      const trimmed = line.trim()
      if (!trimmed) return

      const indent = line.match(/^\s*/)[0].length
      const indentLevel = Math.floor(indent / options.indentSize) + 1

      if (firstNonEmpty && indent === 0) {
        firstNonEmpty = false
        root.text = trimmed
        stack[0].indent = 0
        stack[0].level = 1
        return
      }

      while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
        stack.pop()
      }

      if (stack.length === 1 && indent > 0) {
        while (stack.length < indentLevel) {
          const dummyNode = {
            id: uuidv4(),
            text: '',
            children: [],
            level: stack.length,
            lineNumber: -1
          }
          stack[stack.length - 1].node.children.push(dummyNode)
          stack.push({ node: dummyNode, level: stack.length, indent: indent - options.indentSize })
        }
      }

      const node = {
        id: uuidv4(),
        text: trimmed,
        children: [],
        level: indentLevel,
        lineNumber: index
      }

      stack[stack.length - 1].node.children.push(node)
      stack.push({ node, level: indentLevel, indent })
    })

    return root
  }

  parseSmartCustomSymbols(lines, options) {
    const root = this.createEmptyStructure()
    const symbolMap = new Map()

    options.customSymbols.forEach(symbol => {
      symbolMap.set(symbol, new RegExp(this.escapeRegex(symbol), 'g'))
    })

    let mostUsedSymbol = null
    let maxCount = 0

    lines.forEach(line => {
      const trimmed = line.trim()
      if (!trimmed) return

      for (const symbol of options.customSymbols) {
        const regex = new RegExp(this.escapeRegex(symbol), 'g')
        const matches = trimmed.match(regex)
        if (matches && matches.length > maxCount) {
          maxCount = matches.length
          mostUsedSymbol = symbol
        }
      }
    })

    if (!mostUsedSymbol) {
      return this.parseSimpleStructure(lines, options)
    }

    lines.forEach((line, index) => {
      const trimmed = line.trim()
      if (!trimmed) return

      const parts = trimmed.split(new RegExp(this.escapeRegex(mostUsedSymbol)))
        .map(p => p.trim())
        .filter(p => p)

      if (parts.length === 0) return

      let currentParent = root

      parts.forEach((text, partIndex) => {
        let existingChild = currentParent.children.find(c => c.text === text)

        if (!existingChild) {
          existingChild = {
            id: uuidv4(),
            text,
            children: [],
            level: partIndex + 1,
            lineNumber: index
          }
          currentParent.children.push(existingChild)
        }

        currentParent = existingChild
      })
    })

    return root
  }

  parseSmartNumbered(lines, options) {
    const root = this.createEmptyStructure()
    const levelMap = new Map()

    lines.forEach((line, index) => {
      const trimmed = line.trim()
      if (!trimmed) return

      const indent = line.match(/^\s*/)[0].length
      
      const numberMatch = trimmed.match(/^((?:\d+[.)])+)\s+(.+)$/)
      if (numberMatch) {
        const numbering = numberMatch[1]
        const text = numberMatch[2].trim()

        const levels = numbering.match(/\d+/g)
        const depth = levels.length

        let parentNode = root

        for (let i = 0; i < depth - 1; i++) {
          const key = levels.slice(0, i + 1).join('.')
          if (levelMap.has(key)) {
            parentNode = levelMap.get(key)
          } else {
            const missingNode = {
              id: uuidv4(),
              text: `未命名 ${i + 1}`,
              children: [],
              level: i + 1,
              lineNumber: -1
            }
            parentNode.children.push(missingNode)
            levelMap.set(key, missingNode)
            parentNode = missingNode
          }
        }

        const node = {
          id: uuidv4(),
          text,
          children: [],
          level: depth,
          lineNumber: index
        }

        parentNode.children.push(node)
        levelMap.set(levels.join('.'), node)
        return
      }

      const simpleNumberMatch = trimmed.match(/^(\d+)[.)]\s+(.+)$/)
      if (simpleNumberMatch) {
        const number = parseInt(simpleNumberMatch[1])
        const text = simpleNumberMatch[2].trim()
        const indentLevel = Math.floor(indent / options.indentSize) + 1

        const levelMapSimple = new Map()
        let parent = root
        
        for (let i = 1; i < indentLevel; i++) {
          if (levelMapSimple.has(i) && levelMapSimple.get(i).children.length > 0) {
            parent = levelMapSimple.get(i).children[levelMapSimple.get(i).children.length - 1]
          }
        }

        const node = {
          id: uuidv4(),
          text,
          children: [],
          level: indentLevel,
          lineNumber: index
        }

        parent.children.push(node)
        levelMapSimple.set(indentLevel, node)
      }
    })

    return root
  }

  parseSimpleStructure(lines, options) {
    const root = this.createEmptyStructure()
    const nonEmptyLines = lines.filter(l => l.trim())

    if (nonEmptyLines.length === 0) {
      return root
    }

    if (nonEmptyLines.length === 1) {
      root.text = nonEmptyLines[0].trim()
      return root
    }

    root.text = nonEmptyLines[0].trim()

    for (let i = 1; i < nonEmptyLines.length; i++) {
      const line = nonEmptyLines[i]
      const trimmed = line.trim()
      if (!trimmed) continue

      const indent = line.match(/^\s*/)[0].length
      const indentLevel = Math.floor(indent / options.indentSize) + 1

      const stack = [root]
      let parent = root

      if (indentLevel > 1) {
        for (let j = i - 1; j >= 0; j--) {
          const prevLine = nonEmptyLines[j]
          const prevIndent = prevLine.match(/^\s*/)[0].length
          const prevLevel = Math.floor(prevIndent / options.indentSize) + 1
          
          if (prevLevel < indentLevel) {
            break
          }
        }
      }

      const node = {
        id: uuidv4(),
        text: trimmed,
        children: [],
        level: indentLevel,
        lineNumber: i
      }

      root.children.push(node)
    }

    return root
  }

  matchListItem(line) {
    const trimmed = line.trim()
    const indent = line.match(/^\s*/)[0].length

    for (const marker of this.options.listMarkers) {
      const escapedMarker = this.escapeRegex(marker)
      const regex = new RegExp(`^\\s*${escapedMarker}\\s+(.+)$`)
      const match = trimmed.match(regex)
      
      if (match) {
        return {
          marker,
          text: match[1].trim(),
          indent
        }
      }
    }

    const numberedMatch = trimmed.match(/^(\d+)[.)]\s+(.+)$/)
    if (numberedMatch) {
      return {
        marker: numberedMatch[1],
        text: numberedMatch[2].trim(),
        indent
      }
    }

    return null
  }

  normalizeAndValidateStructure(root) {
    this.removeEmptyNodes(root)
    this.rebalanceLevels(root)
    this.assignConsistentIds(root)
    
    if (root.children.length === 0 && root.text === '中心主题') {
      return this.createEmptyStructure()
    }

    return root
  }

  removeEmptyNodes(node) {
    node.children = node.children.filter(child => {
      if (!child.text || child.text.trim() === '') {
        child.children.forEach(grandChild => {
          grandChild.level = child.level
          grandChild.parentId = node.id
          node.children.push(grandChild)
        })
        return false
      }
      this.removeEmptyNodes(child)
      return true
    })
  }

  rebalanceLevels(root) {
    let minLevel = Infinity
    let maxLevel = 0

    const findLevels = (node) => {
      if (!node.isRoot) {
        minLevel = Math.min(minLevel, node.level)
        maxLevel = Math.max(maxLevel, node.level)
      }
      node.children.forEach(child => findLevels(child))
    }

    findLevels(root)

    if (minLevel > 1 && minLevel !== Infinity) {
      const offset = minLevel - 1
      const rebalance = (node) => {
        if (!node.isRoot) {
          node.level = node.level - offset
        }
        node.children.forEach(child => rebalance(child))
      }
      rebalance(root)
    }
  }

  assignConsistentIds(root) {
    const assign = (node) => {
      if (!node.id) {
        node.id = uuidv4()
      }
      node.children.forEach((child, index) => {
        child.parentId = node.id
        child.siblingIndex = index
        assign(child)
      })
    }
    assign(root)
  }

  escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }

  escapeRegexChars(string) {
    return string.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')
  }

  structureToText(structure, options = {}) {
    const format = options.format || 'markdown'
    const lines = []

    const traverse = (node, level = 0) => {
      if (level > 0 && node.text) {
        switch (format) {
          case 'markdown':
            if (level <= 6) {
              lines.push('#'.repeat(level) + ' ' + node.text)
            } else {
              lines.push('  '.repeat(level - 6) + '- ' + node.text)
            }
            break
          case 'indent':
            lines.push('    '.repeat(level - 1) + node.text)
            break
          case 'numbered':
            lines.push(Array(level).fill(1).join('.') + '. ' + node.text)
            break
          case 'custom':
            const symbol = options.symbol || '->'
            const path = []
            let current = node
            while (current && !current.isRoot) {
              path.unshift(current.text)
              current = this.findParent(structure, current.id)
            }
            lines.push(path.join(' ' + symbol + ' '))
            break
        }
      }
      node.children.forEach(child => traverse(child, level + 1))
    }

    if (structure.isRoot && structure.text && structure.text !== '中心主题') {
      if (format === 'markdown') {
        lines.push('# ' + structure.text)
      } else {
        lines.push(structure.text)
      }
    }
    
    structure.children.forEach(child => traverse(child, structure.isRoot && structure.text !== '中心主题' ? 2 : 1))

    return lines.join('\n')
  }

  findParent(root, nodeId) {
    let result = null
    const traverse = (node) => {
      if (result) return
      for (const child of node.children) {
        if (child.id === nodeId) {
          result = node
          return
        }
        traverse(child)
      }
    }
    traverse(root)
    return result
  }
}

export default TextParser
