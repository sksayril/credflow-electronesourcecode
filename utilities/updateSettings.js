const fs = require('fs');
const fsPromises = fs.promises;
const pathVar = require('path');
const { sendLogs } = require('./sendlogs');
const log = require('electron-log');
const { fetchUserPath } = require('./helper');
const axios = require('./axiosRequest');
const { fetchAccessToken } = require('./helper');
const { setIsManual, setIsManualVoucher } = require('./globalVariables');

const readSettings = async (path) => {
    //read settings file
    return fsPromises
        .readFile(pathVar.join(path, '\\app_files\\settings'), 'utf-8')
        .then((data) => {
            data = JSON.parse(data);
            //Loading default env variables
            loadInEnv(defaultSettings);

            //Loading env variables from settings file
            loadInEnv(data);

            if (data.syncType == 'auto') {
                setIsManual(false);
            } else {
                setIsManual(true);
            }

            if (data.isAutoImportVouchers.toString() == 'true') {
                setIsManualVoucher(false);
            } else {
                setIsManualVoucher(true);
            }

            return {
                IP: data.IP || 'http://localhost',
                port: data.port || 9000,
                syncFreq: data.syncFreq || 30,
                syncFreqVoucher: data.syncFreqVoucher || 5,
                syncType: data.syncType || 'auto',
                isAutoImportVouchers: data.isAutoImportVouchers || 'true',
                isNewSync: data.isNewSync || 'true',
                isEwayBillEnabled: data.isEwayBillEnabled || 'false',
                deleteVoucherSyncFreq: data.deleteVoucherSyncFreq || 240,
                chunkSize: data.chunkSize || 5000,
                delayTime: data.delayTime || 0,
                isZipSync: data.isZipSync || 'true',
                customHost: data.customHost || '',
                customPort: data.customPort || '123',
                isHTTPS: data.isHTTPS || 'true',
                isProxyPasswordRequired: data.isProxyPasswordRequired || 'false',
                proxyUserName: data.proxyUserName || '',
                proxyPassword: data.proxyPassword || '',
                isProxyEnabled: data.isProxyEnabled || 'false',
                isProxyEnabledTally: data.isProxyEnabledTally || 'false',
                accountingSoftware: 'busy',
                accountingSoftwareDB: data.accountingSoftwareDB || '',
                busyPath: data.busyPath || 'C:/BusyWin',
                busyDatabasePath: data.busyDatabasePath || 'C:/BusyWin/DATA',
                useThread: data.useThread || 'true',
                dbService: data.dbService || '32',
                sqlServer: data.sqlServer || '',
                sqlUsername: data.sqlUsername || '',
                sqlPassword: data.sqlPassword || '',
                DATA_FETCH_MODE: data.DATA_FETCH_MODE || '',
                busyDllName: data.busyDllName || '',
                busyVersion: data.busyVersion || 21
            };
        })
        .catch((err) => {
            sendLogs({
                message: `Cannot read from settings file , falling back to usual error .. = ${err.message}`
            });
            process.env.IP = 'http://localhost';
            process.env.port = 9000;
            process.env.syncFreq = 30;
            process.env.syncFreqVoucher = 5;
            process.env.syncType = 'auto';
            process.env.isAutoImportVouchers = true;
            process.env.isNewSync = true;
            process.env.isEwayBillEnabled = false;
            process.env.deleteVoucherSyncFreq = 240;
            process.env.chunkSize = 3000;
            process.env.delayTime = 300;
            process.env.isZipSync = false;
            process.env.isProxyEnabled = false;
            process.env.busyDllName = '';
            process.env.busyVersion = 21;
            process.env.useThread = 'true';
            process.env.dbService = '32';
            process.env.DATA_FETCH_MODE = ''
            writeSettings(defaultSettings, path);
            return {};
        });
};

const writeSettings = async (settings, path) => {
    sendLogs({
        message: `settings.busyDatabasePath: ${settings.busyDatabasePath} === process env path: ${process.env.busyDatabasePath}`
    });
    settings = {
        IP: settings.IP || process.env.IP,
        port: settings.port || process.env.port,
        syncFreq: settings.syncFreq || process.env.syncFreq,
        syncFreqVoucher: settings.syncFreqVoucher || process.env.syncFreqVoucher,
        syncType: settings.syncType || process.env.syncType,
        isAutoImportVouchers:
            (settings.isAutoImportVouchers && settings.isAutoImportVouchers.toString()) ||
            process.env.isAutoImportVouchers,
        isNewSync: (settings.isNewSync && settings.isNewSync.toString()) || process.env.isNewSync,
        isEwayBillEnabled:
            (settings.isEwayBillEnabled && settings.isEwayBillEnabled.toString()) || process.env.isEwayBillEnabled,
        deleteVoucherSyncFreq: settings.deleteVoucherSyncFreq || process.env.deleteVoucherSyncFreq,
        chunkSize: settings.chunkSize || process.env.chunkSize,
        delayTime: (settings.delayTime && settings.delayTime.toString()) || process.env.delayTime.toString(),
        isZipSync: (settings.isZipSync && settings.isZipSync.toString()) || process.env.isZipSync,
        customHost: settings.customHost || process.env.customHost,
        customPort: settings.customPort || process.env.customPort,
        isHTTPS: (settings.isHTTPS && settings.isHTTPS.toString()) || process.env.isHTTPS,
        isProxyPasswordRequired:
            (settings.isProxyPasswordRequired && settings.isProxyPasswordRequired.toString()) ||
            process.env.isProxyPasswordRequired,
        proxyUserName: settings.proxyUserName || process.env.proxyUserName,
        proxyPassword: settings.proxyPassword || process.env.proxyPassword,
        isProxyEnabled: (settings.isProxyEnabled && settings.isProxyEnabled.toString()) || process.env.isProxyEnabled,
        isProxyEnabledTally:
            (settings.isProxyEnabledTally && settings.isProxyEnabledTally.toString()) ||
            process.env.isProxyEnabledTally,
        accountingSoftware: 'busy',
        accountingSoftwareDB: settings.accountingSoftwareDB || process.env.accountingSoftwareDB,
        busyPath: settings.busyPath || process.env.busyPath,
        busyDatabasePath: settings.busyDatabasePath || process.env.busyDatabasePath,
        busyDllName: settings.busyDllName || process.env.busyDllName,
        busyVersion: settings.busyVersion || process.env.busyVersion,
        useThread: settings.useThread || process.env.useThread,
        dbService: settings.dbService || process.env.dbService,
        sqlUsername: settings.sqlUsername || process.env.sqlUsername,
        sqlPassword: settings.sqlPassword || process.env.sqlPassword,
        sqlServer: settings.sqlServer || process.env.sqlServer,
        DATA_FETCH_MODE: settings.DATA_FETCH_MODE || process.env.DATA_FETCH_MODE
    };

    const text = JSON.stringify(settings, null, 4);
    if (settings.syncType == 'auto') {
        setIsManual(false);
    } else {
        setIsManual(true);
    }

    if (settings.isAutoImportVouchers.toString() == 'true') {
        setIsManualVoucher(false);
    } else {
        setIsManualVoucher(true);
    }

    try {
        if (!fs.existsSync(path + '\\app_files')) {
            await fsPromises.mkdir(path + '\\app_files');
        }
    } catch (err) {
        sendLogs({
            message: `Error creating app_files folder: ${err.message}`
        });
    }

    return fsPromises
        .writeFile(path + '\\app_files\\settings', text)
        .then(() => {
            loadInEnv(settings);
            return true;
        })
        .catch((err) => {
            sendLogs({
                message: `Error writing settings to file: ${err.message}`
            });
            throw new Error('Error writing settings to file');
        });
};

const updateSettings = async (settings, saveServer = true) => {
    try {
        const path = await fetchUserPath();
        const currSettings = await readSettings(path);
        settings = JSON.parse(settings);
        for (const setting in settings) {
            currSettings[setting] = settings[setting];
            process.env[setting] = settings[setting];
        }
        await writeSettings(currSettings, path);
        if (saveServer) {
            await updateSettingsInServer(currSettings);
        }
        log.info('Settings saved successfully');
        return { error: null, data: true };
    } catch (err) {
        console.error(err);
        return { error: err.message, data: false };
    }
};

const updateSettingsInServer = async (settings) => {
    const accessToken = await fetchAccessToken();
    return axios({
        method: 'POST',
        url: `${process.env.BIFROST_URL}/instructions/update-settings`,
        headers: {
            'Content-Type': 'application/json',
            api_source: 'desktop',
            platform: 'Rainbow',
            Authorization: accessToken
        },
        data: { data: settings }
    })
        .then((res) => res)
        .catch((err) => {
            sendLogs({
                message: `Error syncing settings to server: ${err.message}`
            });
            throw new Error('Error syncing settings to server');
        });
};

const loadInEnv = (settings) => {
    for (const setting in settings) {
        process.env[setting] = settings[setting];
    }
};

const defaultSettings = {
    IP: process.env.IP || 'http://localhost',
    port: process.env.port || 9000,
    syncFreq: process.env.syncFreq || 30,
    syncFreqVoucher: process.env.syncFreqVoucher || 5,
    syncType: process.env.syncType || 'auto',
    isAutoImportVouchers: process.env.isAutoImportVouchers || 'true',
    isNewSync: process.env.isNewSync || 'true',
    isEwayBillEnabled: process.env.isEwayBillEnabled || 'false',
    deleteVoucherSyncFreq: process.env.deleteVoucherSyncFreq || 240,
    chunkSize: process.env.chunkSize || 5000,
    delayTime: process.env.delayTime || 0,
    isZipSync: process.env.isZipSync || 'true',
    customHost: process.env.customHost || '',
    customPort: process.env.customPort || '123',
    isHTTPS: process.env.isHTTPS || 'true',
    isProxyPasswordRequired: process.env.isProxyPasswordRequired || 'false',
    proxyUserName: process.env.proxyUserName || '',
    proxyPassword: process.env.proxyPassword || '',
    isProxyEnabled: process.env.isProxyEnabled || 'false',
    isProxyEnabledTally: process.env.isProxyEnabledTally || 'false',
    accountingSoftware: 'busy',
    accountingSoftwareDB: process.env.accountingSoftwareDB || '',
    busyPath: process.env.busyPath || 'C:/BusyWin',
    busyDatabasePath: process.env.busyDatabasePath || 'C:/BusyWin/DATA',
    useThread: process.env.useThread || 'true',
    dbService: process.env.dbService || '32',
    sqlServer: process.env.sqlServer || '',
    sqlUsername: process.env.sqlUsername || '',
    sqlPassword: process.env.sqlPassword || '',
    DATA_FETCH_MODE: process.env.DATA_FETCH_MODE || '',
    busyVersion: process.env.busyVersion || 21,
    busyDllName: process.env.busyDllName || '',
};

module.exports = {
    readSettings,
    updateSettings,
    updateSettingsInServer
};
