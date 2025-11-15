const {ipcRenderer, shell, app, remote  }= require('electron');
window.fs = require("fs");
window.log = require('electron-log');
window.userNotifications = require('./utilities/notification').userNotifications;
window.sentry = require('@sentry/electron');
window.ipcRenderer=ipcRenderer;
window.shell=shell;
window.app = app;
window.remote = remote;
window.sentry.init({dsn : process.env.SENTRY_DSN});
window.log.transports.console.format = '{h}:{i}:{s} {text}';
window.moment = require("moment-timezone");


window.getFolderPath = (defaultPath) => ipcRenderer.invoke('helper:getFolderPath', defaultPath)
