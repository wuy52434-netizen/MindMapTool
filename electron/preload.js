const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  openFileDialog: () => ipcRenderer.invoke('dialog:openFile'),
  saveFileDialog: (defaultPath) => ipcRenderer.invoke('dialog:saveFile', defaultPath),
  exportFileDialog: (filters) => ipcRenderer.invoke('dialog:exportFile', filters),
  readFile: (filePath) => ipcRenderer.invoke('file:read', filePath),
  writeFile: (filePath, data) => ipcRenderer.invoke('file:write', filePath, data),
  writeBinaryFile: (filePath, data) => ipcRenderer.invoke('file:writeBinary', filePath, data),
  
  onShortcutNew: (callback) => ipcRenderer.on('shortcut:new', callback),
  onShortcutOpen: (callback) => ipcRenderer.on('shortcut:open', callback),
  onShortcutSave: (callback) => ipcRenderer.on('shortcut:save', callback),
  onShortcutSaveAs: (callback) => ipcRenderer.on('shortcut:saveAs', callback),
  onShortcutUndo: (callback) => ipcRenderer.on('shortcut:undo', callback),
  onShortcutRedo: (callback) => ipcRenderer.on('shortcut:redo', callback),
  onShortcutSearch: (callback) => ipcRenderer.on('shortcut:search', callback),
  
  removeAllListeners: (channel) => ipcRenderer.removeAllListeners(channel)
})
