const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    title: "OyaREcord Desktop",
    backgroundColor: "#080B11",
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    },
    // Customize icon if available
    icon: path.join(__dirname, '../../assets/logo.png')
  });

  // Load local Next.js client
  win.loadURL('http://localhost:3000');

  // Open the DevTools for development testing if needed
  // win.webContents.openDevTools();
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
