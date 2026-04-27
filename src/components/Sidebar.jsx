import React, { useState } from 'react'
import '../styles/Sidebar.css'

const COLORS = [
  '#ffffff', '#f5f5f5', '#ffebee', '#fff3e0', '#fffde7',
  '#e8f5e9', '#e0f7fa', '#e3f2fd', '#f3e5f5', '#fafafa',
  '#ffcdd2', '#ffcc80', '#fff59d', '#c8e6c9', '#b2ebf2',
  '#bbdefb', '#e1bee7', '#e0e0e0', '#ef9a9a', '#ffb74d',
  '#fff176', '#a5d6a7', '#80deea', '#90caf9', '#ce93d8',
  '#bdbdbd', '#e57373', '#ffa726', '#ffee58', '#81c784',
  '#4dd0e1', '#64b5f6', '#ba68c8', '#9e9e9e', '#ef5350',
  '#ff9800', '#ffeb3b', '#66bb6a', '#26c6da', '#42a5f5',
  '#ab47bc', '#757575', '#f44336', '#fb8c00', '#fdd835',
  '#4caf50', '#00bcd4', '#2196f3', '#9c27b0', '#616161'
]

const TEXT_COLORS = [
  '#333333', '#ffffff', '#666666', '#e57373', '#4caf50',
  '#2196f3', '#9c27b0', '#ff9800'
]

const BORDER_COLORS = [
  '#4a90d9', '#333333', '#e57373', '#4caf50', '#9c27b0',
  '#ff9800', '#666666', 'transparent'
]

const FONT_SIZES = [10, 12, 14, 16, 18, 20, 24, 28, 32]

const SHAPES = [
  { value: 'rounded', label: '圆角矩形' },
  { value: 'rect', label: '矩形' },
  { value: 'ellipse', label: '椭圆' },
  { value: 'diamond', label: '菱形' }
]

const Sidebar = ({ selectedNode, onNodeUpdate, onClose }) => {
  if (!selectedNode) {
    return (
      <div className="sidebar">
        <div className="sidebar-header">
          <h3>样式设置</h3>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>
        <div className="sidebar-body">
          <div className="empty-state">
            <span className="icon">🎯</span>
            <p>请选择一个节点以编辑其样式</p>
          </div>
        </div>
      </div>
    )
  }

  const handleChange = (key, value) => {
    onNodeUpdate(selectedNode.id, {
      style: {
        ...selectedNode.style,
        [key]: value
      }
    })
  }

  const resetStyle = () => {
    onNodeUpdate(selectedNode.id, {
      style: {
        backgroundColor: selectedNode.isRoot ? '#4a90d9' : '#ffffff',
        textColor: selectedNode.isRoot ? '#ffffff' : '#333333',
        borderColor: '#4a90d9',
        fontSize: selectedNode.isRoot ? 16 : 14,
        fontWeight: selectedNode.isRoot ? 'bold' : 'normal',
        borderRadius: 8,
        padding: 12,
        shape: 'rounded'
      }
    })
  }

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <h3>样式设置</h3>
        <button className="close-btn" onClick={onClose}>✕</button>
      </div>

      <div className="sidebar-body">
        <div className="section">
          <div className="section-header">
            <h4>节点内容</h4>
          </div>
          <div className="form-group">
            <label className="form-label">节点文本</label>
            <input
              type="text"
              className="form-input"
              value={selectedNode.text}
              onChange={(e) => onNodeUpdate(selectedNode.id, { text: e.target.value })}
              placeholder="输入节点文本"
            />
          </div>
        </div>

        <div className="section-divider" />

        <div className="section">
          <div className="section-header">
            <h4>背景颜色</h4>
          </div>
          <ColorPicker
            colors={COLORS}
            selected={selectedNode.style.backgroundColor}
            onChange={(color) => handleChange('backgroundColor', color)}
          />
        </div>

        <div className="section-divider" />

        <div className="section">
          <div className="section-header">
            <h4>文本样式</h4>
          </div>
          
          <div className="form-group">
            <label className="form-label">文字颜色</label>
            <ColorPicker
              colors={TEXT_COLORS}
              selected={selectedNode.style.textColor}
              onChange={(color) => handleChange('textColor', color)}
              showCustom
            />
          </div>

          <div className="form-group">
            <label className="form-label">字体大小</label>
            <select
              className="form-select"
              value={selectedNode.style.fontSize}
              onChange={(e) => handleChange('fontSize', parseInt(e.target.value))}
            >
              {FONT_SIZES.map(size => (
                <option key={size} value={size}>{size}px</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">字体粗细</label>
            <div className="toggle-group">
              <button
                className={`toggle-btn ${selectedNode.style.fontWeight === 'normal' ? 'active' : ''}`}
                onClick={() => handleChange('fontWeight', 'normal')}
              >
                正常
              </button>
              <button
                className={`toggle-btn ${selectedNode.style.fontWeight === 'bold' ? 'active' : ''}`}
                onClick={() => handleChange('fontWeight', 'bold')}
              >
                粗体
              </button>
            </div>
          </div>
        </div>

        <div className="section-divider" />

        <div className="section">
          <div className="section-header">
            <h4>边框样式</h4>
          </div>
          
          <div className="form-group">
            <label className="form-label">边框颜色</label>
            <ColorPicker
              colors={BORDER_COLORS}
              selected={selectedNode.style.borderColor}
              onChange={(color) => handleChange('borderColor', color)}
              showCustom
            />
          </div>

          <div className="form-group">
            <label className="form-label">圆角大小</label>
            <input
              type="range"
              className="form-slider"
              min="0"
              max="20"
              value={selectedNode.style.borderRadius}
              onChange={(e) => handleChange('borderRadius', parseInt(e.target.value))}
            />
            <span className="slider-value">{selectedNode.style.borderRadius}px</span>
          </div>
        </div>

        <div className="section-divider" />

        <div className="section">
          <div className="section-header">
            <h4>节点形状</h4>
          </div>
          <div className="shape-options">
            {SHAPES.map(shape => (
              <button
                key={shape.value}
                className={`shape-btn ${selectedNode.style.shape === shape.value ? 'active' : ''}`}
                onClick={() => handleChange('shape', shape.value)}
                title={shape.label}
              >
                <ShapePreview shape={shape.value} />
                <span>{shape.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="section-divider" />

        <div className="section">
          <button
            className="reset-btn"
            onClick={resetStyle}
          >
            <span>🔄</span>
            <span>重置为默认样式</span>
          </button>
        </div>
      </div>
    </div>
  )
}

const ColorPicker = ({ colors, selected, onChange, showCustom = false }) => {
  const [showCustomPicker, setShowCustomPicker] = useState(false)

  return (
    <div className="color-picker">
      {colors.map(color => (
        <button
          key={color}
          className={`color-option ${selected === color ? 'selected' : ''}`}
          style={{ backgroundColor: color }}
          onClick={() => onChange(color)}
          title={color}
        />
      ))}
      
      {showCustom && (
        <>
          <button
            className={`color-option custom ${showCustomPicker ? 'selected' : ''}`}
            onClick={() => setShowCustomPicker(!showCustomPicker)}
            title="自定义颜色"
          />
          {showCustomPicker && (
            <input
              type="color"
              className="custom-color-input"
              value={selected}
              onChange={(e) => onChange(e.target.value)}
            />
          )}
        </>
      )}
    </div>
  )
}

const ShapePreview = ({ shape }) => {
  const getPath = () => {
    switch (shape) {
      case 'rect':
        return 'M2 2h20v16H2z'
      case 'rounded':
        return 'M5 2h14a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3z'
      case 'ellipse':
        return 'M12 2a10 8 0 1 0 0 16a10 8 0 1 0 0-16z'
      case 'diamond':
        return 'M12 2l10 8l-10 8l-10-8z'
      default:
        return 'M5 2h14a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3z'
    }
  }

  return (
    <svg viewBox="0 0 24 20" width="32" height="26">
      <path
        d={getPath()}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  )
}

export default Sidebar
