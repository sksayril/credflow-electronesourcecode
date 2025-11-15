const {ipcRenderer} = require('electron');

document.addEventListener("DOMContentLoaded",function(){
    const version = document.getElementById('version');
    ipcRenderer.send('app_version');
    ipcRenderer.on('app_version', (event, arg) => {
        ipcRenderer.removeAllListeners('app_version');
        version.innerText = 'Version ' + arg.version;
    });

    let pTag  = document.getElementById('contents');

    ipcRenderer.on('message',function(event,text){
        let str = `Message from updater : ${text}`;
        pTag.innerText = str;

    });

});