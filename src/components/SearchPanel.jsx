import React, { useState, useEffect, useRef } from 'react'
import '../styles/SearchPanel.css'

const SearchPanel = ({ nodes, searchEngine, onNodeSelect, onClose }) => {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const inputRef = useRef(null)

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus()
    }
  }, [])

  useEffect(() => {
    if (!query.trim()) {
      setResults([])
      setSelectedIndex(-1)
      return
    }

    const searchResults = searchEngine.search(nodes, query)
    setResults(searchResults)
    setSelectedIndex(searchResults.length > 0 ? 0 : -1)
  }, [query, nodes, searchEngine])

  const handleKeyDown = (e) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        if (results.length > 0) {
          setSelectedIndex(prev => 
            prev < results.length - 1 ? prev + 1 : 0
          )
        }
        break
      case 'ArrowUp':
        e.preventDefault()
        if (results.length > 0) {
          setSelectedIndex(prev => 
            prev > 0 ? prev - 1 : results.length - 1
          )
        }
        break
      case 'Enter':
        e.preventDefault()
        if (selectedIndex >= 0 && results[selectedIndex]) {
          onNodeSelect(results[selectedIndex].id)
          onClose()
        }
        break
      case 'Escape':
        onClose()
        break
    }
  }

  const handleResultClick = (result) => {
    onNodeSelect(result.id)
    onClose()
  }

  const getHighlightedText = (result) => {
    const matches = result.matches || []
    return searchEngine.highlightText(result.text, matches)
  }

  return (
    <div className="search-panel-overlay" onClick={onClose}>
      <div className="search-panel" onClick={(e) => e.stopPropagation()}>
        <div className="search-panel-header">
          <input
            ref={inputRef}
            type="text"
            className="search-input"
            placeholder="搜索节点内容... (↑↓ 选择，Enter 确认，Esc 关闭)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <button className="close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="search-results">
          {query.trim() && results.length === 0 && (
            <div className="no-results">
              <span className="icon">🔍</span>
              <p>未找到匹配的节点</p>
            </div>
          )}

          {results.map((result, index) => (
            <div
              key={result.id}
              className={`search-result-item ${index === selectedIndex ? 'selected' : ''}`}
              onClick={() => handleResultClick(result)}
              onMouseEnter={() => setSelectedIndex(index)}
            >
              <div className="result-icon">
                {result.node?.isRoot ? '🎯' : '📌'}
              </div>
              <div className="result-content">
                <div 
                  className="result-text"
                  dangerouslySetInnerHTML={{ __html: getHighlightedText(result) }}
                />
                {result.score !== undefined && (
                  <div className="result-meta">
                    匹配度: {Math.round((1 - result.score) * 100)}%
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {results.length > 0 && (
          <div className="search-panel-footer">
            <span>找到 {results.length} 个结果</span>
            <span className="keyboard-hint">
              ↑↓ 选择 · Enter 确认 · Esc 关闭
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

export default SearchPanel
