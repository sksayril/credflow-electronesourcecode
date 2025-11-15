const { app } = require('electron');
const fs = require('fs');
const fsPromises = fs.promises;
const log = require('electron-log');
const pathVar = require('path');
const {getUserPath } = require('./helperFunction');
const {
    setInProgressSendLogs,
    getInProgressSendLogs,
    getSendLogsQueue,
    setSendLogsQueue
} = require('./globalVariables');
const Queue = require('./queue');
let path;

exports.sendLogs = async (data) => {
    log.error(data.message);
    let sendLogsQueue = getSendLogsQueue();
    if (!sendLogsQueue) {
        sendLogsQueue = new Queue();
        setSendLogsQueue(sendLogsQueue);
    }
    const { service, version } = getAppNameAndVersion();
    let senddata = {
        service: service,
        version: version,
        app: 'busy',
        message: data.message,
        timestamp: new Date(),
        type: 'error' //Make it data.type if other types are needed
    };
    sendLogsQueue.enqueue(senddata);
    path = getUserPath();
    const isSendingData = getInProgressSendLogs();
    if (isSendingData) {
        return;
    } else {
        setInProgressSendLogs(true);
        while (!sendLogsQueue.isEmpty()) {
            await consumeAndStoreInLocal(sendLogsQueue);
            await checklocalstorage();
        }
        setInProgressSendLogs(false);
    }
};

const getAppNameAndVersion = () => {
    return { service: app.getName(), version: app.getVersion() };
};

const consumeAndStoreInLocal = async (queue) => {
    let queueData = [];
    while (!queue.isEmpty()) {
        queueData.push(queue.dequeue());
    }
    await storeinlocalstorage(queueData);
};

const clearlocalstorage = async (callback, data) => {
    return fsPromises
        .writeFile(path + '\\app_files\\locallogs.txt', '')
        .then(async () => {
            if (callback) await callback(data);
        })
        .catch((err) => {
            log.error(`Error while clearing locallogs.txt ${err.message}`);
        });
};
const storeinlocalstorage = async (text) => {
    if (!fs.existsSync(path + '\\app_files')) fs.mkdirSync(path + '\\app_files');
    //Truncate if size is big
    try {
        const stats = fs.statSync(path + '\\app_files\\locallogs.txt');
        const sizeInMb = parseInt(stats.size / (1024 * 1024));
        if (sizeInMb > 5) {
            await fsPromises.writeFile(path + '\\app_files\\locallogs.txt', '');
        }
    } catch (err) {
        log.error(err);
    }

    return fsPromises
        .readFile(pathVar.join(path, '\\app_files\\locallogs.txt'), 'utf-8')
        .then((data) => {
            let newtext;
            if (data) {
                data = JSON.parse(data);
                newtext = JSON.stringify([...data, ...text], null, 4);
            } else {
                newtext = JSON.stringify([...text], null, 4);
            }
            fsPromises.writeFile(path + '\\app_files\\locallogs.txt', newtext).catch((err) => {
                log.error(`Error while saving locallogs.txt: ${err.message}`);
            });
        })
        .catch((err) => {
            log.error(`STOREINLOCALSTORAGE: ERROR READING FILE LOCALLOGS: ${err.message}`);
        });
};

const checklocalstorage = async () => {
    let newdata = [];
    return fsPromises
        .readFile(pathVar.join(path, '\\app_files\\locallogs.txt'), 'utf-8')
        .then(async (data) => {
            if (data == '') {
                return;
            }
                data = JSON.parse(data);

            if (newdata.length > 0) {
                await clearlocalstorage(storeinlocalstorage, newdata);
            } else {
                await clearlocalstorage();
            }
            return;
        })
        .catch(async (err) => {
            await fsPromises.writeFile(path + '\\app_files\\locallogs.txt', '');
            log.error(`CHECK LOCAL STORAGE: ERROR READING LOCALLOGS OR NO DATA PRESENT: ${err.message}`);
            return;
        });
};
