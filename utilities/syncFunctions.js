const log = require("electron-log");
const busyApi = require("../api/busyApi");
const fs = require("fs");
const { ipcMain, app } = require("electron");
const axios = require("../utilities/axiosRequest");
const moment = require("moment-timezone");
const path = require('path');
const { parseXMLToJSON } = require('../utilities/xml2json');
const globalObject = require('../utilities/globalVariables');
const { handleInProgress, fetchAccessToken } = require('./helper');
const { sendLogs } = require("./sendlogs");
const {getEncryptedPassword}  = require('./helperFunction');

log.transports.console.format = '{h}:{i}:{s} {text}';

const xmlEncode = (data) => {
    data = data.indexOf("&") !== -1 ? data.replace(new RegExp("&", 'g'), "&amp;") : data;
    data = data.indexOf(">") !== -1 ? data.replace(new RegExp(">", 'g'), "&gt;") : data;
    data = data.indexOf("<") !== -1 ? data.replace(new RegExp("<", 'g'), "&lt;") : data;
    data = data.indexOf("'") !== -1 ? data.replace(new RegExp("'", 'g'), "&apos;") : data;
    data = data.indexOf("\"") !== -1 ? data.replace(new RegExp("\"", 'g'), "&quot;") : data;

    return data;

};

//socket must create for one company each..
//restrict selecting only three companies at a time for now.....

async function initiateBusySync(companyDetailsArr, syncEnv, window) {
    const accessToken = await fetchAccessToken();
    const isZipEnabled = syncEnv.isZipSync === "true" ? "true" : "false";

    log.info(`Busy First Sync Called.`);
    log.info(`([Busy] Sync Algo: First, Zip Enabled: ${isZipEnabled})`);

    let done = false;
    let incompleteSet = new Set();

    let syncMap = new Map();  // key -> uniqueIdentifier , value -> boolean
    let guidCompany = null;
    let companyName = null;
    let uniqueIdentifier = null;
    let financialYear = null;
    done = false;

    ipcMain.on("currentSyncingCompany", (event, arg) => {
        event.sender.send("currentSyncingCompany", {name: uniqueIdentifier, financialYear: financialYear,  progressPercentage: process.env.SYNC_PROGRESS_PERCENTAGE || 0});
    });
    ipcMain.on("isTallySyncDone", (event, args) => {
        event.sender.send("tallySyncDone", done);
        if (done)
            done = false;
    });
    ipcMain.on("isAnyCompanyNotSynced", (event, args) => {
        let str = ``;

        incompleteSet.forEach(val => {
            str += val + "^";
        });

        event.reply("isAnyCompanyNotSynced", {
            total: companyDetailsArr,
            str
        });

        incompleteSet = new Set();

    });


    for (let company of companyDetailsArr) {
        uniqueIdentifier = `${company.COMPANYGUID[0]}~${company.COMPANY[0]}`;
        guidCompany = company.COMPANYGUID[0];
        companyName = company.COMPANY[0];
        
        let companySynced = false;
        //fetch company Details
        if(syncEnv.accountingSoftware == 'busy'){
            let finacialYears = company.FINANCIAL_YEARS;
            for(var i=0; i<finacialYears.length; i++){
                financialYear = finacialYears[i].year;
                companySynced = await busyFirstSync({"uniqueIdentifier": uniqueIdentifier, companyCode:company.COMPANYCODE[0], companyUsername:company.companyUsername || "", companyPassword:company.companyPassword || "", "booksFrom": company.BOOKSFROM[0], "zipSync": isZipEnabled, "financialYear" : finacialYears[i].year, "isPaid": finacialYears[i].isPaid}, accessToken);
                if(!companySynced.status) log.error(companySynced.message);
            }
        }

        if (companySynced.status) {
            syncMap.set(uniqueIdentifier, true);
        }
        else {
            syncMap.set(uniqueIdentifier, false);
            incompleteSet.add(uniqueIdentifier);
        }
    }

    done = true;
    guidCompany = null;
    companyName = null;
    uniqueIdentifier = null;
    financialYear = null;
}

async function busyFirstSync(data, accessToken){
    
    await handleInProgress("tallyfirstSync"); // This will wait till inProgress is false
    globalObject.setInProgress(true);

    return new Promise(async (resolve,reject) => {
        let status = {
            stage: -2,
            message: `Fetching Data from Busy`,
            processed: true
        };

        try{

            ipcMain.on(`${data.uniqueIdentifier}${data.financialYear ? `-${data.financialYear}`: ''}~tallyFirstSync~status`, (event, arg) => {
                event.reply(`${data.uniqueIdentifier}${data.financialYear ? `-${data.financialYear}`: ''}~tallyFirstSync~status`, status);
            });

            let syncTime = [moment().tz('Asia/Kolkata').valueOf()];
            const syncData = await busyApi.getFullSyncData({
                accountingSoftwareDB: process.env.accountingSoftwareDB,
                accessDataPath: process.env.busyDatabasePath,
                companyCode:data.companyCode,
                busyUrl: `${process.env.IP}:${process.env.port}`, 
                busyUsername: data.companyUsername, 
                busyPassword: data.companyPassword,
                financialYear: data.financialYear,
                isPaid: data.isPaid,
                organizationId: null
            });

            if(!Number(syncData?.COMPANY?.[0]?.NUMBEROFVOUCHERS?.[0]) || !Number(syncData?.COMPANY?.[0]?.NUMBEROFLEDGERS?.[0])){
                log.info(`No Voucher OR Ledger found in company sync - ${data.companyCode}`);
                status = {
                    stage:  Number.MAX_SAFE_INTEGER,
                    processed: false,
                    message: "No Vouchers found"
                };
                globalObject.setInProgress(false);
                setTimeout(() => resolve({status: status.processed, message: status.message }), 3000);
                return false;
            }

            syncData['DLL_NAME'] = process.env.busyDllName || "";
            syncData.COMPANY[0]['SYNC_TIME'] = syncTime;
            syncData.COMPANY[0]['DATABASETYPE'] = [process.env.accountingSoftwareDB];
            syncData.COMPANY[0]['USERNAME'] = [data.companyUsername];
            syncData.COMPANY[0]['PASSWORD'] = [getEncryptedPassword(data.companyUsername, data.companyPassword)];
            

            let returnedFromFallback = await fallbackSyncRequest(syncData, accessToken, 'BUSY');
            if (!returnedFromFallback) {
                status = {
                    stage: Number.MAX_SAFE_INTEGER,
                    message: "Disconnected from CredFlow Server due to Some Error..",
                    processed: false
                };
            }
            else {
                status = {
                    stage: 12,
                    processed: true,
                    message: "This company will be Added to your Dashboard once syncing at server is Done."
                };
            }

            globalObject.setInProgress(false);
            setTimeout(() => resolve({status: status.processed, message: status.message }), 3000);
        }
        catch(err){
            log.error(err)
            status = {
                stage: Number.MAX_SAFE_INTEGER,
                message: "Some Error Occurred while Syncing data from busy",
                processed: false
            };
            
            globalObject.setInProgress(false);
            setTimeout(() => resolve({status: status.processed, message: status.message }), 3000);
            sendLogs({
                message: `Error in syncing data from busy - ${data.uniqueIdentifier} = ${JSON.stringify(err.message)}`
            })
        }
    });
}

const loadFromSyncMap = async (waitingQueue, syncMap, fetchCompaniesAndCreateSyncMap) => {
    //loads GUID'S of companies from map to waiting Queue , whose time is up ....
    try {
        log.info("loadingFromSyncMap Running");

        let map = await fetchCompaniesAndCreateSyncMap();

        if (map && map.size > 0) {
            map.forEach((value, key) => {
                if (syncMap.has(key)) {
                    let obj = syncMap.get(key);
                    obj.altVchId = value.altVchId;
                    obj.altMstId = value.altMstId;
                }
            });
        }

        let tempTime = moment().tz("Asia/Kolkata").valueOf();
        let arr = [];
        let diffArr = [];

        // what do you want to do ? ? ?



        syncMap.forEach((value, key) => {
            let syncObj = syncMap.get(key);
            let diff = tempTime - syncObj.expiry;
            if (syncObj.load) {
                if (diff >= 0) {
                    let t = diffArr[0] || 0;
                    if (t > diff) {
                        arr.unshift(key);
                        diffArr.unshift(diff);
                    }
                    else {
                        arr.push(key);
                        diffArr.push(diff);
                    }

                    syncObj.load = false;
                }
            }
        });


        arr.forEach((val, index) => {
            waitingQueue.enqueue(val);
        });

    }
    catch (ex) {
        sendLogs({
            message: `Error in running loadFromSyncMap interval = ${ex.message}`
        })
    }
};
const fallbackSyncRequest = async (objectToSend, token, accountingSoftware = 'TALLY') => {

    //request api...
    try {
        log.info("Data sending to Server")
        let dataRequest = await axios({
            method: "post",
            url: `${process.env.CARNAGE_URL}/sync-data-normal`,
            data: {...objectToSend, accountingSoftware: accountingSoftware},
            headers: {
                "Content-Type": "application/json",
                'platform': "Rainbow",
                'Authorization': token,
                'api_source': 'desktop',
            },
            maxContentLength: Infinity,
            maxBodyLength: Infinity,
            path: app.getPath('userData')
        });

        if (dataRequest instanceof Error) {
            sendLogs({
                message: `Error in sending data to CredFlow via fallback = ${JSON.stringify(dataRequest.message)}`
            })
            return false;
        }
        log.info("First Sync data sent to server via api call");
        return true;
    }
    catch (ex) {
        sendLogs({
            message: `Error in sending data to CredFlow via fallback in catch = ${JSON.stringify(ex.message)}`
        })
        return false;
    }

};
const startDumbManualSync = async (selectedCompanies, isNewSyncAlgo, zipSync) => {
    let companiesDone = [];
    let companiesNotDone = [];
    try {
        await handleInProgress("startDumbManualSync");
        globalObject.setInProgress(true);
        globalObject.setCurrentCompany("");
        globalObject.setCompaniesDone([]);
        globalObject.setCompaniesNotDone([]);
        globalObject.setIsSyncDone(false);
        globalObject.setErrorInManualSync(false);
        const accessToken = await fetchAccessToken();
        for (const ele of selectedCompanies) {
            globalObject.setCurrentCompany(ele.name);
            const syncAlgo = process.env.isNewSync === "true" ? "new" : "old";
            const isZipEnabled = process.env.isZipSync === "true" ? "true" : "false";
            log.info(`[Busy] Starting manual sync.  (Sync Algo: ${syncAlgo}, Zip Enabled: ${isZipEnabled})`)
            
            if(ele.erp == 'busy'){
                await busySubsequentSync({...ele, isManual: true, organizationId: ele.orgId }, isZipEnabled, syncAlgo, accessToken)
                .then(() => {
                    log.info('Data Sent To Server')
                    companiesDone.push({
                        name: ele.name,
                        message: "Sent To Server"
                    });
                })
                .catch((err) => {
                    log.error(err);
                    companiesNotDone.push({
                        name: ele.name,
                        message: err.message
                    });
                });

            }
            
        }
        globalObject.setIsSyncDone(true);
        globalObject.setCompaniesNotDone(companiesNotDone);
        globalObject.setCompaniesDone(companiesDone);
        globalObject.setInProgress(false);
    } catch (ex) {
        sendLogs({
            message: `Error in Manual Sync = ${ex.message}`
        });
        globalObject.setErrorInManualSync(true);
        globalObject.setIsSyncDone(true);
        globalObject.setCompaniesNotDone(companiesNotDone);
        globalObject.setCompaniesDone(companiesDone);
        globalObject.setInProgress(false);
    }
};
const busySubsequentSync = async (company, isZipEnabled, syncAlgo, accessToken) =>{

    let dataRequest; 
    let syncData = {};
    let syncTime = [moment().tz('Asia/Kolkata').valueOf()];

    if(syncAlgo == 'new'){
        syncData = await busyApi.getNewSyncData({
            isManual: company?.isManual || false,
            accessDataPath: process.env.busyDatabasePath,
            voucherAlterId: company.altVchId,
            masterAlterId: company.altMstId,
            accountingSoftwareDB: company.databaseType,
            companyCode: company.companyCode,
            busyUrl: `${process.env.IP}:${process.env.port}`, 
            busyUsername: company.username, 
            busyPassword: company.password, 
            lastAlterTime: company.lastTallySync,
            financialYear: company.financialYear,
            organizationId: company.organizationId
        });
    }
    else{
        syncData = await busyApi.getFullSyncData({
            isManual: company?.isManual || false,
            voucherAlterId: company.altVchId,
            masterAlterId: company.altMstId,
            lastAlterTime: company.lastTallySync,
            accountingSoftwareDB: company.databaseType,
            accessDataPath: process.env.busyDatabasePath, 
            companyCode: company.companyCode,
            busyUrl: `${process.env.IP}:${process.env.port}`, 
            busyUsername: company.username, 
            busyPassword: company.password,
            financialYear: company.financialYear,
            organizationId: company.organizationId
        });
    }
    
    if(!Number(syncData?.COMPANY?.[0]?.NUMBEROFVOUCHERS?.[0]) || !Number(syncData?.COMPANY?.[0]?.NUMBEROFLEDGERS?.[0])){
        log.info(`No Voucher OR Ledger found in company sync - ${company.companyCode}`);
        throw new Error('No changes found ')
    }

    syncData['DLL_NAME'] = process.env.busyDllName || "";
    syncData.COMPANY[0]['SYNC_TIME'] = syncTime;
    syncData.COMPANY[0]['DATABASETYPE'] = [process.env.accountingSoftwareDB];
    syncData.COMPANY[0]['USERNAME'] = [company.username];
    syncData.COMPANY[0]['PASSWORD'] = [getEncryptedPassword(company.username, company.password)];

    if (syncData.SYNC_TYPE == 'NEW') {
        log.info("Data sending to Server")
        dataRequest = await axios({
            method: "post",
            url: `${process.env.CARNAGE_URL}/sync-data-new-sync-normal`,
            data: {...syncData, accountingSoftware: 'BUSY'},
            headers: {
                "Content-Type": "application/json",
                'platform': "Rainbow",
                'Authorization': accessToken,
                'api_source': 'desktop',
            },
            maxContentLength: Infinity,
            maxBodyLength: Infinity,
            path: app.getPath('userData')
        });
    }
    else {
        log.info("Data sending to Server")
        dataRequest = await axios({
            method: "post",
            url: `${process.env.CARNAGE_URL}/sync-data-old-sync-normal`,
            data: {...syncData, accountingSoftware: 'BUSY'},
            headers: {
                "Content-Type": "application/json",
                'platform': "Rainbow",
                'Authorization': accessToken,
                'api_source': 'desktop',
            },
            maxContentLength: Infinity,
            maxBodyLength: Infinity,
            path: app.getPath('userData')
        });
    }

    return dataRequest
}

const createBulkVouchers = async (token) => {
    try {
        log.info('Voucher Import started');
        // fetch all vouchers first , which are not synced yet...
        let response = await axios({
            method: 'get',
            url: `${process.env.ENDPOINT}/api/view/getGeneratedReceipts/DesktopApp/desktop?excludeSynced=1`,
            headers: {
                'platform': "Rainbow",
                'Authorization': token,
                'Content-Type': 'application/json',
                'api_source': 'desktop',
            },
            path: app.getPath('userData')
        });

        let { data } = response;
        let filePath = path.join(__dirname, '../XMLGetRequests/createVoucher.xml');
        let originalContent = fs.readFileSync(filePath, { encoding: 'utf8' });

        for (const voucher of data) {
            try {
                let content = originalContent;

                let a = voucher.Contact.Organization.name;
                let b = voucher.Contact.name;
                let c = voucher.TallyOrganizationDetail ? voucher.TallyOrganizationDetail.name : '';
                let d = voucher.note || ``;
                let e = voucher.voucherNumber || ``;
                let orgId = voucher.Contact.organizationId;
                let isRegular = voucher.isRegular || false;

                if (a && b && c && orgId) {
                    a = xmlEncode(a);
                    b = xmlEncode(b);
                    c = xmlEncode(c);
                    d = xmlEncode(d);
                    e = xmlEncode(e);

                    let xmlContent = `<DESC>
                                    <STATICVARIABLES>
                                        <SVEXPORTFORMAT>$$$$SysName:XML</SVEXPORTFORMAT>
                                        <SVCURRENTCOMPANY>${a}</SVCURRENTCOMPANY>
                                    </STATICVARIABLES>
                                </DESC>`;

                    let billAllocations = ``;
                    if (voucher.matchedInvoices && voucher.matchedInvoices.length > 0) {
                        // this receipt is bill by bill reference
                        voucher.matchedInvoices.forEach((ele) => {
                            let x = ele.invoiceNumber;
                            x = xmlEncode(x);
                            billAllocations += `<BILLALLOCATIONS.LIST><NAME>${x}</NAME><BILLTYPE>Agst Ref</BILLTYPE><AMOUNT>${ele.payment}</AMOUNT></BILLALLOCATIONS.LIST>`;
                        });
                    }

                    let ledgerEntries = ``;
                    ledgerEntries += `<ALLLEDGERENTRIES.LIST><LEDGERNAME>${b}</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>${voucher.amount}</AMOUNT>${billAllocations ? billAllocations : ''}</ALLLEDGERENTRIES.LIST>`;
                    ledgerEntries += `<ALLLEDGERENTRIES.LIST><LEDGERNAME>${c}</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-${voucher.amount}</AMOUNT></ALLLEDGERENTRIES.LIST>`;

                    xmlContent += `<DATA>
                                    <TALLYMESSAGE>
                                        <VOUCHER>
                                            <DATE>${moment(voucher.date).format("YYYYMMDD")}</DATE>
                                            <NARRATION>${d || ``}</NARRATION>
                                            <ISOPTIONAL>${isRegular ? 'No' : 'Yes'}</ISOPTIONAL>
                                            <VOUCHERTYPENAME>Receipt</VOUCHERTYPENAME>
                                            <VOUCHERNUMBER>${e}</VOUCHERNUMBER>
                                            ${ledgerEntries}    
                                        </VOUCHER>
                                    </TALLYMESSAGE>  
                            </DATA>`;

                    content = content.replace("xmlContent", xmlContent);

                    let res = await axios({
                        method: 'post',
                        url: `${process.env.IP}:${process.env.port}`,
                        data: content,
                        headers: {
                            'Content-Type': 'text/xml',
                            'responseType': 'text/xml',
                            'DISABLELOG': 'YES',
                        },
                        path: app.getPath('userData')
                    });
                   
                    res.data = await parseXMLToJSON(res.data);

                    let envelope = res.data.ENVELOPE;
                    let status = envelope ? (envelope.HEADER ? parseInt(envelope.HEADER[0].STATUS[0]) : 0) : 0;
                    let lineError = envelope ? (envelope.BODY ? (envelope.BODY[0].DATA[0].LINEERROR ? envelope.BODY[0].DATA[0].LINEERROR[0] : "") : "") : "";

                    // status - 0 -> Error,  status - 1 -> Success
                    if (status === 1) {

                        let requestToServer = await axios({
                            method: 'post',
                            url: `${process.env.ENDPOINT}/api/create/resolveReceipts/desktop`,
                            data: {
                                receiptIds: [voucher.id]
                            },
                            headers: {
                                'Content-Type': 'application/json',
                                'platform': "Rainbow",
                                'Authorization': token,
                                'organizationId': orgId,
                                'api_source': 'desktop',
                            },
                            path: app.getPath('userData')

                        });

                        log.info("Imported Voucher = " + voucher.id);
                    }

                    else if (status === 0) {

                        let requestToServer = await axios({
                            method: 'post',
                            url: `${process.env.ENDPOINT}/api/create/updateReceipts/desktopApp/desktop`,
                            data: {
                                receiptObject: [
                                    {
                                        id: voucher.id,
                                        error: lineError ? lineError : "Unknown Error",
                                        contactId: voucher.contactId,
                                        tallyOrganizationDetailId: voucher.tallyOrganizationDetailId,
                                        voucherNumber: voucher.voucherNumber,
                                        amount: voucher.amount,
                                        date: voucher.date,
                                        mode: voucher.mode,
                                        approved: voucher.approved,
                                        resolved: voucher.resolved,
                                        createdAt: voucher.createdAt,
                                        updatedAt: voucher.updatedAt,
                                    }
                                ]  
                            },
                            headers: {
                                'Content-Type': 'application/json',
                                'platform': "Rainbow",
                                'Authorization': token,
                                'organizationId': orgId,
                                'api_source': 'desktop',
                            },
                            path: app.getPath('userData')
                        });

                        log.info("Failed Voucher = " + voucher.id);
                        log.info('Error ', lineError);
                    }
                }
                else {
                    log.info("Imported Voucher missing details = " + voucher.id);
                }
            } catch (err) {
                sendLogs({
                    message: `Import Voucher error on ${voucher.id} with error = ${JSON.stringify(err)}`
                })
            }
        }

        log.info("Finished Voucher Import");
    }
    catch (ex) {
        sendLogs({
            message: `Error in syncing Bulk Vouchers = ${JSON.stringify(ex)}`
        })
    }
};


module.exports = {
    initiateBusySync,
    loadFromSyncMap,
    startDumbManualSync,
    createBulkVouchers,
    busySubsequentSync
};
