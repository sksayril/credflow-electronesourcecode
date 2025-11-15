const {app,ipcMain} = require('electron');
const {autoUpdater} = require('electron-updater');
const AutoLaunch = require('auto-launch');
const log = require('electron-log');
const sentry = require('@sentry/electron');
require('dotenv').config({path : __dirname + '/.env'});
const fs = require('fs');
const axios = require("./utilities/axiosRequest");
const { sendAppStatus } = require('./utilities/status');
const pathVar = require('path');
sentry.init({dsn : process.env.SENTRY_DSN});
const {
    stopSubsequentSync,
    subsequentSync,
    fetchTallyConnectionStatusIntervalFunction,
    startVoucherSync,
    stopVoucherSync,
    licenseStatus
} = require('./utilities/jobs');
const {initiateBusySync, startDumbManualSync} = require('./utilities/syncFunctions');
const {createNotification} = require('./utilities/notification');
const {
    getTallyConnectionStatus,
    setTallyConnectionStatus,
    getCompaniesDone,setCompaniesDone,
    getCompaniesNotDone,setCompaniesNotDone,
    getCurrentCompany,setCurrentCompany,
    getErrorInManualSync,setErrorInManualSync,
    getIsSyncDone,setIsSyncDone, setIsManual, setIsManualVoucher, setSendLogsQueue
} = require('./utilities/globalVariables');
const { sendLogs } = require('./utilities/sendlogs');
const { addCompanyRequest, listAllCompanies, currentUser, deleteCompany, login, logout, changeOrgName, getGeneratedReceipts } = require('./utilities/browserRequests');
const { updateSettingsInServer, readSettings, updateSettings } = require('./utilities/updateSettings');
const {updateCredentials } = require('./utilities/browserRequests');
const Queue = require('./utilities/queue');
const { checkBusyConnection, checkBusyDllConnection } = require('./api/busyApi');
let iconPath = pathVar.join(__dirname,'icons/trayIcon.png');
log.transports.console.format = '{h}:{i}:{s} {text}';

const { spawn } = require('child_process');
const path = require('path');

const extrasFolder = path.join(__dirname, 'extras');
let dbServiceProcess;
let dllServiceProcess;
let dbServiceVersion = '32';

function runDbService(version="32") {
    const fileName = version == "32" ? 'busyDbService.exe' : 'busyDbService64.exe'
    const exeFilePath = path.join(extrasFolder.replace('\app.asar',''), fileName);
    try{
        if(dbServiceProcess){
            log.info("Killed old DBService ",dbServiceVersion)
            dbServiceProcess.kill()
        }
        
        dbServiceVersion = version
        log.info("Start DBService ",version)
        dbServiceProcess = spawn(exeFilePath);
        dbServiceProcess.on('error', (error) => {
            log.error(`[DBService]: Error running ${exeFilePath}: ${error}`);
        });
    } catch(err){
        log.error(`[DBService]: Error Start ${exeFilePath}: ${err?.stack || err.message}`);
    }
}


function runDllService() {
    const fileName = 'busyDllService.exe';
    const exeFilePath = path.join(extrasFolder.replace('\app.asar',''), fileName);
    try{
        log.info("Start DllService ")
        dllServiceProcess = spawn(exeFilePath);
        dllServiceProcess.on('error', (error) => {
            log.error(`[DllService]: Error running ${exeFilePath}: ${error}`);
        });
    } catch(err){
        log.error(`[DllService]: Error Start ${exeFilePath}: ${err?.stack || err.message}`);
    }
}


autoUpdater.logger = log;
app.disableHardwareAcceleration()

let mainWindow = null;
let notConnectedSetTimeout = null;
const createWindow = async (startMinimized) => {
    mainWindow = require('./mainWindow.js');
    let url = `./views`;
    require('./routes/index');
    
    if(notConnectedSetTimeout) clearTimeout(notConnectedSetTimeout);
    if(startMinimized) mainWindow.hide();

    const version = require("./package.json").version;
    process.env.APP_VERSION = version;
    let path = app.getPath('userData');
    process.env.BASE_PATH = path;
    let sendLogsQueue = new Queue();
    setSendLogsQueue(sendLogsQueue);

    //here you can also read the setting file to load ip and port into environment variables..
    const currentsettings = await readSettings(path);
    try{
        checkBusyConnection().then(res => {
            log.error(`[DBService]: Already running`);
            
        }).catch(err =>{
            runDbService(currentsettings?.dbService.toString());
        })
    }catch(err){
        runDbService(currentsettings?.dbService.toString());
    }

    try{
        checkBusyDllConnection().then(res => {
            log.error(`[DllService]: Already running`);
            
        }).catch(err =>{
            runDllService();
        })
    }catch(err){
        runDllService();
    }

    updateDesktopAppVersion({'appVersion':process.env.APP_VERSION});
    if(process.env.NODE_ENVIRONMENT == 'production'){
        log.info('Auto update check Interval added')
        setInterval(() => autoUpdater.checkForUpdatesAndNotify(), 1000 * 60 * 60 * (Number(process.env.UPDATE_CHECK_INTERVAL) || 3));  // 1 hour... // Test for slow net..
    }

    try {
        updateSettingsInServer(currentsettings);
    } catch (err) {
        sendLogs({
            message: `Error syncing settings to server: ${err.message}`
        });
    }
       //first call function and then create the interval..
       fetchTallyConnectionStatusIntervalFunction(setTallyConnectionStatus,mainWindow);
       //setting tally connection interval..
       setInterval(fetchTallyConnectionStatusIntervalFunction,30000,setTallyConnectionStatus,mainWindow);

       sendAppStatus();

        //read file and bypass here...
        fs.readFile(pathVar.join(path,"\\app_files\\login.txt"),"utf-8",(err,data) => {
            if(err)
            {
                log.error("Error here"); // to be removed later on..
                log.error("Error in reading token from directory "+ path + "\\app_files\\login.txt = "+err.message);
                url += `/login.html`;
                mainWindow.loadFile(url);

                if(startMinimized)
                    createNotification("You are not logged into CredFlow , log in to start sync",null,iconPath);
            }
            else
            {
                const accessToken = data.split(":")[0];
                let t = accessToken;
                axios({
                    method: "get",
                    url: `${process.env.MJOLNIR_URL}/organization/list-all`,
                    headers: {
                        'Content-Type' : 'application/json',
                        'api_source': 'desktop',
                        'platform': "Rainbow",
                        'Authorization': accessToken
                    },
                    path
                }).then((response) => {
                    const { data = [] } = response;
                    if (!process.env.accountingSoftware){
                        url += `/chooseAccounting.html`;
                    }else if(!process.env.accountingSoftwareDB && process.env.accountingSoftware == 'busy'){
                        url += `/chooseAccountingDB.html`;
                    }
                    else if(data.length > 0)
                    {
                        url += `/myCompanies.html`;
                    }
                    else {
                        url += `/addCompany.html`;
                    }
                    mainWindow.loadFile(url);
                    if(process.env.syncType === 'auto')
                        createNotification("Starting Busy Sync in background..",null,iconPath);

                }).catch((err) => {

                    sendLogs({ 
                        message: `Error in fetching organizations after launch =  ${err.message}`
                    });

                    url += `/login.html`;
                    mainWindow.loadFile(url);

                    if(err.code === 'ECONNREFUSED' || err.code === 'ETIMEDOUT' || err.code === 'ENETUNREACH' || err.code === 'ECONNRESET' || err.code === 'ENOTFOUND')
                    {

                        createNotification("CredFlow Server not reachable",null,iconPath);
                    }
                    else
                    {
                        createNotification("You are not logged into CredFlow | Log in to start sync",null,iconPath);
                    }
                });
            }
        });
        startSubsequentSync();
};


const updateDesktopAppVersion = async (data) => {
    try{

        let path = app.getPath('userData');
        const authorization = fs.readFileSync(pathVar.join(path,"\\app_files\\login.txt"),"utf-8");
        const accessToken = authorization.split(":")[0];

        return new Promise((resolve,reject) => { 
            axios({ method: "post", 
                url: process.env.ENDPOINT + "/api/user/updateDesktopAppVersion/desktop", 
                headers: {
                    'Content-Type': 'application/json',
                    'api_source': 'desktop',
                    'platform': "Rainbow",
                    'Authorization': accessToken
                },
                data,
                path
            }).then((res) => {
                log.info('dektopAppUpdate API data updated');
                resolve(res.data);
            }).catch((err) => {
                // log.info('Error in dektopAppUpdate API => ');
                sendLogs({
                    message: `Error in dektopAppUpdate API => ${err.message}`
                });
                reject(err);
            });
        });

    }
    catch(err){
        sendLogs({
            message: `Error in updateDesktopAppVersion => ${err.message}`
        })
        return null;
    }
}




/**********_________________ APP EVENTS _________________**************/

let singleInstance = app.requestSingleInstanceLock();
if(!singleInstance)
{
    app.quit();
}
else
{
    app.on('second-instance',(event,commandLine,workingDirectory)=>{
        if(mainWindow)
        {
            if(mainWindow.isMinimized())
            {
                mainWindow.restore();
                mainWindow.focus();
            }

            if(!mainWindow.isVisible())
            {
                mainWindow.show();
                mainWindow.focus();
            }
        }
    });

    app.on('certificate-error',(event,webContents, url, error, certificate, callback) => {
        event.preventDefault();
        callback(true);
    });

    app.on('ready',function(){
        //auto launch on startup..
        let autoLaunch = new AutoLaunch({
           name : 'CredFlow',
           path : app.getPath('exe'),
           isHidden : true
        });
        autoLaunch.enable();
        autoLaunch.isEnabled().then((enabled) =>{
            if(enabled)
            {
                return;
            }
            autoLaunch.enable();
        } ).catch((err) => {
            sendLogs({
                message: `cannot auto launch application = ${err.message}`
            })
        });

        let startMinimized = (process.argv || []).indexOf('--hidden') !== -1;

        if(startMinimized === true)
        {
            log.info("App is started by auto launch..");
        }
        else
        {
            log.info("App is started by user..");
        }

        createWindow(startMinimized); //pass hide true or false..
    });

    app.on('before-quit', () => {
        if (dbServiceProcess) {
            dbServiceProcess.kill();
            dllServiceProcess.kill();
        }
    });
}

const startSubsequentSync = (event) => {
    try
    {
        //call the function ..
        subsequentSync(0);
        if(event)
            event.reply('start_subsequent_sync',{
                started : true
            });
    }
    catch(ex)
    {
        sendLogs({
            message: `Subsequent sync cannot start = ${ex.message}`
        })
        if(event)
            event.reply('start_subsequent_sync',{
                started : false
            });
    }
};




/************__________________ IPC MAIN EVENTS ____________________*************/
ipcMain.on('updateEnv', (event)=>{
    const data = { 
        accountingSoftware: process.env.accountingSoftware,
        accountingSoftwareDB: process.env.accountingSoftwareDB,
        syncType: process.env.syncType,
        APP_VERSION: app.getVersion(),
        BUSY_APP_LATEST_DOWNLOAD_URL: process.env.BUSY_APP_LATEST_DOWNLOAD_URL,
        IS_FORCE_UPDATE: process.env.IS_FORCE_UPDATE ? true : false
    }
    event.reply('updateEnv',data);
});
ipcMain.on('app_version',(event)=>{
    event.reply('app_version',{version:app.getVersion(), buildVersion:process.env.BUILD_VERSION});
});
ipcMain.on("getAppPath", (event, args) => {
    event.reply("getAppPath", app.getPath('userData'));
});
ipcMain.on("tallyConnectionStatus2",(event,args) => {
    let obj = getTallyConnectionStatus();
    event.reply("tallyConnectionStatus2",obj);
});
ipcMain.on("accountingSoftwareConnectionStatus",(event,args) => {
    checkBusyConnection().then(res => {
        event.reply("accountingSoftwareConnectionStatus",{
            isConnected: true,
            isEducationalMode: false
        });
    }).catch(err =>{
        event.reply("accountingSoftwareConnectionStatus",{
            isConnected: false,
            isEducationalMode: false
        });
    })
    
});

ipcMain.on('initiate_busy_sync',(event,arg)=>{

    const syncEnv = {
        IP: process.env.IP,
        port: process.env.port,
        isZipSync: process.env.isZipSync,
        accountingSoftware: process.env.accountingSoftware,
        accountingSoftwareDB: process.env.accountingSoftwareDB,
        busyPath : process.env.busyPath,
        busyDatabasePath : process.env.busyDatabasePath
    };

    initiateBusySync(arg.companyDetailsArr, syncEnv, mainWindow);

    event.sender.send("initiate_busy_sync_response",{
        message : `${process.env.accountingSoftware} Sync Initiated . Please wait while we sync your data from ${process.env.accountingSoftware} to CredFlow`
    });
   
});
ipcMain.on('token_changed_or_expired',(event,arg)=>{
   //send notification to user that password has been changed . please login again to sync data...
   createNotification("We detected your password has been changed | Please login again to continue syncing data..",null,iconPath);
   mainWindow.load('./views/login.html');
});

ipcMain.on('setManualSync',(event,args) => {
    setIsManual(args)
});

ipcMain.on('updateSettingsInServer',(event,args) => {
    updateSettingsInServer(args);
});

ipcMain.on('sendLogs', (event,args) => {
    sendLogs(args);
})

ipcMain.on('start_subsequent_sync',(event,args) => {
//     log.info("Starting subsequent sync");
//    startSubsequentSync(event);
});
ipcMain.on('stop_subsequent_sync',(event,args) => {
    try
    {  
        setIsManual(true);
        //call something to stop subsequent sync..
        log.info("Stopping subsequent sync");
        event.reply('stop_subsequent_sync',{
            stopped : true
        });
    }
    catch(ex)
    {
        sendLogs({
            message: `Subsequent sync cannot stop = ${ex.message}`
        })
        event.reply('stop_subsequent_sync',{
            stopped : false
        });
    }
});
ipcMain.on('setIsManualVoucher', (event, args) => {
    setIsManualVoucher(args);
})

startVoucherSync(0);

ipcMain.on('start_voucher_sync',(event,args) => {
   log.info("Starting Voucher Sync ..");
});

ipcMain.on('logout',(event,args)=>{
   try
   {
    let path = app.getPath('userData');
    const authorization = fs.readFileSync(path + "\\app_files\\login.txt", "utf8");
        const accessToken = authorization.split(":")[0];
       log.info("logging out");
       //clear all queues and intervals ...
       stopSubsequentSync();
       stopVoucherSync();
       axios({
           method: 'get',
           url : process.env.ODIN_URL+"/logout",
            headers : {
                'Content-Type': 'application/json',
                'api_source': 'desktop',
                'platform': "Rainbow",
                'Authorization': accessToken
            },
            path
       }).then((res) => {
           log.info("successfully logged out");
           //now delete file..
           fs.unlink(app.getPath('userData')+"\\app_files\\login.txt",(err) => {
              if(err)
                  log.error("Cannot delete token file.. = "+err.message);
           });
           mainWindow.loadFile('./views/login.html');

       }).catch((err) => {
           log.error("Unable to log out from server = "+err.message);
           mainWindow.webContents.send('logoutMessage',{
               message : err.code === 'ECONNREFUSED' || err.code === 'ETIMEDOUT' ? "Cannot Contact CredFlow Server" : "Unable to logout , some error occurred at server"
           });
       });
   }
   catch(ex)
   {
       log.error("Error in clearing sync Object = "+ex.message);
   }
});
ipcMain.on('start_manual_sync',async (event,args) => {

    log.info("Starting Manual Sync..");
    const isNewSyncAlgo = process.env.isNewSync === "true";
    const zipSync = process.env.isZipSync == 'true';
    await startDumbManualSync(args.selectedCompanies, isNewSyncAlgo, zipSync, ipcMain);
    
});

ipcMain.on('manual_sync_status',(event,args) => {
    event.reply('manual_sync_status',{
        progressPercentage: process.env.SYNC_PROGRESS_PERCENTAGE || 0,
        currentCompany : getCurrentCompany(),
        isSyncDone : getIsSyncDone(),
        errorInManualSync : getErrorInManualSync(),
        companiesDone : getCompaniesDone(),
        companiesNotDone : getCompaniesNotDone(),
    });
});
ipcMain.on('reset_manual_sync_variables',(event,args) => {
        log.info("Resetting manual sync params");
        setCurrentCompany("");
        setCompaniesDone([]);
        setCompaniesNotDone([]);
        setIsSyncDone(false);
        setErrorInManualSync(false);
});
ipcMain.on('sync_voucher',async (event,args) => {
    event.reply('sync_voucher',ans);
});

ipcMain.on('addCompanyRequest', async(event)=>{
    let path = app.getPath('userData');
    let ans = await addCompanyRequest(path);
    event.reply('addCompanyRequest',ans);
});

ipcMain.on('listAllCompanies', async (event)=>{
    let path = app.getPath('userData');
    let ans = await listAllCompanies(path);
    event.reply("listAllCompanies",ans)
});

ipcMain.on('currentUser', async(event)=>{
    let path = app.getPath('userData');
    let ans = await currentUser(path);
    event.reply('currentUser',ans);
});
ipcMain.on('getTallyLicenseDetails', async(event)=>{
    let result = await licenseStatus()
    event.reply('getTallyLicenseDetails', {isEducationalMode:!result});
});
ipcMain.on('deleteCompany', async(event, args)=>{
    let path = app.getPath('userData');
    let ans = await deleteCompany(path, args);
    event.reply('deleteCompany',ans);
});

ipcMain.on('companyCredUpdate', async(event, args)=>{
    let path = app.getPath('userData');
    const ans = await updateCredentials(path, args.companyIdentifier, args.username, args.password, args.companyCode);
    event.reply('companyCredUpdate',ans);
});


ipcMain.on('getGeneratedReceipts', async(event)=>{
    let path = app.getPath('userData');
    let ans = await getGeneratedReceipts(path);
    event.reply('getGeneratedReceipts',ans);
})

ipcMain.on('loginRequest', async(event, args)=>{
    let path = app.getPath('userData');
    let ans = await login(path, args);
    event.reply('loginRequest',ans);
})

ipcMain.on('logoutRequest', async(event)=>{
    let path = app.getPath('userData');
    let ans = await logout(path);
    event.reply('logoutRequest',ans);
})

ipcMain.on('changeOrgName', async(event, args)=>{
    let path = app.getPath('userData');
    let ans = await changeOrgName(path, args);
    event.reply('changeOrgName',ans);
})

ipcMain.on('getSettings', async(event)=>{
    let path = app.getPath('userData');
    let ans = await readSettings(path);
    event.reply('getSettings',ans);
})

ipcMain.on('setSettings', async(event, args)=>{
    const settings = JSON.parse(args);
    if(settings.dbService.toString() != dbServiceVersion){
        runDbService(settings.dbService.toString())
    }
    let ans = await updateSettings(args);
    event.reply('setSettings',ans);
})

ipcMain.on("accountingSoftware", async(event,args) => {
        await updateSettings(JSON.stringify({"accountingSoftware": "busy"}));
        mainWindow.loadFile("./views/chooseAccountingDB.html");
})

ipcMain.on("accountingSoftwareDB", async(event,args) => {
    if (args == "msAccess"){
        await updateSettings(JSON.stringify({"accountingSoftwareDB": "msAccess"}))
    } else {
        await updateSettings(JSON.stringify({"accountingSoftwareDB": "msSql"}));
    }
    mainWindow.loadFile("./views/addCompany.html");
})

/***************_______________ AUTO UPDATER  EVENTS ____________________*****************/

autoUpdater.on('checking-for-update',()=>{
    log.info('Checking for update...');
});
autoUpdater.on('update-available',(info)=>{
    log.info('A new version of CredFlow is available');
    createNotification("CredFlow has evolved","A new update is available",iconPath);
});
autoUpdater.on('update-not-available',(info)=>{
    log.info('update not available');
});
autoUpdater.on('error',(err)=>{
    log.info(`Error in auto updater : ${err.message}`);
});
autoUpdater.on('update-downloaded', async (info)=>{
    log.info('update Downloaded ; will quit now');
    createNotification("Update Downloaded","Restarting CredFlow to install latest changes",iconPath);
    app.isQuiting = true;    // check to tell app that it has to quit , not go into background..
    autoUpdater.quitAndInstall();
});


