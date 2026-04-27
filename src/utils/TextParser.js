import { v4 as uuidv4 } from 'uuid'

export class TextParser {
  constructor(options = {}) {
    this.options = {
      indentSize: options.indentSize || 4,
      customSymbols: options.customSymbols || ['->', '=>', '→'],
      parseMarkdown: options.parseMarkdown !== false,
      parseIndent: options.parseIndent !== false,
      parseCustom: options.parseCustom !== false,
      parseNumbered: options.parseNumbered !== false
    }
  }

  parse(text, options = {}) {
    if (!text || typeof text !== 'string') {
      return this.createEmptyStructure()
    }

    const parserOptions = { ...this.options, ...options }
    const lines = this.preprocessText(text)
    
    let structure = null

    if (parserOptions.parseMarkdown) {
      structure = this.parseMarkdownFormat(lines, parserOptions)
      if (structure && structure.children.length > 0) {
        return this.normalizeStructure(structure)
      }
    }

    if (parserOptions.parseCustom) {
      structure = this.parseCustomSymbols(lines, parserOptions)
      if (structure && structure.children.length > 0) {
        return this.normalizeStructure(structure)
      }
    }

    if (parserOptions.parseIndent) {
      structure = this.parseIndentFormat(lines, parserOptions)
      if (structure && structure.children.length > 0) {
        return this.normalizeStructure(structure)
      }
    }

    if (parserOptions.parseNumbered) {
      structure = this.parseNumberedFormat(lines, parserOptions)
      if (structure && structure.children.length > 0) {
        return this.normalizeStructure(structure)
      }
    }

    return this.parseSimpleText(lines)
  }

  preprocessText(text) {
    return text
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map(line => line.replace(/\t/g, '    '))
  }

  createEmptyStructure() {
    return {
      id: uuidv4(),
      text: '中心主题',
      children: [],
      level: 0,
      isRoot: true
    }
  }

  parseSimpleText(lines) {
    const root = this.createEmptyStructure()
    
    lines.forEach((line, index) => {
      const trimmed = line.trim()
      if (trimmed) {
        root.children.push({
          id: uuidv4(),
          text: trimmed,
          children: [],
          level: 1,
          lineNumber: index
        })
      }
    })

    return root
  }

  parseMarkdownFormat(lines, options) {
    const root = this.createEmptyStructure()
    const stack = [{ node: root, level: 0 }]
    
    lines.forEach((line, index) => {
      const trimmed = line.trim()
      if (!trimmed) return

      const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/)
      if (headingMatch) {
        const level = headingMatch[1].length
        const text = headingMatch[2].trim()
        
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

      const listMatch = trimmed.match(/^([*+\-]|\d+[.)])\s+(.+)$/)
      if (listMatch) {
        const indent = line.match(/^\s*/)[0].length
        const indentLevel = Math.floor(indent / options.indentSize) + 1
        const text = listMatch[2].trim()
        
        while (stack.length > 1 && stack[stack.length - 1].level >= indentLevel) {
          stack.pop()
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
    })

    return root
  }

  parseIndentFormat(lines, options) {
    const root = this.createEmptyStructure()
    const stack = [{ node: root, level: 0, indent: -1 }]
    
    lines.forEach((line, index) => {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) return

      const indent = line.match(/^\s*/)[0].length
      const indentLevel = Math.floor(indent / options.indentSize) + 1

      while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
        stack.pop()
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

  parseCustomSymbols(lines, options) {
    const root = this.createEmptyStructure()
    const symbolMap = new Map()

    options.customSymbols.forEach(symbol => {
      const regex = new RegExp(this.escapeRegex(symbol), 'g')
      symbolMap.set(symbol, regex)
    })

    lines.forEach((line, index) => {
      const trimmed = line.trim()
      if (!trimmed) return

      let maxSymbolCount = 0
      let bestSymbol = null

      for (const [symbol, regex] of symbolMap) {
        let count = 0
        const lineCopy = line
        let match
        const localRegex = new RegExp(this.escapeRegex(symbol), 'g')
        while ((match = localRegex.exec(lineCopy)) !== null) {
          count++
        }
        if (count > maxSymbolCount) {
          maxSymbolCount = count
          bestSymbol = symbol
        }
      }

      if (maxSymbolCount > 0 && bestSymbol) {
        const parts = trimmed.split(new RegExp(this.escapeRegex(bestSymbol)))
          .map(p => p.trim())
          .filter(p => p)

        if (parts.length > 0) {
          let currentParent = root
          
          parts.forEach((text, partIndex) => {
            const level = partIndex + 1
            let existingChild = currentParent.children.find(c => c.text === text)
            
            if (!existingChild) {
              existingChild = {
                id: uuidv4(),
                text,
                children: [],
                level,
                lineNumber: index
              }
              currentParent.children.push(existingChild)
            }
            
            currentParent = existingChild
          })
        }
      }
    })

    return root
  }

  parseNumberedFormat(lines, options) {
    const root = this.createEmptyStructure()
    const levelMap = new Map()

    lines.forEach((line, index) => {
      const trimmed = line.trim()
      if (!trimmed) return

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
            break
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
      }
    })

    return root
  }

  normalizeStructure(root) {
    if (root.children.length === 0) {
      return this.createEmptyStructure()
    }

    if (root.children.length === 1 && !root.isRoot) {
      const onlyChild = root.children[0]
      if (onlyChild.level === 1) {
        root.text = onlyChild.text
        root.children = onlyChild.children
        return this.normalizeStructure(root)
      }
    }

    const assignIds = (node) => {
      if (!node.id) {
        node.id = uuidv4()
      }
      node.children.forEach(child => assignIds(child))
    }

    assignIds(root)
    return root
  }

  escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }

  structureToText(structure, options = {}) {
    const format = options.format || 'markdown'
    const lines = []

    const traverse = (node, level = 0) => {
      if (level > 0) {
        switch (format) {
          case 'markdown':
            if (level <= 6) {
              lines.push('#'.repeat(level) + ' ' + node.text)
            } else {
              lines.push('  '.repeat(level - 1) + '- ' + node.text)
            }
            break
          case 'indent':
            lines.push('    '.repeat(level - 1) + node.text)
            break
          case 'numbered':
            lines.push(
              Array(level).fill(1).join('.') + '. ' + node.text
            )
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

    if (structure.isRoot && structure.text !== '中心主题') {
      lines.push(structure.text)
    }
    structure.children.forEach(child => traverse(child, 1))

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
