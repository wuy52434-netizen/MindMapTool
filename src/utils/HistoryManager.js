export class HistoryManager {
  constructor(options = {}) {
    this.maxHistory = options.maxHistory || 50
    this.undoStack = []
    this.redoStack = []
    this.currentState = null
  }

  pushState(state, description = '') {
    if (this.currentState) {
      this.undoStack.push({
        state: this.currentState,
        description
      })
      
      if (this.undoStack.length > this.maxHistory) {
        this.undoStack.shift()
      }
    }
    
    this.currentState = state
    this.redoStack = []
  }

  canUndo() {
    return this.undoStack.length > 0
  }

  canRedo() {
    return this.redoStack.length > 0
  }

  undo() {
    if (!this.canUndo()) return null
    
    const entry = this.undoStack.pop()
    const previousState = this.currentState
    
    this.redoStack.push({
      state: previousState,
      description: entry.description
    })
    
    this.currentState = entry.state
    
    return {
      state: entry.state,
      description: entry.description
    }
  }

  redo() {
    if (!this.canRedo()) return null
    
    const entry = this.redoStack.pop()
    const previousState = this.currentState
    
    this.undoStack.push({
      state: previousState,
      description: entry.description
    })
    
    this.currentState = entry.state
    
    return {
      state: entry.state,
      description: entry.description
    }
  }

  getUndoDescription() {
    if (!this.canUndo()) return null
    return this.undoStack[this.undoStack.length - 1].description
  }

  getRedoDescription() {
    if (!this.canRedo()) return null
    return this.redoStack[this.redoStack.length - 1].description
  }

  clear() {
    this.undoStack = []
    this.redoStack = []
    this.currentState = null
  }

  getState() {
    return {
      canUndo: this.canUndo(),
      canRedo: this.canRedo(),
      undoCount: this.undoStack.length,
      redoCount: this.redoStack.length,
      undoDescription: this.getUndoDescription(),
      redoDescription: this.getRedoDescription()
    }
  }
}

export default HistoryManager
