const { dialog } = require('electron');

async function getFolderPath(event, defaultPath){
    const newPath = await dialog.showOpenDialog({
        properties: ['openDirectory'],
        defaultPath
    });
    if (newPath.canceled) return defaultPath;
    
    const folderPath = newPath.filePaths && newPath.filePaths.length != 0 && newPath.filePaths[0];
    return folderPath || "";
}


module.exports = {
    getFolderPath
};