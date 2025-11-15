const log = require('electron-log');
const {
    getSyncObject,
    getVoucherSyncObject,
    setVoucherSyncObject,
    getInProgress, setInProgress,
    getIsManual, getIsManualVoucher} = require('./globalVariables');
const busyApi = require('../api/busyApi');
const { sendLogs } = require('./sendlogs');
const { fetchAccessToken, handleInProgress, fetchUserPath } = require('./helper');
const { busySubsequentSync } = require('./syncFunctions');
const { listAllCompanies } = require('./browserRequests');
const { followInstructions } = require('./followIntrusctions');
const globalObject = require('../utilities/globalVariables');

log.transports.console.format = '{h}:{i}:{s} {text}';


/* 
Ever looping recursive function to do subsequent sync when
syncType is auto and no other sync is in progress
 */
const dumbSubsequentSyncLogicFunction = async(count) =>{

    const software = 'Busy';
    try{
        const isLicenseActive = await licenseStatus();
        if(!isLicenseActive){
            sendLogs({
                message: `Educational Mode in subsequent sync`
            })
            setTimeout(dumbSubsequentSyncLogicFunction,60000, ++count);
            return;
        }

        const accessToken = await fetchAccessToken();
        let subSeqRun;
        if (accessToken){
            const isManual = getIsManual();
            const inProgress = getInProgress();
            if (isManual || inProgress){
                subSeqRun = {syncFreq: 1};
            }else {
                await handleInProgress("dumbSubsequentSyncLogicFunction");
                log.info(`[${software}] Starting subsequent sync...`);
                setInProgress(true);
                const isNewSyncAlgo = process.env.isNewSync === "true";
                const isZipSync = process.env.isZipSync === "true";
                log.info(`([${software}] Sync Algo: ${isNewSyncAlgo? "new" : "old"}, Zip Enabled: ${isZipSync? "true" : "false"})`);

                if(software == 'Busy'){
                    subSeqRun = await startBusySubsequentSync(isZipSync, isNewSyncAlgo, accessToken);
                }
                setInProgress(false);
                log.info(`[${software}] Subsequent sync completed successfully`);
            }
        }
        const nextRunTime =  ((subSeqRun && subSeqRun.syncFreq) || 1)*60*1000;
       setTimeout(async() => {
           dumbSubsequentSyncLogicFunction(++count);
       }, nextRunTime);
    }catch(ex){
        log.error(ex)
        setTimeout(dumbSubsequentSyncLogicFunction,60000, ++count);
        setInProgress(false);
        log.warn("Tried for "+ (count + 1) + " time to do sync" );
        sendLogs({
            message: `[${software}] Error in subsequent Sync Function = ${ex.message}`
        })
    }
}

const startBusySubsequentSync = async (isZipSync, isNewSyncAlgo, accessToken) => {
    isZipSync = isZipSync ? "true" : "false";
    const syncAlgo = isNewSyncAlgo ? "new" : "old";

    const { error, data } = await listAllCompanies();

    if (error) {
        if (error.code === "ECONNREFUSED") throw new Error(`Cannot Contact CredFlow Server`);
        else throw new Error(error.response.data)

    } else {
        const {results} = data;

        for (let result of results) {
            try{
                const isConnectedToTally = result.isConnectedToTally;
                if(isConnectedToTally > -1 && result.erp == 'busy'){
                    log.info("Auto Sync -" +JSON.stringify({name: result.orgName, orgId: result.orgId, financialYear: result.financialYear }))

                    let companyDetails = {
                        isManual: false,
                        altVchId: result.altVchId,
                        altMstId: result.altMstId,
                        companyCode: result.companyCode,
                        username: result.username || "",
                        password: result.password || "",
                        lastTallySync: result.lastTallySync,
                        financialYear: result.financialYear,
                        databaseType: result.databaseType,
                        organizationId: result.orgId
                    }
                    await busySubsequentSync(companyDetails, isZipSync, syncAlgo, accessToken);
                }
            }
            catch(err){
                sendLogs({
                    message: `[Busy] Error in subsequent Sync => ${result.orgName} => ${err.message}`
                })
            }
        }

        return {syncFreq: process.env.syncFreq || 5};
    }
}

const subsequentSync = async(count) => {
    await dumbSubsequentSyncLogicFunction(count);
};

const stopSubsequentSync = () => {
  //this just destroys the sync Object ..
  try
  {
      let syncObject = getSyncObject();
      if(syncObject)
      {
          //now destroy
          syncObject.deleteQueuesAndIntervals();
          syncObject = null;
      }
  }
  catch(ex)
  {
      sendLogs({
          message: `Error stopping subsequent sync with exception = ${ex}`
      })
      throw ex;
  }
};

const fetchTallyConnectionStatus = async () => {
    try
    {
        let conn;
        if(process.env.accountingSoftware == 'busy'){
            conn = await busyApi.checkBusyConnection();
        }
        if(conn instanceof Error)
        {
            sendLogs({
                message: `Cannot fetch Busy license information = ${conn.message}`
            })

            return {
                connected : false,
                isEducationalMode : false
            };
        }
        else
        {
            let connected = true;
            let isEducationalMode = false;
            return {
                connected,
                isEducationalMode
            }
        }
    }
    catch(ex)
    {
        sendLogs({
            message: `Cannot fetch Busy license information = ${ex.message}`
        });
        return {
            connected : false,
            isEducationalMode : false
        };
    }
};

const dumbVoucherSync = async () => {
    try {
        let isEduMode = false;
      
        let settings = {};
        const inProgress = getInProgress();
        const isManualVoucher = getIsManualVoucher();
        if (!inProgress && !isManualVoucher && !isEduMode) {
            await handleInProgress("dumbVoucherSync");
            log.info("starting voucher sync...")
            globalObject.setInProgress(true);
            const token = await fetchAccessToken();
            settings = await followInstructions.reverseSync(token);
            globalObject.setInProgress(false);
            log.info("voucher sync completed")

        }
       
        setTimeout(dumbVoucherSync, (settings.syncFreqVoucher || settings.syncFreq || 1) * 60 * 1000);
    } catch (err) {
        globalObject.setInProgress(false);
        setTimeout(dumbVoucherSync, (process.env.syncFreqVoucher || process.env.syncFreq || 1) * 60 * 1000);
        sendLogs({
            message: `Error while syncing vouchers: ${err.message}`
        });
    }
};

const startVoucherSync = async (count) => {
    try
    {
        const isLicenseActive = await licenseStatus();
        if(!isLicenseActive){
            sendLogs({message: `Educational Mode in reverse sync`})
            setTimeout(startVoucherSync,20000,++count);
            return;
        }
        // log.info("Voucher ReverSe Sync called");
        dumbVoucherSync();
    }
    catch (ex)
    {
        setTimeout(startVoucherSync,20000,++count);
        sendLogs({
            message:`Error in Starting Voucher Sync = ${ex.message}`
        });

        console.log(ex)
       
        if(count % 10 === 0)
        {
            log.warn("After 5 Minutes , No voucher sync initiated. May be the app is offline .. ");
        }
        //after 20s retry..
    }
};



const stopVoucherSync = async () => {
    try
    {
        log.info("In Stop Voucher Sync");
        let x = getVoucherSyncObject();
        if(x)
        {
            x.endSync();
            setVoucherSyncObject(null);
        }
    }
    catch(ex)
    {
        sendLogs({
            message:`Error in Stopping Voucher Sync = ${JSON.stringify(ex)}`
        })
    }
};

const fetchTallyConnectionStatusIntervalFunction = async (func,window) => {
    try
    {
        let obj = await fetchTallyConnectionStatus();
        func({
            isConnected : obj.connected,
            isEducationalMode : obj.isEducationalMode
        });

        if(window)
        {
            window.webContents.send('tallyConnectionStatus',{
                isConnected : obj.connected,
                isEducationalMode : obj.isEducationalMode
            });
        }

    }
    catch(ex)
    {
        sendLogs({
            message:`Error in tally connection status function = ${ex.message}`
        })
        func({
            isConnected : false,
            isEducationalMode : false
        });
        if(window)
            window.webContents.send('tallyConnectionStatus',{
                isConnected : false,
                isEducationalMode : false
            });
    }
};

const licenseStatus = async() => {
    try{
        await busyApi.checkBusyConnection();
        return true
    }catch(err){
        return false
    }
    
}

module.exports = {
  subsequentSync,
  stopSubsequentSync,
  fetchTallyConnectionStatus,
  fetchTallyConnectionStatusIntervalFunction,
  startVoucherSync,
  stopVoucherSync,
  licenseStatus
};