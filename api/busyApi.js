const path = require('path');
const moment = require("moment-timezone");
const log = require("electron-log");
const { promises: { readdir } } = require('fs');
const fork = require('child_process').fork;
const request = require("../utilities/request");
const axios = require('../utilities/axiosRequest');
const { fetchAccessToken, fetchUserPath } = require('../utilities/helper');
const { updateSettings, readSettings } = require('../utilities/updateSettings');
const { BUSY_SYNC } = require('@credflow/tesseract');
const { sendLogs } = require('../utilities/sendlogs');
const fs = require('fs');

log.transports.console.format = '{h}:{i}:{s} {text}';



async function getCompanyDetails(data) {
    data.busyDatabase = 1;
    if (data.accountingSoftwareDB == 'msSql') data.busyDatabase = 2;
    if (process.env.DATA_FETCH_MODE == 'DLL_API') data.fetchType = 'DLL_API';

    const result = await BUSY_SYNC.getActiveCompanies(data);
    if(result.errorMessage){
        log.error("Data => ", {data, result })
        throw new Error(result.errorMessage)
    }
    return result.data || []
}

async function reverseSync(data, type = '') {
    /*
    busyPath, //env
    busyDatabase, //env diff
    sqlServer, //env
    sqlUsername, //env
    sqlPassword, //env
    accessDataPath, //env
    */
    data.busyDatabase = 1;
    if (data.accountingSoftwareDB == 'msSql') data.busyDatabase = 2;

    const result = await BUSY_SYNC.voucherReverseSync(data);
    if(result.errorMessage){
        log.error("Data => ", {data, result });
    }

    return { lineError: result.errorMessage || '', erp: 'busy' };
}
const deleteTmpBdsFile = async () => {
    try {
        console.log("deleteTmpBdsFile function called");
        // Specify the directory containing the files
        const userPath = fetchUserPath();
        const settings = await readSettings(userPath);
        fs.readdir(settings.busyPath, (err, files) => {
            if (err) {
                sendLogs({
                    message: `Unable to scan directory:  ${err}`
                })
                return;
            }
            // Loop through each file
            files.forEach((file) => {
                // Check if the file matches the pattern but is not 'tmp1.bds'
                if (file.match(/^\$tmp\d+\.bds$/) && file !== '$tmp1.bds') {

                    const filePath = path.join(settings.busyPath, file);

                    // Delete the file
                    fs.unlink(filePath, (err) => {
                        if (err) {
                            sendLogs({
                                message: `Error deleting file: ${file}: ${err}`
                            })
                        } else {
                            log.info(`Deleted file: ${file}`)
                        }
                    });
                }
            });
        });
    } catch (err) {
        sendLogs({
            message: `Error while syncing vouchers: ${err.message}`
        });
    }
};
async function getFullSyncData(data) {
    data.busyDatabase = 1;
    if (data.accountingSoftwareDB == 'msSql') data.busyDatabase = 2;
    const result = await getBusyData('getFullSyncData', data);
    return result;
}

async function getNewSyncData(data) {

    data.busyDatabase = 1;
    if (data.accountingSoftwareDB == 'msSql') data.busyDatabase = 2;
    data.voucherAlterDate = moment(parseInt(data.lastAlterTime)).tz('Asia/Kolkata').format('DD-MMM-YY HH:mm:ss');

    const result = await getBusyData('getNewSyncData', data);
    return result;
}

async function checkBusyConnection() {
    return new Promise((resolve, reject) => {
        request("get", `http://localhost:13258/ping`, null, {})
            .then((res) => {
                resolve(res.data);
            })
            .catch((err) => reject(err));
    });
}


async function checkBusyDllConnection() {
    return new Promise((resolve, reject) => {
        request("get", `http://localhost:13259/ping`, null, {})
            .then((res) => {
                resolve(res.data);
            })
            .catch((err) => reject(err));
    });
}

async function getDirectories(source) {
    return (await readdir(source, { withFileTypes: true }))
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name)
}

async function getPreSyncCheck(data) {
    const accessToken = await fetchAccessToken();
    const body = {
        currentAppType: 'PORT_LESS', 
        currentAppVersion:  process.env.APP_VERSION,
        oldDllName: process.env.busyDllName,
        osVersion: process.getSystemVersion(),
        platform: process.platform,
        arch: process.arch,
        memoryInfo: process.getSystemMemoryInfo(),
        ...data
    }
    return new Promise((resolve, reject) => {
        axios({
            method: 'post',
            url: `${process.env.BIFROST_URL}/get-pre-sync-data`,
            headers: {
                'Content-Type': 'application/json',
                api_source: 'desktop',
                platform: 'Rainbow',
                Authorization: accessToken
            },
            data:body
        })
        .then((response) =>{
                resolve(response.data)
        })
        .catch((err) => {
            reject(err.message);
        });
    });
}


async function getBusyData(method, data) {
    process.env.SYNC_PROGRESS_PERCENTAGE = 0;
    const useThread = process.env.useThread != undefined ? process.env.useThread : "true";

    data.busyPath = process.env.busyPath;
    data.dllPath = `${process.env.busyPath}/SYSTEM/CredFlowBusyIntegration.dll`;
    data.busyUsername =  data.busyUsername || "Busy"
    data.busyPassword = data.busyPassword || "Busy"
    if (process.env.DATA_FETCH_MODE == 'DLL_API') data.fetchType = 'DLL_API';


    let hash = "";
    if (method == 'getFullSyncData' || method == 'getNewSyncData') {
        const{ dynamicSeparators, forceUpdate, settings, accessPassword, syncHashs, busyDllName, syncType, busyVersion }= await getPreSyncCheck({
            organizationId: data.organizationId,
            syncType: method == 'getFullSyncData' ? 'FULL' : 'NEW'
        })
        process.env.busyDllName = busyDllName;
        process.env.busyVersion = busyVersion;
        if(forceUpdate.shouldForceUpdate){
            process.env.IS_FORCE_UPDATE = true
            process.env.BUSY_APP_LATEST_DOWNLOAD_URL = forceUpdate.appDownloadUrl
        }

        let isForced = false;
        if(syncType){
            if(syncType == 'FULL' &&  method == 'getNewSyncData'){
                method = 'getFullSyncData'
                isForced = true
            }
        }
        

        if (settings){
            updateSettings(JSON.stringify(settings), false);
            if(!isForced && settings.isNewSync.toString() == "false"){
                isForced = method != "getFullSyncData" ? true : false;
                method = 'getFullSyncData'
            }
        }
        
        if(isForced){
            log.error("Sync: ",JSON.stringify({ isNewSync: settings.isNewSync, method, isForced, useThread  }))
        }

        if(syncHashs){
            hash = method == 'getFullSyncData' ? syncHashs['fullSync'] : syncHashs['newSync'];
            if(data?.isManual) hash = "";
        }

        const { XML_FIRST_SEPARATOR, XML_SECOND_SEPARATOR } = dynamicSeparators
        data.firstSeperatorChar = XML_FIRST_SEPARATOR;
        data.secondSeperatorChar = XML_SECOND_SEPARATOR;
        data.sqlServer = process.env.sqlServer;
        data.sqlUsername = process.env.sqlUsername;
        data.sqlPassword = process.env.sqlPassword;
        data.busyVersion = process.env.busyVersion;
        data.busyDllName = process.env.busyDllName ? (process.env.busyDllName == "none" ? "" : process.env.busyDllName) : "";

        if(accessPassword){
            process.env.accessPassword = accessPassword;
            data.accessPassword = accessPassword;
        }
    }

    if(useThread == "true"){
        return new Promise(async (resolve, reject) => {
            const childProcess = fork(path.join(__dirname, '../workers/busy.js'));
            childProcess.send({ method, data })
            childProcess.on('message', output => {
                const {result, progress, type} = output
                if(type == 'PROGRESS') process.env.SYNC_PROGRESS_PERCENTAGE = progress
                else {
                    log.info("data received")
                    if(result.hash == hash){
                        log.info("No Change Found")
                        reject(new Error(`No Change Found`));
                    }
                    if(result.error){
                        log.error("Data => ", { method, data, result: JSON.stringify(result) })
                        reject(new Error(result.errorMessage));
                    }else {
                        resolve(result)
                    }
                }
            });
            childProcess.on('error', err => {
                log.error("Data => ", { method, data, errorMessage: err.message, error: err.stack });
                reject(new Error(err.message));
            });
            childProcess.on('exit', (code) => {
                if (code !== 0) {
                    log.error("Data => ", { method, data, message: `Stopped the Worker Thread with the exit code: ${code}` });
                    reject(new Error(`Some Error Occurred while Syncing. Kindly connect with our customer support`));
                }
            })
        });
    }
    else{
        if(method == 'getFullSyncData'){
            const result = await BUSY_SYNC.getFullSyncData(data);
            if(result.errorMessage){
                log.error("Data => ", { method, data, result: JSON.stringify(result) })
                throw new Error(result.errorMessage)
            }
            if(hash == result.hash){
                log.info("No Change Found")
                throw new Error(`No Change Found`);
            }
            log.info("data received")
            return result
        }
        else if(method == 'getNewSyncData'){
            const result = await BUSY_SYNC.getNewSyncData(data);
            if(result.errorMessage){
                log.error("Data => ", { method, data, result: JSON.stringify(result) })
                throw new Error(result.errorMessage)
            }
            if(hash == result.hash){
                log.info("No Change Found")
                throw new Error(`No Change Found`);
            }
            log.info("data received")
            return result
        }
    }

}

async function getReceiptData(data) {
    data.busyDatabase = 1;
    if (data.accountingSoftwareDB == 'msSql') data.busyDatabase = 2;
    if (process.env.DATA_FETCH_MODE == 'DLL_API') data.fetchType = 'DLL_API';
    
    const result = await BUSY_SYNC.getReceiptSettings(data);
    if(result.errorMessage){
        log.error("Data => ", {data, result })
        throw new Error(result.errorMessage)
    }
    return result.data || []
}

module.exports = {
    getNewSyncData,
    getFullSyncData,
    getCompanyDetails,
    checkBusyConnection,
    checkBusyDllConnection,
    reverseSync,
    getReceiptData,
    deleteTmpBdsFile
}