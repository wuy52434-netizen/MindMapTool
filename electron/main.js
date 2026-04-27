const { app, BrowserWindow, ipcMain, dialog, globalShortcut } = require('electron')
const path = require('path')
const fs = require('fs')

let mainWindow
let isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, '../public/icon.png'),
    title: 'MindMap Tool'
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  registerGlobalShortcuts()
}

function registerGlobalShortcuts() {
  globalShortcut.register('Ctrl+N', () => {
    mainWindow.webContents.send('shortcut:new')
  })
  
  globalShortcut.register('Ctrl+O', () => {
    mainWindow.webContents.send('shortcut:open')
  })
  
  globalShortcut.register('Ctrl+S', () => {
    mainWindow.webContents.send('shortcut:save')
  })
  
  globalShortcut.register('Ctrl+Shift+S', () => {
    mainWindow.webContents.send('shortcut:saveAs')
  })
  
  globalShortcut.register('Ctrl+Z', () => {
    mainWindow.webContents.send('shortcut:undo')
  })
  
  globalShortcut.register('Ctrl+Y', () => {
    mainWindow.webContents.send('shortcut:redo')
  })
  
  globalShortcut.register('Ctrl+F', () => {
    mainWindow.webContents.send('shortcut:search')
  })
}

app.whenReady().then(createWindow)

app.on('window-all-closed', () => {
  globalShortcut.unregisterAll()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})

ipcMain.handle('dialog:openFile', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: 'MindMap Files', extensions: ['mmap', 'json'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  })
  return result
})

ipcMain.handle('dialog:saveFile', async (event, defaultPath) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: defaultPath || 'untitled.mmap',
    filters: [
      { name: 'MindMap Files', extensions: ['mmap', 'json'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  })
  return result
})

ipcMain.handle('dialog:exportFile', async (event, filters) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: 'untitled',
    filters: filters || [
      { name: 'PNG Image', extensions: ['png'] },
      { name: 'JPEG Image', extensions: ['jpg', 'jpeg'] },
      { name: 'SVG Image', extensions: ['svg'] },
      { name: 'PDF Document', extensions: ['pdf'] },
      { name: 'Markdown', extensions: ['md'] },
      { name: 'Plain Text', extensions: ['txt'] },
      { name: 'JSON', extensions: ['json'] },
      { name: 'XML', extensions: ['xml'] }
    ]
  })
  return result
})

ipcMain.handle('file:read', async (event, filePath) => {
  try {
    const data = fs.readFileSync(filePath, 'utf-8')
    return { success: true, data }
  } catch (error) {
    return { success: false, error: error.message }
  }
})

ipcMain.handle('file:write', async (event, filePath, data) => {
  try {
    fs.writeFileSync(filePath, data, 'utf-8')
    return { success: true }
  } catch (error) {
    return { success: false, error: error.message }
  }
})

ipcMain.handle('file:writeBinary', async (event, filePath, data) => {
  try {
    fs.writeFileSync(filePath, Buffer.from(data, 'base64'))
    return { success: true }
  } catch (error) {
    return { success: false, error: error.message }
  }
})
