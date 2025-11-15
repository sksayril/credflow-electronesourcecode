const { getAccessToken } = require("./helperFunction");
const { updateSettings } = require('./updateSettings');
const { handleInProgress } = require('./helper');
const globalObject = require('./globalVariables');
const { sendLogs } = require('./sendlogs');
const { busySubsequentSync } = require('./syncFunctions');
const axios = require("./axiosRequest");
const { app } = require('electron');
const { fetchTallyConnectionStatus } = require('./jobs');
const busyApi = require('../api/busyApi');

const sendAppStatus = async () => {
    const token = await getAccessToken();
    try {
        const appStatus = await getAppStatus();
        const mobileSync = await sendAppStatusToServer(appStatus, token);
        for (const instructions of mobileSync) {
            if (instructions.settings){
                await updateSettings(JSON.stringify(instructions.settings), false);
            }
            if (instructions.companyData) {
                await handleInProgress("mobile-sync"); // This will wait till inProgress is false
                globalObject.setInProgress(true);
                const syncAlgo = process.env.isNewSync === "true" ? "new" : "old";
                const isZipEnabled = process.env.isZipSync === "true" ? "true" : "false";
                await busySubsequentSync(instructions.companyData, isZipEnabled, syncAlgo, token)
                // await  dumb.followInstructionFromResponse(instructions, 'mobile-sync');
                globalObject.setInProgress(false);
            }
        }
    } catch (err) {
        sendLogs({message: `Error in sendAppStatus: ${err.message}`})
    }
    setTimeout(sendAppStatus, (process.env.appStatusFrequency || 5) * 60 * 1000);
}

const sendAppStatusToServer = async (appStatus, token) => {
    try {
        let dataRequest = await axios({
            method: 'post',
            url: `${process.env.BIFROST_URL}/app-status`,
            data: {
                data: appStatus,
                version: `${app.getVersion()}_busy`
            },
            headers: {
                'Content-Type': 'application/json',
                platform: 'Rainbow',
                Authorization: token,
                api_source: 'desktop'
            },
            maxContentLength: Infinity,
            maxBodyLength: Infinity,
            path: app.getPath('userData')
        });

        if (dataRequest instanceof Error) {
            sendLogs({
                message: `Error in sening app status = ${JSON.stringify(dataRequest.message)}`
            });
            return [];
        }
        return dataRequest.data;
    } catch (ex) {
        sendLogs({
            message: `Error in sening app status in catch = ${JSON.stringify(ex.message)}`
        });
        return [];
    }
}

const getAppStatus = async () => {
    //check if tally connected
    //fetch tallyConnected companies
    const erpConnectionStatus = await fetchTallyConnectionStatus();
    if (!erpConnectionStatus.connected){
        return {
            isErpConnected: false,
            connectedCompanies: []
        }
    }
    if (erpConnectionStatus.isEducationalMode) {
        return {
            isErpConnected: true,
            isEducationalMode: true,
            connectedCompanies: []
        }
    }
    const openedCompanies = await busyApi.getCompanyDetails({
        busyPath: process.env.busyPath, 
        accessDataPath: process.env.busyDatabasePath, 
        accessPassword: process.env.accessPassword, 
        accountingSoftwareDB: process.env.accountingSoftwareDB, 
        sqlServer: process.env.sqlServer,
        sqlUsername: process.env.sqlUsername,
        sqlPassword: process.env.sqlPassword });
    const busyReceiptSettings = [];
    for (let company of openedCompanies) {
        const companyFinantialYear = company;
        for (let companyFinantialYearData of company?.FINANCIAL_YEARS) {
            const year = companyFinantialYearData.year;
            const receiptSettings = await busyApi.getReceiptData({
                busyPath: process.env.busyPath,
                accessDataPath: process.env.busyDatabasePath,
                accessPassword: process.env.accessPassword,
                accountingSoftwareDB: process.env.accountingSoftwareDB,
                sqlServer: process.env.sqlServer,
                sqlUsername: process.env.sqlUsername,
                sqlPassword: process.env.sqlPassword,
                financialYear: year,
                companyCode: companyFinantialYear?.COMPANYCODE[0]
            });

            let company = busyReceiptSettings.find(c => c?.companyCode === companyFinantialYear?.COMPANYCODE[0]);
            if (company) {
                company.financialYearSettings.push({
                    companyName: companyFinantialYear?.COMPANY[0],
                    year: year,
                    receiptSetting: receiptSettings
                });
            } else {
                busyReceiptSettings.push({
                    companyCode: companyFinantialYear?.COMPANYCODE[0],
                    financialYearSettings: [
                        {
                            year: year,
                            companyName: companyFinantialYear?.COMPANY[0],
                            receiptSetting: receiptSettings
                        }
                    ]
                });
            }
        }

    }

    const connectedCompanies = openedCompanies.map((company) => {
        return {
            name: company.COMPANY[0],
            guid: company.COMPANYGUID[0],
            companyCode: company.COMPANYCODE[0],
            financialYears: company.FINANCIAL_YEARS
        }
    });
    return {
        isErpConnected: true,
        isEducationalMode: false,
        connectedCompanies: connectedCompanies,
        busyReceiptSettings: busyReceiptSettings
    }
}

module.exports = {
    sendAppStatus
};
