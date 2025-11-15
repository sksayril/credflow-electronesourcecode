const {BrowserWindow,app,Menu,Tray} = require('electron');
const path = require('path');
const {createNotification}  = require('./utilities/notification');

let iconPath = path.join(__dirname,'icons/trayIcon.png');
let mainWindow = new BrowserWindow({
    width : 915, height : 710 , autoHideMenuBar : true,resizable : false,maximizable : false,
    webPreferences : {
        nodeIntegration: true,
        nodeIntegrationInWorker: true,
        nodeIntegrationInSubFrames: true,
        enableRemoteModule: true,
        contextIsolation: false,
        preload: path.join(__dirname, "preload.js")
    },
    backgroundColor : '#24335f',
});
// mainWindow.webContents.openDevTools();

let appIcon = new Tray(iconPath);
mainWindow.on('close',async function(event){
    if(!app.isQuiting){
        event.preventDefault();
        mainWindow.hide();
        createNotification('Running in Background','CredFlow App is Running in Background',iconPath);
    }
    return false;
});

let contextMenu = Menu.buildFromTemplate([
    {
        label : 'Show App',click : function(){
            mainWindow.show();
        }
    },
    {
        label : 'Quit',click : function(){
            app.isQuiting = true;
            app.quit();
        }
    }
]);
appIcon.setToolTip("CredFlow");
appIcon.setContextMenu(contextMenu);
mainWindow.tray = appIcon;
module.exports = mainWindow;