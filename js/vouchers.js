document.addEventListener('DOMContentLoaded',() => {
    const { ipcRenderer } = require("electron");
    const moment = require("moment-timezone");
    const log = require('electron-log');
    const {userNotifications} = require('../utilities/notification');

    log.transports.console.format = '{h}:{i}:{s} {text}';

    $('[data-toggle="tooltip"]').tooltip();

    /***
     *
     *  CODE START ...
     *
     * **/
    let accessToken;
    let voucherIdToVoucher = new Map();
    let voucherData = [];
    let voucher_organization_filter = null;
    let voucher_ledger_filter = null;
    ipcRenderer.send("getAppPath", "");

    $('#loading-container').css('display','block');


    if (process.env.accountingSoftware == "busy" && process.env.accountingSoftwareDB == "msAccess") {
        $('#loading-container').css('display','none');
        $('#companySelection').css({'display':'none'});
        $('#vouchersDisplay').css({'display':'none'});
    }else{
        loadVouchers();
    }

    $('#msSqlSwitch').on('click', () => {
        const shell = require('electron').shell;
        console.log('msSqlSwitch')
        shell.openExternal("http://www.google.com")
    })

    const addCommas = x => {
        if (!x) {
            return x;
        }
        x = x.toString();
        let dot = x.indexOf(".");
        if (dot !== -1) {
            var dec = x.slice(dot, x.length);
            x = x.slice(0, dot);
        }
        var lastThree = x.substring(x.length, x.length - 3);
        var otherNumbers = x.substring(0, x.length - 3);
        if (otherNumbers != "") lastThree = "," + lastThree;
        var res = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + lastThree;
        if (dec) {
            res = res + dec;
        }
        return res;
    };

    const renderVouchers = (data,organizationIdFilter,ledgerFilter) => {
        let pending = ``;
        let errored = ``;
        let done = ``;

        data.forEach((voucher) => {
            // voucherIdToVoucher.set(voucher.id,voucher);

            if(organizationIdFilter)
            {
                if(voucher.Contact.organizationId !== parseInt(organizationIdFilter))
                    return;
            }

            if(ledgerFilter)
            {
                if(voucher.Contact.name.toUpperCase().indexOf(ledgerFilter.toUpperCase()) === -1)
                    return;
            }

            if(!voucher.error && !voucher.lastSync)
            {
                //pending...
                pending += `        <tr>
                                                <td class="td1" style="color : rgb(18, 26, 48);">
                                                    <h6 class="company-title">${voucher.Contact.name}</h6>
                                                    <p class="gst-number" style="margin-bottom: 0px;">Receipt - <em>${voucher.voucherNumber ? voucher.voucherNumber : ''}</em></p>
                                                    <p class="gst-number">Date - <em>${moment(voucher.date).format("dddd, MMMM Do YYYY")}</em></p>
                                                    <p class="last-sync-date">&#8377; ${addCommas(voucher.amount)}</p>
                                                </td>
                                                <td class="td2" style="text-align: center;">
                                                    <i class="fa fa-info-circle fa-2x" style="color: gold;cursor: pointer;" aria-hidden="true" data-toggle="tooltip" data-placement="right" title="Created On ${moment(voucher.createdAt).tz("Asia/Kolkata").format("LLLL")}"></i>
                                                    <br>
                                                    <br>
                                                    <button type="button" ${process.env.isAutoImportVouchers === "true" ? 'disabled="disabled"' : ""} class="syncVoucherButton" onclick="window.syncVoucher(${voucher.id})" style="font-size: 0.95rem;background-color:rgb(18, 26, 48);color: white;border-radius: 6px;border-color: rgb(18, 26, 48); 
                                                        ${process.env.isAutoImportVouchers === "true" ? 'cursor:not-allowed;' : ""}" data-toggle="tooltip" data-placement="right" title="${process.env.isAutoImportVouchers === "true" ? "Auto Import Already Enabled" : "Sync Now"}">Sync</button>
                                                </td>
                                            </tr>`;
            }

            if(voucher.error && voucher.lastSync)
            {
                //errored...
                errored += `        <tr>
                                                <td class="td1" style="color : rgb(18, 26, 48);">
                                                    <h6 class="company-title">${voucher.Contact.name}</h6>
                                                    <p class="gst-number" style="margin-bottom: 0px;">Receipt - <em>${voucher.voucherNumber ? voucher.voucherNumber : ''}</em></p>
                                                    <p class="gst-number">Date - <em>${moment(voucher.date).format("dddd, MMMM Do YYYY")}</em></p>
                                                    <p class="last-sync-date">&#8377; ${addCommas(voucher.amount)}</p>
                                                </td>
                                                <td class="td2" style="text-align: center;">
                                                    <i class="fa fa-times-circle fa-2x" style="color: red;cursor: pointer;" aria-hidden="true" data-toggle="tooltip" data-placement="right" title="Error => ${voucher.error.replace('"','')}"></i>
                                                    <br>
                                                    <br>
                                                    <button type="button" ${process.env.isAutoImportVouchers === "true" ? 'disabled="disabled"' : ""} class="syncVoucherButton" onclick="window.syncVoucher(${voucher.id})" style="font-size: 0.95rem;background-color:rgb(18, 26, 48);color: white;border-radius: 6px;border-color: rgb(18, 26, 48);${process.env.isAutoImportVouchers === "true" ? 'cursor:not-allowed;' : ""} " aria-hidden="true" data-toggle="tooltip" data-placement="right" title="Sync Now. Last Tried on ${moment(parseInt(voucher.lastSync)).tz("Asia/Kolkata").format("LLLL")}">Sync</button>
                                                </td>
                                            </tr>`;
            }

            if(!voucher.error && voucher.lastSync)
            {
                //done..
                done += `        <tr>
                                                <td class="td1" style="color : rgb(18, 26, 48);">
                                                    <h6 class="company-title">${voucher.Contact.name}</h6>
                                                    <p class="gst-number" style="margin-bottom: 0px;">Receipt - <em>${voucher.voucherNumber ? voucher.voucherNumber : ''}</em></p>
                                                    <p class="gst-number">Date - <em>${moment(voucher.date).format("dddd, MMMM Do YYYY")}</em></p>
                                                    <p class="last-sync-date">&#8377; ${addCommas(voucher.amount)}</p>
                                                </td>
                                                <td class="td2" style="text-align: center;">
                                                    <i style="cursor: pointer;" class="fa fa-check-circle fa-2x" aria-hidden="true" data-toggle="tooltip" data-placement="right" title="Synced On ${moment(parseInt(voucher.lastSync)).tz("Asia/Kolkata").format("LLLL")}"></i>
                                                    <br>
                                                    <br>
                                                </td>
                                            </tr>`;
            }
        });

        let pendingTab = document.getElementById('pending');
        let doneTab = document.getElementById('done');
        let errorTab = document.getElementById('error');

        if(pending)
        {
            pendingTab.innerHTML = `<table class="table" id="loop-element">
                                                <tbody style="border:none;margin-top: -1%;">
                                                    ${pending}        
                                                </tbody>
                                            </table>`;
        }
        else
        {
            pendingTab.innerHTML = `<table class="table" id="loop-element">
                                                <tbody style="border:none;">
                                                    <tr>
                                                        <td style="width : 100%; text-align: center;">
                                                            No Pending Vouchers
                                                        </td>
                                                    </tr>        
                                                </tbody>
                                            </table>`;
        }

        if(done)
        {
            doneTab.innerHTML = `<table class="table" id="loop-element">
                                                <tbody style="border:none;">
                                                    ${done}        
                                                </tbody>
                                            </table>`;
        }
        else
        {
            doneTab.innerHTML = `<table class="table" id="loop-element">
                                                <tbody style="border:none;">
                                                    <tr>
                                                        <td style="width : 100%; text-align: center;">
                                                            Nothing Here ..
                                                        </td>
                                                    </tr>        
                                                </tbody>
                                            </table>`;
        }

        if(errored)
        {
            errorTab.innerHTML = `<table class="table" id="loop-element">
                                                <tbody style="border:none;">
                                                    ${errored}        
                                                </tbody>
                                            </table>`;
        }
        else
        {
            errorTab.innerHTML = `<table class="table" id="loop-element">
                                                <tbody style="border:none;">
                                                    <tr>
                                                        <td style="width : 100%; text-align: center;">
                                                            Nothing Here ..
                                                        </td>
                                                    </tr>        
                                                </tbody>
                                            </table>`
        }

    };

    async function loadVouchers()
    {
            ipcRenderer.send('currentUser')
            ipcRenderer.on('currentUser', (e,values)=>{
              const {error, data} = values;
              if(error){
                  //Nothing here for now
              }else{
                const {name, email, phone} = data;
                $("#fullname").text(name);
                $("#email").text(email);
                $("#phone").text(phone);
              }
            });

            ipcRenderer.send('listAllCompanies')
        ipcRenderer.on('listAllCompanies',(event,values)=>{
            const {error, response} = values;
            if (error) {
                $('#notification-container').append(userNotifications('ERROR','Cannot fetch synced Companies !'));
            }else {
                let hstring = `<option value="all">All</option>`;
                const {data} = response;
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

        ipcRenderer.send('getGeneratedReceipts');
        ipcRenderer.on('getGeneratedReceipts', (event,args)=>{
            const {error, data} = args;
            if (error){
                if(error.code === 'ECONNREFUSED'){
                    $('#notification-container').append(userNotifications('ERROR','Cannot Contact CredFlow Server'));
                }
                else {
                    $('#notification-container').append(userNotifications('ERROR',error.response.data));
                }
                $('#loading-container').css('display','none');
            }else {
                $('#loading-container').css('display','none');
               
                voucherData = data;
                voucherData.forEach((voucher) => {
                    voucherIdToVoucher.set(voucher.id,voucher);
                });
                renderVouchers(voucherData,voucher_organization_filter,voucher_ledger_filter);
            }
        })

    }

    const syncVoucher = async (voucherId) => {
      let voucherObject = voucherIdToVoucher.get(voucherId);
      //open modal and show user...
        let modalBody = document.getElementById('voucherSyncModalBody');
        modalBody.innerHTML = `<p><b>Voucher is Syncing..</b></p>
                          <div class="progress">
                              <div class="progress-bar progress-bar-striped progress-bar-animated" role="progressbar" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100" style="width: 100%"></div>
                          </div>`;

      $('#voucherSyncModal').modal({
          backdrop : 'static',
          keyboard : false,
          show : true,
      });

      ipcRenderer.send("sync_voucher",{voucher : voucherObject, voucherType: 'Voucher_Create',token:accessToken});

    };


    ipcRenderer.on('logoutMessage',(event,args) => {
        if(args && args.message)
        {
            $('#notification-container').append(userNotifications('ERROR',args.message));
        }
    });

    ipcRenderer.on('sync_voucher',(event,args) => {
       if(args && args.done)
       {
           let modalBody = document.getElementById('voucherSyncModalBody');
           modalBody.innerHTML = `<p style="color:darkgreen;font-size: 1.5rem;"><b>Voucher Created</b></p><i class="fa fa-check-circle-o fa-2x" style="color: darkgreen;" aria-hidden="true"></i>`;
           setTimeout(()=>window.location.reload(),3000,window);
       }

       if(args && !args.done)
       {
           let modalBody = document.getElementById('voucherSyncModalBody');
           modalBody.innerHTML = `<p style="color:darkred;font-size: 1.5rem;"><b>Error</b></p><i class="fa fa-times-circle-o fa-2x" style="color:darkred;" aria-hidden="true"></i><p style="font-size:0.85rem;text-align:center;color: darkred;margin-top: 9%;">${args.message}</small>`;
           setTimeout(()=>window.location.reload(),3000,window);
       }

    });


    let dropDown = document.getElementById('selectOrg');
    let ledgerSearchInput = document.getElementById('ledgerSearch');
    dropDown.addEventListener('change',(e) => {
        if(e.target.value === "all")
            voucher_organization_filter = null;
        else
            voucher_organization_filter = e.target.value;

        renderVouchers(voucherData,voucher_organization_filter,voucher_ledger_filter);
    });
    ledgerSearchInput.addEventListener('change',(e) => {
       if(e.target.value === "")
           voucher_ledger_filter = null;
       else
           voucher_ledger_filter = e.target.value;

       renderVouchers(voucherData,voucher_organization_filter,voucher_ledger_filter);
    });

    //Expose functions to window object..

    window.syncVoucher = syncVoucher;

});