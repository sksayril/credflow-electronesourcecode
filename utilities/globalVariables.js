let syncObject;
let isEducationalMode;

/*******   Manual Sync Global Variables *******/

let currentCompany;
let companiesDone;
let companiesNotDone;
let isSyncDone;
let errorInManualSync;

/******  Voucher Sync Class Variable ******/

let voucherSyncObject;

/*****  Delete Voucher Sync Class Variable ******/

let deleteVoucherSyncObject;

let inProgressSendLogs;
let inProgress;
let isManual;
let isManualVoucher;
let pathUserData;

let sendLogsQueue;

const getCurrentCompany = () => {
    return currentCompany;
};

const setCurrentCompany = (val) => {
    currentCompany = val;
};

const getCompaniesDone = () => {
    return companiesDone;
};

const setCompaniesDone = (val) => {
    companiesDone = val;
};

const getCompaniesNotDone = () => {
    return companiesNotDone;
};

const setCompaniesNotDone = (val) => {
    companiesNotDone = val;
};

const getIsSyncDone = () => {
    return isSyncDone;
};

const setIsSyncDone = (val) => {
    isSyncDone = val;
};

const getErrorInManualSync = () => {
    return errorInManualSync;
};

const setErrorInManualSync = (val) => {
    errorInManualSync = val;
};

/******* ----------------------------- *******/

const getSyncObject = () => {
    return syncObject;
};

const setSyncObject = (val) => {
    syncObject = val;
};

const getVoucherSyncObject = () => {
    return voucherSyncObject;
};

const getDeleteVoucherSyncObject = () => {
    return deleteVoucherSyncObject;
};

const setVoucherSyncObject = (val) => {
    voucherSyncObject = val;
};

const setDeleteVoucherSyncObject = (val) => {
    deleteVoucherSyncObject = val;
};

const getTallyConnectionStatus = () => {
    return {
        isConnected,
        isEducationalMode
    }
};

const setTallyConnectionStatus = (val) => {
    isConnected = val.isConnected;
    isEducationalMode = val.isEducationalMode;
};

const getInProgress = () => {
    return inProgress;
}

const setInProgress = (val) => {
    inProgress = val;
}

const getInProgressSendLogs = () => {
    return inProgressSendLogs;
}

const setInProgressSendLogs = (val) => {
    inProgressSendLogs = val;
}

const getSendLogsQueue = () => {
    return sendLogsQueue;
}

const setSendLogsQueue = (val) => {
    sendLogsQueue = val;
}

const getIsManual = () => {
    return isManual;
}

const setIsManual = (val) => {
    isManual = val;
}

const getIsManualVoucher = () => {
    return isManualVoucher;
}

const setIsManualVoucher = (val) => {
    isManualVoucher = val;
}
const getPathUserdata = () => {
    return pathUserData;
};

const setPathUserdata = (val) => {
    pathUserData = val;
};

module.exports = {
    getSyncObject,
    setSyncObject,
    getTallyConnectionStatus,
    setTallyConnectionStatus,
    getCompaniesDone,
    setCompaniesDone,
    getCompaniesNotDone,
    setCompaniesNotDone,
    getCurrentCompany,
    setCurrentCompany,
    getIsSyncDone,
    setIsSyncDone,
    getErrorInManualSync,
    setErrorInManualSync,
    getVoucherSyncObject,
    setVoucherSyncObject,
    getDeleteVoucherSyncObject,
    setDeleteVoucherSyncObject,
    getInProgress,
    setInProgress,
    getInProgressSendLogs,
    setInProgressSendLogs,
    getSendLogsQueue,
    setSendLogsQueue,
    getIsManual,
    setIsManual,
    getIsManualVoucher,
    setIsManualVoucher,
    getPathUserdata,
    setPathUserdata
};
