import { MindMap, MindMapNode, MindMapConnection } from '../models/MindMap'
import TextParser from './TextParser'

export class ImportExport {
  constructor() {
    this.parser = new TextParser()
  }

  async importFromFile(filePath, fileType) {
    if (!window.electronAPI) {
      throw new Error('Electron API 不可用')
    }

    const result = await window.electronAPI.readFile(filePath)
    if (!result.success) {
      throw new Error(result.error || '读取文件失败')
    }

    switch (fileType) {
      case 'mmap':
      case 'json':
        return this.importFromJSON(result.data)
      case 'xml':
        return this.importFromXML(result.data)
      case 'md':
      case 'markdown':
        return this.importFromMarkdown(result.data)
      case 'txt':
      case 'text':
        return this.importFromText(result.data)
      default:
        return this.autoDetectAndImport(result.data, filePath)
    }
  }

  autoDetectAndImport(content, filePath) {
    const ext = filePath?.split('.').pop()?.toLowerCase()
    
    try {
      const json = JSON.parse(content)
      if (json.nodes || json.rootId) {
        return this.importFromJSON(content)
      }
    } catch (e) {}

    if (ext === 'xml' || content.trim().startsWith('<?xml') || content.trim().startsWith('<')) {
      try {
        return this.importFromXML(content)
      } catch (e) {}
    }

    if (ext === 'md' || content.includes('# ') || content.includes('* ') || content.includes('- ')) {
      return this.importFromMarkdown(content)
    }

    return this.importFromText(content)
  }

  importFromJSON(jsonString) {
    try {
      const json = typeof jsonString === 'string' ? JSON.parse(jsonString) : jsonString
      return MindMap.fromJSON(json)
    } catch (error) {
      throw new Error(`解析 JSON 失败: ${error.message}`)
    }
  }

  importFromXML(xmlString) {
    try {
      const parser = new DOMParser()
      const doc = parser.parseFromString(xmlString, 'text/xml')
      
      const parseError = doc.querySelector('parsererror')
      if (parseError) {
        throw new Error('XML 解析错误')
      }

      const mindMap = new MindMap()
      const rootElement = doc.querySelector('mindmap, root, map')
      
      if (!rootElement) {
        throw new Error('未找到思维导图根元素')
      }

      const title = rootElement.getAttribute('title') || 
                   rootElement.querySelector('title')?.textContent || 
                   'Imported MindMap'
      mindMap.title = title

      const rootNodeElement = rootElement.querySelector('node:first-child') || 
                              rootElement.querySelector('root > node') ||
                              rootElement

      const parseNode = (element, parentId = null) => {
        const text = element.getAttribute('text') || 
                     element.getAttribute('TEXT') ||
                     element.textContent?.trim() ||
                     'Node'
        
        const x = parseFloat(element.getAttribute('x') || element.getAttribute('X') || '0')
        const y = parseFloat(element.getAttribute('y') || element.getAttribute('Y') || '0')

        const node = new MindMapNode({
          text,
          x,
          y,
          parentId
        })

        mindMap.nodes.set(node.id, node)

        if (parentId) {
          const parent = mindMap.getNode(parentId)
          if (parent) {
            parent.children.push(node.id)
          }
        }

        const childElements = element.querySelectorAll(':scope > node')
        childElements.forEach(childElement => {
          parseNode(childElement, node.id)
        })

        return node
      }

      const rootNode = parseNode(rootNodeElement)
      mindMap.rootId = rootNode.id
      rootNode.isRoot = true

      return mindMap
    } catch (error) {
      throw new Error(`解析 XML 失败: ${error.message}`)
    }
  }

  importFromMarkdown(markdownText) {
    const structure = this.parser.parse(markdownText, {
      parseMarkdown: true,
      parseIndent: true
    })

    return this.structureToMindMap(structure)
  }

  importFromText(text) {
    const structure = this.parser.parse(text, {
      parseMarkdown: true,
      parseIndent: true,
      parseCustom: true,
      parseNumbered: true
    })

    return this.structureToMindMap(structure)
  }

  structureToMindMap(structure) {
    const mindMap = new MindMap()
    const nodeMap = new Map()

    const convertNode = (structNode, parentId = null, isRoot = false) => {
      const node = new MindMapNode({
        text: structNode.text,
        x: structNode.x || 0,
        y: structNode.y || 0,
        parentId,
        isRoot
      })

      mindMap.nodes.set(node.id, node)
      nodeMap.set(structNode.id, node.id)

      if (parentId) {
        const parent = mindMap.getNode(parentId)
        if (parent) {
          parent.children.push(node.id)
        }
        
        const connection = new MindMapConnection({
          fromId: parentId,
          toId: node.id
        })
        mindMap.connections.set(connection.id, connection)
      }

      structNode.children.forEach(childStruct => {
        convertNode(childStruct, node.id)
      })

      return node
    }

    const rootNode = convertNode(structure, null, true)
    mindMap.rootId = rootNode.id

    return mindMap
  }

  async exportToFile(mindMap, filePath, format) {
    if (!window.electronAPI) {
      throw new Error('Electron API 不可用')
    }

    let content = ''
    let isBinary = false

    switch (format) {
      case 'json':
      case 'mmap':
        content = mindMap.toJSONString()
        break
      case 'xml':
        content = this.exportToXML(mindMap)
        break
      case 'md':
      case 'markdown':
        content = this.exportToMarkdown(mindMap)
        break
      case 'txt':
      case 'text':
        content = this.exportToText(mindMap)
        break
      default:
        throw new Error(`不支持的导出格式: ${format}`)
    }

    const result = isBinary
      ? await window.electronAPI.writeBinaryFile(filePath, content)
      : await window.electronAPI.writeFile(filePath, content)

    if (!result.success) {
      throw new Error(result.error || '写入文件失败')
    }

    return true
  }

  exportToJSON(mindMap) {
    return mindMap.toJSONString()
  }

  exportToXML(mindMap) {
    const root = mindMap.getRootNode()
    if (!root) return ''

    const generateNodeXML = (node, indent = '') => {
      let xml = `${indent}<node text="${this.escapeXml(node.text)}" x="${node.x}" y="${node.y}">\n`
      
      node.children.forEach(childId => {
        const child = mindMap.getNode(childId)
        if (child) {
          xml += generateNodeXML(child, indent + '  ')
        }
      })

      xml += `${indent}</node>\n`
      return xml
    }

    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
    xml += `<mindmap title="${this.escapeXml(mindMap.title)}">\n`
    xml += generateNodeXML(root, '  ')
    xml += '</mindmap>'

    return xml
  }

  exportToMarkdown(mindMap) {
    const root = mindMap.getRootNode()
    if (!root) return ''

    const lines = []
    
    if (root.text && root.text !== '中心主题') {
      lines.push(`# ${root.text}`)
    }

    const traverse = (node, level) => {
      if (level > 0) {
        const prefix = level <= 6 ? '#'.repeat(level) + ' ' : '  '.repeat(level - 6) + '- '
        lines.push(prefix + node.text)
      }
      
      node.children.forEach(childId => {
        const child = mindMap.getNode(childId)
        if (child) {
          traverse(child, level + 1)
        }
      })
    }

    root.children.forEach(childId => {
      const child = mindMap.getNode(childId)
      if (child) {
        traverse(child, 1)
      }
    })

    return lines.join('\n')
  }

  exportToText(mindMap) {
    const root = mindMap.getRootNode()
    if (!root) return ''

    const lines = []

    const traverse = (node, level) => {
      const indent = '    '.repeat(level)
      lines.push(indent + node.text)
      
      node.children.forEach(childId => {
        const child = mindMap.getNode(childId)
        if (child) {
          traverse(child, level + 1)
        }
      })
    }

    if (root.text && root.text !== '中心主题') {
      lines.push(root.text)
    }

    root.children.forEach(childId => {
      const child = mindMap.getNode(childId)
      if (child) {
        traverse(child, 1)
      }
    })

    return lines.join('\n')
  }

  escapeXml(text) {
    if (!text) return ''
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;')
  }

  async exportToImage(canvasElement, filePath, format = 'png') {
    if (!canvasElement) {
      throw new Error('Canvas 元素不可用')
    }

    return new Promise((resolve, reject) => {
      try {
        const dataUrl = canvasElement.toDataURL(`image/${format}`, 0.95)
        const base64Data = dataUrl.split(',')[1]
        
        if (!window.electronAPI) {
          reject(new Error('Electron API 不可用'))
          return
        }

        window.electronAPI.writeBinaryFile(filePath, base64Data)
          .then(result => {
            if (result.success) {
              resolve(true)
            } else {
              reject(new Error(result.error || '写入图片失败'))
            }
          })
          .catch(reject)
      } catch (error) {
        reject(error)
      }
    })
  }

  async exportToSVG(canvasElement, filePath) {
    if (!canvasElement) {
      throw new Error('Canvas 元素不可用')
    }

    const svgData = `<svg xmlns="http://www.w3.org/2000/svg" width="${canvasElement.width}" height="${canvasElement.height}">
      <image href="${canvasElement.toDataURL('image/png')}" width="${canvasElement.width}" height="${canvasElement.height}"/>
    </svg>`

    if (!window.electronAPI) {
      throw new Error('Electron API 不可用')
    }

    const result = await window.electronAPI.writeFile(filePath, svgData)
    if (!result.success) {
      throw new Error(result.error || '写入 SVG 失败')
    }

    return true
  }
}

export default ImportExport
