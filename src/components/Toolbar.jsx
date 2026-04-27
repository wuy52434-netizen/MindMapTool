import React from 'react'
import '../styles/Toolbar.css'

const Toolbar = ({
  fileName,
  isDirty,
  selectedNode,
  canUndo,
  canRedo,
  onNewFile,
  onOpenFile,
  onSaveFile,
  onSaveAsFile,
  onUndo,
  onRedo,
  onGenerateFromText,
  onAutoLayout,
  onExport,
  onToggleSidebar,
  onToggleSearch
}) => {
  return (
    <div className="toolbar">
      <div className="toolbar-group">
        <button
          className="toolbar-btn"
          onClick={onNewFile}
          title="新建 (Ctrl+N)"
        >
          <span className="icon">📄</span>
          <span className="label">新建</span>
        </button>
        <button
          className="toolbar-btn"
          onClick={onOpenFile}
          title="打开 (Ctrl+O)"
        >
          <span className="icon">📂</span>
          <span className="label">打开</span>
        </button>
        <button
          className="toolbar-btn"
          onClick={onSaveFile}
          title="保存 (Ctrl+S)"
        >
          <span className="icon">💾</span>
          <span className="label">保存</span>
        </button>
        <button
          className="toolbar-btn"
          onClick={onSaveAsFile}
          title="另存为 (Ctrl+Shift+S)"
        >
          <span className="icon">📥</span>
          <span className="label">另存为</span>
        </button>
      </div>

      <div className="file-name">
        <span>{fileName}{isDirty ? ' *' : ''}</span>
      </div>

      <div className="toolbar-group">
        <button
          className="toolbar-btn"
          onClick={onUndo}
          disabled={!canUndo}
          title="撤销 (Ctrl+Z)"
        >
          <span className="icon">↩️</span>
          <span className="label">撤销</span>
        </button>
        <button
          className="toolbar-btn"
          onClick={onRedo}
          disabled={!canRedo}
          title="重做 (Ctrl+Y)"
        >
          <span className="icon">↪️</span>
          <span className="label">重做</span>
        </button>
      </div>

      <div className="toolbar-group">
        <button
          className="toolbar-btn primary"
          onClick={onGenerateFromText}
          title="从文本生成思维导图"
        >
          <span className="icon">✨</span>
          <span className="label">一键生成</span>
        </button>
        
        <div className="dropdown">
          <button className="toolbar-btn">
            <span className="icon">📐</span>
            <span className="label">规整排版</span>
            <span className="arrow">▼</span>
          </button>
          <div className="dropdown-menu">
            <div
              className="dropdown-item"
              onClick={() => onAutoLayout('tree')}
            >
              <span>🌳</span>
              <span>树形布局</span>
            </div>
            <div
              className="dropdown-item"
              onClick={() => onAutoLayout('radial')}
            >
              <span>⭕</span>
              <span>径向布局</span>
            </div>
            <div
              className="dropdown-item"
              onClick={() => onAutoLayout('organic')}
            >
              <span>🌟</span>
              <span>有机布局</span>
            </div>
          </div>
        </div>
      </div>

      <div className="toolbar-group">
        <div className="dropdown">
          <button className="toolbar-btn">
            <span className="icon">📤</span>
            <span className="label">导出</span>
            <span className="arrow">▼</span>
          </button>
          <div className="dropdown-menu">
            <div className="dropdown-item" onClick={() => onExport('png')}>
              <span>🖼️</span>
              <span>PNG 图片</span>
            </div>
            <div className="dropdown-item" onClick={() => onExport('jpg')}>
              <span>📷</span>
              <span>JPEG 图片</span>
            </div>
            <div className="dropdown-item" onClick={() => onExport('svg')}>
              <span>🎨</span>
              <span>SVG 矢量</span>
            </div>
            <div className="dropdown-item" onClick={() => onExport('pdf')}>
              <span>📑</span>
              <span>PDF 文档</span>
            </div>
            <div className="dropdown-item" onClick={() => onExport('md')}>
              <span>📝</span>
              <span>Markdown</span>
            </div>
            <div className="dropdown-item" onClick={() => onExport('txt')}>
              <span>📄</span>
              <span>纯文本</span>
            </div>
            <div className="dropdown-item" onClick={() => onExport('json')}>
              <span>💾</span>
              <span>JSON 数据</span>
            </div>
            <div className="dropdown-item" onClick={() => onExport('xml')}>
              <span>📋</span>
              <span>XML 数据</span>
            </div>
          </div>
        </div>
      </div>

      <div className="toolbar-group">
        <button
          className="toolbar-btn"
          onClick={onToggleSearch}
          title="搜索 (Ctrl+F)"
        >
          <span className="icon">🔍</span>
          <span className="label">搜索</span>
        </button>
        <button
          className="toolbar-btn"
          onClick={onToggleSidebar}
          title="样式设置"
        >
          <span className="icon">⚙️</span>
          <span className="label">样式</span>
        </button>
      </div>
    </div>
  )
}

export default Toolbar
