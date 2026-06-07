const { contextBridge, ipcRenderer } = require('electron')

const portArg = process.argv.find(a => a.startsWith('--mediapipe-port='))
const mediapipePort = portArg ? portArg.split('=')[1] : null

contextBridge.exposeInMainWorld('electronAPI', {
  quit: () => ipcRenderer.send('quit'),
  mediapipePort,
  resizeWindow: (h) => ipcRenderer.send('resize-window', h),
})
