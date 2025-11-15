document.addEventListener("DOMContentLoaded", () => {
    const { ipcRenderer } = require("electron");
    const fs = require("fs");
    const log = require('electron-log');
    const {userNotifications} = require('../utilities/notification');
    const sentry = require('@sentry/electron');
    sentry.init({dsn : process.env.SENTRY_DSN});
    log.transports.console.format = '{h}:{i}:{s} {text}';


    let previousSyncType;

    ipcRenderer.on("tallyConnectionStatus",(event,args) => {
        if(args.isTallyConnected){
            $('#tally-status').text('Connected').css('color','green');
        }
        else{
            $('#tally-status').text('Connected').css('color','green');
        }
    });

    ipcRenderer.on("getSettings", (event, args)=>{
        const data = args;
        previousSyncType = data.syncType;

        $("input[name='syncType']").val([data.syncType]);
        $("#busy-busyPath").val(data.busyPath);
        $("#busy-databasePath").val(data.busyDatabasePath);
        $("#busy-databaseType").val(data.accountingSoftwareDB || "msAccess");
        $('#busy-appVersion').val(data.busyVersion)
        $("#custom-ip").val(data.IP);
        $("#custom-port").val(data.port);
        $('#custom-sync-freq').val(parseInt(data.syncFreq));
        $("#chunk-size").val(data.chunkSize);
        $("#delay-time").val(data.delayTime);

        data.accountingSoftware = "busy"; //hardcoding busy as erp
        $("input[name='accountSoftware']").val(["busy"]);
        data.accountingSoftwareDB = data.accountingSoftwareDB || 'msAccess';
        if(data.accountingSoftwareDB == 'msAccess'){
            $('#msAccessOptions').fadeIn();
            $('#sql-options').fadeOut();
        } else {
            $('#msAccessOptions').fadeOut();
            $('#sql-options').fadeIn();
            $('#sql-server').val(data.sqlServer);
            $('#sql-username').val(data.sqlUsername);
            $('#sql-password').val(data.sqlPassword);
        }
       
   
        if(data.isZipSync?.toString() == "true"){
            $("input[name='syncThroughZip']").val(["true"]);
        }else{
            $("input[name='syncThroughZip']").val(["false"]);
        }

        if(data.useThread?.toString() == "true"){
            $("input[name='useThread']").val(["true"]);
        }else{
            $("input[name='useThread']").val(["false"]);
        }

        if(data.dbService?.toString() == "64"){
            $("input[name='dbService']").val(["64"]);
        }else{
            $("input[name='dbService']").val(["32"]);
        }

        if(data.isAutoImportVouchers && data.isAutoImportVouchers.toString() == "true"){
            $("input[name='autoImportVouchers']").val(["true"]);
        }
        else{
            $("input[name='autoImportVouchers']").val(["false"]);
        }

        if(data.isNewSync && data.isNewSync.toString() == "true"){
            $("input[name='newSyncAlgo']").val(["true"]);
        } else {
            $("input[name='newSyncAlgo']").val(["false"]);
        }

        if (data.isEwayBillEnabled?.toString() == "true") {
            $("input[name='ewayBill']").val(["true"]);
        } else {
            $("input[name='ewayBill']").val(["false"]);
        }

        accountingSoftwareAction(data.accountingSoftware)
        syncThroughZipAction(data.isZipSync == "true" ?  true : false);
        syncTypeAction(data.syncType);
        databaseTypeAction(data.accountingSoftware, data.accountingSoftwareDB);
    });


    ipcRenderer.send('listAllCompanies')
    ipcRenderer.on('listAllCompanies',(event,values)=>{
        const {error, response} = values;
        if (error){
            //No action
        }else {
            let {data} = response;
            let hstring = ``;
            for (let result of data)
            {
                const {orgName,orgId} = result;
                hstring += `<option value=${orgId}>${orgName}</option>`;
            }

            if(hstring)
            {
                let selectOrg = document.getElementById('selectOrg');
                selectOrg.innerHTML = hstring;
            }
        }
    });


    const changeCompanyButton = document.getElementById("change-company-button");


    $('#busy-busyPath').on( 'click', async () => {
        const defaultPath = $('#busy-busyPath').val()?.toString();        
        const folderPath = await window.getFolderPath(defaultPath);
       $('#busy-busyPath').val(folderPath || "")
    })

    $('#busy-databasePath').on( 'click', async () => {
        const defaultPath = $('#busy-databasePath').val()?.toString();
        const folderPath = await window.getFolderPath(defaultPath);
       $('#busy-databasePath').val(folderPath || "")
    })

    changeCompanyButton.addEventListener("click", () => {
        let oldName = document.getElementById('selectOrg').value; //id of org
        let newName = document.getElementById('newOrgName').value; // new name of org
        if(!oldName || !newName)
        {
            $('#notification-container').append(userNotifications('WARN','Please Fill Out Empty Fields !'));
            return;
        }

        $('#loading-container').css('display','block');

        ipcRenderer.send('changeOrgName', {oldName, newName})
        ipcRenderer.on('changeOrgName',(event,values)=>{
            const {error, response} = values;
            if (error){
                $('#loading-container').css('display','none');
                $('#notification-container').append(userNotifications('ERROR',error.message));
                log.error("Error in changing company name" + error.message);
            }else{
                $('#loading-container').css('display','none');
                $('#notification-container').append(userNotifications('SUCCESS',response.data));
                if(previousSyncType === 'auto')
                {
                    // start subsequent sync from scratch..
                    ipcRenderer.send("start_subsequent_sync",true);
                }
                setTimeout((window) => window.location.reload(),2000,window)
                //reload the window and reset the subsequent sync...
            }
        });

    });

    $('#cancel-button').on('click',function(){
        $('#ip-port-form')[0].reset();
        ipcRenderer.send("getSettings");
    })

    $('#settings-button').on("click", async () => {
        const syncIntervalInput = document.getElementById("custom-sync-freq");
        let syncType = $("input[name='syncType']:checked").val();
        let busyPath = $("#busy-busyPath").val();
        let busyDatabasePath = $("#busy-databasePath").val();
        let busyDatabaseType = $("#busy-databaseType").val();
        let busyAppVersion = $('#busy-appVersion').val();
        let autoImportVouchers =  $("input[name='autoImportVouchers']:checked").val();
        let newSyncAlgo =  $("input[name='newSyncAlgo']:checked").val();
        let eWayBillEnable =  $("input[name='ewayBill']:checked").val();
        let accountingSoftware =  $("input[name='accountSoftware']:checked").val();
        let useThread = $("input[name='useThread']:checked").val();
        let dbService = $("input[name='dbService']:checked").val();
        const sqlUsername = document.getElementById("sql-username").value;
        const sqlPassword = document.getElementById("sql-password").value;
        const sqlServer = document.getElementById("sql-server").value;

        if(!syncIntervalInput.value){
            $('#notification-container').append(userNotifications('WARN','Please Fill Out Empty Fields !'));
            return;
        }

        if(accountingSoftware == 'busy' && busyDatabaseType == 'msAccess'){
            autoImportVouchers = "false";
        }

        let interval_val = parseInt(syncIntervalInput.value);
        if(interval_val < 0)
            interval_val = Math.abs(interval_val);
        const text = JSON.stringify({
            syncFreq : parseInt(interval_val),
            syncType : syncType,
            isAutoImportVouchers : autoImportVouchers,
            isNewSync : newSyncAlgo,
            isEwayBillEnabled : eWayBillEnable && eWayBillEnable,
            busyPath : busyPath,
            busyDatabasePath : busyDatabasePath,
            accountingSoftwareDB: busyDatabaseType,
            accountingSoftware: accountingSoftware,
            useThread: useThread,
            dbService: dbService,
            sqlServer,
            sqlUsername,
            sqlPassword,
            busyVersion: busyAppVersion
        });

        $('#loading-container').css('display','block');
        let err = ipcRenderer.send('setSettings', text);
        if (err) {
            $('#notification-container').append(userNotifications('ERROR', err.message || 'Writing Permissions Denied'));
            return;
        }

        $('#loading-container').css('display','none');
        $('#notification-container').append(userNotifications('SUCCESS','Settings Saved !'));
        log.info("Settings file saved successfully");
    
    });


    const logout = async () => {
        ipcRenderer.send("getAppPath", "");
        ipcRenderer.on("getAppPath", (event, args) => {

            if(navigator.onLine)
            {
                //read the token first..
                try
                {
                    const authorization = fs.readFileSync(args + "\\app_files\\login.txt", "utf-8");
                    const token = authorization.split(":")[0];
                    ipcRenderer.send("logout",{token});
                }catch(ex)
                {
                    $('#notification-container').append(userNotifications('ERROR','Unable to logout'));
                    log.error("Error in reading token = "+ex.message);
                }
            }
            else
            {
                $('#notification-container').append(userNotifications('ERROR','Internet is disconnected'));
            }
        });
    };

    ipcRenderer.on('logoutMessage',(event,args) => {
        if(args && args.message)
        {
            $('#notification-container').append(userNotifications('ERROR',args.message));
        }
    });

    $("#logout").on('click',logout);


    $('#syncThroughZip').on('click',()=>{
        let isZipSyncEnabled =  $("input[name='syncThroughZip']:checked").val() == "true" ? true : false;
        syncThroughZipAction(isZipSyncEnabled);
    })

    $('#syncType').on('click',()=>{
        let syncType =  $("input[name='syncType']:checked").val();
        syncTypeAction(syncType);
    })

    $('#busy-databaseType').on('change', function(){
        let db = $("#busy-databaseType").val();
        databaseTypeAction(process.env.accountingSoftware || "busy", db)
    });

    $('#msSqlSwitch').on('click', () => {
        const shell = require('electron').shell;
        console.log('msSqlSwitch')
        shell.openExternal("http://www.google.com")
    });

    $('#accountSoftware').on('click', function(){
        let accountingSoftware =  $("input[name='accountSoftware']:checked").val();
        accountingSoftwareAction(accountingSoftware);
    })

    function syncTypeAction(syncType){
        if(syncType == 'auto'){
            document.getElementById('custom-sync-freq').disabled = false;
          }else{
            document.getElementById('custom-sync-freq').disabled = true;
          }
    }

    function syncThroughZipAction(isZipSyncEnabled){
        let chunk = document.getElementById('chunk-size');
        let delay = document.getElementById('delay-time');
        if(!isZipSyncEnabled){
            if(chunk) chunk.disabled = true;
            if(delay) delay.disabled = true;
        }else{
            if(chunk) chunk.disabled = false;
            if(delay) delay.disabled = false;
        }
    }

    function databaseTypeAction(accountingSoftware, db){
        if (db == "msAccess") {
            // $('#autoImportVouchersDiv').fadeOut();
            $('#switchToMsSql').fadeIn();
            $('#msAccessOptions').fadeIn();
            $('#sql-options').fadeOut();
            $('#dbServiceDiv').fadeIn();
        } else if (db == "msSql") {
            // $('#autoImportVouchersDiv').fadeOut();
            $('#sql-options').fadeIn();
            $('#msAccessOptions').fadeOut();
            $('#dbServiceDiv').fadeOut();
        }
        else{
            // $('#autoImportVouchersDiv').fadeIn();
            $('#switchToMsSql').fadeOut();
        }
    }

    function accountingSoftwareAction(accountingSoftware){
        if (accountingSoftware == "busy") {
            $('#ewayBillDiv').fadeOut();
            $('#busySetup').fadeIn();
            $('#chunkDiv').fadeOut();
            $('#zipSyncDiv').fadeOut();
            $('#useThreadDiv').fadeIn();
        }
    }


    $( document ).ready(function() {
        ipcRenderer.send("getSettings");
    })
});
