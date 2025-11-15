const { ipcMain } =  require('electron');
const { getFolderPath } = require('../services/helper');

ipcMain.handle('helper:getFolderPath', getFolderPath);
