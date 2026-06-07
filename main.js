const { app, BrowserWindow, ipcMain, screen, session, systemPreferences } = require('electron')
const http  = require('http')
const fs    = require('fs')
const path  = require('path')

let win
let mediapipePort = 0

// ── 로컬 HTTP 서버: MediaPipe 모델 파일 서빙 ──
function startMediapipeServer () {
  const dir = path.join(__dirname, 'node_modules/@mediapipe/hands')
  const mime = {
    '.js':       'application/javascript',
    '.wasm':     'application/wasm',
    '.data':     'application/octet-stream',
    '.tflite':   'application/octet-stream',
    '.binarypb': 'application/octet-stream',
    '.txt':      'text/plain',
  }

  const server = http.createServer((req, res) => {
    const file = path.join(dir, decodeURIComponent(req.url.split('?')[0]))
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end('not found'); return }
      res.writeHead(200, {
        'Content-Type': mime[path.extname(file)] || 'application/octet-stream',
        'Access-Control-Allow-Origin': '*',
      })
      res.end(data)
    })
  })

  // 포트 0 = OS가 빈 포트 자동 배정
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      mediapipePort = server.address().port
      console.log(`[mediapipe server] http://127.0.0.1:${mediapipePort}`)
      resolve()
    })
  })
}

function createWindow () {
  const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize

  win = new BrowserWindow({
    width: 498, height: 460,
    x: sw - 526, y: sh - 488,
    frame: false, transparent: true,
    alwaysOnTop: true, resizable: false,
    skipTaskbar: false, hasShadow: false,
    roundedCorners: true,
    webPreferences: {
      nodeIntegration: false,        // ← 끔: MediaPipe가 fetch() 사용하게
      contextIsolation: true,
      webSecurity: false,
      preload: path.join(__dirname, 'preload.js'),
      additionalArguments: [`--mediapipe-port=${mediapipePort}`],
    }
  })

  win.setAlwaysOnTop(true, 'screen-saver')
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })

  // 카메라 권한 허용
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => {
    cb(['media','camera'].includes(perm))
  })
  session.defaultSession.setPermissionCheckHandler((wc, perm) => {
    return perm === 'media' ? true : null
  })

  if (process.platform === 'darwin') {
    systemPreferences.askForMediaAccess('camera').catch(() => {})
  }

  win.loadFile('index.html')

win.webContents.on('console-message', (e, level, msg) => {
    console.log('[renderer]', msg)
  })
}

app.whenReady().then(async () => {
  if (app.dock) app.dock.show()
  await startMediapipeServer()
  createWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

ipcMain.on('quit', () => app.quit())

ipcMain.on('resize-window', () => {})
