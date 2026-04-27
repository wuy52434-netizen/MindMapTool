import React, { useState, useEffect, useRef, useCallback } from 'react'
import { MindMap } from './models/MindMap'
import { HistoryManager } from './utils/HistoryManager'
import { SearchEngine } from './utils/SearchEngine'
import { LayoutEngine } from './utils/LayoutEngine'
import { ImportExport } from './utils/ImportExport'
import { TextParser } from './utils/TextParser'
import Toolbar from './components/Toolbar'
import Canvas from './components/Canvas'
import Sidebar from './components/Sidebar'
import SearchPanel from './components/SearchPanel'
import TextInputModal from './components/TextInputModal'
import Toast, { ToastContainer } from './components/Toast'
import './styles/App.css'

function App() {
  const [mindMap, setMindMap] = useState(() => new MindMap())
  const [selectedNodeId, setSelectedNodeId] = useState(null)
  const [canvasState, setCanvasState] = useState({
    zoom: 1,
    panX: 0,
    panY: 0
  })
  const [isDirty, setIsDirty] = useState(false)
  const [fileName, setFileName] = useState('未命名')
  const [filePath, setFilePath] = useState(null)
  
  const [showTextModal, setShowTextModal] = useState(false)
  const [showSearchPanel, setShowSearchPanel] = useState(false)
  const [showSidebar, setShowSidebar] = useState(false)
  const [toasts, setToasts] = useState([])
  
  const historyManager = useRef(new HistoryManager())
  const searchEngine = useRef(new SearchEngine())
  const layoutEngine = useRef(new LayoutEngine())
  const importExport = useRef(new ImportExport())
  const textParser = useRef(new TextParser())

  const showToast = useCallback((message, type = 'info') => {
    const id = Date.now()
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id))
    }, 3000)
  }, [])

  const saveToHistory = useCallback((description) => {
    const state = mindMap.toJSON()
    historyManager.current.pushState(state, description)
    setIsDirty(true)
  }, [mindMap])

  const handleUndo = useCallback(() => {
    if (!historyManager.current.canUndo()) {
      showToast('无法撤销', 'warning')
      return
    }
    
    const result = historyManager.current.undo()
    if (result) {
      const newMindMap = MindMap.fromJSON(result.state)
      setMindMap(newMindMap)
      showToast(`已撤销: ${result.description}`, 'info')
    }
  }, [showToast])

  const handleRedo = useCallback(() => {
    if (!historyManager.current.canRedo()) {
      showToast('无法重做', 'warning')
      return
    }
    
    const result = historyManager.current.redo()
    if (result) {
      const newMindMap = MindMap.fromJSON(result.state)
      setMindMap(newMindMap)
      showToast(`已重做: ${result.description}`, 'info')
    }
  }, [showToast])

  const handleNewFile = useCallback(() => {
    if (isDirty) {
      const confirmed = window.confirm('当前文件未保存，是否继续？')
      if (!confirmed) return
    }
    
    const newMindMap = new MindMap()
    setMindMap(newMindMap)
    setSelectedNodeId(null)
    setFileName('未命名')
    setFilePath(null)
    setIsDirty(false)
    historyManager.current.clear()
    showToast('已创建新文件', 'success')
  }, [isDirty, showToast])

  const handleOpenFile = useCallback(async () => {
    if (!window.electronAPI) {
      showToast('Electron API 不可用', 'error')
      return
    }

    try {
      const result = await window.electronAPI.openFileDialog()
      if (result.canceled || result.filePaths.length === 0) return

      const filePath = result.filePaths[0]
      const fileName = filePath.split(/[/\\]/).pop() || '未命名'

      const importedMindMap = await importExport.current.importFromFile(filePath)
      setMindMap(importedMindMap)
      setSelectedNodeId(null)
      setFileName(fileName.replace(/\.\w+$/, ''))
      setFilePath(filePath)
      setIsDirty(false)
      historyManager.current.clear()
      showToast(`已打开: ${fileName}`, 'success')
    } catch (error) {
      showToast(`打开文件失败: ${error.message}`, 'error')
    }
  }, [showToast])

  const handleSaveFile = useCallback(async () => {
    if (!filePath) {
      return handleSaveAsFile()
    }

    try {
      const success = await importExport.current.exportToFile(
        mindMap,
        filePath,
        filePath.endsWith('.json') ? 'json' : 'mmap'
      )
      if (success) {
        setIsDirty(false)
        showToast('保存成功', 'success')
      }
    } catch (error) {
      showToast(`保存失败: ${error.message}`, 'error')
    }
  }, [filePath, mindMap, showToast])

  const handleSaveAsFile = useCallback(async () => {
    if (!window.electronAPI) {
      showToast('Electron API 不可用', 'error')
      return
    }

    try {
      const result = await window.electronAPI.saveFileDialog(fileName)
      if (result.canceled || !result.filePath) return

      const savedPath = result.filePath
      const savedName = savedPath.split(/[/\\]/).pop() || '未命名'

      const success = await importExport.current.exportToFile(
        mindMap,
        savedPath,
        savedPath.endsWith('.json') ? 'json' : 'mmap'
      )
      
      if (success) {
        setFileName(savedName.replace(/\.\w+$/, ''))
        setFilePath(savedPath)
        setIsDirty(false)
        showToast('保存成功', 'success')
      }
    } catch (error) {
      showToast(`保存失败: ${error.message}`, 'error')
    }
  }, [fileName, mindMap, showToast])

  const handleExport = useCallback(async (format) => {
    if (!window.electronAPI) {
      showToast('Electron API 不可用', 'error')
      return
    }

    try {
      const filters = [
        { name: this.getFormatName(format), extensions: [format] }
      ]
      const result = await window.electronAPI.exportFileDialog(filters)
      if (result.canceled || !result.filePath) return

      const success = await importExport.current.exportToFile(
        mindMap,
        result.filePath,
        format
      )
      
      if (success) {
        showToast(`导出 ${format.toUpperCase()} 成功`, 'success')
      }
    } catch (error) {
      showToast(`导出失败: ${error.message}`, 'error')
    }
  }, [mindMap, showToast])

  const handleGenerateFromText = useCallback((text) => {
    if (!text.trim()) {
      showToast('请输入文本内容', 'warning')
      return
    }

    saveToHistory('生成思维导图')

    const structure = textParser.current.parse(text)
    const newMindMap = importExport.current.structureToMindMap(structure)
    
    layoutEngine.current.applyLayout(newMindMap, 'tree')
    setMindMap(newMindMap)
    setSelectedNodeId(null)
    setShowTextModal(false)
    setIsDirty(true)
    showToast('思维导图已生成', 'success')
  }, [saveToHistory, showToast])

  const handleAutoLayout = useCallback((layoutType = 'tree') => {
    saveToHistory(`自动布局 (${layoutType})`)
    
    const newMindMap = mindMap.clone()
    layoutEngine.current.applyLayout(newMindMap, layoutType, {
      centerX: -canvasState.panX / canvasState.zoom,
      centerY: -canvasState.panY / canvasState.zoom
    })
    
    setMindMap(newMindMap)
    showToast(`已应用 ${layoutType} 布局`, 'success')
  }, [mindMap, canvasState, saveToHistory, showToast])

  const handleNodeSelect = useCallback((nodeId) => {
    setSelectedNodeId(nodeId)
  }, [])

  const handleNodeUpdate = useCallback((nodeId, updates) => {
    saveToHistory('更新节点')
    
    const newMindMap = mindMap.clone()
    newMindMap.updateNode(nodeId, updates)
    setMindMap(newMindMap)
  }, [mindMap, saveToHistory])

  const handleNodeAdd = useCallback((parentId) => {
    saveToHistory('添加节点')
    
    const newMindMap = mindMap.clone()
    const result = newMindMap.addNode(parentId || mindMap.rootId, {
      text: '新节点'
    })
    
    if (result) {
      setMindMap(newMindMap)
      setSelectedNodeId(result.node.id)
    }
  }, [mindMap, saveToHistory])

  const handleNodeDelete = useCallback((nodeId) => {
    if (!nodeId || nodeId === mindMap.rootId) {
      showToast('无法删除根节点', 'warning')
      return
    }

    saveToHistory('删除节点')
    
    const newMindMap = mindMap.clone()
    newMindMap.deleteNode(nodeId)
    setMindMap(newMindMap)
    
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(null)
    }
  }, [mindMap, selectedNodeId, saveToHistory, showToast])

  const handleCanvasStateChange = useCallback((state) => {
    setCanvasState(prev => ({ ...prev, ...state }))
  }, [])

  useEffect(() => {
    if (!window.electronAPI) return

    const handlers = {
      'shortcut:new': () => handleNewFile(),
      'shortcut:open': () => handleOpenFile(),
      'shortcut:save': () => handleSaveFile(),
      'shortcut:saveAs': () => handleSaveAsFile(),
      'shortcut:undo': () => handleUndo(),
      'shortcut:redo': () => handleRedo(),
      'shortcut:search': () => setShowSearchPanel(prev => !prev)
    }

    Object.entries(handlers).forEach(([event, handler]) => {
      window.electronAPI[`on${event.split(':')[1].charAt(0).toUpperCase() + event.split(':')[1].slice(1)}`](handler)
    })

    return () => {
      Object.entries(handlers).forEach(([event, handler]) => {
        window.electronAPI.removeAllListeners(event)
      })
    }
  }, [handleNewFile, handleOpenFile, handleSaveFile, handleSaveAsFile, handleUndo, handleRedo])

  const selectedNode = selectedNodeId ? mindMap.getNode(selectedNodeId) : null

  return (
    <div className="app">
      <Toolbar
        fileName={fileName}
        isDirty={isDirty}
        selectedNode={selectedNode}
        canUndo={historyManager.current.canUndo()}
        canRedo={historyManager.current.canRedo()}
        onNewFile={handleNewFile}
        onOpenFile={handleOpenFile}
        onSaveFile={handleSaveFile}
        onSaveAsFile={handleSaveAsFile}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onGenerateFromText={() => setShowTextModal(true)}
        onAutoLayout={handleAutoLayout}
        onExport={handleExport}
        onToggleSidebar={() => setShowSidebar(prev => !prev)}
        onToggleSearch={() => setShowSearchPanel(prev => !prev)}
      />

      <div className="main-content">
        <Canvas
          mindMap={mindMap}
          selectedNodeId={selectedNodeId}
          canvasState={canvasState}
          onNodeSelect={handleNodeSelect}
          onNodeUpdate={handleNodeUpdate}
          onNodeAdd={handleNodeAdd}
          onNodeDelete={handleNodeDelete}
          onCanvasStateChange={handleCanvasStateChange}
        />

        {showSidebar && (
          <Sidebar
            selectedNode={selectedNode}
            onNodeUpdate={handleNodeUpdate}
            onClose={() => setShowSidebar(false)}
          />
        )}

        {showSearchPanel && (
          <SearchPanel
            nodes={mindMap.getAllNodes()}
            searchEngine={searchEngine.current}
            onNodeSelect={handleNodeSelect}
            onClose={() => setShowSearchPanel(false)}
          />
        )}
      </div>

      {showTextModal && (
        <TextInputModal
          onGenerate={handleGenerateFromText}
          onClose={() => setShowTextModal(false)}
        />
      )}

      <ToastContainer>
        {toasts.map(toast => (
          <Toast
            key={toast.id}
            message={toast.message}
            type={toast.type}
          />
        ))}
      </ToastContainer>
    </div>
  )
}

export default App
