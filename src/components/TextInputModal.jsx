import React, { useState, useEffect, useRef } from 'react'
import '../styles/TextInputModal.css'

const EXAMPLE_TEXT = `# 项目管理
## 需求分析
### 用户调研
### 竞品分析
### 需求文档
## 设计阶段
### UI 设计
### 交互设计
### 原型制作
## 开发阶段
### 前端开发
### 后端开发
### 测试
## 上线部署`

const TextInputModal = ({ onGenerate, onClose }) => {
  const [text, setText] = useState('')
  const [parseMode, setParseMode] = useState('auto')
  const textareaRef = useRef(null)

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.focus()
    }
  }, [])

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      onClose()
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault()
      onGenerate(text)
    }
  }

  const loadExample = () => {
    setText(EXAMPLE_TEXT)
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal text-input-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">✨ 一键生成思维导图</h3>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">解析模式</label>
            <div className="mode-tabs">
              <button
                className={`mode-tab ${parseMode === 'auto' ? 'active' : ''}`}
                onClick={() => setParseMode('auto')}
              >
                智能识别
              </button>
              <button
                className={`mode-tab ${parseMode === 'markdown' ? 'active' : ''}`}
                onClick={() => setParseMode('markdown')}
              >
                Markdown
              </button>
              <button
                className={`mode-tab ${parseMode === 'indent' ? 'active' : ''}`}
                onClick={() => setParseMode('indent')}
              >
                缩进格式
              </button>
              <button
                className={`mode-tab ${parseMode === 'custom' ? 'active' : ''}`}
                onClick={() => setParseMode('custom')}
              >
                自定义符号
              </button>
            </div>
          </div>

          <div className="form-group">
            <div className="label-row">
              <label className="form-label">输入文本内容</label>
              <button className="example-btn" onClick={loadExample}>
                📝 加载示例
              </button>
            </div>
            <textarea
              ref={textareaRef}
              className="form-textarea large"
              placeholder={`请输入文本内容，支持以下格式：

# Markdown 格式示例
## 一级子节点
### 二级子节点

缩进格式示例：
    一级子节点
        二级子节点

自定义符号示例：
根节点 -> 子节点 -> 孙节点

编号格式示例：
1. 第一项
1.1 子项
1.2 子项
2. 第二项`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={handleKeyDown}
            />
          </div>

          <div className="tips-box">
            <h4>💡 解析规则说明</h4>
            <ul>
              <li><strong>智能识别：</strong>自动检测文本格式，支持混合格式</li>
              <li><strong>Markdown：</strong>使用 # 号表示层级，* 或 - 表示列表</li>
              <li><strong>缩进格式：</strong>使用空格或 Tab 缩进表示层级关系</li>
              <li><strong>自定义符号：</strong>支持 ->、=>、→ 等连接符</li>
              <li><strong>编号格式：</strong>支持 1.、1.1、(1) 等编号格式</li>
            </ul>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>
            取消
          </button>
          <button
            className="btn btn-primary"
            onClick={() => onGenerate(text)}
            disabled={!text.trim()}
          >
            🚀 生成思维导图 (Ctrl+Enter)
          </button>
        </div>
      </div>
    </div>
  )
}

export default TextInputModal
