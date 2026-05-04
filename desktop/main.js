const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

let mainWindow;

function createWindow() {
    // Настройки окна программы
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 900,
        minHeight: 600,
        autoHideMenuBar: true, // Прячем верхнее меню (Файл, Правка и т.д.)
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });

    // Какой файл открыть при запуске приложения? (начинаем с логина)
    mainWindow.loadFile('login.html');
}

// Игнорируем ошибки SSL для локальной разработки
app.commandLine.appendSwitch('ignore-certificate-errors');

// Когда Electron готов к работе - создаем окно
app.whenReady().then(() => {
    createWindow();

    // Слушатель для изменения размера из рендерера
    ipcMain.on('resize-window', (event, { width, height }) => {
        if (mainWindow) {
            const [currentWidth, currentHeight] = mainWindow.getSize();
            mainWindow.setSize(width || currentWidth, height || currentHeight);
        }
    });

    app.on('activate', function () {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

// Закрываем программу полностью, если закрыты все окна (важно для Windows)
app.on('window-all-closed', function () {
    if (process.platform !== 'darwin') app.quit();
});
